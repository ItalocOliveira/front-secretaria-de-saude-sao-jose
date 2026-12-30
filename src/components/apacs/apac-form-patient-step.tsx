import { BIRTH_DATE_MAX, BIRTH_DATE_MIN, type ApacFormValues } from "@/lib/apac-form"
import { MUNICIPALITIES } from "@/data/apacs-mock"
import { sameText } from "@/lib/names"
import { formatCpf, formatIsoDate, onlyDigits } from "@/lib/utils"
import { ghostClass, usePatientAutofill } from "@/hooks/use-patient-autofill"
import { PatientAutofillHint } from "@/components/patients/patient-autofill-hint"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { MAX_NAME_LENGTH } from "@/lib/field-limits"

export function ApacFormPatientStep({
  tenantName,
  values,
  errors,
  onChange,
}: {
  tenantName: string | undefined
  values: ApacFormValues
  errors: Set<string>
  onChange: (partial: Partial<ApacFormValues>) => void
}) {
  const autofill = usePatientAutofill({
    cpf: values.cpf,
    cns: values.cns,
    current: {
      name: values.name,
      cpf: values.cpf,
      cns: values.cns,
      birthDate: values.birthDate,
      municipality: values.otherMunicipality ?? "",
    },
    onFill: ({ municipality, ...fields }) => {
      // Morador do próprio município não usa o campo "de fora".
      const elsewhere = municipality && !sameText(municipality, tenantName ?? "") ? municipality : null
      onChange({ ...fields, ...(municipality === undefined ? {} : { otherMunicipality: elsewhere }) })
    },
  })

  const ghost = autofill.suggestion
  const ghostMunicipality =
    ghost.municipality && !sameText(ghost.municipality, tenantName ?? "") ? ghost.municipality : undefined

  return (
    <FieldGroup className="grid gap-4 sm:grid-cols-2">
      <Field data-invalid={errors.has("cns") || errors.has("identity")}>
        <FieldLabel htmlFor="paciente-cns">CNS</FieldLabel>
        <Input
          id="paciente-cns"
          inputMode="numeric"
          placeholder={ghost.cns ?? "000000000000000"}
          className={ghostClass(ghost.cns)}
          data-autofill-source="cns"
          maxLength={15}
          aria-invalid={errors.has("cns") || errors.has("identity")}
          value={values.cns}
          onChange={(event) => onChange({ cns: onlyDigits(event.target.value, 15) })}
        />
        <FieldDescription>
          {errors.has("cns") ? "O CNS deve ter 15 dígitos." : "Somente números. Informe o CNS ou o CPF."}
        </FieldDescription>
      </Field>

      <Field data-invalid={errors.has("cpf") || errors.has("identity")}>
        <FieldLabel htmlFor="paciente-cpf">CPF</FieldLabel>
        <Input
          id="paciente-cpf"
          inputMode="numeric"
          placeholder={ghost.cpf ? formatCpf(ghost.cpf) : "000.000.000-00"}
          className={ghostClass(ghost.cpf)}
          data-autofill-source="cpf"
          maxLength={14}
          aria-invalid={errors.has("cpf") || errors.has("identity")}
          value={formatCpf(values.cpf)}
          onChange={(event) => onChange({ cpf: onlyDigits(event.target.value, 11) })}
        />
        <FieldDescription>
          {errors.has("identity")
            ? "Informe o CNS ou o CPF."
            : errors.has("cpf")
              ? "CPF inválido."
              : "Obrigatório se não houver CNS."}
        </FieldDescription>
      </Field>

      <PatientAutofillHint state={autofill} className="sm:col-span-2" />

      <Field className="sm:col-span-2" data-invalid={errors.has("name")}>
        <FieldLabel htmlFor="paciente-nome">
          Nome completo <span className="text-destructive">*</span>
        </FieldLabel>
        <Input
          id="paciente-nome"
          maxLength={MAX_NAME_LENGTH}
          autoComplete="name"
          placeholder={ghost.name ?? "Digite o nome do paciente"}
          className={ghostClass(ghost.name)}
          aria-invalid={errors.has("name")}
          value={values.name}
          onChange={(event) => onChange({ name: event.target.value })}
        />
      </Field>

      <Field data-invalid={errors.has("birthDate")}>
        <FieldLabel htmlFor="paciente-nascimento">Data de nascimento</FieldLabel>
        <Input
          id="paciente-nascimento"
          // O campo de data não mostra placeholder: vira texto enquanto há sugestão.
          type={ghost.birthDate ? "text" : "date"}
          placeholder={ghost.birthDate ? formatIsoDate(ghost.birthDate) : undefined}
          className={ghostClass(ghost.birthDate)}
          min={BIRTH_DATE_MIN}
          max={BIRTH_DATE_MAX}
          aria-invalid={errors.has("birthDate")}
          value={values.birthDate}
          onChange={(event) => onChange({ birthDate: event.target.value })}
        />
        {errors.has("birthDate") ? <FieldDescription>Informe uma data entre 1900 e 2030.</FieldDescription> : null}
      </Field>

      {values.otherMunicipality === null && ghostMunicipality === undefined ? (
        <Button
          type="button"
          variant="link"
          className="h-auto justify-self-start p-0 sm:col-span-2"
          onClick={() => onChange({ otherMunicipality: "" })}
        >
          Paciente não é de {tenantName ?? "este município"}?
        </Button>
      ) : (
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="paciente-municipio">Município do paciente</FieldLabel>
          <Input
            id="paciente-municipio"
            // Só quando o usuário abre o campo: o preenchimento não pode roubar o foco do Tab.
            autoFocus={values.otherMunicipality === ""}
            autoComplete="off"
            list="paciente-municipios"
            maxLength={MAX_NAME_LENGTH}
            placeholder={ghostMunicipality ?? "Digite o nome do município"}
            className={ghostClass(ghostMunicipality)}
            value={values.otherMunicipality ?? ""}
            onChange={(event) => onChange({ otherMunicipality: event.target.value })}
          />
          <datalist id="paciente-municipios">
            {MUNICIPALITIES.map((municipality) => (
              <option key={municipality} value={municipality} />
            ))}
          </datalist>
          <FieldDescription>
            Em branco, vale {tenantName ?? "o município do sistema"}.{" "}
            <Button
              type="button"
              variant="link"
              className="h-auto p-0"
              onClick={() => onChange({ otherMunicipality: null })}
            >
              O paciente é daqui
            </Button>
          </FieldDescription>
        </Field>
      )}
    </FieldGroup>
  )
}
