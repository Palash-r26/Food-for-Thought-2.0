import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OrderStatus, Role } from "@prisma/client";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { env } from "../src/config/env.js";
import { prisma } from "../src/lib/prisma.js";

type Session = {
  token: string;
  user: { id: string; email: string; phone: string; role: string };
};

const createdUserIds: string[] = [];
const createdAddressIds: string[] = [];
const createdCartIds: string[] = [];
const createdOrderIds: string[] = [];
const createdScheduleIds: string[] = [];
const createdMealIds: string[] = [];
const createdVendorIds: string[] = [];
const createdMenuItemIds: string[] = [];
const createdDeliveryIds: string[] = [];
const createdContainerIds: string[] = [];
const createdRecyclingPartnerIds: string[] = [];

async function createCustomer(): Promise<Session> {
  const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
  const response = await request(app)
    .post("/api/v1/auth/register")
    .send({
      name: "API Test Student",
      email: `test-${suffix}@example.test`,
      phone: `+91${suffix}`,
      password: "TestPass123!",
      role: "CUSTOMER",
    })
    .expect(201);
  createdUserIds.push(response.body.user.id);
  return response.body as Session;
}

async function createAddress(userId: string) {
  const address = await prisma.address.create({
    data: {
      userId,
      label: "Test address",
      line1: "Test Hostel",
      city: "Mumbai",
      pincode: "400001",
    },
    select: { id: true },
  });
  createdAddressIds.push(address.id);
  return address.id;
}

async function seedVendorAndItems() {
  const vendor = await prisma.vendor.findFirst({
    where: { type: "RESTAURANT" },
    select: { id: true },
  });
  const otherVendor = await prisma.vendor.findFirst({
    where: { type: "RESTAURANT", id: { not: vendor?.id } },
    select: { id: true },
  });
  const menuItem = vendor
    ? await prisma.menuItem.findFirst({
        where: { vendorId: vendor.id, available: true },
        select: { id: true },
      })
    : null;
  const otherMenuItem = otherVendor
    ? await prisma.menuItem.findFirst({
        where: { vendorId: otherVendor.id, available: true },
        select: { id: true },
      })
    : null;
  if (!vendor || !menuItem || !otherMenuItem) {
    throw new Error("API tests require seeded restaurant vendors and menu items.");
  }
  return { vendorId: vendor.id, menuItemId: menuItem.id, otherMenuItemId: otherMenuItem.id };
}

afterAll(async () => {
  if (createdDeliveryIds.length) {
    await prisma.containerReturn.deleteMany({ where: { deliveryId: { in: createdDeliveryIds } } });
  }
  if (createdUserIds.length) {
    await prisma.rewardLedger.deleteMany({ where: { userId: { in: createdUserIds } } });
  }
  if (createdContainerIds.length) {
    await prisma.container.deleteMany({ where: { id: { in: createdContainerIds } } });
  }
  if (createdRecyclingPartnerIds.length) {
    await prisma.recyclingPartner.deleteMany({ where: { id: { in: createdRecyclingPartnerIds } } });
  }
  if (createdVendorIds.length) {
    await prisma.vendorVerification.deleteMany({ where: { vendorId: { in: createdVendorIds } } });
  }
  if (createdDeliveryIds.length) {
    await prisma.delivery.deleteMany({ where: { id: { in: createdDeliveryIds } } });
  }
  if (createdMenuItemIds.length) await prisma.menuItem.deleteMany({ where: { id: { in: createdMenuItemIds } } });
  if (createdVendorIds.length) await prisma.vendor.deleteMany({ where: { id: { in: createdVendorIds } } });
  if (createdCartIds.length) {
    await prisma.groupCartItem.deleteMany({
      where: { groupCartId: { in: createdCartIds } },
    });
    await prisma.groupCartMember.deleteMany({
      where: { groupCartId: { in: createdCartIds } },
    });
  }
  if (createdOrderIds.length) {
    await prisma.orderItem.deleteMany({ where: { orderId: { in: createdOrderIds } } });
    await prisma.paymentShare.deleteMany({ where: { orderId: { in: createdOrderIds } } });
    await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } });
  }
  if (createdMealIds.length) {
    await prisma.scheduledMeal.deleteMany({ where: { id: { in: createdMealIds } } });
  }
  if (createdScheduleIds.length) {
    await prisma.mealSchedule.deleteMany({ where: { id: { in: createdScheduleIds } } });
  }
  if (createdAddressIds.length) {
    await prisma.address.deleteMany({ where: { id: { in: createdAddressIds } } });
  }
  if (createdUserIds.length) {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  await prisma.$disconnect();
});

