import { useState, type ReactNode } from "react"
import type { DateRange } from "react-day-picker"
import { format } from "date-fns"
import { ArrowLeftIcon, ClipboardListIcon, FileDownIcon, XIcon } from "lucide-react"

import type { PatientSummary, TimelineItem, TimelineType } from "@/api/prontuario"
import { useExportPatientRecord, usePatientRecord, usePatientTimeline } from "@/hooks/use-prontuario"
import { formatPatientBirth, formatProntuarioInstant, TIMELINE_TYPE_LABEL } from "@/lib/prontuario"
import { CopyValue } from "@/components/copy-value"
import { DateRangePicker } from "@/components/apacs/date-range-picker"
import { EvolutionsSheet } from "@/components/prontuario/evolutions-sheet"
import { ReportDialog, type DialogReport } from "@/components/prontuario/report-dialog"
import { RecordPrintDocument } from "@/components/prontuario/record-print-document"
import { ErrorAlert, ListSkeleton } from "@/components/prontuario/shared"
import { TimelineEntry } from "@/components/prontuario/timeline-entry"
import { ListPagination } from "@/components/list-pagination"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"

const toDay = (date: Date | undefined) => (date === undefined ? undefined : format(date, "yyyy-MM-dd"))

/** Ficha do paciente e a linha do tempo dele, com filtros por tipo e período. */
export function PatientRecordView({ patient, onBack }: { patient: PatientSummary; onBack: () => void }) {
  const [type, setType] = useState<TimelineType | "">("")
  const [period, setPeriod] = useState<DateRange | undefined>()
  const [page, setPage] = useState(1)
  const [report, setReport] = useState<DialogReport | null>(null)
  // `id: null` abre a lista de evoluções do paciente.
  const [evolution, setEvolution] = useState<{ id: string | null } | null>(null)

  const record = usePatientRecord(patient.id)
  const exportRecord = useExportPatientRecord()
  const timeline = usePatientTimeline(patient.id, {
    type: type || undefined,
    from: toDay(period?.from),
    to: toDay(period?.to),
    page,
    pageSize: 20,
  })

  const data = record.data
  const name = data?.name ?? patient.name
  const details: [string, ReactNode][] =
    data === undefined
      ? []
      : [
          ["Nascimento", formatPatientBirth(data)],
          ["CPF", data.cpf === null ? "—" : <CopyValue kind="CPF" value={data.cpf} />],
          ["CNS", data.cns === null ? "—" : <CopyValue kind="CNS" value={data.cns} />],
          ["Telefone", data.phone === null ? "—" : <CopyValue kind="Telefone" value={data.phone} />],
          ["Município", data.municipality ?? "—"],
          ["Próximo retorno", data.nextReturnAt === null ? "Sem data" : formatProntuarioInstant(data.nextReturnAt)],
        ]

  const openReport = (item: Extract<TimelineItem, { type: "LAUDO" }>) =>
    setReport({
      id: item.id,
      title: `Laudo · ${name}`,
      description: `Versão ${item.version} · ${item.exams.join(", ")} · ${formatProntuarioInstant(item.occurredAt)}`,
      fromTimeline: true,
    })

  return (
    <div className="flex flex-col gap-5">
      <Button variant="ghost" size="sm" className="self-start" onClick={onBack}>
        <ArrowLeftIcon data-icon="inline-start" />
        Voltar à busca
      </Button>

      <ErrorAlert error={record.error} title="Não foi possível abrir a ficha" />

      <ErrorAlert error={exportRecord.error} title="Não foi possível gerar o prontuário" />
      {/* Os dados saem da memória assim que a impressão termina. */}
      {exportRecord.data === undefined ? null : (
        <RecordPrintDocument record={exportRecord.data} onDone={exportRecord.reset} />
      )}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-lg">{name}</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setEvolution({ id: null })}>
              <ClipboardListIcon data-icon="inline-start" />
              Evoluções
            </Button>
            <Button
              size="sm"
              disabled={exportRecord.isPending || exportRecord.data !== undefined}
              onClick={() => exportRecord.mutate(patient.id)}
            >
              {exportRecord.isPending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <FileDownIcon data-icon="inline-start" />
              )}
              Gerar prontuário (PDF)
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {data === undefined ? (
            record.error === null ? (
              <ListSkeleton />
            ) : null
          ) : (
            <dl className="grid grid-cols-2 gap-3 *:min-w-0 lg:grid-cols-3">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="text-sm font-medium break-words tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </CardContent>
      </Card>

      <Card className="gap-0">
        <CardHeader className="pb-3.5">
          <CardTitle className="text-base font-semibold">Linha do tempo</CardTitle>
        </CardHeader>

        <div className="flex flex-wrap items-center gap-2.5 border-b px-4 pb-4">
          <NativeSelect
            aria-label="Filtrar pelo tipo"
            value={type}
            onChange={(event) => {
              setType(event.target.value as TimelineType | "")
              setPage(1)
            }}
          >
            <NativeSelectOption value="">Todos os tipos</NativeSelectOption>
            {Object.entries(TIMELINE_TYPE_LABEL).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <div className="w-full sm:w-64">
            <DateRangePicker
              value={period}
              placeholder="Período"
              onValueChange={(next) => {
                setPeriod(next)
                setPage(1)
              }}
            />
          </div>
          {type === "" && period === undefined ? null : (
            <Button
              variant="ghost"
              onClick={() => {
                setType("")
                setPeriod(undefined)
                setPage(1)
              }}
            >
              <XIcon data-icon="inline-start" />
              Limpar filtros
            </Button>
          )}
        </div>

        <CardContent className="py-4">
          <ErrorAlert error={timeline.error} title="Não foi possível carregar a linha do tempo" />
          {timeline.data === undefined ? (
            timeline.error === null ? (
              <ListSkeleton />
            ) : null
          ) : timeline.data.data.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Nada registrado</EmptyTitle>
                <EmptyDescription>Não há registros deste paciente com esses filtros.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ol className="flex flex-col gap-2">
              {timeline.data.data.map((item) => (
                <TimelineEntry
                  key={`${item.type}:${item.id}`}
                  item={item}
                  onOpenReport={openReport}
                  onOpenEvolution={(id) => setEvolution({ id })}
                />
              ))}
            </ol>
          )}
        </CardContent>
        {timeline.data === undefined ? null : (
          <ListPagination pagination={timeline.data.pagination} label="registros" onPageChange={setPage} />
        )}
      </Card>

      <ReportDialog report={report} onClose={() => setReport(null)} />
      <EvolutionsSheet
        patient={evolution === null ? null : { id: patient.id, name }}
        evolutionId={evolution?.id}
        onClose={() => setEvolution(null)}
      />
    </div>
  )
}
