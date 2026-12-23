import { useQuery } from "@tanstack/react-query"

import { listHealthAgents, listProcedures, type CatalogItemDto } from "@/api/catalog"
import { fallbackAcsLabel, fallbackProcedureLabel } from "@/lib/apac"
import { normalizeSearchText } from "@/lib/search"

/**
 * ACS e procedimentos mudam só pelo painel admin: a lista completa (com desativados) fica em
 * cache e é compartilhada por formulários e telas de exibição.
 */
export const HEALTH_AGENTS_QUERY_KEY = ["catalog", "health-agents"] as const
export const PROCEDURES_QUERY_KEY = ["catalog", "procedures"] as const

const CATALOG_STALE_TIME = 5 * 60_000

export function useHealthAgents() {
  return useQuery({
    queryKey: HEALTH_AGENTS_QUERY_KEY,
    queryFn: ({ signal }) => listHealthAgents(signal),
    staleTime: CATALOG_STALE_TIME,
  })
}

export function useProcedures() {
  return useQuery({
    queryKey: PROCEDURES_QUERY_KEY,
    queryFn: ({ signal }) => listProcedures(signal),
    staleTime: CATALOG_STALE_TIME,
  })
}

/**
 * Formato `{ value, label }` que o `Combobox`/`Select` do Base UI reconhece; `search` é o
 * `label` já normalizado para `matchesSearch`. `value` é sempre o **código**, nunca o nome.
 */
export type CatalogOption = { value: string; label: string; search: string; active: boolean }

function toOption(item: CatalogItemDto): CatalogOption {
  return { value: item.code, label: item.name, search: normalizeSearchText(item.name), active: item.active }
}

/**
 * Opções para APAC: só ativos, mais o código `keep` (o que a APAC já tem), mesmo desativado —
 * a API aceita reenviar o mesmo código na edição. Ordenadas pelo nome.
 */
function toOptions(
  items: CatalogItemDto[] | undefined,
  keep: string | undefined,
  fallbackLabel: (code: string) => string
) {
  const options = (items ?? []).filter((item) => item.active || item.code === keep).map(toOption)
  if (keep !== undefined && keep !== "" && !options.some((option) => option.value === keep)) {
    const label = fallbackLabel(keep)
    options.push({ value: keep, label, search: normalizeSearchText(label), active: false })
  }
  return options.sort((a, b) => a.label.localeCompare(b.label, "pt-BR", { sensitivity: "base" }))
}

export function useProcedureOptions(keep?: string) {
  const query = useProcedures()
  return { ...query, options: toOptions(query.data, keep, fallbackProcedureLabel) }
}

/** Filtro da listagem: todos os procedimentos, inclusive desativados (há APACs antigas com eles). */
export function useProcedureFilterOptions() {
  const query = useProcedures()
  return { ...query, options: (query.data ?? []).map(toOption) }
}

export function useAcsOptions(keep?: string) {
  const query = useHealthAgents()
  return { ...query, options: toOptions(query.data, keep, fallbackAcsLabel) }
}

function toLabelMap(items: CatalogItemDto[] | undefined) {
  return new Map((items ?? []).map((item) => [item.code, item.name]))
}

/**
 * Nome de exibição de um código de ACS/procedimento, pela lista **completa** (inclui
 * desativados). Enquanto carrega ou se falhar, cai no rótulo antigo e, por fim, no código.
 */
export function useCatalogLabels() {
  const procedures = useProcedures()
  const agents = useHealthAgents()
  const procedureNames = toLabelMap(procedures.data)
  const agentNames = toLabelMap(agents.data)

  return {
    procedureLabel: (code: string) => procedureNames.get(code) ?? fallbackProcedureLabel(code),
    acsLabel: (code: string) => agentNames.get(code) ?? fallbackAcsLabel(code),
  }
}
