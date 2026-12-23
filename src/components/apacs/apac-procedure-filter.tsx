import { useProcedureFilterOptions, type CatalogOption } from "@/hooks/use-catalog"
import { ALL } from "@/lib/apac-filters"
import { matchesSearch } from "@/lib/search"
import { Button } from "@/components/ui/button"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
  ComboboxValue,
} from "@/components/ui/combobox"

const ALL_OPTION: CatalogOption = { value: ALL, label: "Todos os procedimentos", search: "todos", active: true }

function filterProcedure(option: CatalogOption, query: string) {
  return matchesSearch(option.search, query)
}

/**
 * Filtro da listagem por procedimento (`GET /apacs?procedure=<código>`). Usa a lista completa,
 * com os desativados: há APACs antigas com eles.
 */
export function ApacProcedureFilter({
  value,
  onValueChange,
}: {
  value: string
  onValueChange: (procedure: string) => void
}) {
  const { options, isPending, isError } = useProcedureFilterOptions()
  const items = [ALL_OPTION, ...options]

  return (
    <Combobox
      items={items}
      filter={filterProcedure}
      value={items.find((option) => option.value === value) ?? ALL_OPTION}
      onValueChange={(option) => onValueChange(option?.value ?? ALL)}
    >
      <ComboboxTrigger
        aria-label="Procedimento"
        render={<Button variant="outline" className="w-full justify-between font-normal sm:w-60" />}
      >
        <span className="truncate">
          <ComboboxValue>{(option: CatalogOption) => option.label}</ComboboxValue>
        </span>
      </ComboboxTrigger>
      <ComboboxContent className="min-w-80">
        <ComboboxInput showTrigger={false} placeholder="Busque o procedimento" />
        <ComboboxEmpty>
          {isError ? "Não foi possível carregar os procedimentos." : "Nenhum procedimento encontrado."}
        </ComboboxEmpty>
        {isPending ? <p className="px-3 py-2 text-sm text-muted-foreground">Carregando procedimentos…</p> : null}
        <ComboboxList>
          {(option: CatalogOption) => (
            <ComboboxItem key={option.value} value={option}>
              {option.active ? option.label : `${option.label} (desativado)`}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
