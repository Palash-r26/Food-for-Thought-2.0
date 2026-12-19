import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { FiList, FiMap, FiMapPin, FiSearch, FiStar } from "react-icons/fi";
import { toast } from "react-toastify";
import { HostelPromptModal } from "../components/HostelPromptModal";
import { Button, Card, EmptyState, Shimmer, TrustBadge } from "../components/ui";
import type { MealSlot } from "../lib/istCutoff";
import { formatRupees } from "../lib/money";
import {
  fetchMessesForHostel,
  getActiveHostel,
  submitHostelMessRequest,
  type CuisineDiet,
  type HostelLocation,
  type MessListItem,
} from "../services/messService";

type SortMode = "RECOMMENDED" | "RATING" | "PRICE_ASC" | "NEAREST";

export function MessDiscoveryPage() {
  const [hostel, setHostel] = useState<HostelLocation | null>(() => getActiveHostel());
  const [promptOpen, setPromptOpen] = useState(() => !getActiveHostel());
  const [messes, setMesses] = useState<MessListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"LIST" | "MAP">("LIST");

  // Filters
  const [query, setQuery] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(true);
  const [diet, setDiet] = useState<"" | CuisineDiet>("");
  const [maxMealRupees, setMaxMealRupees] = useState<number>(200);
  const [rating4Plus, setRating4Plus] = useState(false);
  const [openNowOnly, setOpenNowOnly] = useState(false);
  const [freeDeliveryOnly, setFreeDeliveryOnly] = useState(false);
  const [slotFilter, setSlotFilter] = useState<"" | MealSlot>("");
  const [planFilter, setPlanFilter] = useState<"" | "SINGLE" | "WEEKLY" | "MONTHLY">("");
  const [sortBy, setSortBy] = useState<SortMode>("RECOMMENDED");

  // Request mess form
  const [reqMessName, setReqMessName] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await fetchMessesForHostel(hostel?.hostelName);
      setMesses(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load messes.");
    } finally {
      setLoading(false);
    }
  }, [hostel?.hostelName]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = messes.filter((m) => {
      if (verifiedOnly && !m.verified) return false;
      if (diet && m.diet !== diet && m.diet !== "BOTH") return false;
      if (m.startingMealPaise > maxMealRupees * 100) return false;
      if (rating4Plus && m.rating < 4) return false;
      if (openNowOnly && !m.openNow) return false;
      if (freeDeliveryOnly && m.deliveryFeePaise > 0) return false;
      if (slotFilter && !m.slotsOffered.includes(slotFilter)) return false;
      if (planFilter && !m.plans.some((p) => p.type === planFilter)) return false;
      if (q) {
        const hay = `${m.name} ${m.area} ${m.story} ${Object.values(m.weeklyMenu)
          .flat()
          .map((x) => x.summary)
          .join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "RATING") return b.rating - a.rating;
      if (sortBy === "PRICE_ASC") return a.startingMealPaise - b.startingMealPaise;
      if (sortBy === "NEAREST") return a.distanceKm - b.distanceKm;
      return Number(b.verified) - Number(a.verified) || b.rating - a.rating;
    });
  }, [
    diet,
    freeDeliveryOnly,
    maxMealRupees,
    messes,
    openNowOnly,
    planFilter,
    query,
    rating4Plus,
    slotFilter,
    sortBy,
    verifiedOnly,
  ]);

  function handleRequestSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!reqMessName.trim()) return;
    submitHostelMessRequest(hostel?.hostelName ?? "My Hostel", reqMessName.trim());
    setReqMessName("");
    toast.success("Request submitted! We'll onboard kitchens near your hostel.");
  }

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:py-8">
      {/* Top Hostel Bar & Quick Links */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <button
          className="flex min-h-11 items-center gap-2.5 text-left"
          onClick={() => setPromptOpen(true)}
          type="button"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#FF5200]">
            <FiMapPin aria-hidden="true" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Delivering to hostel / PG
            </p>
            <p className="text-sm font-extrabold text-ink">
              {hostel
                ? `${hostel.hostelName} (${hostel.block}, Rm ${hostel.room})`
                : "Select your hostel or PG"}
            </p>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 px-3 text-xs font-bold hover:bg-slate-50"
            to="/messes/subscriptions"
          >
            My Subscriptions
          </Link>
          <Link
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 px-3 text-xs font-bold hover:bg-slate-50"
            to="/messes/orders"
          >
            Orders &amp; Tracking
          </Link>
          <div className="inline-flex rounded-xl border border-slate-200 p-1">
            <button
              aria-label="List view"
              className={`inline-flex min-h-9 items-center gap-1 rounded-lg px-3 text-xs font-bold ${
                viewMode === "LIST" ? "bg-ink text-white" : "text-slate-600"
              }`}
              onClick={() => setViewMode("LIST")}
              type="button"
            >
              <FiList aria-hidden="true" /> List
            </button>
            <button
              aria-label="Map view"
              className={`inline-flex min-h-9 items-center gap-1 rounded-lg px-3 text-xs font-bold ${
                viewMode === "MAP" ? "bg-ink text-white" : "text-slate-600"
              }`}
              onClick={() => setViewMode("MAP")}
              type="button"
            >
              <FiMap aria-hidden="true" /> Map
            </button>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <Card>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-slate-300 px-3">
            <FiSearch className="text-slate-400" aria-hidden="true" />
            <input
              aria-label="Search by mess name or dish"
              className="w-full bg-transparent text-sm outline-none"
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search mess name or dish (e.g. Dal, Thali, Jain)..."
              value={query}
            />
          </div>
          <select
            aria-label="Sort messes"
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
            onChange={(e) => setSortBy(e.target.value as SortMode)}
            value={sortBy}
          >
            <option value="RECOMMENDED">Sort: Recommended</option>
            <option value="RATING">Sort: Highest Rating</option>
            <option value="PRICE_ASC">Sort: Price Low to High</option>
            <option value="NEAREST">Sort: Nearest</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setVerifiedOnly((v) => !v)}
            className={`min-h-10 rounded-full border px-3.5 text-xs font-bold ${
              verifiedOnly
                ? "border-emerald-700 bg-emerald-700 text-white"
                : "border-slate-300 bg-white text-slate-700"
            }`}
          >
            ✓ Verified only
          </button>

          {(["", "VEG", "NON_VEG", "JAIN"] as const).map((d) => (
            <button
              key={d || "ALL_DIET"}
              type="button"
              onClick={() => setDiet(d)}
              className={`min-h-10 rounded-full border px-3 text-xs font-semibold ${
                diet === d
                  ? "border-ink bg-ink text-white"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              {d === "" ? "All diets" : d === "NON_VEG" ? "Non-veg" : d}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setRating4Plus((v) => !v)}
            className={`min-h-10 rounded-full border px-3 text-xs font-semibold ${
              rating4Plus ? "border-ink bg-ink text-white" : "border-slate-300 bg-white"
            }`}
          >
            4.0+ ★
          </button>
          <button
            type="button"
            onClick={() => setOpenNowOnly((v) => !v)}
            className={`min-h-10 rounded-full border px-3 text-xs font-semibold ${
              openNowOnly ? "border-ink bg-ink text-white" : "border-slate-300 bg-white"
            }`}
          >
            Open now
          </button>
          <button
            type="button"
            onClick={() => setFreeDeliveryOnly((v) => !v)}
            className={`min-h-10 rounded-full border px-3 text-xs font-semibold ${
              freeDeliveryOnly ? "border-ink bg-ink text-white" : "border-slate-300 bg-white"
            }`}
          >
            Free delivery
          </button>

          <select
            aria-label="Filter by meal slot"
            className="min-h-10 rounded-full border border-slate-300 bg-white px-3 text-xs font-semibold"
            onChange={(e) => setSlotFilter(e.target.value as "" | MealSlot)}
            value={slotFilter}
          >
            <option value="">All slots</option>
            <option value="BREAKFAST">Breakfast</option>
            <option value="LUNCH">Lunch</option>
            <option value="SNACKS">Snacks</option>
            <option value="DINNER">Dinner</option>
          </select>

          <select
            aria-label="Filter by plan type"
            className="min-h-10 rounded-full border border-slate-300 bg-white px-3 text-xs font-semibold"
            onChange={(e) => setPlanFilter(e.target.value as "" | "SINGLE" | "WEEKLY" | "MONTHLY")}
            value={planFilter}
          >
            <option value="">All plans</option>
            <option value="SINGLE">Single meal</option>
            <option value="WEEKLY">Weekly</option>
            <option value="MONTHLY">Monthly</option>
          </select>

          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            Max ₹{maxMealRupees}/meal
            <input
              max={250}
              min={60}
              onChange={(e) => setMaxMealRupees(Number(e.target.value))}
              step={10}
              type="range"
              value={maxMealRupees}
            />
          </label>
        </div>
      </Card>

      {/* Content */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Shimmer className="h-72 rounded-2xl" key={i} />
          ))}
        </div>
      ) : errorMsg ? (
        <Card>
          <EmptyState title="Could not load messes" description={errorMsg} />
          <div className="mt-4 text-center">
            <Button onClick={() => void load()}>Retry</Button>
          </div>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            title="No messes serve your hostel yet"
            description="Try toggling off 'Verified only' or request a local mess for your hostel below."
          />
          <form className="mx-auto mt-5 flex max-w-md flex-col gap-2 sm:flex-row" onSubmit={handleRequestSubmit}>
            <input
              className="min-h-11 flex-1 rounded-xl border border-slate-300 px-3 text-sm"
              onChange={(e) => setReqMessName(e.target.value)}
              placeholder="Suggest a mess or tiffin near your hostel"
              required
              value={reqMessName}
            />
            <Button type="submit">Request a mess</Button>
          </form>
        </Card>
      ) : viewMode === "MAP" ? (
        <Card>
          <div className="relative h-80 w-full overflow-hidden rounded-2xl bg-slate-100">
            <div className="absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:18px_18px]" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink px-3 py-1 text-xs font-bold text-white shadow">
              📍 {hostel?.hostelName ?? "Your Hostel"}
            </div>
            {filtered.map((mess) => (
              <Link
                key={mess.id}
                to={`/messes/${mess.id}`}
                style={{ left: `${mess.mapCoords.x}%`, top: `${mess.mapCoords.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold shadow-md hover:border-brand"
              >
                <span className="text-[#FF5200]">★ {mess.rating}</span> · {mess.name}
              </Link>
            ))}
          </div>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((mess) => (
            <Link
              key={mess.id}
              to={`/messes/${mess.id}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >
              <div className="relative h-44 bg-slate-100">
                <img
                  alt={mess.name}
                  className="h-full w-full object-cover"
                  loading="lazy"
                  src={mess.photos[0]}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                <div className="absolute left-3 top-3 flex gap-1.5">
                  <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-extrabold text-ink">
                    {mess.diet}
                  </span>
                  {mess.isPausedForHoliday && (
                    <span className="rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white">
                      Paused
                    </span>
                  )}
                </div>
                {mess.verified && (
                  <div className="absolute right-3 top-3">
                    <TrustBadge />
                  </div>
                )}
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs font-bold text-white">
                  <span>{mess.openNow ? `Open · ${mess.closesInText}` : "Closed now"}</span>
                  <span>
                    {mess.deliveryFeePaise === 0
                      ? "Free delivery"
                      : `${formatRupees(mess.deliveryFeePaise)} delivery`}
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="truncate text-lg font-extrabold text-ink group-hover:text-[#FF5200]">
                    {mess.name}
                  </h2>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-700 px-2 py-0.5 text-xs font-bold text-white">
                    <FiStar className="fill-current" aria-hidden="true" />
                    {mess.rating.toFixed(1)} ({mess.reviewCount})
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {mess.area} · {mess.distanceKm} km ({mess.etaMinutes} mins)
                </p>
                <p className="mt-2 text-xs font-semibold text-slate-600">
                  Slots: {mess.slotsOffered.join(" · ")}
                </p>
                <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                  <span className="font-extrabold text-ink">
                    {formatRupees(mess.startingMealPaise)}
                    <span className="text-xs font-normal text-slate-500">/meal</span>
                  </span>
                  <span className="text-xs font-bold text-emerald-800">
                    From {formatRupees(mess.startingMonthPaise)}/mo
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <HostelPromptModal
        onClose={() => setPromptOpen(false)}
        onSelect={(loc) => setHostel(loc)}
        open={promptOpen}
      />
    </main>
  );
}
