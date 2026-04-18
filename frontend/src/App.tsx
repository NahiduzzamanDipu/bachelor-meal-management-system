import { Provider } from "react-redux";
import { Toaster } from "react-hot-toast";
import { store } from "./app/store";
import { setupApi } from "./lib/setupApi";
import { ThemeProvider } from "./app/ThemeProvider";
import { AppRoutes } from "./app/routes";

setupApi(store);

export default function App() {
  return (
    <Provider store={store}>
      <ThemeProvider>
        <AppRoutes />
        <Toaster position="top-center" />
      </ThemeProvider>
    </Provider>
  );
}
