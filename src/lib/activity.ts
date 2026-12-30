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
  // Laboratório (comunicado 2026-12-17-modulo-laboratorio).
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
  // Demais ações da API (comunicado 2026-12-29-auditoria-por-modulo).
  LAB_ORDER_NOTE_UPDATED: "LAB_ORDER_NOTE_UPDATED",
  LAB_ORDER_EXAMS_REVISED: "LAB_ORDER_EXAMS_REVISED",
  LAB_ORDER_STATUS_CHANGED: "LAB_ORDER_STATUS_CHANGED",
  LAB_ORDER_SCHEDULED: "LAB_ORDER_SCHEDULED",
  LAB_ORDER_OVERBOOKED: "LAB_ORDER_OVERBOOKED",
  LAB_SLOT_CREATED: "LAB_SLOT_CREATED",
  LAB_SLOTS_CREATED: "LAB_SLOTS_CREATED",
  LAB_SLOT_BLOCKED: "LAB_SLOT_BLOCKED",
  LAB_EXAM_CREATED: "LAB_EXAM_CREATED",
  LAB_EXAM_TOGGLED: "LAB_EXAM_TOGGLED",
  LAB_REPORT_UPLOADED: "LAB_REPORT_UPLOADED",
  LAB_REPORT_CONFIRMED: "LAB_REPORT_CONFIRMED",
  LAB_REPORT_REJECTED: "LAB_REPORT_REJECTED",
  LAB_REPORT_CORRECTION_STARTED: "LAB_REPORT_CORRECTION_STARTED",
  LAB_STOCK_CREATED: "LAB_STOCK_CREATED",
  LAB_ASSET_CREATED: "LAB_ASSET_CREATED",
  LAB_ASSET_SUPPLY_LINKED: "LAB_ASSET_SUPPLY_LINKED",
  LAB_ASSET_MAINTENANCE_STARTED: "LAB_ASSET_MAINTENANCE_STARTED",
  LAB_ASSET_MAINTENANCE_FINISHED: "LAB_ASSET_MAINTENANCE_FINISHED",
  PRONTUARIO_LAB_REPORT_OPENED: "PRONTUARIO_LAB_REPORT_OPENED",
  PRONTUARIO_LAB_REPORT_READ: "PRONTUARIO_LAB_REPORT_READ",
  PRONTUARIO_LAB_ANALYSIS_SAVED: "PRONTUARIO_LAB_ANALYSIS_SAVED",
  PRONTUARIO_LAB_ANALYSIS_CONCLUDED: "PRONTUARIO_LAB_ANALYSIS_CONCLUDED",
  PRONTUARIO_LAB_MESSAGE_SENT: "PRONTUARIO_LAB_MESSAGE_SENT",
  PRONTUARIO_LAB_MESSAGES_VIEWED: "PRONTUARIO_LAB_MESSAGES_VIEWED",
  PRONTUARIO_LAB_MESSAGES_READ: "PRONTUARIO_LAB_MESSAGES_READ",
  PRONTUARIO_EVOLUTION_CREATED: "PRONTUARIO_EVOLUTION_CREATED",
  PRONTUARIO_EVOLUTION_SAVED: "PRONTUARIO_EVOLUTION_SAVED",
  PRONTUARIO_EVOLUTION_CONCLUDED: "PRONTUARIO_EVOLUTION_CONCLUDED",
  PRONTUARIO_EVOLUTION_RECTIFIED: "PRONTUARIO_EVOLUTION_RECTIFIED",
  PRONTUARIO_EVOLUTION_VIEWED: "PRONTUARIO_EVOLUTION_VIEWED",
  PRONTUARIO_RETURN_REQUESTED: "PRONTUARIO_RETURN_REQUESTED",
  PRONTUARIO_RETURN_SCHEDULED: "PRONTUARIO_RETURN_SCHEDULED",
  PRONTUARIO_RETURN_RESCHEDULED: "PRONTUARIO_RETURN_RESCHEDULED",
  PRONTUARIO_RETURN_CANCELLED: "PRONTUARIO_RETURN_CANCELLED",
  PRONTUARIO_RETURN_ATTENDANCE: "PRONTUARIO_RETURN_ATTENDANCE",
  PRONTUARIO_RETURN_VIEWED: "PRONTUARIO_RETURN_VIEWED",
  PRONTUARIO_EXPORTED: "PRONTUARIO_EXPORTED",
  PATIENT_VIEWED: "PATIENT_VIEWED",
  PATIENT_UPDATED: "PATIENT_UPDATED",
  APAC_REVIEW_FORWARDED: "APAC_REVIEW_FORWARDED",
  APAC_REVIEW_REQUESTED_MORE: "APAC_REVIEW_REQUESTED_MORE",
  APAC_REVIEW_CONCLUDED: "APAC_REVIEW_CONCLUDED",
  APAC_REVIEW_VIEWED: "APAC_REVIEW_VIEWED",
  APAC_REVIEW_READ: "APAC_REVIEW_READ",
  APAC_REVIEW_DRAFT_SAVED: "APAC_REVIEW_DRAFT_SAVED",
  APAC_REVIEW_RESPONDED: "APAC_REVIEW_RESPONDED",
  APAC_REVIEW_ATTACHMENT_CONFIRMED: "APAC_REVIEW_ATTACHMENT_CONFIRMED",
  APAC_REVIEW_ATTACHMENT_OPENED: "APAC_REVIEW_ATTACHMENT_OPENED",
  HEALTH_AGENT_CREATED: "HEALTH_AGENT_CREATED",
  HEALTH_AGENT_UPDATED: "HEALTH_AGENT_UPDATED",
  HEALTH_AGENT_DELETED: "HEALTH_AGENT_DELETED",
  HEALTH_UNIT_CREATED: "HEALTH_UNIT_CREATED",
  HEALTH_UNIT_UPDATED: "HEALTH_UNIT_UPDATED",
  PATIENT_CREATED: "PATIENT_CREATED",
  PLATFORM_HEALTH_UNIT_CREATED: "PLATFORM_HEALTH_UNIT_CREATED",
  PLATFORM_HEALTH_UNIT_UPDATED: "PLATFORM_HEALTH_UNIT_UPDATED",
} as const

