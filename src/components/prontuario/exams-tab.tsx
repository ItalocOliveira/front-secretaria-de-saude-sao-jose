import { useState } from "react"
import type { DateRange } from "react-day-picker"
import { format } from "date-fns"
import { ClipboardListIcon, FileSearchIcon, SearchIcon, SlidersHorizontalIcon, XIcon } from "lucide-react"

import { codeOrNumber, isNumberOrCode } from "@/lib/code"
import { MAX_SEARCH_LENGTH } from "@/api/pagination"
import type { LabReportQueueItem, LabReportQueueParams } from "@/api/prontuario"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useDoctorReports } from "@/hooks/use-prontuario"
import { ANALYSIS_STATUS_BADGE, ANALYSIS_STATUS_LABEL, formatProntuarioInstant } from "@/lib/prontuario"
import { DateRangePicker } from "@/components/apacs/date-range-picker"
import { EvolutionsSheet } from "@/components/prontuario/evolutions-sheet"
import { ReportDialog } from "@/components/prontuario/report-dialog"
import { ErrorAlert, ListSkeleton } from "@/components/prontuario/shared"
import { ListPagination } from "@/components/list-pagination"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const EMPTY_FILTERS = {
  search: "",
  document: "",
  order: "",
  read: "",
  analysis: "",
  period: undefined as DateRange | undefined,
}

const COUNTERS = [
  ["unread", "Não visualizados"],
  ["read", "Visualizados"],
  ["pendingAnalysis", "Sem análise concluída"],
  ["analyzed", "Analisados"],
] as const

const toDay = (date: Date | undefined) => (date === undefined ? undefined : format(date, "yyyy-MM-dd"))

const toDialogReport = (item: LabReportQueueItem) => ({
  id: item.id,
  title: `Laudo da ficha ${codeOrNumber(item.orderCode, item.orderNumber)} · ${item.patient.name}`,
  description: `Versão ${item.version} · ${item.exams.join(", ")} · liberado por ${item.releasedBy ?? "—"} em ${formatProntuarioInstant(item.releasedAt)}`,
})

