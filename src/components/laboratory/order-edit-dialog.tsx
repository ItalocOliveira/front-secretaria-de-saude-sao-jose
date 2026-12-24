import { useState } from "react"
import { CheckIcon } from "lucide-react"

import { codeOrNumber } from "@/lib/code"
import { LAB_STATE_LABEL, LAB_STATE_LIST, type LabOrderState, type LabStatusAction } from "@/lib/laboratory"
import { useChangeLabStatus, useReloadOnConflict } from "@/hooks/use-laboratory"
import { MutationError } from "@/components/laboratory/mutation-error"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"

/** O que a edição precisa: serve tanto a linha da lista quanto o detalhe (a lista não gera leitura auditada). */
type EditableOrder = {
  id: string
  code?: string | null
  number: number
  state: LabOrderState
  slot: { id: string } | null
  patient: { name: string }
}

/** Mudanças que a API aceita: de cada situação, para onde dá para ir e com qual ação. */
const TRANSITIONS: Record<LabOrderState, Partial<Record<LabOrderState, LabStatusAction>>> = {
  ABERTO: { REALIZADO: "REALIZADO", AUSENTE: "AUSENTE", CANCELADO: "CANCELADO" },
  CANCELADO: { ABERTO: "REABERTO" },
  AUSENTE: { ABERTO: "REABERTO" },
  REALIZADO: {},
}

const HINT: Record<LabOrderState, string> = {
  ABERTO: "Ausente e Realizado só valem depois do horário marcado.",
  CANCELADO: "Para voltar a usar a ficha, mude para Aberto.",
  AUSENTE: "Para voltar a usar a ficha, mude para Aberto.",
  REALIZADO: "Ficha realizada não muda mais de situação.",
}

function EditForm({ order, onClose }: { order: EditableOrder; onClose: () => void }) {
  const [draft, setDraft] = useState<LabOrderState | null>(null)
  const change = useChangeLabStatus()
  const onConflict = useReloadOnConflict()
  const state = draft ?? order.state
  const action = TRANSITIONS[order.state][state]

  const submit = () => {
    if (action === undefined) {
      onClose()
      return
    }
    change.mutate(
      { id: order.id, action, slotId: order.slot?.id ?? null },
      {
        onSuccess: () => {
          toast.add({ title: "Situação atualizada" })
          onClose()
        },
        onError: onConflict,
      }
    )
  }

  return (
    <>
      <MutationError error={change.error} title="Não foi possível salvar" />

      <Field data-disabled={change.isPending || order.state === "REALIZADO" || undefined}>
        <FieldLabel htmlFor="editar-ficha-situacao">Situação</FieldLabel>
        <Select
          value={state}
          disabled={change.isPending || order.state === "REALIZADO"}
          onValueChange={(value: string | null) => setDraft(value as LabOrderState | null)}
        >
          <SelectTrigger id="editar-ficha-situacao" className="w-full">
            <SelectValue>{(value: string) => LAB_STATE_LABEL[value as LabOrderState]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {LAB_STATE_LIST.map((option) => (
                <SelectItem
                  key={option}
                  value={option}
                  disabled={option !== order.state && TRANSITIONS[order.state][option] === undefined}
                >
                  {LAB_STATE_LABEL[option]}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <FieldDescription className={action === "CANCELADO" ? "text-warning" : undefined}>
          {action === "CANCELADO"
            ? "A ficha cancelada deixa de aceitar laudos. Dá para reabri-la depois."
            : HINT[order.state]}
        </FieldDescription>
      </Field>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={change.isPending}>
          Cancelar
        </Button>
        <Button onClick={submit} disabled={change.isPending}>
          {change.isPending ? <Spinner data-icon="inline-start" /> : <CheckIcon data-icon="inline-start" />}
          Salvar
        </Button>
      </DialogFooter>
    </>
  )
}

/** Edição da ficha, no padrão da edição de APAC: a situação é escolhida numa lista e gravada no "Salvar". */
export function OrderEditDialog({ order, onClose }: { order: EditableOrder | null; onClose: () => void }) {
  return (
    <Dialog open={order !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Editar ficha</DialogTitle>
          <DialogDescription>
            {order === null ? "" : `${codeOrNumber(order.code, order.number, "#")} · ${order.patient.name}`}
          </DialogDescription>
        </DialogHeader>
        {order === null ? null : <EditForm key={order.id} order={order} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  )
}