export type ActivityAction = (typeof ACTIVITY_ACTION)[keyof typeof ACTIVITY_ACTION]

/** Área de cada ação — decide o ícone e agrupa o filtro da tela de auditoria. */
export type ActivityArea =
  | "acesso"
  | "usuarios"
  | "perfil"
  | "cadastros"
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
  cadastros: "Pacientes e ACS",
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
  LAB_ORDER_NOTE_UPDATED: { label: "Alterou a anotação da ficha", area: "laboratorio" },
  LAB_ORDER_EXAMS_REVISED: { label: "Revisou os exames da ficha", area: "laboratorio" },
  LAB_ORDER_STATUS_CHANGED: { label: "Mudou a situação da ficha", area: "laboratorio" },
  LAB_ORDER_SCHEDULED: { label: "Agendou coleta", area: "laboratorio" },
  LAB_ORDER_OVERBOOKED: { label: "Autorizou encaixe", area: "laboratorio" },
  LAB_SLOT_CREATED: { label: "Criou horário de coleta", area: "laboratorio" },
  LAB_SLOTS_CREATED: { label: "Criou horários de coleta", area: "laboratorio" },
  LAB_SLOT_BLOCKED: { label: "Alterou o bloqueio de horário", area: "laboratorio" },
  LAB_EXAM_CREATED: { label: "Cadastrou exame", area: "laboratorio" },
  LAB_EXAM_TOGGLED: { label: "Ativou ou desativou exame", area: "laboratorio" },
  LAB_REPORT_UPLOADED: { label: "Iniciou o envio de laudo", area: "laboratorio" },
  LAB_REPORT_CONFIRMED: { label: "Anexou laudo", area: "laboratorio" },
  LAB_REPORT_REJECTED: { label: "Recusou laudo", area: "laboratorio" },
  LAB_REPORT_CORRECTION_STARTED: { label: "Iniciou retificação de laudo", area: "laboratorio" },
  LAB_STOCK_CREATED: { label: "Cadastrou insumo do laboratório", area: "laboratorio" },
  LAB_ASSET_CREATED: { label: "Cadastrou equipamento do laboratório", area: "laboratorio" },
  LAB_ASSET_SUPPLY_LINKED: { label: "Vinculou insumo a equipamento", area: "laboratorio" },
  LAB_ASSET_MAINTENANCE_STARTED: { label: "Iniciou manutenção", area: "laboratorio" },
  LAB_ASSET_MAINTENANCE_FINISHED: { label: "Concluiu manutenção", area: "laboratorio" },
  PRONTUARIO_LAB_REPORT_OPENED: { label: "Abriu laudo no prontuário", area: "prontuario" },
  PRONTUARIO_LAB_REPORT_READ: { label: "Visualizou laudo", area: "prontuario" },
  PRONTUARIO_LAB_ANALYSIS_SAVED: { label: "Salvou rascunho de análise", area: "prontuario" },
  PRONTUARIO_LAB_ANALYSIS_CONCLUDED: { label: "Concluiu análise de laudo", area: "prontuario" },
  PRONTUARIO_LAB_MESSAGE_SENT: { label: "Enviou mensagem sobre laudo", area: "prontuario" },
  PRONTUARIO_LAB_MESSAGES_VIEWED: { label: "Abriu mensagens do laudo", area: "prontuario" },
  PRONTUARIO_LAB_MESSAGES_READ: { label: "Leu mensagens do laudo", area: "prontuario" },
  PRONTUARIO_EVOLUTION_CREATED: { label: "Criou evolução clínica", area: "prontuario" },
  PRONTUARIO_EVOLUTION_SAVED: { label: "Salvou evolução clínica", area: "prontuario" },
  PRONTUARIO_EVOLUTION_CONCLUDED: { label: "Concluiu evolução clínica", area: "prontuario" },
  PRONTUARIO_EVOLUTION_RECTIFIED: { label: "Retificou evolução clínica", area: "prontuario" },
  PRONTUARIO_EVOLUTION_VIEWED: { label: "Abriu evolução clínica", area: "prontuario" },
  PRONTUARIO_RETURN_REQUESTED: { label: "Pediu retorno", area: "prontuario" },
  PRONTUARIO_RETURN_SCHEDULED: { label: "Agendou retorno", area: "prontuario" },
  PRONTUARIO_RETURN_RESCHEDULED: { label: "Reagendou retorno", area: "prontuario" },
  PRONTUARIO_RETURN_CANCELLED: { label: "Cancelou retorno", area: "prontuario" },
  PRONTUARIO_RETURN_ATTENDANCE: { label: "Registrou comparecimento", area: "prontuario" },
  PRONTUARIO_RETURN_VIEWED: { label: "Abriu retorno", area: "prontuario" },
  PRONTUARIO_EXPORTED: { label: "Gerou o PDF do prontuário", area: "prontuario" },
  PATIENT_VIEWED: { label: "Abriu a ficha do paciente", area: "cadastros" },
  PATIENT_UPDATED: { label: "Editou paciente", area: "cadastros" },
  APAC_REVIEW_FORWARDED: { label: "Devolveu APAC com pendência", area: "apacs" },
  APAC_REVIEW_REQUESTED_MORE: { label: "Pediu complemento da pendência", area: "apacs" },
  APAC_REVIEW_CONCLUDED: { label: "Conferiu pendência de APAC", area: "apacs" },
  APAC_REVIEW_VIEWED: { label: "Abriu pendência de APAC", area: "apacs" },
  APAC_REVIEW_READ: { label: "Leu pendência de APAC", area: "apacs" },
  APAC_REVIEW_DRAFT_SAVED: { label: "Salvou rascunho de resposta", area: "apacs" },
  APAC_REVIEW_RESPONDED: { label: "Respondeu pendência de APAC", area: "apacs" },
  APAC_REVIEW_ATTACHMENT_CONFIRMED: { label: "Anexou arquivo à pendência", area: "apacs" },
  APAC_REVIEW_ATTACHMENT_OPENED: { label: "Abriu anexo de pendência", area: "apacs" },
  HEALTH_AGENT_CREATED: { label: "Cadastrou ACS", area: "cadastros" },
  HEALTH_AGENT_UPDATED: { label: "Alterou ACS", area: "cadastros" },
  HEALTH_AGENT_DELETED: { label: "Excluiu ACS", area: "cadastros" },
  HEALTH_UNIT_CREATED: { label: "Cadastrou unidade de saúde", area: "cadastros" },
  HEALTH_UNIT_UPDATED: { label: "Alterou unidade de saúde", area: "cadastros" },
  PATIENT_CREATED: { label: "Cadastrou paciente", area: "cadastros" },
  PLATFORM_HEALTH_UNIT_CREATED: { label: "Cadastrou unidade de saúde", area: "suporte" },
  PLATFORM_HEALTH_UNIT_UPDATED: { label: "Alterou unidade de saúde", area: "suporte" },
}

