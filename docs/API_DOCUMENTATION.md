# API Documentation (v1 design)

Base URL: `/api/v1`. JSON in and out. Auth: `Authorization: Bearer <jwt>` unless marked Public. Amounts are integer **paise**.

## Error format
```json
{ "error": { "code": "CUTOFF_PASSED", "message": "Menu changes close 10 days before the meal.", "details": {} } }
```
Status codes: 400 validation, 401 unauthenticated, 403 wrong role, 404 not found, 409 conflict (state violation), 500 unexpected.

## Auth
| Method | Path | Notes |
|---|---|---|
| POST | /auth/register (Public) | `{name,email,phone,password,role?}` returns `{token,user}`. Password hashed with bcrypt. Role limited to CUSTOMER or PARTNER. |
| POST | /auth/login (Public) | `{email,password}` returns `{token,user}` |
| GET | /me | current user |

## Catalog
| GET | /vendors?type=&q=&verified=&veg= (Public) | filter kitchens by type, name/dish name, verification, or available vegetarian items; dish-name searches include up to three `matchingItems` per kitchen |
| GET | /vendors/:id/menu (Public) | menu items |

## R1 Group cart
| POST | /group-carts | `{vendorId}` returns `{id,code}` (host is the first member) |
| POST | /group-carts/join | `{code}` |
| GET | /group-carts/:id | members, items, per-person subtotals, both split previews |
| POST | /group-carts/:id/items | `{menuItemId,qty}`; 409 if the item's vendor differs |
| DELETE | /group-carts/:id/items/:itemId | only the person who added it |
| PATCH | /group-carts/:id | `{addressId}` host only |
| POST | /group-carts/:id/checkout | `{splitMode:"BY_ITEMS"|"EQUAL"}` returns the order and a share per person |

Example checkout response:
```json
{ "orderId":"...", "splitMode":"BY_ITEMS", "totalPaise":30000,
  "shares":[{"userId":"u1","amountPaise":5000},{"userId":"u2","amountPaise":15000},{"userId":"u3","amountPaise":10000}] }
```

## R2 Scheduling
| POST | /schedules | `{vendorId,addressId,title}` |
| GET | /schedules/:id | Owner's schedule and meals; used to reload the planner |
| POST | /schedules/:id/meals | `{date,slot,menuItemIds[]}`; the date must be in the future |
| PATCH | /scheduled-meals/:id | change menu; 409 `CUTOFF_PASSED` if less than 10 days before the date |
| GET | /scheduled-meals/:id/cancel-quote | `{daysBefore,prepStatus,feePaise,refundPaise,policyRule}` |
| POST | /scheduled-meals/:id/cancel | applies the quote, records a simulated refund |
| GET | /partner/schedule?from&to | PARTNER: upcoming meals to plan ingredients |
| PATCH | /partner/scheduled-meals/:id/prep | `{prepStatus}` |

## Implementation status
Authentication, catalog, group-cart, scheduling, partner profile registration, partner menu CRUD, partner orders, simulated delivery assignment, packaging returns, QR verification, rewards, and recycling-partner authorization are implemented. Admin partner verification and Swiggy MCP integration remain planned.

## Separate media and cache services
Cloudinary stores menu image files; PostgreSQL stores the `MenuItem.imageUrl` and `MenuItem.imagePublicId` metadata. Redis is an independent optional cache for vendor listings and menus (60-second TTL); it does not store image files or replace PostgreSQL.

