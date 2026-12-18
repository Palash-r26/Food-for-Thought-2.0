import { randomUUID } from "node:crypto";
import { fileTypeFromBuffer } from "file-type";
import { prisma } from "../../lib/prisma.js";
import { invalidateCatalogCache } from "../../lib/redis-cache.js";
import { deleteMenuImage, uploadMenuImage } from "../../lib/cloudinary.js";
import { AppError } from "../../middleware/error.js";

const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function listPartnerMenuItems(userId: string) {
  const vendor = await prisma.vendor.findUnique({
    where: { ownerId: userId },
    select: { id: true },
  });
  if (!vendor) {
    throw new AppError(404, "PARTNER_VENDOR_NOT_FOUND", "Your partner vendor profile was not found.");
  }

  const items = await prisma.menuItem.findMany({
    where: { vendorId: vendor.id },
    select: {
      id: true,
      name: true,
      pricePaise: true,
      imageUrl: true,
      available: true,
    },
    orderBy: { name: "asc" },
  });
  return { items };
}

export async function setPartnerMenuItemImage(
  userId: string,
  menuItemId: string,
  buffer: Buffer | undefined,
) {
  if (!buffer) {
    throw new AppError(400, "IMAGE_REQUIRED", "Choose an image file to upload.");
  }

  const fileType = await fileTypeFromBuffer(buffer);
  if (!fileType || !allowedImageTypes.has(fileType.mime)) {
    throw new AppError(
      400,
      "INVALID_IMAGE_TYPE",
      "Upload a valid JPEG, PNG, or WebP image.",
    );
  }

  const item = await prisma.menuItem.findFirst({
    where: {
      id: menuItemId,
      vendor: { ownerId: userId },
    },
    select: {
      id: true,
      vendorId: true,
      imagePublicId: true,
    },
  });
  if (!item) {
    throw new AppError(404, "MENU_ITEM_NOT_FOUND", "Menu item was not found for your vendor.");
  }

  const newPublicId = `menu-${item.id}-${randomUUID()}`;
  const uploaded = await uploadMenuImage(buffer, fileType.mime, newPublicId);
  let updated;
  try {
    updated = await prisma.menuItem.update({
      where: { id: item.id },
      data: {
        imageUrl: uploaded.secure_url,
        imagePublicId: uploaded.public_id,
      },
      select: {
        id: true,
        name: true,
        pricePaise: true,
        imageUrl: true,
      },
    });
  } catch (error) {
    try {
      await deleteMenuImage(uploaded.public_id);
    } catch (cleanupError) {
      console.error(
        "Could not clean up Cloudinary image after the menu-item database update failed:",
        cleanupError instanceof Error ? cleanupError.message : "Unknown Cloudinary error",
      );
    }
    throw error;
  }

  await invalidateCatalogCache();
  let previousImageCleanupPending = false;
  if (item.imagePublicId) {
    try {
      const remainingReferences = await prisma.menuItem.count({
        where: {
          imagePublicId: item.imagePublicId,
          id: { not: item.id },
        },
      });
      if (remainingReferences === 0) {
        const deletion = await deleteMenuImage(item.imagePublicId);
        previousImageCleanupPending =
          deletion.result !== "ok" && deletion.result !== "not found";
      }
    } catch (error) {
      previousImageCleanupPending = true;
      console.error(
        `Could not remove replaced Cloudinary menu image ${item.imagePublicId}:`,
        error instanceof Error ? error.message : "Unknown Cloudinary error",
      );
    }
  }

  return { item: updated, previousImageCleanupPending };
}
