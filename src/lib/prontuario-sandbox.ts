/**
 * Modo de teste do prontuário: responde as rotas dos contratos `2026-12-21-prontuario-*` e
 * `2026-12-29-prontuario-global-linha-do-tempo` com dados fictícios
 * no `sessionStorage`. Nada vai para a API nem entra na auditoria.
 *
 * - Tudo fica preso ao login atual: some ao fechar a aba, sair ou expirar a sessão.
 * - Os anexos ficam só na memória da aba (somem ao recarregar a página).
 * - Os laudos vêm do laboratório de teste e as APACs, das APACs de teste: o fluxo anda entre os módulos.
 * - No lançamento, esvazie `PRONTUARIO_SANDBOX_ROLES` (`@/lib/permissions`) e o módulo passa a falar com a API.
 */
import { normalizeCode, sandboxCode } from "@/lib/code"
import { ApiError, type RequestOptions } from "@/api/client"
import type {
  Evolution,
  EvolutionSummary,
  PatientFullRecord,
  PatientRecord,
  PatientSummary,
  ReviewAttachment,
  ReviewDetail,
  ReviewListItem,
  ReviewReason,
  ReviewSide,
  ReviewState,
  TimelineItem,
} from "@/api/prontuario"
import { sandboxOwnAvatarUrl } from "@/lib/account-sandbox"
import { DOCTOR_PORTRAIT, REGULATION_PORTRAIT } from "@/lib/sandbox-portraits"
import { findSandboxApac, resetApacSandbox, sandboxApacsOf } from "@/lib/apac-sandbox"
import { sha256Hex } from "@/lib/laboratory"
import {
  persistLaboratorySandbox,
  resetLaboratorySandbox,
  sandboxDoctorReports,
  sandboxLabOrders,
  sandboxPatientReports,
  sandboxReleasedReports,
  sandboxReportMessages,
} from "@/lib/laboratory-sandbox"
import { listSandboxPatients, resetPatientSandbox } from "@/lib/patient-sandbox"
import { PRONTUARIO_SANDBOX_ROLES } from "@/lib/permissions"
import {
  dayInFortaleza,
  PRONTUARIO_ATTACHMENT_TYPES,
  PRONTUARIO_MAX_ATTACHMENT_BYTES,
  PRONTUARIO_MAX_ATTACHMENTS,
  PRONTUARIO_MAX_CID,
  PRONTUARIO_MAX_CORRECTION,
  PRONTUARIO_MAX_TEXT,
  todayInFortaleza,
} from "@/lib/prontuario"
import { resetReturnsSandbox, sandboxReturnDetailsOf, sandboxReturnsOf } from "@/lib/returns-sandbox"
import { decodeToken, getToken } from "@/lib/session"
import { TENANT_SLUG } from "@/lib/tenant"

const STORAGE_PREFIX = "icos.prontuario-sandbox.v3"
const TESTER_NAME = "Tester (modo de teste)"
const OTHER_TESTER = { id: "tester-exemplo", name: "Dra. Exemplo (outro tester)" }

type StoredReview = Omit<ReviewDetail, "state" | "statusMessage" | "hasDraft">

type Store = {
  version: 1
  session: string
  evolutions: Evolution[]
  reviews: StoredReview[]
  /** Anexos pedidos e ainda não confirmados. */
  pending: (ReviewAttachment & { reviewId: string })[]
}

const uuid = () => crypto.randomUUID()
const nowIso = () => new Date().toISOString()
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()

function fail(status: number, message: string): never {
  throw new ApiError(status, message)
}

/** Cópia sem as chaves que a resposta não leva. */
function omit<T extends object, K extends keyof T>(source: T, keys: readonly K[]) {
  const rest = { ...source }
  for (const key of keys) delete rest[key]
  return rest as Omit<T, K>
}

// ---------------------------------------------------------------------------
// Armazenamento
// ---------------------------------------------------------------------------

const storageKey = () => `${STORAGE_PREFIX}.${TENANT_SLUG ?? "local"}`

let cache: Store | null = null

const files = new Map<string, File>()
const objectUrls = new Map<string, string>()

function currentUser() {
  const token = getToken()
  return token === null ? null : decodeToken(token)
}

function sessionMark() {
  const claims = currentUser()
  return claims === null ? "anonimo" : `${claims.id}:${claims.exp}`
}

const myId = () => currentUser()?.id ?? "tester"

function readStored(): Store | null {
  try {
    const raw = window.sessionStorage.getItem(storageKey())
    if (raw === null) return null
    const parsed = JSON.parse(raw) as Partial<Store>
    return parsed.version === 1 && parsed.session === sessionMark() ? (parsed as Store) : null
  } catch {
    return null
  }
}

function persist(store: Store) {
  try {
    window.sessionStorage.setItem(storageKey(), JSON.stringify(store))
  } catch {
    // Sem storage (modo privado, cota cheia): segue em memória até recarregar.
  }
}

function load(): Store {
  if (cache === null || cache.session !== sessionMark()) {
    cache = readStored() ?? buildSeed()
    persist(cache)
  }
  return cache
}

/** `true` quando o cargo da sessão só trabalha no armazenamento local. */
export function isProntuarioSandbox() {
  const claims = currentUser()
  return claims !== null && PRONTUARIO_SANDBOX_ROLES.includes(claims.role)
}

/** Apaga o que o tester fez (prontuário, laboratório e APACs) e volta aos dados de exemplo. */
export function resetProntuarioSandbox() {
  for (const url of objectUrls.values()) URL.revokeObjectURL(url)
  objectUrls.clear()
  files.clear()
  resetLaboratorySandbox()
  resetApacSandbox()
  resetPatientSandbox()
  resetReturnsSandbox()
  cache = buildSeed()
  persist(cache)
}

