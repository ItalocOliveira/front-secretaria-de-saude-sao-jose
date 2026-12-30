import { request, type RequestOptions } from "@/api/client"
import { apacSandboxCall, isApacSandbox } from "@/lib/apac-sandbox"

/**
 * Catálogos de ACS e procedimentos — comunicado `.docs/att-backend/2026-11-30-acs-procedimentos.md`.
 *
 * Cadastrados pelo painel admin. `code` é o valor que viaja no `POST`/`PATCH /apacs`
 * (`SCREAMING_SNAKE_CASE`, imutável); `name` é só para exibição. Desativado (`active: false`)
 * continua valendo nas APACs que já o usam, mas não entra em APAC nova.
 * Sem paginação, ordenados por `name`; incluem os desativados.
 */
/** No modo de teste (`APAC_SANDBOX_ROLES`) nada chega à API. */
function call<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return isApacSandbox() ? Promise.resolve(apacSandboxCall(path, options) as T) : request<T>(path, options)
}

export type CatalogItemDto = {
  id: string
  code: string
  name: string
  active: boolean
  created_at: string
  updated_at: string
}

/** `unit` é o `code` da unidade de saúde (comunicado 2026-12-29-unidades-de-saude). */
export type HealthAgentDto = CatalogItemDto & { unit?: string | null }

/** ACS do município do token (`X-Tenant`). */
export function listHealthAgents(signal?: AbortSignal) {
  return call<HealthAgentDto[]>("/health-agents", { signal })
}

/** Unidades de saúde do município. */
export function listHealthUnits(signal?: AbortSignal) {
  return call<CatalogItemDto[]>("/health-units", { signal })
}

/** Sem `code`: a API o gera a partir do nome, e ele não muda depois (comunicado de 30/12). */
export type CreateHealthUnitPayload = { name: string }
/** Não há exclusão: desative com `active: false`. */
export type UpdateHealthUnitPayload = { name?: string; active?: boolean }

export function createHealthUnit(payload: CreateHealthUnitPayload) {
  return call<CatalogItemDto>("/health-units", { method: "POST", body: payload })
}

export function updateHealthUnit(id: string, payload: UpdateHealthUnitPayload) {
  return call<CatalogItemDto>(`/health-units/${encodeURIComponent(id)}`, { method: "PATCH", body: payload })
}

/** Sem `code`: a API o gera a partir do nome, e ele não muda depois. */
export type CreateHealthAgentPayload = { name: string; unit: string }

/** Envie só o que mudou; `unit` não aceita vazio. */
export type UpdateHealthAgentPayload = { name?: string; unit?: string; active?: boolean }

export function createHealthAgent(payload: CreateHealthAgentPayload) {
  return call<HealthAgentDto>("/health-agents", { method: "POST", body: payload })
}

export function updateHealthAgent(id: string, payload: UpdateHealthAgentPayload) {
  return call<HealthAgentDto>(`/health-agents/${encodeURIComponent(id)}`, { method: "PATCH", body: payload })
}

/** `409` quando há APAC com o ACS: aí é desativar (`active: false`). */
export function deleteHealthAgent(id: string) {
  return call<undefined>(`/health-agents/${encodeURIComponent(id)}`, { method: "DELETE" })
}

/** Procedimentos — iguais para todos os municípios. */
export function listProcedures(signal?: AbortSignal) {
  return call<CatalogItemDto[]>("/procedures", { signal })
}