async function createPartnerProfile(name: string) {
  const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
  const session = await request(app).post("/api/v1/auth/register").send({
    name,
    email: `partner-${suffix}@example.test`,
    phone: `+91${suffix}`,
    password: "TestPass123!",
    role: "PARTNER",
  }).expect(201);
  createdUserIds.push(session.body.user.id);
  const profile = await request(app)
    .post("/api/v1/partners/register")
    .set("Authorization", `Bearer ${session.body.token}`)
    .send({ name: `${name} Kitchen`, type: "TIFFIN" })
    .expect(201);
  createdVendorIds.push(profile.body.vendor.id);
  return { ...session.body, vendorId: profile.body.vendor.id } as Session & { vendorId: string };
}

async function createRider() {
  const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
  const user = await prisma.user.create({
    data: {
      name: "API Test Rider",
      email: `rider-${suffix}@example.test`,
      phone: `+91${suffix}`,
      passwordHash: await bcrypt.hash("TestPass123!", 4),
      role: Role.RIDER,
    },
  });
  createdUserIds.push(user.id);
  return {
    token: jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, { expiresIn: "1h" }),
    user: { id: user.id, email: user.email, phone: user.phone, role: user.role },
  } satisfies Session;
}

async function createAdmin(): Promise<Session> {
  const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
  const user = await prisma.user.create({
    data: {
      name: "API Test Admin",
      email: `admin-${suffix}@example.test`,
      phone: `+91${suffix}`,
      passwordHash: await bcrypt.hash("TestPass123!", 4),
      role: Role.ADMIN,
    },
  });
  createdUserIds.push(user.id);
  return {
    token: jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, { expiresIn: "1h" }),
    user: { id: user.id, email: user.email, phone: user.phone, role: user.role },
  } satisfies Session;
}

async function createOrderFixture(
  vendorId: string,
  customerId: string,
  status: OrderStatus,
  createdAt = new Date(),
) {
  const order = await prisma.order.create({
    data: {
      vendorId,
      customerId,
      addressId: "api-test-address",
      totalPaise: 2500,
      status,
      createdAt,
    },
  });
  createdOrderIds.push(order.id);
  return order;
}

describe("partner profile and menu API", () => {
  it("registers owned vendor profiles and validates, updates, and deletes owned menu items", async () => {
    const partner = await request(app).post("/api/v1/auth/register").send({
      name: "CRUD Partner", email: `crud-${randomUUID()}@example.test`, phone: `+91${randomUUID().replace(/-/g, "").slice(0, 10)}`, password: "TestPass123!", role: "PARTNER",
    }).expect(201);
    createdUserIds.push(partner.body.user.id);
    const customer = await createCustomer();

    await request(app).post("/api/v1/partners/register").set("Authorization", `Bearer ${customer.token}`).send({ name: "Nope", type: "MESS" }).expect(403);
    await request(app).post("/api/v1/partners/register").set("Authorization", `Bearer ${partner.body.token}`).send({ name: "x", type: "RESTAURANT" }).expect(400);
    const profile = await request(app).post("/api/v1/partners/register").set("Authorization", `Bearer ${partner.body.token}`).send({ name: "Campus Mess", type: "MESS", fssaiNo: "FSSAI-TEST" }).expect(201);
    createdVendorIds.push(profile.body.vendor.id);
    expect((await request(app).get("/api/v1/partners/me").set("Authorization", `Bearer ${partner.body.token}`).expect(200)).body.vendor.name).toBe("Campus Mess");
    await request(app).post("/api/v1/partners/register").set("Authorization", `Bearer ${partner.body.token}`).send({ name: "Again", type: "TIFFIN" }).expect(409);

    const badPrice = await request(app).post("/api/v1/partner/menu-items").set("Authorization", `Bearer ${partner.body.token}`).send({ name: "Dal", pricePaise: 0.99, veg: true }).expect(400);
    expect(badPrice.body.error.code).toBe("VALIDATION_ERROR");
    const created = await request(app).post("/api/v1/partner/menu-items").set("Authorization", `Bearer ${partner.body.token}`).send({ name: "Dal", pricePaise: 1250, veg: true, slot: "LUNCH" }).expect(201);
    createdMenuItemIds.push(created.body.item.id);
    expect(created.body.item.pricePaise).toBe(1250);
    const other = await request(app).post("/api/v1/auth/register").send({ name: "Other Partner", email: `other-${randomUUID()}@example.test`, phone: `+91${randomUUID().replace(/-/g, "").slice(0, 10)}`, password: "TestPass123!", role: "PARTNER" }).expect(201);
    createdUserIds.push(other.body.user.id);
    await request(app).patch(`/api/v1/partner/menu-items/${created.body.item.id}`).set("Authorization", `Bearer ${other.body.token}`).send({ pricePaise: 1 }).expect(404);
    const updated = await request(app).patch(`/api/v1/partner/menu-items/${created.body.item.id}`).set("Authorization", `Bearer ${partner.body.token}`).send({ pricePaise: 1500, available: false }).expect(200);
    expect(updated.body.item).toMatchObject({ pricePaise: 1500, available: false });
    await request(app).delete(`/api/v1/partner/menu-items/${created.body.item.id}`).set("Authorization", `Bearer ${other.body.token}`).expect(404);
    await request(app).delete(`/api/v1/partner/menu-items/${created.body.item.id}`).set("Authorization", `Bearer ${partner.body.token}`).expect(204);
    createdMenuItemIds.pop();
  });
});

