import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import {
  computeGrandTotalPaise,
  computeShares,
  type SplitMode,
} from "../../lib/split.js";
import { AppError } from "../../middleware/error.js";

type DbClient = Pick<Prisma.TransactionClient, "groupCart">;

const MAX_GROUP_SIZE = 10;
const CART_IDLE_MS = 45 * 60 * 1000;
const PAYMENT_TIMER_MS = 10 * 60 * 1000;

async function findCart(client: DbClient, id: string) {
  const cart = await client.groupCart.findUnique({
    where: { id },
    include: { members: true, items: true },
  });
  if (!cart) {
    throw new AppError(404, "GROUP_CART_NOT_FOUND", "Group cart was not found.");
  }
  return cart;
}

function assertMember(cart: { members: { userId: string }[] }, userId: string) {
  if (!cart.members.some((member) => member.userId === userId)) {
    throw new AppError(403, "NOT_A_MEMBER", "You are not a member of this group cart.");
  }
}

function assertHost(cart: { hostId: string }, userId: string) {
  if (cart.hostId !== userId) {
    throw new AppError(403, "HOST_ONLY", "Only the group cart host can perform this action.");
  }
}

function assertEditable(cart: { status: string }) {
  if (cart.status !== "OPEN") {
    throw new AppError(
      409,
      "CART_NOT_OPEN",
      "This group cart is locked or already in payment.",
    );
  }
}

function makeInviteCode() {
  return randomBytes(4).toString("hex").toUpperCase();
}

export async function createGroupCart(
  userId: string,
  vendorId: string,
  name?: string,
) {
  const vendor = await prisma.vendor.findUnique({
    where: { id: vendorId },
    select: { id: true },
  });
  if (!vendor) {
    throw new AppError(404, "VENDOR_NOT_FOUND", "Vendor was not found.");
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await prisma.groupCart.create({
        data: {
          code: makeInviteCode(),
          name: name || "Group Order",
          vendorId,
          hostId: userId,
          expiresAt: new Date(Date.now() + CART_IDLE_MS),
          members: {
            create: { userId },
          },
        },
        select: { id: true, code: true },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002" &&
        attempt < 4
      ) {
        continue;
      }
      throw error;
    }
  }
  throw new AppError(500, "INVITE_CODE_FAILED", "Could not create an invite code.");
}

export async function joinGroupCart(userId: string, code: string) {
  const cart = await prisma.groupCart.findUnique({
    where: { code },
    include: { members: true },
  });
  if (!cart) {
    throw new AppError(404, "GROUP_CART_NOT_FOUND", "Invite code was not found.");
  }
  if (cart.members.some((member) => member.userId === userId)) {
    return { id: cart.id };
  }
  if (cart.status !== "OPEN") {
    throw new AppError(
      409,
      "CART_LOCKED",
      "This group cart is locked and no longer accepting new members.",
    );
  }
  if (cart.members.length >= MAX_GROUP_SIZE) {
    throw new AppError(
      409,
      "GROUP_FULL",
      `Group cart has reached the maximum of ${MAX_GROUP_SIZE} members.`,
    );
  }

  await prisma.groupCartMember.createMany({
    data: [{ groupCartId: cart.id, userId }],
    skipDuplicates: true,
  });
  return { id: cart.id };
}

