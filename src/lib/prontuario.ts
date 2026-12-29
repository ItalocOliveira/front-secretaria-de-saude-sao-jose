import type { AnalysisStatus, EvolutionStatus, ReviewReason, ReviewState, TimelineType } from "@/api/prontuario"

/** Limites dos contratos `2026-12-21-prontuario-*`. */
export const PRONTUARIO_MAX_TEXT = 4000
export const PRONTUARIO_MAX_CID = 200
export const PRONTUARIO_MAX_CORRECTION = 1000
export const PRONTUARIO_MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024
export const PRONTUARIO_MAX_ATTACHMENTS = 10
export const PRONTUARIO_ATTACHMENT_TYPES: readonly string[] = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]

export const ANALYSIS_STATUS_LABEL: Record<AnalysisStatus, string> = {
  NAO_ANALISADO: "Não analisado",
  RASCUNHO: "Rascunho",
  ANALISADO: "Analisado",
}

export const ANALYSIS_STATUS_BADGE = {
  NAO_ANALISADO: "outline",
  RASCUNHO: "warning",
  ANALISADO: "success",
} as const satisfies Record<AnalysisStatus, string>

export const EVOLUTION_STATUS_LABEL: Record<EvolutionStatus, string> = {
  RASCUNHO: "Rascunho",
  CONCLUIDA: "Concluída",
  SUBSTITUIDA: "Substituída",
}

export const EVOLUTION_STATUS_BADGE = {
  RASCUNHO: "warning",
  CONCLUIDA: "success",
  SUBSTITUIDA: "outline",
} as const satisfies Record<EvolutionStatus, string>

export const REVIEW_STATE_LABEL: Record<ReviewState, string> = {
  AGUARDANDO_LEITURA: "Aguardando leitura do médico",
  LIDA: "Lida",
  REVISADA: "Revisada",
  CONFERIDA: "Concluída",
  RETORNADA: "Retornada",
}

/** Verde em `REVISADA` (resposta enviada, **não** aprovação) e em `CONFERIDA` (concluída). */
export const REVIEW_STATE_BADGE = {
  AGUARDANDO_LEITURA: "secondary",
  LIDA: "info",
  REVISADA: "success",
  CONFERIDA: "success",
  RETORNADA: "warning",
} as const satisfies Record<ReviewState, string>

export const REVIEW_REASON_LABEL: Record<ReviewReason, string> = {
  COMPLEMENTO_JUSTIFICATIVA: "Complemento de justificativa",
  CORRECAO_DADOS: "Correção de dados",
  DOCUMENTO_FALTANTE: "Documento faltante",
  OUTRO: "Outro",
}

const INSTANT = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Fortaleza",
  dateStyle: "short",
  timeStyle: "short",
})

export function formatProntuarioInstant(value: string | null) {
  return value === null ? "—" : INSTANT.format(new Date(value))
}

/** `YYYY-MM-DD` de hoje em Fortaleza (teto do dia do atendimento). */
export function todayInFortaleza() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza" }).format(new Date())
}

/** Dia (`YYYY-MM-DD`) de um instante, em Fortaleza. */
export function dayInFortaleza(value: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza" }).format(new Date(value))
}

export function formatDay(value: string) {
  return dayInFortaleza(value).split("-").reverse().join("/")
}

/** `location.state` do sino para abrir uma pendência (`reviewId` é o do turno). Nada disso vai para a URL. */
export type DoctorReviewLocationState = { reviewId: string }
export type SentReviewLocationState = { apacId: string; label: string; patientName: string }

export const TIMELINE_TYPE_LABEL: Record<TimelineType, string> = {
  APAC: "APAC",
  PENDENCIA_APAC: "Pendência de APAC",
  PEDIDO_LABORATORIO: "Pedido de exame",
  LAUDO: "Laudo",
  EVOLUCAO: "Evolução",
  RETORNO: "Retorno",
}

/** `dd/mm/aaaa (N anos)`. A data já é local: não passa por `new Date()`. */
export function formatPatientBirth({ birthDate, age }: { birthDate: string | null; age: number | null }) {
  if (birthDate === null) return "—"
  const day = birthDate.split("-").reverse().join("/")
  return age === null ? day : `${day} (${age} ${age === 1 ? "ano" : "anos"})`
}
