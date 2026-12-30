/**
 * Modo de teste das APACs (cargos em `APAC_SANDBOX_ROLES`): responde as rotas de APAC, o relatório usado nos cards
 * e os catálogos com dados fictícios no `sessionStorage`. Nada vai para a API nem entra na auditoria. CPF/CNS são
 * mascarados antes de gravar; os PDFs enviados ficam só na memória da aba.
 */
import { stripAccents } from "@/lib/names"
import { ApiError, type RequestOptions } from "@/api/client"
import type { ApacDto } from "@/api/apacs"
import type { CatalogItemDto } from "@/api/catalog"
import { APAC_ACS_LABEL, APAC_PROCEDURE_LABEL } from "@/lib/apac"
import { ACTIVITY_ACTION } from "@/lib/activity"
import { adminSandboxCall, logSandboxActivity } from "@/lib/admin-sandbox"
import { sandboxReport } from "@/lib/report-sandbox"
import { normalizeCode, sandboxCode } from "@/lib/code"
import { onSandboxPatientChange, resolveSandboxPatient, updateSandboxPatient } from "@/lib/patient-sandbox"
import { APAC_SANDBOX_ROLES } from "@/lib/permissions"
import { buildSandboxPdf } from "@/lib/sandbox-pdf"
import { decodeToken, getToken } from "@/lib/session"
import { TENANT_SLUG } from "@/lib/tenant"

/** `protocol` é o número exibido nas pendências com o médico. */
export type SandboxApac = ApacDto & { protocol: number }

type Store = { version: 1; session: string; seq: number; apacs: SandboxApac[] }

const UPLOAD_PREFIX = "sandbox:"
const files = new Map<string, File>()
const objectUrls = new Map<string, string>()
let cache: Store | null = null

const storageKey = () => `icos.apac-sandbox.v1.${TENANT_SLUG ?? "local"}`
const nowIso = () => new Date().toISOString()
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()

function fail(status: number, message: string): never {
  throw new ApiError(status, message)
}

function currentUser() {
  const token = getToken()
  return token === null ? null : decodeToken(token)
}

function sessionMark() {
  const claims = currentUser()
  return claims === null ? "anonimo" : `${claims.id}:${claims.exp}`
}

export function isApacSandbox() {
  const claims = currentUser()
  return claims !== null && APAC_SANDBOX_ROLES.includes(claims.role)
}

function buildSeed(): Store {
  const [procedureA, procedureB, procedureC] = Object.keys(APAC_PROCEDURE_LABEL)
  const [acs] = Object.keys(APAC_ACS_LABEL)
  const apac = (
    index: number,
    name: string,
    procedure: string,
    priority: ApacDto["priority"],
    status: ApacDto["status"]
  ): SandboxApac => ({
    id: `apac-exemplo-${index}`,
    protocol: 4820 + index,
    name,
    patientId: `paciente-exemplo-${index}`,
    cpf: `••• 000${index}`,
    procedure,
    priority,
    status,
    acs,
    municipality: "São José dos Ramos",
    createdAt: daysAgo(index),
    updatedAt: daysAgo(index),
    has_pdf: index === 1,
  })
  return {
    version: 1,
    session: sessionMark(),
    seq: 4823,
    apacs: [
      apac(1, "LÚCIA PEREIRA (EXEMPLO)", procedureA, "URGENTE", "PENDENTE"),
      apac(2, "JOÃO BATISTA (EXEMPLO)", procedureB, "ELETIVO", "INSERIDO"),
      apac(3, "MARIA DAS DORES (EXEMPLO)", procedureC, "ELETIVO", "APROVADO"),
    ],
  }
}

function persist(store: Store) {
  try {
    window.sessionStorage.setItem(storageKey(), JSON.stringify(store))
  } catch {
    // Sem storage: segue em memória até recarregar.
  }
}

function readStored(): Store | null {
  try {
    const raw = window.sessionStorage.getItem(storageKey())
    const parsed = raw === null ? null : (JSON.parse(raw) as Store)
    return parsed?.version === 1 && parsed.session === sessionMark() ? parsed : null
  } catch {
    return null
  }
}

onSandboxPatientChange((patient) => {
  const store = load()
  for (const item of store.apacs) {
    if (item.patientId === patient.id) Object.assign(item, { name: patient.name, municipality: patient.municipality })
  }
  persist(store)
})