export async function getGroupCart(id: string, userId: string) {
  const cart = await findCart(prisma, id);
  assertMember(cart, userId);

  const memberIds = cart.members.map((member) => member.userId);
  const menuItemIds = [...new Set(cart.items.map((item) => item.menuItemId))];

  const [users, vendor, menuItems, order] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: memberIds } },
      select: { id: true, name: true },
    }),
    prisma.vendor.findUnique({
      where: { id: cart.vendorId },
      select: { id: true, name: true },
    }),
    prisma.menuItem.findMany({
      where: { id: { in: menuItemIds } },
      select: { id: true, name: true, veg: true, available: true, pricePaise: true },
    }),
    prisma.order.findUnique({
      where: { groupCartId: cart.id },
      include: {
        shares: {
          select: {
            userId: true,
            amountPaise: true,
            status: true,
            paidAt: true,
            remindedAt: true,
            paidByUserId: true,
          },
        },
      },
    }),
  ]);

  const menuById = new Map(menuItems.map((item) => [item.id, item]));
  const splitItems = cart.items.map((item) => ({
    addedById: item.addedById,
    qty: item.qty,
    unitPricePaise: item.unitPricePaise,
  }));
  const charges = {
    taxPaise: 0,
    deliveryFeePaise: 0,
    packagingFeePaise: 0,
    platformFeePaise: 0,
    discountPaise: 0,
    tipPaise: cart.tipPaise,
  };
  const itemsSubtotalPaise = splitItems.reduce(
    (total, item) => total + item.qty * item.unitPricePaise,
    0,
  );
  const totalPaise = computeGrandTotalPaise(itemsSubtotalPaise, charges);
  const byItems = computeShares(splitItems, memberIds, "BY_ITEMS", charges, cart.hostId);
  const equal = computeShares(splitItems, memberIds, "EQUAL", charges, cart.hostId);
  const perPersonSubtotals = computeShares(splitItems, memberIds, "BY_ITEMS", {}, cart.hostId);

  return {
    id: cart.id,
    code: cart.code,
    name: cart.name,
    vendorId: cart.vendorId,
    vendorName: vendor?.name ?? "Restaurant",
    addressId: cart.addressId,
    contactPhone: cart.contactPhone,
    hostId: cart.hostId,
    status: cart.status,
    splitMode: cart.splitMode,
    tipPaise: cart.tipPaise,
    expiresAt: cart.expiresAt,
    members: memberIds.map((memberId) => ({
      userId: memberId,
      name: users.find((user) => user.id === memberId)?.name ?? "Member",
    })),
    items: cart.items.map((item) => ({
      id: item.id,
      addedById: item.addedById,
      menuItemId: item.menuItemId,
      qty: item.qty,
      unitPricePaise: item.unitPricePaise,
      notes: item.notes,
      menuItem: menuById.get(item.menuItemId) ?? null,
    })),
    itemsSubtotalPaise,
    charges,
    totalPaise,
    perPersonSubtotals,
    splitPreviews: { BY_ITEMS: byItems, EQUAL: equal },
    order: order
      ? {
          id: order.id,
          status: order.status,
          totalPaise: order.totalPaise,
          shares: order.shares,
        }
      : null,
  };
}

export async function addGroupCartItem(
  id: string,
  userId: string,
  menuItemId: string,
  qty: number,
  notes?: string,
  idempotencyKey?: string,
) {
  if (idempotencyKey) {
    const existing = await prisma.groupCartItem.findUnique({
      where: { idempotencyKey },
      select: { id: true, groupCartId: true },
    });
    if (existing && existing.groupCartId === id) {
      return { id: existing.id };
    }
  }

  const cart = await findCart(prisma, id);
  assertMember(cart, userId);
  assertEditable(cart);

  const menuItem = await prisma.menuItem.findUnique({
    where: { id: menuItemId },
    select: { id: true, pricePaise: true, available: true },
  });
  if (!menuItem || !menuItem.available) {
    throw new AppError(404, "MENU_ITEM_NOT_FOUND", "Available menu item was not found.");
  }

  const [item] = await prisma.$transaction([
    prisma.groupCartItem.create({
      data: {
        groupCartId: id,
        addedById: userId,
        menuItemId,
        qty,
        unitPricePaise: menuItem.pricePaise,
        notes: notes || null,
        idempotencyKey: idempotencyKey || null,
      },
    }),
    prisma.groupCart.update({
      where: { id },
      data: { expiresAt: new Date(Date.now() + CART_IDLE_MS) },
    }),
  ]);
  return { id: item.id };
}

