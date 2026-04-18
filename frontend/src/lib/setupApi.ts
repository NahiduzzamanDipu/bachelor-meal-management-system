import type { Store } from "@reduxjs/toolkit";
import { api } from "./api";
import type { RootState } from "../app/store";
import { clearAuth } from "../features/auth/authSlice";

export function setupApi(store: Store<RootState>) {
  api.interceptors.request.use((config) => {
    const token = store.getState().auth.token;
    if (token) {
      config.headers = config.headers ?? {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  api.interceptors.response.use(
    (res) => res,
    (err) => {
      const status = err?.response?.status;
      if (status === 401) {
        store.dispatch(clearAuth());
      }
      return Promise.reject(err);
    }
  );
}
