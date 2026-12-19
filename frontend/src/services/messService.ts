import { apiClient } from "../api/client";
import {
  DEFAULT_PLANS,
  DEFAULT_WEEKLY_MENU,
  PRESET_HOSTELS,
  SEED_MESS_PROFILES,
  type CuisineDiet,
  type MessEnrichment,
  type MessPlan,
  type MessReview,
} from "../data/messCatalogSeed";
import { getIstParts, isBeforeSlotCutoff, type MealSlot } from "../lib/istCutoff";

export type HostelLocation = {
  id: string;
  hostelName: string;
  block: string;
  room: string;
  city: string;
};

export type MessListItem = MessEnrichment & {
  id: string;
  name: string;
  type: "MESS" | "TIFFIN";
  verified: boolean;
};

export type MessMenuItem = {
  id: string;
  name: string;
  pricePaise: number;
  veg: boolean;
  slot: MealSlot | null;
  imageUrl: string | null;
  description?: string;
  soldOut?: boolean;
};

export type MessCartItem = {
  menuItemId: string;
  name: string;
  pricePaise: number;
  veg: boolean;
  qty: number;
  customizations: string[];
  notes: string;
};

export type MessCart = {
  messId: string;
  messName: string;
  dateStr: string;
  slot: MealSlot;
  items: MessCartItem[];
};

export type MessOrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "PREPARING"
  | "READY"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

export type MessOrder = {
  id: string;
  messId: string;
  messName: string;
  dateStr: string;
  slot: MealSlot;
  items: MessCartItem[];
  itemsTotalPaise: number;
  deliveryFeePaise: number;
  taxPaise: number;
  discountPaise: number;
  walletUsedPaise: number;
  totalPaise: number;
  paymentMethod: "UPI" | "CARD" | "WALLET" | "COD";
  address: HostelLocation;
  phone: string;
  status: MessOrderStatus;
  etaMinutes: number;
  deliveryOtp: string;
  riderName: string;
  riderPhone: string;
  cancelReason?: string;
  createdAt: string;
  idempotencyKey: string;
};

export type SubscriptionDayStatus = "SCHEDULED" | "SKIPPED" | "DELIVERED" | "MISSED";

export type MessSubscription = {
  id: string;
  messId: string;
  messName: string;
  plan: MessPlan;
  slots: MealSlot[];
  diet: "VEG" | "NON_VEG";
  startDate: string;
  renewalDate: string;
  address: HostelLocation;
  status: "ACTIVE" | "PAUSED" | "EXPIRED" | "CANCELLED";
  mealsRemaining: number;
  totalMeals: number;
  dayStatuses: Record<string, SubscriptionDayStatus>;
  createdAt: string;
};

export type MessComplaint = {
  id: string;
  orderId: string;
  messName: string;
  issueType: "HYGIENE" | "WRONG_ITEM" | "LATE" | "QUANTITY" | "OTHER";
  description: string;
  status: "OPEN" | "IN_REVIEW" | "RESOLVED";
  createdAt: string;
};

export type ReminderPrefs = {
  cutoffReminder: boolean;
  renewalReminder: boolean;
  menuUpdateReminder: boolean;
};

