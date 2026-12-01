import { SearchIcon, XIcon } from "lucide-react"

import { MAX_SEARCH_LENGTH } from "@/api/pagination"
import {
  EMPTY_ITENS_FILTERS,
  ITEM_STATUS_LABEL,
  ITEM_STATUS_LIST,
  type ItemStatus,
  type ItensFiltersValue,
} from "@/lib/itens"
import { ALL } from "@/lib/apac-filters"
import { DateRangePicker } from "@/components/apacs/date-range-picker"
import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

/** `REPORT_MAX_DAYS` — o período também vai para `POST /reports/apacs`. */
const MAX_PERIOD_DAYS = 366

/**
 * Busca e situação vão para a query de `GET /itens`. Tipo e situação do estoque ainda não são
 * filtros da API — filtrar a página carregada esconderia itens das outras páginas.
 */
export function ItensFilters({
  value,
  onValueChange,
}: {
  value: ItensFiltersValue
  onValueChange: (value: ItensFiltersValue) => void
}) {
  const isDirty = value.search !== "" || value.status !== ALL || value.period !== undefined
  const patch = (partial: Partial<ItensFiltersValue>) => onValueChange({ ...value, ...partial })

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <InputGroup className="min-w-0 flex-[1_1_220px]">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label="Buscar produto pelo nome"
          placeholder="Buscar pelo nome do produto"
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
        onValueChange={(status: ItensFiltersValue["status"] | null) => patch({ status: status ?? ALL })}
      >
        <SelectTrigger aria-label="Situação" className="w-full sm:w-44">
          <SelectValue>
            {(status: ItensFiltersValue["status"]) =>
              status === ALL ? "Todas as situações" : ITEM_STATUS_LABEL[status as ItemStatus]
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL}>Todas as situações</SelectItem>
            {ITEM_STATUS_LIST.map((status) => (
              <SelectItem key={status} value={status}>
                {ITEM_STATUS_LABEL[status]}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <div className="w-full sm:w-60">
        <DateRangePicker
          value={value.period}
          onValueChange={(period) => patch({ period })}
          maxDays={MAX_PERIOD_DAYS}
          placeholder="Últimos 7 dias"
        />
      </div>

      {isDirty ? (
        <Button variant="ghost" onClick={() => onValueChange(EMPTY_ITENS_FILTERS)}>
          <XIcon data-icon="inline-start" />
          Limpar filtros
        </Button>
      ) : null}
    </div>
  )
}
