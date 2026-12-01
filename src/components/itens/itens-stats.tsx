import type { ComponentType } from "react"
import {
  ArrowDownToLineIcon,
  ArrowUpFromLineIcon,
  PackageCheckIcon,
  PackageIcon,
  TriangleAlertIcon,
} from "lucide-react"

import type { ReportInventory } from "@/api/reports"
import { ITEM_STATUS } from "@/lib/itens"
import { Skeleton } from "@/components/ui/skeleton"

type Stat = {
  label: string
  hint: string
  icon: ComponentType<{ className?: string }>
  /** Cor do ícone — só tokens semânticos (o tema escuro vem do `src/index.css`). */
  iconClassName?: string
  value: (inventory: ReportInventory) => number
}

/**
 * Totais do `inventory` de `POST /reports/apacs` — a listagem é paginada, então somar a página
 * carregada daria número errado. Estoque é o estado atual; entradas/saídas seguem o período.
 * "Sem estoque" ainda não vem da API (só `lowStockCount`), por isso não tem card.
 */
const STATS: Stat[] = [
  {
    label: "Produtos cadastrados",
    hint: "Total no almoxarifado",
    icon: PackageIcon,
    value: (inventory) => inventory.stock.totalItems,
  },
  {
    label: "Disponíveis",
    hint: "Situação disponível",
    icon: PackageCheckIcon,
    value: (inventory) => inventory.stock.byStatus[ITEM_STATUS.DISPONIVEL] ?? 0,
  },
  {
    label: "Estoque baixo",
    hint: "Abaixo do mínimo",
    icon: TriangleAlertIcon,
    iconClassName: "text-warning",
    value: (inventory) => inventory.stock.lowStockCount,
  },
  {
    label: "Entradas",
    hint: "Unidades no período",
    icon: ArrowDownToLineIcon,
    iconClassName: "text-success",
    value: (inventory) => inventory.movementsInPeriod.entries.units,
  },
  {
    label: "Saídas",
    hint: "Unidades no período",
    icon: ArrowUpFromLineIcon,
    iconClassName: "text-destructive",
    value: (inventory) => inventory.movementsInPeriod.outputs.units,
  },
]

export function ItensStats({
  inventory,
  isPending,
}: {
  inventory: ReportInventory | null | undefined
  isPending: boolean
}) {
  return (
    <section
      aria-label="Resumo do almoxarifado"
      className="grid grid-cols-2 gap-3 *:min-w-0 sm:grid-cols-3 xl:grid-cols-5"
    >
      {STATS.map((stat) => (
        <div
          key={stat.label}
          className="flex flex-col gap-1.5 rounded-xl bg-card px-4 pt-3.5 pb-4 text-card-foreground ring-1 ring-foreground/10"
        >
          <div className="flex items-start justify-between gap-2 text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0">
            <span className="truncate text-[0.8125rem] font-medium">{stat.label}</span>
            <stat.icon className={stat.iconClassName} />
          </div>
          {isPending || inventory === undefined ? (
            <Skeleton className="h-7.5 w-10" />
          ) : (
            <span className="text-3xl leading-none font-bold tracking-tight tabular-nums">
              {inventory === null ? "—" : stat.value(inventory)}
            </span>
          )}
          <span className="truncate text-xs text-muted-foreground">{stat.hint}</span>
        </div>
      ))}
    </section>
  )
}
