import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import { getApiErrorMessage } from "../lib/errors";
import { utcDateInputValue } from "../lib/dateInput";
import { currentUtcYearMonth, toMonthLabel } from "../lib/period";
import { useAppSelector } from "../app/hooks";
import { EmptyState } from "../components/ui/EmptyState";
import { Spinner } from "../components/ui/Spinner";

type Member = {
  _id: string;
  name: string;
  phone: string;
  email: string;
  role: "admin" | "member";
};

type CostRow = {
  _id: string;
  date: string;
  amount: number;
  note?: string;
  paidBy: { _id: string; name: string; phone: string };
};

export function CostsPage() {
  const me = useAppSelector((s) => s.auth.user);

  const period = useMemo(() => currentUtcYearMonth(), []);

  const [date, setDate] = useState(() => utcDateInputValue());
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [paidBy, setPaidBy] = useState<string>("");

  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<CostRow[]>([]);
  const [totalPages, setTotalPages] = useState(1);

  const [membersLoading, setMembersLoading] = useState(true);
  const [members, setMembers] = useState<Member[]>([]);
  const [myRole, setMyRole] = useState<"admin" | "member" | null>(null);
  const [group, setGroup] = useState<{ mealManagerId: string } | null>(null);
  const isManager = group?.mealManagerId && String(group.mealManagerId) === String(me?.id);

  const refreshCosts = useCallback(async () => {
    if (!me?.groupId) {
      setRows([]);
      setTotalPages(1);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get("/costs", {
        params: { year: period.year, month: period.month, page, limit }
      });
      setRows(res.data.data.items);
      setTotalPages(Math.max(1, res.data.data.totalPages ?? 1));
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to load costs"));
    } finally {
      setLoading(false);
    }
  }, [limit, me?.groupId, page, period.month, period.year]);

  const refreshMembers = useCallback(async () => {
    if (!me?.groupId) {
      setMembers([]);
      setGroup(null);
      setMyRole(null);
      setMembersLoading(false);
      return;
    }
    setMembersLoading(true);
    try {
      const [res, groupRes] = await Promise.all([
        api.get("/groups/members", { params: { page: 1, limit: 50, q: "" } }),
        api.get("/groups/me")
      ]);
      const items = res.data.data.items as Member[];
      setMembers(items);
      setGroup(groupRes.data.data);
      const mine = items.find((m) => String(m._id) === String(me?.id));
      setMyRole(mine?.role ?? null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to load members"));
    } finally {
      setMembersLoading(false);
    }
  }, [me?.groupId, me?.id]);

  useEffect(() => {
    refreshCosts();
  }, [refreshCosts]);

  useEffect(() => {
    refreshMembers();
  }, [refreshMembers]);

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    if (!me?.groupId) {
      toast.error("Join or create a group first");
      return;
    }
    setSaving(true);
    try {
      await api.post("/costs", { date, amount, note, ...(isManager && paidBy ? { paidBy } : {}) });
      toast.success("Shopping cost added");
      setNote("");
      setAmount(0);
      setPaidBy("");
      await refreshCosts();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to add cost"));
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(costId: string) {
    try {
      await api.delete(`/costs/${costId}`);
      toast.success("Deleted");
      await refreshCosts();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Delete failed"));
    }
  }

  async function onChangePayer(costId: string, paidBy: string) {
    try {
      await api.patch(`/costs/${costId}/payer`, { paidBy });
      toast.success("Payer updated");
      await refreshCosts();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Update failed"));
    }
  }

  const admin = myRole === "admin";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Shopping & costs</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Track who paid, paginate entries, and (as admin) assign payer responsibility.
        </p>
      </div>

      {!me?.groupId ? (
        <EmptyState title="No group yet" description="Create a group or accept an invite to manage shopping costs." />
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-1">
          <div className="text-lg font-semibold">Add shopping cost</div>
          <form className="mt-4 space-y-4" onSubmit={onAdd}>
            <div>
              <label className="label">Date</label>
              <input type="date" className="input mt-1" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            {isManager ? (
              <div>
                <label className="label">Paid by (manager)</label>
                <select
                  className="input mt-1"
                  value={paidBy}
                  onChange={(e) => setPaidBy(e.target.value)}
                  disabled={membersLoading}
                >
                  <option value="">Default (me)</option>
                  {members.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name} ({m.phone})
                    </option>
                  ))}
                </select>
                <div className="mt-1 text-xs text-slate-500">Only the Meal Manager can create costs on behalf of a member.</div>
              </div>
            ) : null}
            <div>
              <label className="label">Amount</label>
              <input className="input mt-1" type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
            </div>
            <div>
              <label className="label">Note (optional)</label>
              <input className="input mt-1" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <button className="btn-primary w-full" type="submit" disabled={saving || !me?.groupId}>
              {saving ? "Saving..." : "Add cost"}
            </button>
            <div className="text-xs text-slate-500">
              You are recorded as the payer by default. Admins can reassign payer later.
            </div>
          </form>
        </div>

        <div className="card p-6 lg:col-span-2">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-lg font-semibold">Cost entries</div>
              <div className="text-sm text-slate-600 dark:text-slate-300">
                Period: <span className="font-semibold">{toMonthLabel(period.year, period.month)}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" className="btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Prev
              </button>
              <div className="text-sm text-slate-600 dark:text-slate-300">
                Page <span className="font-semibold">{page}</span> / {totalPages}
              </div>
              <button
                type="button"
                className="btn-ghost"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-500">
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Amount</th>
                  <th className="py-2 pr-4">Paid by</th>
                  <th className="py-2 pr-4">Note</th>
                  <th className="py-2"> </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td className="py-6" colSpan={5}>
                      <div className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
                        <Spinner /> Loading…
                      </div>
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td className="py-6 text-slate-600 dark:text-slate-300" colSpan={5}>
                      No costs for this month yet.
                    </td>
                  </tr>
                ) : (
                  rows.map((c) => {
                    const isMine = String(c.paidBy?._id ?? "") === String(me?.id);
                    return (
                      <tr key={c._id} className="border-b border-slate-100 dark:border-slate-900">
                        <td className="py-3 pr-4">{utcDateInputValue(new Date(c.date))}</td>
                        <td className="py-3 pr-4 font-semibold">{c.amount}</td>
                        <td className="py-3 pr-4">
                          {admin ? (
                            <select
                              className="input py-1"
                              value={String(c.paidBy?._id ?? "")}
                              onChange={(e) => onChangePayer(c._id, e.target.value)}
                              disabled={membersLoading}
                            >
                              {members.map((m) => (
                                <option key={m._id} value={m._id}>
                                  {m.name} ({m.phone})
                                </option>
                              ))}
                            </select>
                          ) : (
                            <div>
                              <div className="font-semibold">{c.paidBy?.name ?? "Unknown"}</div>
                              <div className="text-xs text-slate-500">{c.paidBy?.phone ?? ""}</div>
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">{c.note ?? ""}</td>
                        <td className="py-3 text-right">
                          {isMine ? (
                            <button type="button" className="btn-ghost px-3 py-1 text-xs" onClick={() => onDelete(c._id)}>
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
    </div>
  );
}
