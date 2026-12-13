import { useEffect, useMemo, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import { getApiErrorMessage } from "../lib/errors";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { setUser } from "../features/auth/authSlice";
import { StatCard } from "../components/ui/StatCard";
import { Spinner } from "../components/ui/Spinner";
import { currentUtcYearMonth, toMonthLabel } from "../lib/period";

export function ProfilePage() {
  const dispatch = useAppDispatch();
  const authUser = useAppSelector((s) => s.auth.user);

  const [name, setName] = useState(() => authUser?.name ?? "");
  const [phone, setPhone] = useState(() => authUser?.phone ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(authUser?.name ?? "");
    setPhone(authUser?.phone ?? "");
  }, [authUser?.name, authUser?.phone]);

  const period = useMemo(() => currentUtcYearMonth(), []);
  const [statsLoading, setStatsLoading] = useState(true);
  const [stats, setStats] = useState<{ totalMeals: number; totalCost: number; balance: number; mealRate: number } | null>(
    null
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setStatsLoading(true);
      try {
        const res = await api.get("/users/me/stats", { params: { year: period.year, month: period.month } });
        if (!cancelled) setStats(res.data.data);
      } catch (err) {
        if (!cancelled) toast.error(getApiErrorMessage(err, "Failed to load stats"));
      } finally {
        if (!cancelled) setStatsLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [period.month, period.year]);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.patch("/users/me", { name: name.trim(), phone: phone.trim() });
      dispatch(setUser(res.data.data));
      toast.success("Profile updated");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Update failed"));
    } finally {
      setSaving(false);
    }
  }

  const balanceTone = stats ? (stats.balance >= 0 ? "good" : "bad") : "neutral";
  const balanceHint = stats
    ? stats.balance >= 0
      ? "Positive means you should receive money (net payer vs meals)."
      : "Negative means you owe money (meals exceeded what you paid)."
    : undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Update your details and review your personal stats for{" "}
          <span className="font-semibold">{toMonthLabel(period.year, period.month)}</span>.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard
          title="Your meals (month)"
          value={statsLoading ? "…" : String(stats?.totalMeals ?? 0)}
          hint="Meals you logged this month."
        />
        <StatCard
          title="Your shopping paid (month)"
          value={statsLoading ? "…" : String(stats?.totalCost ?? 0)}
          hint="Total amount you paid for shopping entries."
        />
        <StatCard
          title="Your balance (month)"
          value={statsLoading ? "…" : String(stats?.balance ?? 0)}
          tone={balanceTone}
          hint={balanceHint}
        />
      </div>

      <div className="card p-6">
        <div className="text-lg font-semibold">Edit profile</div>
        <form className="mt-4 grid gap-4 md:grid-cols-2" onSubmit={onSave}>
          <div className="md:col-span-2">
            <label className="label" htmlFor="email">
              Email
            </label>
            <input id="email" className="input mt-1" value={authUser?.email ?? ""} disabled />
            <div className="mt-1 text-xs text-slate-500">Email can’t be changed from the UI (keeps accounting stable).</div>
          </div>

          <div>
            <label className="label" htmlFor="name">
              Name
            </label>
            <input id="name" className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>

          <div>
            <label className="label" htmlFor="phone">
              Phone
            </label>
            <input id="phone" className="input mt-1" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </div>

          <div className="md:col-span-2 flex items-center gap-3">
            <button className="btn-primary" type="submit" disabled={saving}>
              {saving ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner /> Saving…
                </span>
              ) : (
                "Save changes"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
