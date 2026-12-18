import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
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
  });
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
