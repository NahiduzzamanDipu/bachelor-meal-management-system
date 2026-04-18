import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { api } from "../lib/api";
import { getApiErrorMessage } from "../lib/errors";
import { currentUtcYearMonth, toMonthLabel } from "../lib/period";
import { StatCard } from "../components/ui/StatCard";
import { Spinner } from "../components/ui/Spinner";
import { EmptyState } from "../components/ui/EmptyState";
import { useAppSelector } from "../app/hooks";

type BalanceRow = {
  userId: string;
  name: string;
  phone: string;
  meals: number;
  paid: number;
  cost: number;
  balance: number;
};

type DashboardPayload = {
  period: { year: number; month: number };
  totals: {
    totalMeals: number;
    totalCost: number;
    mealRate: number;
    totalMealsToday: number;
    totalCostToday: number;
  };
  balances: BalanceRow[];
  notifications: {
    mealNotAddedToday: boolean;
  };
};

export function DashboardPage() {
  const me = useAppSelector((s) => s.auth.user);
  const defaultPeriod = useMemo(() => currentUtcYearMonth(), []);
  const [year, setYear] = useState(defaultPeriod.year);
  const [month, setMonth] = useState(defaultPeriod.month);

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardPayload | null>(null);

  const [dutyName, setDutyName] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!me?.groupId) {
        setData(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [dashRes, dutyRes] = await Promise.all([
          api.get("/dashboard", { params: { year, month } }),
          api.get("/costs/duty/reminder")
        ]);
        if (cancelled) return;
        setData(dashRes.data.data as DashboardPayload);
        const u = dutyRes.data.data?.dutyUser as { name?: string; phone?: string } | undefined;
        setDutyName(u?.name ? `${u.name} (${u.phone})` : null);
      } catch (err) {
        if (!cancelled) toast.error(getApiErrorMessage(err, "Failed to load dashboard"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [me?.groupId, year, month]);

  const balances: BalanceRow[] = data?.balances ?? [];
  const chartData = balances.map((b) => ({
    name: b.name.split(" ")[0] ?? b.name,
    balance: b.balance
  }));

  if (!me?.groupId) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Join a group to unlock analytics.</p>
        </div>
        <EmptyState title="No group yet" description="Create a group or accept a phone invite from the Group page." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Period: <span className="font-semibold">{toMonthLabel(year, month)}</span>
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div>
            <label className="label">Year</label>
            <input className="input mt-1 w-28" type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} />
          </div>
          <div>
            <label className="label">Month</label>
            <input className="input mt-1 w-24" type="number" min={1} max={12} value={month} onChange={(e) => setMonth(Number(e.target.value))} />
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              void (async () => {
                if (!me?.groupId) return;
                setLoading(true);
                try {
                  const [dashRes, dutyRes] = await Promise.all([
                    api.get("/dashboard", { params: { year, month } }),
                    api.get("/costs/duty/reminder")
                  ]);
                  setData(dashRes.data.data as DashboardPayload);
                  const u = dutyRes.data.data?.dutyUser as { name?: string; phone?: string } | undefined;
                  setDutyName(u?.name ? `${u.name} (${u.phone})` : null);
                } catch (err) {
                  toast.error(getApiErrorMessage(err, "Failed to load dashboard"));
                } finally {
                  setLoading(false);
                }
              })();
            }}
          >
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <Spinner /> Loading dashboard…
        </div>
      ) : null}

      {data?.notifications?.mealNotAddedToday ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100">
          <span className="font-semibold">Heads up:</span> you haven’t added a meal for today yet.
        </div>
      ) : null}

      {dutyName ? (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-950 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-100">
          <span className="font-semibold">Shopping duty:</span> {dutyName}
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Meals today (group)" value={String(data?.totals?.totalMealsToday ?? 0)} />
        <StatCard title="Cost today (group)" value={String(data?.totals?.totalCostToday ?? 0)} />
        <StatCard title="Meal rate (month)" value={String(data?.totals?.mealRate ?? 0)} hint="Total cost ÷ total meals" />
        <StatCard title="Total meals (month)" value={String(data?.totals?.totalMeals ?? 0)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-6">
          <div className="text-lg font-semibold">Balances</div>
          <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Positive = should receive, negative = owes (approximation based on recorded payments vs meals).
          </div>

          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ left: 8, right: 8, top: 8, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="balance" fill="#4f46e5" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <div className="text-lg font-semibold">Who owes / receives</div>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-500">
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2 pr-4">Member</th>
                  <th className="py-2 pr-4">Balance</th>
                </tr>
              </thead>
              <tbody>
                {balances.map((b) => (
                  <tr key={b.userId} className="border-b border-slate-100 dark:border-slate-900">
                    <td className="py-3 pr-4">
                      <div className="font-semibold">{b.name}</div>
                      <div className="text-xs text-slate-500">{b.phone}</div>
                    </td>
                    <td className={`py-3 pr-4 font-semibold ${b.balance >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>
                      {b.balance}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
