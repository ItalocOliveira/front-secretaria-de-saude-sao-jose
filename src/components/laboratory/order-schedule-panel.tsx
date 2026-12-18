import { useState } from "react"
import { CalendarCheckIcon } from "lucide-react"

import type { LabOrderDetail } from "@/api/laboratory"
import { LAB_LOCATION_LABEL, LAB_MAX_REASON_LENGTH, formatInstant, formatSlot } from "@/lib/laboratory"
import { useBookLabOrder, useLabSlots, useOverbookLabOrder, useReloadOnConflict } from "@/hooks/use-laboratory"
import { SlotPicker } from "@/components/laboratory/slot-picker"
import { MutationError } from "@/components/laboratory/mutation-error"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { useLabAccess } from "@/hooks/use-laboratory-access"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"

/**
 * Agenda de uma ficha: horário atual, histórico de agendamentos e (re)agendamento. Horário lotado só aceita **encaixe**,
 * com justificativa obrigatória (que aparece no histórico). `previousSlotId` é o horário que o painel leu: a API
 * detecta se a agenda mudou nesse meio-tempo (`409`).
 */
export function OrderSchedulePanel({ order }: { order: LabOrderDetail }) {
  const slots = useLabSlots()
  const book = useBookLabOrder()
  const overbook = useOverbookLabOrder()
  const { overbook: canOverbook } = useLabAccess()
  const onConflict = useReloadOnConflict()
  const [slotId, setSlotId] = useState("")
  const [reason, setReason] = useState("")

  const open = order.state === "ABERTO"
  const candidates = (slots.data ?? []).filter(
    (slot) => slot.location === order.location && !slot.blocked && slot.id !== order.slot?.id
  )
  const chosen = candidates.find((slot) => slot.id === slotId)
  const full = chosen !== undefined && chosen.remaining <= 0
  const pending = book.isPending || overbook.isPending

  const done = (message: string) => {
    toast.add({ title: message })
    setSlotId("")
    setReason("")
  }

  const submit = () => {
    if (chosen === undefined) return
    const base = { orderId: order.id, slotId: chosen.id, previousSlotId: order.slot?.id ?? null }
    if (full) {
      overbook.mutate(
        { ...base, reason: reason.trim() },
        { onSuccess: () => done("Encaixe autorizado"), onError: onConflict }
      )
    } else {
      book.mutate(base, { onSuccess: () => done("Horário agendado"), onError: onConflict })
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-1">
        <h3 className="text-sm font-medium">Horário atual</h3>
        <p className="text-sm">
          {order.slot === null ? (
            <span className="text-muted-foreground">Sem horário — aguardando agendamento.</span>
          ) : (
            <>
              {formatSlot(order.slot.starts_at)} · {LAB_LOCATION_LABEL[order.location]}
            </>
          )}
        </p>
      </section>

      {open ? (
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-medium">{order.slot === null ? "Agendar" : "Reagendar"}</h3>
          <MutationError error={book.error ?? overbook.error} title="Não foi possível agendar" />
          <Field>
            <FieldLabel htmlFor="lab-agendar-horario">Horário</FieldLabel>
            <SlotPicker
              id="lab-agendar-horario"
              slots={candidates}
              value={slotId}
              onChange={setSlotId}
              allowFull={canOverbook}
            />
            <FieldDescription>Só horários futuros, não bloqueados e do mesmo local da ficha.</FieldDescription>
          </Field>

          {full ? (
            <>
              <Alert>
                <AlertTitle>Horário lotado</AlertTitle>
                <AlertDescription>
                  Só é possível com encaixe. Quem autorizou e a justificativa ficam no histórico da ficha.
                </AlertDescription>
              </Alert>
              <Field>
                <FieldLabel htmlFor="lab-encaixe-motivo">Justificativa do encaixe</FieldLabel>
                <Textarea
                  id="lab-encaixe-motivo"
                  rows={2}
                  maxLength={LAB_MAX_REASON_LENGTH}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </Field>
            </>
          ) : null}

          <div>
            <Button
              size="sm"
              disabled={pending || chosen === undefined || (full && reason.trim() === "")}
              onClick={submit}
            >
              {pending ? <Spinner data-icon="inline-start" /> : <CalendarCheckIcon data-icon="inline-start" />}
              {full ? "Autorizar encaixe" : order.slot === null ? "Agendar" : "Reagendar"}
            </Button>
          </div>
        </section>
      ) : (
        <p className="text-sm text-muted-foreground">
          Só pedidos abertos podem ser agendados. Reabra o pedido para mudar o horário.
        </p>
      )}

      {order.history.length === 0 ? null : (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Histórico de agendamentos</h3>
          <ul className="flex flex-col gap-2 text-sm">
            {order.history.map((entry, index) => (
              <li key={`${entry.created_at}-${index}`} className="flex flex-col rounded-lg border px-3 py-2">
                <span className="font-medium tabular-nums">
                  {formatSlot(entry.starts_at)}
                  {entry.previous_at === null ? "" : ` (antes: ${formatSlot(entry.previous_at)})`}
                </span>
                <span className="text-muted-foreground">
                  {formatInstant(entry.created_at)}
                  {entry.authorized_name === null ? "" : ` · encaixe autorizado por ${entry.authorized_name}`}
                </span>
                {entry.reason === null ? null : <span>Justificativa: {entry.reason}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
