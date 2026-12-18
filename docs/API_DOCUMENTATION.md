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
| GET | /vendors?type=&q=&verified= (Public) | list with trust badge flag |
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
Authentication, catalog, group-cart, scheduling, partner profile registration, partner menu CRUD, and partner menu-photo endpoints above are implemented. The schedule lookup endpoint is an implementation addition needed by the planner. Order administration, delivery matching, R4 packaging and rewards, and Swiggy MCP integration remain planned and are not available as API routes yet.

## Separate media and cache services
Cloudinary stores menu image files; PostgreSQL stores the `MenuItem.imageUrl` and `MenuItem.imagePublicId` metadata. Redis is an independent optional cache for vendor listings and menus (60-second TTL); it does not store image files or replace PostgreSQL.

## R3 Partners
| GET | /partners/me | PARTNER; returns the authenticated partner's vendor profile or `null` |
| POST | /partners/register | PARTNER; `{name,type:"MESS"|"TIFFIN",fssaiNo?}` creates one owned vendor profile |
| GET | /partner/menu-items | PARTNER; lists the authenticated partner's menu |
| POST | /partner/menu-items | PARTNER; `{name,pricePaise,veg,slot?,available?}`; integer paise price is server-validated |
| PATCH | /partner/menu-items/:id | PARTNER; partial menu fields; only items owned by the authenticated partner |
| DELETE | /partner/menu-items/:id | PARTNER; only items owned by the authenticated partner |
| PUT | /partner/menu-items/:id/image | PARTNER; multipart field `image`, JPEG/PNG/WebP, maximum 5 MB; uploaded to Cloudinary and URL/public ID stored on MenuItem |
| GET | /partner/orders | PARTNER |
| PATCH | /partner/orders/:id/status | PARTNER |
| POST | /orders/:id/assign-delivery | PARTNER; simulated rider match |
| POST | /admin/partners/:id/verify | ADMIN, `{businessChecked,foodSafetyChecked}`; the badge is granted only if both are true |

## R4 Packaging
| POST | /orders/:id/containers | issue containers (each gets a `qrToken`) |
| GET | /containers/:id/qr | QR image payload |
| POST | /container-returns/verify | RIDER, `{qrToken,deliveryId}`; awards points once per container (409 on a repeat scan) |
| GET | /rewards | balance and ledger |
| PATCH | /containers/:id/status | ADMIN or PARTNER, to SANITIZING, REUSABLE or RECYCLED |

## Swiggy MCP (optional)
| GET | /swiggy/restaurants?q= | server calls the Swiggy Food MCP `search_restaurants` tool; falls back to the local catalog on error. Requires a connected Swiggy session. |

Tool names beyond `search_restaurants` and `get_addresses` are not confirmed in the docs; discover them with `tools/list`.