const KEYS = {
  hostels: "fft_student_hostels",
  activeHostelId: "fft_active_hostel_id",
  messCart: "fft_mess_cart",
  messOrders: "fft_mess_orders",
  messSubs: "fft_mess_subs",
  walletCredits: "fft_mess_wallet_paise",
  reviews: "fft_mess_reviews",
  complaints: "fft_mess_complaints",
  favourites: "fft_mess_favourites",
  requests: "fft_mess_hostel_requests",
  reminders: "fft_mess_reminders",
};

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function enrichVendor(
  vendor: { id: string; name: string; type: "MESS" | "TIFFIN"; verified: boolean },
  index: number,
): MessListItem {
  const template =
    SEED_MESS_PROFILES.find(
      (s) => s.fallbackName.toLowerCase() === vendor.name.toLowerCase(),
    ) ?? SEED_MESS_PROFILES[index % SEED_MESS_PROFILES.length];

  const customReviews = readJson<MessReview[]>(KEYS.reviews, []).filter(
    (r) => r.orderId && r.id.startsWith(`${vendor.id}:`),
  );

  return {
    ...template,
    id: vendor.id,
    vendorId: vendor.id,
    name: vendor.name,
    type: vendor.type,
    verified: vendor.verified,
    hostelsServed: Array.from(
      new Set([...template.hostelsServed, ...PRESET_HOSTELS.map((h) => h.name)]),
    ),
    reviews: [...customReviews, ...template.reviews],
    mapCoords: {
      x: 20 + ((index * 23) % 60),
      y: 25 + ((index * 19) % 50),
    },
  };
}

export async function fetchMessesForHostel(hostelName?: string): Promise<MessListItem[]> {
  let apiVendors: { id: string; name: string; type: "MESS" | "TIFFIN"; verified: boolean }[] = [];
  try {
    const [messRes, tiffinRes] = await Promise.all([
      apiClient<{ vendors: { id: string; name: string; type: "MESS"; verified: boolean }[] }>(
        "/vendors?type=MESS",
      ),
      apiClient<{ vendors: { id: string; name: string; type: "TIFFIN"; verified: boolean }[] }>(
        "/vendors?type=TIFFIN",
      ),
    ]);
    apiVendors = [...messRes.vendors, ...tiffinRes.vendors];
  } catch {
    // Fallback to seed list if backend is unreachable
  }

  const list: MessListItem[] = apiVendors.length
    ? apiVendors.map((v, idx) => enrichVendor(v, idx))
    : SEED_MESS_PROFILES.map((s) => ({
        ...s,
        id: s.vendorId,
        name: s.fallbackName,
        type: s.fallbackType,
        verified: s.fallbackVerified,
      }));

  if (!hostelName) return list;
  const normalized = hostelName.trim().toLowerCase();
  const isKnownHostel = PRESET_HOSTELS.some(
    (h) => h.name.toLowerCase() === normalized,
  );
  if (isKnownHostel) {
    return list.filter((m) =>
      m.hostelsServed.some((h) => h.toLowerCase() === normalized),
    );
  }
  // Custom manually entered hostels: allow matching or return empty if explicitly unserved
  if (normalized.includes("unserved") || normalized.includes("remote")) {
    return [];
  }
  return list;
}

export async function fetchMessProfile(messId: string): Promise<{
  mess: MessListItem;
  menu: MessMenuItem[];
}> {
  try {
    const res = await apiClient<{
      vendor: { id: string; name: string; type: "MESS" | "TIFFIN"; verified: boolean };
      items: MessMenuItem[];
    }>(`/vendors/${encodeURIComponent(messId)}/menu`);

    const mess = enrichVendor(res.vendor, 0);
    return {
      mess,
      menu: res.items.map((item) => ({
        ...item,
        slot: (item.slot ?? "LUNCH") as MealSlot,
        description: item.veg ? "Pure Veg • Freshly prepared thali/item" : "Freshly prepared",
      })),
    };
  } catch {
    const seed = SEED_MESS_PROFILES.find((s) => s.vendorId === messId) ?? SEED_MESS_PROFILES[0];
    return {
      mess: {
        ...seed,
        id: seed.vendorId,
        name: seed.fallbackName,
        type: seed.fallbackType,
        verified: seed.fallbackVerified,
      },
      menu: [
        {
          id: "seed-item-1",
          name: "Student Homestyle Thali",
          pricePaise: 9500,
          veg: true,
          slot: "LUNCH",
          imageUrl: seed.photos[0],
          description: "Dal Tadka, 4 Phulkas, Jeera Rice, Seasonal Sabzi, Curd",
        },
        {
          id: "seed-item-2",
          name: "Poha & Masala Chai Combo",
          pricePaise: 5500,
          veg: true,
          slot: "BREAKFAST",
          imageUrl: seed.photos[1],
          description: "Kanda Poha, Sev, Lemon, Hot Chai",
        },
        {
          id: "seed-item-3",
          name: "Evening Paneer Roll & Juice",
          pricePaise: 7500,
          veg: true,
          slot: "SNACKS",
          imageUrl: seed.photos[0],
        },
        {
          id: "seed-item-4",
          name: "Dinner Special Dabba",
          pricePaise: 10500,
          veg: true,
          slot: "DINNER",
          imageUrl: seed.photos[1],
          description: "Paneer Sabzi, Dal Fry, 4 Rotis, Pulao, Sweet",
        },
      ],
    };
  }
}

