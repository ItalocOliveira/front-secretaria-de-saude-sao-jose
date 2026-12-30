import type { ApacAcs, ApacPriority, ApacProcedure, ApacStatus } from "@/lib/apac"
import { request, type RequestOptions } from "@/api/client"
import { mapPage, toListQuery, type ListParams, type Paginated } from "@/api/pagination"
import { apacSandboxCall, apacSandboxStoreFile, isApacSandbox } from "@/lib/apac-sandbox"

/** No modo de teste (`APAC_SANDBOX_ROLES`) nada chega à API. */
function call<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return isApacSandbox() ? Promise.resolve(apacSandboxCall(path, options) as T) : request<T>(path, options)
}

/**
 * Objeto devolvido por `GET /apacs`, `POST /apacs` e `PATCH /apacs/:id`
 * (`ApacDomain` no backend). `id` é garantido pela API.
 */
export type ApacDto = {
  id: string
  name: string
  /** `APAC26-4821-K`. Ausente numa API anterior. */
  protocol_code?: string | null
  /** Texto puro (não é mais criptografado pela API) — ainda é dado pessoal de saúde. Ausente sem CNS. */
  cns?: string | null
  /** Texto puro, quando informado — mesmo cuidado do `cns`. */
  cpf?: string | null
  patientId?: string | null
  procedure: ApacProcedure
  priority: ApacPriority
  status: ApacStatus
  /** ACS (Agente Comunitário de Saúde) responsável. Editável via `PATCH`. */
  acs: ApacAcs
  /** `code` da unidade de saúde; ausente se a APAC não tem unidade. */
  unit?: string | null
  birth_date?: string | null
  municipality?: string | null
  /** Observação livre (até 2000). Sem observação o campo não vem. */
  note?: string | null
  createdAt: string
  updatedAt: string
  // `pdf_url` ainda vem na resposta, mas foi omitido de propósito: abrir por ele não fica no registro
  // de atividade e a API vai removê-lo. O link é pedido no clique — `requestApacPdfDownloadUrl`.
  /** `true` só depois de `POST /apacs/:id/pdf/confirm` (a API confere o arquivo no bucket). */
  has_pdf?: boolean
}

/**
 * Modelo que a UI consome.
 *
 * `cns` e `cpf` são dado pessoal de saúde: só entram aqui para o diálogo de
 * detalhes exibi-los sob demanda — não devem ir para log, `localStorage`,
 * query string, nem entrar na busca da listagem.
 */
export type Apac = {
  id: string
  name: string
  protocolCode: string | null
  /** `null` = sem CNS (basta o CPF). */
  cns: string | null
  cpf: string | null
  /** Ficha do paciente; `null` nas APACs antigas sem vínculo. */
  patientId: string | null
  procedure: ApacProcedure
  priority: ApacPriority
  status: ApacStatus
  /** ACS responsável — editável via `PATCH`. */
  acs: ApacAcs
  /** Código da unidade de saúde; `null` = sem unidade. */
  unit: string | null
  municipality: string | null
  /** Observação livre; `null` = sem observação. */
  note: string | null
  birthDate: string | null
  createdAt: string
  updatedAt: string
  /**
   * PDF enviado e confirmado (`has_pdf`). `true` → "Ver PDF" (link pedido no clique, via
   * `useOpenApacPdf`); `false` → oferecer "Anexar PDF".
   */
  hasPdf: boolean
}

export function toApac(dto: ApacDto): Apac {
  return {
    id: dto.id,
    name: dto.name,
    protocolCode: dto.protocol_code || null,
    cns: dto.cns ?? null,
    cpf: dto.cpf ?? null,
    patientId: dto.patientId ?? null,
    procedure: dto.procedure,
    priority: dto.priority,
    status: dto.status,
    acs: dto.acs,
    unit: dto.unit ?? null,
    municipality: dto.municipality ?? null,
    note: dto.note?.trim() ? dto.note : null,
    birthDate: dto.birth_date ?? null,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
    hasPdf: dto.has_pdf === true,
  }
}

/** Campos aceitos em `POST /apacs`. `status` não entra: a API cria como `PENDENTE`. */
export type CreateApacPayload = {
  name: string
  /** Pelo menos um entre `cns` e `cpf` (só dígitos); sem nenhum, a API responde `400`. */
  cns?: string
  procedure: ApacProcedure
  priority: ApacPriority
  /** ACS (Agente Comunitário de Saúde) responsável — obrigatório pela API. */
  acs: ApacAcs
  /** Opcional: sem ela, vale a unidade do ACS. */
  unit?: string
  birth_date?: string
  cpf?: string
  municipality?: string
  /** Opcional; vazio = sem observação. */
  note?: string
}

export type CreateApacResult = {
  apac: Apac
  /** Presigned PUT do Cloudflare R2, válida por 15 min. Usar com `attachApacPdf`. */
  uploadUrl: string
}

/**
 * Filtros extras de `GET /apacs`, além de `search`/`status`. Combinam entre si e o `total` da
 * paginação considera todos.
 */
