import { Role } from "@prisma/client";
import { Router, type RequestHandler } from "express";
import multer from "multer";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { AppError } from "../../middleware/error.js";
import {
  listPartnerMenuItemsController,
  uploadPartnerMenuImageController,
} from "./partner-menu.controller.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

const receiveMenuImage: RequestHandler = (req, res, next) => {
  upload.single("image")(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      next(new AppError(413, "IMAGE_TOO_LARGE", "Menu images must be 5 MB or smaller."));
      return;
    }
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_COUNT") {
      next(new AppError(400, "TOO_MANY_IMAGES", "Upload one menu image at a time."));
      return;
    }
    if (error) {
      next(error);
      return;
    }
    next();
  });
};

export const partnerMenuRouter = Router();
partnerMenuRouter.use(requireAuth, requireRole(Role.PARTNER));
partnerMenuRouter.get("/", listPartnerMenuItemsController);
partnerMenuRouter.put("/:id/image", receiveMenuImage, uploadPartnerMenuImageController);
