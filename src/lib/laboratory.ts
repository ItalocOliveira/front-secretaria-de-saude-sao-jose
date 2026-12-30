/**
 * Domínio do módulo de Laboratório — contrato em `.docs/att-backend/2026-12-17-modulo-laboratorio.md`.
 * Valores fixos sem acentuação (`MAIÚSCULAS_COM_SUBLINHADO`); os rótulos em português vivem aqui.
 */

import { format, parseISO } from "date-fns"
import { ptBR } from "date-fns/locale"

export type LabLocation = "UNIDADE" | "DOMICILIO"
export type LabOrderState = "ABERTO" | "CANCELADO" | "AUSENTE" | "REALIZADO"
export type LabResult = "AGUARDANDO_RESULTADO" | "PARCIAL" | "COMPLETO"
export type LabReview = "AGUARDANDO_REVISAO" | "SEM_LIBERACAO" | "LIBERACAO_PARCIAL" | "LIBERADO"
/** Filtro de situação do laudo na busca (`review` do body de `POST /laboratory/search`). */
export type LabReviewFilter = "missing" | "pending" | "released" | "corrected" | "rejected"
/** Destino do sino em "Laudos": abre a ficha ou já filtra a lista. Vai no `state`, nunca na URL. */
export type LaboratoryLocationState = { orderId?: string; filter?: LabReviewFilter }
export type LabStatusAction = "CANCELADO" | "AUSENTE" | "REALIZADO" | "REABERTO"
export type LabSearchMode = "all" | "agenda" | "waiting" | "results"
export type LabStockOperation = "ENTRADA" | "SAIDA"

export const LAB_LOCATION_LABEL: Record<LabLocation, string> = {
  UNIDADE: "Na unidade",
  DOMICILIO: "Em domicílio",
}

export const LAB_STATE_LABEL: Record<LabOrderState, string> = {
  ABERTO: "Aberto",
  CANCELADO: "Cancelado",
  AUSENTE: "Ausente",
  REALIZADO: "Realizado",
}

export const LAB_STATE_LIST = Object.keys(LAB_STATE_LABEL) as LabOrderState[]

export const LAB_STATE_BADGE: Record<LabOrderState, "info" | "destructive" | "warning" | "success"> = {
  ABERTO: "info",
  CANCELADO: "destructive",
  AUSENTE: "warning",
  REALIZADO: "success",
}

export const LAB_RESULT_LABEL: Record<LabResult, string> = {
  AGUARDANDO_RESULTADO: "Aguardando resultado",
  PARCIAL: "Resultado parcial",
  COMPLETO: "Resultado completo",
}

export const LAB_RESULT_LIST = Object.keys(LAB_RESULT_LABEL) as LabResult[]

export const LAB_REVIEW_LABEL: Record<LabReview, string> = {
  AGUARDANDO_REVISAO: "Aguardando revisão",
  SEM_LIBERACAO: "Sem liberação",
  LIBERACAO_PARCIAL: "Liberação parcial",
  LIBERADO: "Liberado",
}

export const LAB_REVIEW_BADGE: Record<LabReview, "info" | "outline" | "warning" | "success"> = {
  AGUARDANDO_REVISAO: "info",
  SEM_LIBERACAO: "outline",
  LIBERACAO_PARCIAL: "warning",
  LIBERADO: "success",
}

export const LAB_REVIEW_FILTER_LABEL: Record<LabReviewFilter, string> = {
  missing: "Sem laudo liberado",
  pending: "Aguardando revisão",
  released: "Com laudo liberado",
  corrected: "Retificados",
  rejected: "Com laudo recusado",
}

export const LAB_REVIEW_FILTER_LIST = Object.keys(LAB_REVIEW_FILTER_LABEL) as LabReviewFilter[]

export const LAB_STATUS_ACTION_LABEL: Record<LabStatusAction, string> = {
  CANCELADO: "Cancelar pedido",
  AUSENTE: "Marcar ausência",
  REALIZADO: "Marcar como realizado",
  REABERTO: "Reabrir pedido",
}

