import { useHealthUnits } from "@/hooks/use-catalog"
import { ALL } from "@/lib/apac-filters"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

/**
 * Filtro da listagem por unidade (`GET /apacs?unit=<código>`). Inclui as desativadas, pois há APACs com elas; sem
 * unidades cadastradas o seletor não aparece, como o campo do cadastro.
 */
export function ApacUnitFilter({ value, onValueChange }: { value: string; onValueChange: (unit: string) => void }) {
  const { data: units = [] } = useHealthUnits()
  if (units.length === 0) return null

  const sorted = units.toSorted((a, b) => a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }))

  return (
    <Select value={value} onValueChange={(unit: string | null) => onValueChange(unit ?? ALL)}>
      <SelectTrigger aria-label="Unidade de saúde" className="w-full sm:w-52">
        <SelectValue>
          {(code: string) =>
            code === ALL ? "Todas as unidades" : (units.find((unit) => unit.code === code)?.name ?? code)
          }
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectItem value={ALL}>Todas as unidades</SelectItem>
          {sorted.map((unit) => (
            <SelectItem key={unit.code} value={unit.code}>
              {unit.active ? unit.name : `${unit.name} (desativada)`}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
