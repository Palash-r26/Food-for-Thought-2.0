import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { useSelector } from "react-redux";
import { apiClient } from "../api/client";
import type { RootState } from "../app/store";
import { Button, Card, EmptyState, Shimmer } from "../components/ui";
import type { Address } from "../features/auth/authSlice";
import { formatRupees } from "../lib/money";
import {
  calculateSplitByItems,
  calculateSplitEqually,
  type SplitMode,
} from "../lib/split";

type Share = { userId: string; amountPaise: number };
type OrderShare = {
  userId: string;
  amountPaise: number;
  status: string;
  paidAt: string | null;
  remindedAt: string | null;
};
type MenuItem = {
  id: string;
  name: string;
  pricePaise: number;
  veg: boolean;
  available: boolean;
};

type GroupCartData = {
  id: string;
  code: string;
  name: string;
  vendorId: string;
  vendorName: string;
  addressId: string | null;
  contactPhone: string | null;
  hostId: string;
  status: "OPEN" | "LOCKED" | "PAYING" | "PLACED" | "CANCELLED";
  splitMode: SplitMode;
  tipPaise: number;
  expiresAt: string | null;
  members: { userId: string; name: string }[];
  items: {
    id: string;
    addedById: string;
    menuItemId: string;
    qty: number;
    unitPricePaise: number;
    notes: string | null;
    menuItem: { id: string; name: string; veg: boolean; available: boolean } | null;
  }[];
  itemsSubtotalPaise: number;
  charges: {
    taxPaise: number;
    deliveryFeePaise: number;
    packagingFeePaise: number;
    platformFeePaise: number;
    discountPaise: number;
    tipPaise: number;
  };
  totalPaise: number;
  perPersonSubtotals: Share[];
  splitPreviews: Record<SplitMode, Share[]>;
  order: {
    id: string;
    status: string;
    totalPaise: number;
    shares: OrderShare[];
  } | null;
};

type CurrentUserResponse = { user: { id: string; addresses: Address[] } };

const statusBadges: Record<GroupCartData["status"], { label: string; style: string }> = {
  OPEN: { label: "Open", style: "bg-emerald-100 text-emerald-800" },
  LOCKED: { label: "Locked", style: "bg-amber-100 text-amber-800" },
  PAYING: { label: "Paying", style: "bg-orange-100 text-orange-800" },
  PLACED: { label: "Placed", style: "bg-blue-100 text-blue-800" },
  CANCELLED: { label: "Cancelled", style: "bg-red-100 text-red-800" },
};

const orderSteps = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];

