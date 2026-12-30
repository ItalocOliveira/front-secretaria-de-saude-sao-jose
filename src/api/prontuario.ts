import { ApiError, request, type RequestOptions } from "@/api/client"
import type { Paginated } from "@/api/pagination"
import { isProntuarioSandbox, prontuarioSandboxCall, prontuarioSandboxStoreFile } from "@/lib/prontuario-sandbox"

/**
 * Prontuário do médico e pendências de APAC — contratos em `.docs/att-backend/2026-12-21-prontuario-*.md`.
 *
 * Enquanto o módulo só existe para o `TESTER` (`PRONTUARIO_SANDBOX_ROLES`), `call()` responde com o
 * armazenamento local (`sessionStorage`) e nada chega à API.
 */
async function call<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (isProntuarioSandbox()) {
    return (await prontuarioSandboxCall(path, options)) as T
  }
  return request<T>(path, options)
}

const post = <T>(path: string, body?: unknown) => call<T>(path, { method: "POST", body })

function query(params: Record<string, string | number | boolean | undefined>) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value))
  }
  const text = search.toString()
  return text === "" ? "" : `?${text}`
}

// ---------------------------------------------------------------------------
// Laudos do médico
// ---------------------------------------------------------------------------

export type AnalysisStatus = "NAO_ANALISADO" | "RASCUNHO" | "ANALISADO"

export type LabReportQueueItem = {
  id: string
  orderId: string
  orderNumber: number
  orderCode?: string | null
  /** `id` abre a evolução clínica do paciente. */
  patient: { id: string; name: string }
  documentLabel: string
  exams: string[]
  version: number
  releasedAt: string | null
  releasedBy: string | null
  read: boolean
  firstReadAt: string | null
  analysisStatus: AnalysisStatus
  analyzedAt: string | null
  /** Respostas do laboratório ainda não lidas nesta versão. */
  unreadMessages: number
}

export type LabReportQueue = Paginated<LabReportQueueItem> & {
  summary: { total: number; unread: number; read: number; analyzed: number; pendingAnalysis: number }
}

export type LabReportQueueParams = {
  page?: number
  pageSize?: number
  search?: string
  /** CPF (11) ou CNS (15), como o contrato define. */
  document?: string
  order?: string
  read?: "READ" | "UNREAD"
  analysis?: "PENDING" | "ANALYZED"
  from?: string
  to?: string
}

export const listDoctorReports = (params: LabReportQueueParams, signal?: AbortSignal) =>
  call<LabReportQueue>(`/prontuario/lab-reports${query(params)}`, { signal })

export const openDoctorReport = (id: string) => post<{ url: string }>("/prontuario/lab-reports/open", { id })

export const markDoctorReportLoaded = (payload: { id: string; digest: string }) =>
  post<{ id: string; read: boolean; firstReadAt: string; firstRead: boolean }>(
    "/prontuario/lab-reports/loaded",
    payload
  )

export type LabAnalysis = {
  id: string
  status: AnalysisStatus
  evaluation: string | null
  updatedAt: string | null
  concludedAt: string | null
}

export const getAnalysis = (reportId: string, signal?: AbortSignal) =>
  call<LabAnalysis>(`/prontuario/lab-reports/${encodeURIComponent(reportId)}/analysis`, { signal })

export const saveAnalysisDraft = (payload: { id: string; evaluation: string | null }) =>
  post<Omit<LabAnalysis, "evaluation">>("/prontuario/lab-reports/analysis/draft", payload)

export const concludeAnalysis = (payload: { id: string; evaluation: string | null }) =>
  post<Omit<LabAnalysis, "evaluation">>("/prontuario/lab-reports/analysis/conclude", payload)

// ---------------------------------------------------------------------------
// Evolução clínica
// ---------------------------------------------------------------------------

export type EvolutionStatus = "RASCUNHO" | "CONCLUIDA" | "SUBSTITUIDA"

export type EvolutionSummary = {
  id: string
  patientId: string
  version: number
  replacesId: string | null
  status: EvolutionStatus
  occurredAt: string
  authorName: string
  createdAt: string
  updatedAt: string
  concludedAt: string | null
  supersededAt: string | null
  retentionUntil: string
  hasContent: boolean
  /** Só o autor edita, conclui e retifica (`404` para os demais). */
  mine: boolean
}

