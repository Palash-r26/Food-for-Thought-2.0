export type SplitMode = "BY_ITEMS" | "EQUAL";

export type ShareInputItem = {
  addedById: string;
  qty: number;
  unitPricePaise: number;
};

export type SplitCharges = {
  taxPaise?: number;
  deliveryFeePaise?: number;
  packagingFeePaise?: number;
  platformFeePaise?: number;
  discountPaise?: number;
  tipPaise?: number;
};

export type PaymentSharePreview = {
  userId: string;
  amountPaise: number;
};

function buildMemberTotals(items: ShareInputItem[], memberIds: string[]) {
  if (memberIds.length === 0) {
    throw new Error("A split requires at least one member.");
  }
  if (new Set(memberIds).size !== memberIds.length) {
    throw new Error("Split members must be unique.");
  }

  const memberSet = new Set(memberIds);
  const totals = new Map(memberIds.map((id) => [id, 0]));

  for (const item of items) {
    if (
      !Number.isSafeInteger(item.qty) ||
      item.qty <= 0 ||
      !Number.isSafeInteger(item.unitPricePaise) ||
      item.unitPricePaise < 0 ||
      !memberSet.has(item.addedById)
    ) {
      throw new Error("Split items must have valid prices, quantities, and members.");
    }

    const itemTotal = item.qty * item.unitPricePaise;
    if (!Number.isSafeInteger(itemTotal)) {
      throw new Error("Split total exceeds the supported range.");
    }
    totals.set(item.addedById, totals.get(item.addedById)! + itemTotal);
  }

  return totals;
}

export function computeGrandTotalPaise(
  itemsTotalPaise: number,
  charges: SplitCharges = {},
): number {
  const tax = charges.taxPaise ?? 0;
  const delivery = charges.deliveryFeePaise ?? 0;
  const packaging = charges.packagingFeePaise ?? 0;
  const platform = charges.platformFeePaise ?? 0;
  const tip = charges.tipPaise ?? 0;
  const discount = charges.discountPaise ?? 0;
  return Math.max(0, itemsTotalPaise + tax + delivery + packaging + platform + tip - discount);
}

export function calculateSplitByItems(
  items: ShareInputItem[],
  memberIds: string[],
  charges: SplitCharges = {},
  hostId: string = memberIds[0],
): PaymentSharePreview[] {
  const totals = buildMemberTotals(items, memberIds);
  const groupSubtotal = Array.from(totals.values()).reduce((sum, v) => sum + v, 0);
  const grandTotal = computeGrandTotalPaise(groupSubtotal, charges);
  const tipPaise = charges.tipPaise ?? 0;
  const sharedCharges =
    (charges.taxPaise ?? 0) +
    (charges.deliveryFeePaise ?? 0) +
    (charges.packagingFeePaise ?? 0) +
    (charges.platformFeePaise ?? 0) -
    (charges.discountPaise ?? 0);

  const shares = memberIds.map((userId) => {
    const personSubtotal = totals.get(userId)!;
    const proportionalCharge =
      groupSubtotal > 0
        ? Math.floor((personSubtotal * sharedCharges) / groupSubtotal)
        : 0;
    const tipShare = Math.floor(tipPaise / memberIds.length);
    return {
      userId,
      amountPaise: Math.max(0, personSubtotal + proportionalCharge + tipShare),
    };
  });

  const allocated = shares.reduce((sum, s) => sum + s.amountPaise, 0);
  const remainder = grandTotal - allocated;
  if (remainder !== 0) {
    const target = shares.find((s) => s.userId === hostId) ?? shares[0];
    target.amountPaise = Math.max(0, target.amountPaise + remainder);
  }
  return shares;
}

export function calculateSplitEqually(
  items: ShareInputItem[],
  memberIds: string[],
  charges: SplitCharges = {},
  hostId?: string,
): PaymentSharePreview[] {
  const totals = buildMemberTotals(items, memberIds);
  const groupSubtotal = Array.from(totals.values()).reduce((sum, v) => sum + v, 0);
  const grandTotal = computeGrandTotalPaise(groupSubtotal, charges);

  const basePaise = Math.floor(grandTotal / memberIds.length);
  const remainderPaise = grandTotal % memberIds.length;

  if (hostId && memberIds.includes(hostId)) {
    return memberIds.map((userId) => ({
      userId,
      amountPaise: basePaise + (userId === hostId ? remainderPaise : 0),
    }));
  }

  return memberIds.map((userId, index) => ({
    userId,
    amountPaise: basePaise + (index < remainderPaise ? 1 : 0),
  }));
}

export function computeShares(
  items: ShareInputItem[],
  memberIds: string[],
  mode: SplitMode,
  charges: SplitCharges = {},
  hostId?: string,
): PaymentSharePreview[] {
  if (mode === "BY_ITEMS") {
    return calculateSplitByItems(items, memberIds, charges, hostId);
  }
  return calculateSplitEqually(items, memberIds, charges, hostId);
}
