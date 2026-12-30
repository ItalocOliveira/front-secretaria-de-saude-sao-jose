import { ApiError, request, type RequestOptions } from "@/api/client"
import type { Paginated } from "@/api/pagination"
import type { Visit } from "@/lib/address"
import { isLaboratorySandbox, laboratorySandboxCall, laboratorySandboxStoreFile } from "@/lib/laboratory-sandbox"
import type {
  LabLocation,
  LabOrderState,
  LabResult,
  LabReview,
  LabReviewFilter,
  LabSearchMode,
  LabStatusAction,
  LabStockOperation,
} from "@/lib/laboratory"

/**
 * Módulo de laboratório — contrato em `.docs/att-backend/2026-12-17-modulo-laboratorio.md`. Os nomes dos campos
 * seguem a API como ela vem (mistura de `snake_case` e camelCase), sem conversão.
 *
 * Se um cargo estiver em `LABORATORY_SANDBOX_ROLES` (hoje nenhum), `call()` responde com o armazenamento local
 * (`sessionStorage`) e nada chega à API. O detalhe da ficha traz CPF/CNS inteiro e cada abertura é auditada na API
 * real — por isso nada aqui pré-carrega o detalhe nem o link do PDF.
 */

async function call<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (isLaboratorySandbox()) {
    return laboratorySandboxCall(path, options) as T
  }

  try {
    return await request<T>(path, options)
  } catch (error) {
    // `403` em `/laboratory/*` = cargo sem acesso ao grupo de rotas.
    if (error instanceof ApiError && error.status === 403) {
      throw new ApiError(403, error.message || "Seu perfil não tem acesso a esta área do laboratório.")
    }
    throw error
  }
}

const post = <T>(path: string, body: unknown) => call<T>(path, { method: "POST", body })

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export type LabDoctor = { id: string; name: string }
/** Usuário do município que pode criar ficha (todos os cargos de `LABORATORY_CREATE_ROLES`). */
export type LabRequester = { id: string; name: string }
export type LabExam = { id: string; name: string; category: string }

export type LabSlot = {
  id: string
  location: LabLocation
  /** `YYYY-MM-DDTHH:mm`, relógio de Fortaleza. */
  starts_at: string
  blocked: boolean
  capacity: number
  remaining: number
}

export type LabCalendarSlot = {
  id: string
  location: LabLocation
  starts_at: string
  capacity: number
  blocked: boolean
  _count: { orders: number }
}

export type LabOrderListItem = {
  id: string
  number: number
  code?: string | null
  state: LabOrderState
  created_at: string
  location: LabLocation
  patient: { name: string }
  slot: { id: string; starts_at: string } | null
}

export type LabEvent = { action: string; created_at: string }

export type LabScheduleHistory = {
  authorized_name: string | null
  starts_at: string
  previous_at: string | null
  created_at: string
  reason: string | null
}

export type LabOrderDetail = LabOrderListItem & {
  requester: string
  requesterId: string | null
  /** CPF/CNS inteiro na API real. No modo de teste vem só o rótulo mascarado (o documento é descartado). */
  document: string
  phone: string | null
  address: string | null
  /** Partes do endereço; `null` na unidade, nas fichas antigas e nas de texto livre. */
  visit?: Visit | null
  notes: string | null
  exams: string[]
  selections: { name: string; exam_id: string }[]
  events: LabEvent[]
  history: LabScheduleHistory[]
}

export type LabSummary = {
  all: number
  waiting: number
  scheduled: number
  visits: number
  done: number
  missing: number
  pending: number
  released: number
  corrected: number
}

export type LabSearchItem = {
  id: string
  number: number
  code?: string | null
  overbooked: boolean
  state: LabOrderState
  location: LabLocation
  created_at: string
  scheduled_for: string | null
  requester: string
  slot: { id: string; starts_at: string } | null
  patient: { name: string }
  documentLabel: string
  phone: string | null
  hasNotes: boolean
  pdfs: number
  updated_at: string
  review: LabReview
  result: LabResult
  address?: string | null
  exams?: string[]
}

