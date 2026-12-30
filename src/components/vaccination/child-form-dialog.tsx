import { useState } from "react"
import { CheckIcon, TriangleAlertIcon } from "lucide-react"

import type { CreateChildPayload, VaccinationChild } from "@/api/vaccination"
import { MAX_NAME_LENGTH, MAX_TEXT_LENGTH } from "@/lib/field-limits"
import { formatPhone, MAX_CHILD_AGE_MONTHS, completedMonths, todayInFortaleza } from "@/lib/vaccination"
import { formatIsoDate, isValidCpf, onlyDigits } from "@/lib/utils"
import { useCreateChild, useUpdateChild } from "@/hooks/use-vaccination"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { ghostClass, usePatientAutofill } from "@/hooks/use-patient-autofill"
import { PatientAutofillHint } from "@/components/patients/patient-autofill-hint"

type FormValues = {
  name: string
  birthDate: string
  /** CPF (11) ou CNS (15), só dígitos. */
  document: string
  guardianName: string
  guardianPhone: string
  hasAllergy: boolean | null
  allergyDescription: string
  notes: string
}

const EMPTY: FormValues = {
  name: "",
  birthDate: "",
  document: "",
  guardianName: "",
  guardianPhone: "",
  hasAllergy: null,
  allergyDescription: "",
  notes: "",
}

function toFormValues(child: VaccinationChild): FormValues {
  return {
    name: child.name,
    birthDate: child.birthDate,
    document: child.cpf ?? child.cns ?? "",
    guardianName: child.guardianName,
    guardianPhone: child.guardianPhone,
    hasAllergy: child.hasAllergy,
    allergyDescription: child.allergyDescription ?? "",
    notes: child.notes ?? "",
  }
}

type Errors = Partial<Record<"name" | "birthDate" | "document" | "guardianName" | "guardianPhone" | "allergy", string>>

function validate(values: FormValues, editing: boolean): Errors {
  const errors: Errors = {}
  const today = todayInFortaleza()

  if (values.name.trim() === "") errors.name = "Informe o nome da criança."
  if (values.birthDate === "") errors.birthDate = "Informe a data de nascimento."
  else if (values.birthDate > today) errors.birthDate = "A data de nascimento não pode ser futura."

  // CPF/CNS são opcionais e não mudam depois do cadastro.
  if (!editing && values.document !== "") {
    if (values.document.length === 11) {
      if (!isValidCpf(values.document)) errors.document = "CPF inválido."
    } else if (values.document.length !== 15) {
      errors.document = "Informe um CPF (11 dígitos) ou um CNS (15 dígitos)."
    }
  }

  if (values.guardianName.trim() === "") errors.guardianName = "Informe o nome do responsável."
  if (onlyDigits(values.guardianPhone).length < 10) errors.guardianPhone = "Informe o telefone com DDD."
  if (values.hasAllergy === null) errors.allergy = "Informe se a criança possui alergia."
  else if (values.hasAllergy && values.allergyDescription.trim() === "") errors.allergy = "Descreva a alergia."

  return errors
}

/**
 * Cadastro e edição de criança. `child === null` com `open` = cadastro novo. Na edição, CPF/CNS
 * aparecem só para leitura (a API não os altera). O aviso de mais de 24 meses é visual: a API é
 * a palavra final (`400`).
 */
