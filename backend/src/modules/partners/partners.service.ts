import { Prisma, Role } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../middleware/error.js";

type PartnerRegistration = {
  name: string;
  type: "MESS" | "TIFFIN";
  fssaiNo?: string;
  verificationDocumentRef?: string;
};

type PartnerVerificationReview = {
  businessChecked: boolean;
  foodSafetyChecked: boolean;
};

export async function getPartnerVendor(userId: string) {
  return { vendor: await prisma.vendor.findUnique({
    where: { ownerId: userId },
    select: {
      id: true,
      name: true,
      type: true,
      fssaiNo: true,
      verificationDocumentRef: true,
      verified: true,
      verifiedAt: true,
    },
  }) };
}

export async function registerPartner(userId: string, input: PartnerRegistration) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (user?.role !== Role.PARTNER) throw new AppError(403, "FORBIDDEN", "Partner access is required.");
  try {
    const vendor = await prisma.vendor.create({
      data: {
        ownerId: userId,
        name: input.name,
        type: input.type,
        fssaiNo: input.fssaiNo || null,
        verificationDocumentRef: input.verificationDocumentRef || null,
      },
      select: {
        id: true,
        name: true,
        type: true,
        fssaiNo: true,
        verificationDocumentRef: true,
        verified: true,
        verifiedAt: true,
      },
    });
    return { vendor };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, "PARTNER_PROFILE_EXISTS", "Your partner account already has a vendor profile.");
    }
    throw error;
  }
}

export async function updatePartnerVerificationInfo(
  userId: string,
  input: { fssaiNo?: string; verificationDocumentRef?: string },
) {
  const vendor = await prisma.vendor.findUnique({
    where: { ownerId: userId },
    select: { id: true, fssaiNo: true, verificationDocumentRef: true },
  });
  if (!vendor) {
    throw new AppError(404, "PARTNER_VENDOR_NOT_FOUND", "Register your business before submitting verification details.");
  }
  const nextFssaiNo = input.fssaiNo === undefined ? vendor.fssaiNo : input.fssaiNo || null;
  const nextDocumentRef = input.verificationDocumentRef === undefined
    ? vendor.verificationDocumentRef
    : input.verificationDocumentRef || null;
  const evidenceChanged = nextFssaiNo !== vendor.fssaiNo || nextDocumentRef !== vendor.verificationDocumentRef;
  const updated = await prisma.vendor.updateMany({
    where: { id: vendor.id, ownerId: userId },
    data: {
      fssaiNo: nextFssaiNo,
      verificationDocumentRef: nextDocumentRef,
      ...(evidenceChanged ? { verified: false, verifiedAt: null } : {}),
    },
  });
  if (updated.count !== 1) {
    throw new AppError(409, "PARTNER_PROFILE_CHANGED", "Your business profile changed. Reload and try again.");
  }
  return getPartnerVendor(userId);
}

export async function listPartnersForVerification() {
  const vendors = await prisma.vendor.findMany({
    where: {
      type: { in: ["MESS", "TIFFIN"] },
      verified: false,
    },
    select: {
      id: true,
      name: true,
      type: true,
      fssaiNo: true,
      verificationDocumentRef: true,
      owner: { select: { name: true } },
    },
    orderBy: { name: "asc" },
    take: 100,
  });
  return { vendors };
}

export async function verifyPartner(
  reviewerId: string,
  vendorId: string,
  review: PartnerVerificationReview,
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const vendor = await tx.vendor.findFirst({
        where: {
          id: vendorId,
          type: { in: ["MESS", "TIFFIN"] },
        },
        select: {
          id: true,
          name: true,
          verified: true,
          verifiedAt: true,
          fssaiNo: true,
          verificationDocumentRef: true,
        },
      });
      if (!vendor) {
        throw new AppError(404, "PARTNER_VENDOR_NOT_FOUND", "Mess or tiffin partner was not found.");
      }
      if (review.businessChecked && !vendor.fssaiNo?.trim()) {
        throw new AppError(409, "FSSAI_NUMBER_REQUIRED", "An FSSAI number is required to pass the business check.");
      }
      if (review.foodSafetyChecked && !vendor.verificationDocumentRef?.trim()) {
        throw new AppError(409, "VERIFICATION_DOCUMENT_REQUIRED", "A food-safety document reference is required to pass the food-safety check.");
      }

      const reviewedAt = new Date();
      const verified = review.businessChecked && review.foodSafetyChecked;
      const verification = await tx.vendorVerification.create({
        data: {
          vendorId: vendor.id,
          businessChecked: review.businessChecked,
          foodSafetyChecked: review.foodSafetyChecked,
          reviewedBy: reviewerId,
          reviewedAt,
        },
        select: {
          id: true,
          businessChecked: true,
          foodSafetyChecked: true,
          reviewedBy: true,
          reviewedAt: true,
        },
      });
      const updated = await tx.vendor.updateMany({
        where: {
          id: vendor.id,
          verified: vendor.verified,
          verifiedAt: vendor.verifiedAt,
          fssaiNo: vendor.fssaiNo,
          verificationDocumentRef: vendor.verificationDocumentRef,
        },
        data: {
          verified,
          verifiedAt: verified ? reviewedAt : null,
        },
      });
      if (updated.count !== 1) {
        throw new AppError(409, "PARTNER_PROFILE_CHANGED", "The partner details changed during review. Reload and try again.");
      }
      return {
        vendor: { id: vendor.id, name: vendor.name, verified, verifiedAt: verified ? reviewedAt : null },
        verification,
      };
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      throw new AppError(409, "PARTNER_PROFILE_CHANGED", "The partner details changed during review. Reload and try again.");
    }
    throw error;
  }
}
