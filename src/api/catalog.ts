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

/** ACS do município do token (`X-Tenant`). */
export function listHealthAgents(signal?: AbortSignal) {
  return call<CatalogItemDto[]>("/health-agents", { signal })
}

/** Procedimentos — iguais para todos os municípios. */
export function listProcedures(signal?: AbortSignal) {
  return call<CatalogItemDto[]>("/procedures", { signal })
}
