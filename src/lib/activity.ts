import type { ActivityLogDto } from "@/api/activity-logs"
import type { SupportActionDetails } from "@/api/notifications"
import { USER_ROLE_LABEL, type UserRole } from "@/lib/apac"
import { describeSupportAction } from "@/lib/support"

/** Ações de `GET /activity-logs` (comunicado 2026-11-16-auditoria-municipio). */
export const ACTIVITY_ACTION = {
  LOGIN: "LOGIN",
  LOGIN_FAILED: "LOGIN_FAILED",
  USER_CREATED: "USER_CREATED",
  USER_DELETED: "USER_DELETED",
  APAC_CREATED: "APAC_CREATED",
  APAC_UPDATED: "APAC_UPDATED",
  APAC_DELETED: "APAC_DELETED",
  APAC_PDF_CONFIRMED: "APAC_PDF_CONFIRMED",
  APAC_PDF_VIEWED: "APAC_PDF_VIEWED",
  DOCUMENT_CREATED: "DOCUMENT_CREATED",
  DOCUMENT_UPDATED: "DOCUMENT_UPDATED",
  DOCUMENT_DELETED: "DOCUMENT_DELETED",
  ITEM_CREATED: "ITEM_CREATED",
  ITEM_UPDATED: "ITEM_UPDATED",
  ITEM_DELETED: "ITEM_DELETED",
  ITEM_IMAGE_CONFIRMED: "ITEM_IMAGE_CONFIRMED",
  ITEM_MOVEMENT: "ITEM_MOVEMENT",
  ITEM_MOVEMENT_IMAGE_CONFIRMED: "ITEM_MOVEMENT_IMAGE_CONFIRMED",
  // Vacinação infantil (comunicado 2026-12-16-modulo-vacinacao-infantil).
  VACCINATION_PROFESSIONAL_CREATED: "VACCINATION_PROFESSIONAL_CREATED",
  VACCINATION_PROFESSIONAL_UPDATED: "VACCINATION_PROFESSIONAL_UPDATED",
  VACCINATION_CHILD_CREATED: "VACCINATION_CHILD_CREATED",
  VACCINATION_CHILD_UPDATED: "VACCINATION_CHILD_UPDATED",
  VACCINATION_CHILD_DEACTIVATED: "VACCINATION_CHILD_DEACTIVATED",
  VACCINATION_CHILD_REACTIVATED: "VACCINATION_CHILD_REACTIVATED",
  VACCINATION_CHILD_VIEWED: "VACCINATION_CHILD_VIEWED",
  VACCINATION_CHILD_CONCLUDED: "VACCINATION_CHILD_CONCLUDED",
  VACCINATION_CHILD_NOTE_ADDED: "VACCINATION_CHILD_NOTE_ADDED",
  VACCINATION_DOSE_SCHEDULED: "VACCINATION_DOSE_SCHEDULED",
  VACCINATION_DOSE_RESCHEDULED: "VACCINATION_DOSE_RESCHEDULED",
  VACCINATION_DOSE_SCHEDULE_CANCELED: "VACCINATION_DOSE_SCHEDULE_CANCELED",
  VACCINATION_DOSE_APPLIED: "VACCINATION_DOSE_APPLIED",
  VACCINATION_DOSE_APPLICATION_CORRECTED: "VACCINATION_DOSE_APPLICATION_CORRECTED",
  VACCINATION_CALENDAR_ENTRY_CREATED: "VACCINATION_CALENDAR_ENTRY_CREATED",
  VACCINATION_CALENDAR_ENTRY_UPDATED: "VACCINATION_CALENDAR_ENTRY_UPDATED",
  VACCINATION_CALENDAR_ENTRY_RESTORED: "VACCINATION_CALENDAR_ENTRY_RESTORED",
  VACCINATION_VACCINE_CREATED: "VACCINATION_VACCINE_CREATED",
  VACCINATION_VACCINE_UPDATED: "VACCINATION_VACCINE_UPDATED",
  // Laboratório (comunicado 2026-12-17-modulo-laboratorio): o comunicado cita estas "por exemplo"; as demais `LAB_*`
  // aparecem na lista com o código cru até serem mapeadas aqui.
  LAB_ORDER_CREATED: "LAB_ORDER_CREATED",
  LAB_ORDER_VIEWED: "LAB_ORDER_VIEWED",
  LAB_REPORT_RELEASED: "LAB_REPORT_RELEASED",
  LAB_REPORT_VIEWED: "LAB_REPORT_VIEWED",
  LAB_STOCK_MOVEMENT: "LAB_STOCK_MOVEMENT",
  LAB_STOCK_UPDATED: "LAB_STOCK_UPDATED",
  LAB_STOCK_DELETED: "LAB_STOCK_DELETED",
  LAB_ASSET_UPDATED: "LAB_ASSET_UPDATED",
  LAB_ASSET_DELETED: "LAB_ASSET_DELETED",
  // Endereço na ficha e no retorno (comunicado 2026-12-24-endereco-ficha-e-retorno-resposta).
  LAB_ORDER_ADDRESS_UPDATED: "LAB_ORDER_ADDRESS_UPDATED",
  PRONTUARIO_RETURN_ADDRESS_UPDATED: "PRONTUARIO_RETURN_ADDRESS_UPDATED",
  // Assistente de ajuda (comunicado 2026-12-17-assistente-de-ajuda): só o bloqueio fica registrado.
  ASSISTANT_MESSAGE_BLOCKED: "ASSISTANT_MESSAGE_BLOCKED",
  // Perfil do usuário (comunicado 2026-12-20-perfil-do-usuario).
  PROFILE_NAME_UPDATED: "PROFILE_NAME_UPDATED",
  PROFILE_AVATAR_UPDATED: "PROFILE_AVATAR_UPDATED",
  PROFILE_PASSWORD_CHANGED: "PROFILE_PASSWORD_CHANGED",
  PLATFORM_TENANT_CREATED: "PLATFORM_TENANT_CREATED",
  PLATFORM_USER_CREATED: "PLATFORM_USER_CREATED",
  PLATFORM_USER_UPDATED: "PLATFORM_USER_UPDATED",
  PLATFORM_USER_PASSWORD_RESET: "PLATFORM_USER_PASSWORD_RESET",
  PLATFORM_USER_DELETED: "PLATFORM_USER_DELETED",
  PLATFORM_HEALTH_AGENT_CREATED: "PLATFORM_HEALTH_AGENT_CREATED",
  PLATFORM_HEALTH_AGENT_UPDATED: "PLATFORM_HEALTH_AGENT_UPDATED",
  PLATFORM_HEALTH_AGENT_DELETED: "PLATFORM_HEALTH_AGENT_DELETED",
} as const

