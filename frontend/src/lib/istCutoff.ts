export type MealSlot = "BREAKFAST" | "LUNCH" | "SNACKS" | "DINNER";

export const SLOT_INFO: Record<
  MealSlot,
  { label: string; cutoffLabel: string; cutoffMinutesIst: number; servingWindow: string }
> = {
  BREAKFAST: {
    label: "Breakfast",
    cutoffLabel: "07:30 AM",
    cutoffMinutesIst: 7 * 60 + 30,
    servingWindow: "07:30 AM – 10:00 AM",
  },
  LUNCH: {
    label: "Lunch",
    cutoffLabel: "10:30 AM",
    cutoffMinutesIst: 10 * 60 + 30,
    servingWindow: "12:00 PM – 02:30 PM",
  },
  SNACKS: {
    label: "Snacks",
    cutoffLabel: "03:30 PM",
    cutoffMinutesIst: 15 * 60 + 30,
    servingWindow: "04:30 PM – 06:30 PM",
  },
  DINNER: {
    label: "Dinner",
    cutoffLabel: "05:30 PM",
    cutoffMinutesIst: 17 * 60 + 30,
    servingWindow: "07:30 PM – 10:00 PM",
  },
};

const IST_OFFSET_MS = 330 * 60 * 1000;

export function getIstParts(now: Date = new Date()) {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const dateStr = ist.toISOString().slice(0, 10);
  const hours = ist.getUTCHours();
  const minutes = ist.getUTCMinutes();
  return {
    dateStr,
    hours,
    minutes,
    totalMinutes: hours * 60 + minutes,
  };
}

export function isBeforeSlotCutoff(
  targetDateStr: string,
  slot: MealSlot,
  now: Date = new Date(),
): boolean {
  const ist = getIstParts(now);
  if (targetDateStr > ist.dateStr) return true;
  if (targetDateStr < ist.dateStr) return false;
  return ist.totalMinutes < SLOT_INFO[slot].cutoffMinutesIst;
}

export function getNextAvailableSlot(now: Date = new Date()): {
  dateStr: string;
  slot: MealSlot;
} {
  const ist = getIstParts(now);
  const order: MealSlot[] = ["BREAKFAST", "LUNCH", "SNACKS", "DINNER"];
  for (const slot of order) {
    if (ist.totalMinutes < SLOT_INFO[slot].cutoffMinutesIst) {
      return { dateStr: ist.dateStr, slot };
    }
  }
  const tomorrow = new Date(now.getTime() + IST_OFFSET_MS + 86_400_000)
    .toISOString()
    .slice(0, 10);
  return { dateStr: tomorrow, slot: "BREAKFAST" };
}
