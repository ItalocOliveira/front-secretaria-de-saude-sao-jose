import { useState } from "react"
import { ClipboardListIcon, FileSearchIcon } from "lucide-react"

import { codeOrNumber, isNumberOrCode } from "@/lib/code"
import type { LabReportQueueItem, LabReportQueueParams } from "@/api/prontuario"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useDoctorReports } from "@/hooks/use-prontuario"
import { ANALYSIS_STATUS_BADGE, ANALYSIS_STATUS_LABEL, formatProntuarioInstant } from "@/lib/prontuario"
import { EvolutionsSheet } from "@/components/prontuario/evolutions-sheet"
import { ReportDialog } from "@/components/prontuario/report-dialog"
import { ErrorAlert, ListSkeleton } from "@/components/prontuario/shared"
import { ListPagination } from "@/components/list-pagination"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const EMPTY_FILTERS = { search: "", document: "", order: "", read: "", analysis: "", from: "", to: "" }

const COUNTERS = [
  ["unread", "Não visualizados"],
  ["read", "Visualizados"],
  ["pendingAnalysis", "Sem análise concluída"],
  ["analyzed", "Analisados"],
] as const

export function ExamsTab() {
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [report, setReport] = useState<LabReportQueueItem | null>(null)
  const [patient, setPatient] = useState<{ id: string; name: string } | null>(null)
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
    from: filters.from || undefined,
    to: filters.to || undefined,
  }
  const queue = useDoctorReports(params)

  const set = (field: keyof typeof EMPTY_FILTERS) => (event: { target: { value: string } }) => {
    setFilters((current) => ({ ...current, [field]: event.target.value }))
    setPage(1)
  }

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

      <div className="grid gap-3 *:min-w-0 sm:grid-cols-2 lg:grid-cols-4">
        <Field>
          <FieldLabel htmlFor="exames-paciente">Paciente</FieldLabel>
          <Input id="exames-paciente" value={filters.search} onChange={set("search")} />
        </Field>
        <Field>
          <FieldLabel htmlFor="exames-documento">CPF ou CNS completo</FieldLabel>
          <Input
            id="exames-documento"
            inputMode="numeric"
            autoComplete="off"
            maxLength={20}
            value={filters.document}
            onChange={set("document")}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="exames-ficha">Ficha (código ou número)</FieldLabel>
          <Input id="exames-ficha" autoComplete="off" maxLength={20} value={filters.order} onChange={set("order")} />
        </Field>
        <Field>
          <FieldLabel htmlFor="exames-leitura">Leitura</FieldLabel>
          <NativeSelect id="exames-leitura" className="w-full" value={filters.read} onChange={set("read")}>
            <NativeSelectOption value="">Todos</NativeSelectOption>
            <NativeSelectOption value="UNREAD">Não visualizados</NativeSelectOption>
            <NativeSelectOption value="READ">Visualizados</NativeSelectOption>
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="exames-analise">Análise</FieldLabel>
          <NativeSelect id="exames-analise" className="w-full" value={filters.analysis} onChange={set("analysis")}>
            <NativeSelectOption value="">Todas</NativeSelectOption>
            <NativeSelectOption value="PENDING">Pendentes</NativeSelectOption>
            <NativeSelectOption value="ANALYZED">Analisados</NativeSelectOption>
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="exames-de">Liberado de</FieldLabel>
          <Input id="exames-de" type="date" value={filters.from} onChange={set("from")} />
        </Field>
        <Field>
          <FieldLabel htmlFor="exames-ate">Liberado até</FieldLabel>
          <Input id="exames-ate" type="date" value={filters.to} onChange={set("to")} />
        </Field>
        <Button
          variant="outline"
          className="self-end"
          onClick={() => {
            setFilters(EMPTY_FILTERS)
            setPage(1)
          }}
        >
          Limpar filtros
        </Button>
      </div>

      <ErrorAlert error={queue.error} title="Não foi possível carregar os exames" />

      <Card>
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

      <ReportDialog report={report} onClose={() => setReport(null)} />
      <EvolutionsSheet patient={patient} onClose={() => setPatient(null)} />
    </div>
  )
}
