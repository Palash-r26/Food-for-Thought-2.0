import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { FiPhone } from "react-icons/fi";
import { toast } from "react-toastify";
import { Button, Card, EmptyState } from "../components/ui";
import { SLOT_INFO } from "../lib/istCutoff";
import { formatRupees } from "../lib/money";
import {
  advanceMessOrderStatus,
  getMessComplaints,
  getMessOrders,
  getMessReviewForOrder,
  getReminderPrefs,
  saveMessCart,
  saveMessReview,
  saveReminderPrefs,
  submitMessComplaint,
  type MessComplaint,
  type MessOrder,
  type MessOrderStatus,
  type ReminderPrefs,
} from "../services/messService";

const TIMELINE: MessOrderStatus[] = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export function MessOrdersPage() {
  const { orderId } = useParams();
  const [orders, setOrders] = useState<MessOrder[]>(() => getMessOrders());
  const [complaints, setComplaints] = useState<MessComplaint[]>(() => getMessComplaints());
  const [prefs, setPrefs] = useState<ReminderPrefs>(() => getReminderPrefs());

  // Review form state
  const [reviewOrderId, setReviewOrderId] = useState<string | null>(null);
  const [foodRating, setFoodRating] = useState(5);
  const [qtyRating, setQtyRating] = useState(5);
  const [hygieneRating, setHygieneRating] = useState(5);
  const [deliveryRating, setDeliveryRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  // Complaint form state
  const [complaintOrder, setComplaintOrder] = useState<MessOrder | null>(null);
  const [issueType, setIssueType] = useState<MessComplaint["issueType"]>("HYGIENE");
  const [issueText, setIssueText] = useState("");

  const activeOrder = orderId ? orders.find((o) => o.id === orderId) : orders[0];

  function simulateNextStage(order: MessOrder) {
    const idx = TIMELINE.indexOf(order.status);
    if (idx === -1 || idx >= TIMELINE.length - 1) return;
    const next = TIMELINE[idx + 1];
    advanceMessOrderStatus(order.id, next);
    setOrders(getMessOrders());
    toast.info(`Order ${order.id}: ${next.replace(/_/g, " ")}`);
  }

  function handleReorder(order: MessOrder) {
    saveMessCart({
      messId: order.messId,
      messName: order.messName,
      dateStr: order.dateStr,
      slot: order.slot,
      items: order.items,
    });
    toast.success("Items copied to mess checkout.");
  }

  function downloadReceipt(order: MessOrder) {
    const lines = [
      `FirstStore Mess Receipt - ${order.id}`,
      `Kitchen: ${order.messName}`,
      `Slot: ${order.slot} (${order.dateStr})`,
      `Total Paid: ${formatRupees(order.totalPaise)} (${order.paymentMethod})`,
    ].join("\n");
    const blob = new Blob([lines], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${order.id}-receipt.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function submitReview(order: MessOrder, e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const avg = Math.round((foodRating + qtyRating + hygieneRating + deliveryRating) / 4);
    saveMessReview(order.messId, order.id, {
      author: "You",
      rating: avg,
      food: foodRating,
      quantity: qtyRating,
      hygiene: hygieneRating,
      delivery: deliveryRating,
      comment: reviewComment.trim() || "Great homestyle meal!",
    });
    setReviewOrderId(null);
    setReviewComment("");
    toast.success("Review saved (editable for 24 hours).");
  }

  function handleComplaintSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!complaintOrder) return;
    submitMessComplaint({
      orderId: complaintOrder.id,
      messName: complaintOrder.messName,
      issueType,
      description: issueText.trim(),
    });
    setComplaints(getMessComplaints());
    setComplaintOrder(null);
    setIssueText("");
    toast.info("Complaint submitted. Track its status below.");
  }

  function updatePref(key: keyof ReminderPrefs) {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    saveReminderPrefs(next);
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link className="text-sm font-bold text-[#FF5200]" to="/messes">
            ← Back to Messes
          </Link>
          <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">
            Mess Orders &amp; Live Tracking
          </h1>
        </div>
      </div>

      {/* Live Tracking Card */}
      {activeOrder && (
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase text-[#FF5200]">
                {activeOrder.status === "DELIVERED" ? "Delivered" : "Live Tracking"} ·{" "}
                {activeOrder.id}
              </p>
              <h2 className="mt-1 text-xl font-extrabold">{activeOrder.messName}</h2>
              <p className="text-xs text-slate-500">
                {SLOT_INFO[activeOrder.slot].label} ({activeOrder.dateStr}) · Delivery OTP:{" "}
                <strong className="font-mono text-ink">{activeOrder.deliveryOtp}</strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {activeOrder.status !== "DELIVERED" && activeOrder.status !== "CANCELLED" && (
                <Button
                  className="min-h-10 px-3 py-1 text-xs"
                  onClick={() => simulateNextStage(activeOrder)}
                >
                  Simulate next stage
                </Button>
              )}
              <a
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-300 px-3 text-xs font-bold"
                href={`tel:${activeOrder.riderPhone}`}
              >
                <FiPhone aria-hidden="true" /> Call {activeOrder.riderName}
              </a>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {TIMELINE.map((stage) => {
              const idx = TIMELINE.indexOf(activeOrder.status);
              const sIdx = TIMELINE.indexOf(stage);
              const done = sIdx <= idx;
              return (
                <span
                  key={stage}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    done ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {stage.replace(/_/g, " ")}
                </span>
              );
            })}
          </div>
        </Card>
      )}

      {/* Past Orders */}
      {orders.length === 0 ? (
        <EmptyState
          title="No mess orders yet"
          description="Place a one-time meal order from any Mess profile to track it here."
        />
      ) : (
        <div className="space-y-4">
          <h2 className="text-lg font-extrabold">Order History</h2>
          {orders.map((order) => {
            const existingReview = getMessReviewForOrder(order.messId, order.id);
            return (
              <Card key={order.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-extrabold">
                      {order.messName} · {formatRupees(order.totalPaise)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {order.id} · {SLOT_INFO[order.slot].label} ({order.dateStr}) · {order.status}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      className="inline-flex min-h-10 items-center rounded-xl bg-orange-50 px-3 text-xs font-bold text-[#FF5200]"
                      onClick={() => handleReorder(order)}
                      to="/messes/checkout"
                    >
                      Reorder
                    </Link>
                    <button
                      className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs font-bold"
                      onClick={() => downloadReceipt(order)}
                      type="button"
                    >
                      Receipt
                    </button>
                    <button
                      className="min-h-10 rounded-xl border border-red-200 px-3 text-xs font-bold text-red-700"
                      onClick={() => setComplaintOrder(order)}
                      type="button"
                    >
                      Report issue
                    </button>
                    {order.status === "DELIVERED" && (
                      <button
                        className="min-h-10 rounded-xl bg-emerald-700 px-3 text-xs font-bold text-white"
                        onClick={() => setReviewOrderId(order.id)}
                        type="button"
                      >
                        {existingReview ? "Edit Review" : "Leave Review"}
                      </button>
                    )}
                  </div>
                </div>

                {reviewOrderId === order.id && (
                  <form
                    className="mt-4 space-y-3 border-t border-slate-100 pt-4"
                    onSubmit={(e) => submitReview(order, e)}
                  >
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {(
                        [
                          ["Food", foodRating, setFoodRating],
                          ["Quantity", qtyRating, setQtyRating],
                          ["Hygiene", hygieneRating, setHygieneRating],
                          ["Delivery", deliveryRating, setDeliveryRating],
                        ] as const
                      ).map(([label, val, setter]) => (
                        <label key={label} className="text-xs font-bold">
                          {label} (1–5)
                          <input
                            className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 px-2"
                            max={5}
                            min={1}
                            onChange={(e) => setter(Number(e.target.value))}
                            type="number"
                            value={val}
                          />
                        </label>
                      ))}
                    </div>
                    <input
                      className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Write your review..."
                      value={reviewComment}
                    />
                    <Button type="submit">Submit Review</Button>
                  </form>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Complaint Modal */}
      {complaintOrder && (
        <Card>
          <h2 className="font-extrabold">Report a problem for {complaintOrder.id}</h2>
          <form className="mt-3 space-y-3" onSubmit={handleComplaintSubmit}>
            <select
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              onChange={(e) => setIssueType(e.target.value as MessComplaint["issueType"])}
              value={issueType}
            >
              <option value="HYGIENE">Hygiene issue</option>
              <option value="WRONG_ITEM">Wrong item</option>
              <option value="LATE">Late delivery</option>
              <option value="QUANTITY">Quantity mismatch</option>
              <option value="OTHER">Other</option>
            </select>
            <textarea
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
              onChange={(e) => setIssueText(e.target.value)}
              placeholder="Describe what went wrong..."
              required
              rows={3}
              value={issueText}
            />
            <div className="flex gap-2">
              <Button type="submit">Submit Complaint</Button>
              <Button
                className="bg-slate-100 text-ink"
                onClick={() => setComplaintOrder(null)}
                type="button"
              >
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Complaints Tracker */}
      {complaints.length > 0 && (
        <Card>
          <h2 className="font-extrabold">Your Complaints</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {complaints.map((c) => (
              <li key={c.id} className="flex justify-between rounded-xl bg-slate-50 p-3">
                <span>
                  <strong>{c.messName}</strong> ({c.issueType}): {c.description}
                </span>
                <span className="font-bold text-amber-800">{c.status}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Smart Reminder Preferences */}
      <Card>
        <h2 className="font-extrabold">Smart Meal Reminders</h2>
        <div className="mt-3 space-y-2 text-sm">
          <label className="flex min-h-10 cursor-pointer items-center gap-2">
            <input
              checked={prefs.cutoffReminder}
              onChange={() => updatePref("cutoffReminder")}
              type="checkbox"
            />
            Lunch / Dinner cutoff alerts (&quot;Order closes in 30 minutes&quot;)
          </label>
          <label className="flex min-h-10 cursor-pointer items-center gap-2">
            <input
              checked={prefs.renewalReminder}
              onChange={() => updatePref("renewalReminder")}
              type="checkbox"
            />
            Subscription renewal alerts (&quot;Plan ends in 3 days&quot;)
          </label>
          <label className="flex min-h-10 cursor-pointer items-center gap-2">
            <input
              checked={prefs.menuUpdateReminder}
              onChange={() => updatePref("menuUpdateReminder")}
              type="checkbox"
            />
            Daily menu updates from favourite messes
          </label>
        </div>
      </Card>
    </main>
  );
}
