import "dotenv/config";
import bcrypt from "bcryptjs";
import { readFile } from "node:fs/promises";
import {
  MealSlot,
  PrismaClient,
  Role,
  VendorType,
} from "@prisma/client";

const prisma = new PrismaClient();

type DishSeed = {
  name: string;
  price: number;
  veg: boolean;
  img_url?: string;
};

async function main() {
  const hash = await bcrypt.hash("Demo@123", 12);
  await prisma.cancellationPolicy.deleteMany();
  await prisma.containerReturn.deleteMany();
  await prisma.container.deleteMany();
  await prisma.delivery.deleteMany();
  await prisma.paymentShare.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.scheduledMeal.deleteMany();
  await prisma.mealSchedule.deleteMany();
  await prisma.groupCartItem.deleteMany();
  await prisma.groupCartMember.deleteMany();
  await prisma.groupCart.deleteMany();
  await prisma.cancellationPolicy.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.vendorVerification.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.address.deleteMany();
  await prisma.rewardLedger.deleteMany();
  await prisma.user.deleteMany();

  await prisma.cancellationPolicy.createMany({
    data: [
      { minDaysBefore: 10, prepStarted: false, refundPercent: 100 },
      { minDaysBefore: 0, prepStarted: false, refundPercent: 50 },
      { minDaysBefore: 0, prepStarted: true, refundPercent: 0 },
    ],
  });

  const admin = await prisma.user.create({
    data: {
      name: "Platform Admin",
      email: "admin@demo.local",
      phone: "+910000000001",
      passwordHash: hash,
      role: Role.ADMIN,
    },
  });

  await prisma.user.create({
    data: {
      name: "Demo Rider",
      email: "rider@demo.local",
      phone: "+910000000002",
      passwordHash: hash,
      role: Role.RIDER,
    },
  });

  const students = await Promise.all(
    ["Aarav", "Mira", "Kabir"].map((name, index) =>
      prisma.user.create({
        data: {
          name,
          email: `${name.toLowerCase()}@demo.local`,
          phone: `+91000000010${index + 1}`,
          passwordHash: hash,
          role: Role.CUSTOMER,
        },
      }),
    ),
  );

  for (const student of students) {
    await prisma.address.create({
      data: {
        userId: student.id,
        label: "Hostel",
        line1: "Campus Residency",
        city: "Mumbai",
        pincode: "400001",
      },
    });
  }

  const dishData = JSON.parse(
    await readFile(new URL("./seed-data/dishes.json", import.meta.url), "utf8"),
  ) as DishSeed[];

  const restaurantNames = [
    "Campus Spice",
    "Biryani Junction",
    "South Street",
    "Delhi Chaat",
    "Tandoori Box",
    "Green Bowl",
    "Mumbai Express",
    "Dosa Corner",
    "Roll Republic",
    "The Curry House",
    "Pizza Campus",
    "Dessert Lane",
  ];

  for (const [index, name] of restaurantNames.entries()) {
    const owner = await prisma.user.create({
      data: {
        name: `${name} Partner`,
        email: `partner${index + 1}@demo.local`,
        phone: `+9200000001${index}`,
        passwordHash: hash,
        role: Role.PARTNER,
      },
    });

    const vendor = await prisma.vendor.create({
      data: {
        ownerId: owner.id,
        name,
        type: VendorType.RESTAURANT,
        verified: index < 8,
        verifiedAt: index < 8 ? new Date() : null,
      },
    });

    const dishes = dishData.slice(
      (index * 6) % dishData.length,
      ((index + 1) * 6) % dishData.length || dishData.length,
    );
    const selected = dishes.length >= 3 ? dishes : dishData.slice(0, 6);

    await prisma.menuItem.createMany({
      data: selected.map((dish) => ({
        vendorId: vendor.id,
        name: dish.name,
        pricePaise: Math.round(dish.price * 100),
        veg: dish.veg,
        imageUrl: dish.img_url,
        available: true,
      })),
    });
  }

  const messNames = ["Campus Fresh Mess", "Student Meals", "Home Bowl"];
  const tiffinNames = ["Tiffin Express", "PG Kitchen", "Daily Dabba"];

  for (const [index, name] of [...messNames, ...tiffinNames].entries()) {
    const isMess = index < messNames.length;
    const owner = await prisma.user.create({
      data: {
        name: `${name} Partner`,
        email: `vendor${index + 20}@demo.local`,
        phone: `+930000000${20 + index}`,
        passwordHash: hash,
        role: Role.PARTNER,
      },
    });

    const vendor = await prisma.vendor.create({
      data: {
        ownerId: owner.id,
        name,
        type: isMess ? VendorType.MESS : VendorType.TIFFIN,
        verified: index === 0 || index === 4,
        verifiedAt: index === 0 || index === 4 ? new Date() : null,
        fssaiNo: `DEMOFSSAI${1000 + index}`,
      },
    });

    for (const slot of [MealSlot.BREAKFAST, MealSlot.LUNCH, MealSlot.DINNER]) {
      const dish = dishData[(index * 3 + slot.length) % dishData.length];
      await prisma.menuItem.create({
        data: {
          vendorId: vendor.id,
          name: `${name} ${slot.toLowerCase()} plate`,
          pricePaise: 12000 + index * 500,
          veg: dish?.veg ?? true,
          slot,
          available: true,
        },
      });
    }
  }

  void admin;
  console.log("Seed complete: 12 restaurants, 3 mess vendors, 3 tiffin vendors.");
  console.log("Demo password: Demo@123");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
