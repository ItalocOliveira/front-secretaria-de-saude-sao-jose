import { useState } from "react"
import { PlusIcon } from "lucide-react"

import { MAX_PROFESSIONAL_NAME_LENGTH } from "@/lib/vaccination"
import { useCreateProfessional, useProfessionals } from "@/hooks/use-vaccination"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"

/**
 * Seletor de profissional (só ativos) com cadastro inline: o novo profissional é criado, já fica
 * selecionado e o formulário que o contém segue como estava — nada é perdido.
 * `keep` mantém na lista o profissional já vinculado, mesmo desativado (correção de aplicação).
 */
export function ProfessionalSelect({
  id,
  value,
  onValueChange,
  keep,
  invalid = false,
  error,
}: {
  id: string
  value: string
  onValueChange: (professionalId: string) => void
  keep?: { id: string; name: string } | null
  invalid?: boolean
  error?: string
}) {
  const { data, isPending, isError } = useProfessionals({ active: true, pageSize: 100 })
  const create = useCreateProfessional()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState("")

  const professionals = data?.data ?? []
  const options =
    keep !== undefined && keep !== null && !professionals.some((professional) => professional.id === keep.id)
      ? [...professionals, { id: keep.id, name: keep.name, active: false }]
      : professionals

  const createProfessional = () => {
    const trimmed = name.trim()
    if (trimmed === "") {
      return
    }
    create.mutate(trimmed, {
      onSuccess: (professional) => {
        onValueChange(professional.id)
        setName("")
        setCreating(false)
      },
    })
  }

  const labelOf = (professionalId: string) => options.find((option) => option.id === professionalId)?.name

  return (
    <Field data-invalid={invalid || undefined}>
      <FieldLabel htmlFor={id}>Profissional responsável</FieldLabel>
      <Select value={value === "" ? null : value} onValueChange={(next: string | null) => onValueChange(next ?? "")}>
        <SelectTrigger id={id} className="w-full" aria-invalid={invalid}>
          <SelectValue placeholder={isPending ? "Carregando profissionais…" : "Selecione o profissional"}>
            {(selected: string | null) =>
              selected ? (labelOf(selected) ?? "Profissional") : isPending ? "Carregando…" : "Selecione o profissional"
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.length === 0 ? (
              <SelectItem value={null} disabled>
                {isError ? "Não foi possível carregar os profissionais." : "Nenhum profissional cadastrado."}
              </SelectItem>
            ) : (
              options.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.active ? option.name : `${option.name} (desativado)`}
                </SelectItem>
              ))
            )}
          </SelectGroup>
        </SelectContent>
      </Select>

      {creating ? (
        <div className="flex flex-col gap-2 rounded-lg border border-dashed p-3">
          <Input
            aria-label="Nome completo do novo profissional"
            placeholder="Nome completo do novo profissional"
            maxLength={MAX_PROFESSIONAL_NAME_LENGTH}
            autoFocus
            value={name}
            disabled={create.isPending}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              // Enter cria o profissional sem enviar o formulário de aplicação.
              if (event.key === "Enter") {
                event.preventDefault()
                createProfessional()
              }
            }}
          />
          {create.error === null ? null : (
            <FieldDescription className="text-destructive">{create.error.message}</FieldDescription>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={create.isPending}
              onClick={() => {
                setCreating(false)
                setName("")
                create.reset()
              }}
            >
              Cancelar
            </Button>
            <Button size="sm" disabled={create.isPending || name.trim() === ""} onClick={createProfessional}>
              {create.isPending ? <Spinner data-icon="inline-start" /> : <PlusIcon data-icon="inline-start" />}
              Cadastrar e selecionar
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="link" size="sm" className="self-start px-0" onClick={() => setCreating(true)}>
          <PlusIcon data-icon="inline-start" />
          Cadastrar novo profissional
        </Button>
      )}

      {error === undefined ? null : <FieldDescription className="text-destructive">{error}</FieldDescription>}
    </Field>
  )
}
