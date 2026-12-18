import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { apiClient } from "../api/client";
import { Button, Card, EmptyState, Shimmer } from "../components/ui";
import type { Address } from "../features/auth/authSlice";
import { formatRupees } from "../lib/money";
import type { Vendor } from "./HomePage";

type MenuItem = {
  id: string;
  name: string;
  pricePaise: number;
  veg: boolean;
  slot: string | null;
};

type Meal = {
  id: string;
  date: string;
  slot: "BREAKFAST" | "LUNCH" | "DINNER";
  menuItemIds: string[];
  amountPaise: number;
  prepStatus: "NOT_STARTED" | "STARTED" | "READY";
  status: string;
  editable: boolean;
  feePaise: number | null;
  refundPaise: number | null;
};

type ScheduleResponse = {
  schedule: { id: string; title: string; vendorId: string; addressId: string };
  meals: Meal[];
};

type Quote = {
  daysBefore: number;
  prepStatus: string;
  feePaise: number;
  refundPaise: number;
  policyRule: string;
};

type CurrentUserResponse = {
  user: { addresses: Address[] };
};

const slots = ["BREAKFAST", "LUNCH", "DINNER"] as const;

function defaultMealDate() {
  const date = new Date();
  date.setDate(date.getDate() + 11);
  return date.toISOString().slice(0, 10);
}

