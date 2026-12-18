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
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  CORS_ORIGIN: corsOriginsSchema,
  PORT: z.coerce.number().int().positive().default(4000),
  SWIGGY_MCP_ENABLED: z.enum(["true", "false"]).default("false"),
  CONTAINER_RETURN_POINTS: z.coerce.number().int().min(1).default(10),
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
  if (values.NODE_ENV === "production") {
    if (!/[?&]sslmode=require\b/i.test(values.DATABASE_URL) && !/[?&]ssl=true\b/i.test(values.DATABASE_URL)) {
      context.addIssue({
        code: "custom",
        path: ["DATABASE_URL"],
        message: "DATABASE_URL must require TLS (sslmode=require) in production.",
      });
    }
    if (values.REDIS_URL && !values.REDIS_URL.startsWith("rediss://")) {
      context.addIssue({
        code: "custom",
        path: ["REDIS_URL"],
        message: "REDIS_URL must use rediss:// (TLS) in production.",
      });
    }
  }
});

export const env = envSchema.parse(process.env);
