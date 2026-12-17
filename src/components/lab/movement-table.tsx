import { Fragment, useState } from "react"
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  ArrowLeftRightIcon,
  ChevronDownIcon,
  UserRoundIcon,
  MessageSquareTextIcon,
} from "lucide-react"
import type { Movement, StockItem } from "@/api/lab-flow"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { date } from "@/lib/lab"

const kinds = {
  ENTRADA: { label: "Entrada", icon: ArrowDownLeftIcon, variant: "success", sign: "+", color: "text-success" },
  SAIDA: { label: "Saída", icon: ArrowUpRightIcon, variant: "destructive", sign: "−", color: "text-destructive" },
  DO_GERAL: { label: "Transf. recebida", icon: ArrowLeftRightIcon, variant: "info", sign: "+", color: "text-info" },
  PARA_GERAL: { label: "Transf. enviada", icon: ArrowLeftRightIcon, variant: "info", sign: "−", color: "text-info" },
} as const

function Row({ m, item }: { m: Movement; item?: StockItem }) {
  const [open, toggle] = useState(false)
  const kind = kinds[m.operation as keyof typeof kinds]
  const Icon = kind?.icon ?? ArrowLeftRightIcon
  const [day, time] = date(m.created_at).split(", ")
  const expiry = item?.labStock?.lots
    .find((l) => l.code === m.lot)
    ?.expiry.slice(0, 10)
    .split("-")
    .reverse()
    .join("/")
  const id = "movement-" + m.id
  return (
    <Fragment>
      <tr className="relative grid grid-cols-2 items-center gap-x-2 gap-y-3 border-b p-4 last:border-0 hover:bg-muted/30 @2xl:table-row @2xl:[&>td]:px-2.5 @2xl:[&>td]:py-3 @4xl:[&>td]:px-4">
        <td className="order-3 text-xs whitespace-nowrap tabular-nums @2xl:text-sm">
          {day} <span className="text-xs text-muted-foreground @2xl:block">{time}</span>
        </td>
        <td className="col-span-2 max-w-64 min-w-0 pr-8 font-medium wrap-anywhere @2xl:max-w-52">{m.name}</td>
        <td className="order-1">
          <Badge className="h-6 gap-1.5" variant={kind?.variant ?? "secondary"}>
            <Icon />
            {kind?.label ?? m.operation}
          </Badge>
        </td>
        <td className="order-2 text-right tabular-nums">
          <strong className={kind?.color}>
            {kind?.sign}
            {m.amount}
          </strong>
          <span className="ml-1 max-w-24 min-w-11 text-xs wrap-anywhere text-muted-foreground @2xl:ml-0 @2xl:block">
            {item?.labStock?.unit}
          </span>
        </td>
        <td className="order-4 max-w-40 text-right wrap-anywhere @2xl:text-left">
          <span className="text-xs text-muted-foreground @2xl:hidden">Lote </span>
          {m.lot}
          {expiry && (
            <span className="block text-xs whitespace-nowrap text-muted-foreground tabular-nums">
              <span className="@2xl:hidden">Val. </span>
              {expiry}
            </span>
          )}
        </td>
        <td className="order-5 col-span-2 max-w-64 text-xs wrap-anywhere @2xl:text-sm">
          <span className="text-muted-foreground @2xl:hidden">Origem ou destino · </span>
          {m.destination}
        </td>
        <td className="absolute top-2 right-2 text-right @2xl:static">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-controls={id}
            aria-expanded={open}
            aria-label={
              (open ? "Ocultar" : "Mostrar") + " detalhes de " + m.name + ", lote " + m.lot + ", " + kind?.label
            }
            onClick={() => toggle(!open)}
          >
            <ChevronDownIcon
              className={open ? "rotate-180 motion-safe:transition-transform" : "motion-safe:transition-transform"}
            />
          </Button>
        </td>
      </tr>
      <tr id={id} className={open ? "block border-b bg-muted/30 @2xl:table-row" : "hidden"}>
        <td colSpan={7} className="block px-4 py-3 @2xl:table-cell">
          <div className="grid gap-2 text-sm wrap-anywhere">
            <div className="flex items-center gap-2">
              <UserRoundIcon className="size-4 shrink-0 text-muted-foreground" />
              Responsável · {m.actor}
            </div>
            <div className="flex items-start gap-2">
              <MessageSquareTextIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              {m.note || "Sem observações."}
            </div>
          </div>
        </td>
      </tr>
    </Fragment>
  )
}
export function MovementTable({ movements, items }: { movements: Movement[]; items: StockItem[] }) {
  const byId = new Map(items.map((i) => [i.id, i]))
  return (
    <table className="block w-full text-left text-sm @2xl:table">
      <caption className="sr-only">
        Movimentações do laboratório. Quantidades positivas entram no laboratório e negativas saem.
      </caption>
      <thead className="hidden border-b bg-muted/40 text-xs text-muted-foreground @2xl:table-header-group">
        <tr>
          {["Data e hora", "Insumo", "Movimentação", "Qtd.", "Lote / validade", "Origem ou destino"].map((h) => (
            <th
              key={h}
              scope="col"
              className={"px-2.5 py-3 font-medium @4xl:px-4 " + (h === "Qtd." ? "text-right" : "")}
            >
              {h}
            </th>
          ))}
          <th scope="col" className="w-11">
            <span className="sr-only">Detalhes</span>
          </th>
        </tr>
      </thead>
      <tbody className="block @2xl:table-row-group">
        {movements.map((m) => (
          <Row key={m.id} m={m} item={byId.get(m.item_id)} />
        ))}
      </tbody>
    </table>
  )
}