export type Evolution = EvolutionSummary & {
  reason: string | null
  assessment: string | null
  plan: string | null
  cid: string | null
  correctionReason: string | null
}

export type EvolutionFields = {
  reason: string | null
  assessment: string | null
  plan: string | null
  cid: string | null
  /** `YYYY-MM-DD`. */
  occurredAt: string
}

export const listEvolutions = (
  params: { patientId: string; history?: boolean; page?: number; pageSize?: number },
  signal?: AbortSignal
) => call<Paginated<EvolutionSummary>>(`/prontuario/evolutions${query(params)}`, { signal })

export const getEvolution = (id: string, signal?: AbortSignal) =>
  call<Evolution>(`/prontuario/evolutions/${encodeURIComponent(id)}`, { signal })

export const createEvolution = (payload: { patientId: string; occurredAt?: string }) =>
  post<Evolution>("/prontuario/evolutions", payload)

export const saveEvolutionDraft = (id: string, fields: EvolutionFields) =>
  post<EvolutionSummary>(`/prontuario/evolutions/${encodeURIComponent(id)}/draft`, fields)

export const concludeEvolution = (id: string) =>
  post<EvolutionSummary>(`/prontuario/evolutions/${encodeURIComponent(id)}/conclude`)

export const rectifyEvolution = (id: string, reason: string) =>
  post<Evolution>(`/prontuario/evolutions/${encodeURIComponent(id)}/rectify`, { reason })

// ---------------------------------------------------------------------------
// Prontuário global: pacientes e linha do tempo (comunicado 2026-12-29)
// ---------------------------------------------------------------------------

export type PatientSummary = {
  id: string
  name: string
  cpf: string | null
  cns: string | null
  /** `AAAA-MM-DD`. */
  birthDate: string | null
  age: number | null
}

export type PatientRecord = PatientSummary & {
  phone: string | null
  municipality: string | null
  /** Próximo retorno agendado. */
  nextReturnAt: string | null
}

/** Sem texto clínico: o registro é aberto pela rota dele. */
export type TimelineItem = { id: string; occurredAt: string } & (
  | {
      type: "APAC"
      code: string
      procedure: string
      status: string
      priority: string
      acs: string
      unit: string | null
      note: string | null
      hasPdf: boolean
    }
  | { type: "PENDENCIA_APAC"; apacId: string; round: number; reason: string; status: string; authorName: string }
  | {
      type: "PEDIDO_LABORATORIO"
      code: string
      exams: string[]
      status: string
      location: string
      scheduledFor: string | null
      authorName: string
    }
  | {
      type: "LAUDO"
      orderId: string
      exams: string[]
      version: number
      /** Leitura e análise de quem está consultando. */
      readAt: string | null
      analyzedAt: string | null
      authorName: string | null
    }
  | { type: "EVOLUCAO"; version: number; status: "RASCUNHO" | "CONCLUIDA"; authorName: string; mine: boolean }
  | {
      type: "RETORNO"
      status: string
      location: string
      suggestedFrom: string
      suggestedTo: string | null
      scheduledAt: string | null
      authorName: string
    }
)

export type TimelineType = TimelineItem["type"]

export type TimelineParams = {
  type?: TimelineType
  /** `AAAA-MM-DD`. */
  from?: string
  to?: string
  page?: number
  pageSize?: number
}

/** `POST` para o nome, CPF e CNS não irem na URL. */
export const searchPatients = (body: { search?: string; page?: number; pageSize?: number }, signal?: AbortSignal) =>
  call<Paginated<PatientSummary>>("/prontuario/patients/search", { method: "POST", body, signal })

export const getPatientRecord = (id: string, signal?: AbortSignal) =>
  call<PatientRecord>(`/prontuario/patients/${encodeURIComponent(id)}`, { signal })

export const getPatientTimeline = (id: string, params: TimelineParams, signal?: AbortSignal) =>
  call<Paginated<TimelineItem>>(`/prontuario/patients/${encodeURIComponent(id)}/timeline${query(params)}`, { signal })

/**
 * Prontuário completo para o PDF (comunicado `2026-12-30-prontuario-completo-para-pdf`). Só o que está fechado vem.
 * **Cada chamada fica na auditoria** (`PRONTUARIO_EXPORTED`) e nada disto pode ser guardado: nem cache, nem storage.
 */