export type ActivityAction = (typeof ACTIVITY_ACTION)[keyof typeof ACTIVITY_ACTION]

/** Área de cada ação — decide o ícone e agrupa o filtro da tela de auditoria. */
export type ActivityArea =
  | "acesso"
  | "usuarios"
  | "perfil"
  | "apacs"
  | "oficios"
  | "almoxarifado"
  | "vacinacao"
  | "laboratorio"
  | "prontuario"
  | "assistente"
  | "suporte"

export const ACTIVITY_AREA_LABEL: Record<ActivityArea, string> = {
  acesso: "Acesso",
  usuarios: "Usuários",
  perfil: "Perfil",
  apacs: "APACs",
  oficios: "Documentos",
  almoxarifado: "Almoxarifado",
  vacinacao: "Vacinação infantil",
  laboratorio: "Laboratório",
  prontuario: "Prontuário",
  assistente: "Assistente",
  suporte: "Suporte da plataforma",
}

/** Rótulo curto de cada ação (filtro) e a área a que pertence. Ordem = ordem do filtro. */
export const ACTIVITY_ACTION_META: Record<ActivityAction, { label: string; area: ActivityArea }> = {
  LOGIN: { label: "Entrou no sistema", area: "acesso" },
  LOGIN_FAILED: { label: "Tentativa de acesso falhou", area: "acesso" },
  USER_CREATED: { label: "Criou usuário", area: "usuarios" },
  USER_DELETED: { label: "Excluiu usuário", area: "usuarios" },
  PROFILE_NAME_UPDATED: { label: "Trocou o nome", area: "perfil" },
  PROFILE_AVATAR_UPDATED: { label: "Trocou a foto", area: "perfil" },
  PROFILE_PASSWORD_CHANGED: { label: "Trocou a senha", area: "perfil" },
  APAC_CREATED: { label: "Cadastrou APAC", area: "apacs" },
  APAC_UPDATED: { label: "Editou APAC", area: "apacs" },
  APAC_DELETED: { label: "Excluiu APAC", area: "apacs" },
  APAC_PDF_CONFIRMED: { label: "Enviou PDF de APAC", area: "apacs" },
  APAC_PDF_VIEWED: { label: "Abriu PDF de APAC", area: "apacs" },
  DOCUMENT_CREATED: { label: "Cadastrou documento", area: "oficios" },
  DOCUMENT_UPDATED: { label: "Editou documento", area: "oficios" },
  DOCUMENT_DELETED: { label: "Excluiu documento", area: "oficios" },
  ITEM_CREATED: { label: "Cadastrou item", area: "almoxarifado" },
  ITEM_UPDATED: { label: "Editou item", area: "almoxarifado" },
  ITEM_DELETED: { label: "Excluiu item", area: "almoxarifado" },
  ITEM_IMAGE_CONFIRMED: { label: "Enviou foto de item", area: "almoxarifado" },
  ITEM_MOVEMENT: { label: "Registrou entrada/saída", area: "almoxarifado" },
  ITEM_MOVEMENT_IMAGE_CONFIRMED: { label: "Anexou comprovante de movimentação", area: "almoxarifado" },
  VACCINATION_PROFESSIONAL_CREATED: { label: "Cadastrou profissional de vacinação", area: "vacinacao" },
  VACCINATION_PROFESSIONAL_UPDATED: { label: "Alterou profissional de vacinação", area: "vacinacao" },
  VACCINATION_CHILD_CREATED: { label: "Cadastrou criança", area: "vacinacao" },
  VACCINATION_CHILD_UPDATED: { label: "Editou criança", area: "vacinacao" },
  VACCINATION_CHILD_DEACTIVATED: { label: "Inativou criança", area: "vacinacao" },
  VACCINATION_CHILD_REACTIVATED: { label: "Reativou criança", area: "vacinacao" },
  VACCINATION_CHILD_VIEWED: { label: "Abriu a ficha de uma criança", area: "vacinacao" },
  VACCINATION_CHILD_CONCLUDED: { label: "Concluiu acompanhamento", area: "vacinacao" },
  VACCINATION_CHILD_NOTE_ADDED: { label: "Anotou vacina fora do plano", area: "vacinacao" },
  VACCINATION_DOSE_SCHEDULED: { label: "Agendou dose", area: "vacinacao" },
  VACCINATION_DOSE_RESCHEDULED: { label: "Reagendou dose", area: "vacinacao" },
  VACCINATION_DOSE_SCHEDULE_CANCELED: { label: "Cancelou agendamento de dose", area: "vacinacao" },
  VACCINATION_DOSE_APPLIED: { label: "Registrou aplicação de dose", area: "vacinacao" },
  VACCINATION_DOSE_APPLICATION_CORRECTED: { label: "Corrigiu aplicação de dose", area: "vacinacao" },
  VACCINATION_CALENDAR_ENTRY_CREATED: { label: "Criou dose no calendário", area: "vacinacao" },
  VACCINATION_CALENDAR_ENTRY_UPDATED: { label: "Editou dose do calendário", area: "vacinacao" },
  VACCINATION_CALENDAR_ENTRY_RESTORED: { label: "Restaurou dose ao padrão PNI", area: "vacinacao" },
  VACCINATION_VACCINE_CREATED: { label: "Cadastrou vacina", area: "vacinacao" },
  VACCINATION_VACCINE_UPDATED: { label: "Alterou vacina", area: "vacinacao" },
  LAB_ORDER_CREATED: { label: "Cadastrou ficha de exames", area: "laboratorio" },
  LAB_ORDER_VIEWED: { label: "Abriu a ficha de exames", area: "laboratorio" },
  LAB_REPORT_RELEASED: { label: "Liberou laudo", area: "laboratorio" },
  LAB_REPORT_VIEWED: { label: "Abriu PDF de laudo", area: "laboratorio" },
  LAB_STOCK_MOVEMENT: { label: "Movimentou estoque do laboratório", area: "laboratorio" },
  LAB_STOCK_UPDATED: { label: "Editou insumo do laboratório", area: "laboratorio" },
  LAB_STOCK_DELETED: { label: "Excluiu insumo do laboratório", area: "laboratorio" },
  LAB_ASSET_UPDATED: { label: "Editou equipamento do laboratório", area: "laboratorio" },
  LAB_ASSET_DELETED: { label: "Excluiu equipamento do laboratório", area: "laboratorio" },
  LAB_ORDER_ADDRESS_UPDATED: { label: "Alterou o endereço da ficha", area: "laboratorio" },
  PRONTUARIO_RETURN_ADDRESS_UPDATED: { label: "Alterou o local de um retorno", area: "prontuario" },
  ASSISTANT_MESSAGE_BLOCKED: { label: "Mensagem bloqueada no assistente", area: "assistente" },
  PLATFORM_TENANT_CREATED: { label: "Cadastrou o município", area: "suporte" },
  PLATFORM_USER_CREATED: { label: "Criou usuário", area: "suporte" },
  PLATFORM_USER_UPDATED: { label: "Alterou usuário", area: "suporte" },
  PLATFORM_USER_PASSWORD_RESET: { label: "Redefiniu senha", area: "suporte" },
  PLATFORM_USER_DELETED: { label: "Excluiu usuário", area: "suporte" },
  PLATFORM_HEALTH_AGENT_CREATED: { label: "Cadastrou ACS", area: "suporte" },
  PLATFORM_HEALTH_AGENT_UPDATED: { label: "Alterou ACS", area: "suporte" },
  PLATFORM_HEALTH_AGENT_DELETED: { label: "Excluiu ACS", area: "suporte" },
}