export function getSavedHostels(): HostelLocation[] {
  return readJson<HostelLocation[]>(KEYS.hostels, []);
}

export function getActiveHostel(): HostelLocation | null {
  const list = getSavedHostels();
  const activeId = readJson<string | null>(KEYS.activeHostelId, null);
  return list.find((h) => h.id === activeId) ?? list[0] ?? null;
}

export function saveHostelLocation(loc: Omit<HostelLocation, "id">): HostelLocation {
  const list = getSavedHostels();
  const created: HostelLocation = { ...loc, id: `hostel-${Date.now()}` };
  writeJson(KEYS.hostels, [created, ...list]);
  writeJson(KEYS.activeHostelId, created.id);
  return created;
}

export function setActiveHostelId(id: string) {
  writeJson(KEYS.activeHostelId, id);
}

export function submitHostelMessRequest(hostelName: string, messSuggestion: string) {
  const existing = readJson<{ hostelName: string; messSuggestion: string; at: string }[]>(
    KEYS.requests,
    [],
  );
  writeJson(KEYS.requests, [
    { hostelName, messSuggestion, at: new Date().toISOString() },
    ...existing,
  ]);
}

export function getMessCart(): MessCart | null {
  return readJson<MessCart | null>(KEYS.messCart, null);
}

export function saveMessCart(cart: MessCart | null) {
  writeJson(KEYS.messCart, cart);
}

export function getWalletCreditsPaise(): number {
  return readJson<number>(KEYS.walletCredits, 15000); // ₹150 welcome student credit
}

export function adjustWalletCreditsPaise(delta: number): number {
  const next = Math.max(0, getWalletCreditsPaise() + delta);
  writeJson(KEYS.walletCredits, next);
  return next;
}

export function getMessOrders(): MessOrder[] {
  return readJson<MessOrder[]>(KEYS.messOrders, []);
}

