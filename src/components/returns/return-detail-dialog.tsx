import { useState, type ReactNode } from "react"

import type { ReturnDetail, ReturnSide } from "@/api/returns"
import {
  useCancelReturn,
  useRegisterAttendance,
  useReturn,
  useScheduleReturn,
  useUpdateReturnAddress,
} from "@/hooks/use-returns"
import { dayInFortaleza, formatProntuarioInstant, todayInFortaleza } from "@/lib/prontuario"
import { addressValues, formatVisit, isVisitComplete, toVisit } from "@/lib/address"
import {
  RETURN_ACTION_LABEL,
  RETURN_MAX_NOTES,
  RETURN_MAX_UNIT,
  RETURN_STATUS_BADGE,
  RETURN_STATUS_LABEL,
  suggestedPeriod,
  returnPlace,
} from "@/lib/returns"
import { AddressFields } from "@/components/address-fields"
import { CopyValue } from "@/components/copy-value"
import { ConfirmButton, ErrorAlert, ListSkeleton } from "@/components/prontuario/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="wrap-break-word whitespace-pre-wrap">{children}</dd>
    </div>
  )
}

function ScheduleForm({ item }: { item: ReturnDetail }) {
  const [when, setWhen] = useState("")
  const [note, setNote] = useState("")
  const schedule = useScheduleReturn()
  const rescheduling = item.scheduledAt !== null

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        schedule.mutate(
          { id: item.id, scheduledAt: when, version: item.version, note: note.trim() || null },
          {
            onSuccess: () => {
              toast.add({ title: rescheduling ? "Retorno reagendado" : "Retorno agendado" })
              setWhen("")
              setNote("")
            },
          }
        )
      }}
    >
      <ErrorAlert error={schedule.error} />
      <FieldGroup className="gap-3">
        <Field>
          <FieldLabel htmlFor="retorno-horario">{rescheduling ? "Novo horário" : "Horário combinado"}</FieldLabel>
          <Input
            id="retorno-horario"
            type="datetime-local"
            required
            value={when}
            onChange={(event) => setWhen(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="retorno-observacao">Observação do contato</FieldLabel>
          <Input
            id="retorno-observacao"
            maxLength={RETURN_MAX_NOTES}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <FieldDescription>Opcional.</FieldDescription>
        </Field>
      </FieldGroup>
      <Button type="submit" className="self-start" disabled={when === "" || schedule.isPending}>
        {schedule.isPending ? <Spinner data-icon="inline-start" /> : null}
        {rescheduling ? "Reagendar" : "Agendar"}
      </Button>
    </form>
  )
}

function Attendance({ item }: { item: ReturnDetail }) {
  const attendance = useRegisterAttendance()
  const register = (attended: boolean) =>
    attendance.mutate(
      { id: item.id, attended, version: item.version },
      { onSuccess: () => toast.add({ title: attended ? "Comparecimento registrado" : "Ausência registrada" }) }
    )

  return (
    <div className="flex flex-col gap-2">
      <ErrorAlert error={attendance.error} />
      <div className="flex flex-wrap gap-2">
        <ConfirmButton
          trigger={<Button disabled={attendance.isPending}>Compareceu</Button>}
          title="Registrar comparecimento?"
          description="O retorno é encerrado como realizado."
          action="Registrar"
          onConfirm={() => register(true)}
        />
        <ConfirmButton
          trigger={
            <Button variant="outline" disabled={attendance.isPending}>
              Faltou
            </Button>
          }
          title="Registrar ausência?"
          description="O retorno fica como ausente e pode ser reagendado."
          action="Registrar"
          onConfirm={() => register(false)}
        />
      </div>
    </div>
  )
}

function PlaceForm({ item, side }: { item: ReturnDetail; side: ReturnSide }) {
  const [draft, setDraft] = useState<ReturnType<typeof addressValues> | null>(null)
  const [unit, setUnit] = useState("")
  const update = useUpdateReturnAddress(side)

  if (draft === null) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        onClick={() => {
          update.reset()
          setUnit(item.unit ?? "")
          setDraft(addressValues(item.location, item.visit))
        }}
      >
        Editar local
      </Button>
    )
  }

  const domicile = draft.location === "DOMICILIO"
  const incomplete = domicile ? !isVisitComplete(draft) : unit.trim() === ""

  return (
    <form
      className="flex flex-col gap-3 rounded-lg border p-3"
      onSubmit={(event) => {
        event.preventDefault()
        update.mutate(
          {
            id: item.id,
            location: draft.location,
            unit: domicile ? null : unit.trim(),
            visit: toVisit(draft),
            version: item.version,
          },
          {
            onSuccess: () => {
              toast.add({ title: "Local atualizado" })
              setDraft(null)
            },
          }
        )
      }}
    >
      <ErrorAlert error={update.error} />
      <AddressFields
        idPrefix="retorno-local"
        values={draft}
        onChange={(partial) => setDraft((current) => (current === null ? current : { ...current, ...partial }))}
      >
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="retorno-local-unidade">Unidade</FieldLabel>
          <Input
            id="retorno-local-unidade"
            maxLength={RETURN_MAX_UNIT}
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
          />
        </Field>
      </AddressFields>
      <div className="flex gap-2">
        <Button type="submit" disabled={incomplete || update.isPending}>
          {update.isPending ? <Spinner data-icon="inline-start" /> : null}
          Salvar local
        </Button>
        <Button type="button" variant="outline" onClick={() => setDraft(null)} disabled={update.isPending}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}

