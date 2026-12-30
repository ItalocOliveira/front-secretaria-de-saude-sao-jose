import { Fragment, useEffect, useRef, useState } from "react"
import {
  CheckIcon,
  ChevronRightIcon,
  CircleXIcon,
  FileCheckIcon,
  FileSearchIcon,
  MessageSquareIcon,
  PencilLineIcon,
  UploadIcon,
} from "lucide-react"

import type { LabOrderDetail, LabReportItem } from "@/api/laboratory"
import {
  LAB_MAX_PDF_BYTES,
  LAB_MAX_REASON_LENGTH,
  LAB_REPORT_SITUATION_BADGE,
  LAB_REPORT_SITUATION_LABEL,
  formatInstant,
  reportSituation,
  type LabReportSituation,
} from "@/lib/laboratory"
import { MAX_TEXT_LENGTH } from "@/lib/field-limits"
import { cn } from "@/lib/utils"
import {
  useCorrectLabReport,
  useLabReports,
  useOpenLabReport,
  useRejectLabReport,
  useReleaseLabReport,
  useReloadOnConflict,
  useSendLabReport,
} from "@/hooks/use-laboratory"
import { MutationError } from "@/components/laboratory/mutation-error"
import { UserAvatar } from "@/components/user-avatar"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { useLabAccess } from "@/hooks/use-laboratory-access"
import { useSession } from "@/hooks/use-session"
import { canUseReportMessages } from "@/lib/permissions"
import { ReportThread } from "@/components/prontuario/report-thread"
import { RequesterStatus } from "@/components/prontuario/requester-status"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"

/** Valida o arquivo antes de enviar (a API confere de novo e apaga o que recusa). */
function checkPdf(file: File | null): string | null {
  if (file === null) return "Escolha o arquivo PDF do laudo."
  if (file.type !== "application/pdf") return "O arquivo precisa ser um PDF."
  if (file.size > LAB_MAX_PDF_BYTES) return "O PDF passa de 20 MB. Envie um arquivo menor."
  return null
}

function PdfField({
  id,
  onChange,
  error,
}: {
  id: string
  onChange: (file: File | null) => void
  error: string | null
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <Field data-invalid={error !== null}>
      <FieldLabel htmlFor={id}>Arquivo do laudo (PDF, até 20 MB)</FieldLabel>
      <Input
        id={id}
        ref={ref}
        type="file"
        accept="application/pdf"
        aria-invalid={error !== null}
        onChange={(event) => onChange(event.target.files?.[0] ?? null)}
      />
      {error === null ? null : <FieldDescription className="text-destructive">{error}</FieldDescription>}
    </Field>
  )
}

const REPORT_STEPS = ["Enviado", "Conferência", "Liberado ao médico"]

/** Em que etapa o laudo está: deixa claro que quem envia e quem confere são passos diferentes. */
function ReportSteps({ situation }: { situation: Exclude<LabReportSituation, "SUBSTITUIDO"> }) {
  const current = situation === "LIBERADO" ? REPORT_STEPS.length : 1
  const rejected = situation === "DEVOLVIDO"

  return (
    <ol className="flex flex-wrap items-center gap-1.5 text-xs">
      {REPORT_STEPS.map((step, index) => (
        <Fragment key={step}>
          {index === 0 ? null : <ChevronRightIcon className="size-3.5 text-muted-foreground" aria-hidden />}
          <li
            aria-current={index === current ? "step" : undefined}
            className={cn(
              "flex items-center gap-1 text-muted-foreground",
              index === current && "font-semibold text-foreground",
              index === current && rejected && "text-destructive"
            )}
          >
            {index < current ? <CheckIcon className="size-3.5" aria-hidden /> : null}
            {index === current && rejected ? <CircleXIcon className="size-3.5" aria-hidden /> : null}
            {index === current && rejected ? "Recusado na conferência" : step}
          </li>
        </Fragment>
      ))}
    </ol>
  )
}

