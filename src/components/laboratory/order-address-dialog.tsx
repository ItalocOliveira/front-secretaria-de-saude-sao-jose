import { useState } from "react"
import { CheckIcon } from "lucide-react"

import type { LabOrderDetail } from "@/api/laboratory"
import { addressValues, isVisitComplete, toVisit } from "@/lib/address"
import { useReloadOnConflict, useUpdateLabOrderAddress } from "@/hooks/use-laboratory"
import { AddressFields } from "@/components/address-fields"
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
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"

function AddressForm({ order, onClose }: { order: LabOrderDetail; onClose: () => void }) {
  const [values, setValues] = useState(() => addressValues(order.location, order.visit))
  const save = useUpdateLabOrderAddress()
  const onConflict = useReloadOnConflict()
  // Ficha antiga (ou de texto livre): não há partes para preencher o formulário.
  const textOnly = order.location === "DOMICILIO" && !order.visit && order.address !== null

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate(
          { id: order.id, location: values.location, visit: toVisit(values) },
          {
            onSuccess: () => {
              toast.add({ title: "Local atualizado" })
              onClose()
            },
            onError: onConflict,
          }
        )
      }}
    >
      <MutationError error={save.error} title="Não foi possível salvar" />
      {textOnly ? <p className="text-sm text-muted-foreground">Endereço atual: {order.address}</p> : null}
      <AddressFields
        idPrefix="ficha-local"
        values={values}
        onChange={(partial) => setValues((current) => ({ ...current, ...partial }))}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!isVisitComplete(values) || save.isPending}>
          {save.isPending ? <Spinner data-icon="inline-start" /> : <CheckIcon data-icon="inline-start" />}
          Salvar
        </Button>
      </DialogFooter>
    </form>
  )
}

export function OrderAddressDialog({ order, onClose }: { order: LabOrderDetail | null; onClose: () => void }) {
  return (
    <Dialog open={order !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Editar local</DialogTitle>
          <DialogDescription>{order?.patient.name ?? ""}</DialogDescription>
        </DialogHeader>
        {order === null ? null : <AddressForm key={order.id} order={order} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  )
}
