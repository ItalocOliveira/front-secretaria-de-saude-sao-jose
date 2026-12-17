import { useState } from "react"
import { CalendarCheckIcon, CalendarXIcon } from "lucide-react"

import type { VaccinationDose } from "@/api/vaccination"
import { formatDay, todayInFortaleza } from "@/lib/vaccination"
import { useCancelDoseSchedule, useScheduleDose } from "@/hooks/use-vaccination"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"

/**
 * Agenda, reagenda ou cancela o agendamento de uma dose ainda não aplicada. A data não pode ser
 * passada (a API responde `400`); a situação é recalculada pela API. Cada ação vai para o histórico.
 */
export function DoseScheduleDialog({
  dose,
  childName,
  onOpenChange,
}: {
  dose: VaccinationDose | null
  childName: string
  onOpenChange: (open: boolean) => void
}) {
  const [values, setValues] = useState<{ date: string; time: string } | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const schedule = useScheduleDose()
  const cancel = useCancelDoseSchedule()
  const busy = schedule.isPending || cancel.isPending
  const error = schedule.error ?? cancel.error

  const close = () => {
    schedule.reset()
    cancel.reset()
    setValues(null)
    setSubmitted(false)
    onOpenChange(false)
  }

  if (dose === null) {
    return <Dialog open={false} onOpenChange={() => undefined} />
  }

  const current = values ?? { date: dose.scheduledDate ?? "", time: dose.scheduledTime ?? "" }
  const today = todayInFortaleza()
  const rescheduling = dose.scheduledDate !== null
  const dateError =
    current.date === "" ? "Informe a data." : current.date < today ? "A data não pode ser anterior a hoje." : undefined

  const submit = () => {
    setSubmitted(true)
    if (dateError !== undefined) {
      return
    }
    schedule.mutate(
      {
        id: dose.id,
        payload: { scheduled_date: current.date, scheduled_time: current.time === "" ? null : current.time },
      },
      {
        onSuccess: () => {
          toast.add({
            title: rescheduling ? "Dose reagendada" : "Dose agendada",
            description: `${dose.vaccine.name} de ${childName} em ${formatDay(current.date)}.`,
          })
          close()
        },
      }
    )
  }

  const cancelSchedule = () =>
    cancel.mutate(dose.id, {
      onSuccess: () => {
        toast.add({ title: "Agendamento cancelado", description: `${dose.vaccine.name} de ${childName}.` })
        close()
      },
    })

  return (
    <Dialog open onOpenChange={(open) => (open ? null : close())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{rescheduling ? "Reagendar dose" : "Agendar dose"}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          {error === null ? null : (
            <Alert variant="destructive">
              <AlertTitle>Não foi possível salvar</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          )}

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
              <dt className="text-xs text-muted-foreground">Data recomendada</dt>
              <dd className="tabular-nums">{formatDay(dose.recommendedDate)}</dd>
            </div>
          </dl>

          <FieldGroup className="grid grid-cols-2 gap-4">
            <Field data-invalid={submitted && dateError !== undefined}>
              <FieldLabel htmlFor="agendar-data">Data prevista</FieldLabel>
              <Input
                id="agendar-data"
                type="date"
                min={today}
                aria-invalid={submitted && dateError !== undefined}
                value={current.date}
                onChange={(event) => setValues({ ...current, date: event.target.value })}
              />
              {submitted && dateError !== undefined ? (
                <FieldDescription className="text-destructive">{dateError}</FieldDescription>
              ) : null}
            </Field>
            <Field>
              <FieldLabel htmlFor="agendar-horario">Horário</FieldLabel>
              <Input
                id="agendar-horario"
                type="time"
                value={current.time}
                onChange={(event) => setValues({ ...current, time: event.target.value })}
              />
              <FieldDescription>Opcional.</FieldDescription>
            </Field>
          </FieldGroup>

          <p className="text-[0.8125rem] text-muted-foreground">
            O dia agendado ainda conta como Pendente; vira Atrasada a partir do dia seguinte. O histórico dos
            agendamentos anteriores é preservado.
          </p>
        </div>

        <DialogFooter className="sm:justify-between">
          {rescheduling ? (
            <Button variant="outline" onClick={cancelSchedule} disabled={busy}>
              {cancel.isPending ? <Spinner data-icon="inline-start" /> : <CalendarXIcon data-icon="inline-start" />}
              Cancelar agendamento
            </Button>
          ) : (
            <span />
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <DialogClose
              render={
                <Button variant="outline" onClick={close} disabled={busy}>
                  Fechar
                </Button>
              }
            />
            <Button onClick={submit} disabled={busy}>
              {schedule.isPending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <CalendarCheckIcon data-icon="inline-start" />
              )}
              {rescheduling ? "Reagendar" : "Agendar"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