export const ACTIVITY_ACTION_LIST = Object.keys(ACTIVITY_ACTION_META) as ActivityAction[]

export function isActivityAction(value: string): value is ActivityAction {
  return value in ACTIVITY_ACTION_META
}

/** Campos editáveis da APAC (`PATCH /apacs/:id`) — `APAC_UPDATED` traz só os nomes deles. */
const APAC_FIELD_LABEL: Record<string, string> = {
  name: "nome",
  acs: "ACS",
  procedure: "procedimento",
  municipality: "município",
  status: "status",
}

const text = (value: unknown) => (typeof value === "string" && value.trim() !== "" ? value : null)

function roleLabel(value: unknown) {
  const role = text(value)
  return role === null ? null : (USER_ROLE_LABEL[role as UserRole] ?? role)
}

/** `APAC_UPDATED`: os nomes dos campos podem vir como lista em `details` ou em `details.fields`. */
function changedFields(details: Record<string, unknown>) {
  const raw = Array.isArray(details.fields) ? details.fields : Array.isArray(details) ? details : Object.keys(details)
  const fields = raw.filter((field): field is string => typeof field === "string")
  return fields.length === 0 ? null : `Campos: ${fields.map((field) => APAC_FIELD_LABEL[field] ?? field).join(", ")}`
}

