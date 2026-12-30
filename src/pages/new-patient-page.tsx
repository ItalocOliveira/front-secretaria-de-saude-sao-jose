import { useState } from "react"
import { CheckIcon, CircleCheckIcon } from "lucide-react"

import type { CreatePatientPayload } from "@/api/patients"
import { MAX_NAME_LENGTH } from "@/lib/field-limits"
import { formatCpf, isValidCpf, onlyDigits } from "@/lib/utils"
import { formatPhone } from "@/lib/vaccination"
import { useCreatePatient } from "@/hooks/use-patients"
import { useTenantName } from "@/hooks/use-tenant"
import { AppHeader } from "@/components/layout/app-header"
import { ProntuarioSandboxNotice } from "@/components/prontuario/sandbox-notice"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"

const EMPTY = { name: "", cpf: "", cns: "", phone: "", birthDate: "", municipality: "" }

/** `POST /patients` (`PATIENT_RECORD_ROLES`): ficha criada antes de qualquer APAC ou ficha do laboratório. */
export function NewPatientPage() {
  const [values, setValues] = useState(EMPTY)
  const [submitted, setSubmitted] = useState(false)
  const create = useCreatePatient()
  const tenantName = useTenantName()

  const patch = (partial: Partial<typeof EMPTY>) => setValues({ ...values, ...partial })
  const errors = {
    name: values.name.trim() === "" ? "Informe o nome do paciente." : undefined,
    cpf:
      values.cpf === "" && values.cns === ""
        ? "Informe o CPF ou o CNS."
        : values.cpf !== "" && !isValidCpf(values.cpf)
          ? "CPF inválido."
          : undefined,
    cns: values.cns !== "" && values.cns.length !== 15 ? "O CNS tem 15 dígitos." : undefined,
  }
  const shown: Partial<typeof errors> = submitted ? errors : {}

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    if (Object.values(errors).some((error) => error !== undefined)) return

    const payload: CreatePatientPayload = {
      name: values.name.trim(),
      cpf: values.cpf || null,
      cns: values.cns || null,
      phone: values.phone || null,
      birthDate: values.birthDate || null,
      municipality: values.municipality.trim() || null,
    }
    create.mutate(payload, {
      onSuccess: () => {
        setValues(EMPTY)
        setSubmitted(false)
      },
    })
  }

  return (
    <>
      <AppHeader section="Pacientes" page="Novo paciente" />

      <div className="flex min-w-0 flex-1 flex-col gap-4 p-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Novo paciente</h1>
          <p className="text-sm text-muted-foreground">Cadastre a ficha do paciente com o CPF ou o CNS.</p>
        </div>
        <ProntuarioSandboxNotice />

        {create.data === undefined ? null : (
          <Alert>
            <CircleCheckIcon />
            <AlertTitle>Paciente cadastrado</AlertTitle>
            <AlertDescription>{create.data.name}</AlertDescription>
          </Alert>
        )}

        <Card className="max-w-2xl">
          <form onSubmit={submit} noValidate className="flex flex-col gap-(--card-spacing)">
            <CardHeader>
              <CardTitle>Dados do paciente</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {create.error === null ? null : (
                <Alert variant="destructive">
                  <AlertTitle>Não foi possível salvar</AlertTitle>
                  <AlertDescription>{create.error.message}</AlertDescription>
                </Alert>
              )}

              <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field data-invalid={shown.cpf !== undefined}>
                  <FieldLabel htmlFor="paciente-cpf">CPF</FieldLabel>
                  <Input
                    id="paciente-cpf"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="000.000.000-00"
                    maxLength={14}
                    aria-invalid={shown.cpf !== undefined}
                    value={formatCpf(values.cpf)}
                    onChange={(event) => patch({ cpf: onlyDigits(event.target.value, 11) })}
                  />
                  {shown.cpf === undefined ? null : (
                    <FieldDescription className="text-destructive">{shown.cpf}</FieldDescription>
                  )}
                </Field>

                <Field data-invalid={shown.cns !== undefined}>
                  <FieldLabel htmlFor="paciente-cns">CNS</FieldLabel>
                  <Input
                    id="paciente-cns"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="Somente números"
                    maxLength={15}
                    aria-invalid={shown.cns !== undefined}
                    value={values.cns}
                    onChange={(event) => patch({ cns: onlyDigits(event.target.value, 15) })}
                  />
                  {shown.cns === undefined ? null : (
                    <FieldDescription className="text-destructive">{shown.cns}</FieldDescription>
                  )}
                </Field>

                <Field className="sm:col-span-2" data-invalid={shown.name !== undefined}>
                  <FieldLabel htmlFor="paciente-nome">Nome completo</FieldLabel>
                  <Input
                    id="paciente-nome"
                    autoComplete="off"
                    maxLength={MAX_NAME_LENGTH}
                    aria-invalid={shown.name !== undefined}
                    value={values.name}
                    onChange={(event) => patch({ name: event.target.value })}
                  />
                  {shown.name === undefined ? null : (
                    <FieldDescription className="text-destructive">{shown.name}</FieldDescription>
                  )}
                </Field>

                <Field>
                  <FieldLabel htmlFor="paciente-telefone">Telefone</FieldLabel>
                  <Input
                    id="paciente-telefone"
                    type="tel"
                    inputMode="tel"
                    placeholder="(00) 00000-0000"
                    maxLength={15}
                    value={formatPhone(values.phone)}
                    onChange={(event) => patch({ phone: onlyDigits(event.target.value, 11) })}
                  />
                  <FieldDescription>Opcional.</FieldDescription>
                </Field>

                <Field>
                  <FieldLabel htmlFor="paciente-nascimento">Data de nascimento</FieldLabel>
                  <Input
                    id="paciente-nascimento"
                    type="date"
                    value={values.birthDate}
                    onChange={(event) => patch({ birthDate: event.target.value })}
                  />
                  <FieldDescription>Opcional.</FieldDescription>
                </Field>

                <Field className="sm:col-span-2">
                  <FieldLabel htmlFor="paciente-municipio">Município</FieldLabel>
                  <Input
                    id="paciente-municipio"
                    autoComplete="off"
                    maxLength={80}
                    placeholder={tenantName}
                    value={values.municipality}
                    onChange={(event) => patch({ municipality: event.target.value })}
                  />
                  <FieldDescription>Em branco, vale {tenantName ?? "o município do sistema"}.</FieldDescription>
                </Field>
              </FieldGroup>
            </CardContent>
            <CardFooter className="justify-end">
              <Button type="submit" disabled={create.isPending}>
                {create.isPending ? <Spinner data-icon="inline-start" /> : <CheckIcon data-icon="inline-start" />}
                Cadastrar paciente
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>
    </>
  )
}
