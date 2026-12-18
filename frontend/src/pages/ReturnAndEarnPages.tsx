import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { toast } from "react-toastify";
import { apiClient } from "../api/client";
import { Button, Card, EmptyState, Shimmer } from "../components/ui";
import { formatRupees } from "../lib/money";

type ReturnableContainer = {
  id: string;
  vendorName: string;
  packagingType: "REUSABLE_CONTAINER" | "APPROVED_RECYCLABLE";
  status: string;
  reusable: boolean;
  qrPayload: string;
};
type RewardResponse = {
  balancePoints: number;
  discountValuePaise: number;
  pointsPerVerifiedReturn: number;
  entries: Array<{ id: string; points: number; reason: string; createdAt: string }>;
};
type RiderDelivery = {
  id: string;
  status: "ASSIGNED" | "PICKED_UP";
  order: { id: string; status: string; totalPaise: number; vendorName: string };
};

function QrScanner({ onDecode }: { onDecode: (value: string) => void }) {
  const callbackRef = useRef(onDecode);
  useEffect(() => {
    callbackRef.current = onDecode;
  }, [onDecode]);

  useEffect(() => {
    let active = true;
    let scanner: import("html5-qrcode").Html5QrcodeScanner | null = null;
    void import("html5-qrcode")
      .then(({ Html5QrcodeScanner }) => {
        if (!active) return;
        scanner = new Html5QrcodeScanner(
          "return-qr-reader",
          { fps: 10, qrbox: { width: 220, height: 220 } },
          false,
        );
        scanner.render((decodedText) => callbackRef.current(decodedText), () => undefined);
      })
      .catch((error: unknown) => {
        toast.error(error instanceof Error ? error.message : "Could not load the QR scanner.");
      });
    return () => {
      active = false;
      if (scanner) {
        void scanner.clear().catch((error: unknown) => {
          toast.error(error instanceof Error ? error.message : "Could not stop the QR scanner.");
        });
      }
    };
  }, []);

  return <div id="return-qr-reader" />;
}

