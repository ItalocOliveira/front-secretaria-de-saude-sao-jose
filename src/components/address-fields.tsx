import type { ReactNode } from "react"

import { VISIT_FIELDS, type AddressValues, type Location } from "@/lib/address"
import { LAB_LOCATION_LABEL } from "@/lib/laboratory"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

/** "Local do atendimento" no padrão do formulário de ficha. `children` é o que só vale na unidade. */
export function AddressFields({
  idPrefix,
  values,
  onChange,
  children,
}: {
  idPrefix: string
  values: AddressValues
  onChange: (partial: Partial<AddressValues>) => void
  children?: ReactNode
}) {
  return (
    <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field className="sm:col-span-2">
        <FieldLabel id={`${idPrefix}-local-label`}>Local do atendimento</FieldLabel>
        <RadioGroup
          aria-labelledby={`${idPrefix}-local-label`}
          className="flex flex-row items-center gap-5"
          value={values.location}
          onValueChange={(location) => onChange({ location: location as Location })}
        >
          {(Object.keys(LAB_LOCATION_LABEL) as Location[]).map((location) => (
            <label key={location} className="flex items-center gap-2 text-sm">
              <RadioGroupItem value={location} />
              {LAB_LOCATION_LABEL[location]}
            </label>
          ))}
        </RadioGroup>
      </Field>
      {values.location === "DOMICILIO"
        ? VISIT_FIELDS.map(([field, label, max]) => (
            <Field key={field} className={field === "street" ? "sm:col-span-2" : undefined}>
              <FieldLabel htmlFor={`${idPrefix}-${field}`}>{label}</FieldLabel>
              <Input
                id={`${idPrefix}-${field}`}
                maxLength={max}
                value={values[field]}
                onChange={(event) => onChange({ [field]: event.target.value })}
              />
              {field === "reference" ? <FieldDescription>Opcional.</FieldDescription> : null}
            </Field>
          ))
        : children}
    </FieldGroup>
  )
}