export async function updateGroupCartItem(
  id: string,
  itemId: string,
  userId: string,
  input: { qty: number; notes?: string },
) {
  const cart = await findCart(prisma, id);
  assertMember(cart, userId);
  assertEditable(cart);

  const item = cart.items.find((candidate) => candidate.id === itemId);
  if (!item) {
    throw new AppError(404, "CART_ITEM_NOT_FOUND", "Cart item was not found.");
  }
  if (item.addedById !== userId && cart.hostId !== userId) {
    throw new AppError(
      403,
      "NOT_ITEM_OWNER",
      "Only the item owner or group host can update this item.",
    );
  }

  const menuItem = await prisma.menuItem.findUnique({
    where: { id: item.menuItemId },
    select: { pricePaise: true, available: true },
  });
  if (!menuItem || !menuItem.available) {
    throw new AppError(409, "ITEM_UNAVAILABLE", "This menu item is no longer available.");
  }

  return prisma.groupCartItem.update({
    where: { id: itemId },
    data: {
      qty: input.qty,
      unitPricePaise: menuItem.pricePaise,
      ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
    },
    select: { id: true, qty: true, unitPricePaise: true, notes: true },
  });
}

export async function deleteGroupCartItem(
  id: string,
  itemId: string,
  userId: string,
) {
  const cart = await findCart(prisma, id);
  assertMember(cart, userId);
  assertEditable(cart);
  const item = cart.items.find((candidate) => candidate.id === itemId);
  if (!item) {
    throw new AppError(404, "CART_ITEM_NOT_FOUND", "Cart item was not found.");
  }
  if (item.addedById !== userId && cart.hostId !== userId) {
    throw new AppError(403, "NOT_ITEM_OWNER", "You can remove only items you added.");
  }
  await prisma.groupCartItem.delete({ where: { id: itemId } });
}

export async function removeGroupCartMember(
  id: string,
  targetUserId: string,
  actorUserId: string,
) {
  const cart = await findCart(prisma, id);
  assertMember(cart, actorUserId);

  if (cart.status !== "OPEN" && cart.status !== "LOCKED") {
    throw new AppError(
      409,
      "PAYMENTS_STARTED",
      "Members cannot be removed once payments have started.",
    );
  }
  if (targetUserId === cart.hostId) {
    throw new AppError(409, "CANNOT_REMOVE_HOST", "The group host cannot be removed.");
  }
  if (actorUserId !== cart.hostId && actorUserId !== targetUserId) {
    throw new AppError(403, "HOST_ONLY", "Only the host can remove another member.");
  }
  if (!cart.members.some((member) => member.userId === targetUserId)) {
    throw new AppError(404, "MEMBER_NOT_FOUND", "Member was not found in this group cart.");
  }

  await prisma.$transaction([
    prisma.groupCartItem.deleteMany({
      where: { groupCartId: id, addedById: targetUserId },
    }),
    prisma.groupCartMember.delete({
      where: { groupCartId_userId: { groupCartId: id, userId: targetUserId } },
    }),
  ]);
}

export async function updateGroupCart(
  id: string,
  userId: string,
  input: {
    addressId?: string;
    name?: string;
    contactPhone?: string;
    status?: "OPEN" | "LOCKED";
    splitMode?: SplitMode;
    tipPaise?: number;
  },
) {
  const cart = await findCart(prisma, id);
  assertMember(cart, userId);
  assertHost(cart, userId);

  if (cart.status !== "OPEN" && cart.status !== "LOCKED") {
    throw new AppError(
      409,
      "CART_ALREADY_CHECKED_OUT",
      "Cart settings cannot be changed after payment starts.",
    );
  }

  if (input.addressId !== undefined) {
    const address = await prisma.address.findFirst({
      where: { id: input.addressId, userId },
      select: { id: true },
    });
    if (!address) {
      throw new AppError(404, "ADDRESS_NOT_FOUND", "Address was not found.");
    }
  }

  if (input.status === "LOCKED" && cart.items.length === 0) {
    throw new AppError(409, "EMPTY_CART", "Add at least one item before locking the cart.");
  }

  await prisma.groupCart.update({
    where: { id },
    data: {
      ...(input.addressId !== undefined ? { addressId: input.addressId } : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.contactPhone !== undefined ? { contactPhone: input.contactPhone } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.splitMode !== undefined ? { splitMode: input.splitMode } : {}),
      ...(input.tipPaise !== undefined ? { tipPaise: input.tipPaise } : {}),
    },
  });
}