export function RewardsPage() {
  const [containers, setContainers] = useState<Array<ReturnableContainer & { qrImage: string }>>([]);
  const [rewards, setRewards] = useState<RewardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [containerResponse, rewardResponse] = await Promise.all([
      apiClient<{ containers: ReturnableContainer[] }>("/containers/returnable"),
      apiClient<RewardResponse>("/rewards"),
    ]);
    const withQr = await Promise.all(containerResponse.containers.map(async (container) => ({
      ...container,
      qrImage: await QRCode.toDataURL(container.qrPayload, { width: 220, margin: 1 }),
    })));
    setContainers(withQr);
    setRewards(rewardResponse);
  }, []);

  useEffect(() => {
    let active = true;
    load()
      .catch((error: unknown) => {
        if (active) toast.error(error instanceof Error ? error.message : "Could not load Return and Earn.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load]);

  if (loading) {
    return <main className="mx-auto max-w-4xl space-y-4 px-4 py-8"><Shimmer className="h-28" /><Shimmer className="h-40" /></main>;
  }

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Return &amp; Earn</h1>
          <p className="mt-1 text-slate-600">Show a return QR to your rider during a later delivery.</p>
        </div>
        <Button className="bg-white text-ink ring-1 ring-slate-300 hover:bg-slate-50" onClick={() => void load()}>
          Refresh
        </Button>
      </header>

      <Card>
        <p className="text-sm font-semibold text-slate-600">Your reward balance</p>
        <p className="mt-1 text-3xl font-extrabold">{rewards?.balancePoints ?? 0} points</p>
        <p className="mt-1 text-sm text-slate-600">
          Equivalent reward value: {formatRupees(rewards?.discountValuePaise ?? 0)} · {rewards?.pointsPerVerifiedReturn ?? 10} points per verified return
        </p>
      </Card>

      <section>
        <h2 className="mb-3 text-xl font-bold">Containers ready to return</h2>
        {containers.length === 0 ? (
          <EmptyState title="No returnable packaging yet" description="Eligible packaging appears here after its delivery is complete." />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {containers.map((container) => (
              <Card key={container.id}>
                <h3 className="font-semibold">{container.vendorName}</h3>
                <p className="mt-1 text-sm text-slate-600">
                  {container.reusable ? "Reusable container" : "Approved recyclable packaging"}
                </p>
                <img alt={`Return QR for ${container.vendorName}`} className="mx-auto mt-3 h-48 w-48" src={container.qrImage} />
                <p className="text-center text-xs text-slate-500">One-time return QR · show during a later delivery</p>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Card>
        <h2 className="text-lg font-bold">Reward history</h2>
        {rewards?.entries.length ? (
          <ul className="mt-3 divide-y divide-slate-100">
            {rewards.entries.map((entry) => (
              <li className="flex flex-wrap justify-between gap-2 py-2 text-sm" key={entry.id}>
                <span>{entry.reason}</span>
                <span className="font-semibold text-emerald-700">+{entry.points} points</span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-slate-600">Verified returns will appear here.</p>}
      </Card>
    </main>
  );
}

export function RiderDeliveriesPage() {
  const [deliveries, setDeliveries] = useState<RiderDelivery[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [manualQr, setManualQr] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const scanInFlight = useRef(false);
  const selected = deliveries.find((delivery) => delivery.id === selectedId);

  const loadDeliveries = useCallback(async () => {
    const response = await apiClient<{ deliveries: RiderDelivery[] }>("/rider/deliveries");
    setDeliveries(response.deliveries);
    setSelectedId((current) => response.deliveries.some((delivery) => delivery.id === current)
      ? current
      : response.deliveries[0]?.id ?? "");
  }, []);

  useEffect(() => {
    let active = true;
    loadDeliveries()
      .catch((error: unknown) => {
        if (active) toast.error(error instanceof Error ? error.message : "Could not load rider deliveries.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadDeliveries]);

  const verifyQr = useCallback(async (qrToken: string) => {
    if (!selected || selected.status !== "PICKED_UP" || scanInFlight.current) return;
    scanInFlight.current = true;
    setBusy(true);
    try {
      const result = await apiClient<{ containerReturn: { pointsAwarded: number } }>(
        "/container-returns/verify",
        {
          method: "POST",
          body: JSON.stringify({ qrToken: qrToken.trim(), deliveryId: selected.id }),
        },
      );
      setManualQr("");
      toast.success(`Return verified. ${result.containerReturn.pointsAwarded} points awarded.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not verify this return QR.");
    } finally {
      scanInFlight.current = false;
      setBusy(false);
    }
  }, [selected]);

  async function updateDelivery(status: "PICKED_UP" | "DELIVERED") {
    if (!selected) return;
    setBusy(true);
    try {
      await apiClient(`/rider/deliveries/${encodeURIComponent(selected.id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadDeliveries();
      toast.success(status === "PICKED_UP" ? "Delivery picked up. You can scan returns." : "Delivery marked delivered.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update delivery.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <main className="mx-auto max-w-4xl space-y-4 px-4 py-8"><Shimmer className="h-24" /><Shimmer className="h-40" /></main>;
  }

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-8">
      <header>
        <h1 className="text-3xl font-bold">Rider deliveries</h1>
        <p className="mt-1 text-slate-600">Update your simulated delivery and scan eligible return QR codes.</p>
      </header>
      {deliveries.length === 0 ? (
        <EmptyState title="No assigned deliveries" description="Partner-assigned deliveries will appear here." />
      ) : (
        <>
          <Card>
            <label className="block text-sm font-medium" htmlFor="active-delivery">Active delivery</label>
            <select
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"
              id="active-delivery"
              onChange={(event) => setSelectedId(event.target.value)}
              value={selectedId}
            >
              {deliveries.map((delivery) => (
                <option key={delivery.id} value={delivery.id}>
                  {delivery.order.vendorName} · {delivery.status} · {delivery.id.slice(0, 8)}
                </option>
              ))}
            </select>
            {selected && (
              <div className="mt-4 flex flex-wrap gap-2">
                {selected.status === "ASSIGNED" && (
                  <Button disabled={busy} onClick={() => void updateDelivery("PICKED_UP")}>Mark picked up</Button>
                )}
                {selected.status === "PICKED_UP" && (
                  <Button disabled={busy} onClick={() => void updateDelivery("DELIVERED")}>Mark delivered</Button>
                )}
              </div>
            )}
          </Card>

          {selected?.status === "PICKED_UP" && (
            <Card>
              <h2 className="text-lg font-bold">Scan a return</h2>
              <p className="mt-1 text-sm text-slate-600">Scan the customer’s QR or enter its code manually.</p>
              <div className="mt-4 max-w-sm"><QrScanner onDecode={(value) => void verifyQr(value)} /></div>
              <form className="mt-4 flex flex-wrap gap-2" onSubmit={(event) => {
                event.preventDefault();
                void verifyQr(manualQr);
              }}>
                <label className="sr-only" htmlFor="manual-return-qr">Return QR code</label>
                <input
                  className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 px-3"
                  id="manual-return-qr"
                  onChange={(event) => setManualQr(event.target.value)}
                  placeholder="QR token"
                  value={manualQr}
                />
                <Button disabled={busy || !manualQr.trim()}>Verify return</Button>
              </form>
            </Card>
          )}
        </>
      )}
    </main>
  );
}