export function ChildFormDialog({
  open,
  child,
  onOpenChange,
  onSaved,
}: {
  open: boolean
  child: VaccinationChild | null
  onOpenChange: (open: boolean) => void
  /** Chamado com a criança salva (cadastro ou edição). */
  onSaved?: (child: VaccinationChild) => void
}) {
  const editing = child !== null
  const [values, setValues] = useState<FormValues | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const create = useCreateChild()
  const update = useUpdateChild()
  const saving = create.isPending || update.isPending
  const error = create.error ?? update.error

  const current = values ?? (child === null ? EMPTY : toFormValues(child))
  const errors = submitted ? validate(current, editing) : {}
  const patch = (partial: Partial<FormValues>) => setValues({ ...current, ...partial })

  const autofill = usePatientAutofill({
    cpf: current.document.length === 11 ? current.document : "",
    cns: current.document.length === 15 ? current.document : "",
    current: { name: current.name, birthDate: current.birthDate },
    onFill: (fields) => patch(fields),
    enabled: open && !editing,
  })

  const ghost = autofill.suggestion
  const overAge = current.birthDate !== "" && completedMonths(current.birthDate) > MAX_CHILD_AGE_MONTHS

  const close = () => {
    create.reset()
    update.reset()
    setValues(null)
    setSubmitted(false)
    onOpenChange(false)
  }

  const done = (saved: VaccinationChild, message: string) => {
    toast.add({ title: message, description: saved.name })
    onSaved?.(saved)
    close()
  }

  const submit = () => {
    setSubmitted(true)
    if (Object.keys(validate(current, editing)).length > 0) {
      return
    }

    const hasAllergy = current.hasAllergy === true
    const common = {
      name: current.name.trim(),
      birth_date: current.birthDate,
      guardian_name: current.guardianName.trim(),
      guardian_phone: onlyDigits(current.guardianPhone),
      has_allergy: hasAllergy,
      allergy_description: hasAllergy ? current.allergyDescription.trim() : null,
      notes: current.notes.trim() === "" ? null : current.notes.trim(),
    }

    if (child === null) {
      const payload: CreateChildPayload = {
        ...common,
        cpf: current.document.length === 11 ? current.document : null,
        cns: current.document.length === 15 ? current.document : null,
      }
      create.mutate(payload, { onSuccess: (saved) => done(saved.child, "Criança cadastrada") })
      return
    }

    update.mutate({ id: child.id, payload: common }, { onSuccess: (saved) => done(saved.child, "Cadastro atualizado") })
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : close())}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Editar criança" : "Nova criança"}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          {error === null ? null : (
            <Alert variant="destructive">
              <AlertTitle>Não foi possível salvar</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          )}

          {overAge ? (
            <Alert>
              <TriangleAlertIcon />
              <AlertTitle>Criança com mais de 24 meses</AlertTitle>
              <AlertDescription>
                Este módulo acompanha crianças de 0 a 24 meses. O sistema pode recusar o cadastro.
              </AlertDescription>
            </Alert>
          ) : null}

          <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              className="sm:col-span-2"
              data-invalid={errors.document !== undefined}
              data-disabled={editing || undefined}
            >
              <FieldLabel htmlFor="crianca-documento">CPF ou CNS</FieldLabel>
              <Input
                id="crianca-documento"
                inputMode="numeric"
                placeholder="Somente números"
                data-autofill-source={current.document.length === 11 ? "cpf" : "cns"}
                maxLength={15}
                disabled={editing}
                aria-invalid={errors.document !== undefined}
                value={current.document}
                onChange={(event) => patch({ document: onlyDigits(event.target.value, 15) })}
              />
              <FieldDescription className={errors.document === undefined ? undefined : "text-destructive"}>
                {errors.document ??
                  (editing ? "CPF e CNS não mudam depois do cadastro." : "Opcional. 11 dígitos (CPF) ou 15 (CNS).")}
              </FieldDescription>
            </Field>
            {editing ? null : <PatientAutofillHint state={autofill} className="sm:col-span-2" />}

            <Field className="sm:col-span-2" data-invalid={errors.name !== undefined}>
              <FieldLabel htmlFor="crianca-nome">Nome completo da criança</FieldLabel>
              <Input
                id="crianca-nome"
                placeholder={ghost.name}
                className={ghostClass(ghost.name)}
                maxLength={MAX_NAME_LENGTH}
                aria-invalid={errors.name !== undefined}
                value={current.name}
                onChange={(event) => patch({ name: event.target.value })}
              />
              {errors.name === undefined ? null : (
                <FieldDescription className="text-destructive">{errors.name}</FieldDescription>
              )}
            </Field>

            <Field data-invalid={errors.birthDate !== undefined}>
              <FieldLabel htmlFor="crianca-nascimento">Data de nascimento</FieldLabel>
              <Input
                id="crianca-nascimento"
                // O campo de data não mostra placeholder: vira texto enquanto há sugestão.
                type={ghost.birthDate ? "text" : "date"}
                placeholder={ghost.birthDate ? formatIsoDate(ghost.birthDate) : undefined}
                className={ghostClass(ghost.birthDate)}
                max={todayInFortaleza()}
                aria-invalid={errors.birthDate !== undefined}
                value={current.birthDate}
                onChange={(event) => patch({ birthDate: event.target.value })}
              />
              {errors.birthDate === undefined ? null : (
                <FieldDescription className="text-destructive">{errors.birthDate}</FieldDescription>
              )}
            </Field>

            <Field className="sm:col-span-2" data-invalid={errors.guardianName !== undefined}>
              <FieldLabel htmlFor="crianca-responsavel">Nome completo do responsável</FieldLabel>
              <Input
                id="crianca-responsavel"
                maxLength={MAX_NAME_LENGTH}
                autoComplete="off"
                aria-invalid={errors.guardianName !== undefined}
                value={current.guardianName}
                onChange={(event) => patch({ guardianName: event.target.value })}
              />
              {errors.guardianName === undefined ? null : (
                <FieldDescription className="text-destructive">{errors.guardianName}</FieldDescription>
              )}
            </Field>

            <Field data-invalid={errors.guardianPhone !== undefined}>
              <FieldLabel htmlFor="crianca-telefone">Telefone do responsável</FieldLabel>
              <Input
                id="crianca-telefone"
                type="tel"
                inputMode="tel"
                placeholder="(00) 00000-0000"
                maxLength={15}
                aria-invalid={errors.guardianPhone !== undefined}
                value={formatPhone(current.guardianPhone)}
                onChange={(event) => patch({ guardianPhone: onlyDigits(event.target.value, 11) })}
              />
              {errors.guardianPhone === undefined ? null : (
                <FieldDescription className="text-destructive">{errors.guardianPhone}</FieldDescription>
              )}
            </Field>

            <Field data-invalid={errors.allergy !== undefined}>
              <FieldLabel id="crianca-alergia-label">Possui alergia?</FieldLabel>
              <RadioGroup
                aria-labelledby="crianca-alergia-label"
                className="flex h-9 flex-row items-center gap-5"
                value={current.hasAllergy === null ? "" : current.hasAllergy ? "sim" : "nao"}
                onValueChange={(value) =>
                  patch({
                    hasAllergy: value === "sim",
                    allergyDescription: value === "sim" ? current.allergyDescription : "",
                  })
                }
              >
                <label className="flex items-center gap-2 text-sm">
                  <RadioGroupItem value="sim" aria-invalid={errors.allergy !== undefined} />
                  Sim
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <RadioGroupItem value="nao" aria-invalid={errors.allergy !== undefined} />
                  Não
                </label>
              </RadioGroup>
            </Field>

            {current.hasAllergy === true ? (
              <Field className="sm:col-span-2" data-invalid={errors.allergy !== undefined}>
                <FieldLabel htmlFor="crianca-alergia">Descrição da alergia</FieldLabel>
                <Textarea
                  id="crianca-alergia"
                  rows={2}
                  maxLength={MAX_TEXT_LENGTH}
                  aria-invalid={errors.allergy !== undefined}
                  value={current.allergyDescription}
                  onChange={(event) => patch({ allergyDescription: event.target.value })}
                />
                <FieldDescription className={errors.allergy === undefined ? undefined : "text-destructive"}>
                  {errors.allergy ?? "Obrigatória. Aparece em destaque no acompanhamento vacinal."}
                </FieldDescription>
              </Field>
            ) : errors.allergy === undefined ? null : (
              <FieldDescription className="text-destructive sm:col-span-2">{errors.allergy}</FieldDescription>
            )}

            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="crianca-observacoes">Observações</FieldLabel>
              <Textarea
                id="crianca-observacoes"
                rows={3}
                maxLength={MAX_TEXT_LENGTH}
                value={current.notes}
                onChange={(event) => patch({ notes: event.target.value })}
              />
              <FieldDescription>Opcional.</FieldDescription>
            </Field>
          </FieldGroup>
        </div>

        <DialogFooter>
          <DialogClose
            render={
              <Button variant="outline" onClick={close} disabled={saving}>
                Cancelar
              </Button>
            }
          />
          <Button onClick={submit} disabled={saving}>
            {saving ? <Spinner data-icon="inline-start" /> : <CheckIcon data-icon="inline-start" />}
            {editing ? "Salvar" : "Cadastrar criança"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
