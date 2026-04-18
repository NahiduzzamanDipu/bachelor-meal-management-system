import { Outlet } from "react-router-dom";
import { Navbar } from "./Navbar";

export function AppShell() {
  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="mx-auto min-h-[calc(100vh-57px)] max-w-7xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
