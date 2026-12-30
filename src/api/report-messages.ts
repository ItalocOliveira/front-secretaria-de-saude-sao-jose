import { request, type RequestOptions } from "@/api/client"
import type { Paginated } from "@/api/pagination"
import { isLaboratorySandbox, laboratorySandboxCall } from "@/lib/laboratory-sandbox"
import { isProntuarioSandbox, prontuarioSandboxCall } from "@/lib/prontuario-sandbox"

/**
 * Esclarecimento do laudo (médico ↔ laboratório) — contrato em
 * `.docs/att-backend/2026-12-22-prontuario-esclarecimento-do-laudo.md`. No modo de teste, os dois lados respondem com o
 * laboratório de teste (`sessionStorage`) e nada chega à API.
 */

export type MessageSide = "MEDICO" | "LABORATORIO"

export type LabMessage = {
  id: string
  side: MessageSide
  senderName: string
  /** Foto de quem enviou. **Ainda fora do contrato** (só o modo de teste preenche): sem ela, iniciais. */
  senderAvatarUrl?: string | null
  mine: boolean
  text: string
  sentAt: string
  readAt: string | null
  readBy: string | null
}

export type LabThread = {
  reportId: string
  version: number
  previousReportId: string | null
  closed: boolean
  messages: LabMessage[]
}

export type LabQuestion = {
  reportId: string
  version: number
  closed: boolean
  orderId: string
  orderNumber: number
  orderCode?: string | null
  patientName: string
  unread: number
  waitingSince: string | null
}

async function call<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (path.startsWith("/prontuario/") && isProntuarioSandbox()) {
    return (await prontuarioSandboxCall(path, options)) as T
  }
  if (path.startsWith("/laboratory/") && isLaboratorySandbox()) {
    return laboratorySandboxCall(path, options) as T
  }
  return request<T>(path, options)
}

const threadPath = (side: MessageSide, reportId: string) =>
  `${side === "MEDICO" ? "/prontuario/lab-reports" : "/laboratory/reports"}/${encodeURIComponent(reportId)}/messages`

export const getReportThread = (side: MessageSide, reportId: string, signal?: AbortSignal) =>
  call<LabThread>(threadPath(side, reportId), { signal })

/** `messageId` é gerado pela tela e repetido se o envio falhar, para não duplicar. */
export const sendReportMessage = (side: MessageSide, reportId: string, body: { messageId: string; text: string }) =>
  call<LabMessage>(threadPath(side, reportId), { method: "POST", body })

export const markReportMessagesRead = (side: MessageSide, reportId: string) =>
  call<{ marked: number }>(`${threadPath(side, reportId)}/read`, { method: "POST" })

/**
 * Laudos com pergunta do médico esperando resposta. **Diverge do contrato**, que só lista as não lidas: assim a
 * pergunta sumia ao ser aberta. Confirmar com o backend antes da liberação.
 */
export const listLabQuestions = (params: { page: number; pageSize: number }, signal?: AbortSignal) =>
  call<Paginated<LabQuestion>>(`/laboratory/report-messages?page=${params.page}&pageSize=${params.pageSize}`, {
    signal,
  })
