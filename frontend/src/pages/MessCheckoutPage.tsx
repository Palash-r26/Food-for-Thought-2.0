import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { HostelPromptModal } from "../components/HostelPromptModal";
import { Button, Card, EmptyState } from "../components/ui";
import { isBeforeSlotCutoff, SLOT_INFO } from "../lib/istCutoff";
import { formatRupees } from "../lib/money";
import {
  getActiveHostel,
  getMessCart,
  getWalletCreditsPaise,
  placeMessOrder,
  saveMessCart,
  type HostelLocation,
  type MessOrder,
} from "../services/messService";

export function MessCheckoutPage() {
  const navigate = useNavigate();
  const [cart, setCart] = useState(() => getMessCart());
  const [hostel, setHostel] = useState<HostelLocation | null>(() => getActiveHostel());
  const [promptOpen, setPromptOpen] = useState(false);
  const [phone, setPhone] = useState("+91 98765 43210");
  const [coupon, setCoupon] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<MessOrder["paymentMethod"]>("UPI");
  const [useWallet, setUseWallet] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<MessOrder | null>(null);
  const walletPaise = getWalletCreditsPaise();

  if (confirmedOrder) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10">
        <Card>
          <p className="text-xs font-extrabold uppercase text-emerald-700">Order Confirmed</p>
          <h1 className="mt-1 text-2xl font-extrabold">{confirmedOrder.messName}</h1>
          <p className="mt-2 text-sm text-slate-600">
            Order ID: <strong className="font-mono">{confirmedOrder.id}</strong> · ETA{" "}
            <strong>{confirmedOrder.etaMinutes} mins</strong>
          </p>
          <p className="mt-2 text-sm">
            Delivery OTP: <strong className="font-mono text-lg">{confirmedOrder.deliveryOtp}</strong>
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={() => navigate(`/messes/orders/${confirmedOrder.id}`)}>
              Track Order
            </Button>
            <Link
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-bold"
              to="/messes"
            >
              Back to Messes
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10">
        <EmptyState
          title="Your mess order cart is empty"
          description="Pick a meal from any verified mess or tiffin kitchen."
        />
        <div className="mt-4 text-center">
          <Link className="font-bold text-[#FF5200]" to="/messes">
            Browse Messes &amp; Tiffins →
          </Link>
        </div>
      </main>
    );
  }

  const cutoffValid = isBeforeSlotCutoff(cart.dateStr, cart.slot);
  const itemsTotal = cart.items.reduce((s, i) => s + i.pricePaise * i.qty, 0);
  const deliveryFee = 0;
  const taxes = Math.round(itemsTotal * 0.05);
  const upperCoupon = coupon.trim().toUpperCase();
  const discount =
    upperCoupon === "HOSTEL20"
      ? Math.min(4000, Math.round(itemsTotal * 0.2))
      : upperCoupon === "FIRSTMEAL"
        ? 2500
        : 0;
  const beforeWallet = Math.max(0, itemsTotal + deliveryFee + taxes - discount);
  const walletUsed = useWallet ? Math.min(walletPaise, beforeWallet) : 0;
  const grandTotal = beforeWallet - walletUsed;

  function submitOrder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!cart || submitting) return;
    if (!hostel) {
      setPromptOpen(true);
      return;
    }
    if (!isBeforeSlotCutoff(cart.dateStr, cart.slot)) {
      toast.error("Slot cutoff passed while in checkout. Please pick the next slot.");
      return;
    }
    setSubmitting(true);
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;
      const order = placeMessOrder({
        cart,
        address: hostel,
        phone: phone.trim(),
        couponCode: coupon,
        paymentMethod,
        useWalletCredits: useWallet,
        deliveryFeePaise: deliveryFee,
        idempotencyKey,
      });
      toast.success(`Order ${order.id} placed!`);
      setConfirmedOrder(order);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not place order.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
      <Link className="text-sm font-bold text-[#FF5200]" to={`/messes/${cart.messId}`}>
        ← Back to {cart.messName}
      </Link>
      <h1 className="text-2xl font-extrabold">Mess Order Checkout</h1>

      {!cutoffValid && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm font-semibold text-red-800">
          Cutoff for {SLOT_INFO[cart.slot].label} ({cart.dateStr}) has passed. Return to the mess menu to pick the next available slot.
        </div>
      )}

      <form className="space-y-5" onSubmit={submitOrder}>
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold">Hostel Delivery Address</h2>
              <p className="mt-1 text-sm text-slate-600">
                {hostel
                  ? `${hostel.hostelName}, ${hostel.block}, Room ${hostel.room}`
                  : "No hostel selected"}
              </p>
            </div>
            <Button
              className="bg-slate-100 text-ink hover:bg-slate-200"
              onClick={() => setPromptOpen(true)}
              type="button"
            >
              Change
            </Button>
          </div>
          <label className="mt-3 block text-xs font-bold">
            Phone number
            <input
              className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              onChange={(e) => setPhone(e.target.value)}
              required
              value={phone}
            />
          </label>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <h2 className="font-bold">
              {cart.messName} · {SLOT_INFO[cart.slot].label} ({cart.dateStr})
            </h2>
            <button
              className="text-xs font-semibold text-red-600 hover:underline"
              onClick={() => {
                saveMessCart(null);
                setCart(null);
              }}
              type="button"
            >
              Clear cart
            </button>
          </div>
          <ul className="mt-3 space-y-2 text-sm">
            {cart.items.map((item, idx) => (
              <li key={idx} className="flex justify-between">
                <span>
                  {item.qty}× {item.name}
                  {item.customizations.length > 0 && (
                    <span className="text-xs text-slate-500">
                      {" "}
                      ({item.customizations.join(", ")})
                    </span>
                  )}
                </span>
                <span className="font-semibold">{formatRupees(item.pricePaise * item.qty)}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h2 className="font-bold">Coupon &amp; Credits</h2>
          <div className="mt-2 flex gap-2">
            <input
              className="min-h-11 flex-1 rounded-xl border border-slate-300 px-3 text-sm uppercase"
              onChange={(e) => setCoupon(e.target.value)}
              placeholder="Try HOSTEL20 or FIRSTMEAL"
              value={coupon}
            />
          </div>
          <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <input
              checked={useWallet}
              onChange={(e) => setUseWallet(e.target.checked)}
              type="checkbox"
            />
            Use skip wallet credits ({formatRupees(walletPaise)} available)
          </label>
        </Card>

        <Card>
          <h2 className="font-bold">Bill Breakdown</h2>
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-600">Item total</dt>
              <dd>{formatRupees(itemsTotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Delivery fee</dt>
              <dd>{formatRupees(deliveryFee)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Taxes (5% GST)</dt>
              <dd>{formatRupees(taxes)}</dd>
            </div>
            <div className="flex justify-between text-emerald-700">
              <dt>Coupon discount</dt>
              <dd>-{formatRupees(discount)}</dd>
            </div>
            {walletUsed > 0 && (
              <div className="flex justify-between text-emerald-700">
                <dt>Wallet credits</dt>
                <dd>-{formatRupees(walletUsed)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold">
              <dt>Total to Pay</dt>
              <dd>{formatRupees(grandTotal)}</dd>
            </div>
          </dl>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(["UPI", "CARD", "WALLET", "COD"] as const).map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => setPaymentMethod(method)}
                className={`min-h-11 rounded-xl border text-xs font-bold ${
                  paymentMethod === method
                    ? "border-[#FF5200] bg-orange-50 text-[#FF5200]"
                    : "border-slate-200 bg-white"
                }`}
              >
                {method}
              </button>
            ))}
          </div>

          <Button
            className="mt-5 w-full"
            disabled={!cutoffValid || submitting}
            type="submit"
          >
            {submitting ? "Placing order..." : `Pay ${formatRupees(grandTotal)} & Place Order`}
          </Button>
        </Card>
      </form>

      <HostelPromptModal
        onClose={() => setPromptOpen(false)}
        onSelect={(loc) => setHostel(loc)}
        open={promptOpen}
      />
    </main>
  );
}
