# Database Schema

> **Corrected 18 Dec 2026 (validated with the Prisma 6.19 schema validator).** The original block was not valid Prisma:
> (1) `generator`, `datasource` and `enum` blocks were written on one line, which Prisma does not allow; (2) `GroupCartMember`
> was missing the opposite relation field required by `GroupCart.members`. Both are fixed below and in `docs/schema.prisma`.
> **Pin Prisma 6** (`prisma@6.19.3`, `@prisma/client@6.19.3`). Prisma 7 (what a plain `npm i prisma` installs today) rejects
> `url = env("DATABASE_URL")` inside the schema.


PostgreSQL via Prisma. Money is stored as **integer paise** (never floats). Entity ideas come from repo B's ERD (restaurant, dish, address); the rest is new for the PDF features.

## Prisma models

```prisma
generator client {
  provider = "prisma-client-js"
}
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  CUSTOMER
  PARTNER
  RIDER
  ADMIN
}
enum VendorType {
  RESTAURANT
  MESS
  TIFFIN
}
enum SplitMode {
  BY_ITEMS
  EQUAL
}
enum OrderStatus {
  PLACED
  ACCEPTED
  PREPARING
  OUT_FOR_DELIVERY
  DELIVERED
  CANCELLED
}
enum MealSlot {
  BREAKFAST
  LUNCH
  DINNER
}
enum PrepStatus {
  NOT_STARTED
  STARTED
  READY
}
enum ContainerStatus {
  WITH_CUSTOMER
  RETURNED
  SANITIZING
  REUSABLE
  RECYCLED
}
enum PackagingType {
  REUSABLE_CONTAINER
  APPROVED_RECYCLABLE
}

model User {
  id String @id @default(cuid())
  name String
  email String @unique
  phone String @unique
  passwordHash String
  role Role @default(CUSTOMER)
  createdAt DateTime @default(now())
  addresses Address[]
  vendor Vendor?
  rewards RewardLedger[]
}

model Address {
  id String @id @default(cuid())
  userId String
  label String
  line1 String
  city String
  pincode String
  user User @relation(fields: [userId], references: [id])
  @@index([userId])
}

model Vendor {
  id String @id @default(cuid())
  ownerId String @unique
  name String
  type VendorType
  verified Boolean @default(false)          // trust badge
  verifiedAt DateTime?
  fssaiNo String?
  verificationDocumentRef String?           // demo text reference to food-safety documents
  menu MenuItem[]
  verifications VendorVerification[]
  owner User @relation(fields: [ownerId], references: [id])
}

model VendorVerification {
  id String @id @default(cuid())
  vendorId String
  businessChecked Boolean
  foodSafetyChecked Boolean
  reviewedBy String
  reviewedAt DateTime @default(now())
  vendor Vendor @relation(fields: [vendorId], references: [id])
}

model MenuItem {
  id String @id @default(cuid())
  vendorId String
  name String
  pricePaise Int
  veg Boolean
  slot MealSlot?                             // for tiffin/mess menus
  imageUrl String?
  imagePublicId String?                      // Cloudinary asset identifier; image bytes stay in Cloudinary
  available Boolean @default(true)
  vendor Vendor @relation(fields: [vendorId], references: [id])
  @@index([vendorId])
}

// R1 group ordering
model GroupCart {
  id String @id @default(cuid())
  code String @unique                        // invite code
  vendorId String
  addressId String?
  hostId String
  status String @default("OPEN")             // OPEN, CHECKED_OUT
  members GroupCartMember[]
  items GroupCartItem[]
}
model GroupCartMember {
  groupCartId String
  userId String
  groupCart GroupCart @relation(fields: [groupCartId], references: [id])
  @@id([groupCartId, userId])
}
model GroupCartItem {
  id String @id @default(cuid())
  groupCartId String
  addedById String
  menuItemId String
  qty Int
  unitPricePaise Int                         // snapshot
  groupCart GroupCart @relation(fields: [groupCartId], references: [id])
  @@index([groupCartId])
}

model Order {
  id String @id @default(cuid())
  vendorId String
  customerId String                          // host or single user
  addressId String
  groupCartId String? @unique
  scheduledMealId String? @unique
  splitMode SplitMode?
  totalPaise Int
  discountPaise Int @default(0)
  status OrderStatus @default(PLACED)
  createdAt DateTime @default(now())
  items OrderItem[]
  shares PaymentShare[]
  delivery Delivery?
}
model OrderItem {
  id String @id @default(cuid())
  orderId String
  menuItemId String
  addedById String
  qty Int
  unitPricePaise Int
  order Order @relation(fields: [orderId], references: [id])
}
model PaymentShare {                          // one row per person
  id String @id @default(cuid())
  orderId String
  userId String
  amountPaise Int
  status String @default("PAID_SIMULATED")
  order Order @relation(fields: [orderId], references: [id])
  @@unique([orderId, userId])
}

// R2 scheduling
model MealSchedule {
  id String @id @default(cuid())
  userId String
  vendorId String
  addressId String
  title String
  meals ScheduledMeal[]
}
model ScheduledMeal {
  id String @id @default(cuid())
  scheduleId String
  date DateTime @db.Date
  slot MealSlot
  menuItemIds String[]
  amountPaise Int
  prepStatus PrepStatus @default(NOT_STARTED)
  status String @default("SCHEDULED")         // SCHEDULED, CANCELLED, FULFILLED
  cancelledAt DateTime?
  feePaise Int?
  refundPaise Int?
  schedule MealSchedule @relation(fields: [scheduleId], references: [id])
  @@unique([scheduleId, date, slot])
  @@index([date])
}
model CancellationPolicy {                    // configurable, see Open item O1
  id String @id @default(cuid())
  minDaysBefore Int                           // applies when daysBefore >= this
  prepStarted Boolean
  refundPercent Int
}

// R3 delivery partners (simulated assignment)
model Delivery {
  id String @id @default(cuid())
  orderId String @unique
  riderId String?
  status String @default("UNASSIGNED")
  order Order @relation(fields: [orderId], references: [id])
}

// R4 packaging
model Container {
  id String @id @default(cuid())
  qrToken String @unique
  vendorId String
  reusable Boolean
  packagingType PackagingType?               // null for legacy/unclassified stock
  status ContainerStatus @default(WITH_CUSTOMER)
  issuedToId String?
  orderId String?
  recyclingPartnerId String?
  recyclingPartner RecyclingPartner? @relation(fields: [recyclingPartnerId], references: [id], onDelete: SetNull)
  @@index([issuedToId, status])
  @@index([recyclingPartnerId])
}
model RecyclingPartner {
  id String @id @default(cuid())
  name String @unique
  authorized Boolean @default(false)
  createdAt DateTime @default(now())
  containers Container[]
}
model ContainerReturn {
  id String @id @default(cuid())
  containerId String
  deliveryId String
  verifiedAt DateTime @default(now())
  pointsAwarded Int
  @@unique([containerId, deliveryId])
}
model RewardLedger {
  id String @id @default(cuid())
  userId String
  points Int                                  // positive earn, negative redeem
  reason String
  createdAt DateTime @default(now())
  user User @relation(fields: [userId], references: [id])
  @@index([userId])
}
```

## Constraints worth keeping
- `ScheduledMeal` unique on (schedule, date, slot): one meal per slot per day.
- `PaymentShare` unique on (order, user): one share per person.
- `ContainerReturn` unique on (container, delivery): a return cannot be recorded twice for the same delivery.
- `Container.packagingType` is nullable for existing unclassified inventory; only explicitly classified reusable or approved-recyclable packaging is eligible for returns.
- Only ADMIN users can manage the recycling-partner registry; a partner can mark recyclable packaging as recycled only by assigning an authorized registry entry.
- The sum of `PaymentShare.amountPaise` must equal `Order.totalPaise - discountPaise`. This is asserted in a unit test and in the service in the same transaction.
- Prices are snapshotted into cart and order items so later menu edits don't change old orders.

## Split rounding rule
Equal split uses integer paise: base = floor(total / n); the first (total mod n) people pay 1 paise more. Total is always exact.
