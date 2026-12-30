import type { ApacStatus } from "@/lib/apac"
import type { ItemType } from "@/lib/itens"
import type { ReviewListItem } from "@/api/prontuario"
import { request } from "@/api/client"
import { isLaboratorySandbox, sandboxLabLowStock, sandboxLabReportAlerts } from "@/lib/laboratory-sandbox"
import { isProntuarioSandbox, sandboxApacReviewNotifications } from "@/lib/prontuario-sandbox"
import { sandboxReturnsToContact } from "@/lib/returns-sandbox"
import { sandboxVaccinationNotifications, isVaccinationSandbox } from "@/lib/vaccination-sandbox"

/**
 * Contrato de `GET /notifications` — `.docs/att-backend/2026-11-12-notificacoes-e-estoque-minimo.md`.
 *
 * Os alertas são calculados na hora pela API: não existe "marcar como lida", o alerta some
 * sozinho quando o problema é resolvido (estoque reposto, APAC aprovada/negada/cancelada…).
 * `RECEPCIONISTA` recebe `403` — use `canSeeNotifications` antes de chamar.
 */

/** Item com `amount < min_amount`. */
export type LowStockItemDto = {
  id: string
  name: string
  type: ItemType
  amount: number
  min_amount: number
}

/** APAC `URGENTE` ainda na fila (status em `urgentApacs.statuses`). */
export type UrgentApacDto = {
  id: string
  protocol_number: number
  protocol_code?: string | null
  name: string
  /** Chave do enum (`SCREAMING_SNAKE_CASE`) — exibir via `APAC_PROCEDURE_LABEL`. */
  procedure: string
  status: ApacStatus
  created_at: string
}

/** `{ from, to }` de um campo alterado em `PLATFORM_USER_UPDATED`. */
export type SupportChange = { from: string; to: string }

/**
 * `details` de uma ação do suporte — o formato varia com `action` (ver `describeSupportAction`):
 * `PLATFORM_USER_CREATED` traz `name`/`role` como texto; `PLATFORM_USER_UPDATED` traz `userName` e
 * `name`/`role` como `{ from, to }`; `PLATFORM_USER_PASSWORD_RESET` traz `userName`.
 */
export type SupportActionDetails = {
  name?: string | SupportChange
  role?: string | SupportChange
  userName?: string
  source?: string
  /** Quem da plataforma fez a ação. */
  platformAdmin?: string
  /** `PLATFORM_HEALTH_AGENT_*`: código do ACS (o nome vem em `name`, texto ou `{ from, to }`). */
  code?: string
  /** `PLATFORM_HEALTH_AGENT_UPDATED` quando o ACS foi desativado/reativado. */
  active?: { from: boolean; to: boolean }
  /** `PLATFORM_USER_DELETED` (só no `GET /activity-logs`). */
  reason?: string
}

/** Ação da plataforma (painel admin/suporte) no município. */
export type SupportActionDto = {
  id: string
  /** `PLATFORM_TENANT_CREATED` | `PLATFORM_USER_CREATED` | `PLATFORM_USER_UPDATED` | `PLATFORM_USER_PASSWORD_RESET`. */
  action: string
  created_at: string
  target_id: string | null
  details: SupportActionDetails | null
}

/**
 * Ações do suporte nos últimos `days` (30) dias — comunicado
 * `.docs/att-backend/2026-11-16-lgpd-users-e-pdf-apacs.md`, seção 3. **Não entra no `total`** e
 * não tem "lida": cada ação some sozinha depois de `days` dias.
 */
export type SupportActivityDto = { count: number; days: number; items: SupportActionDto[] }

/**
 * Dose com data prevista que pede ação (`overdue`: antes de hoje; `today`: hoje). Sem CPF, CNS, alergia nem
 * dados do responsável — para abrir, use `child_id` em `GET /vaccination/children/:id`.
 */
export type VaccinationAlertDoseDto = {
  dose_id: string
  child_id: string
  child_name: string
  vaccine: string
  dose_label: string
  /** `YYYY-MM-DD`. */
  scheduled_date: string
  /** `HH:mm`. */
  scheduled_time: string | null
}

/**
 * Grupo `vaccination` (comunicado 2026-12-16-modulo-vacinacao-infantil): só crianças em acompanhamento. `items`
 * traz os 10 primeiros; `count` é o total real. Alertas calculados na hora, sem "lida".
 */
export type VaccinationNotificationsDto = {
  /** Mais antigas primeiro. */
  overdue: { count: number; items: VaccinationAlertDoseDto[] }
  /** Por horário; sem horário por último. */
  today: { count: number; items: VaccinationAlertDoseDto[] }
  /** Todas as doses obrigatórias aplicadas, esperando o usuário aceitar a conclusão. */
  pendingConclusion: { count: number; items: { child_id: string; child_name: string }[] }
}

/** Comunicado 2026-12-24-almoxarifado: `amount` é o saldo utilizável (lote vencido não conta). */
export type LabLowStockDto = {
  count: number
  items: {
    id: string
    name: string
    protocol_number: number
    unit: string
    amount: number
    expired_amount: number
    min_amount: number
  }[]
}