/** Frase das ações que não dependem de `details`. */
const SIMPLE_TEXT: Partial<Record<string, string>> = {
  LAB_ORDER_NOTE_UPDATED: "alterou a anotação interna de uma ficha",
  LAB_ORDER_EXAMS_REVISED: "revisou os exames de uma ficha",
  LAB_ORDER_STATUS_CHANGED: "mudou a situação de uma ficha",
  LAB_ORDER_SCHEDULED: "agendou uma coleta",
  LAB_ORDER_OVERBOOKED: "autorizou um encaixe na agenda",
  LAB_SLOT_CREATED: "criou um horário de coleta",
  LAB_SLOTS_CREATED: "criou horários de coleta",
  LAB_SLOT_BLOCKED: "alterou o bloqueio de um horário de coleta",
  LAB_EXAM_CREATED: "cadastrou um exame no catálogo",
  LAB_EXAM_TOGGLED: "ativou ou desativou um exame",
  LAB_REPORT_UPLOADED: "iniciou o envio de um laudo",
  LAB_REPORT_CONFIRMED: "anexou o PDF de um laudo",
  LAB_REPORT_REJECTED: "recusou um laudo para correção",
  LAB_REPORT_CORRECTION_STARTED: "iniciou a retificação de um laudo",
  LAB_STOCK_CREATED: "cadastrou um insumo do laboratório",
  LAB_ASSET_CREATED: "cadastrou um equipamento do laboratório",
  LAB_ASSET_SUPPLY_LINKED: "alterou o vínculo de um insumo com um equipamento",
  LAB_ASSET_MAINTENANCE_STARTED: "iniciou a manutenção de um equipamento",
  LAB_ASSET_MAINTENANCE_FINISHED: "concluiu a manutenção de um equipamento",
  PRONTUARIO_LAB_REPORT_OPENED: "abriu o PDF de um laudo no prontuário",
  PRONTUARIO_LAB_REPORT_READ: "visualizou um laudo",
  PRONTUARIO_LAB_ANALYSIS_SAVED: "salvou o rascunho da análise de um laudo",
  PRONTUARIO_LAB_ANALYSIS_CONCLUDED: "marcou um laudo como analisado",
  PRONTUARIO_LAB_MESSAGE_SENT: "enviou uma mensagem sobre um laudo",
  PRONTUARIO_LAB_MESSAGES_VIEWED: "abriu as mensagens de um laudo",
  PRONTUARIO_LAB_MESSAGES_READ: "leu as mensagens de um laudo",
  PRONTUARIO_EVOLUTION_CREATED: "criou uma evolução clínica",
  PRONTUARIO_EVOLUTION_SAVED: "salvou o rascunho de uma evolução clínica",
  PRONTUARIO_EVOLUTION_CONCLUDED: "concluiu uma evolução clínica",
  PRONTUARIO_EVOLUTION_RECTIFIED: "iniciou a retificação de uma evolução clínica",
  PRONTUARIO_EVOLUTION_VIEWED: "abriu uma evolução clínica",
  PRONTUARIO_RETURN_REQUESTED: "pediu o retorno de um paciente",
  PRONTUARIO_RETURN_SCHEDULED: "agendou um retorno",
  PRONTUARIO_RETURN_RESCHEDULED: "reagendou um retorno",
  PRONTUARIO_RETURN_CANCELLED: "cancelou um retorno",
  PRONTUARIO_RETURN_ATTENDANCE: "registrou o comparecimento em um retorno",
  PRONTUARIO_RETURN_VIEWED: "abriu um retorno",
  PRONTUARIO_EXPORTED: "gerou o PDF do prontuário de um paciente",
  PATIENT_VIEWED: "abriu a ficha de um paciente",
  PATIENT_UPDATED: "editou o cadastro de um paciente",
  PATIENT_CREATED: "cadastrou um paciente",
  HEALTH_UNIT_CREATED: "cadastrou uma unidade de saúde",
  HEALTH_UNIT_UPDATED: "alterou uma unidade de saúde",
  APAC_REVIEW_FORWARDED: "enviou uma pendência de APAC ao médico",
  APAC_REVIEW_REQUESTED_MORE: "pediu complemento de uma pendência de APAC",
  APAC_REVIEW_CONCLUDED: "conferiu a resposta de uma pendência de APAC",
  APAC_REVIEW_VIEWED: "abriu uma pendência de APAC",
  APAC_REVIEW_READ: "leu uma pendência de APAC",
  APAC_REVIEW_DRAFT_SAVED: "salvou o rascunho da resposta a uma pendência",
  APAC_REVIEW_RESPONDED: "respondeu uma pendência de APAC",
  APAC_REVIEW_ATTACHMENT_CONFIRMED: "anexou um arquivo a uma pendência de APAC",
  APAC_REVIEW_ATTACHMENT_OPENED: "abriu um anexo de pendência de APAC",
  LAB_ORDER_CREATED: "cadastrou uma ficha de exames",
  LAB_ORDER_VIEWED: "abriu uma ficha de exames",
  LAB_ORDER_ADDRESS_UPDATED: "alterou o endereço de uma ficha",
  LAB_REPORT_VIEWED: "abriu o PDF de um laudo",
  LAB_REPORT_RELEASED: "liberou um laudo",
  LAB_STOCK_UPDATED: "editou um insumo do laboratório",
  LAB_STOCK_MOVEMENT: "movimentou o estoque do laboratório",
  LAB_STOCK_DELETED: "excluiu um insumo do laboratório",
  LAB_ASSET_UPDATED: "editou um equipamento do laboratório",
  LAB_ASSET_DELETED: "excluiu um equipamento do laboratório",
  PRONTUARIO_RETURN_ADDRESS_UPDATED: "alterou o local de um retorno",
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
      PLATFORM_HEALTH_UNIT_CREATED: "cadastrou uma unidade de saúde",
      PLATFORM_HEALTH_UNIT_UPDATED: "alterou uma unidade de saúde",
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
    case ACTIVITY_ACTION.HEALTH_AGENT_CREATED:
      return { ...base, text: name === null ? "cadastrou um ACS" : `cadastrou o ACS ${name}`, detail: null }
    case ACTIVITY_ACTION.HEALTH_AGENT_UPDATED:
      return { ...base, text: name === null ? "alterou um ACS" : `alterou o ACS ${name}`, detail: null }
    case ACTIVITY_ACTION.HEALTH_AGENT_DELETED:
      return { ...base, text: name === null ? "excluiu um ACS" : `excluiu o ACS ${name}`, detail: null }
    default:
      return { ...base, text: SIMPLE_TEXT[log.action] ?? log.action, detail: null }
  }
}
