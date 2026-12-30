/**
 * Modo de teste dos retornos (comunicado 2026-12-22-prontuario-retornos): o mesmo armazenamento atende o médico e a
 * recepção. Fica no `sessionStorage`, preso ao login; nada vai para a API.
 */
import { ApiError, type RequestOptions } from "@/api/client"
import type { ReturnDetail, ReturnStatus, ReturnSummary } from "@/api/returns"
import { VISIT_FIELDS, type Visit } from "@/lib/address"
import { sandboxDoctorPatient } from "@/lib/laboratory-sandbox"
import { onSandboxPatientChange } from "@/lib/patient-sandbox"
import { dayInFortaleza, todayInFortaleza } from "@/lib/prontuario"
import { RETURN_MAX_NOTES, RETURN_MAX_REASON, RETURN_MAX_UNIT } from "@/lib/returns"
import { decodeToken, getToken } from "@/lib/session"
import { TENANT_SLUG } from "@/lib/tenant"

type StoredReturn = ReturnDetail & { requestId: string }
type Store = { version: 1; session: string; returns: StoredReturn[] }

const TESTER_NAME = "Tester (modo de teste)"
let cache: Store | null = null

const storageKey = () => `icos.returns-sandbox.v1.${TENANT_SLUG ?? "local"}`
const nowIso = () => new Date().toISOString()

function currentUser() {
  const token = getToken()
  return token === null ? null : decodeToken(token)
}

const sessionMark = () => `${currentUser()?.id}:${currentUser()?.exp}`

function fail(status: number, message: string): never {
  throw new ApiError(status, message)
}

const addDays = (days: number) => dayInFortaleza(new Date(Date.now() + days * 86_400_000).toISOString())
/** `YYYY-MM-DDTHH:mm` no relógio de Fortaleza (UTC-3) → ISO. */
const fromLocal = (value: string) => new Date(`${value}:00-03:00`)

function seedReturn(index: number, name: string, scheduled: boolean): StoredReturn {
  const created = new Date(Date.now() - index * 86_400_000).toISOString()
  const scheduledAt = scheduled ? fromLocal(`${todayInFortaleza()}T09:00`).toISOString() : null
  return {
    id: `retorno-exemplo-${index}`,
    requestId: `retorno-exemplo-${index}`,
    patient: { id: `paciente-exemplo-${index}`, name, document: `CPF ••• 000${index}`, phone: "83999990000" },
    doctorName: TESTER_NAME,
    location: "UNIDADE",
    unit: "UBS Centro",
    visit: null,
    address: null,
    suggestedFrom: addDays(scheduled ? 0 : 7),
    suggestedTo: addDays(scheduled ? 5 : 14),
    status: scheduled ? "AGENDADO" : "AGUARDANDO_CONTATO",
    scheduledAt,
    version: scheduled ? 2 : 1,
    createdAt: created,
    updatedAt: created,
    reason: "Reavaliar o resultado dos exames.",
    notes: "Trazer os exames anteriores.",
    history: [
      { action: "SOLICITADO", actorName: TESTER_NAME, scheduledAt: null, note: null, createdAt: created },
      ...(scheduled
        ? [{ action: "AGENDADO" as const, actorName: TESTER_NAME, scheduledAt, note: null, createdAt: created }]
        : []),
    ],
  }
}

const buildSeed = (): Store => ({
  version: 1,
  session: sessionMark(),
  returns: [seedReturn(1, "LÚCIA PEREIRA (EXEMPLO)", false), seedReturn(2, "JOÃO BATISTA (EXEMPLO)", true)],
})

function persist(store: Store) {
  try {
    window.sessionStorage.setItem(storageKey(), JSON.stringify(store))
  } catch {
    // Sem storage: segue em memória até recarregar.
  }
}

function load(): Store {
  if (cache !== null && cache.session === sessionMark()) return cache
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(storageKey()) ?? "null") as Store | null
    cache = parsed?.version === 1 && parsed.session === sessionMark() ? parsed : buildSeed()
  } catch {
    cache = buildSeed()
  }
  persist(cache)
  return cache
}

export function resetReturnsSandbox() {
  cache = buildSeed()
  persist(cache)
}

onSandboxPatientChange(({ id: patientId, name }) => {
  const store = load()
  for (const item of store.returns) if (item.patient.id === patientId) item.patient.name = name
  persist(store)
})

type Body = Record<string, unknown>

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "")

