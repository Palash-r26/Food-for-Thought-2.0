import { z } from "zod";

export const menuItemIdSchema = z.object({
  id: z.string().min(1).max(64),
});
