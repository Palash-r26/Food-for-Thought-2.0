import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import authReducer from "../features/auth/authSlice";
import cartReducer from "../features/cart/cartSlice";
import { CartPage } from "./CartPage";

describe("CartPage", () => {
  it("shows a total calculated from the displayed item quantities and prices", () => {
    const store = configureStore({
      reducer: { auth: authReducer, cart: cartReducer },
      preloadedState: {
        auth: { token: null, user: null },
        cart: {
          vendorId: "vendor-1",
          vendorName: "Campus Kitchen",
          items: [
            {
              menuItemId: "item-1",
              vendorId: "vendor-1",
              vendorName: "Campus Kitchen",
              name: "Dosa",
              pricePaise: 5000,
              qty: 2,
              veg: true,
              imageUrl: null,
            },
            {
              menuItemId: "item-2",
              vendorId: "vendor-1",
              vendorName: "Campus Kitchen",
              name: "Lassi",
              pricePaise: 3000,
              qty: 1,
              veg: true,
              imageUrl: null,
            },
          ],
        },
      },
    });

    render(
      <Provider store={store}>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <CartPage />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByText("₹130.00")).toBeInTheDocument();
  });
});
