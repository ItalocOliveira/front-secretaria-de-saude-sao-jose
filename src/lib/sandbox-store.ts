/**
 * Base do modo de teste (`API_BLOCKED_ROLES`): um armazenamento por assunto no `sessionStorage`, preso ao login
 * atual (some ao sair, fechar a aba ou expirar a sessão). Arquivos enviados ficam só na memória da aba.
 */
import { ApiError } from "@/api/client"
import { API_BLOCKED_ROLES } from "@/lib/permissions"
import { decodeToken, getToken } from "@/lib/session"
import { TENANT_SLUG } from "@/lib/tenant"

export function currentClaims() {
  const token = getToken()
  return token === null ? null : decodeToken(token)
}

export function isTesterSandbox() {
  const claims = currentClaims()
  return claims !== null && API_BLOCKED_ROLES.includes(claims.role)
}

export function fail(status: number, message: string): never {
  throw new ApiError(status, message)
}

export const nowIso = () => new Date().toISOString()
export const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()
export const text = (value: unknown) => (typeof value === "string" ? value.trim() : "")
export const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()

/** `page`/`pageSize` como nas listagens da API. */
export function paginate<T>(rows: T[], params: URLSearchParams) {
  const pageSize = Math.min(Math.max(Number(params.get("pageSize")) || 50, 1), 100)
  const page = Math.max(Number(params.get("page")) || 1, 1)
  return {
    data: rows.slice((page - 1) * pageSize, page * pageSize),
    pagination: { page, pageSize, total: rows.length, totalPages: Math.max(Math.ceil(rows.length / pageSize), 1) },
  }
}

export function createSandboxStore<T>(name: string, seed: () => T) {
  const key = () => `icos.${name}-sandbox.v1.${TENANT_SLUG ?? "local"}`
  const mark = () => {
    const claims = currentClaims()
    return claims === null ? "anonimo" : `${claims.id}:${claims.exp}`
  }
  let cache: { session: string; data: T } | null = null

  const save = () => {
    try {
      window.sessionStorage.setItem(key(), JSON.stringify(cache))
    } catch {
      // Sem storage: segue em memória até recarregar.
    }
  }

  const load = (): T => {
    if (cache === null || cache.session !== mark()) {
      try {
        const stored = JSON.parse(window.sessionStorage.getItem(key()) ?? "null") as typeof cache
        cache = stored?.session === mark() ? stored : null
      } catch {
        cache = null
      }
      cache ??= { session: mark(), data: seed() }
      save()
    }
    return cache.data
  }

  return {
    load,
    save,
    reset() {
      cache = { session: mark(), data: seed() }
      save()
    },
  }
}

/** Arquivos "enviados" no modo de teste: substitui o `PUT` no R2 e gera links locais. */
export function createSandboxFiles(prefix: string) {
  const files = new Map<string, File>()
  const urls = new Map<string, string>()
  const revoke = (id: string) => {
    const url = urls.get(id)
    if (url !== undefined) URL.revokeObjectURL(url)
    urls.delete(id)
  }

  return {
    uploadUrl: (id: string) => `${prefix}${id}`,
    /** `true` quando a URL era deste modo de teste (nada vai para a rede). */
    store(uploadUrl: string, file: File) {
      if (!uploadUrl.startsWith(prefix)) return false
      const id = uploadUrl.slice(prefix.length)
      revoke(id)
      files.set(id, file)
      return true
    },
    has: (id: string) => files.has(id),
    url(id: string) {
      const file = files.get(id)
      if (file === undefined) return undefined
      const url = urls.get(id) ?? URL.createObjectURL(file)
      urls.set(id, url)
      return url
    },
    clear() {
      for (const id of [...urls.keys()]) revoke(id)
      files.clear()
    },
  }
}