/**
 * Laudo recusado sem reenvio, ou enviado esperando conferência (comunicado 2026-12-29-laudos-recusados). `since`: data
 * da recusa ou do envio. Nos recusados, `exams` traz só os que ainda faltam reenviar.
 */
export type LabReportAlert = {
  report_id: string
  order_id: string
  order_number: number
  order_code: string | null
  patient_name: string
  exams: string[]
  since: string
}

/** `items`: até 10, os mais antigos primeiro. `null` para o cargo que não age sobre o grupo. */
export type LabReportGroup = { count: number; items: LabReportAlert[] } | null

/**
 * Pendências de APAC (comunicado 2026-12-24-notificacoes-pendencias-apac). `items`: até 10, sem o texto do pedido nem
 * da resposta; `id` é o do turno. `hasDraft` só vem no lado do médico.
 */
export type ApacReviewAlertDto = { count: number; items: ReviewListItem[] }

/**
 * Retorno que a recepção precisa contatar (comunicado 2026-12-24-notificacoes-retornos): sem documento, telefone nem
 * motivo clínico.
 */
export type ReturnToContactDto = {
  id: string
  patientName: string
  doctorName: string
  status: "AGUARDANDO_CONTATO" | "AUSENTE"
  /** `YYYY-MM-DD`. */
  suggestedFrom: string
  suggestedTo: string | null
}

export type NotificationsDto = {
  /** Só `TESTER`; os outros recebem `null`. `items`: até 10, período sugerido mais antigo primeiro. */
  returnsToContact?: { count: number; items: ReturnToContactDto[] } | null
  /** Lado do médico: designadas a mim e não respondidas. Só `TESTER`; os outros recebem `null`. */
  apacReviewsToAnswer?: ApacReviewAlertDto | null
  /** Lado da Regulação: respostas reenviadas e não conferidas. Só `TESTER`; os outros recebem `null`. */
  apacReviewsToCheck?: ApacReviewAlertDto | null
  /** Só `TESTER`; os outros cargos recebem `null` (e `undefined` numa API anterior). */
  labLowStock?: LabLowStockDto | null
  /** Quem envia laudo. `undefined` numa API anterior. */
  labReportsRejected?: LabReportGroup
  /** Quem libera laudo. `undefined` numa API anterior. */
  labReportsToReview?: LabReportGroup
  /** Número do badge: soma só os grupos que o cargo enxerga — `support` não conta. */
  total: number
  /** `null` para `MEDICO`/`ENFERMEIRO`. `items`: até 10, os de menor quantidade primeiro. `count` é o total. */
  lowStock: { count: number; items: LowStockItemDto[] } | null
  /** `null` para `MEDICO`/`ENFERMEIRO`. `items`: até 10, os mais antigos primeiro. `statuses`: status "na fila". */
  urgentApacs: { count: number; statuses: ApacStatus[]; items: UrgentApacDto[] } | null
  /** `null` para `REGULADOR`/`SETOR_ADMINISTRATIVO` (e `undefined` numa API anterior à fase 6). */
  vaccination?: VaccinationNotificationsDto | null
  /** Só `DEV`/`SECRETARIO`/`DIRETOR` recebem; os outros cargos, `null` (e `undefined` numa API anterior). */
  support?: SupportActivityDto | null
}

/** Sem body e sem query string. */
export async function getNotifications(signal?: AbortSignal): Promise<NotificationsDto> {
  // Modo de teste (`VACCINATION_SANDBOX_ROLES`, hoje vazia): o sino da vacinação sai dos dados locais.
  // Nem chama a API: ela não conhece o que ele fez aqui.
  if (isVaccinationSandbox()) {
    const vaccination = sandboxVaccinationNotifications()
    const total = vaccination.overdue.count + vaccination.today.count + vaccination.pendingConclusion.count
    return { total, lowStock: null, urgentApacs: null, support: null, vaccination }
  }

  // O `TESTER` não chama a API: o sino dele (laboratório, pendências de APAC e retornos) sai dos dados de teste.
  if (isLaboratorySandbox() || isProntuarioSandbox()) {
    const labLowStock = isLaboratorySandbox() ? sandboxLabLowStock() : null
    const reviews = isProntuarioSandbox() ? sandboxApacReviewNotifications() : null
    const returnsToContact = isProntuarioSandbox() ? sandboxReturnsToContact() : null
    const labReports = isLaboratorySandbox() ? sandboxLabReportAlerts() : null
    const total =
      (labReports?.labReportsRejected.count ?? 0) +
      (labReports?.labReportsToReview.count ?? 0) +
      (labLowStock?.count ?? 0) +
      (reviews?.apacReviewsToAnswer.count ?? 0) +
      (reviews?.apacReviewsToCheck.count ?? 0) +
      (returnsToContact?.count ?? 0)
    return {
      total,
      lowStock: null,
      urgentApacs: null,
      support: null,
      labLowStock,
      returnsToContact,
      ...labReports,
      ...reviews,
    }
  }

  return request<NotificationsDto>("/notifications", { signal })
}
