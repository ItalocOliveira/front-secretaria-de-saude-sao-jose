import { useState } from "react"
import { InboxIcon, PlusIcon, RefreshCwIcon, SearchIcon, StickyNoteIcon, XIcon } from "lucide-react"

import { MAX_SEARCH_LENGTH } from "@/api/pagination"
import {
  LAB_LOCATION_LABEL,
  LAB_RESULT_LABEL,
  LAB_RESULT_LIST,
  LAB_REVIEW_BADGE,
  LAB_REVIEW_FILTER_LABEL,
  LAB_REVIEW_FILTER_LIST,
  LAB_REVIEW_LABEL,
  LAB_STATE_BADGE,
  LAB_STATE_LABEL,
  LAB_STATE_LIST,
  formatSlot,
  type LabLocation,
  type LabOrderState,
  type LabResult,
  type LabReviewFilter,
  type LabSearchMode,
} from "@/lib/laboratory"
import { cn } from "@/lib/utils"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useLabSearch, useLabSummary } from "@/hooks/use-laboratory"
import { ListPagination } from "@/components/list-pagination"
import { OrderDetailsDialog } from "@/components/laboratory/order-details-dialog"
import { OrderFormDialog } from "@/components/laboratory/order-form-dialog"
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

const MODE_LABEL: Record<LabSearchMode, string> = {
  all: "Todas as fichas",
  agenda: "Com horário (agenda)",
  waiting: "Aguardando agendamento",
  results: "Foco em laudos",
}

type Filters = {
  search: string
  mode: LabSearchMode
  state: LabOrderState | ""
  result: LabResult | ""
  review: LabReviewFilter | ""
  location: LabLocation | ""
}

const EMPTY_FILTERS: Filters = { search: "", mode: "all", state: "", result: "", review: "", location: "" }

function SummaryCard({ label, value }: { label: string; value: number | undefined }) {
  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-0.5">
        <span className="text-xs text-muted-foreground">{label}</span>
        {value === undefined ? (
          <Skeleton className="h-7 w-10" />
        ) : (
          <span className="text-2xl font-semibold tabular-nums">{value}</span>
        )}
      </CardContent>
    </Card>
  )
}

/**
 * Aba "Fichas": resumo do dia, busca (nome ou número da ficha) com filtros por modo, situação, resultado e revisão do
 * laudo, tabela paginada pela API e cadastro de ficha. A linha abre a ficha — e só então o detalhe é pedido (na API real
 * cada abertura fica na auditoria).
 */
