import { Link, NavLink, useNavigate } from "react-router-dom";
import { Moon, Sun, UtensilsCrossed } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { clearAuth } from "../../features/auth/authSlice";
import { setTheme, type ThemeMode } from "../../features/ui/uiSlice";
import { api } from "../../lib/api";
import toast from "react-hot-toast";

export function Navbar() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((s) => s.auth.user);
  const theme = useAppSelector((s) => s.ui.theme);

  async function logout() {
    try {
      await api.post("/auth/logout");
    } catch {
      // ignore
    } finally {
      dispatch(clearAuth());
      toast.success("Logged out");
      navigate("/login");
    }
  }

  function cycleTheme() {
    const order: ThemeMode[] = ["system", "light", "dark"];
    const idx = order.indexOf(theme);
    dispatch(setTheme(order[(idx + 1) % order.length]));
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/70">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 lg:flex-nowrap">
        <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <UtensilsCrossed className="h-5 w-5" />
          </span>
          <span className="hidden sm:inline">Bachelor Meal</span>
        </Link>

        {user ? (
          <nav
            aria-label="Main navigation"
            className="order-3 flex w-full items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900 lg:order-none lg:mx-auto lg:w-auto"
          >
            <NavItem to="/dashboard" label="Dashboard" />
            <NavItem to="/meals" label="Meals" />
            <NavItem to="/costs" label="Shopping" />
            <NavItem to="/routine" label="Routine" />
            <NavItem to="/group" label="Group" />
            <NavItem to="/profile" label="Profile" />
          </nav>
        ) : (
          <div className="mx-auto hidden md:block" />
        )}

        <div className="ml-auto flex items-center gap-2">
          <button type="button" className="btn-ghost" onClick={cycleTheme} aria-label="Toggle theme">
            {theme === "dark" ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <div className="hidden text-right sm:block">
                <div className="text-xs text-slate-500 dark:text-slate-400">Signed in</div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">{user.name}</div>
              </div>
              <button type="button" className="btn-ghost" onClick={logout}>
                Logout
              </button>
            </div>
          ) : (
            <Link className="btn-primary" to="/login">
              Login
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

function NavItem({ to, label }: { to: string; label: string }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        [
          "rounded-lg px-3 py-2 text-sm font-semibold transition",
          isActive
            ? "bg-indigo-600 text-white shadow-sm"
            : "text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
        ].join(" ")
      }
    >
      {label}
    </NavLink>
  );
}
