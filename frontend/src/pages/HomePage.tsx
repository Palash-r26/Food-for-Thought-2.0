import { useEffect, useRef, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCheckCircle,
  FiMapPin,
  FiSearch,
  FiSmartphone,
} from "react-icons/fi";
import { MdBento, MdLunchDining, MdRestaurant, MdStorefront } from "react-icons/md";
import { apiClient } from "../api/client";
import { EmptyState, Shimmer, TrustBadge } from "../components/ui";

export type Vendor = {
  id: string;
  name: string;
  type: "RESTAURANT" | "MESS" | "TIFFIN";
  verified: boolean;
};

type VendorResponse = { vendors: Vendor[] };
type HomeOutletContext = {
  selectedAddress: string;
  openAddressPicker: () => void;
};

const foodCategories = [
  {
    name: "Biryani",
    image: "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=300&q=80",
  },
  {
    name: "Pizza",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=300&q=80",
  },
  {
    name: "Burger",
    image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=300&q=80",
  },
  {
    name: "North Indian",
    image: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=300&q=80",
  },
  {
    name: "Dosa",
    image: "https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=300&q=80",
  },
  {
    name: "Chinese",
    image: "https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=300&q=80",
  },
  {
    name: "Rolls",
    image: "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=300&q=80",
  },
  {
    name: "Thali",
    image: "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=300&q=80",
  },
  {
    name: "Pasta",
    image: "https://images.unsplash.com/photo-1621996346565-e3d5d66418b1?auto=format&fit=crop&w=300&q=80",
  },
  {
    name: "Desserts",
    image: "https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=300&q=80",
  },
];

const categoryTabs = [
  { id: "", label: "All", icon: MdStorefront },
  { id: "RESTAURANT", label: "Restaurants", icon: MdRestaurant },
  { id: "MESS", label: "Campus Mess", icon: MdLunchDining },
  { id: "TIFFIN", label: "Tiffin", icon: MdBento },
] as const;

const vendorCardMeta: Record<
  Vendor["type"],
  {
    image: string;
    category: string;
    description: string;
  }
> = {
  RESTAURANT: {
    image: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=700&q=80",
    category: "Restaurant",
    description: "Browse the menu and choose a meal.",
  },
  MESS: {
    image: "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=700&q=80",
    category: "Campus mess",
    description: "Explore homestyle meals from this kitchen.",
  },
  TIFFIN: {
    image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=700&q=80",
    category: "Tiffin kitchen",
    description: "Browse dishes from this tiffin partner.",
  },
};