function required(value: unknown, label: string, max: number) {
  const result = text(value)
  if (result === "") fail(400, `Informe ${label}.`)
  if (result.length > max) fail(400, `O texto passa de ${max} caracteres.`)
  return result
}

/** Cada lado só recebe o que o contrato dá a ele. */
function detailFor(item: StoredReturn, doctor: boolean): ReturnDetail {
  const copy: Partial<StoredReturn> = structuredClone(item)
  delete copy.requestId
  if (doctor) delete copy.patient?.phone
  else delete copy.reason
  return copy as ReturnDetail
}

function summaryFor(item: StoredReturn, doctor: boolean): ReturnSummary {
  const copy: Partial<ReturnDetail> = detailFor(item, doctor)
  delete copy.reason
  delete copy.notes
  delete copy.visit
  delete copy.address
  delete copy.history
  return copy as ReturnSummary
}

function list(store: Store, params: URLSearchParams, doctor: boolean) {
  const status = params.get("status") as ReturnStatus | null
  const normalize = (value: string) =>
    value
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
  const search = normalize(params.get("search") ?? "")
  const from = params.get("from")
  const to = params.get("to")
  const rows = store.returns
    .filter((item) => status === null || item.status === status)
    .filter((item) => normalize(item.patient.name).includes(search))
    .filter((item) => from === null || (item.scheduledAt !== null && dayInFortaleza(item.scheduledAt) >= from))
    .filter((item) => to === null || (item.scheduledAt !== null && dayInFortaleza(item.scheduledAt) <= to))
    .sort((a, b) =>
      from !== null || to !== null
        ? (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? "")
        : b.createdAt.localeCompare(a.createdAt)
    )
  const pageSize = Math.min(Math.max(Number(params.get("pageSize")) || 50, 1), 100)
  const page = Math.max(Number(params.get("page")) || 1, 1)
  return {
    data: rows.slice((page - 1) * pageSize, page * pageSize).map((item) => summaryFor(item, doctor)),
    pagination: { page, pageSize, total: rows.length, totalPages: Math.max(Math.ceil(rows.length / pageSize), 1) },
  }
}

/** Retornos do paciente, sem o motivo clínico, para a linha do tempo do prontuário. */
export const sandboxReturnsOf = (patientId: string) =>
  load()
    .returns.filter((item) => item.patient.id === patientId)
    .map((item) => summaryFor(item, true))

/** Retornos completos (lado do médico, com histórico) para o PDF do prontuário. */
export const sandboxReturnDetailsOf = (patientId: string) =>
  load()
    .returns.filter((item) => item.patient.id === patientId)
    .map((item) => detailFor(item, true))

/** Grupo `returnsToContact` do sino: quem aguarda contato ou faltou, período sugerido mais antigo primeiro. */
export function sandboxReturnsToContact() {
  const rows = load()
    .returns.flatMap(({ id, patient, doctorName, status, suggestedFrom, suggestedTo }) =>
      status === "AGUARDANDO_CONTATO" || status === "AUSENTE"
        ? [{ id, patientName: patient.name, doctorName, status, suggestedFrom, suggestedTo }]
        : []
    )
    .sort((a, b) => a.suggestedFrom.localeCompare(b.suggestedFrom))
  return { count: rows.length, items: rows.slice(0, 10) }
}

/** Valida o "local" com as regras do contrato, na criação e na correção. */
function placeFrom(body: Body) {
  if (body.location !== "DOMICILIO") {
    return {
      location: "UNIDADE" as const,
      unit: required(body.unit, "a unidade", RETURN_MAX_UNIT),
      visit: null,
      address: null,
    }
  }
  const raw = (body.visit ?? {}) as Body
  for (const [field, label, max] of VISIT_FIELDS) {
    if (field !== "reference" && text(raw[field]) === "") fail(400, `Informe ${label.toLowerCase()}.`)
    if (text(raw[field]).length > max) fail(400, `O texto passa de ${max} caracteres.`)
  }
  const visit: Visit = {
    street: text(raw.street),
    number: text(raw.number),
    district: text(raw.district),
    city: text(raw.city),
    reference: text(raw.reference) || null,
  }
  const address = `${visit.street}, ${visit.number}, ${visit.district}, ${visit.city}`
  return {
    location: "DOMICILIO" as const,
    unit: null,
    visit,
    address: visit.reference === null ? address : `${address} (${visit.reference})`,
  }
}