export function SchedulePage() {
  const { scheduleId } = useParams();
  const navigate = useNavigate();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [vendorId, setVendorId] = useState("");
  const [addressId, setAddressId] = useState("");
  const [title, setTitle] = useState("My meal plan");
  const [schedule, setSchedule] = useState<ScheduleResponse["schedule"] | null>(null);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [date, setDate] = useState(defaultMealDate);
  const [slot, setSlot] = useState<(typeof slots)[number]>("BREAKFAST");
  const [selectedMenuIds, setSelectedMenuIds] = useState<string[]>([]);
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [quoteMeal, setQuoteMeal] = useState<Meal | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadSchedule(id: string) {
    const result = await apiClient<ScheduleResponse>(`/schedules/${encodeURIComponent(id)}`);
    setSchedule(result.schedule);
    setVendorId(result.schedule.vendorId);
    setAddressId(result.schedule.addressId);
    setTitle(result.schedule.title);
    setMeals(result.meals);
  }

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      try {
        const [mess, tiffin, me] = await Promise.all([
          apiClient<{ vendors: Vendor[] }>("/vendors?type=MESS"),
          apiClient<{ vendors: Vendor[] }>("/vendors?type=TIFFIN"),
          apiClient<CurrentUserResponse>("/auth/me"),
        ]);
        if (!active) return;
        setVendors([...mess.vendors, ...tiffin.vendors]);
        setAddresses(me.user.addresses);
        if (scheduleId) await loadSchedule(scheduleId);
        else {
          setSchedule(null);
          setMeals([]);
          if (mess.vendors[0]) setVendorId(mess.vendors[0].id);
        }
      } catch (error) {
        if (active) toast.error(error instanceof Error ? error.message : "Could not load meal planner.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadInitial();
    return () => {
      active = false;
    };
  }, [scheduleId]);

  useEffect(() => {
    if (!vendorId) return;
    let active = true;
    apiClient<{ items: MenuItem[] }>(`/vendors/${encodeURIComponent(vendorId)}/menu`)
      .then((response) => {
        if (active) setMenu(response.items);
      })
      .catch((error: unknown) => {
        if (active) toast.error(error instanceof Error ? error.message : "Could not load vendor menu.");
      });
    return () => {
      active = false;
    };
  }, [vendorId]);

  const mealsByDate = useMemo(() => {
    const map = new Map<string, Partial<Record<(typeof slots)[number], Meal>>>();
    for (const meal of meals) {
      const key = meal.date.slice(0, 10);
      const row = map.get(key) ?? {};
      row[meal.slot] = meal;
      map.set(key, row);
    }
    return Array.from(map.entries()).sort(([left], [right]) => left.localeCompare(right));
  }, [meals]);

  async function refreshSchedule() {
    if (scheduleId) await loadSchedule(scheduleId);
  }

  async function createPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const result = await apiClient<{ id: string }>("/schedules", {
        method: "POST",
        body: JSON.stringify({ vendorId, addressId, title }),
      });
      toast.success("Meal plan created.");
      navigate(`/schedule/${result.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create meal plan.");
    }
  }

  function editMeal(meal: Meal) {
    setEditingMealId(meal.id);
    setDate(meal.date.slice(0, 10));
    setSlot(meal.slot);
    setSelectedMenuIds(meal.menuItemIds);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggleMenuItem(id: string) {
    setSelectedMenuIds((current) =>
      current.includes(id)
        ? current.filter((itemId) => itemId !== id)
        : [...current, id],
    );
  }

  async function saveMeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!scheduleId) return;
    try {
      if (editingMealId) {
        await apiClient(`/scheduled-meals/${editingMealId}`, {
          method: "PATCH",
          body: JSON.stringify({ menuItemIds: selectedMenuIds }),
        });
        toast.success("Meal menu updated.");
      } else {
        await apiClient(`/schedules/${scheduleId}/meals`, {
          method: "POST",
          body: JSON.stringify({ date, slot, menuItemIds: selectedMenuIds }),
        });
        toast.success("Meal added to your plan.");
      }
      setEditingMealId(null);
      setSelectedMenuIds([]);
      await refreshSchedule();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save meal.");
    }
  }

  async function openCancelQuote(meal: Meal) {
    try {
      const result = await apiClient<Quote>(`/scheduled-meals/${meal.id}/cancel-quote`);
      setQuoteMeal(meal);
      setQuote(result);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not calculate cancellation quote.");
    }
  }

  async function confirmCancel() {
    if (!quoteMeal) return;
    try {
      const result = await apiClient<{ alreadyCancelled: boolean }>(
        `/scheduled-meals/${quoteMeal.id}/cancel`,
        { method: "POST" },
      );
      toast.success(result.alreadyCancelled ? "Meal was already cancelled." : "Meal cancelled.");
      setQuoteMeal(null);
      setQuote(null);
      await refreshSchedule();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not cancel meal.");
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-5xl space-y-4 px-4 py-8"><Shimmer className="h-24" /><Shimmer className="h-56" /></div>;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Link className="text-sm font-semibold text-brand" to="/">← Home</Link>
      <h1 className="mt-3 text-3xl font-bold">Smart meal planner</h1>
      <p className="mt-2 text-slate-600">Choose meals for future dates. The server enforces the 10-day menu-change cutoff.</p>

      {!schedule ? (
        <Card>
          <h2 className="text-lg font-semibold">Create a meal plan</h2>
          <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={createPlan}>
            <label className="text-sm font-medium">
              Plan name
              <input className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3" onChange={(event) => setTitle(event.target.value)} required value={title} />
            </label>
            <label className="text-sm font-medium">
              Mess or tiffin vendor
              <select className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3" onChange={(event) => setVendorId(event.target.value)} required value={vendorId}>
                {vendors.map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name} · {vendor.type}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium sm:col-span-2">
              Delivery address
              <select className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3" onChange={(event) => setAddressId(event.target.value)} required value={addressId}>
                <option value="">Select an address</option>
                {addresses.map((address) => <option key={address.id} value={address.id}>{address.label}: {address.line1}, {address.city}</option>)}
              </select>
            </label>
            <Button className="sm:col-span-2" disabled={!vendors.length || !addresses.length} type="submit">Create plan</Button>
          </form>
          {!addresses.length && <p className="mt-3 text-sm text-amber-800">Add an address to your account before creating a meal plan.</p>}
        </Card>
      ) : (
        <>
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold uppercase text-slate-500">Meal plan</p>
                <h2 className="text-xl font-bold">{schedule.title}</h2>
                <p className="mt-1 text-sm text-slate-600">{vendors.find((vendor) => vendor.id === schedule.vendorId)?.name}</p>
              </div>
              <Button className="bg-white text-ink ring-1 ring-slate-300 hover:bg-slate-50" onClick={() => navigate("/schedule")}>New plan</Button>
            </div>
          </Card>

          <Card>
            <h2 className="text-lg font-semibold">{editingMealId ? "Change meal menu" : "Add a meal"}</h2>
            <form className="mt-4 space-y-4" onSubmit={saveMeal}>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium">
                  Meal date
                  <input className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3" min={new Date().toISOString().slice(0, 10)} onChange={(event) => setDate(event.target.value)} required type="date" value={date} />
                </label>
                <label className="text-sm font-medium">
                  Meal slot
                  <select className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3" disabled={Boolean(editingMealId)} onChange={(event) => setSlot(event.target.value as (typeof slots)[number])} value={slot}>
                    {slots.map((mealSlot) => <option key={mealSlot} value={mealSlot}>{mealSlot}</option>)}
                  </select>
                </label>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {menu.filter((item) => item.slot === null || item.slot === slot).map((item) => (
                  <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 p-3" key={item.id}>
                    <span><input checked={selectedMenuIds.includes(item.id)} className="mr-2 accent-orange-600" onChange={() => toggleMenuItem(item.id)} type="checkbox" />{item.name}</span>
                    <span className="whitespace-nowrap text-sm">{formatRupees(item.pricePaise)}</span>
                  </label>
                ))}
              </div>
              {menu.length === 0 && <p className="text-sm text-slate-600">No menu items are available for this vendor.</p>}
              <div className="flex flex-wrap gap-3">
                <Button disabled={!selectedMenuIds.length}>{editingMealId ? "Save menu change" : "Add meal"}</Button>
                {editingMealId && <button className="min-h-11 px-4 font-semibold text-slate-600" onClick={() => { setEditingMealId(null); setSelectedMenuIds([]); }} type="button">Stop editing</button>}
              </div>
            </form>
          </Card>

          <section aria-label="Meal schedule" className="mt-5 overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead className="bg-slate-50">
                <tr><th className="p-3 text-sm">Date</th>{slots.map((mealSlot) => <th className="p-3 text-sm" key={mealSlot}>{mealSlot}</th>)}</tr>
              </thead>
              <tbody>
                {mealsByDate.length === 0 ? (
                  <tr><td className="p-5 text-sm text-slate-600" colSpan={4}>No meals scheduled yet.</td></tr>
                ) : mealsByDate.map(([mealDate, dayMeals]) => (
                  <tr className="border-t border-slate-200 align-top" key={mealDate}>
                    <th className="whitespace-nowrap p-3 text-sm font-semibold">{new Date(`${mealDate}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</th>
                    {slots.map((mealSlot) => {
                      const meal = dayMeals[mealSlot];
                      return (
                        <td className="min-w-48 p-3" key={mealSlot}>
                          {meal ? (
                            <div className="space-y-2">
                              <p className="text-sm font-medium">{meal.menuItemIds.map((id) => menu.find((item) => item.id === id)?.name ?? "Meal item").join(", ")}</p>
                              <p className="text-sm">{formatRupees(meal.amountPaise)}</p>
                              {meal.editable ? (
                                <button className="block min-h-11 text-sm font-semibold text-brand" onClick={() => editMeal(meal)} type="button">Change menu</button>
                              ) : (
                                <p className="text-xs text-amber-800" title="Menu changes close 10 days before the meal.">🔒 Menu locked</p>
                              )}
                              {meal.status === "SCHEDULED" && <button className="min-h-11 text-sm font-semibold text-red-700" onClick={() => void openCancelQuote(meal)} type="button">Cancel meal</button>}
                              {meal.status === "CANCELLED" && <p className="text-xs font-semibold text-slate-500">Cancelled · refund {formatRupees(meal.refundPaise ?? 0)}</p>}
                            </div>
                          ) : <span className="text-sm text-slate-400">—</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      {quoteMeal && quote && (
        <div aria-label="Cancellation quote" aria-modal="true" className="fixed inset-0 z-20 flex items-end justify-center bg-black/50 p-4 sm:items-center" role="dialog">
          <Card>
            <h2 className="text-xl font-bold">Review cancellation</h2>
            <p className="mt-2 text-sm text-slate-600">{quote.daysBefore} days before · Preparation: {quote.prepStatus}</p>
            <p className="mt-3">Policy: {quote.policyRule}</p>
            <p className="mt-2">Cancellation fee: <strong>{formatRupees(quote.feePaise)}</strong></p>
            <p className="mt-1">Simulated refund: <strong>{formatRupees(quote.refundPaise)}</strong></p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button onClick={() => void confirmCancel()}>Confirm cancellation</Button>
              <button className="min-h-11 px-4 font-semibold" onClick={() => { setQuoteMeal(null); setQuote(null); }} type="button">Keep meal</button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

export function PartnerSchedulePage() {
  const today = new Date().toISOString().slice(0, 10);
  const end = new Date();
  end.setDate(end.getDate() + 30);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(end.toISOString().slice(0, 10));
  const [meals, setMeals] = useState<Array<Meal & { schedule: { title: string; userId: string } }>>([]);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const result = await apiClient<{ meals: typeof meals }>(
        `/partner/schedule?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      );
      setMeals(result.meals);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load upcoming schedule.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function setPrepStatus(id: string, prepStatus: Meal["prepStatus"]) {
    try {
      await apiClient(`/partner/scheduled-meals/${id}/prep`, {
        method: "PATCH",
        body: JSON.stringify({ prepStatus }),
      });
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update preparation status.");
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-bold">Upcoming schedule</h1>
      <p className="mt-2 text-slate-600">Plan ingredients and preparation from students’ scheduled meals.</p>
      <Card>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <label className="text-sm font-medium">From<input className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3" onChange={(event) => setFrom(event.target.value)} type="date" value={from} /></label>
          <label className="text-sm font-medium">To<input className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3" onChange={(event) => setTo(event.target.value)} type="date" value={to} /></label>
          <Button className="self-end" onClick={() => void load()}>Load schedule</Button>
        </div>
      </Card>
      {loading ? <div className="mt-4"><Shimmer className="h-36" /></div> : meals.length === 0 ? (
        <div className="mt-4"><EmptyState title="No scheduled meals" description="Meals for your vendor will appear here." /></div>
      ) : (
        <div className="mt-4 space-y-3">
          {meals.map((meal) => (
            <Card key={meal.id}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-semibold">{new Date(meal.date).toLocaleDateString("en-IN")} · {meal.slot}</p>
                  <p className="mt-1 text-sm text-slate-600">{meal.schedule.title} · {formatRupees(meal.amountPaise)}</p>
                </div>
                <label className="text-sm font-medium">
                  Prep status
                  <select className="ml-2 min-h-11 rounded-lg border border-slate-300 bg-white px-2" onChange={(event) => void setPrepStatus(meal.id, event.target.value as Meal["prepStatus"])} value={meal.prepStatus}>
                    <option value="NOT_STARTED">Not started</option>
                    <option value="STARTED">Started</option>
                    <option value="READY">Ready</option>
                  </select>
                </label>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