/** Preenche o código de quem não tem (exemplos e APACs gravadas antes de ele existir). */
function withCodes(store: Store) {
  for (const item of store.apacs) item.protocol_code ??= sandboxCode("APAC", item.protocol)
  return store
}

function load(): Store {
  if (cache === null || cache.session !== sessionMark()) {
    cache = withCodes(readStored() ?? buildSeed())
    persist(cache)
  }
  return cache
}

export function resetApacSandbox() {
  for (const url of objectUrls.values()) URL.revokeObjectURL(url)
  objectUrls.clear()
  files.clear()
  cache = withCodes(buildSeed())
  persist(cache)
}

/** APACs de teste ligadas à ficha, para a linha do tempo do prontuário. */
export const sandboxApacsOf = (patientId: string) =>
  structuredClone(load().apacs.filter((item) => item.patientId === patientId))

/** `urgentApacs` do sino e do dashboard: urgentes ainda na fila, mais antigas primeiro. */
export function sandboxUrgentApacs() {
  const statuses: ApacDto["status"][] = ["PENDENTE", "INSERIDO", "EM_ANALISE"]
  const urgent = load()
    .apacs.filter((item) => item.priority === "URGENTE" && statuses.includes(item.status))
    .sort((x, y) => x.createdAt.localeCompare(y.createdAt))
  return {
    count: urgent.length,
    statuses,
    items: urgent.slice(0, 10).map((item) => ({
      id: item.id,
      protocol_number: item.protocol,
      protocol_code: item.protocol_code,
      name: item.name,
      procedure: item.procedure,
      status: item.status,
      created_at: item.createdAt,
    })),
  }
}

export const findSandboxApac = (id: string) =>
  load().apacs.find((item) => item.id === id) ?? fail(404, "APAC não encontrada.")

/** Substitui o `PUT` no R2: `true` quando a URL era do modo de teste. */
export function apacSandboxStoreFile(uploadUrl: string, file: File) {
  if (!uploadUrl.startsWith(UPLOAD_PREFIX)) return false
  const id = uploadUrl.slice(UPLOAD_PREFIX.length)
  files.set(id, file)
  const url = objectUrls.get(id)
  if (url !== undefined) URL.revokeObjectURL(url)
  objectUrls.delete(id)
  return true
}

type Body = Record<string, unknown>

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "")
const mask = (value: unknown) => (text(value) === "" ? null : `••• ${text(value).slice(-4)}`)
const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()

function list(store: Store, params: URLSearchParams) {
  const search = normalize(params.get("search") ?? "")
  const status = params.get("status")
  const priority = params.get("priority")
  const procedure = params.get("procedure")
  const unit = params.get("unit")
  const from = params.get("startDate")
  const to = params.get("endDate")
  const rows = store.apacs
    .filter(
      (item) =>
        normalize(item.name).includes(search) ||
        normalizeCode(item.protocol_code ?? "") === normalizeCode(search) ||
        String(item.protocol) === search
    )
    .filter((item) => status === null || item.status === status)
    .filter((item) => priority === null || item.priority === priority)
    .filter((item) => procedure === null || item.procedure === procedure)
    .filter((item) => unit === null || item.unit === unit)
    .filter((item) => from === null || item.createdAt.slice(0, 10) >= from)
    .filter((item) => to === null || item.createdAt.slice(0, 10) <= to)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const pageSize = Math.min(Math.max(Number(params.get("pageSize")) || 50, 1), 100)
  const page = Math.max(Number(params.get("page")) || 1, 1)
  return {
    data: rows.slice((page - 1) * pageSize, page * pageSize),
    pagination: { page, pageSize, total: rows.length, totalPages: Math.max(Math.ceil(rows.length / pageSize), 1) },
  }
}

const catalog = (labels: Record<string, string>): CatalogItemDto[] =>
  Object.entries(labels)
    .map(([code, name]) => ({ id: code, code, name, active: true, created_at: "", updated_at: "" }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))