function create(store: Store, body: Body) {
  const requestId = required(body.requestId, "o identificador do pedido", 100)
  const patientId = text(body.patientId)
  const repeated = store.returns.find((item) => item.requestId === requestId)
  if (repeated !== undefined) {
    if (repeated.patient.id !== patientId) fail(409, "Este identificador já foi usado em outro pedido.")
    return detailFor(repeated, true)
  }
  const patient = sandboxDoctorPatient(patientId) ?? fail(404, "Paciente não encontrado.")
  const suggestedFrom = required(body.suggestedFrom, "a data sugerida", 10)
  const suggestedTo = text(body.suggestedTo) || null
  if (suggestedTo !== null && suggestedTo < suggestedFrom) fail(400, "O fim do período vem antes do início.")
  const notes = text(body.notes) || null
  if (notes !== null && notes.length > RETURN_MAX_NOTES) fail(400, `O texto passa de ${RETURN_MAX_NOTES} caracteres.`)
  const now = nowIso()
  const item: StoredReturn = {
    id: crypto.randomUUID(),
    requestId,
    patient,
    doctorName: TESTER_NAME,
    ...placeFrom(body),
    reason: required(body.reason, "o motivo", RETURN_MAX_REASON),
    suggestedFrom,
    suggestedTo,
    notes,
    status: "AGUARDANDO_CONTATO",
    scheduledAt: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
    history: [{ action: "SOLICITADO", actorName: TESTER_NAME, scheduledAt: null, note: null, createdAt: now }],
  }
  store.returns.push(item)
  return detailFor(item, true)
}

function change(item: StoredReturn, action: string, body: Body) {
  if (body.version !== item.version) fail(409, "O retorno mudou. Reabra para conferir.")
  if (item.status === "REALIZADO" || item.status === "CANCELADO") fail(409, "Este retorno já foi encerrado.")
  const now = nowIso()
  let entry: StoredReturn["history"][number]
  const base = { actorName: TESTER_NAME, createdAt: now, note: null }

  if (action === "address") {
    Object.assign(item, placeFrom(body))
    entry = { ...base, action: "LOCAL_ALTERADO", scheduledAt: item.scheduledAt }
  } else if (action === "schedule") {
    const when = fromLocal(text(body.scheduledAt))
    if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) fail(400, "Escolha um horário futuro.")
    entry = {
      ...base,
      action: item.scheduledAt === null ? "AGENDADO" : "REAGENDADO",
      scheduledAt: when.toISOString(),
      note: text(body.note) || null,
    }
    item.scheduledAt = when.toISOString()
    item.status = "AGENDADO"
  } else if (action === "attendance") {
    if (item.status !== "AGENDADO" || item.scheduledAt === null) fail(409, "Só um retorno agendado tem presença.")
    if (dayInFortaleza(item.scheduledAt) > todayInFortaleza()) fail(400, "O dia marcado ainda não chegou.")
    item.status = body.attended === true ? "REALIZADO" : "AUSENTE"
    entry = { ...base, action: body.attended === true ? "COMPARECEU" : "FALTOU", scheduledAt: item.scheduledAt }
  } else {
    entry = {
      ...base,
      action: "CANCELADO",
      scheduledAt: item.scheduledAt,
      note: required(body.reason, "o motivo do cancelamento", RETURN_MAX_NOTES),
    }
    item.status = "CANCELADO"
  }

  item.history.push(entry)
  item.version += 1
  item.updatedAt = now
}

function route(store: Store, path: string, method: string, body: Body): unknown {
  const url = new URL(path, "http://sandbox")
  const doctor = url.pathname.startsWith("/prontuario/")
  const key = `${method} ${url.pathname.replace(/^\/prontuario/, "")}`
  if (key === "GET /returns") return list(store, url.searchParams, doctor)
  if (key === "POST /returns" && doctor) return create(store, body)

  const found = /^(GET|POST|PATCH) \/returns\/([^/]+)(?:\/(schedule|attendance|cancel|address))?$/.exec(key)
  const item = store.returns.find((entry) => entry.id === found?.[2]) ?? fail(404, "Retorno não encontrado.")
  const action = found?.[3]
  if (action !== undefined) {
    if (doctor && action !== "cancel" && action !== "address") fail(404, "Retorno não encontrado.")
    change(item, action, body)
  }
  return detailFor(item, doctor)
}

export function returnsSandboxCall(path: string, options: RequestOptions) {
  const store = load()
  const result = route(store, path, options.method ?? "GET", (options.body ?? {}) as Body)
  persist(store)
  return result
}