/** "Rotavírus humano (2ª dose)" — `vaccine`/`dose_label` das ações de dose e de calendário; sem nome de criança. */
function doseLabel(details: Record<string, unknown>) {
  const vaccine = text(details.vaccine)
  const dose = text(details.dose_label)
  if (vaccine === null) return null
  return dose === null ? vaccine : `${vaccine} (${dose})`
}

/** `VACCINATION_CHILD_UPDATED` traz os nomes dos campos em `details.fields`. */
const CHILD_FIELD_LABEL: Record<string, string> = {
  name: "nome",
  birth_date: "nascimento",
  guardian_name: "responsável",
  guardian_phone: "telefone do responsável",
  has_allergy: "alergia",
  allergy_description: "descrição da alergia",
  notes: "observações",
}

function childFields(details: Record<string, unknown>) {
  const fields = Array.isArray(details.fields) ? details.fields.filter((f): f is string => typeof f === "string") : []
  return fields.length === 0 ? null : `Campos: ${fields.map((field) => CHILD_FIELD_LABEL[field] ?? field).join(", ")}`
}

/** `details.changes` do calendário: `{ campo: { de, para } }` — só os nomes dos campos viram detalhe. */
const CALENDAR_FIELD_LABEL: Record<string, string> = {
  dose_label: "rótulo da dose",
  recommended_age_months: "idade recomendada",
  min_age_days: "idade mínima",
  max_age_days: "idade máxima",
  notes: "observação",
  counts_for_completion: "conta para a conclusão",
  active: "ativa",
  name: "nome",
}

