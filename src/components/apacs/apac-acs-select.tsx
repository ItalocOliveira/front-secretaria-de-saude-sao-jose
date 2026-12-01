import { useAcsOptions } from "@/hooks/use-catalog"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const PLACEHOLDER = "Selecione o ACS"

/**
 * ACS responsável, compartilhado entre criação e edição de APAC. As opções vêm de
 * `GET /health-agents` (do município, só ativos); `keep` mantém o ACS que a APAC já tem,
 * mesmo desativado. O valor é sempre o **código**, nunca o nome.
 */
export function ApacAcsSelect({
  id,
  value,
  onValueChange,
  keep,
  invalid = false,
}: {
  id: string
  value: string
  onValueChange: (acs: string | null) => void
  keep?: string
  invalid?: boolean
}) {
  const { options, isPending, isError } = useAcsOptions(keep)
  const labelOf = (code: string) => options.find((option) => option.value === code)?.label ?? code

  return (
    <Select value={value === "" ? null : value} onValueChange={(acs: string | null) => onValueChange(acs)}>
      <SelectTrigger id={id} className="w-full" aria-invalid={invalid} disabled={isPending && options.length === 0}>
        <SelectValue placeholder={isPending ? "Carregando ACS…" : PLACEHOLDER}>
          {(acs: string | null) => (acs ? labelOf(acs) : isPending ? "Carregando ACS…" : PLACEHOLDER)}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {options.length === 0 ? (
            <SelectItem value={null} disabled>
              {isError ? "Não foi possível carregar os ACS." : "Nenhum ACS cadastrado neste município."}
            </SelectItem>
          ) : (
            options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.active ? option.label : `${option.label} (desativado)`}
              </SelectItem>
            ))
          )}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
