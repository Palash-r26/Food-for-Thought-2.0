import type { Request, Response } from "express";
import { AppError } from "../../middleware/error.js";
import {
  containerIdParamsSchema,
  createContainersSchema,
  createRecyclingPartnerSchema,
  deliveryIdParamsSchema,
  orderIdParamsSchema,
  recyclingPartnerIdParamsSchema,
  updateContainerStatusSchema,
  updateDeliveryStatusSchema,
  updateOrderStatusSchema,
  updateRecyclingPartnerAuthorizationSchema,
  verifyContainerReturnSchema,
} from "./fulfillment.schemas.js";
import {
  assignSimulatedDelivery,
  createRecyclingPartner,
  getContainerQr,
  getRewards,
  issueOrderContainers,
  listAuthorizedRecyclingPartners,
  listPartnerContainers,
  listPartnerOrders,
  listRecyclingPartners,
  listReturnableContainers,
  listRiderDeliveries,
  setRecyclingPartnerAuthorization,
  updateContainerStatus,
  updatePartnerOrderStatus,
  updateRiderDeliveryStatus,
  verifyContainerReturn,
} from "./fulfillment.service.js";

function authenticatedUser(req: Request) {
  if (!req.auth) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  }
  return req.auth;
}

export async function listPartnerOrdersController(req: Request, res: Response) {
  res.json(await listPartnerOrders(authenticatedUser(req).userId));
}

export async function updatePartnerOrderStatusController(req: Request, res: Response) {
  const { id } = orderIdParamsSchema.parse(req.params);
  const { status } = updateOrderStatusSchema.parse(req.body);
  res.json(await updatePartnerOrderStatus(authenticatedUser(req).userId, id, status));
}

export async function assignDeliveryController(req: Request, res: Response) {
  const { id } = orderIdParamsSchema.parse(req.params);
  res.status(201).json(await assignSimulatedDelivery(authenticatedUser(req).userId, id));
}

export async function listRiderDeliveriesController(req: Request, res: Response) {
  res.json(await listRiderDeliveries(authenticatedUser(req).userId));
}

export async function updateRiderDeliveryStatusController(req: Request, res: Response) {
  const { deliveryId } = deliveryIdParamsSchema.parse(req.params);
  const { status } = updateDeliveryStatusSchema.parse(req.body);
  res.json(await updateRiderDeliveryStatus(authenticatedUser(req).userId, deliveryId, status));
}

export async function issueOrderContainersController(req: Request, res: Response) {
  const { id } = orderIdParamsSchema.parse(req.params);
  const { packagingType, quantity } = createContainersSchema.parse(req.body);
  res.status(201).json(await issueOrderContainers(
    authenticatedUser(req).userId,
    id,
    packagingType,
    quantity,
  ));
}

export async function listReturnableContainersController(req: Request, res: Response) {
  res.json(await listReturnableContainers(authenticatedUser(req).userId));
}

export async function getContainerQrController(req: Request, res: Response) {
  const { id } = containerIdParamsSchema.parse(req.params);
  res.json(await getContainerQr(authenticatedUser(req).userId, id));
}

export async function verifyContainerReturnController(req: Request, res: Response) {
  const { qrToken, deliveryId } = verifyContainerReturnSchema.parse(req.body);
  res.json(await verifyContainerReturn(
    authenticatedUser(req).userId,
    qrToken,
    deliveryId,
  ));
}

export async function getRewardsController(req: Request, res: Response) {
  res.json(await getRewards(authenticatedUser(req).userId));
}

export async function updateContainerStatusController(req: Request, res: Response) {
  const { id } = containerIdParamsSchema.parse(req.params);
  const { status, recyclingPartnerId } = updateContainerStatusSchema.parse(req.body);
  const user = authenticatedUser(req);
  res.json(await updateContainerStatus(user.userId, user.role, id, status, recyclingPartnerId));
}

export async function listPartnerContainersController(req: Request, res: Response) {
  res.json(await listPartnerContainers(authenticatedUser(req).userId));
}

export async function listAuthorizedRecyclingPartnersController(_req: Request, res: Response) {
  res.json(await listAuthorizedRecyclingPartners());
}

export async function listRecyclingPartnersController(_req: Request, res: Response) {
  res.json(await listRecyclingPartners());
}

export async function createRecyclingPartnerController(req: Request, res: Response) {
  const { name } = createRecyclingPartnerSchema.parse(req.body);
  res.status(201).json(await createRecyclingPartner(name));
}

export async function setRecyclingPartnerAuthorizationController(req: Request, res: Response) {
  const { id } = recyclingPartnerIdParamsSchema.parse(req.params);
  const { authorized } = updateRecyclingPartnerAuthorizationSchema.parse(req.body);
  res.json(await setRecyclingPartnerAuthorization(id, authorized));
}
