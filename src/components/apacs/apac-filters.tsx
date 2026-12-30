import { SearchIcon, XIcon } from "lucide-react"

import { MAX_SEARCH_LENGTH } from "@/api/pagination"
import {
  APAC_PRIORITY_LABEL,
  APAC_PRIORITY_LIST,
  APAC_STATUS_LABEL,
  APAC_STATUS_LIST,
  type ApacPriority,
  type ApacStatus,
} from "@/lib/apac"
import { ALL, EMPTY_FILTERS, isFiltersDirty, type ApacFiltersValue } from "@/lib/apac-filters"
import { ApacProcedureFilter } from "@/components/apacs/apac-procedure-filter"
import { ApacUnitFilter } from "@/components/apacs/apac-unit-filter"
import { DateRangePicker } from "@/components/apacs/date-range-picker"
import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

/**
 * Barra de filtros em uma linha, dentro do bloco da tabela. Sem rótulos visíveis:
 * cada controle diz o que é pelo próprio valor ("Todas as prioridades"), e o rótulo
 * fica no `aria-label`. O status também pode ser escolhido pelos cards de indicador — os dois
 * mexem no mesmo `value.status`, então ficam sempre em sincronia. Tudo vai para
 * a query string de `GET /apacs`; a busca é só pelo nome do paciente (CPF/CNS não são pesquisáveis).
 */
export function ApacFilters({
  value,
  onValueChange,
}: {
  value: ApacFiltersValue
  onValueChange: (value: ApacFiltersValue) => void
}) {
  const isDirty = isFiltersDirty(value)

  const patch = (partial: Partial<ApacFiltersValue>) => onValueChange({ ...value, ...partial })

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <InputGroup className="min-w-0 flex-[1_1_220px]">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label="Buscar APAC pelo nome do paciente"
          placeholder="Buscar pelo nome do paciente"
          maxLength={MAX_SEARCH_LENGTH}
          value={value.search}
          onChange={(event) => patch({ search: event.target.value })}
        />
        {value.search ? (
          <InputGroupAddon align="inline-end">
            <InputGroupButton size="icon-xs" aria-label="Limpar busca" onClick={() => patch({ search: "" })}>
              <XIcon />
            </InputGroupButton>
          </InputGroupAddon>
        ) : null}
      </InputGroup>

      <Select
        value={value.status}
        onValueChange={(status: ApacFiltersValue["status"] | null) => patch({ status: status ?? ALL })}
      >
        <SelectTrigger aria-label="Status" className="w-full sm:w-44">
          <SelectValue>
            {(status: ApacFiltersValue["status"]) =>
              status === ALL ? "Todos os status" : APAC_STATUS_LABEL[status as ApacStatus]
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL}>Todos os status</SelectItem>
            {APAC_STATUS_LIST.map((status) => (
              <SelectItem key={status} value={status}>
                {APAC_STATUS_LABEL[status]}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <Select
        value={value.priority}
        onValueChange={(priority: ApacFiltersValue["priority"] | null) => patch({ priority: priority ?? ALL })}
      >
        <SelectTrigger aria-label="Prioridade" className="w-full sm:w-44">
          <SelectValue>
            {(priority: ApacFiltersValue["priority"]) =>
              priority === ALL ? "Todas as prioridades" : APAC_PRIORITY_LABEL[priority as ApacPriority]
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL}>Todas as prioridades</SelectItem>
            {APAC_PRIORITY_LIST.map((priority) => (
              <SelectItem key={priority} value={priority}>
                {APAC_PRIORITY_LABEL[priority]}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <ApacProcedureFilter value={value.procedure} onValueChange={(procedure) => patch({ procedure })} />

      <ApacUnitFilter value={value.unit} onValueChange={(unit) => patch({ unit })} />

      <div className="w-full sm:w-56">
        <DateRangePicker value={value.period} onValueChange={(period) => patch({ period })} />
      </div>

      {/* Só aparece com filtro ativo: um botão que não faz nada na maior parte do tempo é ruído. */}
      {isDirty ? (
        <Button variant="ghost" onClick={() => onValueChange(EMPTY_FILTERS)}>
          Limpar filtros
        </Button>
      ) : null}
    </div>
  )
}