export const LAB_EVENT_LABEL: Record<string, string> = {
  ANOTACAO_INTERNA_SALVA: "Anotação interna salva",
  ANOTACAO_INTERNA_REMOVIDA: "Anotação interna removida",
  EXAME_INCLUIDO: "Exame incluído",
  EXAME_REMOVIDO: "Exame removido",
  CANCELADO: "Pedido cancelado",
  REALIZADO: "Pedido realizado",
  AUSENTE: "Paciente ausente",
  REABERTO: "Pedido reaberto",
  ENCAIXE_AUTORIZADO: "Encaixe autorizado",
  LAUDO_CONFIRMADO: "Laudo confirmado",
  RETIFICACAO_ANEXADA: "Retificação anexada",
  LAUDO_LIBERADO: "Laudo liberado",
  LAUDO_RETIFICADO: "Laudo retificado",
  LAUDO_DEVOLVIDO: "Laudo recusado",
  ENDERECO_ALTERADO: "Endereço alterado",
  LINK_LAUDO_SOLICITADO: "PDF do laudo aberto",
  PDF_CARREGADO: "Conteúdo do PDF conferido",
}

export const LAB_OPERATION_LABEL: Record<LabStockOperation, string> = {
  ENTRADA: "Entrada",
  SAIDA: "Saída",
}

/** Limites do contrato. */
export const LAB_MAX_PDF_BYTES = 20 * 1024 * 1024
export const LAB_MAX_REASON_LENGTH = 500
export const LAB_MAX_AMOUNT = 1_000_000

/** Agora no relógio de Fortaleza, `YYYY-MM-DDTHH:mm` (o mesmo formato dos horários da agenda). */
export function nowInFortaleza(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date())
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00"
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`
}

/** `2030-05-10` → `sex, 10/05/2030`. */
export function formatDayWithWeekday(value: string): string {
  const date = parseISO(value)
  return Number.isNaN(date.getTime()) ? "—" : format(date, "EEE, dd/MM/yyyy", { locale: ptBR })
}

/** `2030-05-10T08:00` → `sex, 10/05/2030 08:00`. */
export function formatSlot(value: string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—"
  const date = parseISO(value)
  return Number.isNaN(date.getTime()) ? "—" : format(date, "EEE, dd/MM/yyyy HH:mm", { locale: ptBR })
}

/** Data e hora de um instante ISO (`created_at`, `confirmed_at`...). */
export function formatInstant(value: string | null | undefined, pattern = "dd/MM/yyyy HH:mm"): string {
  if (value === null || value === undefined || value === "") return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : format(date, pattern)
}

export function formatDayLab(value: string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—"
  const date = parseISO(value)
  return Number.isNaN(date.getTime()) ? "—" : format(date, "dd/MM/yyyy")
}

/** SHA-256 em hexadecimal minúsculo (exigido por `POST /laboratory/reports/loaded`). */
export async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
}

/** Situação de um laudo confirmado, a partir dos carimbos da API. */
export type LabReportSituation = "AGUARDANDO_REVISAO" | "LIBERADO" | "DEVOLVIDO" | "SUBSTITUIDO"

export const LAB_REPORT_SITUATION_LABEL: Record<LabReportSituation, string> = {
  AGUARDANDO_REVISAO: "Aguardando revisão",
  LIBERADO: "Liberado",
  DEVOLVIDO: "Recusado",
  SUBSTITUIDO: "Substituído",
}

export const LAB_REPORT_SITUATION_BADGE: Record<LabReportSituation, "info" | "success" | "destructive" | "outline"> = {
  AGUARDANDO_REVISAO: "info",
  LIBERADO: "success",
  DEVOLVIDO: "destructive",
  SUBSTITUIDO: "outline",
}

export function reportSituation(report: {
  released_at: string | null
  rejected_at: string | null
  superseded_at: string | null
}): LabReportSituation {
  if (report.superseded_at !== null) return "SUBSTITUIDO"
  if (report.rejected_at !== null) return "DEVOLVIDO"
  if (report.released_at !== null) return "LIBERADO"
  return "AGUARDANDO_REVISAO"
}
