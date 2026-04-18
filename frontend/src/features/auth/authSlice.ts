import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { AuthUser } from "./authTypes";
import { getJson, removeKey, setJson } from "../../lib/storage";

type AuthState = {
  token: string | null;
  user: AuthUser | null;
};

const STORAGE_KEY = "bmms_auth";

const initialState: AuthState =
  getJson<AuthState>(STORAGE_KEY) ?? { token: null, user: null };

const slice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setAuth(state, action: PayloadAction<AuthState>) {
      state.token = action.payload.token;
      state.user = action.payload.user;
      setJson(STORAGE_KEY, { token: state.token, user: state.user });
    },
    clearAuth(state) {
      state.token = null;
      state.user = null;
      removeKey(STORAGE_KEY);
    },
    setUser(state, action: PayloadAction<AuthUser>) {
      state.user = action.payload;
      setJson(STORAGE_KEY, { token: state.token, user: state.user });
    }
  }
});

export const { setAuth, clearAuth, setUser } = slice.actions;
export default slice.reducer;

