import { randomBytes } from "node:crypto";
import { Prisma, Role } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { computeShares, type SplitMode } from "../../lib/split.js";
import { AppError } from "../../middleware/error.js";

type DbClient = Pick<Prisma.TransactionClient, "groupCart">;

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

function assertOpen(cart: { status: string }) {
  if (cart.status !== "OPEN") {
    throw new AppError(409, "CART_ALREADY_CHECKED_OUT", "This group cart is already checked out.");
  }
}

function makeInviteCode() {
  return randomBytes(4).toString("hex").toUpperCase();
}

export async function createGroupCart(userId: string, vendorId: string) {
  const vendor = await prisma.vendor.findUnique({
    where: { id: vendorId },
    select: { id: true },
  });
  if (!vendor) {
    throw new AppError(404, "VENDOR_NOT_FOUND", "Vendor was not found.");
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => {
        const cart = await tx.groupCart.create({
          data: {
            code: makeInviteCode(),
            vendorId,
            hostId: userId,
          },
          select: { id: true, code: true },
        });
        await tx.groupCartMember.create({
          data: { groupCartId: cart.id, userId },
        });
        return cart;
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
    select: { id: true, status: true },
  });
  if (!cart) {
    throw new AppError(404, "GROUP_CART_NOT_FOUND", "Invite code was not found.");
  }
  if (cart.status !== "OPEN") {
    throw new AppError(409, "CART_ALREADY_CHECKED_OUT", "This group cart is already checked out.");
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
  const users = await prisma.user.findMany({
    where: { id: { in: memberIds } },
    select: { id: true, name: true },
  });
  const menuItemIds = [...new Set(cart.items.map((item) => item.menuItemId))];
  const menuItems = await prisma.menuItem.findMany({
    where: { id: { in: menuItemIds } },
    select: { id: true, name: true, veg: true, imageUrl: true },
  });
  const menuById = new Map(menuItems.map((item) => [item.id, item]));
  const splitItems = cart.items.map((item) => ({
    addedById: item.addedById,
    qty: item.qty,
    unitPricePaise: item.unitPricePaise,
  }));
  const memberUserIds = cart.members.map((member) => member.userId);
  const byItems = computeShares(splitItems, memberUserIds, "BY_ITEMS");
  const equal = computeShares(splitItems, memberUserIds, "EQUAL");
  const totalPaise = splitItems.reduce(
    (total, item) => total + item.qty * item.unitPricePaise,
    0,
  );

  return {
    id: cart.id,
    code: cart.code,
    vendorId: cart.vendorId,
    addressId: cart.addressId,
    hostId: cart.hostId,
    status: cart.status,
    members: memberUserIds.map((id) => ({
      userId: id,
      name: users.find((user) => user.id === id)?.name ?? "Member",
    })),
    items: cart.items.map((item) => ({
      id: item.id,
      addedById: item.addedById,
      qty: item.qty,
      unitPricePaise: item.unitPricePaise,
      menuItem: menuById.get(item.menuItemId) ?? null,
    })),
    totalPaise,
    perPersonSubtotals: byItems,
    splitPreviews: { BY_ITEMS: byItems, EQUAL: equal },
  };
}

export async function addGroupCartItem(
  id: string,
  userId: string,
  menuItemId: string,
  qty: number,
) {
  const cart = await findCart(prisma, id);
  assertMember(cart, userId);
  assertOpen(cart);

  const menuItem = await prisma.menuItem.findUnique({
    where: { id: menuItemId },
    select: { id: true, vendorId: true, pricePaise: true, available: true },
  });
  if (!menuItem || !menuItem.available) {
    throw new AppError(404, "MENU_ITEM_NOT_FOUND", "Available menu item was not found.");
  }
  if (menuItem.vendorId !== cart.vendorId) {
    throw new AppError(409, "VENDOR_MISMATCH", "A group cart can contain items from one vendor only.");
  }

  const item = await prisma.groupCartItem.create({
    data: {
      groupCartId: id,
      addedById: userId,
      menuItemId,
      qty,
      unitPricePaise: menuItem.pricePaise,
    },
  });
  return { id: item.id };
}

export async function deleteGroupCartItem(
  id: string,
  itemId: string,
  userId: string,
) {
  const cart = await findCart(prisma, id);
  assertMember(cart, userId);
  assertOpen(cart);
  const item = cart.items.find((candidate) => candidate.id === itemId);
  if (!item) {
    throw new AppError(404, "CART_ITEM_NOT_FOUND", "Cart item was not found.");
  }
  if (item.addedById !== userId) {
    throw new AppError(403, "NOT_ITEM_OWNER", "You can remove only items you added.");
  }
  await prisma.groupCartItem.delete({ where: { id: itemId } });
}

export async function setGroupCartAddress(
  id: string,
  userId: string,
  addressId: string,
) {
  const cart = await findCart(prisma, id);
  assertMember(cart, userId);
  assertOpen(cart);
  if (cart.hostId !== userId) {
    throw new AppError(403, "HOST_ONLY", "Only the group cart host can set its address.");
  }

  const address = await prisma.address.findFirst({
    where: { id: addressId, userId },
    select: { id: true },
  });
  if (!address) {
    throw new AppError(404, "ADDRESS_NOT_FOUND", "Address was not found.");
  }
  await prisma.groupCart.update({ where: { id }, data: { addressId } });
}

export async function checkoutGroupCart(
  id: string,
  userId: string,
  mode: SplitMode,
) {
  return prisma.$transaction(async (tx) => {
    const cart = await findCart(tx, id);
    assertMember(cart, userId);
    assertOpen(cart);
    if (!cart.addressId) {
      throw new AppError(409, "ADDRESS_REQUIRED", "The host must set a delivery address first.");
    }
    if (cart.items.length === 0) {
      throw new AppError(409, "EMPTY_CART", "Add at least one item before checkout.");
    }

    const memberIds = cart.members.map((member) => member.userId);
    const items = cart.items.map((item) => ({
      addedById: item.addedById,
      qty: item.qty,
      unitPricePaise: item.unitPricePaise,
    }));
    const totalPaise = items.reduce(
      (total, item) => total + item.qty * item.unitPricePaise,
      0,
    );
    const shares = computeShares(items, memberIds, mode);
    if (shares.reduce((sum, share) => sum + share.amountPaise, 0) !== totalPaise) {
      throw new AppError(500, "SHARE_TOTAL_MISMATCH", "Payment shares do not equal the order total.");
    }

    const claimed = await tx.groupCart.updateMany({
      where: { id, status: "OPEN" },
      data: { status: "CHECKED_OUT" },
    });
    if (claimed.count !== 1) {
      throw new AppError(409, "CART_ALREADY_CHECKED_OUT", "This group cart is already checked out.");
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
        shares: { create: shares },
      },
      select: { id: true, totalPaise: true, splitMode: true },
    });
    return {
      orderId: order.id,
      splitMode: order.splitMode,
      totalPaise: order.totalPaise,
      shares,
    };
  });
}
