import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiChevronDown } from "react-icons/fi";
import type { User } from "../features/auth/authSlice";

type RoleNavigationProps = {
  role: User["role"];
  pathname: string;
  variant?: "default" | "hero";
};

const linksByRole: Record<User["role"], Array<{ to: string; label: string }>> = {
  CUSTOMER: [
    { to: "/messes", label: "Mess & Tiffin" },
    { to: "/messes/subscriptions", label: "Subscriptions" },
    { to: "/messes/orders", label: "Mess Orders" },
    { to: "/join-group", label: "Group order" },
    { to: "/schedule", label: "Meal planner" },
    { to: "/rewards", label: "Returns" },
  ],
  PARTNER: [
    { to: "/partner/orders", label: "Orders" },
    { to: "/partner/packaging", label: "Packaging" },
    { to: "/partner/menu", label: "Menu" },
    { to: "/partner/schedule", label: "Schedule" },
  ],
  RIDER: [{ to: "/rider/deliveries", label: "Deliveries" }],
  ADMIN: [
    { to: "/admin/partners", label: "Review" },
    { to: "/admin/recycling-partners", label: "Recyclers" },
  ],
};

export function RoleNavigation({ role, pathname, variant = "default" }: RoleNavigationProps) {
  const [open, setOpen] = useState(false);
  const links = linksByRole[role];
  const isHero = variant === "hero";

  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  return (
    <>
      <div className="hidden items-center gap-1 2xl:flex">
        {links.map(({ to, label }) => (
          <Link
            aria-current={pathname === to ? "page" : undefined}
            className={`min-h-11 rounded-lg px-3 py-3 text-sm font-bold transition ${
              isHero
                ? "text-white hover:bg-white/15"
                : `hover:bg-orange-50 hover:text-orange-800 ${
                    pathname === to ? "text-orange-800" : "text-slate-700"
                  }`
            }`}
            key={to}
            to={to}
          >
            {label}
          </Link>
        ))}
      </div>
      <div className="relative 2xl:hidden">
        <button
          aria-controls={open ? "account-navigation-menu" : undefined}
          aria-expanded={open}
          className={`inline-flex min-h-11 items-center gap-1 rounded-lg px-3 py-3 text-sm font-bold transition ${
            isHero
              ? "text-white hover:bg-white/15"
              : "text-slate-700 hover:bg-orange-50 hover:text-orange-800"
          }`}
          onClick={() => setOpen((current) => !current)}
          type="button"
        >
          <span>More</span>
          <FiChevronDown aria-hidden="true" />
        </button>
        {open && (
          <nav
            aria-label="Account navigation"
            className="absolute right-0 top-full z-40 mt-2 flex w-56 flex-col rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
            id="account-navigation-menu"
          >
            {links.map(({ to, label }) => (
              <Link
                aria-current={pathname === to ? "page" : undefined}
                className={`rounded-xl px-4 py-3 text-sm font-semibold transition hover:bg-orange-50 hover:text-orange-800 ${
                  pathname === to ? "bg-orange-50 text-orange-800" : "text-slate-700"
                }`}
                key={to}
                onClick={() => setOpen(false)}
                to={to}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </>
  );
}