/** Guarda o anexo na memória da aba (substitui o `PUT` no R2). */
export function prontuarioSandboxStoreFile(attachmentId: string, file: File) {
  files.set(attachmentId, file)
}

// ---------------------------------------------------------------------------
// Dados de exemplo
// ---------------------------------------------------------------------------

function buildSeed(): Store {
  const apac = findSandboxApac("apac-exemplo-1")

  const review: StoredReview = {
    id: uuid(),
    apacId: apac.id,
    protocol: apac.protocol,
    patientName: apac.name,
    procedure: apac.procedure,
    priority: apac.priority,
    round: 1,
    reason: "COMPLEMENTO_JUSTIFICATIVA",
    requestedByName: "Regulação (exemplo)",
    assignedTo: { id: myId(), name: TESTER_NAME },
    requestedAt: daysAgo(1),
    firstReadAt: null,
    respondedAt: null,
    respondedByName: null,
    closedAt: null,
    closedByName: null,
    closure: null,
    request: "Informar tratamento conservador já realizado e a duração dos sintomas.",
    response: null,
    attachments: [],
    retentionUntil: daysAgo(-7300),
  }

  // Concluída por um colega: dá para abrir, mas não editar nem retificar.
  const colleague: Evolution = {
    ...newEvolution("paciente-exemplo-1", daysAgo(9)),
    status: "CONCLUIDA",
    authorName: OTHER_TESTER.name,
    concludedAt: daysAgo(9),
    createdAt: daysAgo(9),
    updatedAt: daysAgo(9),
    hasContent: true,
    reason: "Dor lombar há três meses.",
    assessment: "Lombalgia mecânica.",
    plan: "Solicitar exames e reavaliar.",
    mine: false,
  }

  return {
    version: 1,
    session: sessionMark(),
    evolutions: [colleague],
    reviews: [review],
    pending: [],
  }
}

// ---------------------------------------------------------------------------
// Regras
// ---------------------------------------------------------------------------

type Body = Record<string, unknown>

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "")

function optionalText(value: unknown, label: string, max = PRONTUARIO_MAX_TEXT) {
  const result = text(value)
  if (result.length > max) fail(400, `${label} passa de ${max} caracteres.`)
  return result === "" ? null : result
}

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()

function paginate<T>(items: T[], params: URLSearchParams) {
  const pageSize = Math.min(Math.max(Number(params.get("pageSize")) || 50, 1), 100)
  const page = Math.max(Number(params.get("page")) || 1, 1)
  return {
    data: items.slice((page - 1) * pageSize, page * pageSize),
    pagination: { page, pageSize, total: items.length, totalPages: Math.max(Math.ceil(items.length / pageSize), 1) },
  }
}

type DoctorReport = ReturnType<typeof sandboxReleasedReports>[number]

/** Qualquer laudo liberado do município, não só os da fila do médico. */
function findReport(id: unknown): DoctorReport {
  return sandboxReleasedReports().find((item) => item.report.id === id) ?? fail(404, "Laudo não encontrado.")
}

function queueItem(source: DoctorReport) {
  const { report } = source
  return {
    ...omit(source, ["report", "pdf", "requesterId"]),
    id: report.id,
    version: report.version,
    releasedBy: report.releasedName,
    read: Boolean(report.firstReadAt),
    firstReadAt: report.firstReadAt ?? null,
    analysisStatus: report.analysisStatus ?? ("NAO_ANALISADO" as const),
    analyzedAt: report.analyzedAt ?? null,
    unreadMessages: (report.messages ?? []).filter((item) => item.side === "LABORATORIO" && item.readAt === null)
      .length,
  }
}

function listQueue(params: URLSearchParams) {
  const search = normalize(params.get("search") ?? "")
  const documentDigits = (params.get("document") ?? "").replace(/\D/g, "")
  if (params.has("document") && documentDigits.length !== 11 && documentDigits.length !== 15) {
    fail(400, "Informe um CPF (11 dígitos) ou CNS (15 dígitos).")
  }
  const order = params.get("order")
  const read = params.get("read")
  const analysis = params.get("analysis")
  const from = params.get("from")
  const to = params.get("to")

  const all = sandboxDoctorReports().map(queueItem)
  const rows = all
    .filter((item) => search === "" || normalize(item.patient.name).includes(search))
    .filter((item) => documentDigits === "" || documentDigits.endsWith(item.documentLabel.slice(-4)))
    .filter(
      (item) =>
        order === null || String(item.orderNumber) === order || normalizeCode(item.orderCode) === normalizeCode(order)
    )
    .filter((item) => read === null || (read === "READ") === item.read)
    .filter((item) => analysis === null || (analysis === "ANALYZED") === (item.analysisStatus === "ANALISADO"))
    .filter((item) => from === null || dayInFortaleza(item.releasedAt) >= from)
    .filter((item) => to === null || dayInFortaleza(item.releasedAt) <= to)
    .sort((a, b) => b.releasedAt.localeCompare(a.releasedAt))

  const total = all.length
  const readCount = all.filter((item) => item.read).length
  const analyzed = all.filter((item) => item.analysisStatus === "ANALISADO").length

  return {
    ...paginate(rows, params),
    summary: { total, unread: total - readCount, read: readCount, analyzed, pendingAnalysis: total - analyzed },
  }
}

const analysisOf = ({ report }: DoctorReport) => ({
  id: report.id,
  status: report.analysisStatus ?? ("NAO_ANALISADO" as const),
  evaluation: report.evaluation ?? null,
  updatedAt: report.analysisUpdatedAt ?? null,
  concludedAt: report.analyzedAt ?? null,
})

