import type { UserRole } from "@/lib/apac"
import { request } from "@/api/client"
import { applySandboxProfile } from "@/lib/account-sandbox"

export type LoginPayload = {
  cpf: string
  password: string
}

export type LoginResponse = {
  token: string
}

/**
 * Resposta de `GET /auth/me`.
 *
 * O `cpf` vem **hasheado** e não deve ser exibido. `name` passou a vir (atualização
 * de 05/12/2026, ainda sem comunicado em `.docs/att-backend/`); opcional para não
 * quebrar contra um deploy anterior. Na tela, use só o primeiro nome (`firstName`).
 */
export type AuthenticatedUser = {
  id: string
  cpf: string
  role: UserRole
  name?: string
  /**
   * Perfil (`.docs/att-backend/2026-12-20-perfil-do-usuario.md`) — opcionais por segurança contra um deploy
   * anterior da API. `avatarUrl` é um link de **1 hora** (nunca vai para storage); `null` = sem foto, mostre as
   * iniciais. `nameChangeAvailableAt` (ISO 8601) no futuro = nome travado até lá; `null` = pode trocar agora.
   */
  tenantId?: string
  tenant?: { name: string; slug: string }
  avatarUrl?: string | null
  createdAt?: string
  nameChangeAvailableAt?: string | null
}

/**
 * Logos do município (`.docs/att-backend/2026-11-16-logos-municipio.md`): URLs assinadas do R2
 * que **expiram em 1 hora** — vão direto no `<img src>`, nunca para `localStorage`. `null` = sem logo.
 * Enviadas só pelo painel admin; PNG, JPEG ou WEBP.
 */
export type TenantLogos = {
  prefeitura: string | null
  secretaria: string | null
}

export type TenantLogoKind = keyof TenantLogos

/** Resposta de `GET /auth/tenant`. `slug` serve só para exibir — o header usa o do endereço. */
export type TenantInfo = {
  name: string
  slug: string
  /**
   * `false` = município suspenso pelo painel admin: login dá `403` e as rotas autenticadas
   * dão `401` (`.docs/att-backend/2026-11-13-municipio-suspenso.md`).
   */
  active: boolean
  /** Opcional por segurança: API anterior ao comunicado não manda o campo (= sem logos). */
  logos?: TenantLogos
}

export function login(payload: LoginPayload) {
  return request<LoginResponse>("/auth/login", { method: "POST", body: payload, auth: false })
}

/** Público. Valida o município do endereço: `404` = slug inexistente. */
export function getTenant(signal?: AbortSignal) {
  return request<TenantInfo>("/auth/tenant", { signal, auth: false })
}

export async function getAuthenticatedUser(signal?: AbortSignal) {
  return applySandboxProfile(await request<AuthenticatedUser>("/auth/me", { signal }))
}
