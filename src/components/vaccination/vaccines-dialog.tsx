import { useState } from "react"
import { CheckIcon, PencilIcon, PlusIcon, XIcon } from "lucide-react"

import type { CatalogVaccine } from "@/api/vaccination"
import { MAX_VACCINE_NAME_LENGTH } from "@/lib/vaccination"
import { useCreateVaccine, useUpdateVaccine, useVaccines } from "@/hooks/use-vaccination"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"

/** Uma vacina da lista: nome (renomeável), código fixo e ativa/desativada. */
function VaccineRow({ vaccine, canEdit }: { vaccine: CatalogVaccine; canEdit: boolean }) {
  const update = useUpdateVaccine()
  const [name, setName] = useState<string | null>(null)

  const save = () => {
    const trimmed = (name ?? "").trim()
    if (trimmed === "" || trimmed === vaccine.name) {
      setName(null)
      return
    }
    update.mutate(
      { id: vaccine.id, payload: { name: trimmed } },
      {
        onSuccess: () => {
          toast.add({ title: "Vacina renomeada", description: trimmed })
          setName(null)
        },
      }
    )
  }

  const toggle = () =>
    update.mutate(
      { id: vaccine.id, payload: { active: !vaccine.active } },
      {
        onSuccess: () =>
          toast.add({ title: vaccine.active ? "Vacina desativada" : "Vacina reativada", description: vaccine.name }),
      }
    )

  return (
    <li className="flex flex-col gap-2 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {name === null ? (
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium">{vaccine.name}</span>
            <span className="text-xs text-muted-foreground">{vaccine.code}</span>
          </div>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-1">
            <Input
              aria-label={`Novo nome de ${vaccine.name}`}
              maxLength={MAX_VACCINE_NAME_LENGTH}
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") save()
                if (event.key === "Escape") setName(null)
              }}
            />
            <Button size="icon-sm" aria-label="Salvar nome" onClick={save} disabled={update.isPending}>
              {update.isPending ? <Spinner /> : <CheckIcon />}
            </Button>
            <Button size="icon-sm" variant="ghost" aria-label="Cancelar" onClick={() => setName(null)}>
              <XIcon />
            </Button>
          </div>
        )}

        {name !== null ? null : (
          <div className="flex items-center gap-2">
            <Badge variant={vaccine.active ? "success" : "secondary"}>{vaccine.active ? "Ativa" : "Desativada"}</Badge>
            {canEdit ? (
              <>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Renomear ${vaccine.name}`}
                  onClick={() => setName(vaccine.name)}
                >
                  <PencilIcon />
                </Button>
                <Switch
                  checked={vaccine.active}
                  disabled={update.isPending}
                  aria-label={`${vaccine.active ? "Desativar" : "Reativar"} ${vaccine.name}`}
                  onCheckedChange={toggle}
                />
              </>
            ) : null}
          </div>
        )}
      </div>
      {update.error === null ? null : <p className="text-sm text-destructive">{update.error.message}</p>}
    </li>
  )
}

/**
 * Catálogo de vacinas do município. Todo o módulo consulta; só quem edita o calendário cria, renomeia e
 * (des)ativa. O código (`code`) é gerado do nome e não muda depois.
 */
export function VaccinesDialog({
  open,
  canEdit,
  onOpenChange,
}: {
  open: boolean
  canEdit: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { data, isPending, error } = useVaccines()
  const create = useCreateVaccine()
  const [name, setName] = useState("")

  const close = () => {
    create.reset()
    setName("")
    onOpenChange(false)
  }

  const submit = () => {
    const trimmed = name.trim()
    if (trimmed.length < 2) return
    create.mutate(
      { name: trimmed },
      {
        onSuccess: () => {
          toast.add({ title: "Vacina cadastrada", description: trimmed })
          setName("")
        },
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : close())}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Vacinas do município</DialogTitle>
          <DialogDescription>
            Catálogo usado para montar o calendário. Vacina desativada não pode entrar em novas doses.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {canEdit ? (
            <Field>
              <FieldLabel htmlFor="vacina-nome">Nova vacina</FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="vacina-nome"
                  maxLength={MAX_VACCINE_NAME_LENGTH}
                  placeholder="Ex.: Dengue (Qdenga)"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") submit()
                  }}
                />
                <Button onClick={submit} disabled={create.isPending || name.trim().length < 2}>
                  {create.isPending ? <Spinner data-icon="inline-start" /> : <PlusIcon data-icon="inline-start" />}
                  Adicionar
                </Button>
              </div>
              {create.error === null ? (
                <FieldDescription>O código é gerado do nome e não muda depois.</FieldDescription>
              ) : (
                <FieldDescription className="text-destructive">{create.error.message}</FieldDescription>
              )}
            </Field>
          ) : null}

          {error === null ? null : (
            <Alert variant="destructive">
              <AlertTitle>Não foi possível carregar as vacinas</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          )}

          {isPending ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {(data ?? []).map((vaccine) => (
                <VaccineRow key={vaccine.id} vaccine={vaccine} canEdit={canEdit} />
              ))}
            </ul>
          )}
        </div>

        <DialogFooter>
          <DialogClose render={<Button variant="outline">Fechar</Button>} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
