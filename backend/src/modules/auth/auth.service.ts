import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { Prisma, Role } from "@prisma/client";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { auditLog } from "../../lib/logger.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../middleware/error.js";

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

type Registration = {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: Role;
};

function createToken(user: { id: string; role: Role }) {
  return jwt.sign({ role: user.role }, env.JWT_SECRET, {
    algorithm: "HS256",
    subject: user.id,
    jwtid: randomUUID(),
    expiresIn: "15m",
  });
}

export async function register(input: Registration) {
  const passwordHash = await bcrypt.hash(input.password, 12);
  let user;

  try {
    user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        phone: input.phone,
        passwordHash,
        role: input.role,
      },
      select: publicUserSelect,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new AppError(409, "ACCOUNT_EXISTS", "An account with this email or phone already exists.");
    }
    throw error;
  }

  auditLog("auth.register", { userId: user.id, role: user.role });
  return { token: createToken(user), user };
}

export async function login(input: { email: string; password: string }) {
  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
    select: { ...publicUserSelect, passwordHash: true },
  });

  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    auditLog("auth.login.failed", { email: input.email.toLowerCase() });
    throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }

  const { passwordHash: _passwordHash, ...safeUser } = user;
  auditLog("auth.login.success", { userId: user.id, role: user.role });
  return { token: createToken(user), user: safeUser };
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      ...publicUserSelect,
      addresses: {
        select: {
          id: true,
          label: true,
          line1: true,
          city: true,
          pincode: true,
        },
      },
    },
  });

  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "User was not found.");
  }
  return user;
}

export async function deleteCurrentUser(userId: string) {
  await prisma.$transaction(async (tx) => {
    await tx.address.deleteMany({ where: { userId } });
    await tx.rewardLedger.deleteMany({ where: { userId } });
    await tx.user.delete({ where: { id: userId } });
  });
  auditLog("auth.delete_account", { userId });
}
