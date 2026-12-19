import type { MealSlot } from "../lib/istCutoff";

export type CuisineDiet = "VEG" | "NON_VEG" | "JAIN" | "BOTH";

export type MessPlan = {
  id: string;
  title: string;
  type: "SINGLE" | "WEEKLY" | "MONTHLY";
  mealsIncluded: number;
  pricePaise: number;
  savingsPaise: number;
  skipPolicy: string;
};

export type MessReview = {
  id: string;
  author: string;
  rating: number;
  food: number;
  quantity: number;
  hygiene: number;
  delivery: number;
  comment: string;
  createdAt: string;
  messReply?: string;
  orderId?: string;
};

export type MessEnrichment = {
  vendorId: string;
  fallbackName: string;
  fallbackType: "MESS" | "TIFFIN";
  fallbackVerified: boolean;
  area: string;
  hostelsServed: string[];
  distanceKm: number;
  etaMinutes: number;
  deliveryFeePaise: number;
  diet: CuisineDiet;
  rating: number;
  reviewCount: number;
  startingMealPaise: number;
  startingMonthPaise: number;
  openNow: boolean;
  closesInText: string;
  isPausedForHoliday?: boolean;
  holidayNotice?: string;
  photos: string[];
  story: string;
  timings: string;
  holidays: string;
  fssaiNumber: string;
  fssaiValidUntil: string;
  kitchenInspected: boolean;
  lastVerifiedDate: string;
  verifiedChecks: string[];
  slotsOffered: MealSlot[];
  weeklyMenu: Record<string, { slot: MealSlot; summary: string }[]>;
  plans: MessPlan[];
  reviews: MessReview[];
  mapCoords: { x: number; y: number };
};

export const PRESET_HOSTELS = [
  { id: "h1", name: "Campus Residency", area: "Powai Campus", city: "Mumbai" },
  { id: "h2", name: "North Hostel Block", area: "Powai Campus", city: "Mumbai" },
  { id: "h3", name: "Academic PG & Suites", area: "Powai Lake Road", city: "Mumbai" },
  { id: "h4", name: "Vihar Student PG", area: "Chandivali", city: "Mumbai" },
];

export const DEFAULT_PLANS: MessPlan[] = [
  {
    id: "single",
    title: "Single Trial Meal",
    type: "SINGLE",
    mealsIncluded: 1,
    pricePaise: 9500,
    savingsPaise: 0,
    skipPolicy: "Cancel before slot cutoff for 100% wallet credit.",
  },
  {
    id: "weekly",
    title: "Weekly Student Pass (14 Meals)",
    type: "WEEKLY",
    mealsIncluded: 14,
    pricePaise: 119000,
    savingsPaise: 14000,
    skipPolicy: "Skip any meal before cutoff for ₹85 wallet credit.",
  },
  {
    id: "monthly",
    title: "Monthly Full Tiffin (60 Meals)",
    type: "MONTHLY",
    mealsIncluded: 60,
    pricePaise: 465000,
    savingsPaise: 105000,
    skipPolicy: "Unlimited skips before cutoff + up to 7 days pause per month.",
  },
];

export const DEFAULT_WEEKLY_MENU: Record<string, { slot: MealSlot; summary: string }[]> = {
  Mon: [
    { slot: "BREAKFAST", summary: "Poha, Jalebi, Masala Chai" },
    { slot: "LUNCH", summary: "Dal Tadka, Jeera Rice, 4 Phulkas, Aloo Gobi, Curd" },
    { slot: "DINNER", summary: "Paneer Butter Masala, 4 Rotis, Pulao, Gulab Jamun" },
  ],
  Tue: [
    { slot: "BREAKFAST", summary: "Idli Sambar, Coconut Chutney" },
    { slot: "LUNCH", summary: "Rajma Chawal, Boondi Raita, Salad" },
    { slot: "DINNER", summary: "Mix Veg, Dal Fry, 4 Phulkas, Rice" },
  ],
  Wed: [
    { slot: "BREAKFAST", summary: "Aloo Paratha, Curd, Pickle" },
    { slot: "LUNCH", summary: "Chole, Jeera Rice, 4 Rotis, Papad" },
    { slot: "DINNER", summary: "Kadai Paneer / Homestyle Curry, 4 Rotis, Rice" },
  ],
  Thu: [
    { slot: "BREAKFAST", summary: "Upma, Banana, Filter Coffee" },
    { slot: "LUNCH", summary: "Kadi Pakora, Steamed Rice, Bhindi Fry, 3 Rotis" },
    { slot: "DINNER", summary: "Chana Masala, 4 Phulkas, Pulao, Kheer" },
  ],
  Fri: [
    { slot: "BREAKFAST", summary: "Masala Dosa, Sambar, Chutney" },
    { slot: "LUNCH", summary: "Dal Makhani, Jeera Rice, 4 Rotis, Salad" },
    { slot: "DINNER", summary: "Veg Biryani, Mirchi Ka Salan, Raita" },
  ],
  Sat: [
    { slot: "BREAKFAST", summary: "Chole Bhature, Lassi" },
    { slot: "LUNCH", summary: "Khichdi, Kadhi, Aloo Chokha, Papad" },
    { slot: "DINNER", summary: "Special Thali: Paneer, Dal, 4 Rotis, Sweet" },
  ],
  Sun: [
    { slot: "BREAKFAST", summary: "Paneer Sandwich, Sprouts, Tea" },
    { slot: "LUNCH", summary: "Sunday Feast Thali with Sweet & Farsan" },
    { slot: "DINNER", summary: "Light Tiffin: Moong Dal, 4 Phulkas, Sabzi" },
  ],
};

