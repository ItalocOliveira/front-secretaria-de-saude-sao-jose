import { request, type RequestOptions } from "@/api/client"
import type { Paginated } from "@/api/pagination"
import type { Location, Visit } from "@/lib/address"
import { PRONTUARIO_SANDBOX_ROLES } from "@/lib/permissions"
import { returnsSandboxCall } from "@/lib/returns-sandbox"
import { decodeToken, getToken } from "@/lib/session"

/**
 * Retornos — contrato em `.docs/att-backend/2026-12-22-prontuario-retornos.md`. O médico usa
 * `/prontuario/returns`; a recepção, `/returns` (sem o motivo clínico).
 */
export type ReturnSide = "MEDICO" | "RECEPCAO"
export type ReturnStatus = "AGUARDANDO_CONTATO" | "AGENDADO" | "REALIZADO" | "AUSENTE" | "CANCELADO"
export type ReturnAction =
  "SOLICITADO" | "AGENDADO" | "REAGENDADO" | "COMPARECEU" | "FALTOU" | "CANCELADO" | "LOCAL_ALTERADO"

export type ReturnSummary = {
  id: string
  /** `phone` só vem na recepção. */
  patient: { id: string; name: string; document: string | null; phone?: string | null }
  doctorName: string
  location: Location
  /** Só com `location: "UNIDADE"`. */
  unit: string | null
  suggestedFrom: string
  suggestedTo: string | null
  status: ReturnStatus
  scheduledAt: string | null
  version: number
  createdAt: string
  updatedAt: string
}

export type ReturnDetail = ReturnSummary & {
  /** Só no lado do médico. */
  reason?: string
  /** Só com `location: "DOMICILIO"`. */
  visit: Visit | null
  /** Texto pronto do endereço. */
  address: string | null
  notes: string | null
  history: {
    action: ReturnAction
    actorName: string
    scheduledAt: string | null
    note: string | null
    createdAt: string
  }[]
}

export type ReturnRequestPayload = {
  /** Gerado uma vez por formulário e reenviado igual depois de uma falha: não duplica. */
  requestId: string
  patientId: string
  reason: string
  location: Location
  unit: string | null
  visit: Visit | null
  suggestedFrom: string
  suggestedTo: string | null
  notes: string | null
}

export type ReturnListParams = {
  status?: ReturnStatus
  search?: string
  /** `YYYY-MM-DD`: filtram o horário **confirmado**. */
  from?: string
  to?: string
  page?: number
  pageSize?: number
}

async function call<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = getToken()
  const role = token === null ? undefined : decodeToken(token)?.role
  if (role !== undefined && PRONTUARIO_SANDBOX_ROLES.includes(role)) {
    return returnsSandboxCall(path, options) as T
  }
  return request<T>(path, options)
}

const base = (side: ReturnSide) => (side === "MEDICO" ? "/prontuario/returns" : "/returns")
const one = (side: ReturnSide, id: string) => `${base(side)}/${encodeURIComponent(id)}`
const post = <T>(path: string, body: unknown) => call<T>(path, { method: "POST", body })

export function listReturns(side: ReturnSide, params: ReturnListParams, signal?: AbortSignal) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value))
  }
  const text = query.toString()
  return call<Paginated<ReturnSummary>>(`${base(side)}${text === "" ? "" : `?${text}`}`, { signal })
}

export const getReturn = (side: ReturnSide, id: string, signal?: AbortSignal) =>
  call<ReturnDetail>(one(side, id), { signal })

export const requestReturn = (payload: ReturnRequestPayload) => post<ReturnDetail>(base("MEDICO"), payload)

export const cancelReturn = (side: ReturnSide, id: string, payload: { reason: string; version: number }) =>
  post<ReturnDetail>(`${one(side, id)}/cancel`, payload)

export type ReturnAddressPayload = {
  location: Location
  unit: string | null
  visit: Visit | null
  version: number
}

export const updateReturnAddress = (side: ReturnSide, id: string, payload: ReturnAddressPayload) =>
  call<ReturnDetail>(`${one(side, id)}/address`, { method: "PATCH", body: payload })

export const scheduleReturn = (id: string, payload: { scheduledAt: string; version: number; note: string | null }) =>
  post<ReturnDetail>(`${one("RECEPCAO", id)}/schedule`, payload)

export const registerAttendance = (id: string, payload: { attended: boolean; version: number }) =>
  post<ReturnDetail>(`${one("RECEPCAO", id)}/attendance`, payload)