function writeAnalysis(body: Body, conclude: boolean) {
  const found = findReport(body.id)
  const { report } = found
  if (!report.firstReadAt) fail(409, "Abra o laudo antes de analisá-lo.")
  if (report.analysisStatus === "ANALISADO") fail(409, "Esta análise já foi concluída e não pode mais ser alterada.")
  if (body.evaluation !== undefined) report.evaluation = optionalText(body.evaluation, "A avaliação")
  report.analysisStatus = conclude ? "ANALISADO" : "RASCUNHO"
  report.analysisUpdatedAt = nowIso()
  if (conclude) report.analyzedAt = report.analysisUpdatedAt
  persistLaboratorySandbox()
  return analysisOf(found)
}

// Evolução clínica ----------------------------------------------------------

const EVOLUTION_TEXT = ["reason", "assessment", "plan", "cid"] as const

const hasText = (evolution: Evolution) => EVOLUTION_TEXT.some((field) => evolution[field] !== null)

function summaryOf(evolution: Evolution): EvolutionSummary {
  const summary = omit(evolution, ["reason", "assessment", "plan", "cid", "correctionReason"])
  return { ...summary, hasContent: hasText(evolution) }
}

const withContent = (evolution: Evolution): Evolution => ({ ...evolution, hasContent: hasText(evolution) })

/** O rascunho de um colega não existe para os demais. */
const visibleTo = (evolution: Evolution) => evolution.mine || evolution.status !== "RASCUNHO"

const findEvolution = (store: Store, id: string) =>
  store.evolutions.find((item) => item.id === id && visibleTo(item)) ?? fail(404, "Evolução não encontrada.")

/** Editar, concluir e retificar são só do autor. */
function findOwnEvolution(store: Store, id: string) {
  const evolution = findEvolution(store, id)
  if (!evolution.mine) fail(404, "Evolução não encontrada.")
  return evolution
}

function requireDraft(evolution: Evolution) {
  if (evolution.status !== "RASCUNHO") {
    fail(409, "Esta evolução já foi concluída e não pode mais ser alterada. Use a retificação.")
  }
}

function occurredAtFrom(value: unknown) {
  const day = text(value)
  if (day === "") return nowIso()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) fail(400, "Data do atendimento inválida.")
  if (day > todayInFortaleza()) fail(400, "O dia do atendimento não pode ser futuro.")
  return `${day}T03:00:00.000Z`
}

function newEvolution(patientId: string, occurredAt: string, base?: Evolution): Evolution {
  const now = nowIso()
  return {
    id: uuid(),
    patientId,
    version: base === undefined ? 1 : base.version + 1,
    replacesId: base?.id ?? null,
    status: "RASCUNHO",
    occurredAt,
    authorName: TESTER_NAME,
    createdAt: now,
    updatedAt: now,
    concludedAt: null,
    supersededAt: null,
    retentionUntil: daysAgo(-7300),
    hasContent: false,
    reason: base?.reason ?? null,
    assessment: base?.assessment ?? null,
    plan: base?.plan ?? null,
    cid: base?.cid ?? null,
    correctionReason: null,
    mine: true,
  }
}

function createEvolution(store: Store, body: Body) {
  const patientId = text(body.patientId)
  findPatient(patientId)
  const evolution = newEvolution(patientId, occurredAtFrom(body.occurredAt))
  for (const field of EVOLUTION_TEXT) {
    evolution[field] = optionalText(body[field], "O texto", field === "cid" ? PRONTUARIO_MAX_CID : PRONTUARIO_MAX_TEXT)
  }
  store.evolutions.push(evolution)
  return withContent(evolution)
}

function evolutionDraft(store: Store, id: string, body: Body) {
  const evolution = findOwnEvolution(store, id)
  requireDraft(evolution)
  for (const field of EVOLUTION_TEXT) {
    if (body[field] !== undefined) {
      evolution[field] = optionalText(
        body[field],
        "O texto",
        field === "cid" ? PRONTUARIO_MAX_CID : PRONTUARIO_MAX_TEXT
      )
    }
  }
  if (body.occurredAt !== undefined) evolution.occurredAt = occurredAtFrom(body.occurredAt)
  evolution.updatedAt = nowIso()
  return summaryOf(evolution)
}

function evolutionConclude(store: Store, id: string) {
  const evolution = findOwnEvolution(store, id)
  requireDraft(evolution)
  if (!hasText(evolution)) fail(400, "Preencha ao menos um campo antes de concluir.")
  const now = nowIso()
  evolution.status = "CONCLUIDA"
  evolution.concludedAt = now
  evolution.updatedAt = now
  if (evolution.replacesId !== null) {
    const previous = findEvolution(store, evolution.replacesId)
    previous.status = "SUBSTITUIDA"
    previous.supersededAt = now
  }
  return summaryOf(evolution)
}

function evolutionRectify(store: Store, id: string, body: Body) {
  const previous = findOwnEvolution(store, id)
  if (previous.status !== "CONCLUIDA") fail(409, "Só é possível retificar a evolução concluída e vigente.")
  if (store.evolutions.some((item) => item.replacesId === id && item.status === "RASCUNHO")) {
    fail(409, "Já existe uma retificação em rascunho para esta evolução.")
  }
  const reason = optionalText(body.reason, "A justificativa", PRONTUARIO_MAX_CORRECTION)
  if (reason === null) fail(400, "Informe a justificativa da correção.")
  const evolution = { ...newEvolution(previous.patientId, previous.occurredAt, previous), correctionReason: reason }
  store.evolutions.push(evolution)
  return withContent(evolution)
}

// Prontuário global ----------------------------------------------------------

/** Idade em anos completos no dia de hoje, em Fortaleza. */
function ageOf(birthDate: string | null) {
  if (birthDate === null) return null
  const today = todayInFortaleza()
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4))
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years
}

