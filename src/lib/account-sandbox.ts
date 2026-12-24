/**
 * Perfil e assistente no modo de teste (`API_BLOCKED_ROLES`): respostas fictícias, sem API e sem auditoria. Nome e
 * foto ficam no `sessionStorage`, presos ao login; senha nunca é guardada e o que se pergunta ao assistente é
 * descartado.
 */
import { stripAccents } from "@/lib/names"
import type { AuthenticatedUser } from "@/api/auth"
import type { FaqItem } from "@/api/assistant"
import { API_BLOCKED_ROLES } from "@/lib/permissions"
import { decodeToken, getToken } from "@/lib/session"
import { TENANT_SLUG } from "@/lib/tenant"

type Overrides = { session: string; name?: string; avatarUrl?: string }

const storageKey = () => `icos.account-sandbox.v1.${TENANT_SLUG ?? "local"}`

function currentUser() {
  const token = getToken()
  return token === null ? null : decodeToken(token)
}

export function isTestAccount() {
  const claims = currentUser()
  return claims !== null && API_BLOCKED_ROLES.includes(claims.role)
}

const sessionMark = () => `${currentUser()?.id}:${currentUser()?.exp}`

function readOverrides(): Overrides {
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(storageKey()) ?? "null") as Overrides | null
    if (parsed?.session === sessionMark()) return parsed
  } catch {
    // Storage indisponível ou corrompido: começa sem alterações.
  }
  return { session: sessionMark() }
}

function saveOverrides(patch: Partial<Overrides>) {
  try {
    window.sessionStorage.setItem(storageKey(), JSON.stringify({ ...readOverrides(), ...patch }))
  } catch {
    // Sem storage a alteração vale só até o próximo `GET /auth/me`.
  }
}

/** Aplica sobre o `/auth/me` real o nome e a foto trocados em modo de teste. */
export function applySandboxProfile(user: AuthenticatedUser): AuthenticatedUser {
  if (!isTestAccount()) return user
  const { name, avatarUrl } = readOverrides()
  return { ...user, name: name ?? user.name, avatarUrl: avatarUrl ?? user.avatarUrl }
}

/** Foto trocada pelo tester no perfil, se houver. */
export const sandboxOwnAvatarUrl = () => readOverrides().avatarUrl ?? null

export function sandboxUpdateName(name: string) {
  const upper = stripAccents(name.trim()).toLocaleUpperCase("pt-BR")
  saveOverrides({ name: upper })
  return { name: upper, nameChangeAvailableAt: new Date().toISOString() }
}

export async function sandboxReplaceAvatar(blob: Blob) {
  const avatarUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error("Não foi possível ler a foto."))
    reader.readAsDataURL(blob)
  })
  saveOverrides({ avatarUrl })
  return { avatarUrl }
}

/** A senha da conta não muda: devolve o token atual para a sessão seguir. */
export function sandboxChangePassword() {
  return { token: getToken() ?? "" }
}

export const SANDBOX_FAQ: FaqItem[] = [
  {
    id: 1,
    category: "Modo de teste",
    question: "O que é o modo de teste?",
    variations: ["teste", "dados fictícios"],
    answer: "Tudo o que você vê e faz é **fictício**: nada vai para o banco de dados nem para a auditoria.",
  },
  {
    id: 2,
    category: "Modo de teste",
    question: "Como volto aos dados de exemplo?",
    variations: ["restaurar", "zerar"],
    answer: "Use **Restaurar dados de exemplo** no aviso de modo de teste.",
  },
]

export const SANDBOX_CHAT_ANSWER =
  "Modo de teste: esta é uma resposta de exemplo. Sua pergunta não foi enviada a lugar nenhum."
