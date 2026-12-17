import { useState } from "react"
import { CheckIcon, TriangleAlertIcon } from "lucide-react"

import type { DoseMutationResult, VaccinationDose } from "@/api/vaccination"
import { MAX_TEXT_LENGTH } from "@/lib/field-limits"
import { AGE_WINDOW_WARNING_LABEL, formatDay, MAX_VACCINATION_REASON_LENGTH, todayInFortaleza } from "@/lib/vaccination"
import { useApplyDose, useCorrectDoseApplication } from "@/hooks/use-vaccination"
import { ProfessionalSelect } from "@/components/vaccination/professional-select"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"

type FormValues = { appliedAt: string; professionalId: string; notes: string; reason: string }

function initialValues(dose: VaccinationDose, mode: "apply" | "correct"): FormValues {
  return {
    appliedAt: mode === "correct" && dose.appliedAt !== null ? dose.appliedAt.slice(0, 10) : todayInFortaleza(),
    professionalId: mode === "correct" ? (dose.professional?.id ?? "") : "",
    notes: mode === "correct" ? (dose.notes ?? "") : "",
    reason: "",
  }
}

/**
 * Registro de aplicação (`POST /doses/:id/apply`) e, em `mode="correct"`, correção de uma aplicação
 * já registrada (`PATCH /doses/:id/application`, só `SECRETARIO`/`DIRETOR`/`COORDENADOR`/`DEV`, com
 * motivo obrigatório). Aplicar fora de ordem é permitido; a data não pode ser futura.
 * `ageWindowWarning` na resposta é só um alerta — o registro já foi aceito.
 */
