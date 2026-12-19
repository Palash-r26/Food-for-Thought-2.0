import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  FiHeart,
  FiShare2,
  FiShield,
  FiStar,
  FiUsers,
  FiX,
} from "react-icons/fi";
import { toast } from "react-toastify";
import { apiClient } from "../api/client";
import type { RootState } from "../app/store";
import { Button, Card, EmptyState, Shimmer } from "../components/ui";
import {
  getNextAvailableSlot,
  isBeforeSlotCutoff,
  SLOT_INFO,
  type MealSlot,
} from "../lib/istCutoff";
import { formatRupees } from "../lib/money";
import {
  fetchMessProfile,
  getFavouriteMessIds,
  getMessCart,
  getTodayIstDate,
  saveMessCart,
  toggleFavouriteMessId,
  type MessCart,
  type MessListItem,
  type MessMenuItem,
} from "../services/messService";

type Tab = "TODAY" | "WEEKLY" | "PLANS" | "REVIEWS" | "ABOUT";

const CUSTOMIZATIONS = [
  { label: "Extra Roti", pricePaise: 1500 },
  { label: "Extra Rice", pricePaise: 2000 },
  { label: "Less Spicy", pricePaise: 0 },
];

export function MessProfilePage() {
  const { messId } = useParams();
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.auth.user);
  const [mess, setMess] = useState<MessListItem | null>(null);
  const [menu, setMenu] = useState<MessMenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("TODAY");
  const [photoIdx, setPhotoIdx] = useState(0);
  const [verifiedOpen, setVerifiedOpen] = useState(false);
  const [favs, setFavs] = useState<string[]>(() => getFavouriteMessIds());
  const [cart, setCart] = useState<MessCart | null>(() => getMessCart());

  // Customization modal state
  const [customItem, setCustomItem] = useState<MessMenuItem | null>(null);
  const [orderDate, setOrderDate] = useState(() => getTodayIstDate());
  const [orderSlot, setOrderSlot] = useState<MealSlot>(() => getNextAvailableSlot().slot);
  const [qty, setQty] = useState(1);
  const [selectedCustoms, setSelectedCustoms] = useState<string[]>([]);
  const [notes, setNotes] = useState("");

  // Reviews filter/sort
  const [minRating, setMinRating] = useState(0);
  const [reviewSort, setReviewSort] = useState<"NEWEST" | "HIGHEST">("NEWEST");

  useEffect(() => {
    if (!messId) return;
    let active = true;
    setLoading(true);
    fetchMessProfile(messId)
      .then((res) => {
        if (!active) return;
        setMess(res.mess);
        setMenu(res.menu);
      })
      .catch(() => {
        if (active) toast.error("Could not load mess profile.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [messId]);

  const isFav = Boolean(mess && favs.includes(mess.id));
  const nextSlot = getNextAvailableSlot();
  const canOrderSelectedSlot = isBeforeSlotCutoff(orderDate, orderSlot);

  const filteredReviews = useMemo(() => {
    if (!mess) return [];
    const list = mess.reviews.filter((r) => r.rating >= minRating);
    return [...list].sort((a, b) =>
      reviewSort === "HIGHEST"
        ? b.rating - a.rating
        : b.createdAt.localeCompare(a.createdAt),
    );
  }, [mess, minRating, reviewSort]);

  const ratingBreakdown = useMemo(() => {
    if (!mess || mess.reviews.length === 0) {
      return { food: 4.6, quantity: 4.5, hygiene: 4.7, delivery: 4.4 };
    }
    const n = mess.reviews.length;
    return {
      food: mess.reviews.reduce((s, r) => s + r.food, 0) / n,
      quantity: mess.reviews.reduce((s, r) => s + r.quantity, 0) / n,
      hygiene: mess.reviews.reduce((s, r) => s + r.hygiene, 0) / n,
      delivery: mess.reviews.reduce((s, r) => s + r.delivery, 0) / n,
    };
  }, [mess]);

  async function shareMess() {
    if (!mess) return;
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Mess link copied!");
    } catch {
      toast.info(url);
    }
  }

  async function startRoommateGroupOrder() {
    if (!mess) return;
    if (!user) {
      navigate("/login");
      return;
    }
    try {
      const created = await apiClient<{ id: string; code: string }>("/group-carts", {
        method: "POST",
        body: JSON.stringify({ vendorId: mess.id, name: `${mess.name} Hostel Group` }),
      });
      toast.success(`Roommate group started! Code: ${created.code}`);
      navigate(`/group-carts/${created.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not start roommate order.");
    }
  }

  function openAddModal(item: MessMenuItem) {
    if (mess?.isPausedForHoliday) {
      toast.warn(mess.holidayNotice ?? "This mess is paused for a holiday.");
      return;
    }
    const next = getNextAvailableSlot();
    setOrderDate(next.dateStr);
    setOrderSlot(item.slot ?? next.slot);
    setQty(1);
    setSelectedCustoms([]);
    setNotes("");
    setCustomItem(item);
  }

  function confirmAddToMessCart() {
    if (!mess || !customItem) return;
    if (!isBeforeSlotCutoff(orderDate, orderSlot)) {
      toast.error(`Cutoff for ${SLOT_INFO[orderSlot].label} has passed. Pick ${SLOT_INFO[nextSlot.slot].label}.`);
      return;
    }

    const existing = getMessCart();
    if (existing && existing.messId !== mess.id && existing.items.length > 0) {
      const ok = window.confirm(
        `Your mess cart has items from ${existing.messName}. Clear it and switch to ${mess.name}?`,
      );
      if (!ok) return;
    }

    const extraPaise = selectedCustoms.reduce((sum, label) => {
      const found = CUSTOMIZATIONS.find((c) => c.label === label);
      return sum + (found?.pricePaise ?? 0);
    }, 0);

    const newItem = {
      menuItemId: customItem.id,
      name: customItem.name,
      pricePaise: customItem.pricePaise + extraPaise,
      veg: customItem.veg,
      qty,
      customizations: selectedCustoms,
      notes: notes.trim(),
    };

    const nextCart: MessCart =
      existing && existing.messId === mess.id && existing.slot === orderSlot && existing.dateStr === orderDate
        ? { ...existing, items: [...existing.items, newItem] }
        : {
            messId: mess.id,
            messName: mess.name,
            dateStr: orderDate,
            slot: orderSlot,
            items: [newItem],
          };

    saveMessCart(nextCart);
    setCart(nextCart);
    setCustomItem(null);
    toast.success(`${customItem.name} added to mess order.`);
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-8">
        <Shimmer className="h-56 rounded-2xl" />
        <Shimmer className="h-36 rounded-2xl" />
      </div>
    );
  }
  if (!mess) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <EmptyState title="Mess not found" description="Try picking another mess from discovery." />
      </div>
    );
  }

  const cartCount = cart?.messId === mess.id ? cart.items.reduce((s, i) => s + i.qty, 0) : 0;

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 pb-28 pt-6">
      <Link className="text-sm font-bold text-[#FF5200]" to="/messes">
        ← All Messes &amp; Tiffins
      </Link>

      {/* Header & Photo Carousel */}
      <Card>
        <div className="relative h-52 overflow-hidden rounded-2xl bg-slate-100 sm:h-64">
          <img
            alt={mess.name}
            className="h-full w-full object-cover"
            src={mess.photos[photoIdx % mess.photos.length]}
          />
          {mess.photos.length > 1 && (
            <div className="absolute bottom-3 right-3 flex gap-1.5">
              {mess.photos.map((_, idx) => (
                <button
                  key={idx}
                  aria-label={`Photo ${idx + 1}`}
                  className={`h-2.5 w-2.5 rounded-full ${
                    idx === photoIdx ? "bg-white" : "bg-white/50"
                  }`}
                  onClick={() => setPhotoIdx(idx)}
                  type="button"
                />
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold sm:text-3xl">{mess.name}</h1>
              {mess.verified && (
                <button
                  type="button"
                  onClick={() => setVerifiedOpen(true)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-200"
                >
                  <FiShield aria-hidden="true" /> Verified (tap details)
                </button>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {mess.area} · {mess.diet} · {mess.timings}
            </p>
            <p className="mt-1 inline-flex items-center gap-1 text-sm font-bold text-ink">
              <FiStar className="fill-current text-emerald-700" aria-hidden="true" />
              {mess.rating.toFixed(1)} ({mess.reviewCount} reviews) · {mess.etaMinutes} mins ETA
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              aria-label={isFav ? "Remove from favourites" : "Save to favourites"}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold ${
                isFav
                  ? "border-red-300 bg-red-50 text-red-700"
                  : "border-slate-300 bg-white text-ink"
              }`}
              onClick={() => setFavs(toggleFavouriteMessId(mess.id))}
              type="button"
            >
              <FiHeart className={isFav ? "fill-current" : ""} aria-hidden="true" />
              {isFav ? "Saved" : "Save"}
            </button>
            <button
              aria-label="Share mess"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold"
              onClick={() => void shareMess()}
              type="button"
            >
              <FiShare2 aria-hidden="true" /> Share
            </button>
            <button
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold"
              onClick={() => void startRoommateGroupOrder()}
              type="button"
            >
              <FiUsers aria-hidden="true" /> Add friends
            </button>
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(
          [
            ["TODAY", "Today's Menu"],
            ["WEEKLY", "Weekly Menu"],
            ["PLANS", "Plans"],
            ["REVIEWS", `Reviews (${mess.reviews.length})`],
            ["ABOUT", "About"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-bold ${
              tab === key
                ? "bg-ink text-white"
                : "border border-slate-300 bg-white text-slate-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab 1: Today's Menu */}
      {tab === "TODAY" && (
        <div className="space-y-4">
          {(["BREAKFAST", "LUNCH", "SNACKS", "DINNER"] as MealSlot[]).map((slot) => {
            const slotItems = menu.filter((m) => (m.slot ?? "LUNCH") === slot);
            if (slotItems.length === 0) return null;
            const openForToday = isBeforeSlotCutoff(getTodayIstDate(), slot);

            return (
              <Card key={slot}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-lg font-extrabold">{SLOT_INFO[slot].label}</h2>
                    <p className="text-xs text-slate-500">
                      Serving {SLOT_INFO[slot].servingWindow} · Order before{" "}
                      <strong>{SLOT_INFO[slot].cutoffLabel}</strong>
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      openForToday
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {openForToday
                      ? "Open for today"
                      : `Closed today · Next: ${SLOT_INFO[nextSlot.slot].label}`}
                  </span>
                </div>

                <div className="mt-3 space-y-3">
                  {slotItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3"
                    >
                      {item.imageUrl && (
                        <img
                          alt={item.name}
                          className="h-16 w-16 shrink-0 rounded-lg object-cover"
                          loading="lazy"
                          src={item.imageUrl}
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-[11px] font-bold ${
                            item.veg ? "text-emerald-700" : "text-red-700"
                          }`}
                        >
                          {item.veg ? "VEG" : "NON-VEG"}
                        </p>
                        <h3 className="font-bold">{item.name}</h3>
                        {item.description && (
                          <p className="text-xs text-slate-500">{item.description}</p>
                        )}
                        <p className="mt-1 text-sm font-extrabold">
                          {formatRupees(item.pricePaise)}
                        </p>
                      </div>
                      <Button
                        className="min-h-11 shrink-0"
                        disabled={item.soldOut || mess.isPausedForHoliday}
                        onClick={() => openAddModal(item)}
                      >
                        {item.soldOut ? "Sold out" : "Order"}
                      </Button>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Tab 2: Weekly Menu */}
      {tab === "WEEKLY" && (
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(mess.weeklyMenu).map(([day, rows]) => (
            <Card key={day}>
              <h2 className="font-extrabold text-[#FF5200]">{day}</h2>
              <ul className="mt-2 space-y-2 text-sm">
                {rows.map((row) => (
                  <li key={row.slot}>
                    <span className="font-bold">{SLOT_INFO[row.slot].label}:</span>{" "}
                    <span className="text-slate-600">{row.summary}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}

      {/* Tab 3: Plans */}
      {tab === "PLANS" && (
        <div className="grid gap-4 sm:grid-cols-3">
          {mess.plans.map((plan) => (
            <Card key={plan.id}>
              <p className="text-xs font-extrabold uppercase text-[#FF5200]">{plan.type}</p>
              <h2 className="mt-1 text-lg font-extrabold">{plan.title}</h2>
              <p className="mt-2 text-2xl font-black">{formatRupees(plan.pricePaise)}</p>
              <p className="text-xs text-slate-500">
                {plan.mealsIncluded} meals ·{" "}
                {formatRupees(Math.round(plan.pricePaise / plan.mealsIncluded))}/meal
              </p>
              {plan.savingsPaise > 0 && (
                <span className="mt-2 inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                  Save {formatRupees(plan.savingsPaise)}
                </span>
              )}
              <p className="mt-3 text-xs text-slate-600">{plan.skipPolicy}</p>
              <Button
                className="mt-4 w-full"
                onClick={() =>
                  navigate(`/messes/subscriptions?messId=${encodeURIComponent(mess.id)}&planId=${plan.id}`)
                }
              >
                Subscribe
              </Button>
            </Card>
          ))}
        </div>
      )}

      {/* Tab 4: Reviews */}
      {tab === "REVIEWS" && (
        <div className="space-y-4">
          <Card>
            <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
              {(
                [
                  ["Food", ratingBreakdown.food],
                  ["Quantity", ratingBreakdown.quantity],
                  ["Hygiene", ratingBreakdown.hygiene],
                  ["Delivery", ratingBreakdown.delivery],
                ] as const
              ).map(([label, score]) => (
                <div key={label} className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-slate-500">{label}</p>
                  <p className="mt-1 text-lg font-extrabold text-emerald-700">
                    {score.toFixed(1)} ★
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <select
                aria-label="Filter reviews by rating"
                className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold"
                onChange={(e) => setMinRating(Number(e.target.value))}
                value={minRating}
              >
                <option value={0}>All ratings</option>
                <option value={4}>4★ &amp; above</option>
                <option value={5}>5★ only</option>
              </select>
              <select
                aria-label="Sort reviews"
                className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold"
                onChange={(e) => setReviewSort(e.target.value as "NEWEST" | "HIGHEST")}
                value={reviewSort}
              >
                <option value="NEWEST">Newest first</option>
                <option value="HIGHEST">Highest rated</option>
              </select>
            </div>
          </Card>

          {filteredReviews.map((rev) => (
            <Card key={rev.id}>
              <div className="flex items-center justify-between">
                <p className="font-bold">{rev.author}</p>
                <span className="rounded-lg bg-emerald-700 px-2 py-0.5 text-xs font-bold text-white">
                  {rev.rating} ★
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-700">{rev.comment}</p>
              {rev.messReply && (
                <div className="mt-3 rounded-xl bg-orange-50 p-3 text-xs text-slate-700">
                  <strong className="text-[#FF5200]">Mess reply:</strong> {rev.messReply}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Tab 5: About */}
      {tab === "ABOUT" && (
        <Card>
          <h2 className="font-extrabold">Kitchen Story</h2>
          <p className="mt-2 text-sm text-slate-700">{mess.story}</p>
          <dl className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
            <div>
              <dt className="font-bold">Hostels served:</dt>
              <dd className="text-slate-600">{mess.hostelsServed.join(", ")}</dd>
            </div>
            <div>
              <dt className="font-bold">Timings:</dt>
              <dd className="text-slate-600">{mess.timings}</dd>
            </div>
            <div>
              <dt className="font-bold">Holidays:</dt>
              <dd className="text-slate-600">{mess.holidays}</dd>
            </div>
          </dl>
        </Card>
      )}

      {/* Sticky Bottom Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center gap-3">
          {cartCount > 0 ? (
            <Button className="flex-1" onClick={() => navigate("/messes/checkout")}>
              Checkout ({cartCount} items)
            </Button>
          ) : (
            <Button
              className="flex-1"
              onClick={() => {
                setTab("TODAY");
                if (menu[0]) openAddModal(menu[0]);
              }}
            >
              Order a meal
            </Button>
          )}
          <Button
            className="flex-1 bg-ink hover:bg-slate-800"
            onClick={() =>
              navigate(`/messes/subscriptions?messId=${encodeURIComponent(mess.id)}`)
            }
          >
            Subscribe
          </Button>
        </div>
      </div>

      {/* Verified Inspection Sheet Modal */}
      {verifiedOpen && (
        <div
          aria-label="Verified kitchen details"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          role="dialog"
        >
          <div className="w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-emerald-800">
                ✓ Verified Mess &amp; Tiffin
              </h2>
              <button
                aria-label="Close verification sheet"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100"
                onClick={() => setVerifiedOpen(false)}
                type="button"
              >
                <FiX aria-hidden="true" />
              </button>
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">FSSAI Number</dt>
                <dd className="font-mono font-bold">{mess.fssaiNumber}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Valid Until</dt>
                <dd className="font-semibold">{mess.fssaiValidUntil}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Kitchen Inspected</dt>
                <dd className="font-semibold">{mess.kitchenInspected ? "Yes" : "Pending"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Last Verified</dt>
                <dd className="font-semibold">{mess.lastVerifiedDate}</dd>
              </div>
            </dl>
            <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs font-semibold text-emerald-800">
              {mess.verifiedChecks.map((check) => (
                <li key={check}>✓ {check}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* One-Time Meal Customization Modal */}
      {customItem && (
        <div
          aria-label="Customize meal"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          role="dialog"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">{customItem.name}</h2>
              <button
                aria-label="Close meal modal"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100"
                onClick={() => setCustomItem(null)}
                type="button"
              >
                <FiX aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="text-xs font-bold">
                Date
                <input
                  className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
                  min={getTodayIstDate()}
                  onChange={(e) => setOrderDate(e.target.value)}
                  type="date"
                  value={orderDate}
                />
              </label>
              <label className="text-xs font-bold">
                Meal Slot
                <select
                  className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  onChange={(e) => setOrderSlot(e.target.value as MealSlot)}
                  value={orderSlot}
                >
                  {(["BREAKFAST", "LUNCH", "SNACKS", "DINNER"] as MealSlot[]).map((s) => (
                    <option key={s} value={s}>
                      {SLOT_INFO[s].label} (before {SLOT_INFO[s].cutoffLabel})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {!canOrderSelectedSlot && (
              <p className="mt-2 rounded-xl bg-amber-50 p-2.5 text-xs font-semibold text-amber-800">
                Cutoff passed for {SLOT_INFO[orderSlot].label}. Next available:{" "}
                {SLOT_INFO[nextSlot.slot].label} ({nextSlot.dateStr}).
              </p>
            )}

            <div className="mt-4">
              <p className="text-xs font-bold uppercase text-slate-500">Customizations</p>
              <div className="mt-2 space-y-2">
                {CUSTOMIZATIONS.map((c) => {
                  const checked = selectedCustoms.includes(c.label);
                  return (
                    <label
                      key={c.label}
                      className="flex min-h-11 cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 text-sm"
                    >
                      <span>
                        <input
                          checked={checked}
                          className="mr-2"
                          onChange={() =>
                            setSelectedCustoms((prev) =>
                              checked ? prev.filter((x) => x !== c.label) : [...prev, c.label],
                            )
                          }
                          type="checkbox"
                        />
                        {c.label}
                      </span>
                      <span className="font-semibold">
                        {c.pricePaise > 0 ? `+${formatRupees(c.pricePaise)}` : "Free"}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <label className="mt-4 block text-xs font-bold">
              Special instructions
              <input
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Call at hostel gate, less oil"
                value={notes}
              />
            </label>

            <div className="mt-4 flex items-center justify-between">
              <div className="inline-flex items-center rounded-xl border border-slate-300">
                <button
                  className="h-11 w-10 font-bold"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  type="button"
                >
                  -
                </button>
                <span className="w-8 text-center font-bold">{qty}</span>
                <button
                  className="h-11 w-10 font-bold"
                  onClick={() => setQty((q) => q + 1)}
                  type="button"
                >
                  +
                </button>
              </div>
              <Button disabled={!canOrderSelectedSlot} onClick={confirmAddToMessCart}>
                Add to Order
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
