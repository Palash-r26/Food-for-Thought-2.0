import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useGroupSession } from "../features/group-session/GroupSessionContext";
import { formatRupees } from "../lib/money";

export function GroupSessionBanner() {
  const { session, cart, exitSession } = useGroupSession();
  const { pathname } = useLocation();
  const [bump, setBump] = useState(false);
  const isHomePage = pathname === "/";

  const totalQty = cart?.items.reduce((sum, item) => sum + item.qty, 0) ?? 0;

  useEffect(() => {
    if (totalQty === 0) return;
    setBump(true);
    const timer = window.setTimeout(() => setBump(false), 350);
    return () => window.clearTimeout(timer);
  }, [totalQty]);

  if (!session?.active) return null;

  const status = cart?.status ?? "OPEN";
  const statusStyles =
    status === "OPEN"
      ? "bg-emerald-700 text-white"
      : status === "LOCKED" || status === "PAYING"
        ? "bg-amber-600 text-white"
        : "bg-slate-700 text-white";

  return (
    <div
      aria-live="polite"
      className={`fixed inset-x-0 bottom-0 z-40 shadow-lg md:sticky ${
        isHomePage ? "md:top-0" : "md:top-[73px]"
      } ${statusStyles}`}
      role="region"
      aria-label="Active group order session"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm">
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold">
            Group Session: {cart?.name ?? "Group Order"} · {cart?.vendorName ?? "Kitchen"}
          </p>
          <p className="text-xs opacity-95">
            {cart?.members.length ?? 1} members ·{" "}
            <span
              className={`inline-block font-bold transition-transform duration-300 ${
                bump ? "scale-125" : "scale-100"
              }`}
            >
              {totalQty} items · {formatRupees(cart?.totalPaise ?? 0)}
            </span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-slate-900 shadow-sm hover:bg-slate-100"
            to={`/group-carts/${session.groupOrderId}`}
          >
            View group cart
          </Link>
          <button
            className="rounded-lg border border-white/60 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/15"
            onClick={() => exitSession()}
            type="button"
          >
            Exit session
          </button>
        </div>
      </div>
    </div>
  );
}
