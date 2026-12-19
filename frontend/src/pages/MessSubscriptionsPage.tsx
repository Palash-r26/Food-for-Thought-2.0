import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { HostelPromptModal } from "../components/HostelPromptModal";
import { Button, Card, EmptyState } from "../components/ui";
import { isBeforeSlotCutoff, SLOT_INFO, type MealSlot } from "../lib/istCutoff";
import { formatRupees } from "../lib/money";
import {
  createMessSubscription,
  DEFAULT_PLANS,
  fetchMessProfile,
  getActiveHostel,
  getMessSubscriptions,
  getTodayIstDate,
  getWalletCreditsPaise,
  toggleSubscriptionMealSkip,
  updateSubscriptionStatus,
  type HostelLocation,
  type MessListItem,
  type MessPlan,
  type MessSubscription,
} from "../services/messService";

export function MessSubscriptionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const messIdParam = searchParams.get("messId");
  const planIdParam = searchParams.get("planId");

  const [subs, setSubs] = useState<MessSubscription[]>(() => getMessSubscriptions());
  const [walletPaise, setWalletPaise] = useState<number>(() => getWalletCreditsPaise());
  const [hostel, setHostel] = useState<HostelLocation | null>(() => getActiveHostel());
  const [promptOpen, setPromptOpen] = useState(false);

  // Plan builder state when ?messId= is present
  const [targetMess, setTargetMess] = useState<MessListItem | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<MessPlan>(DEFAULT_PLANS[1]);
  const [slots, setSlots] = useState<MealSlot[]>(["LUNCH", "DINNER"]);
  const [diet, setDiet] = useState<"VEG" | "NON_VEG">("VEG");
  const [startDate, setStartDate] = useState(() => getTodayIstDate());

  useEffect(() => {
    if (!messIdParam) {
      setTargetMess(null);
      return;
    }
    fetchMessProfile(messIdParam)
      .then(({ mess }) => {
        setTargetMess(mess);
        const matched =
          mess.plans.find((p) => p.id === planIdParam) ?? mess.plans[1] ?? mess.plans[0];
        if (matched) setSelectedPlan(matched);
      })
      .catch(() => {});
  }, [messIdParam, planIdParam]);

  function toggleSlot(slot: MealSlot) {
    setSlots((prev) =>
      prev.includes(slot)
        ? prev.length > 1
          ? prev.filter((s) => s !== slot)
          : prev
        : [...prev, slot],
    );
  }

  function handleSubscribe(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!targetMess) return;
    if (!hostel) {
      setPromptOpen(true);
      return;
    }
    const created = createMessSubscription({
      messId: targetMess.id,
      messName: targetMess.name,
      plan: selectedPlan,
      slots,
      diet,
      startDate,
      address: hostel,
    });
    setSubs(getMessSubscriptions());
    setSearchParams({});
    toast.success(`Subscribed to ${created.plan.title} at ${created.messName}!`);
  }

  function handleToggleSkip(subId: string, dateStr: string, slot: MealSlot) {
    try {
      const result = toggleSubscriptionMealSkip(subId, dateStr, slot);
      setSubs(getMessSubscriptions());
      setWalletPaise(getWalletCreditsPaise());
      toast.info(
        result.creditDeltaPaise > 0
          ? `Meal skipped. ${formatRupees(result.creditDeltaPaise)} credited to wallet.`
          : "Meal restored.",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update meal.");
    }
  }

  function handleStatusChange(sub: MessSubscription, next: MessSubscription["status"]) {
    if (next === "CANCELLED") {
      const ok = window.confirm(
        "Cancel this subscription? Unused meal credits are refunded to your wallet per plan policy.",
      );
      if (!ok) return;
    }
    updateSubscriptionStatus(sub.id, next);
    setSubs(getMessSubscriptions());
    toast.info(`Subscription ${next.toLowerCase()}.`);
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link className="text-sm font-bold text-[#FF5200]" to="/messes">
            ← Back to Messes
          </Link>
          <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">My Subscriptions</h1>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-right">
          <p className="text-[11px] font-bold uppercase text-emerald-800">Skip Wallet Balance</p>
          <p className="text-lg font-black text-emerald-900">{formatRupees(walletPaise)}</p>
        </div>
      </div>

      {/* Plan Subscription Configurator */}
      {targetMess && (
        <Card>
          <h2 className="text-xl font-extrabold">Subscribe to {targetMess.name}</h2>
          <form className="mt-4 space-y-4" onSubmit={handleSubscribe}>
            <div className="grid gap-3 sm:grid-cols-3">
              {targetMess.plans.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlan(p)}
                  className={`rounded-xl border p-3 text-left ${
                    selectedPlan.id === p.id
                      ? "border-[#FF5200] bg-orange-50"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <p className="text-xs font-extrabold uppercase text-[#FF5200]">{p.type}</p>
                  <p className="mt-1 font-bold">{p.title}</p>
                  <p className="mt-1 text-lg font-black">{formatRupees(p.pricePaise)}</p>
                </button>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <p className="text-xs font-bold">Meal Slots</p>
                <div className="mt-1 flex flex-wrap gap-2">
                  {(["BREAKFAST", "LUNCH", "DINNER"] as MealSlot[]).map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => toggleSlot(slot)}
                      className={`min-h-10 rounded-full border px-3 text-xs font-bold ${
                        slots.includes(slot)
                          ? "border-ink bg-ink text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {SLOT_INFO[slot].label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="text-xs font-bold">
                Start Date
                <input
                  className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
                  min={getTodayIstDate()}
                  onChange={(e) => setStartDate(e.target.value)}
                  type="date"
                  value={startDate}
                />
              </label>
              <label className="text-xs font-bold">
                Diet Preference
                <select
                  className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  onChange={(e) => setDiet(e.target.value as "VEG" | "NON_VEG")}
                  value={diet}
                >
                  <option value="VEG">Vegetarian</option>
                  <option value="NON_VEG">Non-Vegetarian</option>
                </select>
              </label>
            </div>

            <div className="rounded-xl bg-slate-50 p-4 text-sm">
              <p className="font-bold">Plan Summary</p>
              <p className="mt-1 text-slate-600">
                Total: <strong>{formatRupees(selectedPlan.pricePaise)}</strong> (
                {formatRupees(Math.round(selectedPlan.pricePaise / selectedPlan.mealsIncluded))}
                /meal) · Delivering to{" "}
                <strong>{hostel?.hostelName ?? "Select hostel"}</strong>
              </p>
              <p className="mt-1 text-xs text-slate-500">{selectedPlan.skipPolicy}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit">Pay {formatRupees(selectedPlan.pricePaise)} &amp; Activate</Button>
              <Button
                className="bg-slate-100 text-ink hover:bg-slate-200"
                onClick={() => setPromptOpen(true)}
                type="button"
              >
                Change Hostel
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Active / Past Subscriptions & Skip Calendar */}
      {subs.length === 0 ? (
        <EmptyState
          title="No meal subscriptions yet"
          description="Choose a Weekly or Monthly plan from any Mess profile to start."
        />
      ) : (
        subs.map((sub) => {
          const dayKeys = Object.keys(sub.dayStatuses).sort().slice(0, 14);
          return (
            <Card key={sub.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold text-emerald-800">
                    {sub.status}
                  </span>
                  <h2 className="mt-1 text-xl font-extrabold">
                    {sub.messName} — {sub.plan.title}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {sub.mealsRemaining}/{sub.totalMeals} meals remaining · Renewal: {sub.renewalDate} ·{" "}
                    {sub.address.hostelName}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {sub.status === "ACTIVE" && (
                    <Button
                      className="min-h-10 bg-amber-600 px-3 py-1 text-xs hover:bg-amber-700"
                      onClick={() => handleStatusChange(sub, "PAUSED")}
                    >
                      Pause
                    </Button>
                  )}
                  {sub.status === "PAUSED" && (
                    <Button
                      className="min-h-10 bg-emerald-700 px-3 py-1 text-xs hover:bg-emerald-800"
                      onClick={() => handleStatusChange(sub, "ACTIVE")}
                    >
                      Resume
                    </Button>
                  )}
                  {sub.status !== "CANCELLED" && (
                    <Button
                      className="min-h-10 bg-red-100 px-3 py-1 text-xs text-red-800 hover:bg-red-200"
                      onClick={() => handleStatusChange(sub, "CANCELLED")}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </div>

              {/* Skip Calendar */}
              <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="text-xs font-bold uppercase text-slate-500">
                  Skip Calendar (tap a meal before cutoff to skip / restore)
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {dayKeys.map((key) => {
                    const [dateStr, slotStr] = key.split("|") as [string, MealSlot];
                    const status = sub.dayStatuses[key];
                    const canSkip =
                      sub.status === "ACTIVE" && isBeforeSlotCutoff(dateStr, slotStr);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleToggleSkip(sub.id, dateStr, slotStr)}
                        className={`flex min-h-11 items-center justify-between rounded-xl border px-3 py-2 text-left text-xs ${
                          status === "SKIPPED"
                            ? "border-amber-300 bg-amber-50 text-amber-900"
                            : "border-slate-200 bg-white"
                        } ${!canSkip ? "opacity-60" : "hover:border-brand"}`}
                      >
                        <span>
                          <strong>{dateStr}</strong> · {SLOT_INFO[slotStr].label}
                        </span>
                        <span className="font-extrabold">
                          {status === "SKIPPED" ? "SKIPPED (Tap restore)" : canSkip ? "SCHEDULED" : "LOCKED"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </Card>
          );
        })
      )}

      <HostelPromptModal
        onClose={() => setPromptOpen(false)}
        onSelect={(loc) => setHostel(loc)}
        open={promptOpen}
      />
    </main>
  );
}
