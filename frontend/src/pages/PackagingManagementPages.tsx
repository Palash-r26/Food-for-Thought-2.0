import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "react-toastify";
import { apiClient } from "../api/client";
import { Button, Card, EmptyState, Shimmer } from "../components/ui";

type Container = {
  id: string;
  packagingType: "REUSABLE_CONTAINER" | "APPROVED_RECYCLABLE" | null;
  status: "RETURNED" | "SANITIZING";
};
type RecyclingPartner = { id: string; name: string };
type AdminRecyclingPartner = RecyclingPartner & {
  authorized: boolean;
  createdAt: string;
};

export function PartnerPackagingPage() {
  const [containers, setContainers] = useState<Container[]>([]);
  const [recyclers, setRecyclers] = useState<RecyclingPartner[]>([]);
  const [selectedRecycler, setSelectedRecycler] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [containerResponse, recyclerResponse] = await Promise.all([
      apiClient<{ containers: Container[] }>("/partner/containers"),
      apiClient<{ recyclingPartners: RecyclingPartner[] }>("/partner/recycling-partners"),
    ]);
    setContainers(containerResponse.containers);
    setRecyclers(recyclerResponse.recyclingPartners);
  }, []);

  useEffect(() => {
    let active = true;
    load()
      .catch((error: unknown) => {
        if (active) toast.error(error instanceof Error ? error.message : "Could not load returned packaging.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load]);

  async function updateStatus(container: Container, status: "SANITIZING" | "REUSABLE" | "RECYCLED") {
    const recyclingPartnerId = status === "RECYCLED" ? selectedRecycler[container.id] : undefined;
    if (status === "RECYCLED" && !recyclingPartnerId) {
      toast.error("Choose an authorized recycling partner first.");
      return;
    }
    setBusyId(container.id);
    try {
      await apiClient(`/containers/${encodeURIComponent(container.id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, recyclingPartnerId }),
      });
      await load();
      toast.success(status === "RECYCLED" ? "Recycling recorded with the authorized partner." : "Packaging status updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update packaging status.");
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
        <h1 className="text-3xl font-bold">Returned packaging</h1>
        <p className="mt-1 text-slate-600">Record sanitation or hand recyclable packaging to an authorized partner.</p>
      </header>
      {containers.length === 0 ? (
        <EmptyState title="No packaging needs processing" description="Verified returns from your customers will appear here." />
      ) : containers.map((container) => {
        const busy = busyId === container.id;
        const reusable = container.packagingType === "REUSABLE_CONTAINER";
        const recyclable = container.packagingType === "APPROVED_RECYCLABLE";
        return (
          <Card key={container.id}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold">{reusable ? "Reusable container" : "Approved recyclable packaging"}</h2>
                <p className="mt-1 text-sm text-slate-600">Status: {container.status.toLowerCase().replace("_", " ")}</p>
              </div>
              {reusable && container.status === "RETURNED" && (
                <Button disabled={busy} onClick={() => void updateStatus(container, "SANITIZING")}>Begin sanitizing</Button>
              )}
              {reusable && container.status === "SANITIZING" && (
                <Button disabled={busy} onClick={() => void updateStatus(container, "REUSABLE")}>Mark reusable</Button>
              )}
              {recyclable && (
                <div className="flex flex-wrap gap-2">
                  <label className="sr-only" htmlFor={`recycler-${container.id}`}>Authorized recycling partner</label>
                  <select
                    className="min-h-11 rounded-lg border border-slate-300 bg-white px-3"
                    id={`recycler-${container.id}`}
                    onChange={(event) => setSelectedRecycler((current) => ({ ...current, [container.id]: event.target.value }))}
                    value={selectedRecycler[container.id] ?? ""}
                  >
                    <option value="">Select recycling partner</option>
                    {recyclers.map((recycler) => <option key={recycler.id} value={recycler.id}>{recycler.name}</option>)}
                  </select>
                  <Button disabled={busy || recyclers.length === 0} onClick={() => void updateStatus(container, "RECYCLED")}>
                    Record recycling
                  </Button>
                </div>
              )}
              {recyclable && recyclers.length === 0 && (
                <p className="w-full text-sm text-amber-800">An administrator must authorize a recycling partner before recycling can be recorded.</p>
              )}
              {!reusable && !recyclable && (
                <p className="w-full text-sm text-amber-800">This legacy packaging has no classification and cannot be processed.</p>
              )}
            </div>
          </Card>
        );
      })}
    </main>
  );
}

export function AdminRecyclingPartnersPage() {
  const [partners, setPartners] = useState<AdminRecyclingPartner[]>([]);
  const [name, setName] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const response = await apiClient<{ recyclingPartners: AdminRecyclingPartner[] }>("/admin/recycling-partners");
    setPartners(response.recyclingPartners);
  }, []);

  useEffect(() => {
    let active = true;
    load()
      .catch((error: unknown) => {
        if (active) toast.error(error instanceof Error ? error.message : "Could not load recycling partners.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load]);

  async function createPartner(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    try {
      await apiClient("/admin/recycling-partners", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setName("");
      await load();
      toast.success("Recycling partner added. Authorize it after reviewing its credentials.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add recycling partner.");
    } finally {
      setCreating(false);
    }
  }

  async function setAuthorization(partner: AdminRecyclingPartner) {
    setBusyId(partner.id);
    try {
      await apiClient(`/admin/recycling-partners/${encodeURIComponent(partner.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ authorized: !partner.authorized }),
      });
      await load();
      toast.success(partner.authorized ? "Recycling partner authorization revoked." : "Recycling partner authorized.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update authorization.");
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
        <h1 className="text-3xl font-bold">Recycling partners</h1>
        <p className="mt-1 text-slate-600">Add partners and explicitly authorize only those that passed your review.</p>
      </header>
      <Card>
        <form className="flex flex-wrap gap-2" onSubmit={(event) => void createPartner(event)}>
          <label className="sr-only" htmlFor="recycling-partner-name">Recycling partner name</label>
          <input
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 px-3"
            id="recycling-partner-name"
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
            placeholder="Partner name"
            required
            value={name}
          />
          <Button disabled={creating || !name.trim()}>Add partner</Button>
        </form>
      </Card>
      {partners.length === 0 ? (
        <EmptyState title="No recycling partners" description="Add a partner after confirming its authorization." />
      ) : partners.map((partner) => (
        <Card key={partner.id}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold">{partner.name}</h2>
              <p className={`mt-1 text-sm ${partner.authorized ? "text-emerald-700" : "text-amber-800"}`}>
                {partner.authorized ? "Authorized" : "Not authorized"}
              </p>
            </div>
            <Button
              className={partner.authorized ? "bg-white text-ink ring-1 ring-slate-300 hover:bg-slate-50" : ""}
              disabled={busyId === partner.id}
              onClick={() => void setAuthorization(partner)}
            >
              {partner.authorized ? "Revoke authorization" : "Authorize partner"}
            </Button>
          </div>
        </Card>
      ))}
    </main>
  );
}