describe("admin partner verification API", () => {
  it("only grants the trust badge after both admin checks and revokes it when partner evidence changes", async () => {
    const partner = await createPartnerProfile("Verification Partner");
    const admin = await createAdmin();
    const partnerVendorResponse = await request(app)
      .get("/api/v1/partners/me")
      .set("Authorization", `Bearer ${partner.token}`)
      .expect(200);
    const vendorId = partnerVendorResponse.body.vendor.id as string;
    expect(partnerVendorResponse.body.vendor.verified).toBe(false);

    await request(app)
      .get("/api/v1/admin/partners")
      .set("Authorization", `Bearer ${partner.token}`)
      .expect(403);
    const pending = await request(app)
      .get("/api/v1/admin/partners")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(pending.body.vendors).toContainEqual(
      expect.objectContaining({ id: vendorId, fssaiNo: null, verificationDocumentRef: null }),
    );

    await request(app)
      .post(`/api/v1/admin/partners/${vendorId}/verify`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ businessChecked: true, foodSafetyChecked: true })
      .expect(409);

    const submitted = await request(app)
      .patch("/api/v1/partners/me/verification")
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ fssaiNo: "FSSAI-TEST-123", verificationDocumentRef: "safety-document-reference" })
      .expect(200);
    expect(submitted.body.vendor).toMatchObject({
      fssaiNo: "FSSAI-TEST-123",
      verificationDocumentRef: "safety-document-reference",
      verified: false,
    });

    const partialReview = await request(app)
      .post(`/api/v1/admin/partners/${vendorId}/verify`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ businessChecked: true, foodSafetyChecked: false })
      .expect(200);
    expect(partialReview.body.vendor.verified).toBe(false);

    const approved = await request(app)
      .post(`/api/v1/admin/partners/${vendorId}/verify`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ businessChecked: true, foodSafetyChecked: true })
      .expect(200);
    expect(approved.body.vendor).toMatchObject({ id: vendorId, verified: true });
    const verification = await prisma.vendorVerification.findUniqueOrThrow({
      where: { id: approved.body.verification.id },
    });
    expect(verification.reviewedBy).toBe(admin.user.id);
    expect(verification.businessChecked && verification.foodSafetyChecked).toBe(true);

    const changedEvidence = await request(app)
      .patch("/api/v1/partners/me/verification")
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ verificationDocumentRef: "updated-document-reference" })
      .expect(200);
    expect(changedEvidence.body.vendor.verified).toBe(false);
    expect(changedEvidence.body.vendor.verifiedAt).toBeNull();
  });
});

