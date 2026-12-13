import { useCallback, useEffect, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import { getApiErrorMessage } from "../lib/errors";
import { useAppSelector } from "../app/hooks";
import { Spinner } from "../components/ui/Spinner";

type DutyUser = { _id: string; name: string; phone: string };
type DutyState = {
  dutyUser: DutyUser | null;
  routine?: Array<{
    _id: string;
    user: DutyUser;
    startDate: string;
    endDate: string | null;
  }>;
};

type Member = {
  _id: string;
  name: string;
  phone: string;
  role: "admin" | "member";
};

function fmt(d: string | Date) {
  const dt = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(dt.getTime())) return "—";
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = dt.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function RoutinePage() {
  const me = useAppSelector((s) => s.auth.user);

  const [loading, setLoading] = useState(true);
  const [duty, setDuty] = useState<DutyState | null>(null);

  const [membersLoading, setMembersLoading] = useState(true);
  const [members, setMembers] = useState<Member[]>([]);
  const [myRole, setMyRole] = useState<"admin" | "member" | null>(null);

  const [dutyUserId, setDutyUserId] = useState<string>("");
  const [dutyStart, setDutyStart] = useState<string>("");
  const [dutyEnd, setDutyEnd] = useState<string>("");
  const [savingDuty, setSavingDuty] = useState(false);

  const refresh = useCallback(async () => {
    if (!me?.groupId) {
      setDuty(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get("/groups/duty");
      setDuty(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to load routine"));
      setDuty(null);
    } finally {
      setLoading(false);
    }
  }, [me?.groupId]);

  const refreshMembers = useCallback(async () => {
    if (!me?.groupId) {
      setMembers([]);
      setMyRole(null);
      setMembersLoading(false);
      return;
    }
    setMembersLoading(true);
    try {
      const res = await api.get("/groups/members", { params: { page: 1, limit: 100, q: "" } });
      const items = res.data.data.items as Member[];
      setMembers(items);
      const mine = items.find((m) => String(m._id) === String(me?.id));
      setMyRole(mine?.role ?? null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to load members"));
    } finally {
      setMembersLoading(false);
    }
  }, [me?.groupId, me?.id]);

  useEffect(() => {
    void refresh();
    void refreshMembers();
  }, [refresh, refreshMembers]);

  async function onSaveDutyRange(e: FormEvent) {
    e.preventDefault();
    if (!dutyUserId || !dutyStart || !dutyEnd) {
      toast.error("Select member + start/end dates");
      return;
    }
    setSavingDuty(true);
    try {
      await api.post("/groups/duty/range", { userId: dutyUserId, startDate: dutyStart, endDate: dutyEnd });
      toast.success("Duty routine saved");
      setDutyStart("");
      setDutyEnd("");
      await refresh();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to save duty routine"));
    } finally {
      setSavingDuty(false);
    }
  }

  const admin = myRole === "admin";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Routine</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Date-wise shopping duty schedule. Only admins can set ranges.
        </p>
      </div>

      {loading ? (
        <div className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <Spinner /> Loading…
        </div>
      ) : null}

      <div className="card p-6">
        <div className="text-lg font-semibold">Shopping duty (date-wise)</div>
        <div className="mt-2 text-sm text-slate-700 dark:text-slate-200">
          Current:{" "}
          <span className="font-semibold">
            {duty?.dutyUser?.name ? `${duty.dutyUser.name} (${duty.dutyUser.phone})` : "—"}
          </span>
        </div>

        {admin ? (
          <form className="mt-4 grid gap-3 sm:grid-cols-3" onSubmit={onSaveDutyRange}>
            <div className="sm:col-span-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Set routine (from–to)
            </div>
            <div className="sm:col-span-3">
              <label className="label">Member</label>
              <select
                className="input mt-1"
                value={dutyUserId}
                onChange={(e) => setDutyUserId(e.target.value)}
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
            <div>
              <label className="label">From</label>
              <input className="input mt-1" type="date" value={dutyStart} onChange={(e) => setDutyStart(e.target.value)} />
            </div>
            <div>
              <label className="label">To</label>
              <input className="input mt-1" type="date" value={dutyEnd} onChange={(e) => setDutyEnd(e.target.value)} />
            </div>
            <div className="flex items-end">
              <button className="btn-primary w-full" type="submit" disabled={savingDuty}>
                {savingDuty ? "Saving..." : "Save"}
              </button>
            </div>
          </form>
        ) : null}
      </div>

      <div className="card p-6">
        <div className="text-lg font-semibold">Schedule</div>
        <div className="mt-3 space-y-2">
          {(duty?.routine ?? []).map((r) => (
            <div key={r._id} className="flex items-baseline justify-between gap-3 border-b border-slate-100 py-2 dark:border-slate-900">
              <div className="font-semibold text-slate-900 dark:text-slate-50">{r.user?.name ?? "Unknown member"}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {fmt(r.startDate)} to {r.endDate ? fmt(r.endDate) : "Present"}
              </div>
            </div>
          ))}
          {(duty?.routine ?? []).length === 0 ? (
            <div className="text-sm text-slate-600 dark:text-slate-300">No routine set yet.</div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