export async function checkoutGroupCart(
  id: string,
  userId: string,
  mode: SplitMode,
) {
  return prisma.$transaction(async (tx) => {
    const cart = await findCart(tx, id);
    assertMember(cart, userId);
    assertHost(cart, userId);

    if (cart.status !== "OPEN" && cart.status !== "LOCKED") {
      throw new AppError(
        409,
        "CART_ALREADY_CHECKED_OUT",
        "This group cart is already checked out.",
      );
    }
    if (!cart.addressId) {
      throw new AppError(
        409,
        "ADDRESS_REQUIRED",
        "The host must set a delivery address first.",
      );
    }
    if (cart.items.length === 0) {
      throw new AppError(409, "EMPTY_CART", "Add at least one item before checkout.");
    }

    const menuItems = await tx.menuItem.findMany({
      where: { id: { in: [...new Set(cart.items.map((i) => i.menuItemId))] } },
      select: { id: true, available: true, pricePaise: true },
    });
    const menuMap = new Map(menuItems.map((m) => [m.id, m]));
    for (const item of cart.items) {
      const live = menuMap.get(item.menuItemId);
      if (!live || !live.available) {
        await tx.groupCart.update({ where: { id }, data: { status: "OPEN" } });
        throw new AppError(
          409,
          "ITEM_UNAVAILABLE",
          "An item went out of stock. The cart has been unlocked.",
        );
      }
      if (live.pricePaise !== item.unitPricePaise) {
        await tx.groupCart.update({ where: { id }, data: { status: "OPEN" } });
        throw new AppError(
          409,
          "PRICE_CHANGED",
          "Menu prices changed. Please review and re-confirm the cart.",
        );
      }
    }

    const memberIds = cart.members.map((member) => member.userId);
    const items = cart.items.map((item) => ({
      addedById: item.addedById,
      qty: item.qty,
      unitPricePaise: item.unitPricePaise,
    }));
    const charges = { tipPaise: cart.tipPaise };
    const itemsSubtotalPaise = items.reduce(
      (total, item) => total + item.qty * item.unitPricePaise,
      0,
    );
    const totalPaise = computeGrandTotalPaise(itemsSubtotalPaise, charges);
    const shares = computeShares(items, memberIds, mode, charges, cart.hostId);
    if (shares.reduce((sum, share) => sum + share.amountPaise, 0) !== totalPaise) {
      throw new AppError(
        500,
        "SHARE_TOTAL_MISMATCH",
        "Payment shares do not equal the order total.",
      );
    }

    const shareRows = shares.map((share) => ({
      userId: share.userId,
      amountPaise: share.amountPaise,
      status: share.amountPaise === 0 ? "PAID" : "PENDING",
      ...(share.amountPaise === 0 ? { paidAt: new Date(), paidByUserId: share.userId } : {}),
    }));
    const allPaid = shareRows.every((s) => s.status === "PAID");

    const claimed = await tx.groupCart.updateMany({
      where: { id, status: { in: ["OPEN", "LOCKED"] } },
      data: {
        status: allPaid ? "PLACED" : "PAYING",
        splitMode: mode,
        expiresAt: new Date(Date.now() + PAYMENT_TIMER_MS),
      },
    });
    if (claimed.count !== 1) {
      throw new AppError(
        409,
        "CART_ALREADY_CHECKED_OUT",
        "This group cart is already checked out.",
      );
    }

    const order = await tx.order.create({
      data: {
        vendorId: cart.vendorId,
        customerId: cart.hostId,
        addressId: cart.addressId,
        groupCartId: cart.id,
        splitMode: mode,
        totalPaise,
        discountPaise: 0,
        items: {
          create: cart.items.map((item) => ({
            menuItemId: item.menuItemId,
            addedById: item.addedById,
            qty: item.qty,
            unitPricePaise: item.unitPricePaise,
          })),
        },
        shares: { create: shareRows },
      },
      select: { id: true, totalPaise: true, splitMode: true },
    });

    return {
      orderId: order.id,
      splitMode: order.splitMode,
      totalPaise: order.totalPaise,
      shares,
    };
  }, { maxWait: 10000, timeout: 20000 });
}