describe("partner orders and simulated delivery API", () => {
  it("enforces vendor ownership, paid-order handling, status transitions, and rider assignment", async () => {
    const partner = await createPartnerProfile("Orders Partner");
    const otherPartner = await createPartnerProfile("Other Orders Partner");
    const customer = await createCustomer();
    const order = await createOrderFixture(partner.vendorId, customer.user.id, OrderStatus.PLACED);
    await prisma.paymentShare.create({
      data: { orderId: order.id, userId: customer.user.id, amountPaise: 2500, status: "PENDING" },
    });

    await request(app).get("/api/v1/partner/orders").expect(401);
    await request(app)
      .get("/api/v1/partner/orders")
      .set("Authorization", `Bearer ${customer.token}`)
      .expect(403);
    const otherPartnerOrders = await request(app)
      .get("/api/v1/partner/orders")
      .set("Authorization", `Bearer ${otherPartner.token}`)
      .expect(200);
    expect(otherPartnerOrders.body.orders).toHaveLength(0);
    const pendingOrders = await request(app)
      .get("/api/v1/partner/orders")
      .set("Authorization", `Bearer ${partner.token}`)
      .expect(200);
    expect(pendingOrders.body.orders).toHaveLength(0);
    await request(app)
      .patch(`/api/v1/partner/orders/${order.id}/status`)
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ status: "ACCEPTED" })
      .expect(409);
    await prisma.paymentShare.updateMany({
      where: { orderId: order.id },
      data: { status: "PAID" },
    });

    await request(app)
      .patch(`/api/v1/partner/orders/${order.id}/status`)
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ status: "PREPARING" })
      .expect(409);
    await request(app)
      .patch(`/api/v1/partner/orders/${order.id}/status`)
      .set("Authorization", `Bearer ${otherPartner.token}`)
      .send({ status: "ACCEPTED" })
      .expect(404);
    await request(app)
      .patch(`/api/v1/partner/orders/${order.id}/status`)
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ status: "ACCEPTED", totalPaise: 1 })
      .expect(200);
    expect((await prisma.order.findUnique({ where: { id: order.id } }))?.totalPaise).toBe(2500);
    await request(app)
      .patch(`/api/v1/partner/orders/${order.id}/status`)
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ status: "PREPARING" })
      .expect(200);

    const assignment = await request(app)
      .post(`/api/v1/orders/${order.id}/assign-delivery`)
      .set("Authorization", `Bearer ${otherPartner.token}`)
      .expect(404);
    expect(assignment.body.delivery).toBeUndefined();
    const assigned = await request(app)
      .post(`/api/v1/orders/${order.id}/assign-delivery`)
      .set("Authorization", `Bearer ${partner.token}`)
      .expect(201);
    createdDeliveryIds.push(assigned.body.delivery.id);
    expect(assigned.body.delivery).toMatchObject({
      status: "ASSIGNED",
      rider: { id: expect.any(String), name: expect.any(String) },
    });

    const rider = await prisma.user.findUniqueOrThrow({
      where: { id: assigned.body.delivery.rider.id },
    });
    const riderSession = {
      token: jwt.sign({ sub: rider.id, role: rider.role }, env.JWT_SECRET, { expiresIn: "1h" }),
      user: { id: rider.id, email: rider.email, phone: rider.phone, role: rider.role },
    } satisfies Session;
    await request(app)
      .patch(`/api/v1/rider/deliveries/${assigned.body.delivery.id}/status`)
      .set("Authorization", `Bearer ${riderSession.token}`)
      .send({ status: "DELIVERED" })
      .expect(409);
    await request(app)
      .patch(`/api/v1/rider/deliveries/${assigned.body.delivery.id}/status`)
      .set("Authorization", `Bearer ${riderSession.token}`)
      .send({ status: "PICKED_UP" })
      .expect(200);
    await request(app)
      .patch(`/api/v1/rider/deliveries/${assigned.body.delivery.id}/status`)
      .set("Authorization", `Bearer ${riderSession.token}`)
      .send({ status: "DELIVERED" })
      .expect(200);
    expect((await prisma.order.findUnique({ where: { id: order.id } }))?.status).toBe(OrderStatus.DELIVERED);
  }, 20_000);
});