function calendarChanges(details: Record<string, unknown>) {
  const changes = details.changes
  if (typeof changes !== "object" || changes === null) return null
  const keys = Object.keys(changes)
  return keys.length === 0 ? null : `Campos: ${keys.map((key) => CALENDAR_FIELD_LABEL[key] ?? key).join(", ")}`
}

/** `details.reasons` do bloqueio do assistente: só as categorias, nunca o texto digitado. */
const BLOCKED_REASON_LABEL: Record<string, string> = {
  NUMERO: "número",
  EMAIL: "e-mail",
  DATA: "data",
  NOME: "nome",
  ENDERECO: "endereço",
}

function blockedReasons(details: Record<string, unknown>) {
  const reasons = Array.isArray(details.reasons)
    ? details.reasons.filter((r): r is string => typeof r === "string")
    : []
  return reasons.length === 0 ? null : `Motivo: ${reasons.map((r) => BLOCKED_REASON_LABEL[r] ?? r).join(", ")}`
}

export type ActivityDescription = {
  /** Quem fez: nome do usuário, autor da plataforma ou um texto neutro. */
  actor: string
  /** Cargo de quem fez, quando há usuário. */
  actorRole: string | null
  /** O que foi feito, já em frase ("abriu o PDF de uma APAC"). */
  text: string
  /** Complemento (campos alterados, cargo do usuário criado…). */
  detail: string | null
  area: ActivityArea | null
}

/**
 * Frase de um registro de atividade. Os alvos (APAC, ofício, item) vêm só como id — a rota não traz
 * nome de paciente, e o front não busca por id —, então a frase fala em "uma APAC", "um ofício".
 */
