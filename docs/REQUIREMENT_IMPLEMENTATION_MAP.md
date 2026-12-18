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
| R3.3 receive orders from students | Not implemented | `GET /partner/orders`, `PATCH /partner/orders/:id/status` (planned) | Order | Planned |
| R3.4 connect with delivery partners | Not implemented | `POST /orders/:id/assign-delivery` (planned) | Delivery, planned delivery-partner model | Planned |
| R3.5 trust badge after checks | Seeded vendors can display a badge; admin review flow is outstanding | `POST /admin/partners/:id/verify` (planned) | Vendor, VendorVerification | In progress |
| R4.1 return containers on later delivery | Not implemented | `POST /deliveries/:id/container-returns` (planned) | Container, ContainerReturn (planned) | Planned |
| R4.2 QR verification | Not implemented | `POST /container-returns/verify` (planned) | Container.qrToken (planned) | Planned |
| R4.3 points or discount | Not implemented | `GET /rewards` (planned) | RewardLedger (planned) | Planned |
| R4.4 clean/sanitize or recycle | Not implemented | `PATCH /containers/:id/status` (planned) | Container.status (planned) | Planned |
| P5 simulated payment and delivery | Group checkout records simulated payment shares; delivery simulation not implemented | Checkout endpoint; delivery endpoints planned | PaymentShare, planned Delivery | In progress |
| H1 Swiggy MCP | "Discover via Swiggy" source toggle | `GET /swiggy/restaurants` | none (pass-through, cached) | Planned |
| X1 to X4 (optional) | later | later | later | Not started |