describe("return and earn API", () => {
  it("issues owned packaging, verifies an earlier return once, awards points, and enforces processing transitions", async () => {
    const partner = await createPartnerProfile("Packaging Partner");
    const otherPartner = await createPartnerProfile("Other Packaging Partner");
    const customer = await createCustomer();
    const otherCustomer = await createCustomer();
    const riderSession = await createRider();
    const admin = await createAdmin();
    const priorOrder = await createOrderFixture(
      partner.vendorId,
      customer.user.id,
      OrderStatus.PREPARING,
      new Date(Date.now() - 24 * 60 * 60 * 1000),
    );

    const unauthorizedIssue = await request(app)
      .post(`/api/v1/orders/${priorOrder.id}/containers`)
      .set("Authorization", `Bearer ${otherPartner.token}`)
      .send({ packagingType: "REUSABLE_CONTAINER", quantity: 1 })
      .expect(404);
    expect(unauthorizedIssue.body.containers).toBeUndefined();
    const issued = await request(app)
      .post(`/api/v1/orders/${priorOrder.id}/containers`)
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ packagingType: "REUSABLE_CONTAINER", quantity: 1 })
      .expect(201);
    const containerId = issued.body.containers[0].id as string;
    createdContainerIds.push(containerId);
    expect((await request(app)
      .get("/api/v1/containers/returnable")
      .set("Authorization", `Bearer ${customer.token}`)
      .expect(200)).body.containers).toHaveLength(0);
    await prisma.order.update({
      where: { id: priorOrder.id },
      data: { status: OrderStatus.DELIVERED },
    });
    const returnableContainers = (await request(app)
      .get("/api/v1/containers/returnable")
      .set("Authorization", `Bearer ${customer.token}`)
      .expect(200)).body.containers;
    expect(returnableContainers).toHaveLength(1);
    expect(returnableContainers[0].qrPayload).toEqual(expect.any(String));

    const currentOrder = await createOrderFixture(
      partner.vendorId,
      customer.user.id,
      OrderStatus.OUT_FOR_DELIVERY,
    );
    const delivery = await prisma.delivery.create({
      data: {
        orderId: currentOrder.id,
        riderId: riderSession.user.id,
        status: "PICKED_UP",
      },
    });
    createdDeliveryIds.push(delivery.id);

    const wrongOwnerQr = await request(app)
      .get(`/api/v1/containers/${containerId}/qr`)
      .set("Authorization", `Bearer ${otherPartner.token}`)
      .expect(403);
    expect(wrongOwnerQr.body.qrPayload).toBeUndefined();
    await request(app)
      .get(`/api/v1/containers/${containerId}/qr`)
      .set("Authorization", `Bearer ${otherCustomer.token}`)
      .expect(404);
    const qr = await request(app)
      .get(`/api/v1/containers/${containerId}/qr`)
      .set("Authorization", `Bearer ${customer.token}`)
      .expect(200);
    expect(qr.body.qrPayload).toBe(returnableContainers[0].qrPayload);

    await request(app)
      .post("/api/v1/container-returns/verify")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ qrToken: qr.body.qrPayload, deliveryId: delivery.id })
      .expect(403);
    const verified = await request(app)
      .post("/api/v1/container-returns/verify")
      .set("Authorization", `Bearer ${riderSession.token}`)
      .send({ qrToken: qr.body.qrPayload, deliveryId: delivery.id })
      .expect(200);
    expect(verified.body).toMatchObject({
      containerReturn: { pointsAwarded: env.CONTAINER_RETURN_POINTS },
      rewardsBalance: env.CONTAINER_RETURN_POINTS,
      discountValuePaise: env.CONTAINER_RETURN_POINTS * 100,
    });
    await request(app)
      .post("/api/v1/container-returns/verify")
      .set("Authorization", `Bearer ${riderSession.token}`)
      .send({ qrToken: qr.body.qrPayload, deliveryId: delivery.id })
      .expect(409);

    const rewards = await request(app)
      .get("/api/v1/rewards")
      .set("Authorization", `Bearer ${customer.token}`)
      .expect(200);
    expect(rewards.body.balancePoints).toBe(env.CONTAINER_RETURN_POINTS);
    expect(rewards.body.entries).toHaveLength(1);

    await request(app)
      .patch(`/api/v1/containers/${containerId}/status`)
      .set("Authorization", `Bearer ${otherPartner.token}`)
      .send({ status: "SANITIZING" })
      .expect(404);
    await request(app)
      .patch(`/api/v1/containers/${containerId}/status`)
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ status: "SANITIZING" })
      .expect(200);
    await request(app)
      .patch(`/api/v1/containers/${containerId}/status`)
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ status: "REUSABLE" })
      .expect(200);
    await request(app)
      .patch(`/api/v1/containers/${containerId}/status`)
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ status: "RECYCLED", recyclingPartnerId: randomUUID() })
      .expect(409);

    const recyclableOrder = await createOrderFixture(
      partner.vendorId,
      customer.user.id,
      OrderStatus.PREPARING,
      new Date(Date.now() - 48 * 60 * 60 * 1000),
    );
    const recyclable = await request(app)
      .post(`/api/v1/orders/${recyclableOrder.id}/containers`)
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ packagingType: "APPROVED_RECYCLABLE", quantity: 1 })
      .expect(201);
    const recyclableContainerId = recyclable.body.containers[0].id as string;
    createdContainerIds.push(recyclableContainerId);
    await prisma.order.update({
      where: { id: recyclableOrder.id },
      data: { status: OrderStatus.DELIVERED },
    });
    const laterOrder = await createOrderFixture(
      partner.vendorId,
      customer.user.id,
      OrderStatus.OUT_FOR_DELIVERY,
      new Date(Date.now() + 1000),
    );
    const laterDelivery = await prisma.delivery.create({
      data: {
        orderId: laterOrder.id,
        riderId: riderSession.user.id,
        status: "PICKED_UP",
      },
    });
    createdDeliveryIds.push(laterDelivery.id);
    const recyclableQr = await request(app)
      .get(`/api/v1/containers/${recyclableContainerId}/qr`)
      .set("Authorization", `Bearer ${customer.token}`)
      .expect(200);
    const recyclableReturn = await request(app)
      .post("/api/v1/container-returns/verify")
      .set("Authorization", `Bearer ${riderSession.token}`)
      .send({ qrToken: recyclableQr.body.qrPayload, deliveryId: laterDelivery.id })
      .expect(200);
    expect(recyclableReturn.body.rewardsBalance).toBe(env.CONTAINER_RETURN_POINTS * 2);

    await request(app)
      .post("/api/v1/admin/recycling-partners")
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ name: "Unauthorized API Test Recycler" })
      .expect(403);
    const createdRecycler = await request(app)
      .post("/api/v1/admin/recycling-partners")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ name: `API Test Recycler ${randomUUID()}` })
      .expect(201);
    const recyclerId = createdRecycler.body.recyclingPartner.id as string;
    createdRecyclingPartnerIds.push(recyclerId);
    expect(createdRecycler.body.recyclingPartner.authorized).toBe(false);
    expect((await request(app)
      .get("/api/v1/partner/containers")
      .set("Authorization", `Bearer ${partner.token}`)
      .expect(200)).body.containers).toContainEqual(
      expect.objectContaining({ id: recyclableContainerId, status: "RETURNED" }),
    );
    expect((await request(app)
      .get("/api/v1/partner/containers")
      .set("Authorization", `Bearer ${otherPartner.token}`)
      .expect(200)).body.containers).toHaveLength(0);
    await request(app)
      .patch(`/api/v1/containers/${recyclableContainerId}/status`)
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ status: "RECYCLED" })
      .expect(400);
    await request(app)
      .patch(`/api/v1/containers/${recyclableContainerId}/status`)
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ status: "RECYCLED", recyclingPartnerId: recyclerId })
      .expect(409);
    await request(app)
      .patch(`/api/v1/admin/recycling-partners/${recyclerId}`)
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ authorized: true })
      .expect(403);
    await request(app)
      .patch(`/api/v1/admin/recycling-partners/${recyclerId}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ authorized: true })
      .expect(200);
    expect((await request(app)
      .get("/api/v1/partner/recycling-partners")
      .set("Authorization", `Bearer ${partner.token}`)
      .expect(200)).body.recyclingPartners).toContainEqual(
      expect.objectContaining({ id: recyclerId, name: createdRecycler.body.recyclingPartner.name }),
    );
    await request(app)
      .patch(`/api/v1/containers/${recyclableContainerId}/status`)
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ status: "RECYCLED", recyclingPartnerId: recyclerId })
      .expect(200);
    expect((await prisma.container.findUnique({ where: { id: recyclableContainerId } }))?.recyclingPartnerId).toBe(recyclerId);
    await request(app)
      .patch(`/api/v1/containers/${recyclableContainerId}/status`)
      .set("Authorization", `Bearer ${partner.token}`)
      .send({ status: "SANITIZING" })
      .expect(409);
  }, 20_000);
});

describe("authentication and catalog API", () => {
  it("hashes passwords and never returns passwordHash", async () => {
    const session = await createCustomer();
    const stored = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { passwordHash: true },
    });
    expect(stored?.passwordHash).toBeTruthy();
    expect(stored?.passwordHash).not.toBe("TestPass123!");
    expect(await bcrypt.compare("TestPass123!", stored!.passwordHash)).toBe(true);

    await request(app)
      .post("/api/v1/auth/login")
      .send({ email: session.user.email, password: "incorrect-password" })
      .expect(401);
    const me = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${session.token}`)
      .expect(200);
    expect(JSON.stringify(me.body)).not.toContain("passwordHash");
    expect(me.body.user.addresses).toEqual([]);
  });

  it("sets HttpOnly cookie, revokes tokens on logout, and supports account deletion", async () => {
    const session = await createCustomer();
    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: session.user.email, password: "TestPass123!" })
      .expect(200);

    const setCookie = login.headers["set-cookie"] as unknown as string[] | undefined;
    expect(setCookie?.some((c) => c.startsWith("accessToken=") && c.includes("HttpOnly"))).toBe(true);
    const cookiePair = setCookie![0].split(";")[0];

    await request(app).get("/api/v1/auth/me").set("Cookie", cookiePair).expect(200);
    await request(app).post("/api/v1/auth/logout").set("Authorization", `Bearer ${login.body.token}`).expect(204);
    await request(app).get("/api/v1/auth/me").set("Authorization", `Bearer ${login.body.token}`).expect(401);

    await request(app).delete("/api/v1/auth/me").set("Authorization", `Bearer ${session.token}`).expect(204);
    await request(app).get("/api/v1/auth/me").set("Authorization", `Bearer ${session.token}`).expect(401);
  });

  it("rejects customers from partner routes", async () => {
    const session = await createCustomer();
    await request(app)
      .get("/api/v1/partner/schedule?from=2026-12-18&to=2026-12-31")
      .set("Authorization", `Bearer ${session.token}`)
      .expect(403);
  });

  it("lists seeded vendors and their server-priced menu", async () => {
    const vendors = await request(app).get("/api/v1/vendors").expect(200);
    expect(vendors.body.vendors.length).toBeGreaterThan(0);
    const vendor = vendors.body.vendors[0] as { id: string };
    const menu = await request(app)
      .get(`/api/v1/vendors/${vendor.id}/menu`)
      .expect(200);
    expect(Array.isArray(menu.body.items)).toBe(true);
    expect(menu.body.items[0]).toHaveProperty("pricePaise");
  });

  it("searches available dish names and applies the vegetarian filter", async () => {
    const dishName = `Catalog Search ${randomUUID()}`;
    const vegetarianPartner = await createPartnerProfile("Veg Catalog");
    const nonVegetarianPartner = await createPartnerProfile("Nonveg Catalog");
    const vegetarianItem = await request(app)
      .post("/api/v1/partner/menu-items")
      .set("Authorization", `Bearer ${vegetarianPartner.token}`)
      .send({ name: dishName, pricePaise: 1500, veg: true })
      .expect(201);
    const nonVegetarianItem = await request(app)
      .post("/api/v1/partner/menu-items")
      .set("Authorization", `Bearer ${nonVegetarianPartner.token}`)
      .send({ name: dishName, pricePaise: 1800, veg: false })
      .expect(201);
    createdMenuItemIds.push(vegetarianItem.body.item.id, nonVegetarianItem.body.item.id);

    const allMatches = await request(app)
      .get("/api/v1/vendors")
      .query({ q: dishName })
      .expect(200);
    expect(allMatches.body.vendors.map((vendor: { id: string }) => vendor.id))
      .toEqual(expect.arrayContaining([vegetarianPartner.vendorId, nonVegetarianPartner.vendorId]));

    const vegetarianMatches = await request(app)
      .get("/api/v1/vendors")
      .query({ q: dishName, veg: "true" })
      .expect(200);
    expect(vegetarianMatches.body.vendors.map((vendor: { id: string }) => vendor.id))
      .toContain(vegetarianPartner.vendorId);
    expect(vegetarianMatches.body.vendors.map((vendor: { id: string }) => vendor.id))
      .not.toContain(nonVegetarianPartner.vendorId);
    expect(vegetarianMatches.body.vendors.find(
      (vendor: { id: string }) => vendor.id === vegetarianPartner.vendorId,
    )?.matchingItems).toEqual([
      expect.objectContaining({ id: vegetarianItem.body.item.id, veg: true }),
    ]);
  });

  it("allows configured browser origins and rejects unlisted origins", async () => {
    const origin = env.CORS_ORIGIN[0];
    const allowed = await request(app)
      .get("/api/v1/vendors")
      .set("Origin", origin)
      .expect(200);
    expect(allowed.headers["access-control-allow-origin"]).toBe(origin);

    await request(app)
      .get("/api/v1/vendors")
      .set("Origin", "https://unlisted.example")
      .expect(403);
  });

  it("restricts partner menu-photo management to authenticated partners", async () => {
    await request(app).get("/api/v1/partner/menu-items").expect(401);

    const customer = await createCustomer();
    await request(app)
      .get("/api/v1/partner/menu-items")
      .set("Authorization", `Bearer ${customer.token}`)
      .expect(403);

    const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
    const partner = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "API Test Partner",
        email: `partner-${suffix}@example.test`,
        phone: `+92${suffix}`,
        password: "TestPass123!",
        role: "PARTNER",
      })
      .expect(201);
    createdUserIds.push(partner.body.user.id);

    const invalidImage = await request(app)
      .put("/api/v1/partner/menu-items/not-a-real-item/image")
      .set("Authorization", `Bearer ${partner.body.token}`)
      .attach("image", Buffer.from("not an image"), {
        filename: "menu.jpg",
        contentType: "image/jpeg",
      })
      .expect(400);
    expect(invalidImage.body.error.code).toBe("INVALID_IMAGE_TYPE");
  });
});

