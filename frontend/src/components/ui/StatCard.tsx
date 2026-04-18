import clsx from "clsx";

export function StatCard({
  title,
  value,
  hint,
  tone = "neutral"
}: {
  title: string;
  value: string;
  hint?: string;
  tone?: "neutral" | "good" | "bad";
}) {
  const toneClass =
    tone === "good"
      ? "text-emerald-700 dark:text-emerald-300"
      : tone === "bad"
        ? "text-rose-700 dark:text-rose-300"
        : "text-slate-900 dark:text-slate-50";

  return (
    <div className="card p-5">
      <div className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</div>
      <div className={clsx("mt-2 text-2xl font-semibold tracking-tight", toneClass)}>{value}</div>
      {hint ? <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">{hint}</div> : null}
    </div>
  );
}
