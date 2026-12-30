import type { ActivityArea } from "@/lib/activity"
import type { UserRole } from "@/lib/apac"
import { request, type RequestOptions } from "@/api/client"
import { toListQuery, type ListParams, type Paginated } from "@/api/pagination"
import { adminSandboxCall } from "@/lib/admin-sandbox"
import { isTesterSandbox } from "@/lib/sandbox-store"

/** No modo de teste nada chega à API. */
function call<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return isTesterSandbox() ? Promise.resolve(adminSandboxCall(path, options) as T) : request<T>(path, options)
}

/**
 * Contrato de `GET /activity-logs` — `.docs/att-backend/2026-11-16-auditoria-municipio.md`.
 *
 * Registro de atividade do município do usuário logado, mais recentes primeiro, **sem IP**.
 * Só `DEV`/`SECRETARIO`/`DIRETOR` (os demais recebem `403` — use `canSeeAudit` antes de chamar).
 * `details` nunca traz senha, CPF nem CNS.
 */
export type ActivityLogUser = { id: string; name: string; role: UserRole }

export type ActivityLogDto = {
  id: string
  /** Valor de `ACTIVITY_ACTION` (`src/lib/activity.ts`); uma ação nova aparece crua em vez de sumir. */
  action: string
  created_at: string
  /** Id do usuário, APAC, ofício ou item afetado (ver tabela do comunicado). */
  target_id: string | null
  /** Formato varia com `action` — leia só via `describeActivity`. */
  details: Record<string, unknown> | null
  /**
   * `null` em ações da plataforma (`PLATFORM_*`, autor em `details.platformAdmin`), de usuário já
   * excluído (`details.deletedUserId`) e em `LOGIN_FAILED` com CPF que não existe no município.
   */
  user: ActivityLogUser | null
}

/** `page`/`pageSize` (máx. 100) + filtros próprios. `search`/`status` não existem nesta rota. */
export type ActivityLogParams = Pick<ListParams, "page" | "pageSize"> & {
  action?: string
  /** Módulo (comunicado 2026-12-29-auditoria-por-modulo); a API decide quais ações entram. */
  area?: Uppercase<ActivityArea>
  /** Quem fez a ação. */
  userId?: string
}

export function listActivityLogs(params: ActivityLogParams, signal?: AbortSignal) {
  const { action, area, userId, ...list } = params
  return call<Paginated<ActivityLogDto>>(`/activity-logs${toListQuery(list, { action, area, userId })}`, { signal })
}
