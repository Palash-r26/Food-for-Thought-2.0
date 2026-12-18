import { ContainerStatus, OrderStatus, PackagingType } from "@prisma/client";

const partnerOrderTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  [OrderStatus.PLACED]: [OrderStatus.ACCEPTED, OrderStatus.CANCELLED],
  [OrderStatus.ACCEPTED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
  [OrderStatus.PREPARING]: [OrderStatus.CANCELLED],
  [OrderStatus.OUT_FOR_DELIVERY]: [],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.CANCELLED]: [],
};

export function canPartnerTransitionOrder(
  current: OrderStatus,
  next: OrderStatus,
): boolean {
  return partnerOrderTransitions[current].includes(next);
}

export type DeliveryStatus =
  | "UNASSIGNED"
  | "ASSIGNED"
  | "PICKED_UP"
  | "DELIVERED"
  | "CANCELLED";

export function isDeliveryStatus(value: string): value is DeliveryStatus {
  return [
    "UNASSIGNED",
    "ASSIGNED",
    "PICKED_UP",
    "DELIVERED",
    "CANCELLED",
  ].includes(value);
}

export function canTransitionDelivery(
  current: DeliveryStatus,
  next: DeliveryStatus,
): boolean {
  return (
    (current === "ASSIGNED" && next === "PICKED_UP") ||
    (current === "PICKED_UP" && next === "DELIVERED")
  );
}

export function canTransitionContainer(
  current: ContainerStatus,
  next: ContainerStatus,
  packagingType: PackagingType | null,
): boolean {
  if (packagingType === PackagingType.REUSABLE_CONTAINER) {
    return (
      (current === ContainerStatus.RETURNED &&
        next === ContainerStatus.SANITIZING) ||
      (current === ContainerStatus.SANITIZING &&
        next === ContainerStatus.REUSABLE)
    );
  }
  if (packagingType === PackagingType.APPROVED_RECYCLABLE) {
    return (
      current === ContainerStatus.RETURNED &&
      next === ContainerStatus.RECYCLED
    );
  }
  return false;
}