export type LabReportItem = {
  id: string
  /** Nome atual de quem enviou e de quem recusou (comunicado 2026-12-29-laudos-recusados); `null` se excluído. */
  author_name?: string | null
  /** Foto de quem enviou (link de 1 h); ainda não vem da API (.docs/pedido-backend-foto-de-quem-enviou-o-laudo.md). */
  author_avatar_url?: string | null
  rejected_name?: string | null
  exam_ids: string[]
  confirmed_at: string
  version: number
  replaces_id: string | null
  notes: string | null
  correction_reason: string | null
  released_at: string | null
  released_name: string | null
  superseded_at: string | null
  rejected_at: string | null
  rejection_reason: string | null
  /** Leitura e análise do médico solicitante (comunicado 2026-12-21-prontuario-laudos-do-medico). */
  requester_read_at?: string | null
  requester_read_name?: string | null
  requester_analyzed_at?: string | null
}

export type LabCatalogExam = { id: string; name: string; category: string; global: boolean; enabled: boolean }

export type LabStockLot = { id: string; item_id: string; code: string; expiry: string; amount: number }

export type LabStockItem = {
  id: string
  name: string
  protocol_number: number
  labStock: { unit: string; shelf: string; minimum: number; lots: LabStockLot[] }
}

export type LabStockMovement = {
  id: string
  item_id: string
  name: string
  lot: string
  operation: LabStockOperation
  amount: number
  actor: string
  destination: string | null
  note: string | null
  created_at: string
}

export type LabAssetService = {
  id: string
  asset_id: string
  actor: string
  owner: string
  notes: string
  started: string
  expected: string | null
  finished: string | null
  finished_by: string | null
}

export type LabAsset = {
  id: string
  code: string
  name: string
  sector: string
  supplies: { item_id: string }[]
  services: LabAssetService[]
}

// ---------------------------------------------------------------------------
// Fichas e agenda
// ---------------------------------------------------------------------------

export const listLabDoctors = (signal?: AbortSignal) => call<LabDoctor[]>("/laboratory/doctors", { signal })
/** Comunicado 2026-12-30-solicitantes-foto-unidades-pacientes. */
export const listLabRequesters = (signal?: AbortSignal) => call<LabRequester[]>("/laboratory/requesters", { signal })
export const listLabExams = (signal?: AbortSignal) => call<LabExam[]>("/laboratory/exams", { signal })

export type CreateLabOrderPayload = {
  name: string
  /** CPF do paciente (a API ainda aceita o CNS de quem já tem ficha). */
  document: string
  /** CNS junto do CPF — comunicado 2026-12-22-laboratorio-cpf-obrigatorio. */
  cns?: string
  requester: string | null
  requesterId: string | null
  location: LabLocation
  visit: Visit | null
  phone: string | null
  notes: string | null
  address: string | null
  slotId: string | null
  exams: string[]
}

export const createLabOrder = (payload: CreateLabOrderPayload) =>
  post<{ id: string; number: number; code?: string | null }>("/laboratory/orders", payload)

export const updateLabOrderAddress = (id: string, payload: { location: LabLocation; visit: Visit | null }) =>
  call<{ id: string; location: LabLocation; address: string | null; visit: Visit | null }>(
    `/laboratory/orders/${encodeURIComponent(id)}/address`,
    { method: "PATCH", body: payload }
  )

export type LabOrderListParams = { page?: number; pageSize?: number; search?: string; status?: LabOrderState }

export function listLabOrders(params: LabOrderListParams, signal?: AbortSignal) {
  const query = new URLSearchParams()
  if (params.page !== undefined) query.set("page", String(params.page))
  if (params.pageSize !== undefined) query.set("pageSize", String(params.pageSize))
  if (params.search !== undefined && params.search.trim() !== "") query.set("search", params.search.trim())
  if (params.status !== undefined) query.set("status", params.status)
  const text = query.toString()
  return call<Paginated<LabOrderListItem>>(`/laboratory/orders${text === "" ? "" : `?${text}`}`, { signal })
}

/** Abrir a ficha grava `LAB_ORDER_VIEWED` na API (CPF/CNS inteiro): só no clique, nunca em segundo plano. */
export const getLabOrder = (id: string, signal?: AbortSignal) =>
  call<LabOrderDetail>(`/laboratory/orders/${id}`, { signal })

export const saveLabNotes = (payload: { id: string; notes: string; original: string }) =>
  post<{ id: string }>("/laboratory/notes", payload)

export const saveLabSelection = (payload: { id: string; exams: string[]; original: string[] }) =>
  post<{ id: string }>("/laboratory/selection", payload)

