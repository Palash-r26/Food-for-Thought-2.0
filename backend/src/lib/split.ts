export type SplitMode = "BY_ITEMS" | "EQUAL";

export type ShareInputItem = {
  addedById: string;
  qty: number;
  unitPricePaise: number;
};

export type PaymentSharePreview = {
  userId: string;
  amountPaise: number;
};

export function computeShares(
  items: ShareInputItem[],
  memberIds: string[],
  mode: SplitMode,
): PaymentSharePreview[] {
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

  if (mode === "BY_ITEMS") {
    return memberIds.map((userId) => ({
      userId,
      amountPaise: totals.get(userId)!,
    }));
  }

  const totalPaise = Array.from(totals.values()).reduce(
    (sum, amount) => sum + amount,
    0,
  );
  const basePaise = Math.floor(totalPaise / memberIds.length);
  const remainderPaise = totalPaise % memberIds.length;

  return memberIds.map((userId, index) => ({
    userId,
    amountPaise: basePaise + (index < remainderPaise ? 1 : 0),
  }));
}
