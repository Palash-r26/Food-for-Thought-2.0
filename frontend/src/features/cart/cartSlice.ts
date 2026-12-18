import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type CartItem = {
  menuItemId: string;
  vendorId: string;
  vendorName: string;
  name: string;
  pricePaise: number;
  qty: number;
  veg: boolean;
  imageUrl: string | null;
};

type CartState = {
  vendorId: string | null;
  vendorName: string | null;
  items: CartItem[];
};

const initialState: CartState = {
  vendorId: null,
  vendorName: null,
  items: [],
};

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    addItem(state, action: PayloadAction<CartItem>) {
      if (state.vendorId === null) {
        state.vendorId = action.payload.vendorId;
        state.vendorName = action.payload.vendorName;
      }
      const current = state.items.find(
        (item) => item.menuItemId === action.payload.menuItemId,
      );
      if (current) current.qty += action.payload.qty;
      else state.items.push(action.payload);
    },
    setItemQuantity(
      state,
      action: PayloadAction<{ menuItemId: string; qty: number }>,
    ) {
      const item = state.items.find(
        (candidate) => candidate.menuItemId === action.payload.menuItemId,
      );
      if (item) item.qty = action.payload.qty;
      state.items = state.items.filter((candidate) => candidate.qty > 0);
      if (state.items.length === 0) {
        state.vendorId = null;
        state.vendorName = null;
      }
    },
    removeItem(state, action: PayloadAction<string>) {
      state.items = state.items.filter(
        (item) => item.menuItemId !== action.payload,
      );
      if (state.items.length === 0) {
        state.vendorId = null;
        state.vendorName = null;
      }
    },
    clearCart(state) {
      state.vendorId = null;
      state.vendorName = null;
      state.items = [];
    },
  },
});

export const { addItem, clearCart, removeItem, setItemQuantity } =
  cartSlice.actions;
export default cartSlice.reducer;