export const listLabSlots = (signal?: AbortSignal) => call<LabSlot[]>("/laboratory/slots", { signal })

export const createLabSlot = (payload: { location: LabLocation; startsAt: string; capacity: number }) =>
  post<{ id: string }>("/laboratory/slots", payload)

export type LabScheduleBatch = {
  location: LabLocation
  start: string
  end: string
  interval: number
  capacity: number
  weeks?: number
}

export const createLabSchedule = (payload: LabScheduleBatch) => post<{ count: number }>("/laboratory/schedule", payload)

export const blockLabSlot = (payload: { id: string; blocked: boolean }) =>
  post<{ id: string }>("/laboratory/block", payload)

export type LabBookingPayload = { orderId: string; slotId: string; previousSlotId: string | null }

export const bookLabOrder = (payload: LabBookingPayload) => post<{ id: string }>("/laboratory/bookings", payload)

export const overbookLabOrder = (payload: LabBookingPayload & { reason: string }) =>
  post<{ id: string }>("/laboratory/overbook", payload)

export const changeLabStatus = (payload: { id: string; action: LabStatusAction; slotId: string | null }) =>
  post<{ id: string }>("/laboratory/status", payload)

export const getLabSummary = (signal?: AbortSignal) => call<LabSummary>("/laboratory/summary", { signal })

export const getLabCalendar = (month: string, signal?: AbortSignal) =>
  call<LabCalendarSlot[]>("/laboratory/calendar", { method: "POST", body: { month }, signal })

export type LabSearchParams = {
  query?: string
  mode: LabSearchMode
  page?: number
  pageSize?: number
  day?: string | null
  location?: LabLocation | null
  review?: LabReviewFilter | null
  result?: LabResult | null
  state?: LabOrderState | null
  from?: string | null
  to?: string | null
}

export const searchLabOrders = (params: LabSearchParams, signal?: AbortSignal) =>
  call<Paginated<LabSearchItem>>("/laboratory/search", { method: "POST", body: params, signal })

// ---------------------------------------------------------------------------
// Laudos (PDF)
// ---------------------------------------------------------------------------

export const listLabReports = (orderId: string, signal?: AbortSignal) =>
  call<LabReportItem[]>("/laboratory/reports/list", { method: "POST", body: { id: orderId }, signal })

type UploadTarget = { id: string; uploadUrl: string }

/**
 * Envia o PDF de um laudo: pede a URL, faz o `PUT` direto no R2 (sem `request()`, sem `Authorization`, com
 * `Content-Type: application/pdf`) e **sempre** confirma. No modo de teste o arquivo fica só na memória da aba.
 */
async function uploadAndConfirm(target: UploadTarget, file: File) {
  if (isLaboratorySandbox()) {
    laboratorySandboxStoreFile(target.id, file)
  } else {
    let response: Response
    try {
      response = await fetch(target.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/pdf" },
        body: file,
      })
    } catch (error) {
      throw new Error("Não foi possível enviar o PDF. Verifique sua conexão e tente novamente.", { cause: error })
    }
    if (!response.ok) {
      throw new Error("O envio do PDF foi recusado. Gere um novo laudo e tente de novo.")
    }
  }

  return post<{ id: string }>("/laboratory/reports/confirm", { id: target.id })
}

export async function sendLabReport(payload: { orderId: string; exams: string[]; notes: string | null; file: File }) {
  const target = await post<UploadTarget>("/laboratory/reports", {
    id: payload.orderId,
    exams: payload.exams,
    notes: payload.notes,
  })
  return uploadAndConfirm(target, payload.file)
}

export async function correctLabReport(payload: {
  orderId: string
  previous: string
  reason: string
  notes: string | null
  file: File
}) {
  const target = await post<UploadTarget>("/laboratory/reports/correct", {
    id: payload.orderId,
    previous: payload.previous,
    reason: payload.reason,
    notes: payload.notes,
  })
  return uploadAndConfirm(target, payload.file)
}

/** Link de 5 minutos; cada pedido fica registrado. Só no clique. */
export const openLabReport = (id: string) => post<{ url: string }>("/laboratory/reports/open", { id })

export const markLabReportLoaded = (payload: { id: string; digest: string }) =>
  post<{ id: string }>("/laboratory/reports/loaded", payload)

