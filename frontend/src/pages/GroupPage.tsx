import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import { getApiErrorMessage } from "../lib/errors";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { setUser } from "../features/auth/authSlice";
import { EmptyState } from "../components/ui/EmptyState";
import { Spinner } from "../components/ui/Spinner";

type Group = {
  _id: string;
  name: string;
  currency: string;
  mealManagerId: string;
};

type Member = {
  _id: string;
  name: string;
  phone: string;
  email: string;
  role: "admin" | "member";
};

type Invite = {
  _id: string;
  phone: string;
  status: string;
  groupId: { _id: string; name: string; currency: string };
};

type DutyUser = { _id: string; name: string; phone: string };
type DutyState = {
  dutyIndex: number;
  dutyUser: DutyUser | null;
  order: DutyUser[];
  routine?: Array<{
    _id: string;
    user: DutyUser;
    startDate: string;
    endDate: string | null;
  }>;
};

export function GroupPage() {
  const dispatch = useAppDispatch();
  const me = useAppSelector((s) => s.auth.user);

  const [loading, setLoading] = useState(true);
  const [group, setGroup] = useState<Group | null>(null);

  const [createName, setCreateName] = useState("My Bachelor Mess");
  const [creating, setCreating] = useState(false);

  const [invites, setInvites] = useState<Invite[]>([]);

  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [limit] = useState(8);
  const [membersLoading, setMembersLoading] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [totalPages, setTotalPages] = useState(1);

  const [invitePhone, setInvitePhone] = useState("");
  const [duty, setDuty] = useState<DutyState | null>(null);
  const [dutyUserId, setDutyUserId] = useState<string>("");
  const [dutyStart, setDutyStart] = useState<string>("");
  const [dutyEnd, setDutyEnd] = useState<string>("");
  const [savingDuty, setSavingDuty] = useState(false);

  const myRole = useMemo(() => members.find((m) => String(m._id) === String(me?.id))?.role ?? null, [members, me?.id]);
  const admin = myRole === "admin";

  const refreshGroup = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/groups/me");
      setGroup(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to load group"));
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshInvites = useCallback(async () => {
    try {
      const res = await api.get("/groups/invites");
      setInvites(res.data.data);
    } catch {
      // ignore if not authed etc
    }
  }, []);

  const refreshMembers = useCallback(async () => {
    if (!me?.groupId) {
      setMembers([]);
      setTotalPages(1);
      setMembersLoading(false);
      return;
    }
    setMembersLoading(true);
    try {
      const res = await api.get("/groups/members", { params: { q, page, limit } });
      setMembers(res.data.data.items);
      setTotalPages(Math.max(1, res.data.data.totalPages ?? 1));
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to load members"));
    } finally {
      setMembersLoading(false);
    }
  }, [limit, me?.groupId, page, q]);

  const refreshDuty = useCallback(async () => {
    if (!me?.groupId) {
      setDuty(null);
      return;
    }
    try {
      const res = await api.get("/groups/duty");
      setDuty(res.data.data);
    } catch {
      setDuty(null);
    }
  }, [me?.groupId]);

  function fmt(d: string | Date) {
    const dt = typeof d === "string" ? new Date(d) : d;
    if (Number.isNaN(dt.getTime())) return "—";
    const dd = String(dt.getUTCDate()).padStart(2, "0");
    const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const yyyy = dt.getUTCFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  useEffect(() => {
    refreshGroup();
    refreshInvites();
  }, [refreshGroup, refreshInvites]);

  useEffect(() => {
    refreshMembers();
    refreshDuty();
  }, [refreshDuty, refreshMembers]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post("/groups", { name: createName });
      toast.success("Group created");
      const meRes = await api.get("/users/me");
      dispatch(setUser(meRes.data.data));
      await refreshGroup();
      await refreshMembers();
      await refreshDuty();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to create group"));
    } finally {
      setCreating(false);
    }
  }

  async function onAccept(inviteId: string) {
    try {
      await api.post("/groups/invites/accept", { inviteId });
      toast.success("Joined group");
      const meRes = await api.get("/users/me");
      dispatch(setUser(meRes.data.data));
      await refreshGroup();
      await refreshInvites();
      await refreshMembers();
      await refreshDuty();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to accept invite"));
    }
  }

  async function onInvite(e: FormEvent) {
    e.preventDefault();
    try {
      await api.post("/groups/invite", { phone: invitePhone });
      toast.success("Invite sent");
      setInvitePhone("");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Invite failed"));
    }
  }

  async function onRemove(userId: string) {
    try {
      await api.delete(`/groups/members/${userId}`);
      toast.success("Member removed");
      await refreshMembers();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Remove failed"));
    }
  }

  async function onSetManager(userId: string) {
    try {
      await api.post("/groups/meal-manager", { userId });
      toast.success("Meal manager updated");
      await refreshGroup();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Update failed"));
    }
  }

  async function onPromoteAdmin(userId: string) {
    try {
      await api.post("/groups/admins", { userId });
      toast.success("Promoted to admin");
      await refreshMembers();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Promotion failed"));
    }
  }

  async function onAdvanceDuty() {
    try {
      await api.post("/groups/duty/advance");
      toast.success("Duty rotated");
      await refreshDuty();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to rotate duty"));
    }
  }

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
      await refreshDuty();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to save duty routine"));
    } finally {
      setSavingDuty(false);
    }
  }

  async function downloadReport() {
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth() + 1;
    try {
      const res = await api.get("/reports/monthly.csv", {
        params: { year, month },
        responseType: "blob"
      });
      const blob = new Blob([res.data], { type: "text/csv;charset=utf-8" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `bachelor-mess-report-${year}-${String(month).padStart(2, "0")}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success("CSV downloaded");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Download failed"));
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
        <Spinner /> Loading group…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Group</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Create a mess, invite by phone, manage admins/meal manager, and rotate shopping duty.
          </p>
        </div>
        {me?.groupId ? (
          <button type="button" className="btn-ghost" onClick={downloadReport}>
            Download monthly CSV
          </button>
        ) : null}
      </div>

      {invites.length > 0 && !me?.groupId ? (
        <div className="card p-6">
          <div className="text-lg font-semibold">Pending invites</div>
          <div className="mt-3 space-y-3">
            {invites.map((inv) => (
              <div key={inv._id} className="flex flex-col gap-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="font-semibold">{inv.groupId?.name ?? "Group"}</div>
                  <div className="text-sm text-slate-600 dark:text-slate-300">Invited phone: {inv.phone}</div>
                </div>
                <button type="button" className="btn-primary" onClick={() => onAccept(inv._id)}>
                  Accept invite
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {!me?.groupId ? (
        <div className="card p-6">
          <div className="text-lg font-semibold">Create your bachelor mess</div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            You can belong to one group at a time (simple + practical for real life).
          </p>
          <form className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={onCreate}>
            <div className="flex-1">
              <label className="label">Group name</label>
              <input className="input mt-1" value={createName} onChange={(e) => setCreateName(e.target.value)} />
            </div>
            <button className="btn-primary" type="submit" disabled={creating}>
              {creating ? "Creating..." : "Create group"}
            </button>
          </form>
        </div>
      ) : !group ? (
        <EmptyState title="Group not found" description="Your profile references a group, but it could not be loaded." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="card p-6 lg:col-span-1">
            <div className="text-lg font-semibold">{group.name}</div>
            <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Currency: <span className="font-semibold">{group.currency}</span>
            </div>
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="font-semibold">Shopping duty (rota)</div>
              <div className="mt-2 text-slate-700 dark:text-slate-200">
                Next:{" "}
                <span className="font-semibold">
                  {duty?.dutyUser?.name ? `${duty.dutyUser.name} (${duty.dutyUser.phone})` : "—"}
                </span>
              </div>
              {duty?.routine?.length ? (
                <div className="mt-3 space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Routine (date-wise)
                  </div>
                  <div className="space-y-1 text-sm text-slate-700 dark:text-slate-200">
                    {duty.routine.slice(0, 6).map((r) => (
                      <div key={r._id} className="flex items-baseline justify-between gap-3">
                        <div className="font-semibold">{r.user?.name ?? "Unknown member"}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {fmt(r.startDate)} to {r.endDate ? fmt(r.endDate) : "Present"}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
              {admin ? (
                <form className="mt-4 space-y-2" onSubmit={onSaveDutyRange}>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Set routine (from–to)
                  </div>
                  <div>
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
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label">From</label>
                      <input className="input mt-1" type="date" value={dutyStart} onChange={(e) => setDutyStart(e.target.value)} />
                    </div>
                    <div>
                      <label className="label">To</label>
                      <input className="input mt-1" type="date" value={dutyEnd} onChange={(e) => setDutyEnd(e.target.value)} />
                    </div>
                  </div>
                  <button className="btn-primary w-full" type="submit" disabled={savingDuty}>
                    {savingDuty ? "Saving..." : "Save date-wise duty"}
                  </button>
                </form>
              ) : null}
              {admin ? (
                <button type="button" className="btn-primary mt-3 w-full" onClick={onAdvanceDuty}>
                  Advance duty
                </button>
              ) : (
                <div className="mt-3 text-xs text-slate-500">Only admins can rotate the duty order.</div>
              )}
            </div>

            {admin ? (
              <form className="mt-4 space-y-3" onSubmit={onInvite}>
                <div>
                  <label className="label">Invite member (phone)</label>
                  <input className="input mt-1" value={invitePhone} onChange={(e) => setInvitePhone(e.target.value)} />
                </div>
                <button className="btn-primary w-full" type="submit">
                  Send invite
                </button>
              </form>
            ) : null}
          </div>

          <div className="card p-6 lg:col-span-2">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="text-lg font-semibold">Members</div>
                <div className="text-sm text-slate-600 dark:text-slate-300">Search + pagination</div>
              </div>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-end">
                <div className="sm:w-64">
                  <label className="label" htmlFor="memberSearch">
                    Search
                  </label>
                  <input
                    id="memberSearch"
                    className="input mt-1"
                    value={q}
                    onChange={(e) => {
                      setQ(e.target.value);
                      setPage(1);
                    }}
                    placeholder="name / email / phone"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" className="btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                    Prev
                  </button>
                  <div className="text-sm text-slate-600 dark:text-slate-300">
                    {page}/{totalPages}
                  </div>
                  <button type="button" className="btn-ghost" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    Next
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-xs uppercase text-slate-500">
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2 pr-4">Member</th>
                    <th className="py-2 pr-4">Role</th>
                    <th className="py-2 pr-4">Meal mgr</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {membersLoading ? (
                    <tr>
                      <td className="py-6" colSpan={4}>
                        <div className="inline-flex items-center gap-2">
                          <Spinner /> Loading…
                        </div>
                      </td>
                    </tr>
                  ) : (
                    members.map((m) => {
                      const isMe = String(m._id) === String(me?.id);
                      const isManager = String(group.mealManagerId) === String(m._id);
                      return (
                        <tr key={m._id} className="border-b border-slate-100 dark:border-slate-900">
                          <td className="py-3 pr-4">
                            <div className="font-semibold">
                              {m.name} {isMe ? <span className="text-xs text-slate-500">(you)</span> : null}
                            </div>
                            <div className="text-xs text-slate-500">{m.phone}</div>
                          </td>
                          <td className="py-3 pr-4">
                            <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold dark:bg-slate-900">
                              {m.role}
                            </span>
                          </td>
                          <td className="py-3 pr-4">{isManager ? <span className="font-semibold text-indigo-700 dark:text-indigo-300">Yes</span> : "—"}</td>
                          <td className="py-3">
                            {admin ? (
                              <div className="flex flex-wrap gap-2">
                                <button type="button" className="btn-ghost px-3 py-1 text-xs" onClick={() => onSetManager(m._id)}>
                                  Set meal mgr
                                </button>
                                <button type="button" className="btn-ghost px-3 py-1 text-xs" onClick={() => onPromoteAdmin(m._id)} disabled={m.role === "admin"}>
                                  Make admin
                                </button>
                                <button type="button" className="btn-ghost px-3 py-1 text-xs" onClick={() => onRemove(m._id)} disabled={isMe}>
                                  Remove
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-500">—</span>
                            )}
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
      )}
    </div>
  );
}