export function OrdersTab() {
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const query = useDebouncedValue(filters.search)

  const summary = useLabSummary()
  const { data, isPending, isFetching, error, refetch } = useLabSearch({
    query,
    mode: filters.mode,
    page,
    pageSize: PAGE_SIZE,
    state: filters.state === "" ? null : filters.state,
    result: filters.result === "" ? null : filters.result,
    review: filters.review === "" ? null : filters.review,
    location: filters.location === "" ? null : filters.location,
  })

  const rows = data?.data ?? NO_ROWS
  const pagination = data?.pagination
  const dirty = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS)

  const patch = (partial: Partial<Filters>) => {
    setFilters({ ...filters, ...partial })
    setPage(1)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <SummaryCard label="Fichas" value={summary.data?.all} />
        <SummaryCard label="Aguardando agendamento" value={summary.data?.waiting} />
        <SummaryCard label="Agendadas hoje" value={summary.data?.scheduled} />
        <SummaryCard label="Visitas hoje" value={summary.data?.visits} />
        <SummaryCard label="Realizadas hoje" value={summary.data?.done} />
        <SummaryCard label="Laudos a revisar" value={summary.data?.pending} />
      </div>

      <Card className="gap-0 pb-0">
        <CardHeader className="pb-3.5">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            Fichas
            {pagination === undefined ? null : (
              <Badge variant="outline" className="tabular-nums">
                {pagination.total}
              </Badge>
            )}
          </CardTitle>
          <CardAction className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Atualizar lista"
                    disabled={isFetching}
                    onClick={() => void refetch()}
                  >
                    <RefreshCwIcon className={cn(isFetching && "animate-spin")} />
                  </Button>
                }
              />
              <TooltipContent>Atualizar</TooltipContent>
            </Tooltip>
            <Button size="sm" onClick={() => setCreating(true)}>
              <PlusIcon data-icon="inline-start" />
              Nova ficha
            </Button>
          </CardAction>
        </CardHeader>

        <div className="flex flex-wrap items-center gap-2.5 border-b px-4 pb-4">
          <InputGroup className="min-w-0 flex-[1_1_240px]">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              aria-label="Buscar pelo nome do paciente ou número da ficha"
              placeholder="Nome do paciente ou nº da ficha"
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
            aria-label="Modo da lista"
            value={filters.mode}
            onChange={(event) => patch({ mode: event.target.value as LabSearchMode })}
          >
            {(Object.keys(MODE_LABEL) as LabSearchMode[]).map((mode) => (
              <option key={mode} value={mode}>
                {MODE_LABEL[mode]}
              </option>
            ))}
          </NativeSelect>

          <NativeSelect
            aria-label="Filtrar pela situação do pedido"
            value={filters.state}
            onChange={(event) => patch({ state: event.target.value as LabOrderState | "" })}
          >
            <option value="">Situação: todas</option>
            {LAB_STATE_LIST.map((state) => (
              <option key={state} value={state}>
                {LAB_STATE_LABEL[state]}
              </option>
            ))}
          </NativeSelect>

          <NativeSelect
            aria-label="Filtrar pelo resultado"
            value={filters.result}
            onChange={(event) => patch({ result: event.target.value as LabResult | "" })}
          >
            <option value="">Resultado: todos</option>
            {LAB_RESULT_LIST.map((result) => (
              <option key={result} value={result}>
                {LAB_RESULT_LABEL[result]}
              </option>
            ))}
          </NativeSelect>

          <NativeSelect
            aria-label="Filtrar pela revisão do laudo"
            value={filters.review}
            onChange={(event) => patch({ review: event.target.value as LabReviewFilter | "" })}
          >
            <option value="">Laudo: todos</option>
            {LAB_REVIEW_FILTER_LIST.map((review) => (
              <option key={review} value={review}>
                {LAB_REVIEW_FILTER_LABEL[review]}
              </option>
            ))}
          </NativeSelect>

          <NativeSelect
            aria-label="Filtrar pelo local"
            value={filters.location}
            onChange={(event) => patch({ location: event.target.value as LabLocation | "" })}
          >
            <option value="">Local: todos</option>
            {(Object.keys(LAB_LOCATION_LABEL) as LabLocation[]).map((location) => (
              <option key={location} value={location}>
                {LAB_LOCATION_LABEL[location]}
              </option>
            ))}
          </NativeSelect>

          {dirty ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFilters(EMPTY_FILTERS)
                setPage(1)
              }}
            >
              <XIcon data-icon="inline-start" />
              Limpar
            </Button>
          ) : null}
        </div>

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
                    : "Cadastre a primeira ficha para começar."}
                </EmptyDescription>
              </EmptyHeader>
              {dirty ? null : (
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
                    <TableHead>Atendimento</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead>Resultado</TableHead>
                    <TableHead className="pr-5">Laudo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.id} className="cursor-pointer" onClick={() => setOpenId(row.id)}>
                      <TableCell className="py-3 pl-5 font-semibold tabular-nums">
                        #{row.number}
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
                      <TableCell>{LAB_RESULT_LABEL[row.result]}</TableCell>
                      <TableCell className="pr-5">
                        <div className="flex items-center gap-2">
                          <Badge variant={LAB_REVIEW_BADGE[row.review]}>{LAB_REVIEW_LABEL[row.review]}</Badge>
                          {row.pdfs > 0 ? (
                            <span className="text-[0.8125rem] text-muted-foreground tabular-nums">{row.pdfs} PDF</span>
                          ) : null}
                        </div>
                      </TableCell>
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

        <OrderDetailsDialog orderId={openId} onOpenChange={(open) => (open ? null : setOpenId(null))} />
        <OrderFormDialog open={creating} onOpenChange={setCreating} onSaved={(id) => setOpenId(id)} />
      </Card>
    </div>
  )
}