describe("group cart API", () => {
  it("enforces vendor and membership rules and checks out once", async () => {
    const host = await createCustomer();
    const nonMember = await createCustomer();
    const addressId = await createAddress(host.user.id);
    const { vendorId, menuItemId, otherMenuItemId } = await seedVendorAndItems();

    const created = await request(app)
      .post("/api/v1/group-carts")
      .set("Authorization", `Bearer ${host.token}`)
      .send({ vendorId })
      .expect(201);
    createdCartIds.push(created.body.id);

    await request(app)
      .post(`/api/v1/group-carts/${created.body.id}/items`)
      .set("Authorization", `Bearer ${host.token}`)
      .send({ menuItemId, qty: 1 })
      .expect(201);
    await request(app)
      .post(`/api/v1/group-carts/${created.body.id}/items`)
      .set("Authorization", `Bearer ${host.token}`)
      .send({ menuItemId: otherMenuItemId, qty: 1 })
      .expect(409);
    await request(app)
      .get(`/api/v1/group-carts/${created.body.id}`)
      .set("Authorization", `Bearer ${nonMember.token}`)
      .expect(403);

    await request(app)
      .patch(`/api/v1/group-carts/${created.body.id}`)
      .set("Authorization", `Bearer ${host.token}`)
      .send({ addressId })
      .expect(204);
    const checkout = await request(app)
      .post(`/api/v1/group-carts/${created.body.id}/checkout`)
      .set("Authorization", `Bearer ${host.token}`)
      .send({ splitMode: "BY_ITEMS" })
      .expect(201);
    createdOrderIds.push(checkout.body.orderId);
    expect(checkout.body.shares.reduce(
      (sum: number, share: { amountPaise: number }) => sum + share.amountPaise,
      0,
    )).toBe(checkout.body.totalPaise);

    await request(app)
      .post(`/api/v1/group-carts/${created.body.id}/checkout`)
      .set("Authorization", `Bearer ${host.token}`)
      .send({ splitMode: "BY_ITEMS" })
      .expect(409);
  }, 20_000);
});