export function GroupCartPage() {
  const { cartId } = useParams();
  const currentUserId = useSelector((state: RootState) => state.auth.user?.id);
  const [cart, setCart] = useState<GroupCartData | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [splitMode, setSplitMode] = useState<SplitMode>("BY_ITEMS");
  const [groupNameDraft, setGroupNameDraft] = useState("");
  const [contactPhoneDraft, setContactPhoneDraft] = useState("");
  const [tipRupeesDraft, setTipRupeesDraft] = useState("0");
  const [showMenuPicker, setShowMenuPicker] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [countdownText, setCountdownText] = useState("");
  const prevCartRef = useRef<GroupCartData | null>(null);

  const loadCart = useCallback(async () => {
    if (!cartId) return;
    const [cartResponse, meResponse] = await Promise.all([
      apiClient<GroupCartData>(`/group-carts/${encodeURIComponent(cartId)}`),
      apiClient<CurrentUserResponse>("/auth/me"),
    ]);

    const prev = prevCartRef.current;
    if (prev) {
      if (cartResponse.members.length > prev.members.length) {
        const joined = cartResponse.members.find(
          (m) => !prev.members.some((pm) => pm.userId === m.userId),
        );
        if (joined) toast.info(`${joined.name} joined the group cart.`);
      }
      if (cartResponse.items.length > prev.items.length) {
        toast.info("A new item was added to the group cart.");
      }
      if (cartResponse.status !== prev.status) {
        if (cartResponse.status === "LOCKED") toast.info("Cart locked by host.");
        if (cartResponse.status === "PAYING") toast.info("Payment requested for group order.");
        if (cartResponse.status === "PLACED") toast.success("All shares paid! Order placed.");
        if (cartResponse.status === "CANCELLED") toast.warn("Group order was cancelled.");
      }
    }
    prevCartRef.current = cartResponse;
    setCart(cartResponse);
    setSplitMode(cartResponse.splitMode);
    setGroupNameDraft((curr) => curr || cartResponse.name);
    setContactPhoneDraft((curr) => curr || cartResponse.contactPhone || "");
    setTipRupeesDraft(String(Math.round(cartResponse.tipPaise / 100)));
    setAddresses(meResponse.user.addresses);
  }, [cartId]);

  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        await loadCart();
      } catch (error) {
        if (active) {
          toast.error(error instanceof Error ? error.message : "Could not load group cart.");
        }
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

  useEffect(() => {
    if (!cart?.vendorId) return;
    let active = true;
    apiClient<{ items: MenuItem[] }>(`/vendors/${encodeURIComponent(cart.vendorId)}/menu`)
      .then((res) => {
        if (active) setMenu(res.items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cart?.vendorId]);

  useEffect(() => {
    if (!cart?.expiresAt) {
      setCountdownText("");
      return;
    }
    function updateTimer() {
      if (!cart?.expiresAt) return;
      const diffMs = new Date(cart.expiresAt).getTime() - Date.now();
      if (diffMs <= 0) {
        setCountdownText("Expired");
        return;
      }
      const mins = Math.floor(diffMs / 60000);
      const secs = Math.floor((diffMs % 60000) / 1000);
      setCountdownText(`${mins}m ${secs.toString().padStart(2, "0")}s`);
    }
    updateTimer();
    const id = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(id);
  }, [cart?.expiresAt]);

  const isHost = Boolean(cart && currentUserId && cart.hostId === currentUserId);
  const memberIds = useMemo(() => cart?.members.map((m) => m.userId) ?? [], [cart]);

  const livePreviews = useMemo(() => {
    if (!cart || memberIds.length === 0) {
      return { BY_ITEMS: [], EQUAL: [] };
    }
    const items = cart.items.map((i) => ({
      addedById: i.addedById,
      qty: i.qty,
      unitPricePaise: i.unitPricePaise,
    }));
    return {
      BY_ITEMS: calculateSplitByItems(items, memberIds, cart.charges, cart.hostId),
      EQUAL: calculateSplitEqually(items, memberIds, cart.charges, cart.hostId),
    };
  }, [cart, memberIds]);

  const selectedAddress = useMemo(
    () => addresses.find((address) => address.id === cart?.addressId),
    [addresses, cart?.addressId],
  );

  async function patchCart(payload: Record<string, unknown>, successMsg?: string) {
    if (!cartId) return;
    setBusyAction("patch");
    try {
      await apiClient(`/group-carts/${cartId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      await loadCart();
      if (successMsg) toast.success(successMsg);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update group cart.");
    } finally {
      setBusyAction(null);
    }
  }

  async function addDish(menuItemId: string) {
    if (!cartId) return;
    setBusyAction(`add-${menuItemId}`);
    try {
      await apiClient(`/group-carts/${cartId}/items`, {
        method: "POST",
        body: JSON.stringify({ menuItemId, qty: 1 }),
      });
      await loadCart();
      toast.success("Dish added.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add dish.");
    } finally {
      setBusyAction(null);
    }
  }

  async function updateQty(itemId: string, nextQty: number) {
    if (!cartId) return;
    setBusyAction(`qty-${itemId}`);
    try {
      if (nextQty <= 0) {
        await apiClient(`/group-carts/${cartId}/items/${itemId}`, { method: "DELETE" });
      } else {
        await apiClient(`/group-carts/${cartId}/items/${itemId}`, {
          method: "PATCH",
          body: JSON.stringify({ qty: nextQty }),
        });
      }
      await loadCart();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update item.");
    } finally {
      setBusyAction(null);
    }
  }

  async function removeMember(userId: string) {
    if (!cartId) return;
    setBusyAction(`remove-${userId}`);
    try {
      await apiClient(`/group-carts/${cartId}/members/${userId}`, { method: "DELETE" });
      await loadCart();
      toast.info("Member removed from cart.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove member.");
    } finally {
      setBusyAction(null);
    }
  }

  async function startCheckout() {
    if (!cartId) return;
    setBusyAction("checkout");
    try {
      await apiClient(`/group-carts/${cartId}/checkout`, {
        method: "POST",
        body: JSON.stringify({ splitMode }),
      });
      await loadCart();
      toast.success("Payment phase started. Members can now pay their share.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Checkout failed.");
    } finally {
      setBusyAction(null);
    }
  }

  async function payShare(coverPending = false) {
    if (!cartId) return;
    setBusyAction("pay");
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;
      await apiClient(`/group-carts/${cartId}/pay`, {
        method: "POST",
        body: JSON.stringify({ coverPending, idempotencyKey }),
      });
      await loadCart();
      toast.success(coverPending ? "Covered remaining shares!" : "Your share is paid!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment failed.");
    } finally {
      setBusyAction(null);
    }
  }

  async function remindMember(targetUserId: string) {
    if (!cartId) return;
    setBusyAction(`remind-${targetUserId}`);
    try {
      await apiClient(`/group-carts/${cartId}/remind`, {
        method: "POST",
        body: JSON.stringify({ targetUserId }),
      });
      await loadCart();
      toast.info("Payment reminder sent.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send reminder.");
    } finally {
      setBusyAction(null);
    }
  }

  async function cancelOrder() {
    if (!cartId) return;
    setBusyAction("cancel");
    try {
      await apiClient(`/group-carts/${cartId}/cancel`, { method: "POST" });
      await loadCart();
      toast.warn("Group order cancelled and paid shares refunded.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not cancel order.");
    } finally {
      setBusyAction(null);
    }
  }

  async function copyInviteLink() {
    if (!cart) return;
    const link = `${window.location.origin}/join-group?code=${encodeURIComponent(cart.code)}`;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Invite link copied!");
    } catch {
      toast.info(`Invite code: ${cart.code}`);
    }
  }

  function shareOnWhatsApp() {
    if (!cart) return;
    const link = `${window.location.origin}/join-group?code=${encodeURIComponent(cart.code)}`;
    const text = `Join my ${cart.vendorName} group order "${cart.name}"! Code: ${cart.code} — ${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-8">
        <Shimmer className="h-28" />
        <Shimmer className="h-48" />
      </div>
    );
  }
  if (!cart) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <EmptyState
          title="Group cart unavailable"
          description="Check the invite link and make sure you have joined this group."
        />
      </div>
    );
  }

  const badge = statusBadges[cart.status] ?? statusBadges.OPEN;
  const myOrderShare = cart.order?.shares.find((s) => s.userId === currentUserId);
  const hasPendingShares = Boolean(cart.order?.shares.some((s) => s.status === "PENDING"));
  const unpaidTotalPaise =
    cart.order?.shares
      .filter((s) => s.status === "PENDING")
      .reduce((sum, s) => sum + s.amountPaise, 0) ?? 0;

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:py-8">
      <Link className="text-sm font-semibold text-brand" to="/">
        ← Back to kitchens
      </Link>

      {/* A. Header */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {cart.vendorName} · {cart.members.length}/10 members
            </p>
            {isHost && cart.status === "OPEN" ? (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <input
                  aria-label="Group order name"
                  className="min-h-10 rounded-lg border border-slate-300 px-2.5 text-lg font-bold"
                  maxLength={80}
                  onChange={(e) => setGroupNameDraft(e.target.value)}
                  value={groupNameDraft}
                />
                <Button
                  className="min-h-10 bg-slate-800 px-3 py-1 text-xs"
                  disabled={busyAction !== null || !groupNameDraft.trim()}
                  onClick={() => void patchCart({ name: groupNameDraft.trim() }, "Group name saved.")}
                >
                  Save name
                </Button>
              </div>
            ) : (
              <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{cart.name}</h1>
            )}
          </div>

          <div className="flex flex-col items-end gap-1">
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge.style}`}>
              {badge.label}
            </span>
            {countdownText && (
              <span className="text-xs text-slate-500">
                {cart.status === "PAYING" ? "Pay timer: " : "Expires in: "}
                {countdownText}
              </span>
            )}
          </div>
        </div>
      </Card>

      {/* B. Invite & Members Panel */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">Invite friends</h2>
            <p className="text-sm text-slate-600">
              Code: <span className="font-mono font-bold text-ink">{cart.code}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              className="bg-white text-ink ring-1 ring-slate-300 hover:bg-slate-50"
              onClick={() => void copyInviteLink()}
            >
              Copy link
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700"
              onClick={shareOnWhatsApp}
            >
              Share on WhatsApp
            </Button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {cart.members.map((member) => (
            <div
              key={member.userId}
              className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
                {member.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="font-medium">
                {member.name}
                {member.userId === cart.hostId ? " (Host)" : ""}
              </span>
              {isHost &&
                member.userId !== cart.hostId &&
                (cart.status === "OPEN" || cart.status === "LOCKED") && (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void removeMember(member.userId)}
                    className="ml-1 text-xs font-semibold text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                )}
            </div>
          ))}
        </div>
      </Card>

      {/* C. Shared Cart Grouped by Person */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Shared cart by person</h2>
          {cart.status === "OPEN" && (
            <Button
              className="min-h-10 px-3 py-1.5 text-sm"
              onClick={() => setShowMenuPicker((prev) => !prev)}
            >
              {showMenuPicker ? "Hide menu" : "+ Add dishes"}
            </Button>
          )}
        </div>

        {showMenuPicker && cart.status === "OPEN" && (
          <div className="mt-4 max-h-64 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3">
            {menu.map((dish) => (
              <div
                key={dish.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-white p-2.5 shadow-sm"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{dish.name}</p>
                  <p className="text-xs text-slate-500">
                    {dish.veg ? "Veg" : "Non-veg"} · {formatRupees(dish.pricePaise)}
                  </p>
                </div>
                <Button
                  className="min-h-9 px-3 py-1 text-xs"
                  disabled={busyAction !== null}
                  onClick={() => void addDish(dish.id)}
                >
                  Add
                </Button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 space-y-4">
          {cart.items.length === 0 ? (
            <EmptyState
              title="No dishes added yet"
              description="Tap '+ Add dishes' above to add items from this kitchen."
            />
          ) : (
            cart.members.map((member) => {
              const memberItems = cart.items.filter((i) => i.addedById === member.userId);
              if (memberItems.length === 0) return null;
              const subtotal =
                cart.perPersonSubtotals.find((s) => s.userId === member.userId)?.amountPaise ?? 0;

              return (
                <div key={member.userId} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="font-bold">
                      {member.name}
                      {member.userId === cart.hostId ? " · Host" : ""}
                    </span>
                    <span className="text-sm font-bold text-slate-700">
                      Subtotal: {formatRupees(subtotal)}
                    </span>
                  </div>
                  <div className="mt-2 space-y-2">
                    {memberItems.map((item) => {
                      const canEdit =
                        cart.status === "OPEN" &&
                        (item.addedById === currentUserId || isHost);
                      return (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-sm"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold">
                              {item.menuItem?.name ?? "Menu item"}
                            </p>
                            {item.notes && (
                              <p className="text-xs text-slate-500">Note: {item.notes}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {canEdit ? (
                              <>
                                <button
                                  type="button"
                                  aria-label={`Decrease quantity of ${item.menuItem?.name ?? "item"}`}
                                  disabled={busyAction !== null}
                                  onClick={() => void updateQty(item.id, item.qty - 1)}
                                  className="h-8 w-8 rounded-lg border border-slate-300 font-bold"
                                >
                                  -
                                </button>
                                <span className="w-5 text-center font-semibold">{item.qty}</span>
                                <button
                                  type="button"
                                  aria-label={`Increase quantity of ${item.menuItem?.name ?? "item"}`}
                                  disabled={busyAction !== null}
                                  onClick={() => void updateQty(item.id, item.qty + 1)}
                                  className="h-8 w-8 rounded-lg border border-slate-300 font-bold"
                                >
                                  +
                                </button>
                              </>
                            ) : (
                              <span className="text-slate-600">Qty {item.qty}</span>
                            )}
                            <span className="w-20 text-right font-semibold">
                              {formatRupees(item.unitPricePaise * item.qty)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      {/* D. Bill Breakdown Card */}
      <Card>
        <h2 className="font-bold">Bill breakdown</h2>
        <dl className="mt-3 space-y-1.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-slate-600">Item total</dt>
            <dd className="font-semibold">{formatRupees(cart.itemsSubtotalPaise)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-600">Taxes &amp; GST</dt>
            <dd>{formatRupees(cart.charges.taxPaise)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-600">Delivery fee</dt>
            <dd>{formatRupees(cart.charges.deliveryFeePaise)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-600">Packaging &amp; platform fee</dt>
            <dd>{formatRupees(cart.charges.packagingFeePaise + cart.charges.platformFeePaise)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-600">Discounts</dt>
            <dd>-{formatRupees(cart.charges.discountPaise)}</dd>
          </div>
          <div className="flex items-center justify-between pt-1">
            <dt className="text-slate-600">Tip (split equally)</dt>
            <dd>
              {isHost && (cart.status === "OPEN" || cart.status === "LOCKED") ? (
                <div className="flex items-center gap-1.5">
                  <span>₹</span>
                  <input
                    aria-label="Group tip in rupees"
                    className="w-16 rounded border border-slate-300 px-2 py-0.5 text-right"
                    min={0}
                    onChange={(e) => setTipRupeesDraft(e.target.value)}
                    type="number"
                    value={tipRupeesDraft}
                  />
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void patchCart(
                        { tipPaise: Math.max(0, Math.round(Number(tipRupeesDraft || 0) * 100)) },
                        "Tip updated.",
                      )
                    }
                    className="text-xs font-semibold text-brand hover:underline"
                  >
                    Apply
                  </button>
                </div>
              ) : (
                formatRupees(cart.charges.tipPaise)
              )}
            </dd>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold">
            <dt>Grand Total</dt>
            <dd>{formatRupees(cart.totalPaise)}</dd>
          </div>
        </dl>
      </Card>

      {/* G. Shared Delivery Section */}
      <Card>
        <h2 className="font-bold">Shared delivery details</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-600" htmlFor="shared-address">
              Delivery address (host only)
            </label>
            <select
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              disabled={!isHost || cart.status !== "OPEN"}
              id="shared-address"
              onChange={(event) => void patchCart({ addressId: event.target.value }, "Delivery address updated.")}
              value={cart.addressId ?? ""}
            >
              <option value="">Select delivery address</option>
              {addresses.map((address) => (
                <option key={address.id} value={address.id}>
                  {address.label}: {address.line1}, {address.city} {address.pincode}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600" htmlFor="contact-phone">
              Contact number (host only)
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="contact-phone"
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm"
                disabled={!isHost || cart.status !== "OPEN"}
                onChange={(e) => setContactPhoneDraft(e.target.value)}
                placeholder="+91 98765 43210"
                value={contactPhoneDraft}
              />
              {isHost && cart.status === "OPEN" && (
                <Button
                  className="min-h-11 shrink-0 bg-slate-800 px-3 text-xs"
                  disabled={busyAction !== null || contactPhoneDraft.trim().length < 7}
                  onClick={() => void patchCart({ contactPhone: contactPhoneDraft.trim() }, "Contact updated.")}
                >
                  Save
                </Button>
              )}
            </div>
          </div>
        </div>
        {selectedAddress && (
          <p className="mt-2 text-xs font-medium text-emerald-700">
            Delivering to: {selectedAddress.line1}, {selectedAddress.city}
          </p>
        )}
      </Card>

      {/* E. Payment Method Selector */}
      <Card>
        <h2 className="font-bold">Choose split method</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {(["BY_ITEMS", "EQUAL"] as const).map((mode) => {
            const disabled = !isHost || cart.status === "PAYING" || cart.status === "PLACED";
            return (
              <label
                key={mode}
                className={`rounded-xl border p-4 ${
                  splitMode === mode ? "border-brand bg-orange-50" : "border-slate-200"
                } ${disabled ? "opacity-80" : "cursor-pointer"}`}
              >
                <div className="flex items-center">
                  <input
                    checked={splitMode === mode}
                    className="mr-2 accent-orange-600"
                    disabled={disabled}
                    name="split-mode"
                    onChange={() => {
                      setSplitMode(mode);
                      if (isHost) void patchCart({ splitMode: mode });
                    }}
                    type="radio"
                  />
                  <span className="font-bold">
                    {mode === "BY_ITEMS" ? "Pay What You Ordered" : "Split Equally"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {mode === "BY_ITEMS"
                    ? "Each person pays for their own dishes plus proportional charges."
                    : "Grand total is divided equally across all members."}
                </p>
                <ul className="mt-3 space-y-1 text-sm">
                  {livePreviews[mode].map((share) => (
                    <li className="flex justify-between" key={share.userId}>
                      <span>
                        {cart.members.find((member) => member.userId === share.userId)?.name ??
                          "Member"}
                      </span>
                      <span className="font-semibold">{formatRupees(share.amountPaise)}</span>
                    </li>
                  ))}
                </ul>
              </label>
            );
          })}
        </div>
      </Card>

      {/* F. Per-person Payment Table (during PAYING / PLACED) */}
      {cart.order && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">Per-person payments</h2>
            {isHost && cart.status === "PAYING" && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void cancelOrder()}
                className="text-xs font-semibold text-red-600 hover:underline"
              >
                Cancel order &amp; refund
              </button>
            )}
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2">Member</th>
                  <th className="py-2">Amount</th>
                  <th className="py-2">Status</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cart.order.shares.map((share) => {
                  const name =
                    cart.members.find((m) => m.userId === share.userId)?.name ?? "Member";
                  const isMe = share.userId === currentUserId;
                  return (
                    <tr key={share.userId}>
                      <td className="py-2.5 font-medium">{name}</td>
                      <td className="py-2.5 font-semibold">{formatRupees(share.amountPaise)}</td>
                      <td className="py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                            share.status === "PAID"
                              ? "bg-emerald-100 text-emerald-800"
                              : share.status === "REFUNDED"
                                ? "bg-slate-200 text-slate-700"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {share.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        {share.status === "PENDING" && isMe && (
                          <Button
                            className="min-h-8 px-3 py-1 text-xs"
                            disabled={busyAction !== null}
                            onClick={() => void payShare(false)}
                          >
                            {busyAction === "pay" ? "Paying..." : "Pay now"}
                          </Button>
                        )}
                        {share.status === "PENDING" && !isMe && isHost && (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => void remindMember(share.userId)}
                            className="text-xs font-semibold text-brand hover:underline"
                          >
                            Remind
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* H. Primary State-Driven CTA & Order Tracking */}
      {cart.status === "OPEN" && (
        <div className="space-y-2">
          {isHost ? (
            <Button
              className="w-full"
              disabled={busyAction !== null || cart.items.length === 0}
              onClick={() => void patchCart({ status: "LOCKED" }, "Cart locked.")}
            >
              Lock Cart
            </Button>
          ) : (
            <p className="rounded-xl bg-slate-100 p-3 text-center text-sm font-medium text-slate-700">
              Add your dishes. Waiting for host to lock the cart.
            </p>
          )}
        </div>
      )}

      {cart.status === "LOCKED" && (
        <div className="space-y-2">
          {isHost ? (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                className="flex-1 bg-white text-ink ring-1 ring-slate-300 hover:bg-slate-50"
                disabled={busyAction !== null}
                onClick={() => void patchCart({ status: "OPEN" }, "Cart unlocked.")}
              >
                Unlock Cart
              </Button>
              <Button
                className="flex-[2]"
                disabled={busyAction !== null || !cart.addressId}
                onClick={() => void startCheckout()}
              >
                {busyAction === "checkout"
                  ? "Starting payment..."
                  : `Confirm & Request Payment (${formatRupees(cart.totalPaise)})`}
              </Button>
            </div>
          ) : (
            <p className="rounded-xl bg-amber-50 p-3 text-center text-sm font-medium text-amber-800">
              Cart is locked. Waiting for host to start payments.
            </p>
          )}
        </div>
      )}

      {cart.status === "PAYING" && (
        <div className="space-y-2">
          {myOrderShare?.status === "PENDING" && (
            <Button
              className="w-full"
              disabled={busyAction !== null}
              onClick={() => void payShare(false)}
            >
              {busyAction === "pay"
                ? "Processing..."
                : `Pay ${formatRupees(myOrderShare.amountPaise)}`}
            </Button>
          )}
          {isHost && hasPendingShares && (
            <Button
              className="w-full bg-slate-900 hover:bg-slate-800"
              disabled={busyAction !== null}
              onClick={() => void payShare(true)}
            >
              Cover Unpaid Shares ({formatRupees(unpaidTotalPaise)})
            </Button>
          )}
        </div>
      )}

      {cart.status === "PLACED" && cart.order && (
        <Card>
          <h2 className="font-bold text-emerald-800">
            Order Placed! Tracking #{cart.order.id.slice(-6).toUpperCase()}
          </h2>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-bold">
            {orderSteps.map((step) => {
              const activeIdx = orderSteps.indexOf(cart.order!.status);
              const stepIdx = orderSteps.indexOf(step);
              const done = stepIdx <= (activeIdx === -1 ? 0 : activeIdx);
              return (
                <span
                  key={step}
                  className={`rounded-full px-3 py-1 ${
                    done ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {step.replace(/_/g, " ")}
                </span>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}

export function JoinGroupPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [code, setCode] = useState(searchParams.get("code") ?? "");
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
          <label className="block text-sm font-medium" htmlFor="invite-code">
            Invite code
          </label>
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
