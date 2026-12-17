import { LabSelect } from "@/components/lab/lab-controls"
import { Link, useSearchParams, useNavigate } from "react-router"
import { Metrics } from "@/components/lab/lab-metrics"
import { useSummary } from "@/hooks/use-lab-flow"
import { useState } from "react"
import {
  SlidersHorizontalIcon,
  RefreshCwIcon,
  CalendarDaysIcon,
  ClipboardListIcon,
  PlusIcon,
  SearchIcon,
} from "lucide-react"
import type { Order } from "@/api/lab"

import { useSession } from "@/hooks/use-session"
import { useSearch } from "@/hooks/use-lab-flow"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { AppHeader } from "@/components/layout/app-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { OrderNotes, NewSheet, SlotForm, SheetDetail, Failure } from "@/components/lab/lab-forms"
import { MonthPanel, Catalog } from "@/components/lab/lab-care"
import { Stock } from "@/components/lab/lab-stock"
import { ListPagination } from "@/components/list-pagination"
import { OrdersTable } from "@/components/lab/lab-orders-table"
import type { LabSection } from "@/lib/lab-navigation"
import { date } from "@/lib/lab"

const status: Record<string, string> = {
  REALIZADO: "Realizado",
  AUSENTE: "Ausente",
  CANCELADO: "Cancelado",
  ABERTO: "Em aberto",
}
function ReportOrders({ choose }: { choose: (order: Order) => void }) {
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const query = useDebouncedValue(search)
  const orders = useSearch({ mode: "results", query, page }, true)
  const total = orders.data?.total ?? 0
  return (
    <>
      <div className="relative">
        <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Buscar pedido"
          className="pl-9"
          placeholder="Nome, CPF, CNS ou pedido"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
        />
      </div>
      <div className="grid max-h-[48dvh] gap-2 overflow-y-auto" aria-live="polite">
        {orders.error ? (
          <Failure error={orders.error} />
        ) : orders.isPending || query !== search ? (
          <p>Buscando pedidos…</p>
        ) : !total ? (
          <p>Nenhum pedido encontrado.</p>
        ) : (
          orders.data.items.map((o) => {
            const blocked = ["AUSENTE", "CANCELADO"].includes(o.state)
              ? status[o.state]
              : o.result === "Completo"
                ? "Completo"
                : ""
            return (
              <button
                key={o.id}
                type="button"
                disabled={!!blocked}
                onClick={() => choose(o)}
                className="flex items-center justify-between gap-3 rounded-xl border p-3 text-left text-sm transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset enabled:hover:border-primary/50 enabled:hover:bg-primary/5 disabled:opacity-60"
              >
                <span className="grid min-w-0 gap-1">
                  <strong className="wrap-anywhere">{o.patient.name}</strong>
                  <span className="text-xs text-muted-foreground">
                    Pedido nº {o.number} · {o.documentLabel} · {date(o.created_at)}
                  </span>
                </span>
                <span className="shrink-0 text-xs font-medium text-primary">
                  {blocked || (o.result === "Parcial" ? "Continuar laudo" : "Selecionar")}
                </span>
              </button>
            )
          })
        )}
      </div>
      {total > 25 && (
        <ListPagination
          pagination={{ page, pageSize: 25, total, totalPages: Math.ceil(total / 25) }}
          label="pedidos"
          onPageChange={setPage}
        />
      )}
    </>
  )
}
function Orders({ manager, section, technical }: { manager: boolean; section: LabSection; technical: boolean }) {
  const results = section.key === "results"
  const [filters, setFilters] = useState(false)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const agenda = section.key === "agenda"
  const [metric, setMetric] = useState("all")
  const mode = agenda ? "agenda" : results ? "results" : metric === "waiting" ? "waiting" : "all"
  const summary = useSummary()
  const counts = summary.data ?? {}
  const labels = results
    ? {
        all: "Total de pedidos",
        missing: "Aguardando PDF",
        pending: "Aguardando revisão",
        released: "Com liberação",
        corrected: "Retificados",
      }
    : {
        all: "Fichas cadastradas",
        waiting: "Aguardando agendamento",
        scheduled: "Agendamentos de hoje",
        visits: "Visitas domiciliares hoje",
        done: "Realizados hoje",
      }
  const [review, setReview] = useState("")

  const [panel, setPanel] = useState<"new" | "slot" | "pick" | Order | null>(null)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [location, setLocation] = useState(agenda && params.get("view") === "visits" ? "DOMICILIO" : "")
  const [result, setResult] = useState("")
  const [state, setState] = useState(
    agenda && params.has("view") ? (params.get("view") === "done" ? "REALIZADO" : "ABERTO") : ""
  )
  const requestedDay = params.get("data") ?? ""
  const day =
    /^\d{4}-\d{2}-\d{2}$/.test(requestedDay) &&
    new Date(requestedDay + "T12:00:00Z").toLocaleDateString("sv-SE", { timeZone: "UTC" }) === requestedDay
      ? requestedDay
      : new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" })
  const [from, setFrom] = useState(""),
    [to, setTo] = useState("")
  const query = useDebouncedValue(search)

  const orders = useSearch(
    {
      mode,
      page,
      query,
      ...(review ? { review } : {}),
      ...(result ? { result } : {}),
      ...(location ? { location } : {}),
      ...(state && mode !== "waiting" ? { state } : {}),
      ...(agenda ? { day } : { ...(from ? { from } : {}), ...(to ? { to } : {}) }),
    },
    true
  )
  const close = () => setPanel(null)
  const list = orders.data?.items ?? []
  const total = orders.data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / 25))
  const [action, setAction] = useState<"view" | "notes" | "attach">("view")
  const open = (o: Order, mode: "view" | "notes" | "attach" = "view") => {
    setAction(mode)
    setPanel(o)
  }
  const count = [state, result, from, to].filter(Boolean).length
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Heading section={section} />
        <div className="flex flex-wrap gap-2">
          {section.key === "care" && manager && (
            <Button variant="ghost" render={<Link to="/laboratorio/catalogo" />}>
              Catálogo
            </Button>
          )}
          {!results && (
            <Button variant="outline" render={<Link to={agenda ? "/laboratorio" : "/laboratorio/agenda"} />}>
              <CalendarDaysIcon />
              {agenda ? "Voltar às fichas" : "Agendamentos"}
            </Button>
          )}
          {agenda && manager && (
            <Button variant="outline" onClick={() => setPanel("slot")}>
              Abrir horário
            </Button>
          )}
          {!results ? (
            <Button onClick={() => setPanel("new")}>
              <PlusIcon />
              Nova ficha
            </Button>
          ) : (
            technical && (
              <Button onClick={() => setPanel("pick")}>
                <PlusIcon />
                Novo resultado
              </Button>
            )
          )}
        </div>
      </div>
      {!agenda && (
        <Metrics
          items={Object.entries(labels).map(([k, v]) => [k, v, counts[k]])}
          active={metric}
          select={(key) => {
            if (!results && ["scheduled", "visits", "done"].includes(key)) {
              navigate("/laboratorio/agenda?view=" + key)
              return
            }
            setSearch("")
            setState("")
            setLocation("")
            setResult("")
            setFrom("")
            setTo("")
            setPage(1)
            setMetric(key)
            setReview(results && key !== "all" ? key : "")
          }}
        />
      )}
      {summary.error && <Failure error={summary.error} />}
      <div
        className={agenda ? "grid min-w-0 items-start gap-4 min-[1200px]:grid-cols-[17rem_minmax(0,1fr)]" : "min-w-0"}
      >
        {agenda && (
          <MonthPanel
            key={day}
            day={day}
            manager={manager}
            select={(d) => {
              setParams({ data: d }, { replace: true })
              setPage(1)
            }}
            open={open}
          />
        )}
        <section className="@container min-w-0 overflow-x-auto rounded-xl border bg-card text-card-foreground">
          <div className="flex flex-wrap items-center gap-2 px-4 pt-3">
            <h2 className="font-semibold first-letter:uppercase">
              {agenda
                ? new Date(day + "T12:00:00").toLocaleDateString("pt-BR", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })
                : results
                  ? "Resultados"
                  : "Fichas de pacientes"}
            </h2>
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs">{total}</span>
            <Button
              className="ml-auto"
              variant="ghost"
              size="icon"
              aria-label="Atualizar lista"
              disabled={orders.isFetching}
              onClick={() => {
                void orders.refetch()
                void summary.refetch()
              }}
            >
              <RefreshCwIcon className={orders.isFetching ? "animate-spin" : ""} />
            </Button>
          </div>
          {results && metric === "missing" && technical && (
            <p className="px-4 text-sm text-muted-foreground">Selecione um pedido para anexar o PDF.</p>
          )}
          <div className="flex flex-wrap items-center gap-2 border-b p-4 pt-3">
            <div className="relative min-w-0 flex-1 basis-60">
              <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-9 pl-9"
                aria-label="Pesquisar fichas"
                autoComplete="off"
                placeholder={agenda ? "Buscar paciente ou exame" : "Nome, CPF, CNS ou pedido"}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
              />
            </div>
            {!results ? (
              <LabSelect
                compact
                label="Filtrar local"
                value={location}
                change={(v) => {
                  setLocation(v)
                  setPage(1)
                }}
                items={[
                  { value: "", label: "Todos os locais" },
                  { value: "UNIDADE", label: "Laboratório" },
                  { value: "DOMICILIO", label: agenda ? "Visitas do dia" : "Domicílio" },
                ]}
              />
            ) : (
              <LabSelect
                compact
                label="Situação do laudo"
                value={metric}
                change={(v) => {
                  setReview(v === "all" ? "" : v)
                  setMetric(v)
                  setPage(1)
                }}
                items={Object.entries(labels).map(([value, label]) => ({
                  value,
                  label: value === "all" ? "Todas as situações" : label,
                }))}
              />
            )}
            <Button variant="outline" aria-expanded={filters} onClick={() => setFilters(!filters)}>
              <SlidersHorizontalIcon />
              Filtros{count > 0 && " (" + count + ")"}
            </Button>
          </div>
          {filters && (
            <div className="flex flex-wrap items-end gap-3 border-b bg-muted/25 p-4">
              {results && (
                <LabSelect
                  compact
                  label="Resultado"
                  value={result}
                  change={(v) => {
                    setResult(v)
                    setPage(1)
                  }}
                  items={[
                    { value: "", label: "Todos os resultados" },
                    ...["Aguardando resultado", "Parcial", "Completo"].map((value) => ({ value, label: value })),
                  ]}
                />
              )}
              {mode !== "waiting" && (
                <LabSelect
                  compact
                  label="Situação"
                  value={state}
                  change={(v) => {
                    setState(v)
                    setPage(1)
                  }}
                  items={[
                    { value: "", label: "Todas as situações" },
                    ...Object.entries(status).map(([value, label]) => ({ value, label })),
                  ]}
                />
              )}
              {!agenda && (
                <>
                  <label className="text-xs">
                    Cadastro de
                    <Input
                      type="date"
                      value={from}
                      max={to}
                      onChange={(e) => {
                        setFrom(e.target.value)
                        setPage(1)
                      }}
                    />
                  </label>
                  <label className="text-xs">
                    Até
                    <Input
                      type="date"
                      min={from}
                      value={to}
                      onChange={(e) => {
                        setTo(e.target.value)
                        setPage(1)
                      }}
                    />
                  </label>
                </>
              )}
              <Button
                variant="ghost"
                onClick={() => {
                  setReview("")
                  setMetric("all")
                  setResult("")
                  setLocation("")
                  setState("")
                  setFrom("")
                  setTo("")
                  setPage(1)
                }}
              >
                Limpar filtros
              </Button>
            </div>
          )}
          {orders.error ? (
            <div className="p-4">
              <Failure error={orders.error} />
            </div>
          ) : !list.length ? (
            <div className="grid justify-items-center gap-3 p-10 text-center text-muted-foreground">
              <ClipboardListIcon />
              {orders.isPending ? "Carregando…" : "Nenhuma ficha nesta seleção."}
            </div>
          ) : (
            <OrdersTable
              technical={technical}
              list={list}
              agenda={agenda}
              results={results}
              status={status}
              open={open}
            />
          )}
          {orders.data && (
            <ListPagination
              pagination={{ page, pageSize: 25, total, totalPages: pages }}
              label="fichas"
              onPageChange={setPage}
            />
          )}
        </section>
      </div>
      <Dialog
        open={!!panel}
        onOpenChange={(v) => {
          if (!v) close()
        }}
      >
        <DialogContent className="max-h-[92dvh] min-w-0 grid-cols-1 overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {panel === "pick"
                ? "Novo resultado"
                : panel === "new"
                  ? "Ficha do paciente"
                  : panel === "slot"
                    ? "Abrir horário"
                    : panel?.patient.name}
            </DialogTitle>
            <DialogDescription>
              {panel === "pick"
                ? "Selecione o pedido para anexar o laudo em PDF."
                : panel === "new"
                  ? "Confira os exames antes de salvar."
                  : panel === "slot"
                    ? "Defina as vagas para este horário."
                    : panel && "Pedido nº " + panel.number + " · " + date(panel.created_at)}
            </DialogDescription>
          </DialogHeader>
          {panel === "pick" ? (
            <ReportOrders choose={(o) => open(o, "attach")} />
          ) : panel === "new" ? (
            <NewSheet close={close} initialDay={agenda ? day : ""} />
          ) : panel === "slot" ? (
            <SlotForm close={close} initialDay={day} />
          ) : (
            panel &&
            (action === "notes" ? (
              <OrderNotes order={panel} close={close} />
            ) : (
              <SheetDetail order={panel} close={close} results={results && technical} attach={action === "attach"} />
            ))
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
function Heading({ section }: { section: LabSection }) {
  return (
    <div className="space-y-1">
      <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight">{section.title}</h1>
      <p className="text-sm text-muted-foreground">{section.description}</p>
    </div>
  )
}
export function LabPage({ section }: { section: LabSection }) {
  const { claims } = useSession()
  const role = claims?.role
  const manager = role === "DEV" || role === "COORDENADOR_LABORATORIO"
  const technical = manager || role === "TECNICO_LABORATORIO" || role === "BIOMEDICO" || role === "BIOQUIMICO"
  return (
    <>
      <AppHeader area="Laboratório" section={section.title} />
      <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-7">
        {section.key === "catalog" ? (
          <>
            <Heading section={section} />
            <Button className="self-start" variant="outline" render={<Link to="/laboratorio" />}>
              Voltar às fichas
            </Button>
            <Catalog />
          </>
        ) : section.key === "stock" ? (
          <>
            <Stock manager={manager} technical={technical} />
          </>
        ) : (
          <Orders section={section} manager={manager} technical={technical} />
        )}
      </div>
    </>
  )
}
