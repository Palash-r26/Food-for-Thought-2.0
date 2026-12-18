import { useEffect, useState } from "react";
import { Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { ToastContainer, toast } from "react-toastify";
import { apiClient } from "./api/client";
import type { AppDispatch, RootState } from "./app/store";
import { Button } from "./components/ui";
import { clearSession, setSession, type User } from "./features/auth/authSlice";
import { HomePage } from "./pages/HomePage";
import { LoginPage, SignupPage } from "./pages/AuthPages";
import { VendorPage } from "./pages/VendorPage";
import { CartPage } from "./pages/CartPage";
import { GroupCartPage, JoinGroupPage } from "./pages/GroupCartPage";
import { PartnerSchedulePage, SchedulePage } from "./pages/SchedulePage";
import { PartnerMenuPage } from "./pages/PartnerMenuPage";

function AppLayout({ authChecked }: { authChecked: boolean }) {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useSelector((state: RootState) => state.auth);
  const isHome = location.pathname === "/";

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

  return (
    <div className="min-h-screen bg-slate-50 text-ink">
      {!isHome && (
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
          <nav className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-4" aria-label="Main navigation">
            <Link className="flex shrink-0 items-center gap-2 text-lg font-extrabold text-[#FF5200]" to="/">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF5200] text-white">
                <svg aria-hidden="true" className="h-5 w-5 fill-current" viewBox="0 0 24 24">
                  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z" />
                </svg>
              </span>
              <span>Swiggy</span>
            </Link>
            <div className="flex items-center gap-2 overflow-x-auto text-sm">
              <Link className="min-h-11 whitespace-nowrap px-2 py-3 font-medium hover:text-brand" to="/">Discover</Link>
              <Link className="min-h-11 whitespace-nowrap px-2 py-3 font-medium hover:text-brand" to="/cart">Cart</Link>
              {user?.role === "CUSTOMER" && (
                <>
                  <Link className="min-h-11 whitespace-nowrap px-2 py-3 font-medium hover:text-brand" to="/join-group">Join group</Link>
                  <Link className="min-h-11 whitespace-nowrap px-2 py-3 font-medium hover:text-brand" to="/schedule">Meal planner</Link>
                </>
              )}
              {user?.role === "PARTNER" && (
                <>
                  <Link className="min-h-11 whitespace-nowrap px-2 py-3 font-medium hover:text-brand" to="/partner/menu">Manage menu</Link>
                  <Link className="min-h-11 whitespace-nowrap px-2 py-3 font-medium hover:text-brand" to="/partner/schedule">Upcoming schedule</Link>
                </>
              )}
              {user ? (
                <>
                  <span className="hidden max-w-36 truncate text-slate-600 sm:inline">Hi, {user.name}</span>
                  <Button className="min-h-10 px-3 py-1 text-sm" onClick={logout}>Sign out</Button>
                </>
              ) : (
                <>
                  <Link className="min-h-11 whitespace-nowrap px-2 py-3 font-medium hover:text-brand" to="/login">Sign in</Link>
                  <Link className="min-h-11 whitespace-nowrap px-2 py-3 font-medium hover:text-brand" to="/signup">Sign up</Link>
                </>
              )}
            </div>
          </nav>
        </header>
      )}
      <Outlet context={{ authChecked }} />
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
    <Routes>
      <Route element={<AppLayout authChecked={authChecked} />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="signup" element={<SignupPage />} />
        <Route path="vendors/:vendorId" element={<VendorPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route element={<RequireRole authChecked={authChecked} role="CUSTOMER" />}>
          <Route path="join-group" element={<JoinGroupPage />} />
          <Route path="group-carts/:cartId" element={<GroupCartPage />} />
          <Route path="schedule" element={<SchedulePage />} />
          <Route path="schedule/:scheduleId" element={<SchedulePage />} />
        </Route>
        <Route element={<RequireRole authChecked={authChecked} role="PARTNER" />}>
          <Route path="partner/menu" element={<PartnerMenuPage />} />
          <Route path="partner/schedule" element={<PartnerSchedulePage />} />
        </Route>
        <Route path="*" element={<main className="mx-auto max-w-5xl px-4 py-10"><h1 className="text-2xl font-bold">Page not found</h1><Link className="mt-4 inline-block text-brand" to="/">Return home</Link></main>} />
      </Route>
    </Routes>
  );
}