export async function payGroupCartShare(
  id: string,
  userId: string,
  input: { coverPending: boolean; idempotencyKey?: string },
) {
  return prisma.$transaction(async (tx) => {
    const cart = await findCart(tx, id);
    assertMember(cart, userId);

    const order = await tx.order.findUnique({
      where: { groupCartId: id },
      include: { shares: true },
    });
    if (!order) {
      throw new AppError(404, "ORDER_NOT_FOUND", "No checkout order found for this group cart.");
    }

    if (input.idempotencyKey) {
      const existing = order.shares.find((s) => s.idempotencyKey === input.idempotencyKey);
      if (existing) {
        return {
          orderId: order.id,
          cartStatus: cart.status,
          shares: order.shares,
        };
      }
    }

    if (cart.status !== "PAYING") {
      throw new AppError(409, "PAYMENT_NOT_ACTIVE", "This group cart is not awaiting payment.");
    }

    if (input.coverPending) {
      assertHost(cart, userId);
      const pendingIds = order.shares.filter((s) => s.status !== "PAID").map((s) => s.id);
      if (pendingIds.length > 0) {
        await tx.paymentShare.updateMany({
          where: { id: { in: pendingIds } },
          data: { status: "PAID", paidAt: new Date(), paidByUserId: userId },
        });
      }
    } else {
      const myShare = order.shares.find((s) => s.userId === userId);
      if (!myShare) {
        throw new AppError(404, "SHARE_NOT_FOUND", "Your payment share was not found.");
      }
      if (myShare.status !== "PAID") {
        await tx.paymentShare.update({
          where: { id: myShare.id },
          data: {
            status: "PAID",
            paidAt: new Date(),
            paidByUserId: userId,
            ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
          },
        });
      }
    }

    const updatedShares = await tx.paymentShare.findMany({
      where: { orderId: order.id },
      select: { userId: true, amountPaise: true, status: true, paidAt: true, remindedAt: true },
    });
    const allPaid = updatedShares.every((s) => s.status === "PAID");
    const nextCartStatus = allPaid ? "PLACED" : "PAYING";

    if (allPaid) {
      await tx.groupCart.update({ where: { id }, data: { status: "PLACED" } });
    }

    return {
      orderId: order.id,
      cartStatus: nextCartStatus,
      shares: updatedShares,
    };
  }, { maxWait: 10000, timeout: 20000 });
}

export async function remindGroupCartMember(
  id: string,
  hostUserId: string,
  targetUserId: string,
) {
  const cart = await findCart(prisma, id);
  assertHost(cart, hostUserId);
  const order = await prisma.order.findUnique({ where: { groupCartId: id } });
  if (!order) {
    throw new AppError(404, "ORDER_NOT_FOUND", "Order has not started payment yet.");
  }
  await prisma.paymentShare.updateMany({
    where: { orderId: order.id, userId: targetUserId, status: "PENDING" },
    data: { remindedAt: new Date() },
  });
  return { reminded: true };
}

export async function cancelGroupCartOrder(id: string, hostUserId: string) {
  return prisma.$transaction(async (tx) => {
    const cart = await findCart(tx, id);
    assertHost(cart, hostUserId);
    if (cart.status !== "PAYING") {
      throw new AppError(409, "CANNOT_CANCEL", "Only pending group payments can be cancelled.");
    }
    const order = await tx.order.findUnique({ where: { groupCartId: id } });
    if (order) {
      await tx.paymentShare.updateMany({
        where: { orderId: order.id, status: "PAID" },
        data: { status: "REFUNDED" },
      });
      await tx.order.update({
        where: { id: order.id },
        data: { status: "CANCELLED" },
      });
    }
    await tx.groupCart.update({ where: { id }, data: { status: "CANCELLED" } });
    return { cancelled: true };
  }, { maxWait: 10000, timeout: 20000 });
}