export type ApacListParams = ListParams<ApacStatus> & {
  priority?: ApacPriority
  /** Código do procedimento, valor exato (comunicado 2026-12-23-apac-filtro-por-procedimento). */
  procedure?: ApacProcedure
  /** Código da unidade de saúde, valor exato (comunicado 2026-12-30-filtro-unidade-apac). */
  unit?: string
  /**
   * `YYYY-MM-DD`, pela data de criação, no dia inteiro do horário da Paraíba (a API converte o
   * fuso). Cada um funciona sozinho ("a partir de" / "até"); `startDate` depois de `endDate` → 400.
   */
  startDate?: string
  endDate?: string
}

/**
 * `GET /apacs` paginado, mais recentes primeiro. `search` filtra só pelo nome do paciente
 * (CPF/CNS não são pesquisáveis — e nem devem ir para a URL).
 */
export async function listApacs(params: ApacListParams, signal?: AbortSignal) {
  const { priority, procedure, unit, startDate, endDate, ...list } = params
  const query = toListQuery(list, { priority, procedure, unit, startDate, endDate })
  const page = await call<Paginated<ApacDto>>(`/apacs${query}`, { signal })
  return mapPage(page, toApac)
}

export async function createApac(payload: CreateApacPayload): Promise<CreateApacResult> {
  const data = await call<{ apac: ApacDto; uploadUrl: string }>("/apacs", { method: "POST", body: payload })
  return { apac: toApac(data.apac), uploadUrl: data.uploadUrl }
}

/**
 * Campos aceitos em `PATCH /apacs/:id` — todos opcionais, envie só o que muda.
 * `cns`, `priority`, `birth_date` e `cpf` não são editáveis por aqui.
 */
export type UpdateApacPayload = {
  name?: string
  acs?: ApacAcs
  /** Vazio não apaga: só envie um código. */
  unit?: string
  procedure?: ApacProcedure
  /** Texto grava/substitui; `""` (ou `null`) apaga; ausente não mexe. */
  note?: string | null
  status?: ApacStatus
}

export async function updateApac(id: string, payload: UpdateApacPayload): Promise<Apac> {
  const data = await call<ApacDto>(`/apacs/${id}`, { method: "PATCH", body: payload })
  return toApac(data)
}

/** `404` se o `id` não existir (ou for de outro município). */
export async function deleteApac(id: string): Promise<void> {
  await call<undefined>(`/apacs/${id}`, { method: "DELETE" })
}

/**
 * `POST /apacs/:id/pdf/upload-url` — presigned PUT (15 min) para anexar ou **substituir** o PDF
 * de uma APAC já cadastrada. Sem body.
 */
export async function requestApacPdfUploadUrl(id: string): Promise<string> {
  const data = await call<{ uploadUrl: string }>(`/apacs/${id}/pdf/upload-url`, { method: "POST" })
  return data.uploadUrl
}

/**
 * `POST /apacs/:id/pdf/download-url` — presigned GET do PDF, válida por **5 min**, pedida a cada
 * abertura: a API grava `APAC_PDF_VIEWED` (quem abriu e quando) no registro de atividade do
 * município. Sem body; `404` APAC inexistente, `409` sem PDF confirmado. Comunicado
 * `.docs/att-backend/2026-11-16-lgpd-users-e-pdf-apacs.md`, seção 4.
 */
export async function requestApacPdfDownloadUrl(id: string): Promise<string> {
  const data = await call<{ downloadUrl: string }>(`/apacs/${id}/pdf/download-url`, { method: "POST" })
  return data.downloadUrl
}

/**
 * `POST /apacs/:id/pdf/confirm` — chamar depois do `PUT` no R2. A API confere o arquivo no
 * bucket e marca `has_pdf`; `409` se ele não chegou. Idempotente.
 */
export async function confirmApacPdf(id: string): Promise<Apac> {
  const data = await call<ApacDto>(`/apacs/${id}/pdf/confirm`, { method: "POST" })
  return toApac(data)
}

/**
 * PUT direto pro bucket com uma presigned URL (`createApac` ou `requestApacPdfUploadUrl`). O
 * backend nunca vê o arquivo, então isso **não** passa por `request()`: sem `Bearer`. O
 * `Content-Type: application/pdf` é obrigatório — a URL foi assinada com ele. Se a URL expirou
 * (>15 min), o `PUT` volta 403.
 */
export async function uploadApacPdf(uploadUrl: string, file: File, signal?: AbortSignal) {
  if (apacSandboxStoreFile(uploadUrl, file)) return

  let response: Response
  try {
    response = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/pdf" },
      body: file,
      signal,
    })
  } catch (error) {
    if (signal?.aborted === true) {
      throw error
    }
    throw new Error("Não foi possível enviar o PDF. Verifique sua conexão e tente novamente.", { cause: error })
  }

  if (!response.ok) {
    throw new Error(
      response.status === 403
        ? "O link de envio expirou (validade de 15 minutos). Tente enviar o PDF de novo."
        : "Não foi possível enviar o PDF."
    )
  }
}

/**
 * Fluxo completo de anexo: `upload-url` (se não vier uma URL pronta, como a do `POST /apacs`)
 * → `PUT` no R2 → `confirm`. Sem o `confirm`, a APAC fica com `has_pdf: false` mesmo com o
 * arquivo no bucket. Repetir tudo é seguro: gera outra URL e substitui o arquivo.
 */
export async function attachApacPdf(id: string, file: File, uploadUrl?: string): Promise<Apac> {
  await uploadApacPdf(uploadUrl ?? (await requestApacPdfUploadUrl(id)), file)
  return confirmApacPdf(id)
}