export const releaseLabReport = (id: string) =>
  post<{ id: string }>("/laboratory/reports/release", { id, reviewed: true })

export const rejectLabReport = (payload: { id: string; reason: string }) =>
  post<{ id: string }>("/laboratory/reports/reject", payload)

// ---------------------------------------------------------------------------
// Catálogo de exames
// ---------------------------------------------------------------------------

export const getLabCatalog = (signal?: AbortSignal) => call<LabCatalogExam[]>("/laboratory/catalog", { signal })

export const createLabCatalogExam = (payload: { name: string; category: string }) =>
  post<{ id: string }>("/laboratory/catalog", payload)

export const toggleLabCatalogExam = (payload: { id: string; enabled: boolean }) =>
  post<{ id: string }>("/laboratory/catalog/toggle", payload)

// ---------------------------------------------------------------------------
// Estoque
// ---------------------------------------------------------------------------

export const getLabStock = (signal?: AbortSignal) => call<LabStockItem[]>("/laboratory/stock", { signal })

export type LabStockSettings = { unit: string; shelf: string; minimum: number }

export const createLabStockItem = (payload: { name: string } & LabStockSettings) =>
  post<{ item_id: string; name: string; protocol_number: number } & LabStockSettings>("/laboratory/stock/new", payload)

export const updateLabStockItem = (payload: { id: string } & LabStockSettings) =>
  post<{ item_id: string }>("/laboratory/stock", payload)

// Editar e excluir: comunicado 2026-12-24-almoxarifado. Exclusão só sem histórico (`409`).
export const editLabStockItem = (payload: { id: string; name: string } & LabStockSettings) =>
  post<{ item_id: string }>("/laboratory/stock/edit", payload)

export const deleteLabStockItem = (id: string) => post<{ id: string }>("/laboratory/stock/delete", { id })

export const editLabAsset = (payload: { id: string; name: string; sector: string; code: string }) =>
  post<{ id: string }>("/laboratory/assets/edit", payload)

export const deleteLabAsset = (id: string) => post<{ id: string }>("/laboratory/assets/delete", { id })

export type LabStockMovePayload = {
  id: string
  operation: LabStockOperation
  code: string
  expiry: string | null
  amount: number
  destination: string | null
  note: string | null
}

export const moveLabStock = (payload: LabStockMovePayload) => post<{ id: string }>("/laboratory/stock/move", payload)

export type LabStockHistoryParams = {
  page?: number
  pageSize?: number
  item?: string | null
  /** Dia inicial e final (`YYYY-MM-DD`, inclusive); cada um vale sozinho. */
  from?: string | null
  to?: string | null
}

export const getLabStockHistory = (params: LabStockHistoryParams, signal?: AbortSignal) =>
  call<Paginated<LabStockMovement>>("/laboratory/stock/history", {
    method: "POST",
    body: { from: null, to: null, ...params },
    signal,
  })

/** Unidades que entraram e saíram desde `from`, somando todas as páginas do histórico (a página sozinha daria total errado). */
export async function getLabStockTotals(from: string, signal?: AbortSignal) {
  const pageSize = 100
  const totals = { entries: 0, outputs: 0 }
  for (let page = 1, totalPages = 1; page <= totalPages; page += 1) {
    const result = await getLabStockHistory({ page, pageSize, from }, signal)
    totalPages = result.pagination.totalPages
    for (const movement of result.data) {
      totals[movement.operation === "ENTRADA" ? "entries" : "outputs"] += movement.amount
    }
  }
  return totals
}

// ---------------------------------------------------------------------------
// Equipamentos
// ---------------------------------------------------------------------------

export const getLabAssets = (signal?: AbortSignal) => call<LabAsset[]>("/laboratory/assets", { signal })

export const createLabAsset = (payload: { name: string; sector: string; code: string }) =>
  post<{ id: string; code: string; name: string; sector: string }>("/laboratory/assets", payload)

export const linkLabAssetSupply = (payload: { id: string; itemId: string; linked: boolean }) =>
  post<{ id: string }>("/laboratory/assets/supply", payload)

export const startLabAssetRepair = (payload: {
  id: string
  owner: string
  notes: string
  started: string
  expected: string | null
}) => post<{ id: string }>("/laboratory/assets/repair", payload)

export const finishLabAssetRepair = (id: string) => post<{ id: string }>("/laboratory/assets/return", { id })
