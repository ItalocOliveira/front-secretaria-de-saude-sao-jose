import { useState } from "react"
import { SendIcon } from "lucide-react"

import type { ReviewForwardPayload, ReviewReason } from "@/api/prontuario"
import { useForwardApac, useRequestMore, useReviewDoctors } from "@/hooks/use-prontuario"
import { PRONTUARIO_MAX_TEXT, REVIEW_REASON_LABEL } from "@/lib/prontuario"
import { cn } from "@/lib/utils"
import { ApacReviewHistory } from "@/components/prontuario/apac-review-history"
import { ErrorAlert } from "@/components/prontuario/shared"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"

/** `forward` abre a 1ª devolução de uma APAC; `more` encerra uma devolução respondida e abre a seguinte. */
export type ForwardTarget =
  { mode: "forward"; id: string; label: string } | { mode: "more"; id: string; apacId: string; label: string }

function ForwardForm({ target, onClose }: { target: ForwardTarget; onClose: () => void }) {
  const doctors = useReviewDoctors()
  const forward = useForwardApac()
  const more = useRequestMore()
  const [doctorId, setDoctorId] = useState("")
  const [reason, setReason] = useState<ReviewReason>("COMPLEMENTO_JUSTIFICATIVA")
  const [request, setRequest] = useState("")
  const pending = forward.isPending || more.isPending

  const submit = () => {
    const payload: ReviewForwardPayload = { doctorId, reason, request: request.trim() }
    const options = {
      onSuccess: () => {
        toast.add({ title: "Encaminhada ao médico", description: "Anexos do pedido vão pelo histórico da APAC." })
        onClose()
      },
    }
    if (target.mode === "forward") forward.mutate({ apacId: target.id, payload }, options)
    else more.mutate({ id: target.id, payload }, options)
  }

  return (
    <>
      <ErrorAlert error={forward.error ?? more.error ?? doctors.error} />
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="encaminhar-medico">Médico</FieldLabel>
          <NativeSelect
            id="encaminhar-medico"
            className="w-full"
            value={doctorId}
            onChange={(event) => setDoctorId(event.target.value)}
          >
            <NativeSelectOption value="">Selecione</NativeSelectOption>
            {doctors.data?.map((doctor) => (
              <NativeSelectOption key={doctor.id} value={doctor.id}>
                {doctor.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="encaminhar-motivo">Motivo</FieldLabel>
          <NativeSelect
            id="encaminhar-motivo"
            className="w-full"
            value={reason}
            onChange={(event) => setReason(event.target.value as ReviewReason)}
          >
            {Object.entries(REVIEW_REASON_LABEL).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="encaminhar-pedido">O que o sistema regulador pediu</FieldLabel>
          <Textarea
            id="encaminhar-pedido"
            rows={5}
            maxLength={PRONTUARIO_MAX_TEXT}
            value={request}
            onChange={(event) => setRequest(event.target.value)}
          />
        </Field>
      </FieldGroup>
      {/* No novo complemento o formulário é uma coluna: o rodapé não pode sangrar para as bordas do diálogo. */}
      <DialogFooter className={cn(target.mode === "more" && "mx-0 mb-0 border-0 bg-transparent p-0")}>
        <Button variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button disabled={doctorId === "" || request.trim() === "" || pending} onClick={submit}>
          {pending ? <Spinner data-icon="inline-start" /> : <SendIcon data-icon="inline-start" />}
          Encaminhar
        </Button>
      </DialogFooter>
    </>
  )
}

/**
 * No novo complemento, o histórico (aberto na devolução mais nova) fica **ao lado** do formulário — em tela estreita,
 * em cima —, para a Regulação escrever olhando o que o médico respondeu.
 */
export function ForwardDialog({ target, onClose }: { target: ForwardTarget | null; onClose: () => void }) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent
        className={cn("max-h-[92vh]", target?.mode === "more" && "sm:max-w-2xl md:max-w-3xl lg:max-w-5xl")}
      >
        {target === null ? null : (
          <>
            <DialogHeader>
              <DialogTitle>{target.mode === "forward" ? "Encaminhar ao médico" : "Pedir novo complemento"}</DialogTitle>
              <DialogDescription>{target.label}</DialogDescription>
            </DialogHeader>
            {target.mode === "forward" ? (
              <ForwardForm key={target.id} target={target} onClose={onClose} />
            ) : (
              <div className="grid items-start gap-4 *:min-w-0 md:grid-cols-2">
                <div className="max-h-[35vh] overflow-y-auto md:max-h-[70vh]">
                  <ApacReviewHistory apacId={target.apacId} />
                </div>
                <div className="flex flex-col gap-4">
                  <ForwardForm key={target.id} target={target} onClose={onClose} />
                </div>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
