import { Clock3Icon, CalendarRangeIcon, HouseIcon } from "lucide-react"
import { Quantity, LabSelect, PanelTitle } from "@/components/lab/lab-controls"
import { useState } from "react"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { Badge } from "@/components/ui/badge"
import { Calendar } from "@/components/ui/calendar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { Order } from "@/api/lab"
import { useSearch, useAction, useMonth, useCatalog } from "@/hooks/use-lab-flow"
import { date, places } from "@/lib/lab"
import { normalizeSearchText } from "@/lib/search"
export function MonthPanel({
  day,
  select,
  manager,
  open,
}: {
  open: (o: Order) => void
  day: string
  select: (v: string) => void
  manager: boolean
}) {
  const [page, setPage] = useState(1)
  const home = useSearch({ mode: "agenda", page, day, query: "", location: "DOMICILIO", state: "ABERTO" }, true)
  const [place, setPlace] = useState("UNIDADE")
  const month = useMonth(day.slice(0, 7))
  const action = useAction()
  const current = new Date(day + "T12:00:00")
  const localDay = (s: string) => new Date(s).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" })
  const slots = month.data ?? []
  const visits = slots
    .filter((s) => s.location === "DOMICILIO" && s._count.orders > 0)
    .map((s) => new Date(localDay(s.starts_at) + "T12:00:00"))
  const today = slots.filter((s) => localDay(s.starts_at) === day)
  return (
    <section className="flex min-w-0 flex-wrap items-start gap-4 rounded-xl border bg-card p-3">
      <div className="mx-auto w-fit max-w-full">
        <Calendar
          mode="single"
          required
          locale={ptBR}
          month={current}
          selected={current}
          onMonthChange={(v) => select(format(v, "yyyy-MM-dd"))}
          onSelect={(v) => select(format(v, "yyyy-MM-dd"))}
          modifiers={{ visits }}
          modifiersClassNames={{
            visits:
              "relative after:pointer-events-none after:absolute after:-bottom-0.5 after:z-10 after:left-1/2 after:size-1.5 after:-translate-x-1/2 after:rounded-full after:bg-success",
          }}
        />
        <p className="text-center text-xs text-muted-foreground">
          <span className="inline-block size-1.5 rounded-full bg-success align-middle" /> Visita domiciliar agendada
        </p>
      </div>
      <div className="min-w-0 flex-1 basis-64 space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <HouseIcon className="size-4 text-muted-foreground" /> Visitas do dia{" "}
          <Badge className="ml-auto" variant="secondary">
            {home.data?.total ?? "—"}
          </Badge>
        </h3>
        {home.error && <p role="alert">{home.error.message}</p>}
        {home.data?.total === 0 && <p className="text-xs text-muted-foreground">Sem visitas agendadas.</p>}
        <div className="max-h-72 divide-y overflow-auto empty:hidden">
          {home.data?.items.map((o) => (
            <button
              key={o.id}
              onClick={() => open(o)}
              className="grid w-full cursor-pointer gap-1 py-2 text-left text-xs wrap-anywhere hover:bg-muted"
            >
              <strong>
                <span className="text-primary">{o.scheduled_for && date(o.scheduled_for).slice(-5)}</span> ·{" "}
                {o.patient.name}
              </strong>
              <span>{o.address}</span>
              <span className="text-muted-foreground">{o.phone}</span>
            </button>
          ))}
        </div>
        {(home.data?.total ?? 0) > 25 && (
          <div className="flex gap-2">
            <Button size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
              Anterior
            </Button>
            <Button size="sm" disabled={page * 25 >= (home.data?.total ?? 0)} onClick={() => setPage(page + 1)}>
              Próxima
            </Button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <h2 className="font-semibold first-letter:uppercase">
            {format(current, "EEEE, dd 'de' MMMM", { locale: ptBR })}
          </h2>
          <Button size="sm" variant="outline" onClick={() => select(localDay(new Date().toISOString()))}>
            Hoje
          </Button>
        </div>
        <details className="group/panel">
          <PanelTitle icon={<Clock3Icon />}>Horários e vagas ({today.length})</PanelTitle>
          {month.error && <p role="alert">{month.error.message}</p>}
          {!month.error && !today.length && !month.isPending && (
            <p className="rounded-lg bg-muted/40 p-6 text-center text-sm text-muted-foreground">
              Nenhum horário aberto para esta data.
            </p>
          )}
          <div className="max-h-64 overflow-auto">
            {today.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-2 border-b py-2 text-sm">
                <strong>{date(s.starts_at).slice(-5)}</strong>
                {places[s.location]}
                <span className="ml-auto">
                  {s.blocked
                    ? "Bloqueado"
                    : s._count.orders > s.capacity
                      ? s.capacity +
                        (s.capacity === 1 ? " vaga + " : " vagas + ") +
                        (s._count.orders - s.capacity) +
                        (s._count.orders - s.capacity === 1 ? " encaixe" : " encaixes")
                      : s._count.orders +
                        " de " +
                        s.capacity +
                        (s.capacity === 1 ? " vaga ocupada" : " vagas ocupadas")}
                </span>
                {manager && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!!s._count.orders || action.pending}
                    onClick={() => action.run("block", { id: s.id, blocked: !s.blocked })}
                  >
                    {s.blocked ? "Desbloquear" : "Bloquear"}
                  </Button>
                )}
              </div>
            ))}
          </div>
        </details>
        {manager && (
          <details className="group/panel">
            <PanelTitle icon={<CalendarRangeIcon />}>Horários recorrentes</PanelTitle>
            <form
              className="mt-3 grid items-end gap-3 rounded-xl bg-muted/30 p-4 text-sm [&_label]:grid [&_label]:gap-1.5"
              onSubmit={(e) => {
                e.preventDefault()
                const f = new FormData(e.currentTarget)
                action.run("schedule", {
                  location: f.get("location"),
                  start: day + "T" + f.get("start"),
                  end: day + "T" + f.get("end"),
                  weeks: Number(f.get("weeks")),
                  interval: Number(f.get("interval")),
                  capacity: Number(f.get("capacity")),
                })
              }}
            >
              <label>
                Primeiro horário
                <Input required type="time" name="start" />
              </label>
              <label>
                Último horário
                <Input type="time" name="end" required />
              </label>
              <Quantity label="Intervalo em minutos" name="interval" min={5} max={720} />
              <Quantity label="Vagas por horário" name="capacity" max={1000} />
              <Quantity label="Semanas consecutivas" name="weeks" max={12} initial={1} />
              <div className="grid gap-1.5">
                Local
                <LabSelect
                  label="Local de atendimento"
                  name="location"
                  value={place}
                  change={setPlace}
                  items={[
                    { value: "UNIDADE", label: "Laboratório" },
                    { value: "DOMICILIO", label: "Domicílio" },
                  ]}
                />
              </div>
              <Button type="submit" disabled={action.pending}>
                Adicionar horários
              </Button>
            </form>
          </details>
        )}
      </div>
    </section>
  )
}
export function Catalog() {
  const { data, error } = useCatalog(),
    action = useAction()
  const [query, setQuery] = useState("")
  const filtered = data?.filter((e) =>
    normalizeSearchText(e.name + " " + e.category).includes(normalizeSearchText(query))
  )
  return (
    <>
      <section className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="font-semibold">Novo exame</h2>
        <form
          className="grid gap-3 md:grid-cols-[1fr_1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault()
            const form = e.currentTarget
            action.run("catalog", Object.fromEntries(new FormData(form)), () => form.reset())
          }}
        >
          <Input placeholder="Nome do exame" aria-label="Nome do exame" name="name" required maxLength={150} />
          <Input placeholder="Categoria" aria-label="Categoria" name="category" required maxLength={80} />
          <Button disabled={action.pending} type="submit">
            Adicionar ao município
          </Button>
        </form>
      </section>
      <section className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
        <Input
          placeholder="Filtrar catálogo"
          aria-label="Filtrar catálogo"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {error && <p role="alert">{error.message}</p>}
        {filtered?.length === 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">Nenhum exame encontrado.</p>
        )}
        {filtered?.map((e) => (
          <div key={e.id} className="flex items-center gap-2 border-b pb-3 text-sm last:border-0 last:pb-0">
            <div>
              <strong>{e.name}</strong>{" "}
              <Badge variant={e.enabled ? "success" : "secondary"}>{e.enabled ? "Ativo" : "Inativo"}</Badge>
              <p className="text-muted-foreground">
                {e.category} · {e.global ? "Geral" : "Municipal"}
              </p>
            </div>
            <Button
              variant="outline"
              className="ml-auto"
              disabled={action.pending}
              onClick={() => action.run("catalog/toggle", { id: e.id, enabled: !e.enabled })}
            >
              {e.enabled ? "Desativar" : "Ativar"}
            </Button>
          </div>
        ))}
      </section>
    </>
  )
}
export function Attendance({ order, close }: { order: Order; close: () => void }) {
  const action = useAction()
  const [openedAt] = useState(() => Date.now())
  const eligible = order.slot && +new Date(order.slot.starts_at) <= openedAt
  const choices =
    order.state === "ABERTO"
      ? [...(eligible ? ["REALIZADO", "AUSENTE"] : []), "CANCELADO"]
      : order.state === "REALIZADO"
        ? []
        : ["REABERTO"]
  const labels: Record<string, string> = {
    REALIZADO: "Registrar realização",
    AUSENTE: "Registrar ausência",
    CANCELADO: "Cancelar atendimento",
    REABERTO: "Voltar para a fila",
  }
  const [pending, setPending] = useState("")
  return (
    <div className="flex flex-wrap items-center gap-2">
      {pending ? (
        <>
          <span>{labels[pending]}?</span>
          <Button
            disabled={action.pending}
            onClick={() =>
              action.run("status", { id: order.id, action: pending, slotId: order.slot?.id ?? null }, close)
            }
          >
            Confirmar
          </Button>
          <Button variant="outline" onClick={() => setPending("")}>
            Voltar
          </Button>
        </>
      ) : (
        choices.map((v) => (
          <Button key={v} variant={v === "CANCELADO" ? "destructive" : "outline"} onClick={() => setPending(v)}>
            {labels[v]}
          </Button>
        ))
      )}
    </div>
  )
}
