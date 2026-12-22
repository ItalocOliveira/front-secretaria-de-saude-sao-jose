/**
 * Client HTTP da API. Ponto único de saída do frontend para a rede.
 *
 * Responsabilidades: montar a URL, anexar o `Bearer`, serializar JSON, aplicar
 * timeout e normalizar erro. Nenhum componente deve chamar `fetch` direto.
 */

import { API_BLOCKED_ROLES } from "@/lib/permissions"
import { clearToken, decodeToken, getToken } from "@/lib/session"
import { TENANT_SLUG } from "@/lib/tenant"

/** Base das chamadas — ver `.env.example`. Embutida no bundle em build time. */
const API_URL = import.meta.env.VITE_API_URL ?? "/api"

// Uma base relativa ("/api") só funciona em dev, onde o proxy do `vite.config.ts`
// intercepta e repassa para a API. No build esse proxy não existe: a URL resolveria
// contra a origem do próprio front, que serve apenas o SPA estático — 404, e a
// requisição nunca chega na API. Isso é erro de configuração do deploy (faltou
// `VITE_API_URL` nas env vars), então falhamos no import em vez de deixar o app
// subir e quebrar no primeiro login.
if (import.meta.env.PROD && !/^https?:\/\//.test(API_URL)) {
  throw new Error(
    `VITE_API_URL deve ser a URL absoluta da API em produção (recebido: "${API_URL}"). ` +
      `O proxy do Vite não existe no build. Defina-a nas env vars do host e redeploye — ` +
      `variáveis VITE_* são embutidas em build time, então um rebuild é obrigatório.`
  )
}

/**
 * Generoso de propósito: serviço hobby da Railway hiberna e a primeira requisição
 * depois do cold start leva vários segundos.
 */
const TIMEOUT_MS = 20_000

/** Erro normalizado da API. `status` 0 significa que a requisição nem chegou lá. */
export class ApiError extends Error {
  readonly status: number
  /**
   * Corpo cru da resposta de erro. **Nunca renderize nem logue**: a API não manda mais
   * `details` nos `500`, mas o corpo continua vindo de fora e pode ecoar o que foi enviado.
   */
  readonly details: unknown
  /** Segundos do header `Retry-After` (só em `429`, quando a API o manda). */
  readonly retryAfter: number | null

  constructor(status: number, message: string, details?: unknown, retryAfter: number | null = null) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.details = details
    this.retryAfter = retryAfter
  }
}

const STATUS_MESSAGE: Record<number, string> = {
  0: "Não foi possível falar com a API. Verifique sua conexão e tente novamente.",
  400: "Dados inválidos. Revise os campos e tente novamente.",
  401: "Sua sessão expirou. Entre novamente.",
  403: "Acesso negado. Seu perfil não tem permissão para esta ação.",
  404: "Recurso não encontrado.",
  409: "Este registro já existe.",
  413: "Os dados enviados são grandes demais. Reduza o texto e tente novamente.",
  429: "Muitas requisições. Aguarde um pouco e tente novamente.",
  500: "Erro interno do servidor. Tente novamente em instantes.",
}

/**
 * A API tem dois formatos de erro (`MUDANCAS_CONTRATO_SEGURANCA.md`, seção 2):
 * - regra de negócio: `{ error: "Mensagem em português" }`;
 * - framework (schema, rate limit, body grande, 500, login): `{ statusCode, error, message }`.
 * A mensagem é `message ?? error`.
 */
function extractMessage(status: number, payload: unknown) {
  if (typeof payload !== "object" || payload === null) {
    return null
  }

  const { message, error, statusCode, code } = payload as Record<string, unknown>

  // Bloqueio de dado pessoal do assistente: a mensagem é em português e diz o que fazer.
  if (code === "PERSONAL_DATA" && typeof message === "string" && message.length > 0) {
    return message
  }

  // `400`/`413` do validador de schema vêm em inglês ("body/name must be string",
  // "Request body is too large") — os formulários já limitam os campos, então isso só
  // aparece em caso de bug; a mensagem genérica em português serve melhor ao usuário.
  if (typeof statusCode === "number" && (status === 400 || status === 413)) {
    return null
  }

  if (typeof message === "string" && message.length > 0) {
    return message
  }

  if (typeof error === "string" && error.length > 0) {
    return error
  }

  return null
}

async function readPayload(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return undefined
  }

  const text = await response.text()
  if (text.length === 0) {
    return undefined
  }

  try {
    return JSON.parse(text)
  } catch {
    // Erro de gateway costuma vir em HTML; o texto cru ainda ajuda no debug.
    return text
  }
}

/** `Retry-After` em segundos (a API manda inteiro); qualquer outro formato vira `null`. */
function readRetryAfter(response: Response) {
  const seconds = Number(response.headers.get("Retry-After"))
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : null
}

export type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"
  body?: unknown
  signal?: AbortSignal
  /** `false` apenas em rotas públicas (`POST /auth/login`). */
  auth?: boolean
}

/** Só entrar e saber quem entrou: o resto de uma conta de teste é respondido no navegador. */
const SESSION_PATHS: readonly string[] = ["/auth/login", "/auth/me", "/auth/tenant"]

function isBlocked(path: string) {
  const token = getToken()
  const role = token === null ? undefined : decodeToken(token)?.role
  return role !== undefined && API_BLOCKED_ROLES.includes(role) && !SESSION_PATHS.includes(path)
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, signal, auth = true } = options

  if (isBlocked(path)) {
    throw new ApiError(403, "Indisponível no modo de teste: nada é enviado à API.")
  }

  const headers = new Headers()
  if (body !== undefined) {
    headers.set("Content-Type", "application/json")
  }

  // Município do endereço, em toda rota da API (inclusive as públicas). Sem município,
  // nada de header vazio. As URLs do R2 não passam por aqui — e não podem levá-lo.
  if (TENANT_SLUG !== undefined) {
    headers.set("X-Tenant", TENANT_SLUG)
  }

  if (auth) {
    const token = getToken()
    if (token !== null) {
      headers.set("Authorization", `Bearer ${token}`)
    }
  }

  const timeout = AbortSignal.timeout(TIMEOUT_MS)

  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal === undefined ? timeout : AbortSignal.any([signal, timeout]),
    })
  } catch (error) {
    // Cancelamento vindo do React Query não é falha: propaga como está para ele
    // não tratar a query como erro.
    if (signal?.aborted === true) {
      throw error
    }

    const timedOut = timeout.aborted
    throw new ApiError(0, timedOut ? "A API demorou demais para responder. Tente novamente." : STATUS_MESSAGE[0], error)
  }

  if (response.status === 401) {
    // Não existe refresh token no contrato: 401 é fim de sessão, sem recuperação —
    // inclusive "Sessão de outro município" (token de outra prefeitura).
    // Limpar aqui faz as guardas de rota reagirem sozinhas.
    clearToken()
  }

  const payload = await readPayload(response)

  if (!response.ok) {
    const message =
      extractMessage(response.status, payload) ?? STATUS_MESSAGE[response.status] ?? "Erro inesperado na API."
    throw new ApiError(response.status, message, payload, readRetryAfter(response))
  }

  return payload as T
}