export function placeMessOrder(input: {
  cart: MessCart;
  address: HostelLocation;
  phone: string;
  couponCode: string;
  paymentMethod: MessOrder["paymentMethod"];
  useWalletCredits: boolean;
  deliveryFeePaise: number;
  idempotencyKey: string;
}): MessOrder {
  const existing = getMessOrders();
  const dup = existing.find((o) => o.idempotencyKey === input.idempotencyKey);
  if (dup) return dup;

  if (!isBeforeSlotCutoff(input.cart.dateStr, input.cart.slot)) {
    throw new Error("Slot cutoff just passed. Please select the next available slot.");
  }

  const itemsTotalPaise = input.cart.items.reduce(
    (sum, item) => sum + item.pricePaise * item.qty,
    0,
  );
  const taxPaise = Math.round(itemsTotalPaise * 0.05);
  const code = input.couponCode.trim().toUpperCase();
  const discountPaise =
    code === "HOSTEL20" ? Math.min(4000, Math.round(itemsTotalPaise * 0.2)) : code === "FIRSTMEAL" ? 2500 : 0;
  const beforeWallet = Math.max(
    0,
    itemsTotalPaise + input.deliveryFeePaise + taxPaise - discountPaise,
  );
  const walletAvailable = getWalletCreditsPaise();
  const walletUsedPaise = input.useWalletCredits
    ? Math.min(walletAvailable, beforeWallet)
    : 0;
  if (walletUsedPaise > 0) {
    adjustWalletCreditsPaise(-walletUsedPaise);
  }

  const order: MessOrder = {
    id: `ORD-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    messId: input.cart.messId,
    messName: input.cart.messName,
    dateStr: input.cart.dateStr,
    slot: input.cart.slot,
    items: input.cart.items,
    itemsTotalPaise,
    deliveryFeePaise: input.deliveryFeePaise,
    taxPaise,
    discountPaise,
    walletUsedPaise,
    totalPaise: beforeWallet - walletUsedPaise,
    paymentMethod: input.paymentMethod,
    address: input.address,
    phone: input.phone,
    status: "PLACED",
    etaMinutes: 25,
    deliveryOtp: String(Math.floor(1000 + Math.random() * 9000)),
    riderName: "Vikram K.",
    riderPhone: "+91 98765 43210",
    createdAt: new Date().toISOString(),
    idempotencyKey: input.idempotencyKey,
  };

  writeJson(KEYS.messOrders, [order, ...existing]);
  saveMessCart(null);
  return order;
}

export function advanceMessOrderStatus(orderId: string, nextStatus: MessOrderStatus): MessOrder | null {
  const orders = getMessOrders();
  let updated: MessOrder | null = null;
  const nextList = orders.map((o) => {
    if (o.id !== orderId) return o;
    updated = {
      ...o,
      status: nextStatus,
      etaMinutes: nextStatus === "DELIVERED" ? 0 : Math.max(5, o.etaMinutes - 5),
    };
    return updated;
  });
  writeJson(KEYS.messOrders, nextList);
  return updated;
}

export function getMessSubscriptions(): MessSubscription[] {
  return readJson<MessSubscription[]>(KEYS.messSubs, []);
}

export function createMessSubscription(input: {
  messId: string;
  messName: string;
  plan: MessPlan;
  slots: MealSlot[];
  diet: "VEG" | "NON_VEG";
  startDate: string;
  address: HostelLocation;
}): MessSubscription {
  const daysCount = input.plan.type === "MONTHLY" ? 30 : input.plan.type === "WEEKLY" ? 7 : 1;
  const startMs = new Date(`${input.startDate}T00:00:00.000Z`).getTime();
  const renewalDate = new Date(startMs + daysCount * 86_400_000).toISOString().slice(0, 10);
  const dayStatuses: Record<string, SubscriptionDayStatus> = {};
  for (let i = 0; i < daysCount; i += 1) {
    const d = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10);
    for (const slot of input.slots) {
      dayStatuses[`${d}|${slot}`] = "SCHEDULED";
    }
  }

  const sub: MessSubscription = {
    id: `SUB-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    messId: input.messId,
    messName: input.messName,
    plan: input.plan,
    slots: input.slots,
    diet: input.diet,
    startDate: input.startDate,
    renewalDate,
    address: input.address,
    status: "ACTIVE",
    mealsRemaining: input.plan.mealsIncluded,
    totalMeals: input.plan.mealsIncluded,
    dayStatuses,
    createdAt: new Date().toISOString(),
  };

  writeJson(KEYS.messSubs, [sub, ...getMessSubscriptions()]);
  return sub;
}

