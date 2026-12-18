import { z } from "zod";

const corsOriginsSchema = z
  .string()
  .min(1)
  .transform((value) => value.split(",").map((origin) => origin.trim()))
  .refine(
    (origins) =>
      origins.length > 0 &&
      origins.every((origin) => z.url().safeParse(origin).success),
    "CORS_ORIGIN must contain comma-separated valid origins.",
  );

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  CORS_ORIGIN: corsOriginsSchema,
  PORT: z.coerce.number().int().positive().default(4000),
  SWIGGY_MCP_ENABLED: z.enum(["true", "false"]).default("false"),
  REDIS_URL: z.string().url().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().trim().min(1).optional(),
  CLOUDINARY_API_KEY: z.string().trim().min(1).optional(),
  CLOUDINARY_API_SECRET: z.string().trim().min(1).optional(),
}).superRefine((values, context) => {
  const cloudinaryValues = [
    values.CLOUDINARY_CLOUD_NAME,
    values.CLOUDINARY_API_KEY,
    values.CLOUDINARY_API_SECRET,
  ];
  const configuredValues = cloudinaryValues.filter(Boolean).length;
  if (configuredValues !== 0 && configuredValues !== cloudinaryValues.length) {
    context.addIssue({
      code: "custom",
      path: ["CLOUDINARY_CLOUD_NAME"],
      message: "Set all three Cloudinary variables or leave all three unset.",
    });
  }
});

export const env = envSchema.parse(process.env);