export type PatientFullRecord = {
  generatedAt: string
  /** Datas `null`: paciente sem nenhum registro. */
  retention: { years: number; lastRecordAt: string | null; retainUntil: string | null }
  patient: PatientSummary & { phone: string | null; municipality: string | null }
  apacs: {
    id: string
    createdAt: string
    code: string
    procedure: string
    status: string
    priority: string
    acs: string
    unit: string | null
    note: string | null
    hasPdf: boolean
    reviews: {
      round: number
      reason: string
      status: string
      requestedAt: string
      requestedBy: string
      request: string
      respondedAt: string | null
      respondedBy: string | null
      response: string | null
      closedAt: string | null
      closedBy: string | null
      attachments: { side: string; name: string; createdAt: string }[]
    }[]
  }[]
  labOrders: {
    id: string
    createdAt: string
    code: string
    status: string
    requester: string
    location: string
    scheduledFor: string | null
    exams: string[]
    reports: {
      id: string
      exams: string[]
      version: number
      releasedAt: string
      releasedBy: string | null
      superseded: boolean
      notes: string | null
      correctionReason: string | null
      analyses: { author: string; concludedAt: string; evaluation: string | null }[]
      messages: { side: "MEDICO" | "LABORATORIO"; author: string; createdAt: string; text: string }[]
    }[]
  }[]
  evolutions: {
    id: string
    version: number
    replacesId: string | null
    superseded: boolean
    author: string
    occurredAt: string
    concludedAt: string
    reason: string | null
    assessment: string | null
    plan: string | null
    cid: string | null
    correctionReason: string | null
  }[]
  returns: {
    id: string
    createdAt: string
    status: string
    doctor: string
    location: string
    suggestedFrom: string
    suggestedTo: string | null
    scheduledAt: string | null
    reason: string
    notes: string | null
    events: { action: string; author: string; createdAt: string; scheduledAt: string | null; note: string | null }[]
  }[]
}

export const exportPatientRecord = (id: string) =>
  call<PatientFullRecord>(`/prontuario/patients/${encodeURIComponent(id)}/record`)

// ---------------------------------------------------------------------------
// Pendências de APAC
// ---------------------------------------------------------------------------

export type ReviewState = "AGUARDANDO_LEITURA" | "LIDA" | "REVISADA" | "CONFERIDA" | "RETORNADA"
export type ReviewReason = "COMPLEMENTO_JUSTIFICATIVA" | "CORRECAO_DADOS" | "DOCUMENTO_FALTANTE" | "OUTRO"
export type ReviewSide = "PEDIDO" | "RESPOSTA"

export type ReviewListItem = {
  id: string
  apacId: string
  protocol: number
  protocolCode?: string | null
  patientName: string
  procedure: string
  priority: "URGENTE" | "ELETIVO"
  round: number
  reason: ReviewReason
  state: ReviewState
  requestedByName: string
  assignedTo: { id: string; name: string }
  requestedAt: string
  firstReadAt: string | null
  respondedAt: string | null
  respondedByName: string | null
  closedAt: string | null
  closedByName: string | null
  closure: "CONFERIDA" | "RETORNADA" | null
  statusMessage: string | null
  /** Só nas respostas do médico. */
  hasDraft?: boolean
}

export type ReviewAttachment = {
  id: string
  side: ReviewSide
  name: string
  contentType: string
  size: number | null
  uploadedByName: string
  createdAt: string
}

export type ReviewDetail = ReviewListItem & {
  request: string
  response: string | null
  attachments: ReviewAttachment[]
  retentionUntil: string
  /** Fotos de quem pediu e do médico. **Ainda fora do contrato** (só o modo de teste preenche): sem elas, iniciais. */
  requestedByAvatarUrl?: string | null
  assignedToAvatarUrl?: string | null
}

export type ReviewForwardPayload = { doctorId: string; reason: ReviewReason; request: string }

export type ReviewDoctor = { id: string; name: string }

export const listReviewDoctors = (signal?: AbortSignal) => call<ReviewDoctor[]>("/laboratory/doctors", { signal })

export const forwardApac = (apacId: string, payload: ReviewForwardPayload) =>
  post<ReviewDetail>(`/apacs/${encodeURIComponent(apacId)}/reviews`, payload)

export const listApacHistory = (apacId: string, signal?: AbortSignal) =>
  call<{ data: ReviewDetail[] }>(`/apacs/${encodeURIComponent(apacId)}/reviews`, { signal })

