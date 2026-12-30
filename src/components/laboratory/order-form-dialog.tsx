import { useState } from "react"
import { CheckIcon } from "lucide-react"

import { codeOrNumber } from "@/lib/code"
import type { CreateLabOrderPayload, LabExam } from "@/api/laboratory"
import { MAX_NAME_LENGTH, MAX_TEXT_LENGTH } from "@/lib/field-limits"
import { LAB_LOCATION_LABEL, type LabLocation } from "@/lib/laboratory"
import { formatCpf, isValidCpf, onlyDigits } from "@/lib/utils"
import { formatPhone } from "@/lib/vaccination"
import { useCreateLabOrder, useLabDoctors, useLabExams, useLabRequesters, useLabSlots } from "@/hooks/use-laboratory"
import { ghostClass, usePatientAutofill } from "@/hooks/use-patient-autofill"
import { PatientAutofillHint } from "@/components/patients/patient-autofill-hint"
import { PatientConflictAction } from "@/components/patients/patient-record-dialog"
import { SlotPicker } from "@/components/laboratory/slot-picker"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"

const OTHER_DOCTOR = "__outro__"

type FormValues = {
  name: string
  document: string
  cns: string
  doctorId: string
  requester: string
  location: LabLocation
  street: string
  number: string
  district: string
  city: string
  reference: string
  phone: string
  slotId: string
  exams: string[]
  notes: string
}

const EMPTY: FormValues = {
  name: "",
  document: "",
  cns: "",
  doctorId: "",
  requester: "",
  location: "UNIDADE",
  street: "",
  number: "",
  district: "",
  city: "",
  reference: "",
  phone: "",
  slotId: "",
  exams: [],
  notes: "",
}

type Errors = Partial<Record<"name" | "document" | "cns" | "requester" | "visit" | "exams", string>>

function validate(values: FormValues): Errors {
  const errors: Errors = {}
  if (values.name.trim() === "") errors.name = "Informe o nome do paciente."

  if (!isValidCpf(values.document)) errors.document = values.document === "" ? "Informe o CPF." : "CPF inválido."
  if (values.cns !== "" && values.cns.length !== 15) errors.cns = "O CNS tem 15 dígitos."

  if ((values.doctorId === "" || values.doctorId === OTHER_DOCTOR) && values.requester.trim() === "") {
    errors.requester = "Selecione o solicitante."
  }

  if (
    values.location === "DOMICILIO" &&
    [values.street, values.number, values.district, values.city].some((part) => part.trim() === "")
  ) {
    errors.visit = "Informe rua, número, bairro e cidade da visita."
  }

  if (values.exams.length === 0) errors.exams = "Selecione ao menos um exame."
  return errors
}

function groupByCategory(exams: LabExam[]) {
  const groups = new Map<string, LabExam[]>()
  for (const exam of exams) groups.set(exam.category, [...(groups.get(exam.category) ?? []), exam])
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))
}

/**
 * Cadastro de ficha de exames. CPF/CNS são conferidos e, no modo de teste, descartados. O horário é opcional: sem ele a
 * ficha fica "aguardando agendamento".
 */
