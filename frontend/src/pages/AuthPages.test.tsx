import { configureStore } from "@reduxjs/toolkit";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../api/client";
import authReducer from "../features/auth/authSlice";
import cartReducer from "../features/cart/cartSlice";
import { LoginPage, SignupPage } from "./AuthPages";

vi.mock("../api/client", () => ({ apiClient: vi.fn() }));
afterEach(cleanup);

function renderAuth(initialPath = "/signup") {
  const store = configureStore({
    reducer: { auth: authReducer, cart: cartReducer },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<p>Home page</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe("authentication panels", () => {
  it("shows fields supported by registration and switches to login", async () => {
    renderAuth();

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sign up" })).toBeInTheDocument();
    expect(screen.getByLabelText("Phone number")).toBeRequired();
    expect(screen.getByLabelText("Name")).toBeRequired();
    expect(screen.getByLabelText("Email")).toBeRequired();
    expect(screen.getByLabelText("Password, at least 8 characters")).toHaveAttribute("minLength", "8");
    expect(screen.getByLabelText("Account type")).toHaveValue("CUSTOMER");

    fireEvent.click(screen.getByRole("link", { name: "Login" }));
    expect(await screen.findByRole("heading", { name: "Login" })).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeRequired();
    expect(vi.mocked(apiClient)).not.toHaveBeenCalled();
  });

  it("closes on Escape and returns to the underlying route", async () => {
    renderAuth("/login");

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });

    expect(await screen.findByText("Home page")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
