export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="card p-8 text-center">
      <div className="text-base font-semibold text-slate-900 dark:text-slate-50">{title}</div>
      {description ? (
        <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">{description}</div>
      ) : null}
    </div>
  );
}
