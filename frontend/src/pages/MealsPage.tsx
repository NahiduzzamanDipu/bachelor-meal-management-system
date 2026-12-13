import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import { getApiErrorMessage } from "../lib/errors";
import { utcDateInputValue } from "../lib/dateInput";
import { currentUtcYearMonth, toMonthLabel } from "../lib/period";
import { useAppSelector } from "../app/hooks";
import { Spinner } from "../components/ui/Spinner";
import { EmptyState } from "../components/ui/EmptyState";

type MealRow = {
  _id: string;
  userId: { _id: string; name: string; phone: string };
  date: string;
  breakfast: number;
  lunch: number;
  dinner: number;
  total: number;
};

export function MealsPage() {
  const me = useAppSelector((s) => s.auth.user);
  const period = useMemo(() => currentUtcYearMonth(), []);

  const [date, setDate] = useState(() => utcDateInputValue());
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<MealRow[]>([]);

  const [members, setMembers] = useState<Array<{ _id: string; name: string; phone: string }>>([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [group, setGroup] = useState<{ mealManagerId: string } | null>(null);
  const isManager = group?.mealManagerId && String(group.mealManagerId) === String(me?.id);

  const [bf, setBf] = useState(0);
  const [ln, setLn] = useState(0);
  const [dn, setDn] = useState(0);
  const [useTotal, setUseTotal] = useState(false);
  const [total, setTotal] = useState(0);
  const [saving, setSaving] = useState(false);

  const [mUserId, setMUserId] = useState<string>("");
  const [mBf, setMBf] = useState(0);
  const [mLn, setMLn] = useState(0);
  const [mDn, setMDn] = useState(0);
  const [mUseTotal, setMUseTotal] = useState(false);
  const [mTotal, setMTotal] = useState(0);
  const [mSaving, setMSaving] = useState(false);

  const [monthlyLoading, setMonthlyLoading] = useState(true);
  const [monthly, setMonthly] = useState<
    Array<{ _id: string; totalMeals: number; user: { _id: string; name: string; phone: string; email: string } }>
  >([]);

  const refreshDaily = useCallback(async () => {
    if (!me?.groupId) {
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get("/meals/daily", { params: { date } });
      setRows(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to load meals"));
    } finally {
      setLoading(false);
    }
  }, [date, me?.groupId]);

  const refreshMonthly = useCallback(async () => {
    if (!me?.groupId) {
      setMonthly([]);
      setMonthlyLoading(false);
      return;
    }
    setMonthlyLoading(true);
    try {
      const res = await api.get("/meals/monthly", { params: { year: period.year, month: period.month } });
      setMonthly(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to load monthly summary"));
    } finally {
      setMonthlyLoading(false);
    }
  }, [me?.groupId, period.month, period.year]);

  useEffect(() => {
    refreshDaily();
  }, [refreshDaily]);

  useEffect(() => {
    refreshMonthly();
  }, [refreshMonthly]);

  useEffect(() => {
    let cancelled = false;
    async function loadCtx() {
      if (!me?.groupId) {
        setMembers([]);
        setGroup(null);
        setMembersLoading(false);
        return;
      }
      setMembersLoading(true);
      try {
        const [membersRes, groupRes] = await Promise.all([
          api.get("/groups/members", { params: { page: 1, limit: 100, q: "" } }),
          api.get("/groups/me")
        ]);
        if (cancelled) return;
        setMembers(
          membersRes.data.data.items.map((x: { _id: string; name: string; phone: string }) => ({
            _id: x._id,
            name: x.name,
            phone: x.phone
          }))
        );
        setGroup(groupRes.data.data);
      } catch {
        // ignore
      } finally {
        if (!cancelled) setMembersLoading(false);
      }
    }
    void loadCtx();
    return () => {
      cancelled = true;
    };
  }, [me?.groupId, me?.id]);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    if (!me?.groupId) {
      toast.error("Join or create a group first");
      return;
    }
    setSaving(true);
    try {
      await api.post("/meals/mine", {
        date,
        breakfast: bf,
        lunch: ln,
        dinner: dn,
        ...(useTotal ? { total } : {})
      });
      toast.success("Meal saved");
      await refreshDaily();
      await refreshMonthly();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to save meal"));
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(mealId: string) {
    try {
      await api.delete(`/meals/${mealId}`);
      toast.success("Meal deleted");
      await refreshDaily();
      await refreshMonthly();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Delete failed"));
    }
  }

  async function onManagerSave(e: FormEvent) {
    e.preventDefault();
    if (!me?.groupId) return;
    if (!isManager) {
      toast.error("Only Meal Manager can add meals for others");
      return;
    }
    if (!mUserId) {
      toast.error("Select a member");
      return;
    }
    setMSaving(true);
    try {
      await api.post("/meals/for-user", {
        userId: mUserId,
        date,
        breakfast: mBf,
        lunch: mLn,
        dinner: mDn,
        ...(mUseTotal ? { total: mTotal } : {})
      });
      toast.success("Meal saved for member");
      await refreshDaily();
      await refreshMonthly();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to save member meal"));
    } finally {
      setMSaving(false);
    }
  }

  const myRow = rows.find((r) => String(r.userId?._id) === String(me?.id));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Meals</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Log meals per day. Monthly summary is for{" "}
          <span className="font-semibold">{toMonthLabel(period.year, period.month)}</span>.
        </p>
      </div>

      {!me?.groupId ? (
        <EmptyState title="No group yet" description="Create a group or accept an invite to start tracking meals." />
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-1">
          <div className="text-lg font-semibold">Add / update my meal</div>
          <form className="mt-4 space-y-4" onSubmit={onSave}>
            <div>
              <label className="label" htmlFor="mealDate">
                Date
              </label>
              <input
                id="mealDate"
                type="date"
                className="input mt-1"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="label">Breakfast</label>
                <input
                  className="input mt-1"
                  type="number"
                  min={0}
                  value={bf}
                  onChange={(e) => setBf(Number(e.target.value))}
                  disabled={useTotal}
                />
              </div>
              <div>
                <label className="label">Lunch</label>
                <input
                  className="input mt-1"
                  type="number"
                  min={0}
                  value={ln}
                  onChange={(e) => setLn(Number(e.target.value))}
                  disabled={useTotal}
                />
              </div>
              <div>
                <label className="label">Dinner</label>
                <input
                  className="input mt-1"
                  type="number"
                  min={0}
                  value={dn}
                  onChange={(e) => setDn(Number(e.target.value))}
                  disabled={useTotal}
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <input type="checkbox" checked={useTotal} onChange={(e) => setUseTotal(e.target.checked)} />
              Use total count (overrides B/L/D)
            </label>

            {useTotal ? (
              <div>
                <label className="label">Total meals</label>
                <input className="input mt-1" type="number" min={0} value={total} onChange={(e) => setTotal(Number(e.target.value))} />
              </div>
            ) : null}

            <button className="btn-primary w-full" type="submit" disabled={saving || !me?.groupId}>
              {saving ? "Saving..." : "Save meal"}
            </button>

            {myRow ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                <div className="font-semibold">Today’s saved entry</div>
                <div className="mt-1">
                  B/L/D: {myRow.breakfast}/{myRow.lunch}/{myRow.dinner} • Total: {myRow.total}
                </div>
              </div>
            ) : null}
          </form>

          {isManager ? (
            <div className="mt-6 border-t border-slate-200 pt-6 dark:border-slate-800">
              <div className="text-lg font-semibold">Manager: add meal for member</div>
              <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                You can set dinner to 2/3 etc. (numbers are allowed).
              </div>
              <form className="mt-4 space-y-4" onSubmit={onManagerSave}>
                <div>
                  <label className="label">Member</label>
                  <select
                    className="input mt-1"
                    value={mUserId}
                    onChange={(e) => setMUserId(e.target.value)}
                    disabled={membersLoading}
                  >
                    <option value="">Select member</option>
                    {members.map((m) => (
                      <option key={m._id} value={m._id}>
                        {m.name} ({m.phone})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="label">Breakfast</label>
                    <input
                      className="input mt-1"
                      type="number"
                      min={0}
                      value={mBf}
                      onChange={(e) => setMBf(Number(e.target.value))}
                      disabled={mUseTotal}
                    />
                  </div>
                  <div>
                    <label className="label">Lunch</label>
                    <input
                      className="input mt-1"
                      type="number"
                      min={0}
                      value={mLn}
                      onChange={(e) => setMLn(Number(e.target.value))}
                      disabled={mUseTotal}
                    />
                  </div>
                  <div>
                    <label className="label">Dinner</label>
                    <input
                      className="input mt-1"
                      type="number"
                      min={0}
                      value={mDn}
                      onChange={(e) => setMDn(Number(e.target.value))}
                      disabled={mUseTotal}
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
                  <input type="checkbox" checked={mUseTotal} onChange={(e) => setMUseTotal(e.target.checked)} />
                  Use total count (overrides B/L/D)
                </label>

                {mUseTotal ? (
                  <div>
                    <label className="label">Total meals</label>
                    <input
                      className="input mt-1"
                      type="number"
                      min={0}
                      value={mTotal}
                      onChange={(e) => setMTotal(Number(e.target.value))}
                    />
                  </div>
                ) : null}

                <button className="btn-primary w-full" type="submit" disabled={mSaving}>
                  {mSaving ? "Saving..." : "Save member meal"}
                </button>
              </form>
            </div>
          ) : null}
        </div>

        <div className="card p-6 lg:col-span-2">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-lg font-semibold">Daily meal list</div>
              <div className="text-sm text-slate-600 dark:text-slate-300">Everyone in your group for the selected date.</div>
            </div>
            <div>
              <label className="label" htmlFor="dailyDate">
                Date
              </label>
              <input id="dailyDate" type="date" className="input mt-1" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-500">
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2 pr-4">Member</th>
                  <th className="py-2 pr-4">B</th>
                  <th className="py-2 pr-4">L</th>
                  <th className="py-2 pr-4">D</th>
                  <th className="py-2 pr-4">Total</th>
                  <th className="py-2"> </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td className="py-6" colSpan={6}>
                      <div className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
                        <Spinner /> Loading…
                      </div>
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td className="py-6 text-slate-600 dark:text-slate-300" colSpan={6}>
                      No meals logged for this date yet.
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => {
                    const isMine = String(r.userId?._id) === String(me?.id);
                    return (
                      <tr key={r._id} className="border-b border-slate-100 dark:border-slate-900">
                        <td className="py-3 pr-4">
                          <div className="font-semibold text-slate-900 dark:text-slate-50">{r.userId?.name ?? "Unknown member"}</div>
                          <div className="text-xs text-slate-500">{r.userId?.phone ?? ""}</div>
                        </td>
                        <td className="py-3 pr-4">{r.breakfast}</td>
                        <td className="py-3 pr-4">{r.lunch}</td>
                        <td className="py-3 pr-4">{r.dinner}</td>
                        <td className="py-3 pr-4 font-semibold">{r.total}</td>
                        <td className="py-3 text-right">
                          {isMine || isManager ? (
                            <button type="button" className="btn-ghost px-3 py-1 text-xs" onClick={() => onDelete(r._id)}>
                              Delete
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-lg font-semibold">Monthly meal summary (per user)</div>
            <div className="text-sm text-slate-600 dark:text-slate-300">{toMonthLabel(period.year, period.month)}</div>
          </div>
          {monthlyLoading ? <Spinner /> : null}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr className="border-b border-slate-200 dark:border-slate-800">
                <th className="py-2 pr-4">Member</th>
                <th className="py-2 pr-4">Total meals</th>
              </tr>
            </thead>
            <tbody>
              {monthly.map((m) => (
                <tr key={m._id} className="border-b border-slate-100 dark:border-slate-900">
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-slate-900 dark:text-slate-50">{m.user?.name ?? "Unknown member"}</div>
                    <div className="text-xs text-slate-500">{m.user?.phone ?? ""}</div>
                  </td>
                  <td className="py-3 pr-4 font-semibold">{m.totalMeals}</td>
                </tr>
              ))}
              {!monthlyLoading && monthly.length === 0 ? (
                <tr>
                  <td className="py-6 text-slate-600 dark:text-slate-300" colSpan={2}>
                    No meals for this month yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