export function describeActivity(log: ActivityLogDto): ActivityDescription {
  const details = log.details ?? {}
  const area = isActivityAction(log.action) ? ACTIVITY_ACTION_META[log.action].area : null

  if (log.action.startsWith("PLATFORM_")) {
    // Mesmo formato de `details` das ações de suporte do `GET /notifications`: o complemento
    // (o que mudou, motivo) vem de lá; a frase aqui é com verbo, porque o autor vem antes.
    const support = describeSupportAction({ ...log, details: details as SupportActionDetails })
    const userName = text(details.userName) ?? text(details.name) ?? "um usuário"
    const created = roleLabel(details.role)
    const platformText: Record<string, string> = {
      PLATFORM_TENANT_CREATED: "cadastrou o município na plataforma",
      PLATFORM_USER_CREATED: `criou o usuário ${userName}`,
      PLATFORM_USER_UPDATED: `alterou os dados de ${userName}`,
      PLATFORM_USER_PASSWORD_RESET: `redefiniu a senha de ${userName}`,
      PLATFORM_USER_DELETED: `excluiu o usuário ${userName}`,
    }
    return {
      actor: text(details.platformAdmin) ?? "Suporte da plataforma",
      actorRole: "Suporte da plataforma",
      text: platformText[log.action] ?? support.title,
      detail:
        log.action === ACTIVITY_ACTION.PLATFORM_USER_CREATED && created !== null ? `Cargo: ${created}` : support.detail,
      area: "suporte",
    }
  }

  const actor =
    log.user?.name ??
    (log.action === ACTIVITY_ACTION.LOGIN_FAILED
      ? "CPF não cadastrado"
      : text(details.deletedUserId) === null
        ? "Usuário desconhecido"
        : "Usuário excluído")
  const actorRole = log.user === null ? null : (USER_ROLE_LABEL[log.user.role] ?? log.user.role)
  const name = text(details.name)
  const createdRole = roleLabel(details.role)

  const base = { actor, actorRole, area }

  switch (log.action) {
    case ACTIVITY_ACTION.LOGIN:
      return { ...base, text: "entrou no sistema", detail: null }
    case ACTIVITY_ACTION.LOGIN_FAILED:
      return { ...base, text: "tentou entrar no sistema, sem sucesso", detail: null }
    case ACTIVITY_ACTION.USER_CREATED:
      return {
        ...base,
        text: name === null ? "criou um usuário" : `criou o usuário ${name}`,
        detail: createdRole === null ? null : `Cargo: ${createdRole}`,
      }
    case ACTIVITY_ACTION.USER_DELETED:
      return {
        ...base,
        text: name === null ? "excluiu um usuário" : `excluiu o usuário ${name}`,
        detail: createdRole === null ? null : `Cargo: ${createdRole}`,
      }
    case ACTIVITY_ACTION.PROFILE_NAME_UPDATED: {
      const from = text(details.from)
      const to = text(details.to)
      return {
        ...base,
        text: "trocou o próprio nome",
        detail: from !== null && to !== null ? `De ${from} para ${to}` : null,
      }
    }
    case ACTIVITY_ACTION.PROFILE_AVATAR_UPDATED:
      return { ...base, text: "trocou a própria foto", detail: null }
    case ACTIVITY_ACTION.PROFILE_PASSWORD_CHANGED:
      return {
        ...base,
        text: "trocou a própria senha",
        detail: details.sessionsRevoked === true ? "As outras sessões foram encerradas" : null,
      }
    case ACTIVITY_ACTION.APAC_CREATED:
      return { ...base, text: "cadastrou uma APAC", detail: null }
    case ACTIVITY_ACTION.APAC_UPDATED:
      return { ...base, text: "editou uma APAC", detail: changedFields(details) }
    case ACTIVITY_ACTION.APAC_DELETED:
      return { ...base, text: "excluiu uma APAC", detail: null }
    case ACTIVITY_ACTION.APAC_PDF_CONFIRMED:
      return { ...base, text: "enviou o PDF de uma APAC", detail: null }
    case ACTIVITY_ACTION.APAC_PDF_VIEWED:
      return { ...base, text: "abriu o PDF de uma APAC", detail: null }
    case ACTIVITY_ACTION.DOCUMENT_CREATED:
      return { ...base, text: "cadastrou um documento", detail: null }
    case ACTIVITY_ACTION.DOCUMENT_UPDATED:
      return { ...base, text: "editou um documento", detail: null }
    case ACTIVITY_ACTION.DOCUMENT_DELETED:
      return { ...base, text: "excluiu um documento", detail: null }
    case ACTIVITY_ACTION.ITEM_CREATED:
      return { ...base, text: name === null ? "cadastrou um item" : `cadastrou o item ${name}`, detail: null }
    case ACTIVITY_ACTION.ITEM_UPDATED:
      return { ...base, text: name === null ? "editou um item" : `editou o item ${name}`, detail: null }
    case ACTIVITY_ACTION.ITEM_DELETED:
      return { ...base, text: name === null ? "excluiu um item" : `excluiu o item ${name}`, detail: null }
    case ACTIVITY_ACTION.ITEM_IMAGE_CONFIRMED:
      return { ...base, text: "enviou a foto de um item", detail: null }
    case ACTIVITY_ACTION.ITEM_MOVEMENT:
      return { ...base, text: "registrou uma entrada/saída no almoxarifado", detail: null }
    case ACTIVITY_ACTION.ITEM_MOVEMENT_IMAGE_CONFIRMED:
      return {
        ...base,
        text:
          name === null
            ? "anexou o comprovante de uma movimentação"
            : `anexou o comprovante de uma movimentação de ${name}`,
        detail: null,
      }
    case ACTIVITY_ACTION.VACCINATION_PROFESSIONAL_CREATED:
      return {
        ...base,
        text: name === null ? "cadastrou um profissional de vacinação" : `cadastrou o profissional ${name}`,
        detail: null,
      }
    case ACTIVITY_ACTION.VACCINATION_PROFESSIONAL_UPDATED:
      return {
        ...base,
        text: name === null ? "alterou um profissional de vacinação" : `alterou o profissional ${name}`,
        detail: null,
      }
    // O nome da criança chega em `details` em algumas ações, mas a auditoria não o mostra (dado de saúde).
    case ACTIVITY_ACTION.VACCINATION_CHILD_CREATED:
      return { ...base, text: "cadastrou uma criança na vacinação", detail: null }
    case ACTIVITY_ACTION.VACCINATION_CHILD_VIEWED:
      return { ...base, text: "abriu a ficha de uma criança na vacinação", detail: null }
    case ACTIVITY_ACTION.VACCINATION_CHILD_UPDATED:
      return { ...base, text: "editou o cadastro de uma criança", detail: childFields(details) }
    case ACTIVITY_ACTION.VACCINATION_CHILD_DEACTIVATED:
      return { ...base, text: "inativou uma criança na vacinação", detail: null }
    case ACTIVITY_ACTION.VACCINATION_CHILD_REACTIVATED:
      return { ...base, text: "reativou uma criança na vacinação", detail: null }
    case ACTIVITY_ACTION.VACCINATION_CHILD_CONCLUDED:
      return { ...base, text: "concluiu o acompanhamento vacinal de uma criança", detail: null }
    case ACTIVITY_ACTION.VACCINATION_CHILD_NOTE_ADDED:
      return { ...base, text: "anotou uma vacina aplicada fora do plano", detail: null }
    case ACTIVITY_ACTION.VACCINATION_DOSE_SCHEDULED:
      return { ...base, text: "agendou uma dose", detail: doseLabel(details) }
    case ACTIVITY_ACTION.VACCINATION_DOSE_RESCHEDULED:
      return { ...base, text: "reagendou uma dose", detail: doseLabel(details) }
    case ACTIVITY_ACTION.VACCINATION_DOSE_SCHEDULE_CANCELED:
      return { ...base, text: "cancelou o agendamento de uma dose", detail: doseLabel(details) }
    case ACTIVITY_ACTION.VACCINATION_DOSE_APPLIED:
      return { ...base, text: "registrou a aplicação de uma dose", detail: doseLabel(details) }
    case ACTIVITY_ACTION.VACCINATION_DOSE_APPLICATION_CORRECTED:
      return {
        ...base,
        text: details.undone === true ? "desfez a aplicação de uma dose" : "corrigiu a aplicação de uma dose",
        detail: doseLabel(details),
      }
    case ACTIVITY_ACTION.VACCINATION_CALENDAR_ENTRY_CREATED:
      return { ...base, text: "criou uma dose no calendário de vacinação", detail: doseLabel(details) }
    case ACTIVITY_ACTION.VACCINATION_CALENDAR_ENTRY_UPDATED:
      return {
        ...base,
        text: "editou uma dose do calendário de vacinação",
        detail: [doseLabel(details), calendarChanges(details)].filter((part) => part !== null).join(" · ") || null,
      }
    case ACTIVITY_ACTION.VACCINATION_CALENDAR_ENTRY_RESTORED:
      return {
        ...base,
        text: "restaurou uma dose do calendário ao padrão PNI",
        detail: [doseLabel(details), calendarChanges(details)].filter((part) => part !== null).join(" · ") || null,
      }
    case ACTIVITY_ACTION.VACCINATION_VACCINE_CREATED:
      return { ...base, text: name === null ? "cadastrou uma vacina" : `cadastrou a vacina ${name}`, detail: null }
    case ACTIVITY_ACTION.VACCINATION_VACCINE_UPDATED:
      return { ...base, text: "alterou uma vacina do catálogo", detail: calendarChanges(details) }
    case ACTIVITY_ACTION.ASSISTANT_MESSAGE_BLOCKED:
      return { ...base, text: "teve uma mensagem bloqueada no assistente de ajuda", detail: blockedReasons(details) }
    default:
      return { ...base, text: log.action, detail: null }
  }
}