export function ExamsTab() {
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [report, setReport] = useState<LabReportQueueItem | null>(null)
  const [patient, setPatient] = useState<{ id: string; name: string } | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const search = useDebouncedValue(filters.search.trim())
  // O contrato só aceita o documento completo (CPF de 11 ou CNS de 15 dígitos).
  const digits = filters.document.replace(/\D/g, "")

  const params: LabReportQueueParams = {
    page,
    search: search || undefined,
    document: digits.length === 11 || digits.length === 15 ? digits : undefined,
    // Enquanto o código está incompleto, a fila não é filtrada: a API responderia `400`.
    order: isNumberOrCode(filters.order.trim()) ? filters.order.trim() : undefined,
    read: (filters.read || undefined) as LabReportQueueParams["read"],
    analysis: (filters.analysis || undefined) as LabReportQueueParams["analysis"],
    from: toDay(filters.period?.from),
    to: toDay(filters.period?.to),
  }
  const queue = useDoctorReports(params)

  const patch = (partial: Partial<typeof EMPTY_FILTERS>) => {
    setFilters((current) => ({ ...current, ...partial }))
    setPage(1)
  }
  // Os que ficam recolhidos: o botão mostra quantos estão em uso.
  const hiddenCount = [filters.document, filters.order, filters.period].filter(Boolean).length
  const dirty = hiddenCount > 0 || filters.search !== "" || filters.read !== "" || filters.analysis !== ""

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 *:min-w-0 lg:grid-cols-4">
        {COUNTERS.map(([key, label]) => (
          <Card key={key} size="sm">
            <CardHeader>
              <CardDescription>{label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{queue.data?.summary[key] ?? "—"}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <ErrorAlert error={queue.error} title="Não foi possível carregar os exames" />

      <Card className="gap-0">
        <CardHeader className="pb-3.5">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            Laudos liberados
            {queue.data === undefined ? null : (
              <Badge variant="secondary" className="tabular-nums">
                {queue.data.pagination.total}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>

        <div className="flex flex-wrap items-center gap-2.5 px-4 pb-4">
          <InputGroup className="min-w-0 flex-[1_1_240px]">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              aria-label="Buscar pelo nome do paciente"
              placeholder="Buscar pelo nome do paciente"
              autoComplete="off"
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
            aria-label="Filtrar pela leitura"
            value={filters.read}
            onChange={(event) => patch({ read: event.target.value })}
          >
            <NativeSelectOption value="">Toda leitura</NativeSelectOption>
            <NativeSelectOption value="UNREAD">Não visualizados</NativeSelectOption>
            <NativeSelectOption value="READ">Visualizados</NativeSelectOption>
          </NativeSelect>

          <NativeSelect
            aria-label="Filtrar pela análise"
            value={filters.analysis}
            onChange={(event) => patch({ analysis: event.target.value })}
          >
            <NativeSelectOption value="">Toda análise</NativeSelectOption>
            <NativeSelectOption value="PENDING">Pendentes</NativeSelectOption>
            <NativeSelectOption value="ANALYZED">Analisados</NativeSelectOption>
          </NativeSelect>

          <Button variant="outline" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>
            <SlidersHorizontalIcon data-icon="inline-start" />
            Filtros{hiddenCount > 0 ? ` (${hiddenCount})` : ""}
          </Button>

          {dirty ? (
            <Button
              variant="ghost"
              onClick={() => {
                setFilters(EMPTY_FILTERS)
                setPage(1)
              }}
            >
              <XIcon data-icon="inline-start" />
              Limpar filtros
            </Button>
          ) : null}
        </div>

        {showFilters ? (
          <div className="flex flex-wrap items-center gap-2.5 border-y bg-muted/25 px-4 py-3">
            <Input
              aria-label="CPF ou CNS completo"
              placeholder="CPF ou CNS completo"
              inputMode="numeric"
              autoComplete="off"
              maxLength={20}
              className="w-full sm:w-56"
              value={filters.document}
              onChange={(event) => patch({ document: event.target.value })}
            />
            <Input
              aria-label="Ficha (código ou número)"
              placeholder="Ficha (código ou número)"
              autoComplete="off"
              maxLength={20}
              className="w-full sm:w-56"
              value={filters.order}
              onChange={(event) => patch({ order: event.target.value })}
            />
            <div className="w-full sm:w-64">
              <DateRangePicker
                value={filters.period}
                placeholder="Período de liberação"
                onValueChange={(period) => patch({ period })}
              />
            </div>
          </div>
        ) : (
          <div className="border-b" />
        )}

        <CardContent>
          {queue.data === undefined ? (
            queue.error === null ? (
              <ListSkeleton />
            ) : null
          ) : queue.data.data.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Nenhum laudo</EmptyTitle>
                <EmptyDescription>Não há laudo liberado com esses filtros.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ficha</TableHead>
                  <TableHead>Paciente</TableHead>
                  <TableHead>Exames</TableHead>
                  <TableHead>Liberado em</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {queue.data.data.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="tabular-nums">{codeOrNumber(item.orderCode, item.orderNumber)}</TableCell>
                    <TableCell>
                      <div className="font-medium">{item.patient.name}</div>
                      <div className="text-xs text-muted-foreground">{item.documentLabel}</div>
                    </TableCell>
                    <TableCell>
                      {item.exams.join(", ")}
                      {item.version > 1 ? <div className="text-xs text-muted-foreground">Retificado</div> : null}
                    </TableCell>
                    <TableCell className="tabular-nums">{formatProntuarioInstant(item.releasedAt)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={item.read ? "info" : "secondary"}>
                          {item.read ? "Visualizado" : "Não visualizado"}
                        </Badge>
                        <Badge variant={ANALYSIS_STATUS_BADGE[item.analysisStatus]}>
                          {ANALYSIS_STATUS_LABEL[item.analysisStatus]}
                        </Badge>
                        {item.unreadMessages > 0 ? (
                          <Badge variant="warning">
                            {item.unreadMessages === 1 ? "Resposta nova" : `${item.unreadMessages} respostas novas`}
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button size="sm" onClick={() => setReport(item)}>
                          <FileSearchIcon data-icon="inline-start" />
                          Abrir laudo
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setPatient(item.patient)}>
                          <ClipboardListIcon data-icon="inline-start" />
                          Evolução
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
        {queue.data === undefined ? null : (
          <ListPagination pagination={queue.data.pagination} label="laudos" onPageChange={setPage} />
        )}
      </Card>

      <ReportDialog report={report === null ? null : toDialogReport(report)} onClose={() => setReport(null)} />
      <EvolutionsSheet patient={patient} onClose={() => setPatient(null)} />
    </div>
  )
}
