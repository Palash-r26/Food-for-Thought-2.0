import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "react-toastify";
import { apiClient } from "../api/client";
import { Button, Card, EmptyState, Shimmer } from "../components/ui";

type PartnerReview = {
  id: string;
  name: string;
  type: "MESS" | "TIFFIN";
  fssaiNo: string | null;
  verificationDocumentRef: string | null;
  owner: { name: string };
};
type ReviewChecks = { businessChecked: boolean; foodSafetyChecked: boolean };

export function AdminPartnerVerificationPage() {
  const [vendors, setVendors] = useState<PartnerReview[]>([]);
  const [checks, setChecks] = useState<Record<string, ReviewChecks>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const response = await apiClient<{ vendors: PartnerReview[] }>("/admin/partners");
    setVendors(response.vendors);
  }, []);

  useEffect(() => {
    let active = true;
    load()
      .catch((error: unknown) => {
        if (active) toast.error(error instanceof Error ? error.message : "Could not load partner reviews.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load]);

  function updateCheck(vendorId: string, key: keyof ReviewChecks, value: boolean) {
    setChecks((current) => ({
      ...current,
      [vendorId]: {
        ...(current[vendorId] ?? { businessChecked: false, foodSafetyChecked: false }),
        [key]: value,
      },
    }));
  }

  async function submitReview(event: FormEvent<HTMLFormElement>, vendor: PartnerReview) {
    event.preventDefault();
    const review = checks[vendor.id] ?? { businessChecked: false, foodSafetyChecked: false };
    setBusyId(vendor.id);
    try {
      const result = await apiClient<{ vendor: { verified: boolean } }>(
        `/admin/partners/${encodeURIComponent(vendor.id)}/verify`,
        { method: "POST", body: JSON.stringify(review) },
      );
      await load();
      toast.success(result.vendor.verified
        ? "Partner verified. The trust badge is now active."
        : "Review saved. Both checks must pass before a trust badge is granted.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save this partner review.");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return <main className="mx-auto max-w-4xl space-y-4 px-4 py-8"><Shimmer className="h-24" /><Shimmer className="h-40" /></main>;
  }

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-8">
      <header>
        <h1 className="text-3xl font-bold">Partner verification</h1>
        <p className="mt-1 text-slate-600">Review the business details and food-safety document before granting a trust badge.</p>
      </header>
      {vendors.length === 0 ? (
        <EmptyState title="No partners awaiting review" description="New mess and tiffin profiles will appear here." />
      ) : vendors.map((vendor) => {
        const review = checks[vendor.id] ?? { businessChecked: false, foodSafetyChecked: false };
        return (
          <Card key={vendor.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{vendor.name}</h2>
                <p className="text-sm text-slate-600">{vendor.type === "MESS" ? "Mess" : "Tiffin provider"} · {vendor.owner.name}</p>
              </div>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900">Needs review</span>
            </div>
            <dl className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-semibold">FSSAI number</dt>
                <dd className="mt-1 break-all text-slate-700">{vendor.fssaiNo || "Not provided"}</dd>
              </div>
              <div>
                <dt className="font-semibold">Food-safety document reference</dt>
                <dd className="mt-1 break-all text-slate-700">{vendor.verificationDocumentRef || "Not provided"}</dd>
              </div>
            </dl>
            <form className="mt-4 space-y-3" onSubmit={(event) => void submitReview(event, vendor)}>
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  checked={review.businessChecked}
                  onChange={(event) => updateCheck(vendor.id, "businessChecked", event.target.checked)}
                  type="checkbox"
                />
                Business details checked
              </label>
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  checked={review.foodSafetyChecked}
                  onChange={(event) => updateCheck(vendor.id, "foodSafetyChecked", event.target.checked)}
                  type="checkbox"
                />
                Food-safety details checked
              </label>
              <Button disabled={busyId === vendor.id}>
                {busyId === vendor.id ? "Saving review…" : "Save review"}
              </Button>
            </form>
          </Card>
        );
      })}
    </main>
  );
}