export function HomePage() {
  const { selectedAddress, openAddressPicker } = useOutletContext<HomeOutletContext>();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const categoryRowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (type) params.set("type", type);
    if (verifiedOnly) params.set("verified", "true");
    const suffix = params.size ? `?${params.toString()}` : "";
    setLoading(true);
    apiClient<VendorResponse>(`/vendors${suffix}`)
      .then((response) => {
        if (active) setVendors(response.vendors);
      })
      .catch((error: unknown) => {
        if (active) {
          toast.error(
            error instanceof Error ? error.message : "Could not load vendors.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, type, verifiedOnly]);

  function scrollCategories(direction: "left" | "right") {
    const el = categoryRowRef.current;
    if (!el) return;
    el.scrollBy({ left: direction === "left" ? -340 : 340, behavior: "smooth" });
  }

  function selectDishCategory(dishName: string) {
    setQuery(dishName);
    document.getElementById("vendors")?.scrollIntoView({ behavior: "smooth" });
  }

  function selectVendorType(nextType: string) {
    setType(nextType);
    document.getElementById("vendors")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="min-h-screen bg-white text-ink">
      {/* Orange discovery hero */}
      <section className="relative overflow-hidden bg-[#FF5200] text-white">
        {/* Decorative Left & Right Food Images (Desktop) */}
        <img
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 top-24 hidden h-72 w-72 rounded-full object-cover opacity-90 shadow-2xl xl:block"
          src="https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=500&q=80"
        />
        <img
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 top-20 hidden h-72 w-72 rounded-full object-cover opacity-90 shadow-2xl xl:block"
          src="https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=500&q=80"
        />

        {/* Hero Headline & Search */}
        <div className="relative z-10 mx-auto max-w-6xl px-4 pb-14 pt-10 sm:pb-16 sm:pt-12">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl sm:leading-[1.15]">
              Order food &amp; campus meals. Discover best restaurants. Food for Thought!
            </h1>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                aria-label={`Change delivery address: ${selectedAddress}`}
                className="relative flex min-h-14 items-center gap-2 rounded-2xl bg-white px-4 text-left text-ink shadow-xl transition hover:bg-orange-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-200 sm:w-72"
                onClick={openAddressPicker}
                type="button"
              >
                <FiMapPin className="shrink-0 text-xl text-[#FF5200]" aria-hidden="true" />
                <span className="truncate text-sm font-bold">{selectedAddress}</span>
              </button>

              <div className="flex min-h-14 flex-1 items-center gap-3 rounded-2xl bg-white px-5 text-ink shadow-xl">
                <label className="sr-only" htmlFor="vendor-search">
                  Search for restaurant, item or more
                </label>
                <input
                  id="vendor-search"
                  className="w-full bg-transparent text-sm font-medium placeholder:text-slate-400 focus:outline-none sm:text-base"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search for restaurant, mess, tiffin or dish"
                  value={query}
                />
                <FiSearch className="shrink-0 text-xl text-slate-500" aria-hidden="true" />
              </div>
            </div>
          </div>

          {/* Featured ways to order */}
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            <button
              type="button"
              onClick={() => selectVendorType("RESTAURANT")}
              className="group relative flex min-h-56 flex-col justify-between overflow-hidden rounded-[28px] bg-white p-6 text-left text-ink shadow-xl transition hover:-translate-y-1"
            >
              <div className="relative z-10 max-w-[65%]">
                <h2 className="text-2xl font-extrabold uppercase tracking-tight text-ink">
                  Food Delivery
                </h2>
                <p className="mt-1 text-sm font-bold uppercase text-slate-500">
                  From Restaurants
                </p>
                <span className="mt-3 inline-block rounded-full bg-orange-50 px-3 py-1 text-xs font-extrabold text-[#FF5200]">
                  Browse restaurants
                </span>
              </div>
              <img
                alt="Restaurant food bowl"
                className="pointer-events-none absolute -bottom-3 -right-3 h-36 w-36 rounded-full object-cover shadow-md transition group-hover:scale-105"
                src="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=80"
              />
              <span className="relative z-10 mt-6 flex h-10 w-10 items-center justify-center rounded-full bg-[#FF5200] text-white">
                <FiArrowRight aria-hidden="true" />
              </span>
            </button>

            <Link
              to="/join-group"
              className="group relative flex min-h-56 flex-col justify-between overflow-hidden rounded-[28px] bg-white p-6 text-left text-ink shadow-xl transition hover:-translate-y-1"
            >
              <div className="relative z-10 max-w-[65%]">
                <h2 className="text-2xl font-extrabold uppercase tracking-tight text-ink">
                  Group Cart
                </h2>
                <p className="mt-1 text-sm font-bold uppercase text-slate-500">
                  Instant Split Pay
                </p>
                <span className="mt-3 inline-block rounded-full bg-orange-50 px-3 py-1 text-xs font-extrabold text-[#FF5200]">
                  Split a group order
                </span>
              </div>
              <img
                alt="Shared pizza and snacks"
                className="pointer-events-none absolute -bottom-3 -right-3 h-36 w-36 rounded-full object-cover shadow-md transition group-hover:scale-105"
                src="https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=400&q=80"
              />
              <span className="relative z-10 mt-6 flex h-10 w-10 items-center justify-center rounded-full bg-[#FF5200] text-white">
                <FiArrowRight aria-hidden="true" />
              </span>
            </Link>

            <Link
              to="/messes"
              className="group relative flex min-h-56 flex-col justify-between overflow-hidden rounded-[28px] bg-white p-6 text-left text-ink shadow-xl transition hover:-translate-y-1"
            >
              <div className="relative z-10 max-w-[65%]">
                <h2 className="text-2xl font-extrabold uppercase tracking-tight text-ink">
                  Mess &amp; Tiffin
                </h2>
                <p className="mt-1 text-sm font-bold uppercase text-slate-500">
                  Hostel Meals &amp; Plans
                </p>
                <span className="mt-3 inline-block rounded-full bg-orange-50 px-3 py-1 text-xs font-extrabold text-[#FF5200]">
                  Browse messes
                </span>
              </div>
              <img
                alt="Indian thali meal"
                className="pointer-events-none absolute -bottom-3 -right-3 h-36 w-36 rounded-full object-cover shadow-md transition group-hover:scale-105"
                src="https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=400&q=80"
              />
              <span className="relative z-10 mt-6 flex h-10 w-10 items-center justify-center rounded-full bg-[#FF5200] text-white">
                <FiArrowRight aria-hidden="true" />
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* "Order our best food options" Circular Category Carousel */}
      <section className="mx-auto max-w-6xl px-4 pt-12">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-extrabold tracking-tight">
            Order our best food options
          </h2>
          <div className="flex gap-2">
            <button
              aria-label="Scroll food categories left"
              type="button"
              onClick={() => scrollCategories("left")}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-ink transition hover:bg-slate-200"
            >
              <FiArrowLeft aria-hidden="true" />
            </button>
            <button
              aria-label="Scroll food categories right"
              type="button"
              onClick={() => scrollCategories("right")}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-ink transition hover:bg-slate-200"
            >
              <FiArrowRight aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          ref={categoryRowRef}
          className="mt-6 flex gap-6 overflow-x-auto pb-4 scrollbar-none"
        >
          {foodCategories.map((cat) => (
            <button
              key={cat.name}
              type="button"
              onClick={() => selectDishCategory(cat.name)}
              className="group flex shrink-0 flex-col items-center gap-2 text-center"
            >
              <div className="h-28 w-28 overflow-hidden rounded-full border border-slate-100 bg-slate-50 shadow-sm transition group-hover:scale-105">
                <img
                  alt={cat.name}
                  className="h-full w-full object-cover"
                  src={cat.image}
                />
              </div>
              <span className="text-sm font-bold text-slate-700 group-hover:text-[#FF5200]">
                {cat.name}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Divider */}
      <div className="mx-auto my-4 max-w-6xl border-t border-slate-200 px-4" />

      {/* Vendor Discovery Section */}
      <section className="mx-auto max-w-6xl px-4 pt-6" id="vendors">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">
              Discover best restaurants &amp; campus messes
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Delivering to <span className="font-semibold text-ink">{selectedAddress}</span>
              {query && (
                <>
                  {" · "}
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="font-semibold text-[#FF5200] underline"
                  >
                    Clear “{query}”
                  </button>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {categoryTabs.map((tab) => {
              const Icon = tab.icon;
              const active = type === tab.id;
              return (
                <button
                  key={tab.id || "ALL"}
                  type="button"
                  onClick={() => setType(tab.id)}
                  className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold transition ${
                    active
                      ? "border-ink bg-ink text-white"
                      : "border-slate-300 bg-white text-ink hover:border-slate-400"
                  }`}
                >
                  <Icon className="text-base" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setVerifiedOnly((prev) => !prev)}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-semibold transition ${
                verifiedOnly
                  ? "border-emerald-700 bg-emerald-700 text-white"
                  : "border-slate-300 bg-white text-ink hover:border-slate-400"
              }`}
            >
              <FiCheckCircle className="text-base" aria-hidden="true" />
              Verified Only
            </button>
          </div>
        </div>

        {loading ? (
          <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => (
              <Shimmer className="h-64 rounded-2xl" key={index} />
            ))}
          </div>
        ) : vendors.length === 0 ? (
          <div className="mt-7">
            <EmptyState
              title="No matching kitchens found"
              description="Try clearing your search or switching category filters."
            />
          </div>
        ) : (
          <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {vendors.map((vendor) => {
              const meta = vendorCardMeta[vendor.type];
              return (
                <Link
                  key={vendor.id}
                  to={`/vendors/${vendor.id}`}
                  className="group flex flex-col overflow-hidden rounded-2xl bg-white transition hover:scale-[0.98]"
                >
                  <div className="relative h-44 w-full overflow-hidden rounded-2xl bg-slate-100">
                    <img
                      alt={vendor.name}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      src={meta.image}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                    <span className="absolute bottom-3 left-3 text-base font-extrabold tracking-tight text-white">
                      {meta.category}
                    </span>
                    {vendor.verified && (
                      <div className="absolute right-3 top-3">
                        <TrustBadge />
                      </div>
                    )}
                  </div>

                  <div className="px-1 pt-3">
                    <h3 className="truncate text-lg font-extrabold text-ink group-hover:text-[#FF5200]">
                      {vendor.name}
                    </h3>
                    <p className="mt-1 truncate text-sm text-slate-500">
                      {meta.description}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* App features */}
      <section className="mt-16 bg-[#111319] px-4 py-12 text-white" id="meal-planning">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-8 md:flex-row">
          <div className="max-w-lg">
            <span className="text-xs font-extrabold uppercase tracking-widest text-[#FF5200]">
              Food for Thought
            </span>
            <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">
              Plan and order in one place.
            </h2>
            <p className="mt-3 text-slate-300">
              Browse local kitchens, plan meals, and place group orders from one place.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/schedule"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#FF5200] px-5 font-bold text-white transition hover:bg-orange-600"
              >
                <FiSmartphone aria-hidden="true" />
                Open Web Planner
              </Link>
              <Link
                to="/join-group"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-600 px-5 font-bold text-white transition hover:bg-white/10"
              >
                Join Group Order
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-3xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
            <img
              alt="Food on mobile"
              className="h-36 w-28 rounded-2xl object-cover"
              src="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=400&q=80"
            />
            <div>
              <p className="text-lg font-extrabold">Scan or order online</p>
              <p className="mt-1 max-w-44 text-xs text-slate-400">
                Explore restaurants, campus messes, and tiffin kitchens.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#F0F0F5] px-4 py-12 text-ink">
        <div className="mx-auto grid max-w-6xl gap-8 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="text-xl font-extrabold text-[#FF5200]">Food for Thought</p>
            <p className="mt-2 text-sm text-slate-600">
              © 2026 Food for Thought 2.0
            </p>
          </div>

          <div>
            <h3 className="text-sm font-extrabold uppercase tracking-wider">Company</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li><Link className="hover:text-ink" to="/">Discover Kitchens</Link></li>
              <li><Link className="hover:text-ink" to="/schedule">Meal Planner</Link></li>
              <li><Link className="hover:text-ink" to="/join-group">Group Cart</Link></li>
              <li><Link className="hover:text-ink" to="/cart">Your Cart</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-extrabold uppercase tracking-wider">Partner with us</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li><Link className="hover:text-ink" to="/signup">Register Mess / Tiffin</Link></li>
              <li><Link className="hover:text-ink" to="/login">Partner Sign In</Link></li>
              <li><Link className="hover:text-ink" to="/partner/menu">Manage Menu</Link></li>
            </ul>
          </div>

        </div>
      </footer>
    </div>
  );
}