/** `excludeConcluded` tira as concluídas (arquivadas). **Ainda fora do contrato**: só o modo de teste responde. */
export const listSentReviews = (
  params: {
    state?: ReviewState
    history?: boolean
    excludeConcluded?: boolean
    search?: string
    page?: number
    pageSize?: number
  },
  signal?: AbortSignal
) => call<Paginated<ReviewListItem>>(`/apac-reviews${query(params)}`, { signal })

export const requestMoreReview = (id: string, payload: ReviewForwardPayload) =>
  post<ReviewDetail>(`/apac-reviews/${encodeURIComponent(id)}/request-more`, payload)

export const concludeReview = (id: string) => post<ReviewDetail>(`/apac-reviews/${encodeURIComponent(id)}/conclude`)

export type DoctorReviewState = "OPEN" | "RESPONDED" | "ALL"

export type DoctorReviewQueue = Paginated<ReviewListItem> & { summary: { open: number; responded: number } }

export const listDoctorReviews = (
  params: { state?: DoctorReviewState; page?: number; pageSize?: number },
  signal?: AbortSignal
) => call<DoctorReviewQueue>(`/prontuario/apac-reviews${query(params)}`, { signal })

const doctorPath = (id: string) => `/prontuario/apac-reviews/${encodeURIComponent(id)}`

export const getDoctorReview = (id: string, signal?: AbortSignal) => call<ReviewDetail>(doctorPath(id), { signal })
export const markReviewRead = (id: string) => post<{ firstReadAt: string }>(`${doctorPath(id)}/read`)
export const saveReviewDraft = (id: string, response: string | null) =>
  post<unknown>(`${doctorPath(id)}/draft`, { response })
export const respondReview = (id: string) => post<unknown>(`${doctorPath(id)}/respond`)

// ---------------------------------------------------------------------------
// Anexos (os dois lados)
// ---------------------------------------------------------------------------

/** `PEDIDO` é da Regulação (`/apac-reviews`); `RESPOSTA`, do médico (`/prontuario/apac-reviews`). */
const attachmentsBase = (reviewId: string, side: ReviewSide) =>
  `${side === "PEDIDO" ? "/apac-reviews" : "/prontuario/apac-reviews"}/${encodeURIComponent(reviewId)}/attachments`

/**
 * Três passos: pede a URL, `PUT` direto no R2 (sem `request()`, sem `Authorization`, com o mesmo `Content-Type`
 * informado) e **sempre** confirma. No modo de teste o arquivo fica só na memória da aba.
 */
export async function attachReviewFile(payload: { reviewId: string; side: ReviewSide; file: File }) {
  const base = attachmentsBase(payload.reviewId, payload.side)
  const { file } = payload
  const target = await post<{ attachmentId: string; uploadUrl: string }>(`${base}/upload-url`, {
    name: file.name,
    contentType: file.type,
    size: file.size,
  })

  if (isProntuarioSandbox()) {
    prontuarioSandboxStoreFile(target.attachmentId, file)
  } else {
    let response: Response
    try {
      response = await fetch(target.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file })
    } catch (error) {
      throw new ApiError(0, "Não foi possível enviar o anexo. Verifique sua conexão e tente novamente.", error)
    }
    if (!response.ok) throw new ApiError(response.status, "O envio do anexo foi recusado. Tente de novo.")
  }

  return post<ReviewAttachment>(`${base}/${encodeURIComponent(target.attachmentId)}/confirm`)
}

/**
 * Tira um anexo enviado por engano, só enquanto a devolução não foi reenviada. **Rota ainda fora do contrato** (só o
 * modo de teste responde): confirmar com o backend antes da liberação.
 */
export const removeReviewAttachment = (payload: { reviewId: string; side: ReviewSide; attachmentId: string }) =>
  call<unknown>(`${attachmentsBase(payload.reviewId, payload.side)}/${encodeURIComponent(payload.attachmentId)}`, {
    method: "DELETE",
  })

/** Link de 5 minutos. A Regulação abre pela própria rota; o médico, pela dele. */
export const getAttachmentUrl = (reviewId: string, side: ReviewSide, attachmentId: string) =>
  post<{ downloadUrl: string }>(`${attachmentsBase(reviewId, side)}/${encodeURIComponent(attachmentId)}/download-url`)