function RejectDialog({
  report,
  open,
  onOpenChange,
}: {
  report: LabReportItem
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [reason, setReason] = useState("")
  const reject = useRejectLabReport()
  const onConflict = useReloadOnConflict()

  const close = () => {
    reject.reset()
    setReason("")
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Recusar e pedir correção</DialogTitle>
          <DialogDescription>
            O médico não verá esta versão. Será preciso enviar um novo PDF. A justificativa fica registrada.
          </DialogDescription>
        </DialogHeader>
        <MutationError error={reject.error} title="Não foi possível recusar" />
        <Field>
          <FieldLabel htmlFor={`lab-devolver-${report.id}`}>O que precisa ser corrigido</FieldLabel>
          <Textarea
            id={`lab-devolver-${report.id}`}
            rows={3}
            maxLength={LAB_MAX_REASON_LENGTH}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
        <DialogFooter>
          <DialogClose
            render={
              <Button variant="outline" onClick={close}>
                Cancelar
              </Button>
            }
          />
          <Button
            variant="destructive"
            disabled={reject.isPending || reason.trim() === ""}
            onClick={() =>
              reject.mutate(
                { id: report.id, reason: reason.trim() },
                {
                  onSuccess: () => {
                    toast.add({ title: "Laudo recusado" })
                    close()
                  },
                  onError: onConflict,
                }
              )
            }
          >
            {reject.isPending ? <Spinner data-icon="inline-start" /> : <CircleXIcon data-icon="inline-start" />}
            Recusar laudo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function CorrectDialog({
  order,
  report,
  open,
  onOpenChange,
}: {
  order: LabOrderDetail
  report: LabReportItem
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [reason, setReason] = useState("")
  const [notes, setNotes] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const correct = useCorrectLabReport()
  const onConflict = useReloadOnConflict()
  const fileError = submitted ? checkPdf(file) : null

  const close = () => {
    correct.reset()
    setReason("")
    setNotes("")
    setFile(null)
    setSubmitted(false)
    onOpenChange(false)
  }

  const submit = () => {
    setSubmitted(true)
    if (checkPdf(file) !== null || reason.trim() === "" || file === null) return
    correct.mutate(
      {
        orderId: order.id,
        previous: report.id,
        reason: reason.trim(),
        notes: notes.trim() === "" ? null : notes.trim(),
        file,
      },
      {
        onSuccess: () => {
          toast.add({ title: "Retificação enviada", description: "A nova versão vale quando for liberada." })
          close()
        },
        onError: onConflict,
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Retificar laudo (versão {report.version + 1})</DialogTitle>
          <DialogDescription>A nova versão só substitui a atual depois de conferida e liberada.</DialogDescription>
        </DialogHeader>
        <MutationError error={correct.error} title="Não foi possível enviar a retificação" />
        <Field data-invalid={submitted && reason.trim() === ""}>
          <FieldLabel htmlFor={`lab-retificar-${report.id}`}>Motivo da retificação</FieldLabel>
          <Textarea
            id={`lab-retificar-${report.id}`}
            rows={2}
            maxLength={LAB_MAX_REASON_LENGTH}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
        <PdfField id={`lab-retificar-pdf-${report.id}`} onChange={setFile} error={fileError} />
        <Field>
          <FieldLabel htmlFor={`lab-retificar-obs-${report.id}`}>Observação</FieldLabel>
          <Textarea
            id={`lab-retificar-obs-${report.id}`}
            rows={2}
            maxLength={MAX_TEXT_LENGTH}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
          <FieldDescription>Opcional.</FieldDescription>
        </Field>
        <DialogFooter>
          <DialogClose
            render={
              <Button variant="outline" onClick={close}>
                Cancelar
              </Button>
            }
          />
          <Button disabled={correct.isPending} onClick={submit}>
            {correct.isPending ? <Spinner data-icon="inline-start" /> : <UploadIcon data-icon="inline-start" />}
            Enviar retificação
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ReportCard({
  order,
  report,
  checked,
  onChecked,
  onResend,
}: {
  order: LabOrderDetail
  report: LabReportItem
  checked: boolean
  onChecked: (id: string) => void
  /** Só num laudo recusado cujos exames ainda esperam um novo PDF. */
  onResend?: () => void
}) {
  const open = useOpenLabReport()
  const release = useReleaseLabReport()
  const { release: canRelease, reports: showRequester } = useLabAccess()
  const { claims } = useSession()
  const onConflict = useReloadOnConflict()
  const [rejecting, setRejecting] = useState(false)
  const [correcting, setCorrecting] = useState(false)
  const [talking, setTalking] = useState(false)
  const canTalk = claims !== null && canUseReportMessages(claims.role) && report.released_at !== null
  const situation = reportSituation(report)
  const names = report.exam_ids.map(
    (id) => order.selections.find((selection) => selection.exam_id === id)?.name ?? "Exame removido"
  )

  return (
    <li className="flex flex-col gap-2 rounded-lg border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">Versão {report.version}</span>
        <Badge variant={LAB_REPORT_SITUATION_BADGE[situation]}>{LAB_REPORT_SITUATION_LABEL[situation]}</Badge>
        <span className="text-[0.8125rem] text-muted-foreground tabular-nums">
          Confirmado em {formatInstant(report.confirmed_at)}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {names.map((name) => (
          <Badge key={name} variant="outline">
            {name}
          </Badge>
        ))}
      </div>
      {report.author_name ? (
        <div className="flex items-center gap-2">
          <UserAvatar name={report.author_name} src={report.author_avatar_url} size="sm" />
          <p className="text-sm text-muted-foreground">Enviado por {report.author_name}.</p>
        </div>
      ) : null}
      {situation === "SUBSTITUIDO" ? null : <ReportSteps situation={situation} />}
      {situation === "AGUARDANDO_REVISAO" ? (
        <p className="text-sm text-muted-foreground">
          {canRelease
            ? "Abra o PDF e confira. Ao liberar, o resultado fica disponível ao médico."
            : "Aguardando conferência do bioquímico, biomédico ou coordenador do laboratório."}
        </p>
      ) : null}
      {report.released_at === null ? null : (
        <p className="text-sm text-muted-foreground">
          Liberado por {report.released_name ?? "—"} em {formatInstant(report.released_at)}.
        </p>
      )}
      {showRequester && report.released_at !== null ? (
        <RequesterStatus
          readAt={report.requester_read_at ?? null}
          readName={report.requester_read_name ?? null}
          analyzedAt={report.requester_analyzed_at ?? null}
        />
      ) : null}
      {report.correction_reason === null ? null : (
        <p className="text-sm">Motivo da retificação: {report.correction_reason}</p>
      )}
      {situation === "DEVOLVIDO" ? (
        <Alert variant="destructive">
          <CircleXIcon />
          <AlertTitle>Laudo recusado: o médico não vê esta versão</AlertTitle>
          <AlertDescription>
            <p>{report.rejection_reason}</p>
            {report.rejected_name ? <p>Recusado por {report.rejected_name}.</p> : null}
            {onResend === undefined ? null : (
              <Button size="sm" variant="outline" className="mt-2" onClick={onResend}>
                <UploadIcon data-icon="inline-start" />
                Enviar PDF corrigido
              </Button>
            )}
          </AlertDescription>
        </Alert>
      ) : null}
      {report.notes === null ? null : <p className="text-sm text-muted-foreground">Observação: {report.notes}</p>}

      <MutationError error={open.error ?? release.error} title="Não foi possível concluir" />

      <div className="flex flex-wrap gap-2">
        {situation === "SUBSTITUIDO" ? null : (
          <Button
            size="sm"
            variant="outline"
            disabled={open.isPending}
            onClick={() => open.mutate(report.id, { onSuccess: () => onChecked(report.id), onError: onConflict })}
          >
            {open.isPending ? <Spinner data-icon="inline-start" /> : <FileSearchIcon data-icon="inline-start" />}
            {situation === "AGUARDANDO_REVISAO" ? "Abrir PDF e conferir" : "Abrir PDF"}
          </Button>
        )}
        {canRelease && situation === "AGUARDANDO_REVISAO" ? (
          <>
            <Button
              size="sm"
              disabled={!checked || release.isPending}
              title={checked ? undefined : "Abra o PDF e confira o conteúdo antes de liberar"}
              onClick={() =>
                release.mutate(report.id, {
                  onSuccess: () => toast.add({ title: "Laudo liberado" }),
                  onError: onConflict,
                })
              }
            >
              {release.isPending ? <Spinner data-icon="inline-start" /> : <FileCheckIcon data-icon="inline-start" />}
              Liberar laudo
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto"
              disabled={!checked || release.isPending}
              title={checked ? undefined : "Abra o PDF e confira o conteúdo antes de recusar"}
              onClick={() => setRejecting(true)}
            >
              <CircleXIcon data-icon="inline-start" />
              Recusar e pedir correção
            </Button>
          </>
        ) : null}
        {canRelease && situation === "LIBERADO" ? (
          <Button size="sm" variant="outline" onClick={() => setCorrecting(true)}>
            <PencilLineIcon data-icon="inline-start" />
            Retificar
          </Button>
        ) : null}
        {canTalk ? (
          <Button size="sm" variant="outline" aria-expanded={talking} onClick={() => setTalking(!talking)}>
            <MessageSquareIcon data-icon="inline-start" />
            Conversa com o médico
          </Button>
        ) : null}
      </div>

      {canTalk && talking ? <ReportThread side="LABORATORIO" reportId={report.id} /> : null}

      <RejectDialog report={report} open={rejecting} onOpenChange={setRejecting} />
      <CorrectDialog order={order} report={report} open={correcting} onOpenChange={setCorrecting} />
    </li>
  )
}

function SendReportForm({
  order,
  pendingExamIds,
  initialExams,
}: {
  order: LabOrderDetail
  pendingExamIds: string[]
  /** Exames já marcados quando é o reenvio de um laudo recusado. */
  initialExams: string[]
}) {
  const [exams, setExams] = useState<string[]>(initialExams)
  const section = useRef<HTMLElement>(null)
  const [notes, setNotes] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [fileKey, setFileKey] = useState(0)
  const [submitted, setSubmitted] = useState(false)
  const send = useSendLabReport()
  const onConflict = useReloadOnConflict()
  const fileError = submitted ? checkPdf(file) : null
  const noExams = submitted && exams.length === 0

  useEffect(() => {
    if (initialExams.length > 0) section.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })
  }, [initialExams])

  const submit = () => {
    setSubmitted(true)
    if (checkPdf(file) !== null || exams.length === 0 || file === null) return
    send.mutate(
      { orderId: order.id, exams, notes: notes.trim() === "" ? null : notes.trim(), file },
      {
        onSuccess: () => {
          toast.add({ title: "Laudo enviado", description: "Agora ele aguarda a conferência de quem vai liberar." })
          setExams([])
          setNotes("")
          setFile(null)
          setFileKey((key) => key + 1)
          setSubmitted(false)
        },
        onError: onConflict,
      }
    )
  }

  return (
    <section ref={section} className="flex flex-col gap-3 rounded-lg border p-3">
      <h3 className="text-sm font-medium">Enviar laudo</h3>
      <MutationError error={send.error} title="Não foi possível enviar o laudo" />
      <Field data-invalid={noExams}>
        <FieldLabel>Exames cobertos por este PDF</FieldLabel>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {order.selections
            .filter((selection) => pendingExamIds.includes(selection.exam_id))
            .map((selection) => (
              <label key={selection.exam_id} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={exams.includes(selection.exam_id)}
                  onCheckedChange={(checked) =>
                    setExams(checked ? [...exams, selection.exam_id] : exams.filter((id) => id !== selection.exam_id))
                  }
                />
                {selection.name}
              </label>
            ))}
        </div>
        {noExams ? (
          <FieldDescription className="text-destructive">Selecione ao menos um exame.</FieldDescription>
        ) : null}
      </Field>
      <PdfField key={fileKey} id="lab-laudo-pdf" onChange={setFile} error={fileError} />
      <Field>
        <FieldLabel htmlFor="lab-laudo-obs">Observação</FieldLabel>
        <Textarea
          id="lab-laudo-obs"
          rows={2}
          maxLength={MAX_TEXT_LENGTH}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
        <FieldDescription>Opcional.</FieldDescription>
      </Field>
      <div>
        <Button size="sm" disabled={send.isPending} onClick={submit}>
          {send.isPending ? <Spinner data-icon="inline-start" /> : <UploadIcon data-icon="inline-start" />}
          Enviar laudo
        </Button>
      </div>
    </section>
  )
}

/**
 * Laudos de um pedido, passo a passo: enviar o PDF (envio + confirmação), conferir o conteúdo (abre o PDF, calcula o
 * SHA-256 e avisa a API), liberar ou recusar (só depois de abrir o PDF), e retificar um laudo já liberado (versão nova, que só substitui a atual
 * quando liberada). Nada aqui abre o PDF sem clique.
 */
export function OrderReportsPanel({ order }: { order: LabOrderDetail }) {
  const { data: reports, isPending, error } = useLabReports(order.id)
  const [checked, setChecked] = useState<string[]>([])

  // `key` remonta o formulário a cada pedido de reenvio, já com os exames marcados.
  const [resend, setResend] = useState<{ key: number; exams: string[] }>({ key: 0, exams: [] })

  const blocked = order.state === "CANCELADO" || order.state === "AUSENTE"
  const covered = new Set(
    (reports ?? [])
      .filter((report) => report.rejected_at === null && report.superseded_at === null)
      .flatMap((report) => report.exam_ids)
  )
  const pendingExamIds = order.selections.map((selection) => selection.exam_id).filter((id) => !covered.has(id))

  return (
    <div className="flex flex-col gap-4">
      {error === null ? null : (
        <Alert variant="destructive">
          <AlertTitle>Não foi possível carregar os laudos</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}
      {isPending ? <Skeleton className="h-24 w-full" /> : null}

      {reports === undefined || reports.length === 0 ? (
        isPending ? null : (
          <p className="text-sm text-muted-foreground">Nenhum laudo enviado ainda.</p>
        )
      ) : (
        <ul className="flex flex-col gap-3">
          {reports.map((report) => {
            const resendable = report.exam_ids.filter((id) => pendingExamIds.includes(id))
            return (
              <ReportCard
                key={report.id}
                order={order}
                report={report}
                checked={checked.includes(report.id)}
                onChecked={(id) => setChecked((current) => [...current, id])}
                onResend={
                  blocked || report.rejected_at === null || resendable.length === 0
                    ? undefined
                    : () => setResend((current) => ({ key: current.key + 1, exams: resendable }))
                }
              />
            )
          })}
        </ul>
      )}

      {blocked ? (
        <p className="text-sm text-muted-foreground">
          Pedido cancelado ou ausente não aceita laudo. Reabra o pedido para enviar.
        </p>
      ) : pendingExamIds.length > 0 ? (
        <SendReportForm key={resend.key} order={order} pendingExamIds={pendingExamIds} initialExams={resend.exams} />
      ) : reports !== undefined ? (
        <p className="text-sm text-muted-foreground">
          Todos os exames do pedido já têm laudo vigente. Para corrigir, use Retificar.
        </p>
      ) : null}
    </div>
  )
}