type SandboxPatient = Omit<PatientRecord, "nextReturnAt">

/** Fichas de teste mais os pacientes das fichas de exemplo do laboratório, que não têm ficha. */
function allPatients(): SandboxPatient[] {
  const patients = new Map<string, SandboxPatient>(
    listSandboxPatients().map((item) => [item.id, { ...item, age: ageOf(item.birthDate) }])
  )
  for (const order of sandboxLabOrders()) {
    if (patients.has(order.patient.id)) continue
    const [kind, ...rest] = order.documentLabel.split(" ")
    patients.set(order.patient.id, {
      ...order.patient,
      cpf: kind === "CPF" ? rest.join(" ") : null,
      cns: kind === "CNS" ? rest.join(" ") : null,
      birthDate: null,
      age: null,
      phone: order.phone,
      municipality: null,
    })
  }
  return [...patients.values()]
}

const findPatient = (id: string) =>
  allPatients().find((item) => item.id === id) ?? fail(404, "Paciente não encontrado.")

const summaryOfPatient = (patient: SandboxPatient): PatientSummary => omit(patient, ["phone", "municipality"])

function searchPatients(body: Body) {
  const search = text(body.search)
  const digits = search.replace(/[.\-\s]/g, "")
  const isDocument = /^(\d{11}|\d{15})$/.test(digits)
  const documentOf = (patient: SandboxPatient) => (digits.length === 11 ? patient.cpf : patient.cns) ?? ""
  const patients = allPatients()
  const exact = isDocument ? patients.filter((patient) => documentOf(patient) === digits) : []
  const matches = (patient: SandboxPatient) => {
    if (search === "") return true
    if (!isDocument) return normalize(patient.name).includes(normalize(search))
    // Sem correspondência exata: exemplos e fichas recarregadas só guardam os 4 últimos dígitos.
    const document = documentOf(patient)
    return document.startsWith("•") && digits.endsWith(document.slice(-4))
  }
  const rows = (exact.length > 0 ? exact : patients.filter(matches)).sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR")
  )
  const params = new URLSearchParams()
  if (body.page !== undefined) params.set("page", String(body.page))
  if (body.pageSize !== undefined) params.set("pageSize", String(body.pageSize))
  return paginate(rows.map(summaryOfPatient), params)
}

/** `YYYY-MM-DDTHH:mm` no relógio de Fortaleza (UTC-3) → ISO. */
const fromFortaleza = (value: string) => new Date(`${value}:00-03:00`).toISOString()

function timelineOf(store: Store, patientId: string): TimelineItem[] {
  const apacs = sandboxApacsOf(patientId)
  const orders = sandboxLabOrders().filter((order) => order.patient.id === patientId)
  const returns = sandboxReturnsOf(patientId)

  return [
    ...apacs.map((apac) => ({
      type: "APAC" as const,
      id: apac.id,
      occurredAt: apac.createdAt,
      code: apac.protocol_code ?? sandboxCode("APAC", apac.protocol),
      procedure: apac.procedure,
      status: apac.status,
      priority: apac.priority,
      acs: apac.acs,
      unit: apac.unit ?? null,
      note: apac.note ?? null,
      hasPdf: apac.has_pdf === true,
    })),
    ...store.reviews
      .filter((review) => apacs.some((apac) => apac.id === review.apacId))
      .map((review) => ({
        type: "PENDENCIA_APAC" as const,
        id: review.id,
        occurredAt: review.requestedAt,
        apacId: review.apacId,
        round: review.round,
        reason: review.reason,
        status: stateOf(review),
        authorName: review.requestedByName,
      })),
    ...orders.map((order) => ({
      type: "PEDIDO_LABORATORIO" as const,
      id: order.id,
      occurredAt: order.createdAt,
      code: order.code,
      exams: order.exams,
      status: order.status,
      location: order.location,
      scheduledFor: order.scheduledFor === null ? null : fromFortaleza(order.scheduledFor),
      authorName: order.requester,
    })),
    ...sandboxReleasedReports()
      .filter((item) => item.patient.id === patientId)
      .map((item) => ({
        type: "LAUDO" as const,
        id: item.report.id,
        occurredAt: item.releasedAt,
        orderId: item.orderId,
        exams: item.exams,
        version: item.report.version,
        readAt: item.report.firstReadAt ?? null,
        analyzedAt: item.report.analyzedAt ?? null,
        authorName: item.report.releasedName,
      })),
    ...store.evolutions
      .filter((item) => item.patientId === patientId && visibleTo(item))
      .flatMap((item) =>
        item.status === "SUBSTITUIDA"
          ? []
          : [
              {
                type: "EVOLUCAO" as const,
                id: item.id,
                occurredAt: item.occurredAt,
                version: item.version,
                status: item.status,
                authorName: item.authorName,
                mine: item.mine,
              },
            ]
      ),
    ...returns.map((item) => ({
      type: "RETORNO" as const,
      id: item.id,
      occurredAt: item.createdAt,
      status: item.status,
      location: item.location,
      suggestedFrom: item.suggestedFrom,
      suggestedTo: item.suggestedTo,
      scheduledAt: item.scheduledAt,
      authorName: item.doctorName,
    })),
  ].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
}

function patientRecord(patientId: string): PatientRecord {
  const now = nowIso()
  const upcoming = sandboxReturnsOf(patientId)
    .flatMap((item) => (item.status === "AGENDADO" && item.scheduledAt !== null ? [item.scheduledAt] : []))
    .filter((scheduledAt) => scheduledAt >= now)
    .sort()
  return { ...findPatient(patientId), nextReturnAt: upcoming[0] ?? null }
}

