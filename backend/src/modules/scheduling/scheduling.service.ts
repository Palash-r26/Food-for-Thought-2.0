import { MealSlot, PrepStatus, Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import {
  canEditMeal,
  cancelQuote,
  type CancellationPolicyRow,
} from "../../lib/scheduling.js";
import { AppError } from "../../middleware/error.js";

function mealDate(date: string) {
  return new Date(`${date}T00:00:00.000Z`);
}

function isKnownRequestError(error: unknown, code: string) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
  );
}

async function findSchedule(id: string) {
  const schedule = await prisma.mealSchedule.findUnique({ where: { id } });
  if (!schedule) {
    throw new AppError(404, "SCHEDULE_NOT_FOUND", "Meal schedule was not found.");
  }
  return schedule;
}

export async function getSchedule(id: string, userId: string) {
  const schedule = await findSchedule(id);
  assertScheduleOwner(schedule, userId);
  const meals = await prisma.scheduledMeal.findMany({
    where: { scheduleId: id },
    select: {
      id: true,
      date: true,
      slot: true,
      menuItemIds: true,
      amountPaise: true,
      prepStatus: true,
      status: true,
      cancelledAt: true,
      feePaise: true,
      refundPaise: true,
    },
    orderBy: [{ date: "asc" }, { slot: "asc" }],
    take: 200,
  });
  return {
    schedule: {
      id: schedule.id,
      title: schedule.title,
      vendorId: schedule.vendorId,
      addressId: schedule.addressId,
    },
    meals: meals.map((meal) => ({
      ...meal,
      editable: canEditMeal(meal.date, new Date()) && meal.status === "SCHEDULED",
    })),
  };
}

async function findMeal(id: string) {
  const meal = await prisma.scheduledMeal.findUnique({
    where: { id },
    include: { schedule: true },
  });
  if (!meal) {
    throw new AppError(404, "SCHEDULED_MEAL_NOT_FOUND", "Scheduled meal was not found.");
  }
  return meal;
}

function assertScheduleOwner(schedule: { userId: string }, userId: string) {
  if (schedule.userId !== userId) {
    throw new AppError(403, "FORBIDDEN", "You can access only your own schedules.");
  }
}

async function priceMenuItems(
  menuItemIds: string[],
  vendorId: string,
  slot: MealSlot,
) {
  const uniqueIds = [...new Set(menuItemIds)];
  if (uniqueIds.length !== menuItemIds.length) {
    throw new AppError(400, "DUPLICATE_MENU_ITEM", "A menu item may be selected only once.");
  }
  const items = await prisma.menuItem.findMany({
    where: {
      id: { in: uniqueIds },
      vendorId,
      available: true,
    },
    select: { id: true, pricePaise: true, slot: true },
  });
  if (items.length !== uniqueIds.length) {
    throw new AppError(400, "INVALID_MENU_ITEMS", "All selected items must be available from this vendor.");
  }
  if (items.some((item) => item.slot !== null && item.slot !== slot)) {
    throw new AppError(400, "MEAL_SLOT_MISMATCH", "Selected menu items do not match this meal slot.");
  }
  return items.reduce((total, item) => total + item.pricePaise, 0);
}

export async function createSchedule(
  userId: string,
  input: { vendorId: string; addressId: string; title: string },
) {
  const [vendor, address] = await Promise.all([
    prisma.vendor.findUnique({
      where: { id: input.vendorId },
      select: { id: true },
    }),
    prisma.address.findFirst({
      where: { id: input.addressId, userId },
      select: { id: true },
    }),
  ]);
  if (!vendor) {
    throw new AppError(404, "VENDOR_NOT_FOUND", "Vendor was not found.");
  }
  if (!address) {
    throw new AppError(404, "ADDRESS_NOT_FOUND", "Address was not found.");
  }

  const schedule = await prisma.mealSchedule.create({
    data: {
      userId,
      vendorId: input.vendorId,
      addressId: input.addressId,
      title: input.title,
    },
    select: { id: true, title: true, vendorId: true, addressId: true },
  });
  return schedule;
}

export async function addScheduledMeal(
  scheduleId: string,
  userId: string,
  input: { date: string; slot: MealSlot; menuItemIds: string[] },
) {
  const schedule = await findSchedule(scheduleId);
  assertScheduleOwner(schedule, userId);
  const date = mealDate(input.date);
  if (date.getTime() <= mealDate(new Date().toISOString().slice(0, 10)).getTime()) {
    throw new AppError(400, "DATE_NOT_FUTURE", "Scheduled meals must be on a future date.");
  }
  const amountPaise = await priceMenuItems(
    input.menuItemIds,
    schedule.vendorId,
    input.slot,
  );

  try {
    const meal = await prisma.scheduledMeal.create({
      data: {
        scheduleId,
        date,
        slot: input.slot,
        menuItemIds: input.menuItemIds,
        amountPaise,
      },
      select: {
        id: true,
        date: true,
        slot: true,
        menuItemIds: true,
        amountPaise: true,
        prepStatus: true,
      },
    });
    return { ...meal, editable: canEditMeal(meal.date, new Date()) };
  } catch (error) {
    if (isKnownRequestError(error, "P2002")) {
      throw new AppError(409, "MEAL_ALREADY_SCHEDULED", "A meal is already scheduled for this date and slot.");
    }
    throw error;
  }
}

