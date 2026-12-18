import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { getCachedJson, setCachedJson } from "../../lib/redis-cache.js";
import { catalogCacheKeys } from "../../lib/catalog-cache.js";
import { AppError } from "../../middleware/error.js";
import type { vendorQuerySchema } from "./vendors.schemas.js";
import type { z } from "zod";

type VendorQuery = z.infer<typeof vendorQuerySchema>;

export async function listVendors(query: VendorQuery) {
  const cacheKey = catalogCacheKeys.vendors(query);
  const cached = await getCachedJson<{ vendors: unknown[] }>(cacheKey);
  if (cached) return cached;

  const where: Prisma.VendorWhereInput = {
    type: query.type,
    verified:
      query.verified === undefined ? undefined : query.verified === "true",
    AND: [
      ...(query.q
        ? [{
            OR: [
              { name: { contains: query.q, mode: "insensitive" as const } },
              {
                menu: {
                  some: {
                    available: true,
                    name: { contains: query.q, mode: "insensitive" as const },
                  },
                },
              },
            ],
          }]
        : []),
      ...(query.veg === "true"
        ? [{ menu: { some: { available: true, veg: true } } }]
        : []),
    ],
  };
  const select: Prisma.VendorSelect = {
    id: true,
    name: true,
    type: true,
    verified: true,
    verifiedAt: true,
    ...(query.q
      ? {
          menu: {
            where: {
              available: true,
              name: { contains: query.q, mode: "insensitive" },
              ...(query.veg === "true" ? { veg: true } : {}),
            },
            select: {
              id: true,
              name: true,
              pricePaise: true,
              veg: true,
              imageUrl: true,
            },
            orderBy: { name: "asc" },
            take: 3,
          },
        }
      : {}),
  };
  const vendors = await prisma.vendor.findMany({
    where,
    select,
    orderBy: { name: "asc" },
    take: query.limit,
    skip: query.offset,
  });
  const result = {
    vendors: vendors.map((vendor) => {
      if ("menu" in vendor) {
        const { menu, ...vendorDetails } = vendor;
        return { ...vendorDetails, matchingItems: menu };
      }
      return vendor;
    }),
  };
  await setCachedJson(cacheKey, result);
  return result;
}

export async function getVendorMenu(vendorId: string) {
  const cacheKey = catalogCacheKeys.menu(vendorId);
  const cached = await getCachedJson<Awaited<ReturnType<typeof readVendorMenu>>>(cacheKey);
  if (cached) return cached;

  const result = await readVendorMenu(vendorId);
  await setCachedJson(cacheKey, result);
  return result;
}

async function readVendorMenu(vendorId: string) {
  const vendor = await prisma.vendor.findUnique({
    where: { id: vendorId },
    select: {
      id: true,
      name: true,
      type: true,
      verified: true,
      verifiedAt: true,
      menu: {
        where: { available: true },
        select: {
          id: true,
          name: true,
          pricePaise: true,
          veg: true,
          slot: true,
          imageUrl: true,
        },
        orderBy: { name: "asc" },
        take: 200,
      },
    },
  });

  if (!vendor) {
    throw new AppError(404, "VENDOR_NOT_FOUND", "Vendor was not found.");
  }
  const { menu, ...vendorDetails } = vendor;
  return { vendor: vendorDetails, items: menu };
}
