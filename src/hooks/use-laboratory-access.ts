import {
  LABORATORY_CONFIG_ROLES,
  LABORATORY_MANAGE_ROLES,
  LABORATORY_OVERBOOK_ROLES,
  LABORATORY_RELEASE_ROLES,
  LABORATORY_REPORT_ROLES,
  LABORATORY_STOCK_ROLES,
} from "@/lib/permissions"
import { useSession } from "@/hooks/use-session"

/**
 * O que o cargo faz no laboratório, por grupo de rotas da API (`src/lib/permissions.ts`). A API é a autoridade
 * (`403`); isto só esconde o que o perfil não alcança.
 */
export function useLabAccess() {
  const { claims } = useSession()
  const role = claims?.role
  const has = (roles: readonly string[]) => role !== undefined && roles.includes(role)

  return {
    /** Horários (criar, lote, bloquear), catálogo de exames, cadastrar insumo e ajustar limites. */
    config: has(LABORATORY_CONFIG_ROLES),
    /** Laudos (enviar, confirmar, abrir) e escrita nos equipamentos. */
    reports: has(LABORATORY_REPORT_ROLES),
    /** Estoque e leitura dos equipamentos. */
    stock: has(LABORATORY_STOCK_ROLES),
    /** Liberar, devolver e retificar laudo. */
    release: has(LABORATORY_RELEASE_ROLES),
    /** Editar o nome e excluir insumo/equipamento. */
    manage: has(LABORATORY_MANAGE_ROLES),
    /** Encaixe em horário lotado. */
    overbook: has(LABORATORY_OVERBOOK_ROLES),
  }
}
