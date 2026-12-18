import { describe, expect, it } from "vitest";
import { calculateSplitByItems, calculateSplitEqually } from "./split";

describe("group cart split calculations", () => {
  const items = [
    { addedById: "p1", qty: 1, unitPricePaise: 5000 },
    { addedById: "p2", qty: 1, unitPricePaise: 15000 },
    { addedById: "p3", qty: 1, unitPricePaise: 10000 },
  ];

  it("allocates ₹50, ₹150, ₹100 in calculateSplitByItems without extra charges", () => {
    expect(calculateSplitByItems(items, ["p1", "p2", "p3"], {}, "p1")).toEqual([
      { userId: "p1", amountPaise: 5000 },
      { userId: "p2", amountPaise: 15000 },
      { userId: "p3", amountPaise: 10000 },
    ]);
  });

  it("allocates ₹100 each for ₹300 across 3 members in calculateSplitEqually", () => {
    expect(calculateSplitEqually(items, ["p1", "p2", "p3"], {}, "p1")).toEqual([
      { userId: "p1", amountPaise: 10000 },
      { userId: "p2", amountPaise: 10000 },
      { userId: "p3", amountPaise: 10000 },
    ]);
  });

  it("adds leftover paise to the host and sums exactly to grand total with charges", () => {
    const shares = calculateSplitByItems(
      items,
      ["p1", "p2", "p3"],
      { taxPaise: 1500, deliveryFeePaise: 2000, packagingFeePaise: 500, discountPaise: 1000, tipPaise: 100 },
      "p1",
    );
    const total = shares.reduce((sum, s) => sum + s.amountPaise, 0);
    expect(total).toBe(33100);

    const equalShares = calculateSplitEqually(
      [{ addedById: "p1", qty: 1, unitPricePaise: 100 }],
      ["p1", "p2", "p3"],
      {},
      "p2",
    );
    expect(equalShares).toEqual([
      { userId: "p1", amountPaise: 33 },
      { userId: "p2", amountPaise: 34 },
      { userId: "p3", amountPaise: 33 },
    ]);
  });
});