## R3 Partners
| GET | /partners/me | PARTNER; returns the authenticated partner's vendor profile or `null` |
| POST | /partners/register | PARTNER; `{name,type:"MESS"|"TIFFIN",fssaiNo?,verificationDocumentRef?}` creates one owned vendor profile |
| PATCH | /partners/me/verification | PARTNER; updates its own FSSAI number or food-safety document reference; changing evidence clears the existing trust badge |
| GET | /partner/menu-items | PARTNER; lists the authenticated partner's menu |
| POST | /partner/menu-items | PARTNER; `{name,pricePaise,veg,slot?,available?}`; integer paise price is server-validated |
| PATCH | /partner/menu-items/:id | PARTNER; partial menu fields; only items owned by the authenticated partner |
| DELETE | /partner/menu-items/:id | PARTNER; only items owned by the authenticated partner |
| PUT | /partner/menu-items/:id/image | PARTNER; multipart field `image`, JPEG/PNG/WebP, maximum 5 MB; uploaded to Cloudinary and URL/public ID stored on MenuItem |
| GET | /partner/orders | PARTNER; only paid, non-cancelled orders for the authenticated partner's vendor |
| PATCH | /partner/orders/:id/status | PARTNER; `{status}`; PLACED → ACCEPTED → PREPARING, cancellation allowed before delivery; server rejects invalid transitions and ignores client price fields |
| POST | /orders/:id/assign-delivery | PARTNER; only the owning partner can assign a PREPARING order; selects an available seeded RIDER and sets the order OUT_FOR_DELIVERY |
| GET | /rider/deliveries | RIDER; assigned active deliveries |
| PATCH | /rider/deliveries/:deliveryId/status | RIDER; `{status:"PICKED_UP"|"DELIVERED"}`; assigned rider only, and delivery/order statuses advance together |
| GET | /admin/partners | ADMIN; lists unverified mess/tiffin partners with FSSAI and document-reference details |
| POST | /admin/partners/:id/verify | ADMIN, `{businessChecked,foodSafetyChecked}`; records reviewer/checklist and grants the trust badge only when both checks pass and FSSAI/document details are present |

## R4 Packaging
| POST | /orders/:id/containers | PARTNER; `{packagingType:"REUSABLE_CONTAINER"|"APPROVED_RECYCLABLE",quantity}`; only for the partner's PREPARING order; reusable stock is reissued with a rotated QR token when available |
| GET | /containers/returnable | CUSTOMER; packaging from completed deliveries that remains eligible for return; includes each eligible container's `qrPayload` |
| GET | /containers/:id/qr | CUSTOMER; returns `{qrPayload}` only for their own eligible packaging after its order is delivered |
| POST | /container-returns/verify | RIDER, `{qrToken,deliveryId}`; assigned rider and PICKED_UP delivery required; only the same customer can return packaging from an earlier delivered order; repeat scans return 409 and do not award again |
| GET | /rewards | CUSTOMER; points balance, rupee-equivalent value, configured points per return, and recent ledger entries |
| GET | /partner/containers | PARTNER; returned packaging awaiting sanitation or recycling for its own vendor |
| GET | /partner/recycling-partners | PARTNER; currently authorized recycling partners available for assignment |
| GET | /admin/recycling-partners | ADMIN; list registered recycling partners and authorization state |
| POST | /admin/recycling-partners | ADMIN; `{name}` creates an unauthorized registry entry |
| PATCH | /admin/recycling-partners/:id | ADMIN; `{authorized:boolean}` authorizes or revokes a recycling partner |
| PATCH | /containers/:id/status | Owning PARTNER or ADMIN; reusable path is RETURNED → SANITIZING → REUSABLE; recyclable path is RETURNED → RECYCLED and requires an authorized `recyclingPartnerId`; invalid transitions or unauthorized recyclers are rejected |

`CONTAINER_RETURN_POINTS` configures points awarded per verified return (default `10`, as specified in `REQUIREMENTS.md`; one point is equivalent to ₹1). QR tokens are generated server-side and rotated when reusable stock is issued again.

## Swiggy MCP (optional)
| GET | /swiggy/restaurants?q= | server calls the Swiggy Food MCP `search_restaurants` tool; falls back to the local catalog on error. Requires a connected Swiggy session. |

Tool names beyond `search_restaurants` and `get_addresses` are not confirmed in the docs; discover them with `tools/list`.