export function OrderFormDialog({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved?: (order: { id: string; number: number; code?: string | null }) => void
}) {
  const [values, setValues] = useState<FormValues>(EMPTY)
  const [submitted, setSubmitted] = useState(false)
  const create = useCreateLabOrder()
  const doctors = useLabDoctors()
  const exams = useLabExams()
  const requesters = useLabRequesters()
  const slots = useLabSlots()

  const errors = submitted ? validate(values) : {}
  const patch = (partial: Partial<FormValues>) => setValues({ ...values, ...partial })
  const availableSlots = (slots.data ?? []).filter(
    (slot) => slot.location === values.location && !slot.blocked && slot.remaining > 0
  )
  const needsRequesterText = values.doctorId === "" || values.doctorId === OTHER_DOCTOR

  const autofill = usePatientAutofill({
    cpf: values.document,
    cns: values.cns,
    current: { name: values.name, cpf: values.document, cns: values.cns, phone: values.phone },
    onFill: ({ cpf, ...fields }) => patch({ ...fields, ...(cpf === undefined ? {} : { document: cpf }) }),
  })

  const ghost = autofill.suggestion

  const close = () => {
    create.reset()
    setValues(EMPTY)
    setSubmitted(false)
    onOpenChange(false)
  }

  const submit = () => {
    setSubmitted(true)
    if (Object.keys(validate(values)).length > 0) return

    const domicile = values.location === "DOMICILIO"
    // Usuário que também é médico do município vai como `requesterId`, para o laudo chegar na fila dele.
    const picked = requesters.data?.find((user) => user.id === values.requester)
    const isDoctor = picked !== undefined && (doctors.data ?? []).some((doctor) => doctor.id === picked.id)
    const payload: CreateLabOrderPayload = {
      name: values.name.trim(),
      document: values.document,
      ...(values.cns === "" ? {} : { cns: values.cns }),
      requester: needsRequesterText && !isDoctor ? (picked?.name ?? "") : null,
      requesterId: needsRequesterText ? (isDoctor ? picked.id : null) : values.doctorId,
      location: values.location,
      visit: domicile
        ? {
            street: values.street.trim(),
            number: values.number.trim(),
            district: values.district.trim(),
            city: values.city.trim(),
            reference: values.reference.trim() === "" ? null : values.reference.trim(),
          }
        : null,
      phone: onlyDigits(values.phone) === "" ? null : onlyDigits(values.phone),
      notes: values.notes.trim() === "" ? null : values.notes.trim(),
      address: null,
      slotId: values.slotId === "" ? null : values.slotId,
      exams: values.exams,
    }

    create.mutate(payload, {
      onSuccess: ({ id, number, code }) => {
        toast.add({ title: "Ficha cadastrada", description: `Ficha ${codeOrNumber(code, number, "#")}` })
        onSaved?.({ id, number, code })
        close()
      },
    })
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : close())}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nova ficha de exames</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          {create.error === null ? null : (
            <Alert variant="destructive">
              <AlertTitle>Não foi possível salvar</AlertTitle>
              <AlertDescription>
                {create.error.message}
                <PatientConflictAction error={create.error} cpf={values.document} cns={values.cns} />
              </AlertDescription>
            </Alert>
          )}

          <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field data-invalid={errors.document !== undefined}>
              <FieldLabel htmlFor="lab-documento">CPF</FieldLabel>
              <Input
                id="lab-documento"
                inputMode="numeric"
                autoComplete="off"
                placeholder={ghost.cpf ? formatCpf(ghost.cpf) : "000.000.000-00"}
                className={ghostClass(ghost.cpf)}
                data-autofill-source="cpf"
                maxLength={14}
                aria-invalid={errors.document !== undefined}
                value={formatCpf(values.document)}
                onChange={(event) => patch({ document: onlyDigits(event.target.value, 11) })}
              />
              {errors.document === undefined ? null : (
                <FieldDescription className="text-destructive">{errors.document}</FieldDescription>
              )}
            </Field>

            <Field data-invalid={errors.cns !== undefined}>
              <FieldLabel htmlFor="lab-cns">CNS</FieldLabel>
              <Input
                id="lab-cns"
                inputMode="numeric"
                autoComplete="off"
                placeholder={ghost.cns ?? "Somente números"}
                className={ghostClass(ghost.cns)}
                data-autofill-source="cns"
                maxLength={15}
                aria-invalid={errors.cns !== undefined}
                value={values.cns}
                onChange={(event) => patch({ cns: onlyDigits(event.target.value, 15) })}
              />
              <FieldDescription className={errors.cns === undefined ? undefined : "text-destructive"}>
                {errors.cns ?? "Opcional."}
              </FieldDescription>
            </Field>

            <Field>
              <PatientAutofillHint state={autofill} className="sm:col-span-2" hideIdle />

              <Field className="sm:col-span-2" data-invalid={errors.name !== undefined}>
                <FieldLabel htmlFor="lab-nome">Nome completo do paciente</FieldLabel>
                <Input
                  id="lab-nome"
                  maxLength={MAX_NAME_LENGTH}
                  autoComplete="off"
                  placeholder={ghost.name}
                  className={ghostClass(ghost.name)}
                  aria-invalid={errors.name !== undefined}
                  value={values.name}
                  onChange={(event) => patch({ name: event.target.value })}
                />
                {errors.name === undefined ? null : (
                  <FieldDescription className="text-destructive">{errors.name}</FieldDescription>
                )}
              </Field>

              <FieldLabel htmlFor="lab-telefone">Telefone</FieldLabel>
              <Input
                id="lab-telefone"
                type="tel"
                inputMode="tel"
                placeholder={ghost.phone ? formatPhone(ghost.phone) : "(00) 00000-0000"}
                className={ghostClass(ghost.phone)}
                maxLength={15}
                value={formatPhone(values.phone)}
                onChange={(event) => patch({ phone: onlyDigits(event.target.value, 11) })}
              />
              <FieldDescription>Opcional.</FieldDescription>
            </Field>

            <Field data-invalid={errors.requester !== undefined}>
              <FieldLabel htmlFor="lab-solicitante">Médico solicitante</FieldLabel>
              <NativeSelect
                id="lab-solicitante"
                className="w-full"
                value={values.doctorId}
                onChange={(event) => patch({ doctorId: event.target.value })}
              >
                <option value="">Selecione…</option>
                {(doctors.data ?? []).map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name}
                  </option>
                ))}
                <option value={OTHER_DOCTOR}>Outro (escolher na lista)</option>
              </NativeSelect>
            </Field>

            {needsRequesterText ? (
              <Field data-invalid={errors.requester !== undefined}>
                <FieldLabel htmlFor="lab-solicitante-nome">Nome do solicitante</FieldLabel>
                <NativeSelect
                  id="lab-solicitante-nome"
                  className="w-full"
                  disabled={requesters.isPending}
                  aria-invalid={errors.requester !== undefined}
                  value={values.requester}
                  onChange={(event) => patch({ requester: event.target.value })}
                >
                  <option value="">{requesters.isPending ? "Carregando…" : "Selecione…"}</option>
                  {(requesters.data ?? []).map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </NativeSelect>
                {requesters.error === null ? null : (
                  <FieldDescription className="text-destructive">
                    Não foi possível carregar os nomes: {requesters.error.message}
                  </FieldDescription>
                )}
                {errors.requester === undefined ? null : (
                  <FieldDescription className="text-destructive">{errors.requester}</FieldDescription>
                )}
              </Field>
            ) : null}

            <Field className="sm:col-span-2">
              <FieldLabel id="lab-local-label">Local do atendimento</FieldLabel>
              <RadioGroup
                aria-labelledby="lab-local-label"
                className="flex flex-row items-center gap-5"
                value={values.location}
                onValueChange={(location) => patch({ location: location as LabLocation, slotId: "" })}
              >
                {(Object.keys(LAB_LOCATION_LABEL) as LabLocation[]).map((location) => (
                  <label key={location} className="flex items-center gap-2 text-sm">
                    <RadioGroupItem value={location} />
                    {LAB_LOCATION_LABEL[location]}
                  </label>
                ))}
              </RadioGroup>
            </Field>

            {values.location === "DOMICILIO" ? (
              <>
                <Field className="sm:col-span-2" data-invalid={errors.visit !== undefined}>
                  <FieldLabel htmlFor="lab-rua">Rua</FieldLabel>
                  <Input
                    id="lab-rua"
                    maxLength={130}
                    aria-invalid={errors.visit !== undefined}
                    value={values.street}
                    onChange={(event) => patch({ street: event.target.value })}
                  />
                </Field>
                <Field data-invalid={errors.visit !== undefined}>
                  <FieldLabel htmlFor="lab-numero">Número</FieldLabel>
                  <Input
                    id="lab-numero"
                    maxLength={20}
                    aria-invalid={errors.visit !== undefined}
                    value={values.number}
                    onChange={(event) => patch({ number: event.target.value })}
                  />
                </Field>
                <Field data-invalid={errors.visit !== undefined}>
                  <FieldLabel htmlFor="lab-bairro">Bairro</FieldLabel>
                  <Input
                    id="lab-bairro"
                    maxLength={80}
                    aria-invalid={errors.visit !== undefined}
                    value={values.district}
                    onChange={(event) => patch({ district: event.target.value })}
                  />
                </Field>
                <Field data-invalid={errors.visit !== undefined}>
                  <FieldLabel htmlFor="lab-cidade">Cidade</FieldLabel>
                  <Input
                    id="lab-cidade"
                    maxLength={80}
                    aria-invalid={errors.visit !== undefined}
                    value={values.city}
                    onChange={(event) => patch({ city: event.target.value })}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="lab-referencia">Ponto de referência</FieldLabel>
                  <Input
                    id="lab-referencia"
                    maxLength={150}
                    value={values.reference}
                    onChange={(event) => patch({ reference: event.target.value })}
                  />
                  <FieldDescription>Opcional.</FieldDescription>
                </Field>
                {errors.visit === undefined ? null : (
                  <FieldDescription className="text-destructive sm:col-span-2">{errors.visit}</FieldDescription>
                )}
              </>
            ) : null}

            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="lab-horario">Horário</FieldLabel>
              <SlotPicker
                id="lab-horario"
                slots={availableSlots}
                value={values.slotId}
                onChange={(slotId) => patch({ slotId })}
              />
              <FieldDescription>
                Escolha o dia e depois o horário. Só aparecem horários futuros, livres e do mesmo local.
              </FieldDescription>
            </Field>

            <Field className="sm:col-span-2" data-invalid={errors.exams !== undefined}>
              <FieldLabel>Exames</FieldLabel>
              <div className="flex flex-col gap-3 rounded-lg border p-3">
                {exams.isPending ? <Spinner /> : null}
                {groupByCategory(exams.data ?? []).map(([category, items]) => (
                  <div key={category} className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-muted-foreground">{category}</span>
                    <div className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
                      {items.map((exam) => (
                        <label key={exam.id} className="flex items-center gap-2 text-sm">
                          <Checkbox
                            checked={values.exams.includes(exam.id)}
                            onCheckedChange={(checked) =>
                              patch({
                                exams: checked
                                  ? [...values.exams, exam.id]
                                  : values.exams.filter((id) => id !== exam.id),
                              })
                            }
                          />
                          {exam.name}
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              {errors.exams === undefined ? null : (
                <FieldDescription className="text-destructive">{errors.exams}</FieldDescription>
              )}
            </Field>

            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="lab-anotacao">Anotação interna</FieldLabel>
              <Textarea
                id="lab-anotacao"
                rows={2}
                maxLength={MAX_TEXT_LENGTH}
                value={values.notes}
                onChange={(event) => patch({ notes: event.target.value })}
              />
              <FieldDescription>Opcional. Só a equipe vê.</FieldDescription>
            </Field>
          </FieldGroup>
        </div>

        <DialogFooter>
          <DialogClose
            render={
              <Button variant="outline" onClick={close} disabled={create.isPending}>
                Cancelar
              </Button>
            }
          />
          <Button onClick={submit} disabled={create.isPending}>
            {create.isPending ? <Spinner data-icon="inline-start" /> : <CheckIcon data-icon="inline-start" />}
            Cadastrar ficha
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