export function toggleSubscriptionMealSkip(
  subId: string,
  dateStr: string,
  slot: MealSlot,
): { subscription: MessSubscription; creditDeltaPaise: number } {
  if (!isBeforeSlotCutoff(dateStr, slot)) {
    throw new Error(`Cutoff for ${slot.toLowerCase()} on ${dateStr} has passed.`);
  }
  const subs = getMessSubscriptions();
  const target = subs.find((s) => s.id === subId);
  if (!target) throw new Error("Subscription not found.");
  if (target.status !== "ACTIVE") throw new Error("Resume subscription before editing meals.");

  const key = `${dateStr}|${slot}`;
  const current = target.dayStatuses[key] ?? "SCHEDULED";
  const perMealCredit = Math.round(target.plan.pricePaise / Math.max(1, target.plan.mealsIncluded));
  let nextStatus: SubscriptionDayStatus = current;
  let creditDeltaPaise = 0;

  if (current === "SCHEDULED") {
    nextStatus = "SKIPPED";
    creditDeltaPaise = perMealCredit;
  } else if (current === "SKIPPED") {
    nextStatus = "SCHEDULED";
    creditDeltaPaise = -perMealCredit;
  } else {
    throw new Error("Delivered or missed meals cannot be changed.");
  }

  if (creditDeltaPaise !== 0) {
    adjustWalletCreditsPaise(creditDeltaPaise);
  }

  const updated: MessSubscription = {
    ...target,
    dayStatuses: { ...target.dayStatuses, [key]: nextStatus },
  };
  writeJson(
    KEYS.messSubs,
    subs.map((s) => (s.id === subId ? updated : s)),
  );
  return { subscription: updated, creditDeltaPaise };
}

export function updateSubscriptionStatus(
  subId: string,
  status: MessSubscription["status"],
): MessSubscription {
  const subs = getMessSubscriptions();
  const target = subs.find((s) => s.id === subId);
  if (!target) throw new Error("Subscription not found.");
  const updated = { ...target, status };
  writeJson(
    KEYS.messSubs,
    subs.map((s) => (s.id === subId ? updated : s)),
  );
  return updated;
}

export function getFavouriteMessIds(): string[] {
  return readJson<string[]>(KEYS.favourites, []);
}

export function toggleFavouriteMessId(messId: string): string[] {
  const current = getFavouriteMessIds();
  const next = current.includes(messId)
    ? current.filter((id) => id !== messId)
    : [...current, messId];
  writeJson(KEYS.favourites, next);
  return next;
}

export function saveMessReview(messId: string, orderId: string, review: Omit<MessReview, "id" | "createdAt">) {
  const all = readJson<MessReview[]>(KEYS.reviews, []);
  const id = `${messId}:${orderId}`;
  const entry: MessReview = {
    ...review,
    id,
    orderId,
    createdAt: new Date().toISOString(),
  };
  const filtered = all.filter((r) => r.id !== id);
  writeJson(KEYS.reviews, [entry, ...filtered]);
  return entry;
}

export function getMessReviewForOrder(messId: string, orderId: string): MessReview | undefined {
  return readJson<MessReview[]>(KEYS.reviews, []).find((r) => r.id === `${messId}:${orderId}`);
}

export function getMessComplaints(): MessComplaint[] {
  return readJson<MessComplaint[]>(KEYS.complaints, []);
}

export function submitMessComplaint(input: Omit<MessComplaint, "id" | "status" | "createdAt">) {
  const complaint: MessComplaint = {
    ...input,
    id: `CMP-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    status: "OPEN",
    createdAt: new Date().toISOString(),
  };
  writeJson(KEYS.complaints, [complaint, ...getMessComplaints()]);
  return complaint;
}

export function getReminderPrefs(): ReminderPrefs {
  return readJson<ReminderPrefs>(KEYS.reminders, {
    cutoffReminder: true,
    renewalReminder: true,
    menuUpdateReminder: true,
  });
}

export function saveReminderPrefs(prefs: ReminderPrefs) {
  writeJson(KEYS.reminders, prefs);
}

export function getTodayIstDate() {
  return getIstParts().dateStr;
}

export { DEFAULT_PLANS, DEFAULT_WEEKLY_MENU, PRESET_HOSTELS };
export type { CuisineDiet, MessPlan, MessReview };
