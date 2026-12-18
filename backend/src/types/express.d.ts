import type { Role } from "@prisma/client";

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        role: Role;
        jti?: string;
        exp?: number;
      };
    }
  }
}

export {};