function create(store: Store, body: Body) {
  if (text(body.name) === "") fail(400, "Informe o nome do paciente.")
  if (text(body.cns) === "" && text(body.cpf) === "") fail(400, "Informe o CPF ou o CNS.")
  const patient = resolveSandboxPatient({
    name: text(body.name),
    cpf: text(body.cpf),
    cns: text(body.cns),
    birthDate: text(body.birth_date).slice(0, 10),
    municipality: text(body.municipality),
    requireCpf: false,
  })
  store.seq += 1
  const apac: SandboxApac = {
    id: crypto.randomUUID(),
    protocol: store.seq,
    protocol_code: sandboxCode("APAC", store.seq),
    name: patient.name,
    patientId: patient.id,
    cns: mask(body.cns),
    cpf: mask(body.cpf),
    procedure: text(body.procedure),
    priority: body.priority as ApacDto["priority"],
    status: "PENDENTE",
    acs: text(body.acs),
    birth_date: text(body.birth_date) || null,
    // Como na API: o município é o do paciente; o enviado só vale para quem ainda não tem.
    municipality: patient.municipality,
    note: text(body.note) || null,
    createdAt: nowIso(),
    updatedAt: nowIso(),
    has_pdf: false,
  }
  store.apacs.push(apac)
  logSandboxActivity(ACTIVITY_ACTION.APAC_CREATED, apac.id)
  return { apac, uploadUrl: `${UPLOAD_PREFIX}${apac.id}` }
}

function route(store: Store, path: string, method: string, body: Body): unknown {
  const url = new URL(path, "http://sandbox")
  const key = `${method} ${url.pathname}`
  if (key === "GET /apacs") return list(store, url.searchParams)
  if (key === "POST /apacs") return create(store, body)
  if (key === "POST /reports/apacs") return sandboxReport(structuredClone(store.apacs), body)
  if (url.pathname.startsWith("/health-")) {
    const inUse = (code: string) => store.apacs.some((item) => item.acs === code)
    return adminSandboxCall(path, { method: method as RequestOptions["method"], body }, inUse)
  }
  if (key === "GET /procedures") return catalog(APAC_PROCEDURE_LABEL)

  const found = /^\/apacs\/([^/]+)(?:\/pdf\/(upload-url|confirm|download-url))?$/.exec(url.pathname)
  const apac = store.apacs.find((item) => item.id === found?.[1]) ?? fail(404, "APAC não encontrada.")
  const action = found?.[2]
  if (action === "upload-url") return { uploadUrl: `${UPLOAD_PREFIX}${apac.id}` }
  if (action === "confirm") {
    if (!files.has(apac.id)) fail(409, "O PDF ainda não foi recebido.")
    apac.has_pdf = true
    return apac
  }
  if (action === "download-url") {
    if (apac.has_pdf !== true) fail(409, "Esta APAC não tem PDF.")
    let link = objectUrls.get(apac.id)
    if (link === undefined) {
      const file =
        files.get(apac.id) ??
        new Blob([buildSandboxPdf(["APAC FICTICIA - MODO DE TESTE", `Paciente: ${apac.name}`])], {
          type: "application/pdf",
        })
      link = URL.createObjectURL(file)
      objectUrls.set(apac.id, link)
    }
    return { downloadUrl: link }
  }
  if (method === "DELETE") {
    logSandboxActivity(ACTIVITY_ACTION.APAC_DELETED, apac.id)
    store.apacs = store.apacs.filter((item) => item !== apac)
    return undefined
  }
  if (method === "PATCH") {
    // O nome é da ficha: corrigir aqui muda em todo lugar (o listener acima atualiza as APACs).
    if (typeof body.name === "string" && apac.patientId) updateSandboxPatient(apac.patientId, { name: body.name })
    for (const field of ["name", "acs", "procedure", "status"] as const) {
      if (body[field] !== undefined)
        Object.assign(apac, { [field]: field === "name" ? stripAccents(String(body.name)) : body[field] })
    }
    if (body.note !== undefined) apac.note = text(body.note) || null
    apac.updatedAt = nowIso()
    logSandboxActivity(ACTIVITY_ACTION.APAC_UPDATED, apac.id)
    return apac
  }
  return fail(404, "Rota não simulada no modo de teste.")
}

export function apacSandboxCall(path: string, options: RequestOptions) {
  const store = load()
  const result = route(store, path, options.method ?? "GET", (options.body ?? {}) as Body)
  persist(store)
  return result === undefined ? undefined : structuredClone(result)
}
