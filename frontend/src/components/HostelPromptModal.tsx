import { useState, type FormEvent } from "react";
import { FiMapPin, FiX } from "react-icons/fi";
import { toast } from "react-toastify";
import { Button } from "./ui";
import {
  getMessSubscriptions,
  getSavedHostels,
  PRESET_HOSTELS,
  saveHostelLocation,
  setActiveHostelId,
  type HostelLocation,
} from "../services/messService";

type Props = {
  open: boolean;
  onClose: () => void;
  onSelect: (loc: HostelLocation) => void;
};

export function HostelPromptModal({ open, onClose, onSelect }: Props) {
  const [search, setSearch] = useState("");
  const [hostelName, setHostelName] = useState("");
  const [block, setBlock] = useState("");
  const [room, setRoom] = useState("");
  const [saved] = useState<HostelLocation[]>(() => getSavedHostels());

  if (!open) return null;

  const activeSubs = getMessSubscriptions().filter((s) => s.status === "ACTIVE");
  const filteredPresets = PRESET_HOSTELS.filter(
    (h) =>
      h.name.toLowerCase().includes(search.trim().toLowerCase()) ||
      h.area.toLowerCase().includes(search.trim().toLowerCase()),
  );

  function warnIfActiveSub(newName: string) {
    if (activeSubs.length > 0 && activeSubs[0].address.hostelName !== newName) {
      toast.warn(
        `Heads up: you have ${activeSubs.length} active subscription(s) delivering to ${activeSubs[0].address.hostelName}.`,
      );
    }
  }

  function pickPreset(name: string, city: string) {
    warnIfActiveSub(name);
    const created = saveHostelLocation({
      hostelName: name,
      block: block.trim() || "Main Block",
      room: room.trim() || "101",
      city,
    });
    toast.success(`Hostel set to ${created.hostelName}`);
    onSelect(created);
    onClose();
  }

  function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hostelName.trim()) return;
    warnIfActiveSub(hostelName.trim());
    const created = saveHostelLocation({
      hostelName: hostelName.trim(),
      block: block.trim() || "Block A",
      room: room.trim() || "101",
      city: "Mumbai",
    });
    toast.success(`Saved ${created.hostelName}`);
    onSelect(created);
    onClose();
  }

  return (
    <div
      aria-label="Where do you stay"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#FF5200]">
              Mess &amp; Tiffin Delivery
            </p>
            <h2 className="mt-0.5 text-xl font-extrabold text-ink">Where do you stay?</h2>
          </div>
          <button
            aria-label="Close hostel selector"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200"
            onClick={onClose}
            type="button"
          >
            <FiX aria-hidden="true" />
          </button>
        </div>

        {saved.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-bold uppercase text-slate-500">Saved locations</p>
            <div className="mt-2 space-y-2">
              {saved.map((loc) => (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => {
                    warnIfActiveSub(loc.hostelName);
                    setActiveHostelId(loc.id);
                    onSelect(loc);
                    onClose();
                  }}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-left hover:border-brand hover:bg-orange-50"
                >
                  <FiMapPin className="shrink-0 text-brand" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{loc.hostelName}</p>
                    <p className="text-xs text-slate-500">
                      {loc.block}, Room {loc.room} · {loc.city}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4">
          <label className="sr-only" htmlFor="hostel-search">
            Search hostels or PGs
          </label>
          <input
            id="hostel-search"
            className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search your hostel or PG..."
            value={search}
          />
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {filteredPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => pickPreset(preset.name, preset.city)}
                className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left transition hover:border-brand hover:bg-orange-50"
              >
                <p className="text-sm font-bold text-ink">{preset.name}</p>
                <p className="text-xs text-slate-500">{preset.area}</p>
              </button>
            ))}
          </div>
        </div>

        <form className="mt-5 space-y-3 border-t border-slate-200 pt-4" onSubmit={handleManualSubmit}>
          <p className="text-xs font-bold uppercase text-slate-500">
            Or enter manually (with block &amp; room)
          </p>
          <input
            className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
            onChange={(e) => setHostelName(e.target.value)}
            placeholder="Hostel / PG name (e.g. Hostel 12)"
            required
            value={hostelName}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm"
              onChange={(e) => setBlock(e.target.value)}
              placeholder="Block / Wing"
              value={block}
            />
            <input
              className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm"
              onChange={(e) => setRoom(e.target.value)}
              placeholder="Room No."
              value={room}
            />
          </div>
          <Button className="w-full" type="submit">
            Save Hostel Location
          </Button>
        </form>
      </div>
    </div>
  );
}
