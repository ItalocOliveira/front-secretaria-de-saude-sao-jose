/** Modo de teste dos documentos e protocolos: numeração por tipo, PDFs só na memória da aba. */
import type { RequestOptions } from "@/api/client"
import type { DocumentDto } from "@/api/documents"
import { ACTIVITY_ACTION } from "@/lib/activity"
import { logSandboxActivity } from "@/lib/admin-sandbox"
import { DOCUMENT_TYPE_LABEL, type DocumentDestination, type DocumentStatus, type DocumentType } from "@/lib/document"
import { buildSandboxPdf } from "@/lib/sandbox-pdf"
import {
  createSandboxFiles,
  createSandboxStore,
  daysAgo,
  fail,
  normalize,
  nowIso,
  paginate,
  text,
} from "@/lib/sandbox-store"

const files = createSandboxFiles("sandbox:document:")
const samples = new Map<string, string>()

/** Número, ano, protocolo e identificação, como a API: contagem por tipo e por ano. */
function numbered(documents: DocumentDto[], type: DocumentType, otherType: string | undefined, createdAt: string) {
  const date = new Date(createdAt)
  const year = date.getFullYear()
  const number =
    1 +
    Math.max(
      0,
      ...documents
        .filter((item) => item.type === type && item.document_year === year)
        .map((item) => item.document_number ?? 0)
    )
  const label = type === "OUTRO" ? (otherType ?? "OUTRO") : DOCUMENT_TYPE_LABEL[type]
  return {
    document_number: number,
    document_year: year,
    protocol_number: `${String(date.getMonth() + 1).padStart(2, "0")}${year}${String(number).padStart(5, "0")}`,
    identification: `${label.toUpperCase()} Nº ${number}`,
  }
}

function build(
  documents: DocumentDto[],
  type: DocumentType,
  destination: DocumentDestination,
  status: DocumentStatus,
  createdAt: string,
  extra: Pick<DocumentDto, "note" | "other_type" | "other_destination">
): DocumentDto {
  return {
    id: crypto.randomUUID(),
    type,
    destination,
    status,
    createdAt,
    updatedAt: createdAt,
    ...extra,
    ...numbered(documents, type, extra.other_type, createdAt),
  }
}

function buildSeed(): DocumentDto[] {
  const documents: DocumentDto[] = []
  const add = (type: DocumentType, destination: DocumentDestination, status: DocumentStatus, days: number) =>
    documents.unshift(build(documents, type, destination, status, daysAgo(days), { note: "Documento de exemplo." }))
  add("OFICIO", "COMPRAS", "ATENDIDO", 9)
  add("MEMORANDO", "RH", "SOLICITADO", 4)
  add("OFICIO", "PROMOTORIA", "SOLICITADO", 1)
  return documents
}

const store = createSandboxStore("documents", buildSeed)

export function resetDocumentsSandbox() {
  files.clear()
  for (const url of samples.values()) URL.revokeObjectURL(url)
  samples.clear()
  store.reset()
}

export const documentsSandboxStoreFile = (uploadUrl: string, file: File) => files.store(uploadUrl, file)

/** O PDF enviado; sem ele (exemplos ou após recarregar), um PDF fictício. */
function view(document: DocumentDto): DocumentDto {
  let url = files.url(document.id) ?? samples.get(document.id)
  if (url === undefined) {
    const pdf = buildSandboxPdf(["DOCUMENTO FICTICIO - MODO DE TESTE", document.identification])
    url = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }))
    samples.set(document.id, url)
  }
  return { ...document, pdf_url: url }
}

type Body = Record<string, unknown>

function list(documents: DocumentDto[], params: URLSearchParams) {
  const search = normalize(params.get("search") ?? "")
  const status = params.get("status")
  const type = params.get("type")
  const destination = params.get("destination")
  const from = params.get("startDate")
  const to = params.get("endDate")
  const rows = documents
    .filter(
      (item) =>
        normalize(`${item.identification} ${item.protocol_number}`).includes(search) ||
        String(item.document_number) === search
    )
    .filter((item) => status === null || item.status === status)
    .filter((item) => type === null || item.type === type)
    .filter((item) => destination === null || item.destination === destination)
    .filter((item) => from === null || item.createdAt.slice(0, 10) >= from)
    .filter((item) => to === null || item.createdAt.slice(0, 10) <= to)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const page = paginate(rows, params)
  return { ...page, data: page.data.map(view) }
}

function route(documents: DocumentDto[], path: string, method: string, body: Body): unknown {
  const url = new URL(path, "http://sandbox")
  const id = url.pathname.split("/")[2]
  if (id === undefined) {
    if (method !== "POST") return list(documents, url.searchParams)
    const document = build(
      documents,
      body.type as DocumentType,
      body.destination as DocumentDestination,
      "SOLICITADO",
      nowIso(),
      {
        note: text(body.note) || undefined,
        other_type: text(body.other_type).toUpperCase() || undefined,
        other_destination: text(body.other_destination) || undefined,
      }
    )
    documents.unshift(document)
    logSandboxActivity(ACTIVITY_ACTION.DOCUMENT_CREATED, document.id)
    return { document, uploadUrl: files.uploadUrl(document.id) }
  }

  const document = documents.find((item) => item.id === id) ?? fail(404, "Documento não encontrado.")
  if (method === "DELETE") {
    documents.splice(documents.indexOf(document), 1)
    logSandboxActivity(ACTIVITY_ACTION.DOCUMENT_DELETED, document.id)
    return undefined
  }
  const type = (body.type as DocumentType | undefined) ?? document.type
  const otherType = text(body.other_type).toUpperCase() || document.other_type
  if (type !== document.type) {
    const others = documents.filter((item) => item !== document)
    const renumbered = numbered(others, type, otherType, document.createdAt)
    Object.assign(document, renumbered, { type, protocol_number: document.protocol_number })
  }
  if (type === "OUTRO") {
    document.other_type = otherType
    document.identification = `${(otherType ?? "OUTRO").toUpperCase()} Nº ${document.document_number}`
  } else delete document.other_type
  if (typeof body.note === "string") document.note = body.note.trim() || undefined
  if (typeof body.status === "string") document.status = body.status as DocumentStatus
  document.updatedAt = nowIso()
  logSandboxActivity(ACTIVITY_ACTION.DOCUMENT_UPDATED, document.id)
  return view(document)
}

export function documentsSandboxCall(path: string, options: RequestOptions = {}): unknown {
  const documents = store.load()
  const result = route(documents, path, options.method ?? "GET", (options.body ?? {}) as Body)
  store.save()
  return result === undefined ? undefined : structuredClone(result)
}
