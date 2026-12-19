import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import type { AppDispatch, RootState } from "../app/store";
import { addItem } from "../features/cart/cartSlice";
import { useGroupSession } from "../features/group-session/GroupSessionContext";

export type DishForCart = {
  id: string;
  name: string;
  pricePaise: number;
  veg: boolean;
  imageUrl?: string | null;
  available?: boolean;
};

export function useAddToCart(
  vendorId: string,
  vendorName: string,
  dish: DishForCart,
) {
  const dispatch = useDispatch<AppDispatch>();
  const cartVendorId = useSelector((state: RootState) => state.cart.vendorId);
  const { session, cart, pendingKeys, addDish, updateQty } = useGroupSession();

  const isGroupMode = Boolean(session?.active);
  const isOtherRestaurant = false;
  const isCartLocked = Boolean(isGroupMode && cart && cart.status !== "OPEN");
  const isUnavailable = dish.available === false;

  const myGroupItem = isGroupMode && cart
    ? cart.items.find(
        (item) =>
          item.menuItemId === dish.id && item.addedById === session?.memberId,
      )
    : undefined;

  const pending = Boolean(
    pendingKeys[`add:${dish.id}`] ||
      (myGroupItem && pendingKeys[`qty:${myGroupItem.id}`]),
  );

  function add(notes?: string) {
    if (isUnavailable || isOtherRestaurant || isCartLocked || pending) return;

    if (isGroupMode) {
      void addDish({
        menuItemId: dish.id,
        name: dish.name,
        pricePaise: dish.pricePaise,
        veg: dish.veg,
        notes,
      });
      return;
    }

    if (cartVendorId && cartVendorId !== vendorId) {
      toast.warn("Your cart has items from another vendor. Clear it before switching vendors.");
      return;
    }
    dispatch(
      addItem({
        menuItemId: dish.id,
        vendorId,
        vendorName,
        name: dish.name,
        pricePaise: dish.pricePaise,
        qty: 1,
        veg: dish.veg,
        imageUrl: dish.imageUrl ?? null,
      }),
    );
    toast.success(`${dish.name} added to cart.`);
  }

  function increment() {
    if (!myGroupItem || pending || isCartLocked || isOtherRestaurant) return;
    void updateQty(myGroupItem.id, myGroupItem.qty + 1);
  }

  function decrement() {
    if (!myGroupItem || pending || isCartLocked || isOtherRestaurant) return;
    void updateQty(myGroupItem.id, myGroupItem.qty - 1);
  }

  return {
    isGroupMode,
    isOtherRestaurant,
    isCartLocked,
    isUnavailable,
    pending,
    groupRestaurantName: cart?.vendorName ?? "the group restaurant",
    currentGroupQty: myGroupItem?.qty ?? 0,
    buttonLabel: isUnavailable
      ? "Unavailable"
      : isOtherRestaurant
        ? "Locked to group kitchen"
        : isCartLocked
          ? "Cart locked"
          : isGroupMode
            ? "Add to group cart"
            : "Add",
    add,
    increment,
    decrement,
  };
}
