import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { apiClient } from "../api/client";
import type { RootState, AppDispatch } from "../app/store";
import { addItem } from "../features/cart/cartSlice";
import { formatRupees } from "../lib/money";
import { Button, Card, EmptyState, Shimmer, TrustBadge } from "../components/ui";
import type { Vendor } from "./HomePage";

type MenuItem = {
  id: string;
  name: string;
  pricePaise: number;
  veg: boolean;
  slot: string | null;
  imageUrl: string | null;
};

type MenuResponse = { vendor: Vendor; items: MenuItem[] };

export function VendorPage() {
  const { vendorId } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const cartVendorId = useSelector((state: RootState) => state.cart.vendorId);
  const user = useSelector((state: RootState) => state.auth.user);
  const [data, setData] = useState<MenuResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [startingGroup, setStartingGroup] = useState(false);

  async function startGroupOrder() {
    if (!data) return;
    if (!user) {
      navigate("/login");
      return;
    }
    setStartingGroup(true);
    try {
      const created = await apiClient<{ id: string; code: string }>("/group-carts", {
        method: "POST",
        body: JSON.stringify({ vendorId: data.vendor.id }),
      });
      toast.success(`Group cart created! Invite code: ${created.code}`);
      navigate(`/group-carts/${created.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start group order.");
    } finally {
      setStartingGroup(false);
    }
  }

  useEffect(() => {
    if (!vendorId) return;
    let active = true;
    setLoading(true);
    apiClient<MenuResponse>(`/vendors/${encodeURIComponent(vendorId)}/menu`)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((error: unknown) => {
        if (active) toast.error(error instanceof Error ? error.message : "Could not load menu.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [vendorId]);

  function addToCart(item: MenuItem) {
    if (!data) return;
    if (cartVendorId && cartVendorId !== data.vendor.id) {
      toast.warn("Your cart has items from another vendor. Clear it before switching vendors.");
      return;
    }
    dispatch(
      addItem({
        menuItemId: item.id,
        vendorId: data.vendor.id,
        vendorName: data.vendor.name,
        name: item.name,
        pricePaise: item.pricePaise,
        qty: 1,
        veg: item.veg,
        imageUrl: item.imageUrl,
      }),
    );
    toast.success(`${item.name} added to cart.`);
  }

  if (loading) {
    return <div className="mx-auto max-w-4xl space-y-4 px-4 py-8"><Shimmer className="h-28" /><Shimmer className="h-36" /></div>;
  }
  if (!data) {
    return <div className="mx-auto max-w-4xl px-4 py-8"><EmptyState title="Menu unavailable" description="This vendor could not be loaded." /></div>;
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link className="text-sm font-semibold text-brand" to="/">← All vendors</Link>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">{data.vendor.type}</p>
          <h1 className="mt-1 text-3xl font-bold">{data.vendor.name}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {data.vendor.verified && <TrustBadge />}
          <Button
            className="bg-ink hover:bg-slate-800"
            disabled={startingGroup}
            onClick={() => void startGroupOrder()}
          >
            {startingGroup ? "Starting..." : "Start Group Order"}
          </Button>
        </div>
      </div>
      <div className="mt-6 space-y-3">
        {data.items.length === 0 ? (
          <EmptyState title="Menu is empty" description="Check back when the vendor has added available items." />
        ) : data.items.map((item) => (
          <Card key={item.id}>
            <div className="flex items-center justify-between gap-4">
              {item.imageUrl && (
                <img
                  alt={item.name}
                  className="h-20 w-20 shrink-0 rounded-lg object-cover sm:h-24 sm:w-24"
                  loading="lazy"
                  decoding="async"
                  src={item.imageUrl}
                />
              )}
              <div className="min-w-0">
                <p className={`text-xs font-semibold ${item.veg ? "text-green-700" : "text-red-700"}`}>
                  {item.veg ? "VEG" : "NON-VEG"}{item.slot ? ` · ${item.slot}` : ""}
                </p>
                <h2 className="mt-1 font-semibold">{item.name}</h2>
                <p className="mt-1 text-sm text-slate-700">{formatRupees(item.pricePaise)}</p>
              </div>
              <Button aria-label={`Add ${item.name} to cart`} onClick={() => addToCart(item)}>
                Add
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