function patientTimeline(store: Store, patientId: string, params: URLSearchParams) {
  findPatient(patientId)
  const type = params.get("type")
  const from = params.get("from")
  const to = params.get("to")
  if (from !== null && to !== null && from > to) fail(400, "Período inválido.")
  const rows = timelineOf(store, patientId)
    .filter((item) => type === null || item.type === type)
    .filter((item) => from === null || dayInFortaleza(item.occurredAt) >= from)
    .filter((item) => to === null || dayInFortaleza(item.occurredAt) <= to)
  return paginate(rows, params)
}

// Exportação do prontuário --------------------------------------------------

/** Só o que está fechado, como no contrato: sem rascunhos nem laudo não liberado. */
function fullRecord(store: Store, patientId: string): PatientFullRecord {
  const patient = findPatient(patientId)
  const reports = sandboxPatientReports(patientId)

  const apacs = sandboxApacsOf(patientId).map((apac) => ({
    id: apac.id,
    createdAt: apac.createdAt,
    code: apac.protocol_code ?? sandboxCode("APAC", apac.protocol),
    procedure: apac.procedure,
    status: apac.status,
    priority: apac.priority,
    acs: apac.acs,
    unit: apac.unit ?? null,
    note: apac.note ?? null,
    hasPdf: apac.has_pdf === true,
    reviews: store.reviews
      .filter((review) => review.apacId === apac.id)
      .sort((a, b) => a.round - b.round)
      .map((review) => {
        const sent = review.respondedAt !== null
        return {
          round: review.round,
          reason: review.reason,
          status: stateOf(review),
          requestedAt: review.requestedAt,
          requestedBy: review.requestedByName,
          request: review.request,
          respondedAt: review.respondedAt,
          respondedBy: review.respondedByName,
          response: sent ? review.response : null,
          closedAt: review.closedAt,
          closedBy: review.closedByName,
          attachments: review.attachments
            .filter((item) => sent || item.side === "PEDIDO")
            .map(({ side, name, createdAt }) => ({ side, name, createdAt })),
        }
      }),
  }))

  const labOrders = sandboxLabOrders()
    .filter((order) => order.patient.id === patientId)
    .map((order) => ({
      id: order.id,
      createdAt: order.createdAt,
      code: order.code,
      status: order.status,
      requester: order.requester,
      location: order.location,
      scheduledFor: order.scheduledFor === null ? null : fromFortaleza(order.scheduledFor),
      exams: order.exams,
      reports: reports
        .filter((item) => item.orderId === order.id)
        .sort((a, b) => a.releasedAt.localeCompare(b.releasedAt))
        .map(({ report, exams, releasedAt }) => ({
          id: report.id,
          exams,
          version: report.version,
          releasedAt,
          releasedBy: report.releasedName,
          superseded: report.supersededAt !== null,
          notes: report.notes,
          correctionReason: report.correctionReason,
          analyses:
            report.analyzedAt === undefined || report.analyzedAt === null
              ? []
              : [{ author: TESTER_NAME, concludedAt: report.analyzedAt, evaluation: report.evaluation ?? null }],
          messages: (report.messages ?? []).map((message) => ({
            side: message.side,
            author: message.senderName,
            createdAt: message.sentAt,
            text: message.text,
          })),
        })),
    }))

  const evolutions = store.evolutions.flatMap((item) =>
    item.patientId !== patientId || item.status === "RASCUNHO" || item.concludedAt === null
      ? []
      : [
          {
            id: item.id,
            version: item.version,
            replacesId: item.replacesId,
            superseded: item.status === "SUBSTITUIDA",
            author: item.authorName,
            occurredAt: item.occurredAt,
            concludedAt: item.concludedAt,
            reason: item.reason,
            assessment: item.assessment,
            plan: item.plan,
            cid: item.cid,
            correctionReason: item.correctionReason,
          },
        ]
  )

  const returns = sandboxReturnDetailsOf(patientId).map((item) => ({
    id: item.id,
    createdAt: item.createdAt,
    status: item.status,
    doctor: item.doctorName,
    location: item.location === "DOMICILIO" ? (item.address ?? item.location) : (item.unit ?? item.location),
    suggestedFrom: item.suggestedFrom,
    suggestedTo: item.suggestedTo,
    scheduledAt: item.scheduledAt,
    reason: item.reason ?? "",
    notes: item.notes,
    events: item.history.map(({ actorName, ...event }) => ({ ...event, author: actorName })),
  }))

  const lastRecordAt =
    timelineOf(store, patientId)
      .map((item) => item.occurredAt)
      .sort()
      .at(-1) ?? null
  const retainUntil = lastRecordAt === null ? null : new Date(lastRecordAt)
  retainUntil?.setFullYear(retainUntil.getFullYear() + 20)

  const oldestFirst = <T extends { createdAt: string }>(items: T[]) =>
    items.sort((a, b) => a.createdAt.localeCompare(b.createdAt))

  return {
    generatedAt: nowIso(),
    retention: { years: 20, lastRecordAt, retainUntil: retainUntil?.toISOString() ?? null },
    patient,
    apacs: oldestFirst(apacs),
    labOrders: oldestFirst(labOrders),
    evolutions: evolutions.sort((a, b) => a.occurredAt.localeCompare(b.occurredAt)),
    returns: oldestFirst(returns),
  }
}

// Pendências de APAC --------------------------------------------------------

function stateOf(review: StoredReview): ReviewState {
  if (review.closure !== null) return review.closure
  if (review.respondedAt !== null) return "REVISADA"
  return review.firstReadAt === null ? "AGUARDANDO_LEITURA" : "LIDA"
}

