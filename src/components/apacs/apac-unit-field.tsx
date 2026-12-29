import { useHealthUnits } from "@/hooks/use-catalog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const PLACEHOLDER = "Sem unidade"

/**
 * Unidade de saúde da APAC: só as ativas, mais `keep` (a que a APAC já tem). Não há opção de limpar, porque a API
 * não apaga a unidade. Sem unidades (município sem cadastro ou API anterior), o campo some.
 */
export function ApacUnitField({
  id,
  value,
  onValueChange,
  keep,
}: {
  id: string
  value: string
  onValueChange: (unit: string) => void
  keep?: string
}) {
  const { data } = useHealthUnits()
  const options = (data ?? []).filter((unit) => unit.active || unit.code === keep)

  if (options.length === 0) {
    return null
  }

  const labelOf = (code: string) => data?.find((unit) => unit.code === code)?.name ?? code

  return (
    <Field>
      <FieldLabel htmlFor={id}>Unidade de saúde</FieldLabel>
      <Select value={value === "" ? null : value} onValueChange={(unit: string | null) => onValueChange(unit ?? value)}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={PLACEHOLDER}>
            {(unit: string | null) => (unit ? labelOf(unit) : PLACEHOLDER)}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.map((unit) => (
              <SelectItem key={unit.code} value={unit.code}>
                {unit.name}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <FieldDescription>Preenchida pela unidade do ACS.</FieldDescription>
    </Field>
  )
}
