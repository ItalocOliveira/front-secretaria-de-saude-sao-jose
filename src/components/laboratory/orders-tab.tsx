import { useState } from "react"
import { Link, useLocation, useNavigate } from "react-router"
import {
  CalendarDaysIcon,
  FileXIcon,
  InboxIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  StickyNoteIcon,
  XIcon,
} from "lucide-react"

import { codeOrNumber } from "@/lib/code"
import { MAX_SEARCH_LENGTH } from "@/api/pagination"
import {
  LAB_LOCATION_LABEL,
  LAB_RESULT_LABEL,
  LAB_RESULT_LIST,
  LAB_REVIEW_BADGE,
  LAB_REVIEW_LABEL,
  LAB_STATE_BADGE,
  LAB_STATE_LABEL,
  LAB_STATE_LIST,
  formatInstant,
  formatSlot,
  type LabLocation,
  type LaboratoryLocationState,
  type LabOrderState,
  type LabResult,
  type LabReviewFilter,
  type LabSearchMode,
} from "@/lib/laboratory"
import { LABORATORY_BASE_PATH } from "@/lib/laboratory-sections"
import { canCreateLabOrder, canUseReportMessages } from "@/lib/permissions"
import { useSession } from "@/hooks/use-session"
import { ReportQuestionsCard } from "@/components/laboratory/report-questions-card"
import { cn } from "@/lib/utils"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useLabAccess } from "@/hooks/use-laboratory-access"
import { useLabSearch, useLabSummary } from "@/hooks/use-laboratory"
import { LabMetrics } from "@/components/laboratory/lab-metrics"
import { ListPagination } from "@/components/list-pagination"
import { OrderDetailsDialog } from "@/components/laboratory/order-details-dialog"
import { OrderEditDialog } from "@/components/laboratory/order-edit-dialog"
import { OrderFormDialog } from "@/components/laboratory/order-form-dialog"
import { OrderReportAction } from "@/components/laboratory/order-report-action"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { NativeSelect } from "@/components/ui/native-select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

const PAGE_SIZE = 10
const SKELETON_ROWS = 5
const NO_ROWS: never[] = []

type View = "fichas" | "laudos"

type Filters = {
  search: string
  state: LabOrderState | ""
  result: LabResult | ""
  location: LabLocation | ""
}

const EMPTY_FILTERS: Filters = { search: "", state: "", result: "", location: "" }

/** Indicadores de cada página; `target` leva à agenda em vez de filtrar a lista. */
const FICHAS_METRICS = [
  { key: "all", label: "Fichas cadastradas", field: "all" },
  { key: "waiting", label: "Aguardando agendamento", field: "waiting" },
  { key: "scheduled", label: "Agendamentos de hoje", field: "scheduled", target: true },
  { key: "visits", label: "Visitas domiciliares hoje", field: "visits", target: true },
  { key: "done", label: "Realizados hoje", field: "done", target: true },
] as const

const LAUDOS_METRICS = [
  { key: "all", label: "Todas as fichas", field: "all" },
  { key: "missing", label: "Aguardando PDF", field: "missing" },
  { key: "pending", label: "Para revisar", field: "pending" },
  { key: "released", label: "Liberados", field: "released" },
  { key: "corrected", label: "Retificados", field: "corrected" },
] as const

/**
 * Páginas "Fichas" e "Laudos": indicadores clicáveis, busca (nome ou número da ficha), filtros e tabela paginada pela
 * API. "Fichas" lista os pedidos, cadastra e edita a situação; "Laudos" (`mode: results`) filtra pela situação do laudo
 * e traz em cada linha o próximo passo (`OrderReportAction`). A linha abre a ficha — e só então o detalhe é pedido (na
 * API real cada abertura fica na auditoria).
 */