export async function updateScheduledMeal(
  id: string,
  userId: string,
  menuItemIds: string[],
) {
  const meal = await findMeal(id);
  assertScheduleOwner(meal.schedule, userId);
  if (meal.status !== "SCHEDULED") {
    throw new AppError(409, "MEAL_NOT_EDITABLE", "This meal is no longer scheduled.");
  }
  if (!canEditMeal(meal.date, new Date())) {
    throw new AppError(409, "CUTOFF_PASSED", "Menu changes close 10 days before the meal.");
  }
  const amountPaise = await priceMenuItems(
    menuItemIds,
    meal.schedule.vendorId,
    meal.slot,
  );
  const updated = await prisma.scheduledMeal.update({
    where: { id },
    data: { menuItemIds, amountPaise },
    select: {
      id: true,
      date: true,
      slot: true,
      menuItemIds: true,
      amountPaise: true,
    },
  });
  return updated;
}

async function cancellationPolicies(): Promise<CancellationPolicyRow[]> {
  return prisma.cancellationPolicy.findMany({
    select: {
      minDaysBefore: true,
      prepStarted: true,
      refundPercent: true,
    },
  });
}

export async function getScheduledMealQuote(id: string, userId: string) {
  const meal = await findMeal(id);
  assertScheduleOwner(meal.schedule, userId);
  const quote = cancelQuote(
    {
      date: meal.date,
      amountPaise: meal.amountPaise,
      prepStatus: meal.prepStatus,
    },
    new Date(),
    await cancellationPolicies(),
  );
  return quote;
}

export async function cancelScheduledMeal(id: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const meal = await tx.scheduledMeal.findUnique({
      where: { id },
      include: { schedule: true },
    });
    if (!meal) {
      throw new AppError(404, "SCHEDULED_MEAL_NOT_FOUND", "Scheduled meal was not found.");
    }
    assertScheduleOwner(meal.schedule, userId);

    if (meal.status === "CANCELLED") {
      return {
        cancelled: true,
        alreadyCancelled: true,
        feePaise: meal.feePaise ?? 0,
        refundPaise: meal.refundPaise ?? 0,
      };
    }
    if (meal.status !== "SCHEDULED") {
      throw new AppError(409, "MEAL_NOT_CANCELLABLE", "This meal cannot be cancelled.");
    }

    const policies = await tx.cancellationPolicy.findMany({
      select: {
        minDaysBefore: true,
        prepStarted: true,
        refundPercent: true,
      },
    });
    const quote = cancelQuote(
      {
        date: meal.date,
        amountPaise: meal.amountPaise,
        prepStatus: meal.prepStatus,
      },
      new Date(),
      policies,
    );
    const updated = await tx.scheduledMeal.updateMany({
      where: { id, status: "SCHEDULED" },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        feePaise: quote.feePaise,
        refundPaise: quote.refundPaise,
      },
    });
    if (updated.count !== 1) {
      throw new AppError(409, "MEAL_NOT_CANCELLABLE", "This meal has already been cancelled.");
    }
    return { cancelled: true, alreadyCancelled: false, ...quote };
  });
}

export async function listPartnerSchedule(
  userId: string,
  from: string,
  to: string,
) {
  const vendor = await prisma.vendor.findUnique({
    where: { ownerId: userId },
    select: { id: true },
  });
  if (!vendor) {
    throw new AppError(404, "PARTNER_VENDOR_NOT_FOUND", "Your partner vendor profile was not found.");
  }

  const meals = await prisma.scheduledMeal.findMany({
    where: {
      date: { gte: mealDate(from), lte: mealDate(to) },
      schedule: { vendorId: vendor.id },
    },
    include: {
      schedule: { select: { title: true } },
    },
    orderBy: [{ date: "asc" }, { slot: "asc" }],
    take: 200,
  });
  return { meals };
}

export async function updatePartnerPrepStatus(
  userId: string,
  mealId: string,
  prepStatus: PrepStatus,
) {
  const meal = await findMeal(mealId);
  const vendor = await prisma.vendor.findUnique({
    where: { ownerId: userId },
    select: { id: true },
  });
  if (!vendor || meal.schedule.vendorId !== vendor.id) {
    throw new AppError(403, "FORBIDDEN", "You can update preparation only for your own vendor's meals.");
  }
  if (meal.status !== "SCHEDULED") {
    throw new AppError(409, "MEAL_NOT_PREPARABLE", "Only scheduled meals can change preparation status.");
  }
  return prisma.scheduledMeal.update({
    where: { id: mealId },
    data: { prepStatus },
    select: { id: true, prepStatus: true },
  });
}
