import { describe, expect, it } from "vitest";
import {
  calculateSplitByItems,
  calculateSplitEqually,
  computeShares,
} from "../src/lib/split.js";
import { canEditMeal, cancelQuote } from "../src/lib/scheduling.js";
import { ContainerStatus, OrderStatus, PackagingType } from "@prisma/client";
import {
  canPartnerTransitionOrder,
  canTransitionContainer,
  canTransitionDelivery,
} from "../src/lib/fulfillment.js";

describe("computeShares", () => {
  const items = [
    { addedById: "p1", qty: 1, unitPricePaise: 5000 },
    { addedById: "p2", qty: 1, unitPricePaise: 15000 },
    { addedById: "p3", qty: 1, unitPricePaise: 10000 },
  ];

  it("allocates each member's own items in BY_ITEMS mode", () => {
    expect(computeShares(items, ["p1", "p2", "p3"], "BY_ITEMS")).toEqual([
      { userId: "p1", amountPaise: 5000 },
      { userId: "p2", amountPaise: 15000 },
      { userId: "p3", amountPaise: 10000 },
    ]);
  });

  it("splits 30000 paise equally across three members", () => {
    expect(computeShares(items, ["p1", "p2", "p3"], "EQUAL")).toEqual([
      { userId: "p1", amountPaise: 10000 },
      { userId: "p2", amountPaise: 10000 },
      { userId: "p3", amountPaise: 10000 },
    ]);
  });

  it("distributes remainder paise exactly in member order", () => {
    expect(
      computeShares(
        [{ addedById: "p1", qty: 1, unitPricePaise: 100 }],
        ["p1", "p2", "p3"],
        "EQUAL",
      ),
    ).toEqual([
      { userId: "p1", amountPaise: 34 },
      { userId: "p2", amountPaise: 33 },
      { userId: "p3", amountPaise: 33 },
    ]);
  });

  it("charges zero in BY_ITEMS mode to a member who added nothing", () => {
    expect(
      computeShares(
        [{ addedById: "p1", qty: 1, unitPricePaise: 5000 }],
        ["p1", "p2"],
        "BY_ITEMS",
      ),
    ).toEqual([
      { userId: "p1", amountPaise: 5000 },
      { userId: "p2", amountPaise: 0 },
    ]);
  });

  it("rejects an empty member list", () => {
    expect(() => computeShares(items, [], "EQUAL")).toThrow(
      "A split requires at least one member.",
    );
  });

  it("allocates proportional charges and assigns remainder paise to host", () => {
    const shares = calculateSplitByItems(
      items,
      ["p1", "p2", "p3"],
      { taxPaise: 1500, deliveryFeePaise: 2000, tipPaise: 100 },
      "p1",
    );
    expect(shares.reduce((sum, s) => sum + s.amountPaise, 0)).toBe(33600);
    expect(
      calculateSplitEqually(
        [{ addedById: "p1", qty: 1, unitPricePaise: 100 }],
        ["p1", "p2", "p3"],
        {},
        "p2",
      ),
    ).toEqual([
      { userId: "p1", amountPaise: 33 },
      { userId: "p2", amountPaise: 34 },
      { userId: "p3", amountPaise: 33 },
    ]);
  });
});

describe("canEditMeal", () => {
  it.each([
    ["2026-12-29", "2026-12-18", true],
    ["2026-12-29", "2026-12-19", true],
    ["2026-12-29", "2026-12-20", false],
  ])("returns %s with reference date %s => %s", (meal, now, expected) => {
    expect(canEditMeal(meal, new Date(`${now}T12:00:00.000Z`))).toBe(expected);
  });
});

describe("cancelQuote", () => {
  const policyRows = [
    { minDaysBefore: 10, prepStarted: false, refundPercent: 100 },
    { minDaysBefore: 0, prepStarted: false, refundPercent: 50 },
    { minDaysBefore: 0, prepStarted: true, refundPercent: 0 },
  ];

  it("uses the full-refund policy before the cutoff", () => {
    expect(
      cancelQuote(
        {
          date: "2026-12-29",
          amountPaise: 10000,
          prepStatus: "NOT_STARTED",
        },
        new Date("2026-12-18T12:00:00.000Z"),
        policyRows,
      ),
    ).toMatchObject({
      daysBefore: 11,
      prepStatus: "NOT_STARTED",
      feePaise: 0,
      refundPaise: 10000,
      policyRule: expect.any(String),
    });
  });

  describe("fulfillment state transitions", () => {
    it("only lets partners advance or cancel undelivered paid orders", () => {
      expect(canPartnerTransitionOrder(OrderStatus.PLACED, OrderStatus.ACCEPTED)).toBe(true);
      expect(canPartnerTransitionOrder(OrderStatus.PLACED, OrderStatus.PREPARING)).toBe(false);
      expect(canPartnerTransitionOrder(OrderStatus.PREPARING, OrderStatus.DELIVERED)).toBe(false);
    });

    it("requires delivery transitions to happen in sequence", () => {
      expect(canTransitionDelivery("ASSIGNED", "PICKED_UP")).toBe(true);
      expect(canTransitionDelivery("ASSIGNED", "DELIVERED")).toBe(false);
      expect(canTransitionDelivery("PICKED_UP", "DELIVERED")).toBe(true);
    });

    it("enforces reusable cleaning and recyclable processing transitions", () => {
      expect(canTransitionContainer(
        ContainerStatus.RETURNED,
        ContainerStatus.SANITIZING,
        PackagingType.REUSABLE_CONTAINER,
      )).toBe(true);
      expect(canTransitionContainer(
        ContainerStatus.SANITIZING,
        ContainerStatus.REUSABLE,
        PackagingType.REUSABLE_CONTAINER,
      )).toBe(true);
      expect(canTransitionContainer(
        ContainerStatus.RETURNED,
        ContainerStatus.RECYCLED,
        PackagingType.APPROVED_RECYCLABLE,
      )).toBe(true);
      expect(canTransitionContainer(
        ContainerStatus.RETURNED,
        ContainerStatus.REUSABLE,
        PackagingType.APPROVED_RECYCLABLE,
      )).toBe(false);
    });
  });

  it("uses the partial-refund policy after cutoff and before preparation", () => {
    expect(
      cancelQuote(
        {
          date: "2026-12-29",
          amountPaise: 10001,
          prepStatus: "NOT_STARTED",
        },
        new Date("2026-12-27T12:00:00.000Z"),
        policyRows,
      ),
    ).toMatchObject({
      daysBefore: 2,
      feePaise: 5001,
      refundPaise: 5000,
    });
  });

  it("gives no refund after preparation starts", () => {
    expect(
      cancelQuote(
        {
          date: "2026-12-29",
          amountPaise: 10000,
          prepStatus: "STARTED",
        },
        new Date("2026-12-18T12:00:00.000Z"),
        policyRows,
      ),
    ).toMatchObject({
      daysBefore: 11,
      feePaise: 10000,
      refundPaise: 0,
    });
  });
});
