import { describe, expect, it } from "vitest";
import { getNextAvailableSlot, isBeforeSlotCutoff } from "./istCutoff";

describe("IST slot cutoff rules", () => {
  it("allows lunch before 10:30 AM IST and blocks after 10:30 AM IST", () => {
    const beforeLunchCutoff = new Date("2026-12-19T04:45:00.000Z"); // 10:15 AM IST
    const afterLunchCutoff = new Date("2026-12-19T05:15:00.000Z"); // 10:45 AM IST

    expect(isBeforeSlotCutoff("2026-12-19", "LUNCH", beforeLunchCutoff)).toBe(true);
    expect(isBeforeSlotCutoff("2026-12-19", "LUNCH", afterLunchCutoff)).toBe(false);
    expect(isBeforeSlotCutoff("2026-12-20", "LUNCH", afterLunchCutoff)).toBe(true);
  });

  it("rolls over to tomorrow breakfast after dinner cutoff", () => {
    const lateNightIst = new Date("2026-12-19T14:00:00.000Z"); // 07:30 PM IST
    expect(getNextAvailableSlot(lateNightIst)).toEqual({
      dateStr: "2026-12-20",
      slot: "BREAKFAST",
    });
  });
});
