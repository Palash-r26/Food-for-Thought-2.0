import { useSelector, useDispatch } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { FiArrowLeft, FiMinus, FiPlus, FiTrash2 } from "react-icons/fi";
import { apiClient } from "../api/client";
import type { AppDispatch, RootState } from "../app/store";
import { clearCart, removeItem, setItemQuantity } from "../features/cart/cartSlice";
import { useGroupSession } from "../features/group-session/GroupSessionContext";
import { formatRupees } from "../lib/money";
import { Button, EmptyState } from "../components/ui";

export function CartPage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const cart = useSelector((state: RootState) => state.cart);
  const user = useSelector((state: RootState) => state.auth.user);
  const token = useSelector((state: RootState) => state.auth.token);
  const { session: groupSession } = useGroupSession();
  const totalPaise = cart.items.reduce(
    (total, item) => total + item.pricePaise * item.qty,
    0,
  );

  async function startGroupOrder() {
    if (!user && !token) {
      navigate("/login");
      return;
    }
    if (!cart.vendorId || cart.items.length === 0) return;
    try {
      const response = await apiClient<{ id: string; code: string }>(
        "/group-carts",
        {
          method: "POST",
          body: JSON.stringify({ vendorId: cart.vendorId }),
        },
      );
      for (const item of cart.items) {
        await apiClient(`/group-carts/${response.id}/items`, {
          method: "POST",
          body: JSON.stringify({ menuItemId: item.menuItemId, qty: item.qty }),
        });
      }
      dispatch(clearCart());
      navigate(`/group-carts/${response.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start group order.");
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <Link className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-slate-600 hover:text-orange-800" to="/">
        <FiArrowLeft aria-hidden="true" />
        Continue browsing
      </Link>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-orange-800">Your order</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-slate-950">Your cart</h1>
          {cart.vendorName && <p className="mt-2 text-sm font-semibold text-slate-600">{cart.vendorName}</p>}
        </div>
        {cart.items.length > 0 && (
          <span className="rounded-full bg-slate-100 px-4 py-2 text-sm font-bold text-slate-700">
            {cart.items.reduce((quantity, item) => quantity + item.qty, 0)} items
          </span>
        )}
      </div>

      {cart.items.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <EmptyState title="Your cart is empty" description="Browse a kitchen menu and add a meal to get started." />
          <Link className="mx-auto mt-5 flex min-h-12 w-fit items-center rounded-xl bg-orange-600 px-5 font-bold text-white transition hover:bg-orange-700" to="/">
            Explore kitchens
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section aria-label="Items in your cart" className="space-y-3">
            {cart.items.map((item) => (
              <article className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5" key={item.menuItemId}>
                {item.imageUrl ? (
                  <img
                    alt=""
                    className="h-20 w-20 shrink-0 rounded-xl bg-slate-100 object-cover sm:h-24 sm:w-24"
                    decoding="async"
                    loading="lazy"
                    src={item.imageUrl}
                  />
                ) : (
                  <div aria-hidden="true" className="h-20 w-20 shrink-0 rounded-xl bg-orange-50 sm:h-24 sm:w-24" />
                )}
                <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="flex items-start gap-2">
                      <span aria-label={item.veg ? "Vegetarian" : "Non-vegetarian"} className={`mt-1 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border ${item.veg ? "border-emerald-700 text-emerald-700" : "border-red-700 text-red-700"}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${item.veg ? "bg-emerald-700" : "bg-red-700"}`} />
                      </span>
                      <h2 className="truncate font-bold text-slate-950">{item.name}</h2>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{formatRupees(item.pricePaise)} each</p>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <div className="inline-flex min-h-10 items-center rounded-lg border border-slate-200">
                      <button
                        aria-label={`Decrease quantity of ${item.name}`}
                        className="flex h-10 w-10 items-center justify-center text-slate-700 hover:bg-slate-50"
                        onClick={() => dispatch(setItemQuantity({ menuItemId: item.menuItemId, qty: item.qty - 1 }))}
                        type="button"
                      >
                        <FiMinus aria-hidden="true" />
                      </button>
                      <span aria-live="polite" className="min-w-8 text-center text-sm font-bold">{item.qty}</span>
                      <button
                        aria-label={`Increase quantity of ${item.name}`}
                        className="flex h-10 w-10 items-center justify-center text-slate-700 hover:bg-slate-50"
                        onClick={() => dispatch(setItemQuantity({ menuItemId: item.menuItemId, qty: item.qty + 1 }))}
                        type="button"
                      >
                        <FiPlus aria-hidden="true" />
                      </button>
                    </div>
                    <span className="min-w-20 text-right text-sm font-extrabold text-slate-950">{formatRupees(item.pricePaise * item.qty)}</span>
                    <button
                      aria-label={`Remove ${item.name} from cart`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition hover:bg-red-50 hover:text-red-700"
                      onClick={() => dispatch(removeItem(item.menuItemId))}
                      type="button"
                    >
                      <FiTrash2 aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </section>

          <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-28">
            <h2 className="text-lg font-extrabold text-slate-950">Order summary</h2>
            <div className="mt-5 border-t border-slate-200 pt-4">
              <div className="flex justify-between text-lg font-extrabold text-slate-950">
                <span>Subtotal</span>
                <span>{formatRupees(totalPaise)}</span>
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                Menu prices are shown here. The server calculates the final order total; no delivery charge or discount is assumed.
              </p>
            </div>
            {groupSession?.active ? (
              <div className="mt-5 space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
                <p>Personal cart paused during group order.</p>
                <Link className="inline-block underline" to={`/group-carts/${groupSession.groupOrderId}`}>
                  Return to group cart
                </Link>
              </div>
            ) : (
              <Button className="mt-5 min-h-12 w-full justify-center" onClick={startGroupOrder}>
                Start a group order
              </Button>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
