import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { apiClient } from "../api/client";
import type { AppDispatch, RootState } from "../app/store";
import { clearCart, removeItem, setItemQuantity } from "../features/cart/cartSlice";
import { formatRupees } from "../lib/money";
import { Button, Card, EmptyState } from "../components/ui";

export function CartPage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const cart = useSelector((state: RootState) => state.cart);
  const user = useSelector((state: RootState) => state.auth.user);
  const token = useSelector((state: RootState) => state.auth.token);
  const totalPaise = cart.items.reduce(
    (total, item) => total + item.pricePaise * item.qty,
    0,
  );

  async function startGroupOrder() {
    if (!user && !token) {
      navigate("/login");
      return;
    }
    if (!cart.vendorId) return;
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
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-3xl font-bold">Your cart</h1>
      {cart.items.length === 0 ? (
        <div className="mt-5">
          <EmptyState title="Your cart is empty" description="Browse a menu and add a meal to get started." />
        </div>
      ) : (
        <>
          <p className="mt-2 text-slate-600">{cart.vendorName}</p>
          <div className="mt-5 space-y-3">
            {cart.items.map((item) => (
              <Card key={item.menuItemId}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-semibold">{item.name}</h2>
                    <p className="mt-1 text-sm text-slate-600">{formatRupees(item.pricePaise)} each</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="sr-only" htmlFor={`qty-${item.menuItemId}`}>Quantity for {item.name}</label>
                    <input
                      className="min-h-11 w-20 rounded-lg border border-slate-300 px-2"
                      id={`qty-${item.menuItemId}`}
                      min={0}
                      onChange={(event) =>
                        dispatch(setItemQuantity({
                          menuItemId: item.menuItemId,
                          qty: Number(event.target.value),
                        }))
                      }
                      type="number"
                      value={item.qty}
                    />
                    <Button className="bg-white text-red-700 hover:bg-red-50" onClick={() => dispatch(removeItem(item.menuItemId))}>
                      Remove
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
          <Card>
            <div className="flex justify-between font-semibold">
              <span>Subtotal</span><span>{formatRupees(totalPaise)}</span>
            </div>
            <p className="mt-2 text-sm text-slate-600">Prices are displayed from the vendor menu. Checkout totals are calculated by the server.</p>
            <Button className="mt-4 w-full" onClick={startGroupOrder}>
              Start a group order
            </Button>
          </Card>
        </>
      )}
    </div>
  );
}
