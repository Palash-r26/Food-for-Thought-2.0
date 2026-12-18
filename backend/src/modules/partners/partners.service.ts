import { Prisma, Role } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../middleware/error.js";

type PartnerRegistration = { name: string; type: "MESS" | "TIFFIN"; fssaiNo?: string };

export async function getPartnerVendor(userId: string) {
  return { vendor: await prisma.vendor.findUnique({
    where: { ownerId: userId },
    select: { id: true, name: true, type: true, fssaiNo: true, verified: true },
  }) };
}

export async function registerPartner(userId: string, input: PartnerRegistration) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (user?.role !== Role.PARTNER) throw new AppError(403, "FORBIDDEN", "Partner access is required.");
  try {
    const vendor = await prisma.vendor.create({
      data: { ownerId: userId, name: input.name, type: input.type, fssaiNo: input.fssaiNo || null },
      select: { id: true, name: true, type: true, fssaiNo: true, verified: true },
    });
    return { vendor };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, "PARTNER_PROFILE_EXISTS", "Your partner account already has a vendor profile.");
    }
    throw error;
  }
}