function CancelForm({ item, side }: { item: ReturnDetail; side: ReturnSide }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const cancel = useCancelReturn(side)

  if (!open) {
    return (
      <Button variant="ghost" className="self-start text-destructive" onClick={() => setOpen(true)}>
        Cancelar retorno
      </Button>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <ErrorAlert error={cancel.error} />
      <Field>
        <FieldLabel htmlFor="retorno-cancelamento">Motivo do cancelamento</FieldLabel>
        <Textarea
          id="retorno-cancelamento"
          maxLength={RETURN_MAX_NOTES}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </Field>
      <ConfirmButton
        trigger={
          <Button variant="destructive" className="self-start" disabled={reason.trim() === "" || cancel.isPending}>
            {cancel.isPending ? <Spinner data-icon="inline-start" /> : null}
            Confirmar cancelamento
          </Button>
        }
        title="Cancelar este retorno?"
        description="O cancelamento é definitivo e fica no histórico."
        action="Cancelar retorno"
        onConfirm={() =>
          cancel.mutate(
            { id: item.id, reason: reason.trim(), version: item.version },
            { onSuccess: () => toast.add({ title: "Retorno cancelado" }) }
          )
        }
      />
    </div>
  )
}

function Content({ id, side }: { id: string; side: ReturnSide }) {
  const { data: item, error } = useReturn(side, id)

  if (item === undefined) {
    return error === null ? <ListSkeleton /> : <ErrorAlert error={error} title="Não foi possível abrir o retorno" />
  }

  const open = item.status !== "REALIZADO" && item.status !== "CANCELADO"
  const canRegister =
    item.status === "AGENDADO" && item.scheduledAt !== null && dayInFortaleza(item.scheduledAt) <= todayInFortaleza()

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={RETURN_STATUS_BADGE[item.status]}>{RETURN_STATUS_LABEL[item.status]}</Badge>
        {item.scheduledAt === null ? null : <span>{formatProntuarioInstant(item.scheduledAt)}</span>}
      </div>

      <dl className="grid gap-3 sm:grid-cols-2">
        <Info label="Documento">
          {item.patient.document ? <CopyValue kind="Documento" value={item.patient.document} /> : "Não informado"}
        </Info>
        {side === "RECEPCAO" ? (
          <Info label="Telefone">
            {item.patient.phone ? <CopyValue kind="Telefone" value={item.patient.phone} /> : "Não informado"}
          </Info>
        ) : null}
        <Info label="Médico">{item.doctorName}</Info>
        <Info label="Local">
          {item.location === "DOMICILIO"
            ? `${returnPlace(item)}: ${item.visit ? formatVisit(item.visit) : (item.address ?? "—")}`
            : returnPlace(item)}
        </Info>
        <Info label="Período sugerido">{suggestedPeriod(item)}</Info>
        {item.reason === undefined ? null : <Info label="Motivo (só o médico vê)">{item.reason}</Info>}
        <Info label="Observações para a recepção">{item.notes ?? "Nenhuma"}</Info>
      </dl>

      {open ? <PlaceForm item={item} side={side} /> : null}
      {side === "RECEPCAO" && canRegister ? <Attendance item={item} /> : null}
      {side === "RECEPCAO" && open ? (
        <>
          <Separator />
          <ScheduleForm item={item} />
        </>
      ) : null}
      {open ? <CancelForm item={item} side={side} /> : null}

      <Separator />
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Histórico</h3>
        <ul className="flex flex-col gap-2 text-sm">
          {item.history.map((entry, index) => (
            <li key={index} className="flex flex-col">
              <span>
                <strong>{RETURN_ACTION_LABEL[entry.action]}</strong>
                {entry.scheduledAt === null ? "" : ` · ${formatProntuarioInstant(entry.scheduledAt)}`}
              </span>
              {entry.note === null ? null : <span>{entry.note}</span>}
              <span className="text-muted-foreground">
                {entry.actorName} · {formatProntuarioInstant(entry.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export function ReturnDetailDialog({
  target,
  side,
  onClose,
}: {
  target: { id: string; name: string } | null
  side: ReturnSide
  onClose: () => void
}) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{target?.name ?? "Retorno"}</DialogTitle>
          <DialogDescription>Retorno do paciente</DialogDescription>
        </DialogHeader>
        {target === null ? null : <Content key={target.id} id={target.id} side={side} />}
      </DialogContent>
    </Dialog>
  )
}