export function DoseApplyDialog({
  dose,
  childName,
  birthDate,
  mode = "apply",
  onOpenChange,
  onDone,
}: {
  dose: VaccinationDose | null
  childName: string
  birthDate: string
  mode?: "apply" | "correct"
  onOpenChange: (open: boolean) => void
  /** Recebe a resposta da API — `conclusionPending: true` abre o aviso de conclusão. */
  onDone: (result: DoseMutationResult) => void
}) {
  const [values, setValues] = useState<FormValues | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const apply = useApplyDose()
  const correct = useCorrectDoseApplication()
  const saving = apply.isPending || correct.isPending
  const error = apply.error ?? correct.error
  const correcting = mode === "correct"

  const current = values ?? (dose === null ? null : initialValues(dose, mode))

  const close = () => {
    apply.reset()
    correct.reset()
    setValues(null)
    setSubmitted(false)
    onOpenChange(false)
  }

  if (dose === null || current === null) {
    return <Dialog open={false} onOpenChange={() => undefined} />
  }

  const today = todayInFortaleza()
  const errors = {
    appliedAt:
      current.appliedAt === ""
        ? "Informe a data da aplicação."
        : current.appliedAt > today
          ? "A data da aplicação não pode ser futura."
          : current.appliedAt < birthDate
            ? "A data não pode ser anterior ao nascimento."
            : undefined,
    professionalId: current.professionalId === "" ? "Selecione o profissional." : undefined,
    reason: correcting && current.reason.trim() === "" ? "Informe o motivo da correção." : undefined,
  }
  const visibleErrors: Partial<typeof errors> = submitted ? errors : {}

  const patch = (partial: Partial<FormValues>) => setValues({ ...current, ...partial })

  const finish = (result: DoseMutationResult) => {
    const warning = result.dose.ageWindowWarning
    toast.add({
      title: correcting ? "Aplicação corrigida" : "Aplicação registrada",
      description:
        warning === null
          ? `${result.dose.vaccine.name} — ${result.dose.doseLabel}, de ${childName}.`
          : AGE_WINDOW_WARNING_LABEL[warning],
    })
    onDone(result)
    close()
  }

  const submit = () => {
    setSubmitted(true)
    if (errors.appliedAt !== undefined || errors.professionalId !== undefined || errors.reason !== undefined) {
      return
    }
    const notes = current.notes.trim() === "" ? null : current.notes.trim()

    if (correcting) {
      correct.mutate(
        {
          id: dose.id,
          payload: {
            reason: current.reason.trim(),
            applied_at: current.appliedAt,
            professional_id: current.professionalId,
            notes,
          },
        },
        { onSuccess: finish }
      )
      return
    }

    apply.mutate(
      { id: dose.id, payload: { applied_at: current.appliedAt, professional_id: current.professionalId, notes } },
      { onSuccess: finish }
    )
  }

  return (
    <Dialog open onOpenChange={(open) => (open ? null : close())}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{correcting ? "Corrigir aplicação" : "Registrar aplicação"}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          {error === null ? null : (
            <Alert variant="destructive">
              <AlertTitle>Não foi possível salvar</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          )}

          {/* Preenchimento automático: o que o profissional está confirmando. */}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border bg-muted/40 p-3 text-sm">
            <div className="col-span-2 flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">Criança</dt>
              <dd className="font-semibold">{childName}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">Vacina</dt>
              <dd className="font-medium">
                {dose.vaccine.name} <span className="font-normal text-muted-foreground">· {dose.doseLabel}</span>
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">Data prevista</dt>
              <dd className="tabular-nums">{formatDay(dose.scheduledDate)}</dd>
            </div>
          </dl>

          <FieldGroup className="gap-4">
            <Field data-invalid={visibleErrors.appliedAt !== undefined}>
              <FieldLabel htmlFor="aplicacao-data">Data da aplicação</FieldLabel>
              <Input
                id="aplicacao-data"
                type="date"
                max={today}
                min={birthDate}
                aria-invalid={visibleErrors.appliedAt !== undefined}
                value={current.appliedAt}
                onChange={(event) => patch({ appliedAt: event.target.value })}
              />
              {visibleErrors.appliedAt === undefined ? null : (
                <FieldDescription className="text-destructive">{visibleErrors.appliedAt}</FieldDescription>
              )}
            </Field>

            <ProfessionalSelect
              id="aplicacao-profissional"
              value={current.professionalId}
              keep={dose.professional}
              invalid={visibleErrors.professionalId !== undefined}
              error={visibleErrors.professionalId}
              onValueChange={(professionalId) => patch({ professionalId })}
            />

            <Field>
              <FieldLabel htmlFor="aplicacao-observacoes">Observações</FieldLabel>
              <Textarea
                id="aplicacao-observacoes"
                rows={2}
                maxLength={MAX_TEXT_LENGTH}
                value={current.notes}
                onChange={(event) => patch({ notes: event.target.value })}
              />
              <FieldDescription>Opcional.</FieldDescription>
            </Field>

            {correcting ? (
              <Field data-invalid={visibleErrors.reason !== undefined}>
                <FieldLabel htmlFor="aplicacao-motivo">Motivo da correção</FieldLabel>
                <Textarea
                  id="aplicacao-motivo"
                  rows={2}
                  maxLength={MAX_VACCINATION_REASON_LENGTH}
                  aria-invalid={visibleErrors.reason !== undefined}
                  value={current.reason}
                  onChange={(event) => patch({ reason: event.target.value })}
                />
                <FieldDescription className={visibleErrors.reason === undefined ? undefined : "text-destructive"}>
                  {visibleErrors.reason ?? "Obrigatório. Fica registrado no histórico da dose."}
                </FieldDescription>
              </Field>
            ) : null}
          </FieldGroup>

          {correcting ? null : (
            <Alert>
              <TriangleAlertIcon />
              <AlertDescription>
                Pode registrar fora de ordem. Depois de salva, só quem tem perfil de gestão corrige a aplicação.
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <DialogClose
            render={
              <Button variant="outline" onClick={close} disabled={saving}>
                Cancelar
              </Button>
            }
          />
          <Button onClick={submit} disabled={saving}>
            {saving ? <Spinner data-icon="inline-start" /> : <CheckIcon data-icon="inline-start" />}
            {correcting ? "Salvar correção" : "Confirmar aplicação"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
