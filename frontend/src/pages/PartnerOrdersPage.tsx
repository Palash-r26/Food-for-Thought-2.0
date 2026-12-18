import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { apiClient } from "../api/client";
import { Button, Card, EmptyState, Shimmer } from "../components/ui";
import { formatRupees } from "../lib/money";

type OrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "PREPARING"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";
type PackagingType = "REUSABLE_CONTAINER" | "APPROVED_RECYCLABLE";
type PartnerOrder = {
  id: string;
  status: OrderStatus;
  totalPaise: number;
  createdAt: string;
  items: Array<{ id: string; name: string; quantity: number; unitPricePaise: number }>;
  delivery: { id: string; status: string; riderName: string | null } | null;
};
type PackagingDraft = { packagingType: PackagingType; quantity: number };

const nextOrderAction: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  PLACED: { status: "ACCEPTED", label: "Accept order" },
  ACCEPTED: { status: "PREPARING", label: "Start preparing" },
};

const statusLabel: Record<OrderStatus, string> = {
  PLACED: "Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export function PartnerOrdersPage() {
  const [orders, setOrders] = useState<PartnerOrder[]>([]);
  const [packagingDrafts, setPackagingDrafts] = useState<Record<string, PackagingDraft>>({});
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    const response = await apiClient<{ orders: PartnerOrder[] }>("/partner/orders");
    setOrders(response.orders);
  }, []);

  useEffect(() => {
    let active = true;
    loadOrders()
      .catch((error: unknown) => {
        if (active) toast.error(error instanceof Error ? error.message : "Could not load partner orders.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadOrders]);

  async function updateStatus(order: PartnerOrder, status: OrderStatus) {
    setBusyOrderId(order.id);
    try {
      await apiClient(`/partner/orders/${encodeURIComponent(order.id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadOrders();
      toast.success(`Order ${statusLabel[status].toLowerCase()}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update order status.");
    } finally {
      setBusyOrderId(null);
    }
  }

  async function assignDelivery(order: PartnerOrder) {
    setBusyOrderId(order.id);
    try {
      const result = await apiClient<{ delivery: { rider: { name: string } } }>(
        `/orders/${encodeURIComponent(order.id)}/assign-delivery`,
        { method: "POST" },
      );
      await loadOrders();
      toast.success(`Simulated rider ${result.delivery.rider.name} assigned.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not assign a simulated rider.");
    } finally {
      setBusyOrderId(null);
    }
  }

  async function issuePackaging(order: PartnerOrder) {
    const draft = packagingDrafts[order.id] ?? {
      packagingType: "REUSABLE_CONTAINER",
      quantity: 1,
    };
    setBusyOrderId(order.id);
    try {
      const result = await apiClient<{ issuedCount: number }>(
        `/orders/${encodeURIComponent(order.id)}/containers`,
        {
          method: "POST",
          body: JSON.stringify(draft),
        },
      );
      toast.success(`${result.issuedCount} returnable package${result.issuedCount === 1 ? "" : "s"} issued.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not issue returnable packaging.");
    } finally {
      setBusyOrderId(null);
    }
  }

  function updatePackagingDraft(orderId: string, patch: Partial<PackagingDraft>) {
    setPackagingDrafts((current) => ({
      ...current,
      [orderId]: {
        ...(current[orderId] ?? { packagingType: "REUSABLE_CONTAINER", quantity: 1 }),
        ...patch,
      },
    }));
  }

  if (loading) {
    return <main className="mx-auto max-w-5xl space-y-4 px-4 py-8"><Shimmer className="h-24" /><Shimmer className="h-48" /></main>;
  }

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Partner orders</h1>
          <p className="mt-1 text-slate-600">Manage paid orders and simulated deliveries for your business.</p>
        </div>
        <Button className="bg-white text-ink ring-1 ring-slate-300 hover:bg-slate-50" onClick={() => void loadOrders()}>
          Refresh
        </Button>
      </header>

      {orders.length === 0 ? (
        <EmptyState title="No paid orders yet" description="New paid orders for your business will appear here." />
      ) : orders.map((order) => {
        const action = nextOrderAction[order.status];
        const draft = packagingDrafts[order.id] ?? {
          packagingType: "REUSABLE_CONTAINER" as const,
          quantity: 1,
        };
        const busy = busyOrderId === order.id;
        return (
          <Card key={order.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-bold">Order {order.id.slice(0, 8)}</h2>
                <p className="mt-1 text-sm text-slate-600">{new Date(order.createdAt).toLocaleString("en-IN")}</p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold">{statusLabel[order.status]}</span>
            </div>

            <ul className="mt-4 divide-y divide-slate-100">
              {order.items.map((item) => (
                <li className="flex justify-between gap-3 py-2 text-sm" key={item.id}>
                  <span>{item.quantity} × {item.name}</span>
                  <span>{formatRupees(item.unitPricePaise * item.quantity)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 border-t border-slate-200 pt-3 text-right font-bold">
              Total <span className="ml-2">{formatRupees(order.totalPaise)}</span>
            </p>

            {order.delivery && (
              <p className="mt-3 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
                Simulated delivery: {order.delivery.riderName ?? "Rider assigned"} · {order.delivery.status}
              </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {action && (
                <Button disabled={busy} onClick={() => void updateStatus(order, action.status)}>
                  {action.label}
                </Button>
              )}
              {order.status === "PREPARING" && (
                <>
                  <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-2">
                    <label className="sr-only" htmlFor={`packaging-${order.id}`}>Returnable packaging type</label>
                    <select
                      className="min-h-11 rounded-lg border border-slate-300 bg-white px-2 text-sm"
                      id={`packaging-${order.id}`}
                      onChange={(event) => updatePackagingDraft(order.id, { packagingType: event.target.value as PackagingType })}
                      value={draft.packagingType}
                    >
                      <option value="REUSABLE_CONTAINER">Reusable container</option>
                      <option value="APPROVED_RECYCLABLE">Approved recyclable</option>
                    </select>
                    <label className="sr-only" htmlFor={`quantity-${order.id}`}>Packaging quantity</label>
                    <input
                      className="min-h-11 w-20 rounded-lg border border-slate-300 px-2"
                      id={`quantity-${order.id}`}
                      max={10}
                      min={1}
                      onChange={(event) => updatePackagingDraft(order.id, { quantity: Number(event.target.value) })}
                      type="number"
                      value={draft.quantity}
                    />
                    <Button disabled={busy || draft.quantity < 1 || draft.quantity > 10} onClick={() => void issuePackaging(order)}>
                      Issue packaging
                    </Button>
                  </div>
                  <Button className="bg-slate-800 hover:bg-slate-900" disabled={busy} onClick={() => void assignDelivery(order)}>
                    Assign simulated rider
                  </Button>
                </>
              )}
            </div>
          </Card>
        );
      })}
    </main>
  );
}
