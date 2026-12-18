CREATE TYPE "PackagingType" AS ENUM ('REUSABLE_CONTAINER', 'APPROVED_RECYCLABLE');

ALTER TABLE "Container"
ADD COLUMN "packagingType" "PackagingType";

CREATE INDEX "Delivery_riderId_status_idx" ON "Delivery"("riderId", "status");
CREATE INDEX "Container_issuedToId_status_idx" ON "Container"("issuedToId", "status");
CREATE UNIQUE INDEX "ContainerReturn_containerId_deliveryId_key"
ON "ContainerReturn"("containerId", "deliveryId");

CREATE TABLE "RecyclingPartner" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "authorized" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RecyclingPartner_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RecyclingPartner_name_key" ON "RecyclingPartner"("name");

ALTER TABLE "Container"
ADD COLUMN "recyclingPartnerId" TEXT;

CREATE INDEX "Container_recyclingPartnerId_idx" ON "Container"("recyclingPartnerId");

ALTER TABLE "Container"
ADD CONSTRAINT "Container_recyclingPartnerId_fkey"
FOREIGN KEY ("recyclingPartnerId") REFERENCES "RecyclingPartner"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
