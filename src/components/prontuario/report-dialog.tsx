import { useEffect, useRef, useState } from "react"
import { CheckCheckIcon, SaveIcon } from "lucide-react"

import { codeOrNumber } from "@/lib/code"
import { markDoctorReportLoaded, openDoctorReport, type LabReportQueueItem } from "@/api/prontuario"
import { useAnalysis, useConcludeAnalysis, useInvalidateProntuario, useSaveAnalysisDraft } from "@/hooks/use-prontuario"
import { sha256Hex } from "@/lib/laboratory"
import { formatProntuarioInstant, PRONTUARIO_MAX_TEXT } from "@/lib/prontuario"
import { canUseReportMessages } from "@/lib/permissions"
import { useSession } from "@/hooks/use-session"
import { ReportThread } from "@/components/prontuario/report-thread"
import { ConfirmButton, ErrorAlert } from "@/components/prontuario/shared"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"

type Preview = { url: string; digest: string }

/**
 * Abre o laudo: link (`open`) → baixa → mostra a prévia → só com ela na tela registra a primeira leitura
 * (`loaded`, com o SHA-256 do arquivo recebido).
 */
function ReportPreview({ reportId, onLoaded }: { reportId: string; onLoaded: () => void }) {
  const invalidate = useInvalidateProntuario()
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const registered = useRef(false)

  useEffect(() => {
    let cancelled = false
    let objectUrl: string | null = null

    async function open() {
      const { url } = await openDoctorReport(reportId)
      const response = await fetch(url)
      if (!response.ok) throw new Error("Não foi possível abrir o PDF do laudo.")
      const bytes = await response.arrayBuffer()
      const digest = await sha256Hex(bytes)
      if (cancelled) return
      objectUrl = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }))
      setPreview({ url: objectUrl, digest })
    }

    open().catch((cause: unknown) => {
      if (!cancelled) setError(cause instanceof Error ? cause : new Error("Não foi possível abrir o PDF do laudo."))
    })

    return () => {
      cancelled = true
      if (objectUrl !== null) URL.revokeObjectURL(objectUrl)
    }
  }, [reportId])

  const register = async (digest: string) => {
    if (registered.current) return
    registered.current = true
    try {
      await markDoctorReportLoaded({ id: reportId, digest })
      onLoaded()
      await invalidate()
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error("Não foi possível registrar a leitura."))
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <ErrorAlert error={error} title="Não foi possível abrir o laudo" />
      {preview === null ? (
        error === null ? (
          <Skeleton className="h-[60vh] w-full" />
        ) : null
      ) : (
        <iframe
          title="Prévia do laudo"
          src={preview.url}
          className="h-[60vh] w-full rounded-lg border"
          onLoad={() => void register(preview.digest)}
        />
      )}
    </div>
  )
}

function AnalysisForm({ reportId, loaded }: { reportId: string; loaded: boolean }) {
  const analysis = useAnalysis(reportId, loaded)
  const saveDraft = useSaveAnalysisDraft()
  const conclude = useConcludeAnalysis()
  // `null` = ainda não editado: mostra o que veio da API.
  const [typed, setTyped] = useState<string | null>(null)
  const value = typed ?? analysis.data?.evaluation ?? ""
  const concluded = analysis.data?.status === "ANALISADO"
  const busy = saveDraft.isPending || conclude.isPending
  const ready = loaded && analysis.data !== undefined
  const payload = { id: reportId, evaluation: value.trim() === "" ? null : value.trim() }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <ErrorAlert error={analysis.error ?? saveDraft.error ?? conclude.error} />
      <Field data-disabled={!ready}>
        <FieldLabel htmlFor="prontuario-avaliacao">Avaliação do laudo</FieldLabel>
        <Textarea
          id="prontuario-avaliacao"
          rows={8}
          maxLength={PRONTUARIO_MAX_TEXT}
          disabled={!ready}
          readOnly={concluded}
          value={value}
          onChange={(event) => setTyped(event.target.value)}
        />
        <FieldDescription>
          {concluded
            ? `Analisado em ${formatProntuarioInstant(analysis.data?.concludedAt ?? null)}. Não pode mais ser alterado.`
            : loaded
              ? "Só você vê a sua análise."
              : "Disponível depois que o laudo aparecer na tela."}
        </FieldDescription>
      </Field>
      {concluded ? null : (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={!ready || busy}
            onClick={() => saveDraft.mutate(payload, { onSuccess: () => toast.add({ title: "Rascunho salvo" }) })}
          >
            {saveDraft.isPending ? <Spinner data-icon="inline-start" /> : <SaveIcon data-icon="inline-start" />}
            Salvar rascunho
          </Button>
          <ConfirmButton
            trigger={
              <Button disabled={!ready || busy}>
                {conclude.isPending ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <CheckCheckIcon data-icon="inline-start" />
                )}
                Marcar como analisado
              </Button>
            }
            title="Marcar como analisado?"
            description="Depois de concluída, a análise não pode mais ser alterada."
            action="Concluir análise"
            onConfirm={() => conclude.mutate(payload, { onSuccess: () => toast.add({ title: "Laudo analisado" }) })}
          />
        </div>
      )}
    </div>
  )
}

function ReportBody({ report }: { report: LabReportQueueItem }) {
  const [loaded, setLoaded] = useState(false)
  const { claims } = useSession()
  const canAsk = claims !== null && canUseReportMessages(claims.role)
  return (
    <div className="grid gap-4 *:min-w-0 lg:grid-cols-[3fr_2fr]">
      <ReportPreview reportId={report.id} onLoaded={() => setLoaded(true)} />
      <div className="flex flex-col gap-4">
        <AnalysisForm reportId={report.id} loaded={loaded} />
        {canAsk ? <ReportThread side="MEDICO" reportId={report.id} /> : null}
      </div>
    </div>
  )
}

export function ReportDialog({ report, onClose }: { report: LabReportQueueItem | null; onClose: () => void }) {
  return (
    <Dialog open={report !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
        {report === null ? null : (
          <>
            <DialogHeader>
              <DialogTitle>
                Laudo da ficha {codeOrNumber(report.orderCode, report.orderNumber)} · {report.patient.name}
              </DialogTitle>
              <DialogDescription>
                Versão {report.version} · {report.exams.join(", ")} · liberado por {report.releasedBy ?? "—"} em{" "}
                {formatProntuarioInstant(report.releasedAt)}
              </DialogDescription>
            </DialogHeader>
            <ReportBody key={report.id} report={report} />
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
