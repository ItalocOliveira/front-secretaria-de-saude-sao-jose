import { Skeleton } from "@/components/ui/skeleton"

export type LabMetric = { key: string; label: string; value: number | undefined }

/** Indicadores clicáveis no topo das páginas: o marcado filtra a lista logo abaixo. */
export function LabMetrics({
  items,
  active,
  onSelect,
}: {
  items: readonly LabMetric[]
  active: string | null
  onSelect: (key: string) => void
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          aria-pressed={active === item.key}
          onClick={() => onSelect(item.key)}
          className="flex cursor-pointer flex-col justify-between gap-1 rounded-xl border bg-card px-4 py-3 text-left transition-colors last:col-span-2 hover:border-primary/60 aria-pressed:border-primary aria-pressed:bg-primary/5 sm:last:col-span-1"
        >
          <span className="text-xs text-muted-foreground">{item.label}</span>
          {item.value === undefined ? (
            <Skeleton className="h-7 w-10" />
          ) : (
            <strong className="font-heading text-2xl leading-tight font-semibold tabular-nums">{item.value}</strong>
          )}
        </button>
      ))}
    </div>
  )
}
