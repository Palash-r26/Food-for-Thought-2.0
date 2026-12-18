import "dotenv/config";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { env } from "./config/env.js";
import { AppError, errorMiddleware } from "./middleware/error.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { vendorsRouter } from "./modules/vendors/vendors.routes.js";
import { groupCartRouter } from "./modules/group-cart/group-cart.routes.js";
import { schedulingRouter } from "./modules/scheduling/scheduling.routes.js";
import { partnerMenuRouter } from "./modules/partner-menu/partner-menu.routes.js";

export const app = express();

app.use(helmet());
const allowedOrigins = new Set(env.CORS_ORIGIN);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(new AppError(403, "ORIGIN_NOT_ALLOWED", "This origin is not allowed."));
    },
  }),
);
app.use(express.json());
const authRateLimit = rateLimit(
  {
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  },
);
app.use(
  "/api/v1/auth",
  authRateLimit,
);

app.get("/api/v1/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/vendors", vendorsRouter);
app.use("/api/v1/group-carts", groupCartRouter);
app.use("/api/v1", schedulingRouter);
app.use("/api/v1/partner/menu-items", partnerMenuRouter);

app.use((_req, _res, next) => {
  next(new AppError(404, "NOT_FOUND", "Route was not found."));
});
app.use(errorMiddleware);