describe("meal scheduling API", () => {
  it("locks in-window changes and cancellation is idempotent", async () => {
    const customer = await createCustomer();
    const addressId = await createAddress(customer.user.id);
    const vendor = await prisma.vendor.findFirst({
      where: { type: { in: ["MESS", "TIFFIN"] } },
      select: { id: true },
    });
    if (!vendor) throw new Error("API tests require a seeded mess or tiffin vendor.");
    const menuItem = await prisma.menuItem.findFirst({
      where: { vendorId: vendor.id, available: true, slot: "LUNCH" },
      select: { id: true },
    });
    if (!menuItem) throw new Error("API tests require a seeded meal menu item.");

    const schedule = await request(app)
      .post("/api/v1/schedules")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ vendorId: vendor.id, addressId, title: "Test meal plan" })
      .expect(201);
    createdScheduleIds.push(schedule.body.id);

    const date = new Date();
    date.setDate(date.getDate() + 2);
    const dateString = date.toISOString().slice(0, 10);
    const meal = await request(app)
      .post(`/api/v1/schedules/${schedule.body.id}/meals`)
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ date: dateString, slot: "LUNCH", menuItemIds: [menuItem.id] })
      .expect(201);
    createdMealIds.push(meal.body.id);
    expect(meal.body.editable).toBe(false);

    await request(app)
      .patch(`/api/v1/scheduled-meals/${meal.body.id}`)
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ menuItemIds: [menuItem.id] })
      .expect(409)
      .expect((response) => {
        expect(response.body.error.code).toBe("CUTOFF_PASSED");
      });

    const quote = await request(app)
      .get(`/api/v1/scheduled-meals/${meal.body.id}/cancel-quote`)
      .set("Authorization", `Bearer ${customer.token}`)
      .expect(200);
    expect(quote.body.refundPaise + quote.body.feePaise).toBe(meal.body.amountPaise);

    await request(app)
      .post(`/api/v1/scheduled-meals/${meal.body.id}/cancel`)
      .set("Authorization", `Bearer ${customer.token}`)
      .expect(200);
    const secondCancel = await request(app)
      .post(`/api/v1/scheduled-meals/${meal.body.id}/cancel`)
      .set("Authorization", `Bearer ${customer.token}`)
      .expect(200);
    expect(secondCancel.body.alreadyCancelled).toBe(true);

    const loaded = await request(app)
      .get(`/api/v1/schedules/${schedule.body.id}`)
      .set("Authorization", `Bearer ${customer.token}`)
      .expect(200);
    expect(loaded.body.meals).toHaveLength(1);
  });
});
