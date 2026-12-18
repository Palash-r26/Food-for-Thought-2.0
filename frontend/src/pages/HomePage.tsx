import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { apiClient } from "../api/client";
import { Button, Card, EmptyState, Shimmer, TrustBadge } from "../components/ui";

export type Vendor = {
  id: string;
  name: string;
  type: "RESTAURANT" | "MESS" | "TIFFIN";
  verified: boolean;
};

type VendorResponse = { vendors: Vendor[] };

export function HomePage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (type) params.set("type", type);
    const suffix = params.size ? `?${params.toString()}` : "";
    setLoading(true);
    apiClient<VendorResponse>(`/vendors${suffix}`)
      .then((response) => {
        if (active) setVendors(response.vendors);
      })
      .catch((error: unknown) => {
        if (active) toast.error(error instanceof Error ? error.message : "Could not load vendors.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, type]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <section className="rounded-2xl bg-orange-50 px-6 py-8 sm:px-10">
        <p className="text-sm font-bold uppercase tracking-wide text-orange-800">
          Food for Thought
        </p>
        <h1 className="mt-2 max-w-2xl text-3xl font-bold sm:text-4xl">
          Good meals, better plans, together.
        </h1>
        <p className="mt-3 max-w-xl text-slate-700">
          Discover campus-friendly meals, organize a shared order, or plan your meals ahead.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link to="/schedule"><Button>Plan meals</Button></Link>
          <Link to="/cart" className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 font-semibold">
            View cart
          </Link>
        </div>
      </section>

      <section className="mt-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold">Find your next meal</h2>
            <p className="mt-1 text-sm text-slate-600">Browse restaurants, messes and tiffin partners.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="vendor-search">Search vendors</label>
            <input
              className="min-h-11 rounded-lg border border-slate-300 px-3"
              id="vendor-search"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search vendors"
              value={query}
            />
            <label className="sr-only" htmlFor="vendor-type">Vendor type</label>
            <select
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-3"
              id="vendor-type"
              onChange={(event) => setType(event.target.value)}
              value={type}
            >
              <option value="">All vendors</option>
              <option value="RESTAURANT">Restaurants</option>
              <option value="MESS">Mess</option>
              <option value="TIFFIN">Tiffin</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <Shimmer className="h-36" key={index} />
            ))}
          </div>
        ) : vendors.length === 0 ? (
          <div className="mt-5"><EmptyState title="No vendors found" description="Try another search or category." /></div>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {vendors.map((vendor) => (
              <Card key={vendor.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{vendor.type}</p>
                    <h3 className="mt-2 text-lg font-bold">{vendor.name}</h3>
                  </div>
                  {vendor.verified && <TrustBadge />}
                </div>
                <Link
                  className="mt-5 inline-flex min-h-11 items-center font-semibold text-brand hover:text-orange-700"
                  to={`/vendors/${vendor.id}`}
                >
                  Browse menu <span aria-hidden="true" className="ml-1">→</span>
                </Link>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
