import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { apiClient } from "../api/client";
import { Button, Card, EmptyState, Shimmer } from "../components/ui";

type MenuItem = {
  id: string;
  name: string;
  pricePaise: number;
  imageUrl: string | null;
  available: boolean;
};

export function PartnerMenuPage() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiClient<{ items: MenuItem[] }>("/partner/menu-items")
      .then(({ items: menuItems }) => {
        if (active) setItems(menuItems);
      })
      .catch((error: unknown) => {
        if (active) toast.error(error instanceof Error ? error.message : "Could not load your menu.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function uploadImage(item: MenuItem, file: File | undefined) {
    if (!file) return;
    const formData = new FormData();
    formData.append("image", file);
    setUploadingId(item.id);
    try {
      const result = await apiClient<{
        item: MenuItem;
        previousImageCleanupPending: boolean;
      }>(`/partner/menu-items/${encodeURIComponent(item.id)}/image`, {
        method: "PUT",
        body: formData,
      });
      setItems((current) =>
        current.map((entry) => (entry.id === item.id ? { ...entry, ...result.item } : entry)),
      );
      if (result.previousImageCleanupPending) {
        toast.warn("Photo updated. Cloudinary could not remove the previous image; check the Cloudinary Media Library.");
      } else {
        toast.success(`${item.name} photo uploaded.`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload the photo.");
    } finally {
      setUploadingId(null);
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-4xl space-y-3 px-4 py-8"><Shimmer className="h-24" /><Shimmer className="h-24" /></div>;
  }

  return (
    <main className="mx-auto max-w-4xl space-y-4 px-4 py-8">
      <div>
        <h1 className="text-3xl font-bold">Menu photos</h1>
        <p className="mt-2 text-slate-600">Upload a JPEG, PNG, or WebP image up to 5 MB. Images are stored in Cloudinary; the menu item keeps its URL in PostgreSQL.</p>
      </div>
      {items.length === 0 ? (
        <EmptyState title="No menu items" description="Your vendor profile has no menu items to add photos to." />
      ) : items.map((item) => (
        <Card key={item.id}>
          <div className="flex flex-wrap items-center gap-4">
            {item.imageUrl ? (
              <img alt={item.name} className="h-24 w-24 rounded-lg object-cover" loading="lazy" src={item.imageUrl} />
            ) : (
              <div aria-label={`${item.name} has no photo`} className="flex h-24 w-24 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500">No photo</div>
            )}
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">{item.name}</h2>
              <p className="mt-1 text-sm text-slate-600">₹{(item.pricePaise / 100).toFixed(2)} · {item.available ? "Available" : "Unavailable"}</p>
            </div>
            <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
              <span className="sr-only">Choose photo for {item.name}</span>
              <input
                accept="image/jpeg,image/png,image/webp"
                aria-label={`Choose photo for ${item.name}`}
                className="max-w-52 text-sm"
                disabled={uploadingId === item.id}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  void uploadImage(item, file);
                }}
                type="file"
              />
              {uploadingId === item.id && <span role="status">Uploading…</span>}
            </label>
            <Button
              disabled={uploadingId === item.id}
              onClick={(event) => {
                const input = event.currentTarget.parentElement?.querySelector<HTMLInputElement>('input[type="file"]');
                input?.click();
              }}
              type="button"
            >
              {uploadingId === item.id ? "Uploading…" : item.imageUrl ? "Replace photo" : "Choose photo"}
            </Button>
          </div>
        </Card>
      ))}
    </main>
  );
}