export const SEED_MESS_PROFILES: MessEnrichment[] = [
  {
    vendorId: "seed-mess-1",
    fallbackName: "Campus Fresh Mess",
    fallbackType: "MESS",
    fallbackVerified: true,
    area: "Powai Campus Gate 2",
    hostelsServed: ["Campus Residency", "North Hostel Block", "Academic PG & Suites"],
    distanceKm: 0.6,
    etaMinutes: 20,
    deliveryFeePaise: 0,
    diet: "VEG",
    rating: 4.6,
    reviewCount: 218,
    startingMealPaise: 8500,
    startingMonthPaise: 420000,
    openNow: true,
    closesInText: "Closes in 2h 15m",
    photos: [
      "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=900&q=80",
    ],
    story: "Run by a family team serving 400+ hostel students daily with RO-purified cooking water and zero reused oil.",
    timings: "07:30 AM – 10:00 PM",
    holidays: "Open all days (Sunday evening light menu)",
    fssaiNumber: "11524001000482",
    fssaiValidUntil: "2027-08-31",
    kitchenInspected: true,
    lastVerifiedDate: "2026-11-15",
    verifiedChecks: ["FSSAI License Verified", "Physical Kitchen Hygiene Audit", "RO Water & Cold Storage Check"],
    slotsOffered: ["BREAKFAST", "LUNCH", "DINNER"],
    weeklyMenu: DEFAULT_WEEKLY_MENU,
    plans: DEFAULT_PLANS,
    reviews: [
      {
        id: "rev-1",
        author: "Rohan S. (Hostel 4)",
        rating: 5,
        food: 5,
        quantity: 5,
        hygiene: 5,
        delivery: 4,
        comment: "Rotis stay soft till hostel room delivery and dal tastes just like home.",
        createdAt: "2026-12-10T08:00:00.000Z",
        messReply: "Thank you Rohan! Glad you enjoyed the phulkas.",
      },
      {
        id: "rev-2",
        author: "Ananya M.",
        rating: 4,
        food: 4,
        quantity: 5,
        hygiene: 4,
        delivery: 4,
        comment: "Very generous sabzi portion. Easy to skip dinner when going out.",
        createdAt: "2026-12-08T14:20:00.000Z",
      },
    ],
    mapCoords: { x: 28, y: 38 },
  },
  {
    vendorId: "seed-tiffin-1",
    fallbackName: "Daily Dabba Tiffins",
    fallbackType: "TIFFIN",
    fallbackVerified: true,
    area: "Powai Lake Road",
    hostelsServed: ["Campus Residency", "Academic PG & Suites", "Vihar Student PG"],
    distanceKm: 1.1,
    etaMinutes: 25,
    deliveryFeePaise: 1500,
    diet: "JAIN",
    rating: 4.5,
    reviewCount: 142,
    startingMealPaise: 9500,
    startingMonthPaise: 465000,
    openNow: true,
    closesInText: "Closes in 3h",
    photos: [
      "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80",
    ],
    story: "Dedicated Jain & pure-veg tiffin kitchen with separate utensils and leak-proof steel dabbas.",
    timings: "08:00 AM – 09:30 PM",
    holidays: "Closed on national holidays",
    fssaiNumber: "11524001000911",
    fssaiValidUntil: "2027-05-15",
    kitchenInspected: true,
    lastVerifiedDate: "2026-12-01",
    verifiedChecks: ["FSSAI License Verified", "Jain Separate Prep Zone", "Steel Tiffin Sanitization Check"],
    slotsOffered: ["LUNCH", "SNACKS", "DINNER"],
    weeklyMenu: DEFAULT_WEEKLY_MENU,
    plans: DEFAULT_PLANS,
    reviews: [
      {
        id: "rev-3",
        author: "Karan J.",
        rating: 5,
        food: 5,
        quantity: 4,
        hygiene: 5,
        delivery: 5,
        comment: "Best Jain tiffin near campus. Always arrives before 1 PM.",
        createdAt: "2026-12-12T10:15:00.000Z",
      },
    ],
    mapCoords: { x: 64, y: 52 },
  },
];
