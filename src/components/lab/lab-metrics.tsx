export function Metrics({
  items,
  active,
  select,
}: {
  items: [string, string, number | undefined][]
  active: string
  select: (key: string) => void
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      {items.map(([key, label, value]) => (
        <button
          key={key}
          type="button"
          aria-pressed={active === key}
          onClick={() => select(key)}
          className="flex cursor-pointer flex-col justify-between gap-1 rounded-xl border bg-card px-4 py-3 text-left transition-colors last:col-span-2 hover:border-primary/60 aria-pressed:border-primary aria-pressed:bg-primary/5 sm:last:col-span-1"
        >
          <span className="text-xs text-muted-foreground">{label}</span>
          <strong className="font-heading text-2xl leading-tight font-semibold tabular-nums">{value ?? "—"}</strong>
        </button>
      ))}
    </div>
  )
}
