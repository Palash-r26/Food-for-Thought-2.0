export type PrepStatus = "NOT_STARTED" | "STARTED" | "READY";

export type MealForQuote = {
  date: Date | string;
  amountPaise: number;
  prepStatus: PrepStatus;
};

export type CancellationPolicyRow = {
  minDaysBefore: number;
  prepStarted: boolean;
  refundPercent: number;
};

export type CancelQuote = {
  daysBefore: number;
  prepStatus: PrepStatus;
  feePaise: number;
  refundPaise: number;
  policyRule: string;
};

function utcDay(value: Date | string): number {
  const date =
    value instanceof Date
      ? new Date(
          Date.UTC(
            value.getUTCFullYear(),
            value.getUTCMonth(),
            value.getUTCDate(),
          ),
        )
      : new Date(`${value.slice(0, 10)}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Meal date must be a valid calendar date.");
  }
  return date.getTime();
}

export function daysBeforeMeal(mealDate: Date | string, now: Date): number {
  return Math.floor((utcDay(mealDate) - utcDay(now)) / 86_400_000);
}

export function canEditMeal(mealDate: Date | string, now: Date): boolean {
  return daysBeforeMeal(mealDate, now) >= 10;
}

export function cancelQuote(
  meal: MealForQuote,
  now: Date,
  policyRows: CancellationPolicyRow[],
): CancelQuote {
  if (!Number.isSafeInteger(meal.amountPaise) || meal.amountPaise < 0) {
    throw new Error("Meal amount must be a non-negative integer in paise.");
  }

  const daysBefore = daysBeforeMeal(meal.date, now);
  const policy =
    meal.prepStatus === "NOT_STARTED"
      ? policyRows
          .filter(
            (row) =>
              !row.prepStarted &&
              row.minDaysBefore <= daysBefore &&
              Number.isInteger(row.refundPercent) &&
              row.refundPercent >= 0 &&
              row.refundPercent <= 100,
          )
          .sort((left, right) => right.minDaysBefore - left.minDaysBefore)[0]
      : policyRows.find(
          (row) =>
            row.prepStarted &&
            Number.isInteger(row.refundPercent) &&
            row.refundPercent >= 0 &&
            row.refundPercent <= 100,
        );

  if (!policy) {
    throw new Error("No cancellation policy matches this meal.");
  }

  const refundPaise = Math.floor(
    (meal.amountPaise * policy.refundPercent) / 100,
  );
  const feePaise = meal.amountPaise - refundPaise;
  return {
    daysBefore,
    prepStatus: meal.prepStatus,
    feePaise,
    refundPaise,
    policyRule: `${policy.refundPercent}% refund`,
  };
}
