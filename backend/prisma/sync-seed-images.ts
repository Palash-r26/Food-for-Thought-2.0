import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../src/config/env.js";
import {
  isAuthorizedSeedImageSource,
  seedImagePublicId,
} from "../src/lib/seed-image-source.js";

if (
  !env.CLOUDINARY_CLOUD_NAME ||
  !env.CLOUDINARY_API_KEY ||
  !env.CLOUDINARY_API_SECRET
) {
  throw new Error("Configure all Cloudinary environment variables before syncing seed images.");
}

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

const prisma = new PrismaClient();

function getErrorDetails(error: unknown) {
  if (error instanceof Error) {
    return { name: error.name, httpCode: undefined };
  }
  if (typeof error === "object" && error !== null) {
    return {
      name: "name" in error && typeof error.name === "string" ? error.name : "UnknownError",
      httpCode:
        "http_code" in error && typeof error.http_code === "number"
          ? error.http_code
          : undefined,
    };
  }
  return { name: "UnknownError", httpCode: undefined };
}

async function syncSeedImages() {
  const rows = await prisma.menuItem.findMany({
    where: { imageUrl: { not: null }, imagePublicId: null },
    select: { imageUrl: true },
  });
  const sourceUrls = [
    ...new Set(
      rows
        .map((row) => row.imageUrl)
        .filter((source): source is string => Boolean(source))
        .filter(isAuthorizedSeedImageSource),
    ),
  ];

  let updatedRows = 0;
  const failedSources: string[] = [];

  for (const [index, sourceUrl] of sourceUrls.entries()) {
    const publicId = seedImagePublicId(sourceUrl);
    try {
      const uploaded = await cloudinary.uploader.upload(sourceUrl, {
        folder: "food-for-thought/seed-menu",
        public_id: publicId,
        overwrite: true,
        resource_type: "image",
        transformation: [
          { width: 1200, height: 900, crop: "limit", quality: "auto", fetch_format: "auto" },
        ],
      });
      const updated = await prisma.menuItem.updateMany({
        where: { imageUrl: sourceUrl, imagePublicId: null },
        data: {
          imageUrl: uploaded.secure_url,
          imagePublicId: uploaded.public_id,
        },
      });
      updatedRows += updated.count;
      console.log(`Migrated seed image ${index + 1}/${sourceUrls.length} (${updated.count} menu rows).`);
    } catch (error) {
      failedSources.push(sourceUrl);
      const details = getErrorDetails(error);
      console.error(
        `Seed image ${index + 1}/${sourceUrls.length} failed: ${details.name}${
          details.httpCode ? ` (HTTP ${details.httpCode})` : ""
        }.`,
      );
    }
  }

  console.log(
    `Seed image sync: ${sourceUrls.length - failedSources.length}/${sourceUrls.length} source images migrated; ${updatedRows} menu rows updated.`,
  );
  if (failedSources.length) {
    throw new Error(`${failedSources.length} seed image(s) failed. Rerun the command to retry remaining images.`);
  }
}

syncSeedImages()
  .catch((error: unknown) => {
    console.error("Seed image sync failed:", error instanceof Error ? error.message : "Unknown error");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
