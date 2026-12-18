import { z } from "zod";
import { Role } from "@prisma/client";

const registrationRole = z.enum([Role.CUSTOMER, Role.PARTNER]);

export const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(7).max(20),
  password: z.string().min(8).max(128),
  role: registrationRole.optional().default(Role.CUSTOMER),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});
