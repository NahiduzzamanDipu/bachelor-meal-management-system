import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { getJson, removeKey, setJson } from "../../lib/storage";

export type ThemeMode = "light" | "dark" | "system";

type UiState = {
  theme: ThemeMode;
};

const STORAGE_KEY = "bmms_theme";

const initialState: UiState = getJson<UiState>(STORAGE_KEY) ?? { theme: "system" };

const slice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    setTheme(state, action: PayloadAction<ThemeMode>) {
      state.theme = action.payload;
      setJson(STORAGE_KEY, { theme: state.theme });
    },
    resetTheme(state) {
      state.theme = "system";
      removeKey(STORAGE_KEY);
    }
  }
});

export const { setTheme, resetTheme } = slice.actions;
export default slice.reducer;
