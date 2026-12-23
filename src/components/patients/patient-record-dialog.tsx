import { useState } from "react"
import { SearchIcon, UserRoundPenIcon } from "lucide-react"

import { ApiError } from "@/api/client"
import type { Patient, PatientChange, PatientUpdate } from "@/api/patients"
import { usePatientHistory, useSearchPatient, useUpdatePatient } from "@/hooks/use-patients"
import { useSession } from "@/hooks/use-session"
import { MAX_NAME_LENGTH } from "@/lib/field-limits"
import { canUsePatientRecord } from "@/lib/permissions"
import { formatProntuarioInstant } from "@/lib/prontuario"
import { onlyDigits } from "@/lib/utils"
import { formatPhone } from "@/lib/vaccination"
import { ErrorAlert, ListSkeleton } from "@/components/prontuario/shared"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"

const FIELD_LABEL: Record<PatientChange["field"], string> = {
  name: "Nome",
  cpf: "CPF",
  cns: "CNS",
  phone: "Telefone",
  birthDate: "Data de nascimento",
  municipality: "Município",
}

function History({ patientId }: { patientId: string }) {
  const history = usePatientHistory(patientId)

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">Histórico de correções</h3>
      <ErrorAlert error={history.error} title="Não foi possível carregar o histórico" />
      {history.data === undefined ? (
        history.error === null ? (
          <ListSkeleton />
        ) : null
      ) : history.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma correção registrada.</p>
      ) : (
        <ul className="flex flex-col gap-2 text-sm">
          {history.data.map((change) => (
            <li key={`${change.createdAt}-${change.field}`} className="flex flex-col">
              <span>
                <strong>{FIELD_LABEL[change.field]}:</strong> {change.from ?? "vazio"} → {change.to ?? "vazio"}
              </span>
              <span className="text-muted-foreground">
                {change.actorName} · {formatProntuarioInstant(change.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function EditForm({ patient, onSaved }: { patient: Patient; onSaved: (patient: Patient) => void }) {
  const initial = {
    name: patient.name,
    cpf: patient.cpf ?? "",
    cns: patient.cns ?? "",
    phone: patient.phone ?? "",
    birthDate: patient.birthDate ?? "",
    municipality: patient.municipality ?? "",
  }
  const [values, setValues] = useState(initial)
  const update = useUpdatePatient()
  const changed = (Object.keys(initial) as (keyof typeof initial)[]).filter(
    (field) => values[field].trim() !== initial[field]
  )

  const save = () => {
    const payload: PatientUpdate = Object.fromEntries(changed.map((field) => [field, values[field].trim()]))
    update.mutate(
      { id: patient.id, payload },
      {
        onSuccess: (saved) => {
          toast.add({ title: "Ficha corrigida", description: "Feche e reenvie o cadastro, se for o caso." })
          onSaved(saved)
        },
      }
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <ErrorAlert error={update.error} title="Não foi possível salvar" />
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="ficha-nome">Nome completo</FieldLabel>
          <Input
            id="ficha-nome"
            maxLength={MAX_NAME_LENGTH}
            autoComplete="off"
            value={values.name}
            onChange={(event) => setValues({ ...values, name: event.target.value })}
          />
          <FieldDescription>Muda o nome em todo o sistema: APACs, pendências, laboratório e retornos.</FieldDescription>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="ficha-cpf">CPF</FieldLabel>
            <Input
              id="ficha-cpf"
              inputMode="numeric"
              autoComplete="off"
              maxLength={11}
              value={values.cpf}
              onChange={(event) => setValues({ ...values, cpf: onlyDigits(event.target.value, 11) })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="ficha-cns">CNS</FieldLabel>
            <Input
              id="ficha-cns"
              inputMode="numeric"
              autoComplete="off"
              maxLength={15}
              value={values.cns}
              onChange={(event) => setValues({ ...values, cns: onlyDigits(event.target.value, 15) })}
            />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="ficha-telefone">Telefone</FieldLabel>
          <Input
            id="ficha-telefone"
            type="tel"
            inputMode="tel"
            maxLength={15}
            value={formatPhone(values.phone)}
            onChange={(event) => setValues({ ...values, phone: onlyDigits(event.target.value, 11) })}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="ficha-nascimento">Data de nascimento</FieldLabel>
            <Input
              id="ficha-nascimento"
              type="date"
              value={values.birthDate}
              onChange={(event) => setValues({ ...values, birthDate: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="ficha-municipio">Município onde mora</FieldLabel>
            <Input
              id="ficha-municipio"
              autoComplete="off"
              maxLength={MAX_NAME_LENGTH}
              value={values.municipality}
              onChange={(event) => setValues({ ...values, municipality: event.target.value })}
            />
          </Field>
        </div>
      </FieldGroup>
      <Button className="self-start" disabled={changed.length === 0 || update.isPending} onClick={save}>
        {update.isPending ? <Spinner data-icon="inline-start" /> : null}
        Salvar correção
      </Button>
    </div>
  )
}

function RecordContent({ initialDocument }: { initialDocument: string }) {
  const [document, setDocument] = useState(initialDocument)
  const [patient, setPatient] = useState<Patient | null>(null)
  const search = useSearchPatient()
  const valid = document.length === 11 || document.length === 15

  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          // O diálogo pode estar dentro de outro formulário.
          event.stopPropagation()
          if (!valid) return
          setPatient(null)
          search.mutate(document.length === 11 ? { cpf: document } : { cns: document }, { onSuccess: setPatient })
        }}
      >
        <Field className="flex-1">
          <FieldLabel htmlFor="ficha-busca">CPF ou CNS</FieldLabel>
          <Input
            id="ficha-busca"
            inputMode="numeric"
            autoComplete="off"
            maxLength={15}
            placeholder="Somente números"
            value={document}
            onChange={(event) => setDocument(onlyDigits(event.target.value, 15))}
          />
        </Field>
        <Button type="submit" variant="outline" disabled={!valid || search.isPending}>
          {search.isPending ? <Spinner data-icon="inline-start" /> : <SearchIcon data-icon="inline-start" />}
          Buscar
        </Button>
      </form>
      <ErrorAlert error={search.error} title="Ficha não encontrada" />
      {patient === null ? null : (
        <>
          <Separator />
          <EditForm key={JSON.stringify(patient)} patient={patient} onSaved={setPatient} />
          <Separator />
          <History patientId={patient.id} />
        </>
      )}
    </div>
  )
}

/** Botão que abre a ficha do paciente. Some para quem não tem acesso (`PATIENT_RECORD_ROLES`). */
export function PatientRecordButton({
  initialDocument = "",
  label = "Ficha do paciente",
  className,
}: {
  initialDocument?: string
  label?: string
  className?: string
}) {
  const { claims } = useSession()
  const [open, setOpen] = useState(false)
  if (claims === null || !canUsePatientRecord(claims.role)) return null

  return (
    <>
      <Button type="button" variant="outline" className={className} onClick={() => setOpen(true)}>
        <UserRoundPenIcon data-icon="inline-start" />
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Ficha do paciente</DialogTitle>
            <DialogDescription>Busque pelo documento para conferir e corrigir os dados.</DialogDescription>
          </DialogHeader>
          {open ? <RecordContent initialDocument={initialDocument} /> : null}
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Atalho no erro de outro nome ou outra data de nascimento (`409`): abre a ficha já com o documento digitado. */
export function PatientConflictAction({ error, cpf, cns }: { error: Error; cpf: string; cns: string }) {
  if (!(error instanceof ApiError) || error.status !== 409 || !/outro nome|outra data/.test(error.message)) return null
  // O documento que causou a recusa: o CNS só quando a mensagem é sobre ele.
  const document = error.message.includes("CNS") || cpf === "" ? cns : cpf
  return <PatientRecordButton className="mt-2 flex" label="Abrir a ficha" initialDocument={onlyDigits(document)} />
}
