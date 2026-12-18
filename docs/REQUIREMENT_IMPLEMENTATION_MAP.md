# Requirement to Implementation Map

Status values: Planned, In progress, Done, Tested. Status reflects the current implementation; see `PROGRESS_TRACKER.md` for test evidence.

| Req | Frontend (feature/page) | Backend API | DB models | Status |
|---|---|---|---|---|
| R1.1 shared cart, each adds own dishes | `frontend/src/pages/GroupCartPage.tsx`, `JoinGroupPage`, `CartPage` | `POST /group-carts`, `POST /group-carts/join`, `POST /group-carts/:id/items`, `DELETE /group-carts/:id/items/:itemId` | GroupCart, GroupCartMember, GroupCartItem | Tested |
| R1.2 same vendor | Group cart vendor lock | Server rejects items from another vendor | GroupCart.vendorId | Tested |
| R1.3 one common address | Group cart address selection | `PATCH /group-carts/:id` (host sets addressId) | GroupCart.addressId, Address | Tested |
| R1.4a pay what you ordered | Group checkout, BY_ITEMS | `POST /group-carts/:id/checkout` with `splitMode=BY_ITEMS` | Order, OrderItem, PaymentShare | Tested |
| R1.4b split equally | Group checkout, EQUAL | Same checkout route with `splitMode=EQUAL` (integer-paise remainder handling) | Order, OrderItem, PaymentShare | Tested |
| R2.1 schedule breakfast/lunch/dinner | `frontend/src/pages/SchedulePage.tsx` | `POST /schedules`, `GET /schedules/:id`, `POST /schedules/:id/meals` | MealSchedule, ScheduledMeal | Tested |
| R2.2 partner sees upcoming schedule | `frontend/src/pages/PartnerSchedulePage.tsx` | `GET /partner/schedule?from&to`, `PATCH /partner/scheduled-meals/:id/prep` | ScheduledMeal.prepStatus | Done |
| R2.3 change menu up to 10 days before | Schedule planner disables edits inside cutoff | `PATCH /scheduled-meals/:id` (server-enforced cutoff) | ScheduledMeal.date, menuItemIds | Tested |
| R2.4 fees and refunds by timing and prep | Schedule cancellation quote/dialog | `GET /scheduled-meals/:id/cancel-quote`, `POST /scheduled-meals/:id/cancel` | CancellationPolicy, ScheduledMeal.prepStatus, feePaise, refundPaise | Tested |
| R3.1 partner registration | Partner page registers a MESS/TIFFIN business tied to its authenticated account | `GET /partners/me`, `POST /partners/register` (PARTNER only; one profile per user) | User, Vendor | Done |
| R3.2 upload menus | Partner page supports menu item create/list/edit/remove and image upload | `GET/POST /partner/menu-items`, `PATCH/DELETE /partner/menu-items/:id`, `PUT /partner/menu-items/:id/image`; price is validated integer paise and vendor ownership enforced | MenuItem, MenuItem.imageUrl, MenuItem.imagePublicId | Done |
| R3.3 receive orders from students | `frontend/src/pages/PartnerOrdersPage.tsx` | `GET /partner/orders`, `PATCH /partner/orders/:id/status`; server enforces partner vendor ownership, paid shares, and valid order transitions | Order, OrderItem, PaymentShare | Done |
| R3.4 connect with delivery partners | `PartnerOrdersPage` and `RiderDeliveriesPage` | `POST /orders/:id/assign-delivery`, `GET /rider/deliveries`, `PATCH /rider/deliveries/:deliveryId/status`; simulated assignment only | Delivery, User (RIDER) | Done |
| R3.5 trust badge after checks | Partner submits FSSAI number and food-safety document reference; admin reviews both checks | `GET /admin/partners`, `POST /admin/partners/:id/verify`, `PATCH /partners/me/verification`; server records reviewer and grants the badge only when both checks pass | Vendor, VendorVerification | In progress — local implementation/build pass; migration and API integration test pending |
| R4.1 return containers on later delivery | `PartnerOrdersPage`, `RewardsPage`, `RiderDeliveriesPage` | `POST /orders/:id/containers`, `GET /containers/returnable`, `POST /container-returns/verify`; source delivery must be completed and return must occur on a later delivery for the same customer | Container, ContainerReturn, Delivery | Done |
| R4.2 QR verification | Customer QR display and rider camera/manual scan | `GET /containers/returnable` returns the eligible customer's QR payloads; `GET /containers/:id/qr` remains ownership-checked; `POST /container-returns/verify` enforces one-time state update and unique container/delivery return record | Container.qrToken, ContainerReturn | In progress — API integration assertion added; staging verification pending |
| R4.3 points or discount | Rewards balance, equivalent discount value, and ledger | `GET /rewards`; `CONTAINER_RETURN_POINTS` defaults to 10 points, 1 point = ₹1 | RewardLedger, ContainerReturn.pointsAwarded | Done |
| R4.4 clean/sanitize or recycle | Partner packaging page and admin recycling-partner registry | `PATCH /containers/:id/status` enforces package-specific transitions and requires an authorized recycler for recyclable material; admin-only registry endpoints control authorization | Container.status, Container.packagingType, RecyclingPartner | Done |
| P5 simulated payment and delivery | Simulated group shares and rider assignment; no courier integration | Checkout and simulated delivery endpoints | PaymentShare, Delivery | Done |
| H1 Swiggy MCP | "Discover via Swiggy" source toggle | `GET /swiggy/restaurants` | none (pass-through, cached) | Planned |
| X1 to X4 (optional) | later | later | later | Not started |
