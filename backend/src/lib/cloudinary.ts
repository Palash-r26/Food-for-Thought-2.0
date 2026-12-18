import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import { AppError } from "../middleware/error.js";

const cloudinaryConfigured = Boolean(
  env.CLOUDINARY_CLOUD_NAME &&
    env.CLOUDINARY_API_KEY &&
    env.CLOUDINARY_API_SECRET,
);

if (cloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export async function uploadMenuImage(
  buffer: Buffer,
  mimeType: string,
  publicId: string,
) {
  if (!cloudinaryConfigured) {
    throw new AppError(
      503,
      "IMAGE_STORAGE_NOT_CONFIGURED",
      "Menu image uploads are unavailable until Cloudinary is configured.",
    );
  }

  try {
    return await cloudinary.uploader.upload(
      `data:${mimeType};base64,${buffer.toString("base64")}`,
      {
        folder: "food-for-thought/menu-items",
        public_id: publicId,
        overwrite: false,
        resource_type: "image",
        timeout: 15000,
        transformation: [
          { width: 1200, height: 900, crop: "limit", quality: "auto", fetch_format: "auto" },
        ],
      },
    );
  } catch (error) {
    console.error(
      "Cloudinary menu image upload failed:",
      error instanceof Error ? error.message : "Unknown Cloudinary error",
    );
    throw new AppError(
      502,
      "IMAGE_UPLOAD_FAILED",
      "Cloudinary could not store the menu image.",
    );
  }
}

export async function deleteMenuImage(publicId: string) {
  if (!cloudinaryConfigured) {
    throw new AppError(
      503,
      "IMAGE_STORAGE_NOT_CONFIGURED",
      "Menu image storage is unavailable until Cloudinary is configured.",
    );
  }

  return cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
    invalidate: true,
  });
}
