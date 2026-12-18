import type { vendorQuerySchema } from "../modules/vendors/vendors.schemas.js";
import type { z } from "zod";

type VendorQuery = z.infer<typeof vendorQuerySchema>;

export const catalogCacheKeys = {
  vendors: (query: VendorQuery) => `catalog:vendors:${JSON.stringify(query)}`,
  menu: (vendorId: string) => `catalog:menu:${vendorId}`,
};