export function OrdersTab({ view = "fichas" }: { view?: View }) {
  const reportsView = view === "laudos"
  const navigate = useNavigate()
  const { config: canConfig, reports: canSeeReports } = useLabAccess()
  const { claims } = useSession()
  const canCreate = claims !== null && canCreateLabOrder(claims.role)
  const showQuestions = reportsView && canSeeReports && claims !== null && canUseReportMessages(claims.role)
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const location = useLocation()
  const target = reportsView ? (location.state as LaboratoryLocationState | null) : null
  const [metric, setMetric] = useState<string>(target?.filter ?? "all")
  const [showFilters, setShowFilters] = useState(false)
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState<string | null>(target?.orderId ?? null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const query = useDebouncedValue(filters.search)

  // O sino pode navegar para cá com a tela já aberta: cada navegação é aplicada uma vez.
  const [locationKey, setLocationKey] = useState(location.key)
  if (locationKey !== location.key) {
    setLocationKey(location.key)
    if (target !== null) {
      setOpenId(target.orderId ?? null)
      if (target.filter !== undefined) {
        setFilters(EMPTY_FILTERS)
        setMetric(target.filter)
        setPage(1)
      }
    }
  }

  const summary = useLabSummary()
  const mode: LabSearchMode = reportsView ? "results" : metric === "waiting" ? "waiting" : "all"
  const review = reportsView && metric !== "all" ? (metric as LabReviewFilter) : null
  const { data, isPending, isFetching, error, refetch } = useLabSearch({
    query,
    mode,
    page,
    pageSize: PAGE_SIZE,
    state: filters.state === "" || mode === "waiting" ? null : filters.state,
    result: filters.result === "" ? null : filters.result,
    review,
    location: filters.location === "" ? null : filters.location,
  })

  const rows = data?.data ?? NO_ROWS
  const pagination = data?.pagination
  const activeCount = [filters.state, filters.result].filter((value) => value !== "").length
  const dirty = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS) || metric !== "all"

  const patch = (partial: Partial<Filters>) => {
    setFilters({ ...filters, ...partial })
    setPage(1)
  }

  const metrics = (reportsView ? LAUDOS_METRICS : FICHAS_METRICS).map(({ key, label, field }) => ({
    key,
    label,
    value: summary.data?.[field],
  }))

  const selectMetric = (key: string) => {
    if (!reportsView && FICHAS_METRICS.some((item) => item.key === key && "target" in item)) {
      void navigate(`${LABORATORY_BASE_PATH}/agendamentos`)
      return
    }
    setFilters(EMPTY_FILTERS)
    setMetric(key)
    setPage(1)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap justify-end gap-2">
        {!reportsView && canConfig ? (
          <Button variant="ghost" nativeButton={false} render={<Link to={`${LABORATORY_BASE_PATH}/catalogo`} />}>
            Catálogo
          </Button>
        ) : null}
        {reportsView ? null : (
          <>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link to={`${LABORATORY_BASE_PATH}/agendamentos`} />}
            >
              <CalendarDaysIcon data-icon="inline-start" />
              Agendamentos
            </Button>
            {canCreate ? (
              <Button onClick={() => setCreating(true)}>
                <PlusIcon data-icon="inline-start" />
                Nova ficha
              </Button>
            ) : null}
          </>
        )}
      </div>

      <LabMetrics items={metrics} active={metric} onSelect={selectMetric} />

      {showQuestions ? <ReportQuestionsCard onOpenOrder={setOpenId} /> : null}

      <Card className="gap-0 pb-0">
        <CardHeader className="pb-3.5">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            {reportsView ? "Laudos" : "Fichas de pacientes"}
            {pagination === undefined ? null : (
              <Badge variant="secondary" className="tabular-nums">
                {pagination.total}
              </Badge>
            )}
          </CardTitle>
          <CardAction>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Atualizar lista"
                    disabled={isFetching}
                    onClick={() => {
                      void refetch()
                      void summary.refetch()
                    }}
                  >
                    <RefreshCwIcon className={cn(isFetching && "animate-spin")} />
                  </Button>
                }
              />
              <TooltipContent>Atualizar</TooltipContent>
            </Tooltip>
          </CardAction>
        </CardHeader>

        <div className="flex flex-wrap items-center gap-2.5 px-4 pb-4">
          <InputGroup className="min-w-0 flex-[1_1_240px]">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              aria-label="Buscar pelo nome do paciente ou código da ficha"
              placeholder="Nome do paciente ou código da ficha"
              maxLength={MAX_SEARCH_LENGTH}
              value={filters.search}
              onChange={(event) => patch({ search: event.target.value })}
            />
            {filters.search ? (
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-xs" aria-label="Limpar busca" onClick={() => patch({ search: "" })}>
                  <XIcon />
                </InputGroupButton>
              </InputGroupAddon>
            ) : null}
          </InputGroup>

          <NativeSelect
            aria-label="Filtrar pelo local"
            value={filters.location}
            onChange={(event) => patch({ location: event.target.value as LabLocation | "" })}
          >
            <option value="">Todos os locais</option>
            {(Object.keys(LAB_LOCATION_LABEL) as LabLocation[]).map((location) => (
              <option key={location} value={location}>
                {LAB_LOCATION_LABEL[location]}
              </option>
            ))}
          </NativeSelect>

          {reportsView ? (
            <Button
              variant={metric === "rejected" ? "default" : "outline"}
              aria-pressed={metric === "rejected"}
              onClick={() => selectMetric(metric === "rejected" ? "all" : "rejected")}
            >
              <FileXIcon data-icon="inline-start" />
              Com laudo recusado
            </Button>
          ) : null}

          <Button variant="outline" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>
            <SlidersHorizontalIcon data-icon="inline-start" />
            Filtros{activeCount > 0 ? ` (${activeCount})` : ""}
          </Button>
        </div>

        {showFilters ? (
          <div className="flex flex-wrap items-center gap-2.5 border-y bg-muted/25 px-4 py-3">
            {mode === "waiting" ? null : (
              <NativeSelect
                aria-label="Filtrar pela situação do pedido"
                value={filters.state}
                onChange={(event) => patch({ state: event.target.value as LabOrderState | "" })}
              >
                <option value="">Todas as situações</option>
                {LAB_STATE_LIST.map((state) => (
                  <option key={state} value={state}>
                    {LAB_STATE_LABEL[state]}
                  </option>
                ))}
              </NativeSelect>
            )}
            <NativeSelect
              aria-label="Filtrar pelo resultado"
              value={filters.result}
              onChange={(event) => patch({ result: event.target.value as LabResult | "" })}
            >
              <option value="">Todos os resultados</option>
              {LAB_RESULT_LIST.map((result) => (
                <option key={result} value={result}>
                  {LAB_RESULT_LABEL[result]}
                </option>
              ))}
            </NativeSelect>
            {dirty ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFilters(EMPTY_FILTERS)
                  setMetric("all")
                  setPage(1)
                }}
              >
                <XIcon data-icon="inline-start" />
                Limpar filtros
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="border-b" />
        )}

        <CardContent className="px-0">
          {error !== null ? (
            <div className="p-4">
              <Alert variant="destructive">
                <AlertTitle>Não foi possível carregar as fichas</AlertTitle>
                <AlertDescription>{error.message}</AlertDescription>
              </Alert>
            </div>
          ) : null}

          {isPending ? (
            <div className="flex flex-col gap-2 p-4">
              {Array.from({ length: SKELETON_ROWS }, (_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : null}

          {!isPending && error === null && rows.length === 0 ? (
            <Empty className="py-14">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <InboxIcon />
                </EmptyMedia>
                <EmptyTitle>Nenhuma ficha encontrada</EmptyTitle>
                <EmptyDescription>
                  {dirty
                    ? "Nenhuma ficha corresponde aos filtros. Ajuste a busca ou limpe os filtros."
                    : reportsView
                      ? "As fichas cadastradas em Fichas aparecem aqui."
                      : canCreate
                        ? "Cadastre a primeira ficha para começar."
                        : "Ainda não há fichas cadastradas."}
                </EmptyDescription>
              </EmptyHeader>
              {dirty || reportsView || !canCreate ? null : (
                <EmptyContent>
                  <Button onClick={() => setCreating(true)}>
                    <PlusIcon data-icon="inline-start" />
                    Nova ficha
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          ) : null}

          {rows.length > 0 ? (
            <div className="overflow-x-auto">
              <Table className="min-w-220">
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="pl-5">Ficha</TableHead>
                    <TableHead>Paciente</TableHead>
                    {reportsView ? (
                      <TableHead>Atualizada em</TableHead>
                    ) : (
                      <>
                        <TableHead>Atendimento</TableHead>
                        <TableHead>Situação</TableHead>
                      </>
                    )}
                    <TableHead>Resultado</TableHead>
                    <TableHead>Laudo</TableHead>
                    <TableHead className="pr-5 text-right">
                      <span className="sr-only">Ações</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.id} className="cursor-pointer" onClick={() => setOpenId(row.id)}>
                      <TableCell className="py-3 pl-5 font-semibold tabular-nums">
                        {codeOrNumber(row.code, row.number, "#")}
                        {row.overbooked ? (
                          <Badge variant="warning" className="ml-2">
                            Encaixe
                          </Badge>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="flex items-center gap-1.5 font-medium">
                            {row.patient.name}
                            {reportsView && (row.state === "CANCELADO" || row.state === "AUSENTE") ? (
                              <Badge variant={LAB_STATE_BADGE[row.state]}>{LAB_STATE_LABEL[row.state]}</Badge>
                            ) : null}
                            {row.hasNotes ? (
                              <StickyNoteIcon
                                className="size-3.5 text-muted-foreground"
                                aria-label="Tem anotação interna"
                              />
                            ) : null}
                          </span>
                          <span className="text-[0.8125rem] text-muted-foreground tabular-nums">
                            {row.documentLabel} · {row.requester}
                          </span>
                        </div>
                      </TableCell>
                      {reportsView ? (
                        <TableCell className="tabular-nums">{formatInstant(row.updated_at, "dd/MM/yyyy")}</TableCell>
                      ) : (
                        <>
                          <TableCell>
                            <div className="flex flex-col">
                              <span>{LAB_LOCATION_LABEL[row.location]}</span>
                              <span className="text-[0.8125rem] text-muted-foreground tabular-nums">
                                {row.scheduled_for === null ? "Sem horário" : formatSlot(row.scheduled_for)}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={LAB_STATE_BADGE[row.state]}>{LAB_STATE_LABEL[row.state]}</Badge>
                          </TableCell>
                        </>
                      )}
                      <TableCell>{LAB_RESULT_LABEL[row.result]}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Badge variant={LAB_REVIEW_BADGE[row.review]}>{LAB_REVIEW_LABEL[row.review]}</Badge>
                          {row.pdfs > 0 ? (
                            <span className="text-[0.8125rem] text-muted-foreground tabular-nums">{row.pdfs} PDF</span>
                          ) : null}
                        </div>
                      </TableCell>
                      {reportsView ? (
                        <TableCell className="pr-5 text-right">
                          <OrderReportAction row={row} onOpenReports={() => setOpenId(row.id)} />
                        </TableCell>
                      ) : (
                        <TableCell className="pr-5 text-right">
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Editar ficha de ${row.patient.name}`}
                                  onClick={(event) => {
                                    event.stopPropagation()
                                    setEditingId(row.id)
                                  }}
                                >
                                  <PencilIcon />
                                </Button>
                              }
                            />
                            <TooltipContent>Editar</TooltipContent>
                          </Tooltip>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : null}

          {pagination !== undefined && pagination.total > 0 ? (
            <ListPagination pagination={pagination} label="fichas" onPageChange={setPage} />
          ) : null}
        </CardContent>

        <OrderDetailsDialog
          orderId={openId}
          initialTab={reportsView && canSeeReports ? "laudos" : "ficha"}
          onOpenChange={(open) => (open ? null : setOpenId(null))}
        />
        <OrderEditDialog order={rows.find((row) => row.id === editingId) ?? null} onClose={() => setEditingId(null)} />
        <OrderFormDialog open={creating} onOpenChange={setCreating} onSaved={({ id }) => setOpenId(id)} />
      </Card>
    </div>
  )
}
