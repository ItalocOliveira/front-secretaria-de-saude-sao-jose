import type { DocumentDestination, DocumentStatus, DocumentType } from "@/lib/document"
import { request, type RequestOptions } from "@/api/client"
import { mapPage, toListQuery, type ListParams, type Paginated } from "@/api/pagination"
import { documentsSandboxCall, documentsSandboxStoreFile } from "@/lib/documents-sandbox"
import { isTesterSandbox } from "@/lib/sandbox-store"

/** No modo de teste nada chega à API. */
function call<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return isTesterSandbox() ? Promise.resolve(documentsSandboxCall(path, options) as T) : request<T>(path, options)
}

/**
 * Objeto devolvido por `GET /documents`, `POST /documents` e `PATCH /documents/:id`. Contrato do
 * comunicado `.docs/att-backend/2026-12-01-tipos-documentos.md`: o `name` saiu; tipo, número e a
 * identificação pronta vêm da API.
 */
export type DocumentDto = {
  id: string
  /**
   * `MM` + `AAAA` + número do documento com 5 dígitos (ex.: "12202600001"), mês e ano no horário da
   * Paraíba. **Repete entre tipos** (Memorando nº 1 e Despacho nº 1 do mesmo mês) — nunca use como
   * chave, use o `id`. Antigos mantêm o formato anterior.
   */
  protocol_number: string
  type: DocumentType
  /** Texto do tipo "Outro", em maiúsculas. Nos antigos (migrados para `OUTRO`), o nome antigo. */
  other_type?: string
  /** Contagem por tipo e por ano no município (todo "Outro" divide a mesma). Ausente nos antigos. */
  document_number?: number
  document_year?: number
  /** Pronta para exibir: "MEMORANDO Nº 158"; nos antigos, só o texto ("MEMO:157"). */
  identification: string
  note?: string
  destination: DocumentDestination
  /** Só presente quando `destination === "OUTRO"`. */
  other_destination?: string
  status: DocumentStatus
  createdAt: string
  updatedAt: string
  /**
   * Presigned URL de **download**, válida por 1h, gerada a cada `GET /documents`
   * (mesmo esquema do `pdf_url` de `ApacDto`). Só no `GET` — opcional/nula aqui por segurança.
   */
  pdf_url?: string | null
}

/** Modelo que a UI consome. */
export type Document = {
  id: string
  protocolNumber: string
  type: DocumentType
  otherType: string | null
  documentNumber: number | null
  documentYear: number | null
  identification: string
  note: string | null
  destination: DocumentDestination
  otherDestination: string | null
  status: DocumentStatus
  createdAt: string
  updatedAt: string
  /** Presigned URL de download do PDF, válida por 1h. `null` se a API não mandar. */
  pdfUrl: string | null
}

export function toDocument(dto: DocumentDto): Document {
  return {
    id: dto.id,
    protocolNumber: dto.protocol_number,
    type: dto.type,
    otherType: dto.other_type ?? null,
    documentNumber: dto.document_number ?? null,
    documentYear: dto.document_year ?? null,
    identification: dto.identification,
    note: dto.note ?? null,
    destination: dto.destination,
    otherDestination: dto.other_destination ?? null,
    status: dto.status,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
    pdfUrl: dto.pdf_url ?? null,
  }
}

/**
 * Campos aceitos em `POST /documents`. Número, protocolo e `status` não entram: a API gera
 * (`status` sempre nasce `SOLICITADO`).
 */
export type CreateDocumentPayload = {
  type: DocumentType
  /** Obrigatório (e só deve ser enviado) com `type === "OUTRO"` — a API responde 400 sem isso. */
  other_type?: string
  note?: string
  destination: DocumentDestination
  /** Obrigatório (e só deve ser enviado) quando `destination === "OUTRO"` — a API responde 400 sem isso. */
  other_destination?: string
}

export type CreateDocumentResult = {
  document: Document
  /** Presigned PUT do Cloudflare R2, válida por 15 min. Usar com `uploadDocumentPdf`. */
  uploadUrl: string
}

/**
 * Filtros de `GET /documents`. Do contrato: `page`/`pageSize`/`status` e `search`, que procura no
 * tipo, no texto do "Outro", no protocolo e, se for só número, no número do documento.
 * Desde o comunicado `2026-12-01-filtros-documentos`: `type`, `destination` e `startDate`/`endDate`
 * (`YYYY-MM-DD`, dia inteiro no horário da Paraíba, como em `GET /apacs`).
 */
