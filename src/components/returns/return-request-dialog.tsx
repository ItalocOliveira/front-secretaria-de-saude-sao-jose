import { useState } from "react"
import { PlusIcon } from "lucide-react"

import { useDoctorReports } from "@/hooks/use-prontuario"
import { useRequestReturn } from "@/hooks/use-returns"
import { addressValues, isVisitComplete, toVisit } from "@/lib/address"
import { todayInFortaleza } from "@/lib/prontuario"
import { RETURN_MAX_NOTES, RETURN_MAX_REASON, RETURN_MAX_UNIT } from "@/lib/returns"
import { AddressFields } from "@/components/address-fields"
import { ErrorAlert } from "@/components/prontuario/shared"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"

const EMPTY = {
  ...addressValues(),
  patientId: "",
  reason: "",
  unit: "",
  suggestedFrom: "",
  suggestedTo: "",
  notes: "",
}

function RequestForm({ onSaved }: { onSaved: () => void }) {
  const [values, setValues] = useState(EMPTY)
  // Um por formulário: repetir o envio depois de uma falha não duplica o pedido.
  const [requestId] = useState(() => crypto.randomUUID())
  const create = useRequestReturn()
  // Só dá para pedir retorno de quem tem exame pedido por este médico: os pacientes da fila de laudos.
  const reports = useDoctorReports({ pageSize: 100 })
  const patients = [...new Map((reports.data?.data ?? []).map((item) => [item.patient.id, item.patient])).values()]
  const patch = (partial: Partial<typeof EMPTY>) => setValues({ ...values, ...partial })
  const domicile = values.location === "DOMICILIO"
  const incomplete =
    [values.patientId, values.reason, values.suggestedFrom, ...(domicile ? [] : [values.unit])].some(
      (value) => value.trim() === ""
    ) || !isVisitComplete(values)

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        create.mutate(
          {
            requestId,
            patientId: values.patientId,
            reason: values.reason.trim(),
            location: values.location,
            unit: domicile ? null : values.unit.trim(),
            visit: toVisit(values),
            suggestedFrom: values.suggestedFrom,
            suggestedTo: values.suggestedTo || null,
            notes: values.notes.trim() || null,
          },
          {
            onSuccess: () => {
              toast.add({ title: "Retorno pedido", description: "A recepção vai combinar o horário." })
              onSaved()
            },
          }
        )
      }}
    >
      <ErrorAlert error={create.error ?? reports.error} />
      <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="pedido-paciente">Paciente</FieldLabel>
          <NativeSelect
            id="pedido-paciente"
            className="w-full"
            value={values.patientId}
            onChange={(event) => patch({ patientId: event.target.value })}
          >
            <NativeSelectOption value="">Selecione…</NativeSelectOption>
            {patients.map((patient) => (
              <NativeSelectOption key={patient.id} value={patient.id}>
                {patient.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldDescription>Pacientes com laudo de exame que você pediu.</FieldDescription>
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="pedido-motivo">Motivo clínico</FieldLabel>
          <Textarea
            id="pedido-motivo"
            maxLength={RETURN_MAX_REASON}
            value={values.reason}
            onChange={(event) => patch({ reason: event.target.value })}
          />
          <FieldDescription>Só o médico vê.</FieldDescription>
        </Field>
        <div className="sm:col-span-2">
          <AddressFields idPrefix="pedido" values={values} onChange={patch}>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="pedido-unidade">Unidade</FieldLabel>
              <Input
                id="pedido-unidade"
                maxLength={RETURN_MAX_UNIT}
                value={values.unit}
                onChange={(event) => patch({ unit: event.target.value })}
              />
            </Field>
          </AddressFields>
        </div>
        <Field>
          <FieldLabel htmlFor="pedido-de">Sugestão: a partir de</FieldLabel>
          <Input
            id="pedido-de"
            type="date"
            min={todayInFortaleza()}
            value={values.suggestedFrom}
            onChange={(event) => patch({ suggestedFrom: event.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="pedido-ate">Até</FieldLabel>
          <Input
            id="pedido-ate"
            type="date"
            min={values.suggestedFrom || todayInFortaleza()}
            value={values.suggestedTo}
            onChange={(event) => patch({ suggestedTo: event.target.value })}
          />
          <FieldDescription>Opcional.</FieldDescription>
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="pedido-observacoes">Observações para a recepção</FieldLabel>
          <Textarea
            id="pedido-observacoes"
            maxLength={RETURN_MAX_NOTES}
            value={values.notes}
            onChange={(event) => patch({ notes: event.target.value })}
          />
          <FieldDescription>Opcional. A recepção lê este texto: não escreva informação clínica aqui.</FieldDescription>
        </Field>
      </FieldGroup>
      <Button type="submit" className="self-end" disabled={incomplete || create.isPending}>
        {create.isPending ? <Spinner data-icon="inline-start" /> : null}
        Pedir retorno
      </Button>
    </form>
  )
}

export function ReturnRequestButton() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button className="self-start" onClick={() => setOpen(true)}>
        <PlusIcon data-icon="inline-start" />
        Pedir retorno
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Pedir retorno</DialogTitle>
          </DialogHeader>
          {open ? <RequestForm onSaved={() => setOpen(false)} /> : null}
        </DialogContent>
      </Dialog>
    </>
  )
}