function statusMessageOf(review: StoredReview) {
  if (review.respondedAt === null) return null
  const date = new Date(review.respondedAt)
  const zone = { timeZone: "America/Fortaleza" } as const
  const message = `APAC ${sandboxCode("APAC", review.protocol)} revisada e justificada por ${review.respondedByName ?? "—"} em ${date.toLocaleDateString("pt-BR", zone)} às ${date.toLocaleTimeString("pt-BR", { ...zone, hour: "2-digit", minute: "2-digit" })}.`
  return review.closure === null ? `${message} Aguardando a conclusão pela Regulação.` : message
}

function listItem(review: StoredReview): ReviewListItem {
  const item = {
    ...omit(review, ["request", "response", "attachments", "retentionUntil"]),
    protocolCode: sandboxCode("APAC", review.protocol),
  }
  return { ...item, state: stateOf(review), statusMessage: statusMessageOf(review) }
}

const doctorItem = (review: StoredReview): ReviewListItem => ({
  ...listItem(review),
  hasDraft: review.respondedAt === null && review.response !== null,
})

/** A Regulação não vê a resposta nem os anexos dela antes do reenvio. */
function regulationDetail(review: StoredReview): ReviewDetail {
  const sent = review.respondedAt !== null
  return {
    ...review,
    ...listItem(review),
    response: sent ? review.response : null,
    attachments: review.attachments.filter((item) => sent || item.side === "PEDIDO"),
    requestedByAvatarUrl: REGULATION_PORTRAIT,
    // O tester é o próprio médico: se trocou a foto no perfil, é ela que aparece.
    assignedToAvatarUrl: (review.assignedTo.id === myId() ? sandboxOwnAvatarUrl() : null) ?? DOCTOR_PORTRAIT,
  }
}

const doctorDetail = (review: StoredReview): ReviewDetail => ({
  ...review,
  ...doctorItem(review),
  // Quem pediu pelo próprio tester leva a foto do perfil dele; o exemplo, o retrato da Regulação.
  requestedByAvatarUrl: (review.requestedByName === TESTER_NAME ? sandboxOwnAvatarUrl() : null) ?? REGULATION_PORTRAIT,
})

const findReview = (store: Store, id: string) =>
  store.reviews.find((item) => item.id === id) ?? fail(404, "Pendência não encontrada.")

function findAssigned(store: Store, id: string) {
  const review = findReview(store, id)
  if (review.assignedTo.id !== myId()) fail(404, "Pendência não encontrada.")
  return review
}

const testers = () => [{ id: myId(), name: TESTER_NAME }, OTHER_TESTER]

function openRound(store: Store, apacId: string, body: Body): ReviewDetail {
  const apac = findSandboxApac(apacId)
  const doctor = testers().find((item) => item.id === body.doctorId) ?? fail(404, "Médico não encontrado.")
  const request = optionalText(body.request, "O pedido")
  if (request === null) fail(400, "Escreva o que a Regulação precisa.")
  const rounds = store.reviews.filter((item) => item.apacId === apacId)
  if (rounds.some((item) => item.closure === null)) fail(409, "Esta APAC já tem uma pendência em aberto.")

  const review: StoredReview = {
    id: uuid(),
    apacId,
    protocol: apac.protocol,
    patientName: apac.name,
    procedure: apac.procedure,
    priority: apac.priority,
    round: rounds.length + 1,
    reason: body.reason as ReviewReason,
    requestedByName: TESTER_NAME,
    assignedTo: doctor,
    requestedAt: nowIso(),
    firstReadAt: null,
    respondedAt: null,
    respondedByName: null,
    closedAt: null,
    closedByName: null,
    closure: null,
    request,
    response: null,
    attachments: [],
    retentionUntil: daysAgo(-7300),
  }
  store.reviews.push(review)
  return regulationDetail(review)
}

function closeRound(review: StoredReview, closure: "CONFERIDA" | "RETORNADA") {
  if (review.closure !== null) fail(409, "Esta pendência já foi encerrada.")
  if (review.respondedAt === null) fail(409, "O médico ainda não reenviou a resposta desta pendência.")
  review.closure = closure
  review.closedAt = nowIso()
  review.closedByName = TESTER_NAME
}

function requestMore(store: Store, id: string, body: Body) {
  const review = findReview(store, id)
  if (text(body.request) === "") fail(400, "Escreva o que a Regulação precisa.")
  if (!testers().some((item) => item.id === body.doctorId)) fail(404, "Médico não encontrado.")
  closeRound(review, "RETORNADA")
  return openRound(store, review.apacId, body)
}

function sentReviews(store: Store, params: URLSearchParams) {
  const state = params.get("state")
  const history = params.get("history") === "true"
  const search = normalize(params.get("search") ?? "")
  const excludeConcluded = params.get("excludeConcluded") === "true"
  const rows = [...store.reviews]
    .reverse()
    .map(listItem)
    .filter((item) => (state === null ? history || item.state !== "RETORNADA" : item.state === state))
    .filter((item) => !excludeConcluded || item.state !== "CONFERIDA")
    .filter((item) => search === "" || normalize(item.patientName).includes(search))
  return paginate(rows, params)
}

function doctorQueue(store: Store, params: URLSearchParams) {
  const state = params.get("state") ?? "OPEN"
  const mine = store.reviews.filter((item) => item.assignedTo.id === myId())
  const open = mine.filter((item) => item.respondedAt === null)
  const responded = mine.filter((item) => item.respondedAt !== null)
  let rows = state === "OPEN" ? open : state === "RESPONDED" ? responded : mine
  rows = [...rows].sort((a, b) =>
    a.priority === b.priority ? a.requestedAt.localeCompare(b.requestedAt) : a.priority === "URGENTE" ? -1 : 1
  )
  return {
    ...paginate(rows.map(doctorItem), params),
    summary: { open: open.length, responded: responded.length },
  }
}

