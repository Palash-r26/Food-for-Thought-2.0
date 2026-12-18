import { useEffect, useMemo, useRef, useState } from "react";
import { FiMapPin, FiSearch, FiX } from "react-icons/fi";
import type { Address } from "../features/auth/authSlice";

type AddressDrawerProps = {
  open: boolean;
  addresses: Address[];
  selectedAddressId: string;
  onSelect: (addressId: string) => void;
  onClose: () => void;
};

export function AddressDrawer({
  open,
  addresses,
  selectedAddressId,
  onSelect,
  onClose,
}: AddressDrawerProps) {
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const visibleAddresses = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return addresses;
    return addresses.filter((address) =>
      `${address.label} ${address.line1} ${address.city} ${address.pincode}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [addresses, query]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    searchRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, open]);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40">
      <button
        aria-label="Close address picker"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
        tabIndex={-1}
        type="button"
      />
      <aside
        aria-labelledby="address-picker-title"
        aria-modal="true"
        className="relative flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
        role="dialog"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-700">Delivery location</p>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-950" id="address-picker-title">
              Choose your address
            </h2>
          </div>
          <button
            aria-label="Close address picker"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 transition hover:bg-slate-200"
            onClick={onClose}
            type="button"
          >
            <FiX aria-hidden="true" />
          </button>
        </header>

        <div className="border-b border-slate-100 px-6 py-5">
          <label className="sr-only" htmlFor="address-search">Search saved addresses</label>
          <div className="flex min-h-12 items-center gap-3 rounded-xl border border-slate-300 px-4 focus-within:border-orange-600 focus-within:ring-2 focus-within:ring-orange-100">
            <FiSearch aria-hidden="true" className="shrink-0 text-slate-500" />
            <input
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
              id="address-search"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search area, street, or saved address"
              ref={searchRef}
              value={query}
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">
              {addresses.some((address) => address.label !== "Campus area")
                ? "Saved addresses"
                : "Campus areas"}
            </h3>
            <span className="text-xs text-slate-500">{visibleAddresses.length} available</span>
          </div>
          {visibleAddresses.length ? (
            <ul className="mt-3 divide-y divide-slate-100">
              {visibleAddresses.map((address) => {
                const selected = address.id === selectedAddressId;
                return (
                  <li key={address.id}>
                    <button
                      aria-pressed={selected}
                      className={`flex w-full items-start gap-4 rounded-xl px-3 py-4 text-left transition ${
                        selected ? "bg-orange-50" : "hover:bg-slate-50"
                      }`}
                      onClick={() => {
                        onSelect(address.id);
                        onClose();
                      }}
                      type="button"
                    >
                      <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                        selected ? "bg-orange-600 text-white" : "bg-slate-100 text-slate-600"
                      }`}>
                        <FiMapPin aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 font-bold text-slate-950">
                          {address.label}
                          {selected && <span className="text-xs font-semibold text-orange-700">Selected</span>}
                        </span>
                        <span className="mt-1 block text-sm leading-5 text-slate-600">
                          {address.line1}, {address.city} {address.pincode}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-6 rounded-xl bg-slate-50 p-5 text-sm text-slate-600">
              No saved address matches “{query}”. Try another area or street.
            </p>
          )}
          <p className="mt-5 text-xs leading-5 text-slate-500">
            Your saved address is shown here. Delivery availability is confirmed by the selected kitchen.
          </p>
        </div>
      </aside>
    </div>
  );
}
