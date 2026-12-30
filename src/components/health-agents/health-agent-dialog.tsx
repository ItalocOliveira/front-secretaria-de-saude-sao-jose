import { useState } from "react"
import { CheckIcon } from "lucide-react"

import type { HealthAgentDto, UpdateHealthAgentPayload } from "@/api/catalog"
import { MAX_NAME_LENGTH } from "@/lib/field-limits"
import { useCreateHealthAgent, useHealthUnits, useUpdateHealthAgent } from "@/hooks/use-catalog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"

const UNIT_PLACEHOLDER = "Selecione a unidade"

/** `agent: null` cadastra. Monte com `key` para o formulário começar limpo a cada abertura. */
export function HealthAgentDialog({ agent, onClose }: { agent: HealthAgentDto | null; onClose: () => void }) {
  const [name, setName] = useState(agent?.name ?? "")
  const [unit, setUnit] = useState(agent?.unit ?? "")
  const [active, setActive] = useState(agent?.active ?? true)
  const units = useHealthUnits()
  const create = useCreateHealthAgent()
  const update = useUpdateHealthAgent()

  const isPending = create.isPending || update.isPending
  const error = create.error ?? update.error
  const options = (units.data ?? []).filter((item) => item.active || item.code === agent?.unit)
  const labelOf = (code: string) => units.data?.find((item) => item.code === code)?.name ?? code
  // ACS antigo sem unidade pode ser editado sem escolher uma; no cadastro ela é obrigatória.
  const isValid = name.trim() !== "" && (agent !== null || unit !== "")

  const done = (saved: HealthAgentDto) => {
    toast.add({ title: agent === null ? "ACS cadastrado" : "ACS atualizado", description: saved.name })
    onClose()
  }

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isValid) return

    if (agent === null) {
      create.mutate({ name: name.trim(), unit }, { onSuccess: done })
      return
    }

    const payload: UpdateHealthAgentPayload = {}
    if (name.trim() !== agent.name) payload.name = name.trim()
    if (unit !== "" && unit !== agent.unit) payload.unit = unit
    if (active !== agent.active) payload.active = active
    if (Object.keys(payload).length === 0) {
      onClose()
      return
    }
    update.mutate({ id: agent.id, payload }, { onSuccess: done })
  }

  return (
    <Dialog open onOpenChange={(open) => (open || isPending ? null : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{agent === null ? "Novo ACS" : "Editar ACS"}</DialogTitle>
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
              <FieldLabel htmlFor="acs-nome">Nome completo</FieldLabel>
              <Input
                id="acs-nome"
                maxLength={MAX_NAME_LENGTH}
                required
                disabled={isPending}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="acs-unidade">Unidade de saúde</FieldLabel>
              <Select value={unit === "" ? null : unit} onValueChange={(next: string | null) => setUnit(next ?? unit)}>
                <SelectTrigger id="acs-unidade" className="w-full" disabled={isPending || options.length === 0}>
                  <SelectValue placeholder={UNIT_PLACEHOLDER}>
                    {(code: string | null) => (code ? labelOf(code) : UNIT_PLACEHOLDER)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {options.map((item) => (
                      <SelectItem key={item.code} value={item.code}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {units.isError ? (
                <FieldDescription>Não foi possível carregar as unidades.</FieldDescription>
              ) : !units.isPending && options.length === 0 ? (
                <FieldDescription>
                  Nenhuma unidade cadastrada. Cadastre em Unidades de saúde, no Gerenciamento.
                </FieldDescription>
              ) : null}
            </Field>

            {agent === null ? null : (
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldLabel htmlFor="acs-ativo">Ativo</FieldLabel>
                  <FieldDescription>Desativado, não entra em APAC nova.</FieldDescription>
                </FieldContent>
                <Switch id="acs-ativo" checked={active} disabled={isPending} onCheckedChange={setActive} />
              </Field>
            )}
          </FieldGroup>

          <DialogFooter>
            <Button type="button" variant="outline" disabled={isPending} onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending || !isValid}>
              {isPending ? <Spinner data-icon="inline-start" /> : <CheckIcon data-icon="inline-start" />}
              {agent === null ? "Cadastrar" : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
