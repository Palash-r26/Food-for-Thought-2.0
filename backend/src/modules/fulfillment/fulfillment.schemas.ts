import { ContainerStatus, OrderStatus, PackagingType } from "@prisma/client";
import { z } from "zod";

export const orderIdParamsSchema = z.object({
  id: z.string().min(1).max(64),
});

export const deliveryIdParamsSchema = z.object({
  deliveryId: z.string().min(1).max(64),
});

export const containerIdParamsSchema = z.object({
  id: z.string().min(1).max(64),
});

export const recyclingPartnerIdParamsSchema = z.object({
  id: z.string().min(1).max(64),
});

export const updateOrderStatusSchema = z.object({
  status: z.nativeEnum(OrderStatus),
});

export const createContainersSchema = z.object({
  packagingType: z.nativeEnum(PackagingType),
  quantity: z.number().int().min(1).max(10),
});

export const verifyContainerReturnSchema = z.object({
  qrToken: z.string().trim().min(16).max(128),
  deliveryId: z.string().min(1).max(64),
});

export const updateContainerStatusSchema = z.object({
  status: z.enum([
    ContainerStatus.SANITIZING,
    ContainerStatus.REUSABLE,
    ContainerStatus.RECYCLED,
  ]),
  recyclingPartnerId: z.string().min(1).max(64).optional(),
}).superRefine((value, context) => {
  if (value.status === ContainerStatus.RECYCLED && !value.recyclingPartnerId) {
    context.addIssue({
      code: "custom",
      path: ["recyclingPartnerId"],
      message: "An authorized recycling partner is required.",
    });
  }
  if (value.status !== ContainerStatus.RECYCLED && value.recyclingPartnerId) {
    context.addIssue({
      code: "custom",
      path: ["recyclingPartnerId"],
      message: "A recycling partner can only be assigned when marking packaging recycled.",
    });
  }
});

export const createRecyclingPartnerSchema = z.object({
  name: z.string().trim().min(1).max(120),
});

export const updateRecyclingPartnerAuthorizationSchema = z.object({
  authorized: z.boolean(),
});

export const updateDeliveryStatusSchema = z.object({
  status: z.enum(["PICKED_UP", "DELIVERED"]),
});
