import { lazy, Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { ToastContainer, toast } from "react-toastify";
import { FiChevronDown, FiGift, FiMapPin, FiSearch, FiShoppingBag, FiUser } from "react-icons/fi";
import { apiClient } from "./api/client";
import type { AppDispatch, RootState } from "./app/store";
import { Button } from "./components/ui";
import { AddressDrawer } from "./components/AddressDrawer";
import { GroupSessionBanner } from "./components/GroupSessionBanner";
import { RoleNavigation } from "./components/RoleNavigation";
import { GroupSessionProvider, useGroupSession } from "./features/group-session/GroupSessionContext";
import { clearSession, setSession, type Address, type User } from "./features/auth/authSlice";
import { HomePage } from "./pages/HomePage";
import { LoginPage, SignupPage } from "./pages/AuthPages";
import { VendorPage } from "./pages/VendorPage";
import { CartPage } from "./pages/CartPage";
import { GroupCartPage, JoinGroupPage } from "./pages/GroupCartPage";
import { PartnerSchedulePage, SchedulePage } from "./pages/SchedulePage";
import { PartnerMenuPage } from "./pages/PartnerMenuPage";

const PartnerOrdersPage = lazy(() =>
  import("./pages/PartnerOrdersPage").then((module) => ({ default: module.PartnerOrdersPage })),
);
const RewardsPage = lazy(() =>
  import("./pages/ReturnAndEarnPages").then((module) => ({ default: module.RewardsPage })),
);
const RiderDeliveriesPage = lazy(() =>
  import("./pages/ReturnAndEarnPages").then((module) => ({ default: module.RiderDeliveriesPage })),
);
const PartnerPackagingPage = lazy(() =>
  import("./pages/PackagingManagementPages").then((module) => ({ default: module.PartnerPackagingPage })),
);
const AdminRecyclingPartnersPage = lazy(() =>
  import("./pages/PackagingManagementPages").then((module) => ({ default: module.AdminRecyclingPartnersPage })),
);
const AdminPartnerVerificationPage = lazy(() =>
  import("./pages/AdminPartnerVerificationPage").then((module) => ({ default: module.AdminPartnerVerificationPage })),
);
const OffersPage = lazy(() =>
  import("./pages/OffersPage").then((module) => ({ default: module.OffersPage })),
);
const MessDiscoveryPage = lazy(() =>
  import("./pages/MessDiscoveryPage").then((module) => ({ default: module.MessDiscoveryPage })),
);
const MessProfilePage = lazy(() =>
  import("./pages/MessProfilePage").then((module) => ({ default: module.MessProfilePage })),
);
const MessCheckoutPage = lazy(() =>
  import("./pages/MessCheckoutPage").then((module) => ({ default: module.MessCheckoutPage })),
);
const MessSubscriptionsPage = lazy(() =>
  import("./pages/MessSubscriptionsPage").then((module) => ({ default: module.MessSubscriptionsPage })),
);
const MessOrdersPage = lazy(() =>
  import("./pages/MessOrdersPage").then((module) => ({ default: module.MessOrdersPage })),
);

const fallbackAddresses: Address[] = [
  { id: "campus-residency", label: "Campus area", line1: "Campus Residency", city: "Mumbai", pincode: "" },
  { id: "north-hostel", label: "Campus area", line1: "North Hostel Block", city: "Mumbai", pincode: "" },
  { id: "academic-complex", label: "Campus area", line1: "Academic Complex", city: "Mumbai", pincode: "" },
  { id: "powai-hub", label: "Campus area", line1: "Powai Student Hub", city: "Mumbai", pincode: "" },
];

function formatAddress(address?: Address) {
  if (!address) return "Choose an address";
  return [address.line1, address.city].filter(Boolean).join(", ");
}

function PageLoading() {
  return <div className="mx-auto max-w-5xl px-4 py-10" role="status">Loading page…</div>;
}

function AppLayout({ authChecked }: { authChecked: boolean }) {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const location = useLocation();
  const isHomePage = location.pathname === "/";
  const { user } = useSelector((state: RootState) => state.auth);
  const { session: groupSession } = useGroupSession();
  const cartCount = useSelector((state: RootState) =>
    state.cart.items.reduce((count, item) => count + item.qty, 0),
  );
  const addresses = user?.addresses?.length ? user.addresses : fallbackAddresses;
  const [selectedAddressId, setSelectedAddressId] = useState(fallbackAddresses[0].id);
  const [addressPickerOpen, setAddressPickerOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [helpOpen, setHelpOpen] = useState(false);
  const selectedAddress = addresses.find((address) => address.id === selectedAddressId) ?? addresses[0];

  useEffect(() => {
    if (!addresses.some((address) => address.id === selectedAddressId)) {
      setSelectedAddressId(addresses[0]?.id ?? "");
    }
  }, [addresses, selectedAddressId]);

  async function logout() {
    try {
      await apiClient("/auth/logout", { method: "POST" });
    } catch {
      // Clear local session state even if the cookie already expired.
    }
    dispatch(clearSession());
    toast.info("You have signed out.");
    navigate("/");
  }

  const closeAddressPicker = useCallback(() => setAddressPickerOpen(false), []);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (searchText.trim()) params.set("q", searchText.trim());
    navigate({
      pathname: "/",
      search: params.toString() ? `?${params.toString()}` : "",
      hash: "vendors",
    });
  }

  return (
    <div className="min-h-screen bg-slate-50 text-ink">
      <header
        className={
          isHomePage
            ? "relative z-30 bg-[#FF5200] text-white"
            : "sticky top-0 z-30 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur"
        }
      >
        <nav
          aria-label="Main navigation"
          className={
            isHomePage
              ? "mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4"
              : "mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-3"
          }
        >
          <Link
            className={`flex min-h-12 shrink-0 items-center gap-2 ${
              isHomePage ? "text-white" : "text-slate-950"
            }`}
            to="/"
          >
            <img
              alt=""
              aria-hidden="true"
              className={`h-10 w-10 rounded-xl ${isHomePage ? "bg-white p-1" : ""}`}
              src="/food-for-thought.svg"
            />
            <span className="hidden text-sm font-extrabold leading-tight sm:block">Food for<br />Thought</span>
            <span className="text-sm font-extrabold sm:hidden">Food for Thought</span>
          </Link>

          {!isHomePage && (
            <button
              aria-label={`Change delivery address: ${formatAddress(selectedAddress)}`}
              className="flex min-h-11 min-w-0 max-w-56 items-center gap-2 rounded-xl px-2 text-left transition hover:bg-orange-50 sm:max-w-64 sm:px-3"
              onClick={() => setAddressPickerOpen(true)}
              type="button"
            >
              <FiMapPin aria-hidden="true" className="shrink-0 text-xl text-orange-700" />
              <span className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Deliver to</span>
                <span className="block truncate text-xs font-bold text-slate-900 sm:text-sm">{formatAddress(selectedAddress)}</span>
              </span>
              <FiChevronDown aria-hidden="true" className="shrink-0 text-slate-500" />
            </button>
          )}

          {!isHomePage && (
            <form className="order-3 flex min-h-11 min-w-[220px] flex-1 items-center gap-2 rounded-xl bg-slate-100 px-3 focus-within:ring-2 focus-within:ring-orange-200 sm:order-none lg:mx-2 lg:max-w-md" onSubmit={search} role="search">
              <FiSearch aria-hidden="true" className="shrink-0 text-slate-500" />
              <label className="sr-only" htmlFor="global-search">Search kitchens and dishes</label>
              <input
                className="w-full bg-transparent text-sm outline-none placeholder:text-slate-500"
                id="global-search"
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Search kitchens or dishes"
                value={searchText}
              />
              <button className="sr-only" type="submit">Search</button>
            </form>
          )}

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <Link
              aria-current={location.pathname === "/" ? "page" : undefined}
              className={`min-h-11 rounded-lg px-2 py-3 text-sm font-bold transition sm:px-3 ${
                isHomePage
                  ? "text-white hover:bg-white/15"
                  : "text-slate-700 hover:bg-orange-50 hover:text-orange-800"
              }`}
              to="/"
            >
              <span className="hidden sm:inline">Home</span>
              <span className="sm:hidden">Home</span>
            </Link>
            <Link
              aria-current={location.pathname === "/offers" ? "page" : undefined}
              className={`inline-flex min-h-11 items-center gap-1 rounded-lg px-2 py-3 text-sm font-bold transition sm:px-3 ${
                isHomePage
                  ? "text-white hover:bg-white/15"
                  : "text-slate-700 hover:bg-orange-50 hover:text-orange-800"
              }`}
              to="/offers"
            >
              <FiGift aria-hidden="true" className="sm:hidden" />
              <span>Offers</span>
            </Link>
            <Link
              aria-current={location.pathname.startsWith("/messes") ? "page" : undefined}
              className={`min-h-11 rounded-lg px-2 py-3 text-sm font-bold transition sm:px-3 ${
                isHomePage
                  ? "text-white hover:bg-white/15"
                  : "text-slate-700 hover:bg-orange-50 hover:text-orange-800"
              }`}
              to="/messes"
            >
              Mess &amp; Tiffin
            </Link>
            {user && (
              <RoleNavigation
                pathname={location.pathname}
                role={user.role}
                variant={isHomePage ? "hero" : "default"}
              />
            )}
            <div className="relative hidden md:block">
              <button
                aria-expanded={helpOpen}
                className={`min-h-11 rounded-lg px-3 py-3 text-sm font-bold transition ${
                  isHomePage
                    ? "text-white hover:bg-white/15"
                    : "text-slate-700 hover:bg-orange-50"
                }`}
                onClick={() => setHelpOpen((open) => !open)}
                type="button"
              >
                Help
              </button>
              {helpOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
                  <p className="font-bold text-slate-950">How can we help?</p>
                  <p className="mt-1 text-sm leading-5 text-slate-600">Find a kitchen, manage your cart, or plan a campus meal.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold hover:bg-orange-50" onClick={() => setHelpOpen(false)} to="/cart">Cart</Link>
                    <Link className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold hover:bg-orange-50" onClick={() => setHelpOpen(false)} to="/schedule">Meal planner</Link>
                  </div>
                </div>
              )}
            </div>
            {user ? (
              <div className="flex items-center gap-1">
                <Link className={`hidden min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-bold sm:flex ${isHomePage ? "text-white hover:bg-white/15" : "text-slate-700 hover:bg-slate-100"}`} to={user.role === "CUSTOMER" ? "/rewards" : "/"}>
                  <FiUser aria-hidden="true" />
                  <span className="max-w-24 truncate">{user.name}</span>
                </Link>
                <Button className="hidden min-h-10 px-3 py-1 text-sm sm:inline-flex" onClick={logout}>Sign out</Button>
              </div>
            ) : (
              <Link aria-label="Sign in" className={`flex min-h-11 min-w-11 items-center justify-center rounded-lg px-2 text-sm font-bold ${isHomePage ? "text-white hover:bg-white/15" : "text-slate-700 hover:bg-slate-100"}`} to="/login">
                <FiUser aria-hidden="true" className="sm:hidden" />
                <span className="hidden sm:inline">Sign in</span>
              </Link>
            )}
            {groupSession?.active ? (
              <span
                aria-disabled="true"
                aria-label="Personal cart paused during group order"
                className={`relative flex min-h-11 min-w-11 cursor-not-allowed items-center justify-center rounded-lg px-2 opacity-50 ${isHomePage ? "text-white" : "text-slate-500"}`}
                title="Personal cart paused during group order"
              >
                <FiShoppingBag aria-hidden="true" className="text-xl" />
                <span className="ml-1 hidden text-sm font-bold sm:inline">Cart</span>
              </span>
            ) : (
              <Link aria-label={`Cart${cartCount ? `, ${cartCount} items` : ""}`} className={`relative flex min-h-11 min-w-11 items-center justify-center rounded-lg px-2 transition ${isHomePage ? "text-white hover:bg-white/15" : "text-slate-800 hover:bg-orange-50"}`} to="/cart">
                <FiShoppingBag aria-hidden="true" className="text-xl" />
                <span className="ml-1 hidden text-sm font-bold sm:inline">Cart</span>
                {cartCount > 0 && <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-700 px-1 text-[10px] font-bold text-white">{cartCount}</span>}
              </Link>
            )}
          </div>
        </nav>
      </header>
      <GroupSessionBanner />
      <Outlet
        context={{
          authChecked,
          selectedAddress: formatAddress(selectedAddress),
          openAddressPicker: () => setAddressPickerOpen(true),
        }}
      />
      <AddressDrawer
        addresses={addresses}
        onClose={closeAddressPicker}
        onSelect={setSelectedAddressId}
        open={addressPickerOpen}
        selectedAddressId={selectedAddress?.id ?? ""}
      />
      <ToastContainer autoClose={3500} position="bottom-right" />
    </div>
  );
}

function RequireRole({ role, authChecked }: { role: User["role"]; authChecked: boolean }) {
  const { user } = useSelector((state: RootState) => state.auth);
  if (!authChecked && !user) return <div className="mx-auto max-w-5xl px-4 py-10">Loading account…</div>;
  if (!user) return <Navigate replace to="/login" />;
  if (user.role !== role) return <Navigate replace to="/" />;
  return <Outlet />;
}

export function App() {
  const dispatch = useDispatch<AppDispatch>();
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient<{ user: User }>("/auth/me")
      .then(({ user: currentUser }) => {
        if (active) dispatch(setSession({ token: "cookie", user: currentUser }));
      })
      .catch((error: unknown) => {
        if (!active) return;
        if ((error as { status?: number }).status === 401) {
          dispatch(clearSession());
        }
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, [dispatch]);

  return (
    <GroupSessionProvider>
      <Routes>
      <Route element={<AppLayout authChecked={authChecked} />}>
        <Route index element={<HomePage />} />
        <Route path="offers" element={<Suspense fallback={<PageLoading />}><OffersPage /></Suspense>} />
        <Route path="messes" element={<Suspense fallback={<PageLoading />}><MessDiscoveryPage /></Suspense>} />
        <Route path="messes/checkout" element={<Suspense fallback={<PageLoading />}><MessCheckoutPage /></Suspense>} />
        <Route path="messes/subscriptions" element={<Suspense fallback={<PageLoading />}><MessSubscriptionsPage /></Suspense>} />
        <Route path="messes/orders" element={<Suspense fallback={<PageLoading />}><MessOrdersPage /></Suspense>} />
        <Route path="messes/orders/:orderId" element={<Suspense fallback={<PageLoading />}><MessOrdersPage /></Suspense>} />
        <Route path="messes/:messId" element={<Suspense fallback={<PageLoading />}><MessProfilePage /></Suspense>} />
        <Route path="login" element={<LoginPage />} />
        <Route path="signup" element={<SignupPage />} />
        <Route path="vendors/:vendorId" element={<VendorPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route element={<RequireRole authChecked={authChecked} role="CUSTOMER" />}>
          <Route path="join-group" element={<JoinGroupPage />} />
          <Route path="group-carts/:cartId" element={<GroupCartPage />} />
          <Route path="schedule" element={<SchedulePage />} />
          <Route path="schedule/:scheduleId" element={<SchedulePage />} />
          <Route path="rewards" element={<Suspense fallback={<PageLoading />}><RewardsPage /></Suspense>} />
        </Route>
        <Route element={<RequireRole authChecked={authChecked} role="PARTNER" />}>
          <Route path="partner/orders" element={<Suspense fallback={<PageLoading />}><PartnerOrdersPage /></Suspense>} />
          <Route path="partner/packaging" element={<Suspense fallback={<PageLoading />}><PartnerPackagingPage /></Suspense>} />
          <Route path="partner/menu" element={<PartnerMenuPage />} />
          <Route path="partner/schedule" element={<PartnerSchedulePage />} />
        </Route>
        <Route element={<RequireRole authChecked={authChecked} role="RIDER" />}>
          <Route path="rider/deliveries" element={<Suspense fallback={<PageLoading />}><RiderDeliveriesPage /></Suspense>} />
        </Route>
        <Route element={<RequireRole authChecked={authChecked} role="ADMIN" />}>
          <Route path="admin/partners" element={<Suspense fallback={<PageLoading />}><AdminPartnerVerificationPage /></Suspense>} />
          <Route path="admin/recycling-partners" element={<Suspense fallback={<PageLoading />}><AdminRecyclingPartnersPage /></Suspense>} />
        </Route>
        <Route path="*" element={<main className="mx-auto max-w-5xl px-4 py-10"><h1 className="text-2xl font-bold">Page not found</h1><Link className="mt-4 inline-block text-brand" to="/">Return home</Link></main>} />
      </Route>
      </Routes>
    </GroupSessionProvider>
  );
}
