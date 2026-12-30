import { useState } from "react"
import { CheckIcon } from "lucide-react"

import type { CatalogItemDto, UpdateHealthUnitPayload } from "@/api/catalog"
import { MAX_NAME_LENGTH } from "@/lib/field-limits"
import { useCreateHealthUnit, useUpdateHealthUnit } from "@/hooks/use-catalog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"

/** `unit: null` cadastra. Não há exclusão: a unidade é desativada. Monte com `key` para o formulário começar limpo. */
export function HealthUnitDialog({ unit, onClose }: { unit: CatalogItemDto | null; onClose: () => void }) {
  const [name, setName] = useState(unit?.name ?? "")
  const [active, setActive] = useState(unit?.active ?? true)
  const create = useCreateHealthUnit()
  const update = useUpdateHealthUnit()

  const isPending = create.isPending || update.isPending
  const error = create.error ?? update.error
  const isValid = name.trim() !== ""

  const done = (saved: CatalogItemDto) => {
    toast.add({ title: unit === null ? "Unidade cadastrada" : "Unidade atualizada", description: saved.name })
    onClose()
  }

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isValid) return

    if (unit === null) {
      create.mutate({ name: name.trim() }, { onSuccess: done })
      return
    }

    const payload: UpdateHealthUnitPayload = {}
    if (name.trim() !== unit.name) payload.name = name.trim()
    if (active !== unit.active) payload.active = active
    if (Object.keys(payload).length === 0) {
      onClose()
      return
    }
    update.mutate({ id: unit.id, payload }, { onSuccess: done })
  }

  return (
    <Dialog open onOpenChange={(open) => (open || isPending ? null : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{unit === null ? "Nova unidade de saúde" : "Editar unidade de saúde"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={submit} className="flex flex-col gap-4">
          <FieldGroup>
            {error === null ? null : (
              <Alert variant="destructive">
                <AlertTitle>Não foi possível salvar</AlertTitle>
                <AlertDescription>{error.message}</AlertDescription>
              </Alert>
            )}

            <Field>
              <FieldLabel htmlFor="unidade-nome">Nome</FieldLabel>
              <Input
                id="unidade-nome"
                maxLength={MAX_NAME_LENGTH}
                required
                disabled={isPending}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>

            {unit === null ? null : (
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldLabel htmlFor="unidade-ativa">Ativa</FieldLabel>
                  <FieldDescription>Desativada, não entra em cadastro novo.</FieldDescription>
                </FieldContent>
                <Switch id="unidade-ativa" checked={active} disabled={isPending} onCheckedChange={setActive} />
              </Field>
            )}
          </FieldGroup>

          <DialogFooter>
            <Button type="button" variant="outline" disabled={isPending} onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending || !isValid}>
              {isPending ? <Spinner data-icon="inline-start" /> : <CheckIcon data-icon="inline-start" />}
              {unit === null ? "Cadastrar" : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
