import { useState } from "react"
import { BanIcon, RotateCcwIcon } from "lucide-react"

import type { VaccinationChild } from "@/api/vaccination"
import { MAX_VACCINATION_REASON_LENGTH } from "@/lib/vaccination"
import { useDeactivateChild, useReactivateChild } from "@/hooks/use-vaccination"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"

/**
 * Inativa ou reativa a criança — reversível, com motivo obrigatório. Não existe exclusão no módulo:
 * o histórico fica. Reativar vale para criança inativa **e** concluída.
 */
export function ChildStatusDialog({
  child,
  action,
  onOpenChange,
}: {
  child: VaccinationChild | null
  action: "deactivate" | "reactivate"
  onOpenChange: (open: boolean) => void
}) {
  const [reason, setReason] = useState("")
  const [submitted, setSubmitted] = useState(false)
  const deactivate = useDeactivateChild()
  const reactivate = useReactivateChild()
  const mutation = action === "deactivate" ? deactivate : reactivate

  const close = () => {
    deactivate.reset()
    reactivate.reset()
    setReason("")
    setSubmitted(false)
    onOpenChange(false)
  }

  const submit = () => {
    setSubmitted(true)
    if (child === null || reason.trim() === "") {
      return
    }
    mutation.mutate(
      { id: child.id, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.add({
            title: action === "deactivate" ? "Criança inativada" : "Criança reativada",
            description: child.name,
          })
          close()
        },
      }
    )
  }

  const inactivating = action === "deactivate"

  return (
    <Dialog open={child !== null} onOpenChange={(open) => (open ? null : close())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{inactivating ? "Inativar acompanhamento" : "Reativar acompanhamento"}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {mutation.error === null ? null : (
            <Alert variant="destructive">
              <AlertTitle>Não foi possível salvar</AlertTitle>
              <AlertDescription>{mutation.error.message}</AlertDescription>
            </Alert>
          )}

          <p className="text-sm text-muted-foreground">
            {inactivating
              ? `${child?.name ?? "A criança"} sai da lista de acompanhamento, mas nada é apagado: o histórico fica e dá para reativar depois.`
              : `${child?.name ?? "A criança"} volta para a lista de acompanhamento com todas as doses e o histórico.`}
          </p>

          <Field data-invalid={submitted && reason.trim() === ""}>
            <FieldLabel htmlFor="status-motivo">Motivo</FieldLabel>
            <Textarea
              id="status-motivo"
              rows={3}
              maxLength={MAX_VACCINATION_REASON_LENGTH}
              aria-invalid={submitted && reason.trim() === ""}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
            <FieldDescription className={submitted && reason.trim() === "" ? "text-destructive" : undefined}>
              {submitted && reason.trim() === "" ? "Informe o motivo." : "Obrigatório. Fica registrado no histórico."}
            </FieldDescription>
          </Field>
        </div>

        <DialogFooter>
          <DialogClose
            render={
              <Button variant="outline" onClick={close} disabled={mutation.isPending}>
                Cancelar
              </Button>
            }
          />
          <Button variant={inactivating ? "destructive" : "default"} onClick={submit} disabled={mutation.isPending}>
            {mutation.isPending ? (
              <Spinner data-icon="inline-start" />
            ) : inactivating ? (
              <BanIcon data-icon="inline-start" />
            ) : (
              <RotateCcwIcon data-icon="inline-start" />
            )}
            {inactivating ? "Inativar" : "Reativar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
