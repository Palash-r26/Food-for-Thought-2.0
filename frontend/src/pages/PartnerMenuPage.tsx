import { useEffect, useState, type FormEvent } from "react";
import { toast } from "react-toastify";
import { apiClient } from "../api/client";
import { Button, Card, EmptyState, Shimmer } from "../components/ui";

type MenuItem = { id: string; name: string; pricePaise: number; veg: boolean; slot: string | null; imageUrl: string | null; available: boolean };
type Vendor = {
  id: string;
  name: string;
  type: "MESS" | "TIFFIN";
  fssaiNo: string | null;
  verificationDocumentRef: string | null;
  verified: boolean;
  verifiedAt: string | null;
};
type Draft = { name: string; price: string; veg: boolean; slot: string; available: boolean };
const blank: Draft = { name: "", price: "", veg: true, slot: "", available: true };

export function PartnerMenuPage() {
  const [vendor, setVendor] = useState<Vendor | null>(null);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [draft, setDraft] = useState<Draft>(blank);
  const [fssaiNo, setFssaiNo] = useState("");
  const [verificationDocumentRef, setVerificationDocumentRef] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  async function load() {
    const profile = await apiClient<{ vendor: Vendor | null }>("/partners/me");
    setVendor(profile.vendor);
    if (profile.vendor) {
      setFssaiNo(profile.vendor.fssaiNo ?? "");
      setVerificationDocumentRef(profile.vendor.verificationDocumentRef ?? "");
      setItems((await apiClient<{ items: MenuItem[] }>("/partner/menu-items")).items);
    }
  }
  useEffect(() => {
    let active = true;
    load().catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not load partner menu."))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      const result = await apiClient<{ vendor: Vendor }>("/partners/register", {
        method: "POST",
        body: JSON.stringify({
          name: form.get("name"),
          type: form.get("type"),
          fssaiNo: form.get("fssaiNo") || undefined,
          verificationDocumentRef: form.get("verificationDocumentRef") || undefined,
        }),
      });
      setVendor(result.vendor);
      setFssaiNo(result.vendor.fssaiNo ?? "");
      setVerificationDocumentRef(result.vendor.verificationDocumentRef ?? "");
      toast.success("Business profile registered.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Registration failed."); }
    finally { setBusy(false); }
  }

  async function saveVerificationInfo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await apiClient<{ vendor: Vendor }>("/partners/me/verification", {
        method: "PATCH",
        body: JSON.stringify({ fssaiNo, verificationDocumentRef }),
      });
      setVendor(result.vendor);
      toast.success(result.vendor.verified
        ? "Verification details saved."
        : "Details saved. An admin must review both checks before the trust badge appears.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save verification details.");
    } finally {
      setBusy(false);
    }
  }

  async function saveItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    const pricePaise = Math.round(Number(draft.price) * 100);
    if (!Number.isFinite(pricePaise) || pricePaise < 1) { toast.error("Enter a valid price greater than ₹0."); setBusy(false); return; }
    const payload = { name: draft.name, pricePaise, veg: draft.veg, slot: draft.slot || null, available: draft.available };
    try {
      const result = await apiClient<{ item: MenuItem }>(editing ? `/partner/menu-items/${editing}` : "/partner/menu-items", { method: editing ? "PATCH" : "POST", body: JSON.stringify(payload) });
      setItems(current => editing ? current.map(item => item.id === editing ? result.item : item) : [...current, result.item].sort((a,b) => a.name.localeCompare(b.name)));
      setDraft(blank); setEditing(null); toast.success(editing ? "Menu item updated." : "Menu item added.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save menu item."); }
    finally { setBusy(false); }
  }

  function startEdit(item: MenuItem) { setEditing(item.id); setDraft({ name: item.name, price: (item.pricePaise / 100).toFixed(2), veg: item.veg, slot: item.slot ?? "", available: item.available }); }
  async function remove(item: MenuItem) {
    if (!window.confirm(`Remove ${item.name} from your menu?`)) return;
    try { await apiClient(`/partner/menu-items/${item.id}`, { method: "DELETE" }); setItems(current => current.filter(row => row.id !== item.id)); toast.success("Menu item removed."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not remove menu item."); }
  }
  async function uploadImage(item: MenuItem, file?: File) {
    if (!file) return;
    const body = new FormData(); body.append("image", file);
    try {
      const result = await apiClient<{ item: MenuItem }>(`/partner/menu-items/${item.id}/image`, { method: "PUT", body });
      setItems(current => current.map(row => row.id === item.id ? { ...row, ...result.item } : row)); toast.success("Photo uploaded.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Photo upload failed."); }
  }

  if (loading) return <div className="mx-auto max-w-4xl space-y-3 px-4 py-8"><Shimmer className="h-24" /><Shimmer className="h-24" /></div>;
  if (!vendor) return <main className="mx-auto max-w-xl px-4 py-8"><Card><h1 className="text-2xl font-bold">Register your business</h1><p className="mt-2 text-slate-600">Create your mess or tiffin profile to manage your menu.</p><form className="mt-5 space-y-4" onSubmit={register}>
    <label className="block text-sm font-medium">Business name<input name="name" required minLength={2} maxLength={120} className="mt-1 min-h-11 w-full rounded-lg border px-3" /></label>
    <label className="block text-sm font-medium">Business type<select name="type" className="mt-1 min-h-11 w-full rounded-lg border px-3"><option value="MESS">Mess</option><option value="TIFFIN">Tiffin provider</option></select></label>
    <label className="block text-sm font-medium">FSSAI number<input name="fssaiNo" maxLength={30} className="mt-1 min-h-11 w-full rounded-lg border px-3" /></label>
    <label className="block text-sm font-medium">Food-safety document reference (demo text field)<input name="verificationDocumentRef" maxLength={500} className="mt-1 min-h-11 w-full rounded-lg border px-3" /></label>
    <Button disabled={busy}>{busy ? "Registering…" : "Register business"}</Button>
  </form></Card></main>;

  return <main className="mx-auto max-w-4xl space-y-5 px-4 py-8">
    <header><h1 className="text-3xl font-bold">{vendor.name} menu</h1><p className="mt-1 text-slate-600">{vendor.type === "MESS" ? "Mess" : "Tiffin provider"} · Add items, update prices and upload photos.</p></header>
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Trust badge verification</h2>
          <p className="mt-1 text-sm text-slate-600">
            {vendor.verified ? "Your business is verified." : "Submit your FSSAI number and food-safety document reference for admin review."}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${vendor.verified ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>
          {vendor.verified ? "Verified" : "Not verified"}
        </span>
      </div>
      <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={(event) => void saveVerificationInfo(event)}>
        <label className="text-sm font-medium">FSSAI number<input className="mt-1 min-h-11 w-full rounded-lg border px-3" maxLength={30} onChange={(event) => setFssaiNo(event.target.value)} value={fssaiNo} /></label>
        <label className="text-sm font-medium">Food-safety document reference (demo text field)<input className="mt-1 min-h-11 w-full rounded-lg border px-3" maxLength={500} onChange={(event) => setVerificationDocumentRef(event.target.value)} value={verificationDocumentRef} /></label>
        <div><Button disabled={busy}>{busy ? "Saving…" : "Save verification details"}</Button></div>
      </form>
    </Card>
    <Card><h2 className="text-xl font-semibold">{editing ? "Edit menu item" : "Add menu item"}</h2><form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={saveItem}>
      <label className="text-sm font-medium">Item name<input className="mt-1 min-h-11 w-full rounded-lg border px-3" required maxLength={120} value={draft.name} onChange={e => setDraft({...draft,name:e.target.value})} /></label>
      <label className="text-sm font-medium">Price (₹)<input className="mt-1 min-h-11 w-full rounded-lg border px-3" type="number" min="0.01" step="0.01" required value={draft.price} onChange={e => setDraft({...draft,price:e.target.value})} /></label>
      <label className="text-sm font-medium">Meal slot<select className="mt-1 min-h-11 w-full rounded-lg border px-3" value={draft.slot} onChange={e => setDraft({...draft,slot:e.target.value})}><option value="">Any time</option><option>BREAKFAST</option><option>LUNCH</option><option>DINNER</option></select></label>
      <div className="flex items-center gap-5"><label><input type="checkbox" checked={draft.veg} onChange={e => setDraft({...draft,veg:e.target.checked})} /> Vegetarian</label><label><input type="checkbox" checked={draft.available} onChange={e => setDraft({...draft,available:e.target.checked})} /> Available</label></div>
      <div className="flex gap-2"><Button disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Add item"}</Button>{editing && <Button type="button" className="bg-slate-200 text-slate-900" onClick={() => {setEditing(null);setDraft(blank);}}>Cancel</Button>}</div>
    </form></Card>
    {items.length === 0 ? <EmptyState title="No menu items yet" description="Add your first item using the form above." /> : items.map(item => <Card key={item.id}><div className="flex flex-wrap items-center gap-4">
      {item.imageUrl ? <img alt={item.name} className="h-20 w-20 rounded-lg object-cover" loading="lazy" decoding="async" src={item.imageUrl} /> : <div className="flex h-20 w-20 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500">No photo</div>}
      <div className="min-w-0 flex-1"><h3 className="font-semibold">{item.name}</h3><p className="text-sm text-slate-600">₹{(item.pricePaise/100).toFixed(2)} · {item.veg ? "Veg" : "Non-veg"} · {item.available ? "Available" : "Unavailable"}</p></div>
      <Button className="bg-slate-100 text-slate-900" onClick={() => startEdit(item)}>Edit</Button><Button className="bg-red-100 text-red-800" onClick={() => void remove(item)}>Remove</Button>
      <label className="text-sm">Upload photo<input className="ml-2 max-w-48" type="file" accept="image/jpeg,image/png,image/webp" aria-label={`Upload photo for ${item.name}`} onChange={e => {const file=e.target.files?.[0];e.currentTarget.value="";void uploadImage(item,file);}} /></label>
    </div></Card>)}
  </main>;
}