/** Grupos `apacReviewsToAnswer`/`apacReviewsToCheck` do sino: até 10 itens, `count` é o total. */
export function sandboxApacReviewNotifications() {
  const store = load()
  const group = (items: ReviewListItem[]) => ({ count: items.length, items: structuredClone(items.slice(0, 10)) })
  const toAnswer = doctorQueue(store, new URLSearchParams({ state: "OPEN", pageSize: "100" })).data
  const toCheck = sentReviews(store, new URLSearchParams({ state: "REVISADA", pageSize: "100" })).data
  return { apacReviewsToAnswer: group(toAnswer), apacReviewsToCheck: group(toCheck) }
}

// Anexos ---------------------------------------------------------------------

function editableReview(store: Store, id: string, side: ReviewSide) {
  const review = side === "RESPOSTA" ? findAssigned(store, id) : findReview(store, id)
  if (review.respondedAt !== null || review.closure !== null) {
    fail(409, "Esta pendência já foi reenviada ou encerrada: os anexos não mudam mais.")
  }
  return review
}

function attachmentUpload(store: Store, reviewId: string, side: ReviewSide, body: Body) {
  const review = editableReview(store, reviewId, side)
  const contentType = text(body.contentType)
  const size = Number(body.size)
  if (!PRONTUARIO_ATTACHMENT_TYPES.includes(contentType)) fail(400, "Envie PDF, PNG, JPEG ou WEBP.")
  if (!(size > 0 && size <= PRONTUARIO_MAX_ATTACHMENT_BYTES)) fail(400, "O arquivo passa de 20 MB.")
  if (review.attachments.filter((item) => item.side === side).length >= PRONTUARIO_MAX_ATTACHMENTS) {
    fail(409, `Cada lado aceita até ${PRONTUARIO_MAX_ATTACHMENTS} anexos por devolução.`)
  }
  const attachmentId = uuid()
  store.pending.push({
    id: attachmentId,
    reviewId,
    side,
    name: text(body.name),
    contentType,
    size,
    uploadedByName: TESTER_NAME,
    createdAt: nowIso(),
  })
  return { attachmentId, uploadUrl: "" }
}

function attachmentConfirm(store: Store, reviewId: string, side: ReviewSide, attachmentId: string) {
  const review = editableReview(store, reviewId, side)
  const confirmed = review.attachments.find((item) => item.id === attachmentId)
  if (confirmed !== undefined) return confirmed
  const pending = store.pending.find((item) => item.id === attachmentId && item.reviewId === reviewId)
  if (pending === undefined || !files.has(attachmentId)) fail(409, "O arquivo ainda não chegou. Envie de novo.")
  const attachment = omit(pending, ["reviewId"])
  review.attachments.push(attachment)
  store.pending = store.pending.filter((item) => item.id !== attachmentId)
  return attachment
}

function attachmentRemove(store: Store, reviewId: string, side: ReviewSide, attachmentId: string) {
  const review = editableReview(store, reviewId, side)
  if (!review.attachments.some((item) => item.id === attachmentId && item.side === side)) {
    fail(404, "Anexo não encontrado.")
  }
  review.attachments = review.attachments.filter((item) => item.id !== attachmentId)
  files.delete(attachmentId)
  const url = objectUrls.get(attachmentId)
  if (url !== undefined) URL.revokeObjectURL(url)
  objectUrls.delete(attachmentId)
  return null
}

function attachmentUrl(store: Store, reviewId: string, side: ReviewSide, attachmentId: string) {
  const review = side === "RESPOSTA" ? findAssigned(store, reviewId) : findReview(store, reviewId)
  if (!review.attachments.some((item) => item.id === attachmentId)) fail(404, "Anexo não encontrado.")
  const file = files.get(attachmentId)
  if (file === undefined) fail(409, "O arquivo de teste não está mais disponível (a página foi recarregada).")
  let url = objectUrls.get(attachmentId)
  if (url === undefined) {
    url = URL.createObjectURL(file)
    objectUrls.set(attachmentId, url)
  }
  return { downloadUrl: url }
}

// ---------------------------------------------------------------------------
// Rotas
// ---------------------------------------------------------------------------

