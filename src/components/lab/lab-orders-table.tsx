import {
  ChevronDownIcon,
  CircleCheckIcon,
  ClockIcon,
  FileSearchIcon,
  CircleDashedIcon,
  NotebookPenIcon,
  PaperclipIcon,
  Building2Icon,
  HouseIcon,
  EyeIcon,
  FileTextIcon,
  CalendarDaysIcon,
} from "lucide-react"
import type { Order } from "@/api/lab"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { date, places } from "@/lib/lab"
function ReportStatus({ order }: { order: Order }) {
  if (!order.pdfs)
    return (
      <Badge variant="warning">
        <ClockIcon />
        Aguardando PDF
      </Badge>
    )
  if (order.review === "Liberado")
    return (
      <Badge variant="success">
        <CircleCheckIcon />
        Liberado
      </Badge>
    )
  return (
    <Badge variant="info">
      {order.review === "Liberação parcial" ? <CircleDashedIcon /> : <FileSearchIcon />}
      {order.review}
    </Badge>
  )
}
function Stamp({ value }: { value: string }) {
  return (
    <span className="inline-flex flex-wrap gap-x-1 text-xs tabular-nums @3xl:flex-col">
      {date(value).slice(0, 10)}
      <span className="text-muted-foreground">{date(value).slice(-5)}</span>
    </span>
  )
}
export function OrdersTable({
  technical,
  list,
  agenda,
  results,
  status,
  open,
}: {
  technical: boolean
  list: Order[]
  agenda: boolean
  results: boolean
  status: Record<string, string>
  open: (order: Order, mode?: "view" | "notes" | "attach") => void
}) {
  const headings = results
    ? ["Paciente", "Pedido", "Médica solicitante", "Anexo", "Situação", "Atualização"]
    : agenda
      ? ["Horário", "Paciente", "Exames", "Atendimento", "Situação"]
      : ["Paciente", "Telefone", "Pedido", "Atendimento", "Agendamento", "Cadastro"]
  return (
    <table className="block w-full text-left text-sm @min-[38rem]:table">
      <thead className="hidden bg-muted/40 text-xs text-muted-foreground @min-[38rem]:table-header-group">
        <tr>
          {[...headings, "Ações"].map((h) => (
            <th className="px-2 py-3 font-medium @3xl:px-3" key={h}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="block divide-y @min-[38rem]:table-row-group">
        {list.map((o) => {
          const Icon = o.location === "DOMICILIO" ? HouseIcon : Building2Icon
          const active = o.state === "ABERTO"
          const place = (
            <Badge variant={o.location === "DOMICILIO" ? "info" : "secondary"}>
              <Icon />
              {places[o.location]}
            </Badge>
          )
          const state = (
            <Badge
              variant={
                active
                  ? "info"
                  : o.state === "REALIZADO"
                    ? "success"
                    : o.state === "CANCELADO"
                      ? "destructive"
                      : "secondary"
              }
            >
              {active ? "Agendado" : status[o.state]}
            </Badge>
          )
          return (
            <tr
              key={o.id}
              onClick={() => open(o)}
              className="relative grid cursor-pointer grid-cols-2 items-center gap-2 p-4 transition-colors hover:bg-muted/40 @min-[38rem]:table-row [&>td]:@min-[38rem]:px-2 [&>td]:@min-[38rem]:py-3 [&>td]:@3xl:px-3"
            >
              {agenda && (
                <td className="font-medium tabular-nums">
                  {o.scheduled_for && date(o.scheduled_for).slice(-5)}
                  {o.overbooked && (
                    <Badge className="block" variant="warning">
                      Encaixe
                    </Badge>
                  )}
                </td>
              )}
              <td className="col-span-2 max-w-64 pr-6 wrap-anywhere @min-[38rem]:pr-0">
                <button
                  className="cursor-pointer text-left font-semibold hover:text-primary hover:underline"
                  onClick={(e) => {
                    e.stopPropagation()
                    open(o)
                  }}
                >
                  {o.patient.name}
                </button>
                <p className="text-xs text-muted-foreground">
                  {agenda ? ["#" + o.number, o.phone].filter(Boolean).join(" · ") : o.documentLabel}
                </p>
              </td>
              {!agenda && !results && <td className="text-xs wrap-anywhere">{o.phone || "Sem telefone"}</td>}
              {!agenda && <td className="text-xs tabular-nums">#{o.number}</td>}
              {results ? (
                <>
                  <td className="max-w-44 wrap-anywhere">
                    <span className="block text-xs text-muted-foreground @min-[38rem]:hidden">Solicitante</span>
                    {o.requester}
                  </td>
                  <td>
                    {o.pdfs ? (
                      <span className="flex items-center gap-1 text-xs text-primary">
                        <FileTextIcon className="size-4" />
                        {o.pdfs} PDF
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Sem anexo</span>
                    )}
                  </td>
                  <td>
                    <ReportStatus order={o} />
                  </td>
                  <td>
                    <span className="text-xs @min-[38rem]:hidden">Atualização · </span>
                    <Stamp value={o.updated_at} />
                  </td>
                </>
              ) : agenda ? (
                <>
                  <td className="col-span-2 max-w-64 text-xs wrap-anywhere">
                    {o.exams?.length ? (
                      <details className="group" onClick={(e) => e.stopPropagation()}>
                        <summary
                          aria-label={
                            o.exams.length + (o.exams.length === 1 ? " exame" : " exames") + " do pedido " + o.number
                          }
                          className="inline-flex min-h-7 min-w-12 cursor-pointer list-none items-center justify-center gap-1 rounded-lg border px-2 py-1 font-medium whitespace-nowrap tabular-nums hover:bg-muted"
                        >
                          {o.exams.length}
                          <ChevronDownIcon className="size-3 transition-transform group-open:rotate-180" />
                        </summary>
                        <ul className="mt-2 max-h-36 min-w-24 space-y-1 overflow-y-auto">
                          {o.exams.map((name) => (
                            <li key={name}>{name}</li>
                          ))}
                        </ul>
                      </details>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    {place}
                    {o.address && <p className="max-w-52 text-xs wrap-anywhere text-muted-foreground">{o.address}</p>}
                  </td>
                  <td>{state}</td>
                </>
              ) : (
                <>
                  <td>{place}</td>
                  <td>
                    {o.scheduled_for ? (
                      <Stamp value={o.scheduled_for} />
                    ) : (
                      active && <Badge variant="warning">A agendar</Badge>
                    )}
                    {!active && <div>{state}</div>}
                    {o.overbooked && (
                      <Badge className="block" variant="warning">
                        Encaixe
                      </Badge>
                    )}
                  </td>
                  <td>
                    <span className="text-xs @min-[38rem]:hidden">Cadastro · </span>
                    <Stamp value={o.created_at} />
                  </td>
                </>
              )}
              <td className="col-span-2">
                <div className="flex items-center justify-end gap-0.5">
                  {results && technical && o.result !== "Completo" && !["AUSENTE", "CANCELADO"].includes(o.state) && (
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      title="Anexar laudo"
                      aria-label={"Anexar laudo ao pedido " + o.number}
                      onClick={(e) => {
                        e.stopPropagation()
                        open(o, "attach")
                      }}
                    >
                      <PaperclipIcon />
                    </Button>
                  )}
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    className={o.hasNotes ? "bg-primary/10 text-primary" : ""}
                    title={o.hasNotes ? "Consultar anotações internas" : "Adicionar anotação interna"}
                    aria-label={"Anotações internas do pedido " + o.number}
                    onClick={(e) => {
                      e.stopPropagation()
                      open(o, "notes")
                    }}
                  >
                    <NotebookPenIcon />
                  </Button>

                  <Button
                    variant="ghost"
                    size="icon-sm"
                    title="Consultar pedido"
                    aria-label={(!results && active ? "Agendar ou consultar" : "Abrir") + " pedido " + o.number}
                    onClick={(e) => {
                      e.stopPropagation()
                      open(o)
                    }}
                  >
                    {!results && active ? <CalendarDaysIcon /> : <EyeIcon />}
                  </Button>
                </div>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
