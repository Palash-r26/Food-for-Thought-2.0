import {
  ContainerStatus,
  OrderStatus,
  PackagingType,
  Prisma,
  Role,
} from "@prisma/client";
import { randomUUID } from "node:crypto";
import { env } from "../../config/env.js";
import { prisma } from "../../lib/prisma.js";
import {
  canPartnerTransitionOrder,
  canTransitionContainer,
  canTransitionDelivery,
  isDeliveryStatus,
  type DeliveryStatus,
} from "../../lib/fulfillment.js";
import { AppError } from "../../middleware/error.js";

type PaymentState = { status: string }[];

function assertOrderPaid(shares: PaymentState) {
  if (shares.some((share) => share.status !== "PAID")) {
    throw new AppError(409, "PAYMENT_PENDING", "The order cannot be processed before all simulated shares are paid.");
  }
}

async function getPartnerVendor(userId: string) {
  const vendor = await prisma.vendor.findUnique({
    where: { ownerId: userId },
    select: { id: true },
  });
  if (!vendor) {
    throw new AppError(404, "PARTNER_VENDOR_NOT_FOUND", "Register your business before managing orders.");
  }
  return vendor;
}

export async function listPartnerOrders(userId: string) {
  const vendor = await getPartnerVendor(userId);
  const rows = await prisma.order.findMany({
    where: {
      vendorId: vendor.id,
      status: { not: OrderStatus.CANCELLED },
    },
    include: {
      items: true,
      shares: { select: { status: true } },
      delivery: true,
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const orders = rows.filter((order) => order.shares.every((share) => share.status === "PAID"));
  const menuItemIds = [...new Set(orders.flatMap((order) => order.items.map((item) => item.menuItemId)))];
  const menuItems = menuItemIds.length
    ? await prisma.menuItem.findMany({
        where: { id: { in: menuItemIds } },
        select: { id: true, name: true },
      })
    : [];
  const menuNames = new Map(menuItems.map((item) => [item.id, item.name]));
  const riderIds = [...new Set(orders.flatMap((order) => order.delivery?.riderId ? [order.delivery.riderId] : []))];
  const riders = riderIds.length
    ? await prisma.user.findMany({
        where: { id: { in: riderIds }, role: Role.RIDER },
        select: { id: true, name: true },
      })
    : [];
  const riderNames = new Map(riders.map((rider) => [rider.id, rider.name]));

  return {
    orders: orders.map((order) => ({
      id: order.id,
      status: order.status,
      totalPaise: order.totalPaise,
      createdAt: order.createdAt,
      items: order.items.map((item) => ({
        id: item.id,
        name: menuNames.get(item.menuItemId) ?? "Removed menu item",
        quantity: item.qty,
        unitPricePaise: item.unitPricePaise,
      })),
      delivery: order.delivery
        ? {
            id: order.delivery.id,
            status: order.delivery.status,
            riderName: order.delivery.riderId
              ? riderNames.get(order.delivery.riderId) ?? "Assigned rider"
              : null,
          }
        : null,
    })),
  };
}

export async function updatePartnerOrderStatus(
  userId: string,
  orderId: string,
  nextStatus: OrderStatus,
) {
  const vendor = await getPartnerVendor(userId);
  const order = await prisma.order.findFirst({
    where: { id: orderId, vendorId: vendor.id },
    include: {
      shares: { select: { status: true } },
      delivery: { select: { id: true } },
    },
  });
  if (!order) {
    throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found for your business.");
  }
  assertOrderPaid(order.shares);
  if (order.delivery || !canPartnerTransitionOrder(order.status, nextStatus)) {
    throw new AppError(409, "INVALID_ORDER_TRANSITION", "This order cannot move to the requested status.");
  }

  const updated = await prisma.order.updateMany({
    where: { id: order.id, vendorId: vendor.id, status: order.status },
    data: { status: nextStatus },
  });
  if (updated.count !== 1) {
    throw new AppError(409, "ORDER_STATE_CHANGED", "The order changed while you were updating it. Reload and try again.");
  }
  return { order: { id: order.id, status: nextStatus, totalPaise: order.totalPaise } };
}

export async function assignSimulatedDelivery(userId: string, orderId: string) {
  try {
    return await prisma.$transaction(async (tx) => {
      const vendor = await tx.vendor.findUnique({
        where: { ownerId: userId },
        select: { id: true },
      });
      if (!vendor) {
        throw new AppError(404, "PARTNER_VENDOR_NOT_FOUND", "Register your business before assigning deliveries.");
      }

      const order = await tx.order.findFirst({
        where: { id: orderId, vendorId: vendor.id },
        include: { shares: { select: { status: true } } },
      });
      if (!order) {
        throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found for your business.");
      }
      assertOrderPaid(order.shares);
      if (order.status !== OrderStatus.PREPARING) {
        throw new AppError(409, "INVALID_ORDER_TRANSITION", "Only an order being prepared can be assigned for delivery.");
      }

      const riders = await tx.user.findMany({
        where: { role: Role.RIDER },
        select: { id: true, name: true },
        orderBy: { createdAt: "asc" },
      });
      if (!riders.length) {
        throw new AppError(409, "NO_AVAILABLE_RIDER", "No simulated delivery riders are available.");
      }
      const activeDeliveries = await tx.delivery.findMany({
        where: {
          riderId: { in: riders.map((rider) => rider.id) },
          status: { in: ["ASSIGNED", "PICKED_UP"] },
        },
        select: { riderId: true },
      });
      const busyRiderIds = new Set(activeDeliveries.map((delivery) => delivery.riderId));
      const rider = riders.find((candidate) => !busyRiderIds.has(candidate.id));
      if (!rider) {
        throw new AppError(409, "NO_AVAILABLE_RIDER", "No simulated delivery riders are available.");
      }

      const claimed = await tx.order.updateMany({
        where: { id: order.id, vendorId: vendor.id, status: OrderStatus.PREPARING },
        data: { status: OrderStatus.OUT_FOR_DELIVERY },
      });
      if (claimed.count !== 1) {
        throw new AppError(409, "ORDER_STATE_CHANGED", "The order changed before a rider could be assigned.");
      }

      const delivery = await tx.delivery.create({
        data: { orderId: order.id, riderId: rider.id, status: "ASSIGNED" },
        select: { id: true, status: true },
      });
      return {
        delivery: { ...delivery, rider: { id: rider.id, name: rider.name } },
      };
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 10000,
      timeout: 20000,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2002" || error.code === "P2034")
    ) {
      throw new AppError(409, "DELIVERY_ASSIGNMENT_CONFLICT", "The order or rider assignment changed. Reload and try again.");
    }
    throw error;
  }
}

export async function listRiderDeliveries(riderId: string) {
  const deliveries = await prisma.delivery.findMany({
    where: { riderId, status: { in: ["ASSIGNED", "PICKED_UP"] } },
    include: {
      order: {
        select: {
          id: true,
          vendorId: true,
          status: true,
          totalPaise: true,
        },
      },
    },
    orderBy: { id: "desc" },
  });
  const vendorIds = [...new Set(deliveries.map((delivery) => delivery.order.vendorId))];
  const vendors = vendorIds.length
    ? await prisma.vendor.findMany({
        where: { id: { in: vendorIds } },
        select: { id: true, name: true },
      })
    : [];
  const vendorNames = new Map(vendors.map((vendor) => [vendor.id, vendor.name]));
  return {
    deliveries: deliveries.map((delivery) => ({
      id: delivery.id,
      status: delivery.status,
      order: {
        id: delivery.order.id,
        status: delivery.order.status,
        totalPaise: delivery.order.totalPaise,
        vendorName: vendorNames.get(delivery.order.vendorId) ?? "Food partner",
      },
    })),
  };
}

export async function updateRiderDeliveryStatus(
  riderId: string,
  deliveryId: string,
  nextStatus: Exclude<DeliveryStatus, "UNASSIGNED" | "CANCELLED">,
) {
  return prisma.$transaction(async (tx) => {
    const delivery = await tx.delivery.findFirst({
      where: { id: deliveryId, riderId },
      include: { order: { select: { id: true, status: true } } },
    });
    if (!delivery) {
      throw new AppError(404, "DELIVERY_NOT_FOUND", "Delivery was not found for this rider.");
    }
    if (!isDeliveryStatus(delivery.status) || !canTransitionDelivery(delivery.status, nextStatus)) {
      throw new AppError(409, "INVALID_DELIVERY_TRANSITION", "This delivery cannot move to the requested status.");
    }
    const updated = await tx.delivery.updateMany({
      where: { id: delivery.id, riderId, status: delivery.status },
      data: { status: nextStatus },
    });
    if (updated.count !== 1) {
      throw new AppError(409, "DELIVERY_STATE_CHANGED", "The delivery changed. Reload and try again.");
    }
    if (nextStatus === "DELIVERED") {
      const orderUpdated = await tx.order.updateMany({
        where: { id: delivery.order.id, status: OrderStatus.OUT_FOR_DELIVERY },
        data: { status: OrderStatus.DELIVERED },
      });
      if (orderUpdated.count !== 1) {
        throw new AppError(409, "ORDER_STATE_CHANGED", "The order is no longer out for delivery.");
      }
    }
    return {
      delivery: { id: delivery.id, status: nextStatus },
      orderStatus: nextStatus === "DELIVERED" ? OrderStatus.DELIVERED : delivery.order.status,
    };
  });
}

export async function issueOrderContainers(
  userId: string,
  orderId: string,
  packagingType: PackagingType,
  quantity: number,
) {
  return prisma.$transaction(async (tx) => {
    const vendor = await tx.vendor.findUnique({
      where: { ownerId: userId },
      select: { id: true },
    });
    if (!vendor) {
      throw new AppError(404, "PARTNER_VENDOR_NOT_FOUND", "Register your business before issuing packaging.");
    }
    const order = await tx.order.findFirst({
      where: { id: orderId, vendorId: vendor.id },
      include: { shares: { select: { status: true } } },
    });
    if (!order) {
      throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found for your business.");
    }
    assertOrderPaid(order.shares);
    if (order.status !== OrderStatus.PREPARING) {
      throw new AppError(409, "PACKAGING_ORDER_NOT_PREPARING", "Issue returnable packaging while preparing the order.");
    }

    const issued: { id: string; packagingType: PackagingType; status: ContainerStatus }[] = [];
    if (packagingType === PackagingType.REUSABLE_CONTAINER) {
      const reusableInventory = await tx.container.findMany({
        where: {
          vendorId: vendor.id,
          reusable: true,
          packagingType: PackagingType.REUSABLE_CONTAINER,
          status: ContainerStatus.REUSABLE,
        },
        select: { id: true },
        take: quantity,
      });
      for (const container of reusableInventory) {
        const qrToken = randomUUID();
        const claimed = await tx.container.updateMany({
          where: {
            id: container.id,
            status: ContainerStatus.REUSABLE,
            packagingType: PackagingType.REUSABLE_CONTAINER,
          },
          data: {
            qrToken,
            orderId: order.id,
            issuedToId: order.customerId,
            status: ContainerStatus.WITH_CUSTOMER,
          },
        });
        if (claimed.count === 1) {
          issued.push({
            id: container.id,
            packagingType,
            status: ContainerStatus.WITH_CUSTOMER,
          });
        }
      }
    }

    while (issued.length < quantity) {
      const container = await tx.container.create({
        data: {
          qrToken: randomUUID(),
          vendorId: vendor.id,
          reusable: packagingType === PackagingType.REUSABLE_CONTAINER,
          packagingType,
          status: ContainerStatus.WITH_CUSTOMER,
          issuedToId: order.customerId,
          orderId: order.id,
        },
        select: { id: true },
      });
      issued.push({
        id: container.id,
        packagingType,
        status: ContainerStatus.WITH_CUSTOMER,
      });
    }
    return { containers: issued, issuedCount: issued.length };
  });
}

export async function listReturnableContainers(userId: string) {
  const containers = await prisma.container.findMany({
    where: {
      issuedToId: userId,
      status: ContainerStatus.WITH_CUSTOMER,
      packagingType: { not: null },
      orderId: { not: null },
    },
    select: {
      id: true,
      vendorId: true,
      orderId: true,
      packagingType: true,
      status: true,
      reusable: true,
      qrToken: true,
    },
    orderBy: { id: "desc" },
  });
  const sourceOrderIds = containers.flatMap((container) => container.orderId ? [container.orderId] : []);
  const deliveredOrders = sourceOrderIds.length
    ? await prisma.order.findMany({
        where: {
          id: { in: sourceOrderIds },
          customerId: userId,
          status: OrderStatus.DELIVERED,
        },
        select: { id: true },
      })
    : [];
  const deliveredOrderIds = new Set(deliveredOrders.map((order) => order.id));
  const vendorIds = [...new Set(containers.map((container) => container.vendorId))];
  const vendors = vendorIds.length
    ? await prisma.vendor.findMany({
        where: { id: { in: vendorIds } },
        select: { id: true, name: true },
      })
    : [];
  const vendorNames = new Map(vendors.map((vendor) => [vendor.id, vendor.name]));
  return {
    containers: containers
      .filter((container) => container.orderId && deliveredOrderIds.has(container.orderId))
      .map((container) => ({
        id: container.id,
        vendorName: vendorNames.get(container.vendorId) ?? "Food partner",
        packagingType: container.packagingType,
        status: container.status,
        reusable: container.reusable,
        qrPayload: container.qrToken,
      })),
  };
}

export async function getContainerQr(userId: string, containerId: string) {
  const container = await prisma.container.findFirst({
    where: {
      id: containerId,
      issuedToId: userId,
      status: ContainerStatus.WITH_CUSTOMER,
      packagingType: { not: null },
    },
    select: { qrToken: true, orderId: true },
  });
  if (!container?.orderId) {
    throw new AppError(404, "CONTAINER_NOT_FOUND", "Returnable packaging was not found.");
  }
  const sourceOrder = await prisma.order.findFirst({
    where: {
      id: container.orderId,
      customerId: userId,
      status: OrderStatus.DELIVERED,
    },
    select: { id: true },
  });
  if (!sourceOrder) {
    throw new AppError(409, "CONTAINER_NOT_DELIVERED", "The packaging becomes returnable after its order is delivered.");
  }
  return { qrPayload: container.qrToken };
}

export async function verifyContainerReturn(
  riderId: string,
  qrToken: string,
  deliveryId: string,
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const delivery = await tx.delivery.findFirst({
        where: { id: deliveryId, riderId, status: "PICKED_UP" },
        include: {
          order: { select: { id: true, customerId: true, createdAt: true, status: true } },
        },
      });
      if (!delivery) {
        throw new AppError(404, "DELIVERY_NOT_FOUND", "An active delivery assigned to this rider is required.");
      }
      const container = await tx.container.findUnique({
        where: { qrToken },
        select: {
          id: true,
          packagingType: true,
          status: true,
          issuedToId: true,
          orderId: true,
        },
      });
      if (!container) {
        throw new AppError(404, "CONTAINER_NOT_FOUND", "The QR code is invalid or no longer active.");
      }
      if (!container.packagingType || !container.issuedToId || !container.orderId) {
        throw new AppError(409, "CONTAINER_NOT_ELIGIBLE", "This packaging is not eligible for return rewards.");
      }
      const sourceOrder = await tx.order.findUnique({
        where: { id: container.orderId },
        select: { customerId: true, createdAt: true, status: true },
      });
      if (
        container.status !== ContainerStatus.WITH_CUSTOMER ||
        delivery.order.status !== OrderStatus.OUT_FOR_DELIVERY ||
        sourceOrder?.status !== OrderStatus.DELIVERED ||
        sourceOrder.customerId !== delivery.order.customerId ||
        container.issuedToId !== delivery.order.customerId ||
        sourceOrder.createdAt >= delivery.order.createdAt
      ) {
        throw new AppError(409, "CONTAINER_NOT_ELIGIBLE", "Only this customer's container from an earlier delivered order can be returned.");
      }

      const claimed = await tx.container.updateMany({
        where: {
          id: container.id,
          qrToken,
          status: ContainerStatus.WITH_CUSTOMER,
          issuedToId: delivery.order.customerId,
          packagingType: container.packagingType,
        },
        data: { status: ContainerStatus.RETURNED },
      });
      if (claimed.count !== 1) {
        throw new AppError(409, "CONTAINER_ALREADY_RETURNED", "This QR code has already been used.");
      }
      const pointsAwarded = env.CONTAINER_RETURN_POINTS;
      const containerReturn = await tx.containerReturn.create({
        data: {
          containerId: container.id,
          deliveryId,
          pointsAwarded,
        },
        select: { id: true, verifiedAt: true },
      });
      await tx.rewardLedger.create({
        data: {
          userId: delivery.order.customerId,
          points: pointsAwarded,
          reason: `Verified container return ${containerReturn.id}`,
        },
      });
      const balance = await tx.rewardLedger.aggregate({
        where: { userId: delivery.order.customerId },
        _sum: { points: true },
      });
      return {
        containerReturn: { ...containerReturn, pointsAwarded },
        rewardsBalance: balance._sum.points ?? 0,
        discountValuePaise: (balance._sum.points ?? 0) * 100,
      };
    }, { maxWait: 10000, timeout: 20000 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new AppError(409, "CONTAINER_ALREADY_RETURNED", "This QR code has already been used.");
    }
    throw error;
  }
}

export async function getRewards(userId: string) {
  const [balance, entries] = await prisma.$transaction([
    prisma.rewardLedger.aggregate({
      where: { userId },
      _sum: { points: true },
    }),
    prisma.rewardLedger.findMany({
      where: { userId },
      select: { id: true, points: true, reason: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);
  const balancePoints = balance._sum.points ?? 0;
  return {
    balancePoints,
    discountValuePaise: balancePoints * 100,
    pointsPerVerifiedReturn: env.CONTAINER_RETURN_POINTS,
    entries,
  };
}

export async function listPartnerContainers(userId: string) {
  const vendor = await getPartnerVendor(userId);
  const containers = await prisma.container.findMany({
    where: {
      vendorId: vendor.id,
      status: { in: [ContainerStatus.RETURNED, ContainerStatus.SANITIZING] },
    },
    select: {
      id: true,
      packagingType: true,
      status: true,
    },
    orderBy: { id: "desc" },
    take: 100,
  });
  return { containers };
}

export async function listAuthorizedRecyclingPartners() {
  const recyclingPartners = await prisma.recyclingPartner.findMany({
    where: { authorized: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  return { recyclingPartners };
}

export async function listRecyclingPartners() {
  const recyclingPartners = await prisma.recyclingPartner.findMany({
    select: { id: true, name: true, authorized: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  return { recyclingPartners };
}

export async function createRecyclingPartner(name: string) {
  try {
    const recyclingPartner = await prisma.recyclingPartner.create({
      data: { name },
      select: { id: true, name: true, authorized: true, createdAt: true },
    });
    return { recyclingPartner };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, "RECYCLING_PARTNER_EXISTS", "A recycling partner with that name already exists.");
    }
    throw error;
  }
}

export async function setRecyclingPartnerAuthorization(id: string, authorized: boolean) {
  const updated = await prisma.recyclingPartner.updateMany({
    where: { id },
    data: { authorized },
  });
  if (updated.count !== 1) {
    throw new AppError(404, "RECYCLING_PARTNER_NOT_FOUND", "Recycling partner was not found.");
  }
  const recyclingPartner = await prisma.recyclingPartner.findUniqueOrThrow({
    where: { id },
    select: { id: true, name: true, authorized: true, createdAt: true },
  });
  return { recyclingPartner };
}

export async function updateContainerStatus(
  userId: string,
  role: Role,
  containerId: string,
  nextStatus: ContainerStatus,
  recyclingPartnerId?: string,
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const container = await tx.container.findUnique({
        where: { id: containerId },
        select: {
          id: true,
          vendorId: true,
          status: true,
          packagingType: true,
          recyclingPartnerId: true,
        },
      });
      if (!container) {
        throw new AppError(404, "CONTAINER_NOT_FOUND", "Packaging was not found.");
      }
      if (role === Role.PARTNER) {
        const vendor = await tx.vendor.findUnique({
          where: { ownerId: userId },
          select: { id: true },
        });
        if (!vendor || vendor.id !== container.vendorId) {
          throw new AppError(404, "CONTAINER_NOT_FOUND", "Packaging was not found for your business.");
        }
      } else if (role !== Role.ADMIN) {
        throw new AppError(403, "FORBIDDEN", "Partner or admin access is required.");
      }
      if (!canTransitionContainer(container.status, nextStatus, container.packagingType)) {
        throw new AppError(409, "INVALID_CONTAINER_TRANSITION", "This packaging cannot move to the requested status.");
      }

      if (nextStatus === ContainerStatus.RECYCLED) {
        if (!recyclingPartnerId) {
          throw new AppError(409, "AUTHORIZED_RECYCLER_REQUIRED", "Select an authorized recycling partner.");
        }
        const authorizedPartner = await tx.recyclingPartner.findFirst({
          where: { id: recyclingPartnerId, authorized: true },
          select: { id: true },
        });
        if (!authorizedPartner) {
          throw new AppError(409, "AUTHORIZED_RECYCLER_REQUIRED", "Select an authorized recycling partner.");
        }
      }

      const updated = await tx.container.updateMany({
        where: {
          id: container.id,
          status: container.status,
          packagingType: container.packagingType,
          recyclingPartnerId: container.recyclingPartnerId,
        },
        data: nextStatus === ContainerStatus.RECYCLED
          ? { status: nextStatus, recyclingPartnerId }
          : { status: nextStatus },
      });
      if (updated.count !== 1) {
        throw new AppError(409, "CONTAINER_STATE_CHANGED", "The packaging status changed. Reload and try again.");
      }
      return {
        container: {
          id: container.id,
          status: nextStatus,
          recyclingPartnerId: nextStatus === ContainerStatus.RECYCLED ? recyclingPartnerId : null,
        },
      };
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      throw new AppError(409, "CONTAINER_STATE_CHANGED", "The packaging or recycler authorization changed. Reload and try again.");
    }
    throw error;
  }
}