async function route(store: Store, path: string, method: string, body: Body): Promise<unknown> {
  const url = new URL(path, "http://sandbox")
  const params = url.searchParams
  const key = `${method} ${url.pathname}`
  const match = (pattern: RegExp) => pattern.exec(key)
  let found: RegExpExecArray | null

  // Laudos
  if (key === "GET /prontuario/lab-reports") return listQueue(params)
  if (key === "POST /prontuario/lab-reports/open") {
    const found = findReport(body.id)
    let link = objectUrls.get(found.report.id)
    if (link === undefined) {
      link = URL.createObjectURL(new Blob([found.pdf()], { type: "application/pdf" }))
      objectUrls.set(found.report.id, link)
    }
    return { url: link }
  }
  if (key === "POST /prontuario/lab-reports/loaded") {
    const found = findReport(body.id)
    const { report } = found
    if (body.digest !== (await sha256Hex(found.pdf().buffer))) fail(409, "Não foi possível conferir o PDF.")
    const firstRead = !report.firstReadAt
    report.firstReadAt ??= nowIso()
    persistLaboratorySandbox()
    return { id: report.id, read: true, firstReadAt: report.firstReadAt, firstRead }
  }
  if ((found = match(/^GET \/prontuario\/lab-reports\/([^/]+)\/analysis$/))) {
    return analysisOf(findReport(found[1]))
  }
  if (key === "POST /prontuario/lab-reports/analysis/draft") return writeAnalysis(body, false)
  if (key === "POST /prontuario/lab-reports/analysis/conclude") return writeAnalysis(body, true)

  // Esclarecimento com o laboratório
  if ((found = match(/^(GET|POST) \/prontuario\/lab-reports\/([^/]+)\/messages(\/read)?$/))) {
    const action = found[3] !== undefined ? "read" : found[1] === "GET" ? "list" : "send"
    return sandboxReportMessages("MEDICO", found[2], action, body)
  }

  // Prontuário global
  if (key === "POST /prontuario/patients/search") return searchPatients(body)
  if ((found = match(/^GET \/prontuario\/patients\/([^/]+)$/))) return patientRecord(decodeURIComponent(found[1]))
  if ((found = match(/^GET \/prontuario\/patients\/([^/]+)\/timeline$/))) {
    return patientTimeline(store, decodeURIComponent(found[1]), params)
  }

  if ((found = match(/^GET \/prontuario\/patients\/([^/]+)\/record$/))) {
    return fullRecord(store, decodeURIComponent(found[1]))
  }

  // Evolução
  if (key === "GET /prontuario/evolutions") {
    const history = params.get("history") === "true"
    const rows = store.evolutions
      .filter((item) => item.patientId === params.get("patientId"))
      .filter((item) => history || item.status !== "SUBSTITUIDA")
      .filter(visibleTo)
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.createdAt.localeCompare(a.createdAt))
    return paginate(rows.map(summaryOf), params)
  }
  if (key === "POST /prontuario/evolutions") return createEvolution(store, body)
  if ((found = match(/^GET \/prontuario\/evolutions\/([^/]+)$/))) return withContent(findEvolution(store, found[1]))
  if ((found = match(/^POST \/prontuario\/evolutions\/([^/]+)\/draft$/))) return evolutionDraft(store, found[1], body)
  if ((found = match(/^POST \/prontuario\/evolutions\/([^/]+)\/conclude$/))) return evolutionConclude(store, found[1])
  if ((found = match(/^POST \/prontuario\/evolutions\/([^/]+)\/rectify$/))) {
    return evolutionRectify(store, found[1], body)
  }

  // Regulação
  if (key === "GET /laboratory/doctors") return testers()
  if ((found = match(/^POST \/apacs\/([^/]+)\/reviews$/))) return openRound(store, found[1], body)
  if ((found = match(/^GET \/apacs\/([^/]+)\/reviews$/))) {
    const apacId = found[1]
    return {
      data: store.reviews
        .filter((item) => item.apacId === apacId)
        .sort((a, b) => b.round - a.round)
        .map(regulationDetail),
    }
  }
  if (key === "GET /apac-reviews") return sentReviews(store, params)
  if ((found = match(/^POST \/apac-reviews\/([^/]+)\/request-more$/))) return requestMore(store, found[1], body)
  if ((found = match(/^POST \/apac-reviews\/([^/]+)\/conclude$/))) {
    const review = findReview(store, found[1])
    closeRound(review, "CONFERIDA")
    return regulationDetail(review)
  }

  // Médico
  if (key === "GET /prontuario/apac-reviews") return doctorQueue(store, params)
  if ((found = match(/^GET \/prontuario\/apac-reviews\/([^/]+)$/))) return doctorDetail(findAssigned(store, found[1]))
  if ((found = match(/^POST \/prontuario\/apac-reviews\/([^/]+)\/read$/))) {
    const review = findAssigned(store, found[1])
    review.firstReadAt ??= nowIso()
    return { firstReadAt: review.firstReadAt }
  }
  if ((found = match(/^POST \/prontuario\/apac-reviews\/([^/]+)\/draft$/))) {
    const review = findAssigned(store, found[1])
    if (review.firstReadAt === null) fail(409, "Abra a solicitação antes de responder.")
    if (review.respondedAt !== null) fail(409, "Esta resposta já foi reenviada e não pode mais mudar.")
    review.response = optionalText(body.response, "A resposta")
    return doctorItem(review)
  }
  if ((found = match(/^POST \/prontuario\/apac-reviews\/([^/]+)\/respond$/))) {
    const review = findAssigned(store, found[1])
    if (review.respondedAt !== null) return doctorItem(review)
    if (review.firstReadAt === null) fail(409, "Abra a solicitação antes de responder.")
    if (review.response === null) fail(400, "Escreva a resposta antes de reenviar.")
    review.respondedAt = nowIso()
    review.respondedByName = TESTER_NAME
    return doctorItem(review)
  }

  // Anexos
  if ((found = match(/^POST (\/prontuario)?\/apac-reviews\/([^/]+)\/attachments\/upload-url$/))) {
    return attachmentUpload(store, found[2], found[1] === undefined ? "PEDIDO" : "RESPOSTA", body)
  }
  if ((found = match(/^POST (\/prontuario)?\/apac-reviews\/([^/]+)\/attachments\/([^/]+)\/(confirm|download-url)$/))) {
    const side = found[1] === undefined ? "PEDIDO" : "RESPOSTA"
    return found[4] === "confirm"
      ? attachmentConfirm(store, found[2], side, found[3])
      : attachmentUrl(store, found[2], side, found[3])
  }

  if ((found = match(/^DELETE (\/prontuario)?\/apac-reviews\/([^/]+)\/attachments\/([^/]+)$/))) {
    return attachmentRemove(store, found[2], found[1] === undefined ? "PEDIDO" : "RESPOSTA", found[3])
  }

  return fail(404, "Rota não simulada no modo de teste.")
}

export async function prontuarioSandboxCall(path: string, options: RequestOptions) {
  const store = load()
  const result = await route(store, path, options.method ?? "GET", (options.body ?? {}) as Body)
  persist(store)
  // Cópia: o cache do React Query não pode apontar para os objetos do armazenamento.
  return structuredClone(result)
}
