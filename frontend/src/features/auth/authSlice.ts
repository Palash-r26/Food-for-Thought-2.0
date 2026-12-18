import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type User = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: "CUSTOMER" | "PARTNER" | "RIDER" | "ADMIN";
  addresses?: Address[];
};

export type Address = {
  id: string;
  label: string;
  line1: string;
  city: string;
  pincode: string;
};

type AuthState = {
  token: string | null;
  user: User | null;
};

const initialState: AuthState = {
  token:
    typeof window === "undefined"
      ? null
      : window.localStorage.getItem("accessToken"),
  user: null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setSession(
      state,
      action: PayloadAction<{ token: string; user: User }>,
    ) {
      state.token = action.payload.token;
      state.user = action.payload.user;
    },
    setUser(state, action: PayloadAction<User>) {
      state.user = action.payload;
    },
    clearSession(state) {
      state.token = null;
      state.user = null;
    },
  },
});

export const { clearSession, setSession, setUser } = authSlice.actions;
export default authSlice.reducer;
