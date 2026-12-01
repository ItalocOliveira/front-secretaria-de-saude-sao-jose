import { SearchIcon, XIcon } from "lucide-react"

import { MAX_SEARCH_LENGTH } from "@/api/pagination"
import { ALL } from "@/lib/apac-filters"
import {
  DOCUMENT_DESTINATION_LABEL,
  DOCUMENT_DESTINATION_LIST,
  DOCUMENT_STATUS_LABEL,
  DOCUMENT_STATUS_LIST,
  DOCUMENT_TYPE_LABEL,
  DOCUMENT_TYPE_LIST,
  EMPTY_DOCUMENTS_FILTERS,
  isDocumentsFiltersDirty,
  type DocumentDestination,
  type DocumentStatus,
  type DocumentType,
  type DocumentsFiltersValue,
} from "@/lib/document"
import { DateRangePicker } from "@/components/apacs/date-range-picker"
import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

/** Mesmo limite do período de `GET /apacs`. */
const MAX_PERIOD_DAYS = 366

/** Todos os filtros vão para a query de `GET /documents` — nada é filtrado na página carregada. */
export function DocumentsFilters({
  value,
  onValueChange,
}: {
  value: DocumentsFiltersValue
  onValueChange: (value: DocumentsFiltersValue) => void
}) {
  const patch = (partial: Partial<DocumentsFiltersValue>) => onValueChange({ ...value, ...partial })

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <InputGroup className="min-w-0 basis-full">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label="Buscar por tipo, número do documento ou protocolo"
          placeholder="Tipo, número ou protocolo"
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
        value={value.type}
        onValueChange={(type: DocumentsFiltersValue["type"] | null) => patch({ type: type ?? ALL })}
      >
        <SelectTrigger aria-label="Tipo de documento" className="w-full sm:w-auto sm:min-w-40 sm:flex-1">
          <SelectValue>
            {(type: DocumentsFiltersValue["type"]) =>
              type === ALL ? "Todos os tipos" : DOCUMENT_TYPE_LABEL[type as DocumentType]
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL}>Todos os tipos</SelectItem>
            {DOCUMENT_TYPE_LIST.map((type) => (
              <SelectItem key={type} value={type}>
                {DOCUMENT_TYPE_LABEL[type]}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <Select
        value={value.destination}
        onValueChange={(destination: DocumentsFiltersValue["destination"] | null) =>
          patch({ destination: destination ?? ALL })
        }
      >
        <SelectTrigger aria-label="Destino" className="w-full sm:w-auto sm:min-w-40 sm:flex-1">
          <SelectValue>
            {(destination: DocumentsFiltersValue["destination"]) =>
              destination === ALL ? "Todos os destinos" : DOCUMENT_DESTINATION_LABEL[destination as DocumentDestination]
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL}>Todos os destinos</SelectItem>
            {DOCUMENT_DESTINATION_LIST.map((destination) => (
              <SelectItem key={destination} value={destination}>
                {DOCUMENT_DESTINATION_LABEL[destination]}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <Select
        value={value.status}
        onValueChange={(status: DocumentsFiltersValue["status"] | null) => patch({ status: status ?? ALL })}
      >
        <SelectTrigger aria-label="Situação" className="w-full sm:w-auto sm:min-w-40 sm:flex-1">
          <SelectValue>
            {(status: DocumentsFiltersValue["status"]) =>
              status === ALL ? "Todas as situações" : DOCUMENT_STATUS_LABEL[status as DocumentStatus]
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL}>Todas as situações</SelectItem>
            {DOCUMENT_STATUS_LIST.map((status) => (
              <SelectItem key={status} value={status}>
                {DOCUMENT_STATUS_LABEL[status]}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <div className="w-full sm:w-auto sm:min-w-52 sm:flex-1">
        <DateRangePicker
          value={value.period}
          onValueChange={(period) => patch({ period })}
          maxDays={MAX_PERIOD_DAYS}
          placeholder="Período de cadastro"
        />
      </div>

      {isDocumentsFiltersDirty(value) ? (
        <Button variant="ghost" onClick={() => onValueChange(EMPTY_DOCUMENTS_FILTERS)}>
          <XIcon data-icon="inline-start" />
          Limpar filtros
        </Button>
      ) : null}
    </div>
  )
}