export type DocumentListParams = ListParams<DocumentStatus> & {
  type?: DocumentType
  destination?: DocumentDestination
  startDate?: string
  endDate?: string
}

/** `GET /documents` paginado, mais recentes primeiro. */
export async function listDocuments(params: DocumentListParams, signal?: AbortSignal) {
  const { type, destination, startDate, endDate, ...list } = params
  const query = toListQuery(list, { type, destination, startDate, endDate })
  const page = await call<Paginated<DocumentDto>>(`/documents${query}`, { signal })
  return mapPage(page, toDocument)
}

export type DocumentsSummary = { total: number; requested: number; attended: number }

/**
 * Indicadores gerais (total, solicitados, atendidos) sem relatório próprio: três `GET /documents`
 * com `pageSize=1`, lendo só `pagination.total` — já funciona com a API atual e nunca conta a
 * página carregada.
 */
export async function getDocumentsSummary(signal?: AbortSignal): Promise<DocumentsSummary> {
  const count = (status?: DocumentStatus) =>
    call<Paginated<DocumentDto>>(`/documents${toListQuery({ page: 1, pageSize: 1, status })}`, { signal }).then(
      (page) => page.pagination.total
    )
  const [total, requested, attended] = await Promise.all([count(), count("SOLICITADO"), count("ATENDIDO")])
  return { total, requested, attended }
}

export async function createDocument(payload: CreateDocumentPayload): Promise<CreateDocumentResult> {
  const data = await call<{ document: DocumentDto; uploadUrl: string }>("/documents", {
    method: "POST",
    body: payload,
  })
  return { document: toDocument(data.document), uploadUrl: data.uploadUrl }
}

/**
 * Campos aceitos em `PATCH /documents/:id` — todos opcionais, envie só o que muda. Número e
 * protocolo não são editáveis. Trocar `type` dá ao documento o próximo número do tipo novo (no ano
 * em que foi criado; o protocolo não muda). `type: "OUTRO"` exige `other_type`; sem `type`, o
 * `other_type` só muda documento que já é "Outro" (sem renumerar). `destination` não é editável.
 */
export type UpdateDocumentPayload = {
  type?: DocumentType
  other_type?: string
  note?: string
  status?: DocumentStatus
}

export async function updateDocument(id: string, payload: UpdateDocumentPayload): Promise<Document> {
  const data = await call<DocumentDto>(`/documents/${id}`, { method: "PATCH", body: payload })
  return toDocument(data)
}

/**
 * `DELETE /documents/:id` — só `DEV`. Apaga o registro **e** o PDF no armazenamento; não dá
 * pra desfazer. Responde `204` sem corpo e `404` se o documento já não existe. Sem `body`,
 * então `request()` não manda `Content-Type: application/json` (com corpo vazio, o Fastify
 * responderia `400`).
 */
export async function deleteDocument(id: string): Promise<void> {
  await call<undefined>(`/documents/${id}`, { method: "DELETE" })
}

/**
 * PUT direto pro bucket com a presigned URL devolvida por `createDocument`. O backend
 * nunca vê o arquivo, então isso **não** passa por `request()`: sem `Bearer`. `fetch`
 * usa o `Content-Type` do próprio `File` automaticamente — mesmo padrão de `uploadApacPdf`
 * e `uploadItemImage`. Se a URL expirou (>15 min), o `PUT` volta 403.
 */
export async function uploadDocumentPdf(uploadUrl: string, file: File, signal?: AbortSignal) {
  if (documentsSandboxStoreFile(uploadUrl, file)) return
  let response: Response
  try {
    response = await fetch(uploadUrl, { method: "PUT", body: file, signal })
  } catch (error) {
    if (signal?.aborted === true) {
      throw error
    }
    throw new Error("Não foi possível enviar o PDF. Verifique sua conexão e tente novamente.", { cause: error })
  }

  if (!response.ok) {
    throw new Error(
      response.status === 403
        ? "O link de envio expirou (validade de 15 minutos). O documento já foi cadastrado; tente reenviar o PDF."
        : "Não foi possível enviar o PDF."
    )
  }
}
