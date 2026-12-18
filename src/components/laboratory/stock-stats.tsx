import type { ComponentType } from "react"
import {
  ArrowDownToLineIcon,
  ArrowUpFromLineIcon,
  PackageCheckIcon,
  PackageIcon,
  TriangleAlertIcon,
} from "lucide-react"

import type { LabStockItem } from "@/api/laboratory"
import { nowInFortaleza } from "@/lib/laboratory"
import { useLabStock, useLabStockTotals } from "@/hooks/use-laboratory"
import { Skeleton } from "@/components/ui/skeleton"

/** Janela dos indicadores de entradas e saídas: hoje e os 6 dias anteriores (como no almoxarifado). */
const PERIOD_DAYS = 7

const balanceOf = (item: LabStockItem) => item.labStock.lots.reduce((sum, lot) => sum + lot.amount, 0)

/** Primeiro dia do período, em `YYYY-MM-DD`, no relógio de Fortaleza. */
function periodStart() {
  const [year, month, day] = nowInFortaleza().slice(0, 10).split("-").map(Number)
  const first = new Date(Date.UTC(year, month - 1, day - (PERIOD_DAYS - 1)))
  return first.toISOString().slice(0, 10)
}

type Stat = {
  label: string
  hint: string
  icon: ComponentType<{ className?: string }>
  /** Cor do ícone — só tokens semânticos. */
  iconClassName?: string
  value: number | undefined
}

/** Resumo do estoque do laboratório: situação de hoje (insumos) e movimentação dos últimos 7 dias. */
export function StockStats() {
  const stock = useLabStock()
  const totals = useLabStockTotals(periodStart())
  const items = stock.data

  const stats: Stat[] = [
    { label: "Insumos cadastrados", hint: "Total no estoque", icon: PackageIcon, value: items?.length },
    {
      label: "Com saldo",
      hint: "Saldo maior que zero",
      icon: PackageCheckIcon,
      value: items?.filter((item) => balanceOf(item) > 0).length,
    },
    {
      label: "Estoque baixo",
      hint: "Abaixo do mínimo",
      icon: TriangleAlertIcon,
      iconClassName: "text-warning",
      value: items?.filter((item) => item.labStock.minimum > 0 && balanceOf(item) < item.labStock.minimum).length,
    },
    {
      label: "Entradas",
      hint: "Unidades nos últimos 7 dias",
      icon: ArrowDownToLineIcon,
      iconClassName: "text-success",
      value: totals.data?.entries,
    },
    {
      label: "Saídas",
      hint: "Unidades nos últimos 7 dias",
      icon: ArrowUpFromLineIcon,
      iconClassName: "text-destructive",
      value: totals.data?.outputs,
    },
  ]

  return (
    <section
      aria-label="Resumo do estoque do laboratório"
      className="grid grid-cols-2 gap-3 *:min-w-0 sm:grid-cols-3 xl:grid-cols-5"
    >
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="flex flex-col gap-1.5 rounded-xl bg-card px-4 pt-3.5 pb-4 text-card-foreground ring-1 ring-foreground/10"
        >
          <div className="flex items-start justify-between gap-2 text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0">
            <span className="truncate text-[0.8125rem] font-medium">{stat.label}</span>
            <stat.icon className={stat.iconClassName} />
          </div>
          {stat.value === undefined ? (
            <Skeleton className="h-7.5 w-10" />
          ) : (
            <span className="text-3xl leading-none font-bold tracking-tight tabular-nums">{stat.value}</span>
          )}
          <span className="truncate text-xs text-muted-foreground">{stat.hint}</span>
        </div>
      ))}
    </section>
  )
}
