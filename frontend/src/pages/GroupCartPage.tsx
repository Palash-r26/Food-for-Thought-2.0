import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { apiClient } from "../api/client";
import { useSelector } from "react-redux";
import type { RootState } from "../app/store";
import { Button, Card, EmptyState, Shimmer } from "../components/ui";
import type { Address } from "../features/auth/authSlice";
import { formatRupees } from "../lib/money";

type Share = { userId: string; amountPaise: number };
type GroupCartData = {
  id: string;
  code: string;
  vendorId: string;
  addressId: string | null;
  hostId: string;
  status: string;
  members: { userId: string; name: string }[];
  items: {
    id: string;
    addedById: string;
    qty: number;
    unitPricePaise: number;
    menuItem: { id: string; name: string; veg: boolean } | null;
  }[];
  totalPaise: number;
  perPersonSubtotals: Share[];
  splitPreviews: Record<"BY_ITEMS" | "EQUAL", Share[]>;
};

type CurrentUserResponse = { user: { id: string; addresses: Address[] } };

export function GroupCartPage() {
  const { cartId } = useParams();
  const navigate = useNavigate();
  const currentUserId = useSelector((state: RootState) => state.auth.user?.id);
  const [cart, setCart] = useState<GroupCartData | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [splitMode, setSplitMode] = useState<"BY_ITEMS" | "EQUAL">("BY_ITEMS");
  const [loading, setLoading] = useState(true);

  const loadCart = useCallback(async () => {
    if (!cartId) return;
    const [cartResponse, meResponse] = await Promise.all([
      apiClient<GroupCartData>(`/group-carts/${encodeURIComponent(cartId)}`),
      apiClient<CurrentUserResponse>("/auth/me"),
    ]);
    setCart(cartResponse);
    setAddresses(meResponse.user.addresses);
  }, [cartId]);

  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        await loadCart();
      } catch (error) {
        if (active) toast.error(error instanceof Error ? error.message : "Could not load group cart.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 4000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [loadCart]);

  const selectedAddress = useMemo(
    () => addresses.find((address) => address.id === cart?.addressId),
    [addresses, cart?.addressId],
  );

  async function setAddress(addressId: string) {
    if (!cartId) return;
    try {
      await apiClient(`/group-carts/${cartId}`, {
        method: "PATCH",
        body: JSON.stringify({ addressId }),
      });
      await loadCart();
      toast.success("Shared delivery address updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update address.");
    }
  }

  async function checkout() {
    if (!cartId) return;
    try {
      const result = await apiClient<{ orderId: string; totalPaise: number }>(
        `/group-carts/${cartId}/checkout`,
        { method: "POST", body: JSON.stringify({ splitMode }) },
      );
      toast.success(`Simulated payment complete. Order ${result.orderId} created.`);
      navigate("/");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Checkout failed.");
    }
  }

  async function copyInviteCode() {
    if (!cart) return;
    try {
      await navigator.clipboard.writeText(cart.code);
      toast.success("Invite code copied.");
    } catch {
      toast.error(`Invite code: ${cart.code}`);
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-4xl space-y-4 px-4 py-8"><Shimmer className="h-28" /><Shimmer className="h-48" /></div>;
  }
  if (!cart) {
    return <div className="mx-auto max-w-4xl px-4 py-8"><EmptyState title="Group cart unavailable" description="Check the link and make sure you have joined this group." /></div>;
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link className="text-sm font-semibold text-brand" to="/">← Home</Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase text-slate-500">Shared order</p>
          <h1 className="text-3xl font-bold">Group cart</h1>
        </div>
        <Button className="bg-white text-ink ring-1 ring-slate-300 hover:bg-slate-50" onClick={copyInviteCode}>
          Invite code: {cart.code} · Copy
        </Button>
      </div>
      <p className="mt-2 text-sm text-slate-600">Same-vendor order · Updates every 4 seconds</p>

      <Card>
        <h2 className="font-semibold">Members</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {cart.members.map((member) => (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-sm" key={member.userId}>
              {member.name}{member.userId === cart.hostId ? " · Host" : ""}
            </span>
          ))}
        </div>
      </Card>

      <div className="mt-4 space-y-3">
        {cart.items.length === 0 ? (
          <EmptyState title="No items yet" description="Members can add dishes from this vendor's menu." />
        ) : cart.items.map((item) => (
          <Card key={item.id}>
            <div className="flex justify-between gap-3">
              <div>
                <h2 className="font-semibold">{item.menuItem?.name ?? "Menu item"}</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Added by {cart.members.find((member) => member.userId === item.addedById)?.name ?? "member"} · Qty {item.qty}
                </p>
              </div>
              <span className="font-semibold">{formatRupees(item.unitPricePaise * item.qty)}</span>
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <h2 className="font-semibold">Shared delivery address</h2>
        <label className="mt-3 block text-sm" htmlFor="shared-address">Choose an address you own (host only)</label>
        <select
          className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"
          disabled={currentUserId !== cart.hostId}
          id="shared-address"
          onChange={(event) => void setAddress(event.target.value)}
          value={cart.addressId ?? ""}
        >
          <option value="">Select delivery address</option>
          {addresses.map((address) => (
            <option key={address.id} value={address.id}>
              {address.label}: {address.line1}, {address.city} {address.pincode}
            </option>
          ))}
        </select>
        {selectedAddress && <p className="mt-2 text-sm text-green-800">Delivery to {selectedAddress.line1}, {selectedAddress.city}</p>}
      </Card>

      <Card>
        <div className="flex justify-between font-semibold">
          <h2>Bill split preview</h2><span>Total {formatRupees(cart.totalPaise)}</span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(["BY_ITEMS", "EQUAL"] as const).map((mode) => (
            <label
              className={`cursor-pointer rounded-xl border p-4 ${splitMode === mode ? "border-brand bg-orange-50" : "border-slate-200"}`}
              key={mode}
            >
              <input
                checked={splitMode === mode}
                className="mr-2 accent-orange-600"
                name="split-mode"
                onChange={() => setSplitMode(mode)}
                type="radio"
              />
              <span className="font-semibold">{mode === "BY_ITEMS" ? "Pay what you ordered" : "Split equally"}</span>
              <ul className="mt-3 space-y-1 text-sm">
                {cart.splitPreviews[mode].map((share) => (
                  <li className="flex justify-between" key={share.userId}>
                    <span>{cart.members.find((member) => member.userId === share.userId)?.name ?? "Member"}</span>
                    <span>{formatRupees(share.amountPaise)}</span>
                  </li>
                ))}
              </ul>
            </label>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-600">Payment is simulated for this prototype.</p>
        <Button
          className="mt-4 w-full"
          disabled={cart.status !== "OPEN" || !cart.addressId || cart.items.length === 0}
          onClick={checkout}
          title={!cart.addressId ? "The host must select a shared delivery address." : undefined}
        >
          Checkout (simulated)
        </Button>
      </Card>
    </div>
  );
}

export function JoinGroupPage() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setJoining(true);
    try {
      const result = await apiClient<{ id: string }>("/group-carts/join", {
        method: "POST",
        body: JSON.stringify({ code }),
      });
      navigate(`/group-carts/${result.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not join this group.");
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <Card>
        <h1 className="text-2xl font-bold">Join a group order</h1>
        <form className="mt-5 space-y-4" onSubmit={join}>
          <label className="block text-sm font-medium" htmlFor="invite-code">Invite code</label>
          <input
            autoCapitalize="characters"
            className="min-h-11 w-full rounded-lg border border-slate-300 px-3 uppercase"
            id="invite-code"
            onChange={(event) => setCode(event.target.value)}
            required
            value={code}
          />
          <Button className="w-full" disabled={joining} type="submit">
            {joining ? "Joining..." : "Join group"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
