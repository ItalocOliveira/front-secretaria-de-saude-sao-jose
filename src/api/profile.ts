import { adminSandboxCall } from "@/lib/admin-sandbox"
import { currentClaims } from "@/lib/sandbox-store"
import type { ActivityLogDto } from "@/api/activity-logs"
import { request } from "@/api/client"
import { toListQuery, type ListParams, type Paginated } from "@/api/pagination"
import { isTestAccount, sandboxChangePassword, sandboxReplaceAvatar, sandboxUpdateName } from "@/lib/account-sandbox"
import type { AvatarMimeType } from "@/lib/profile"

/**
 * Perfil do próprio usuário — `.docs/att-backend/2026-12-20-perfil-do-usuario.md`. Todos os cargos acessam;
 * o id vem do token, nunca da URL ou do corpo. O perfil em si (`GET /auth/me`) está em `src/api/auth.ts`.
 */

export type UpdateNameResponse = { name: string; nameChangeAvailableAt: string }
export type AvatarUploadResponse = { uploadUrl: string; key: string }
export type AvatarConfirmResponse = { avatarUrl: string }
export type ChangePasswordResponse = { token: string }

export type ChangePasswordPayload = { currentPassword: string; newPassword: string }

/** `429` dentro da janela de 72 h; `400` nome igual ao atual. A API grava em maiúsculas. */
export function updateProfileName(name: string) {
  if (isTestAccount()) return Promise.resolve(sandboxUpdateName(name))
  return request<UpdateNameResponse>("/profile", { method: "PATCH", body: { name } })
}

/**
 * `400` senha atual errada (de propósito não é `401`: o client derruba a sessão em qualquer `401`);
 * `429` excesso de tentativas. A resposta traz o token novo — **guarde-o** no lugar do antigo.
 */
export function changePassword(payload: ChangePasswordPayload) {
  if (isTestAccount()) return Promise.resolve(sandboxChangePassword())
  return request<ChangePasswordResponse>("/profile/password", { method: "POST", body: payload })
}

export function requestAvatarUploadUrl(contentType: AvatarMimeType) {
  return request<AvatarUploadResponse>("/profile/avatar/upload-url", { method: "POST", body: { contentType } })
}

/** `409` o arquivo não chegou ao R2; `400` tipo/tamanho recusado (a API apaga o arquivo: recomece). */
export function confirmAvatar(key: string) {
  return request<AvatarConfirmResponse>("/profile/avatar/confirm", { method: "POST", body: { key } })
}

/**
 * `PUT` direto no R2 — fora de `request()`: sem `Bearer` e sem `X-Tenant`. O `Content-Type` precisa ser o
 * mesmo do `upload-url`, senão o R2 recusa a assinatura.
 */
async function uploadAvatarFile(uploadUrl: string, blob: Blob, contentType: AvatarMimeType) {
  let response: Response
  try {
    response = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": contentType }, body: blob })
  } catch (error) {
    throw new Error("Não foi possível enviar a foto. Verifique sua conexão e tente novamente.", { cause: error })
  }

  if (!response.ok) {
    throw new Error(
      response.status === 403
        ? "O link de envio expirou (validade de 15 minutos). Tente enviar a foto de novo."
        : "Não foi possível enviar a foto."
    )
  }
}

/** Troca da foto: `upload-url` → `PUT` no R2 → `confirm`. Cada troca gera chave nova e apaga a anterior. */
export async function replaceAvatar(blob: Blob, contentType: AvatarMimeType) {
  if (isTestAccount()) return sandboxReplaceAvatar(blob)
  const { uploadUrl, key } = await requestAvatarUploadUrl(contentType)
  await uploadAvatarFile(uploadUrl, blob, contentType)
  return confirmAvatar(key)
}

/** `GET /profile/activity`: só as ações do próprio usuário, mais recentes primeiro, sem IP. */
export type ProfileActivityParams = Pick<ListParams, "page" | "pageSize"> & { action?: string }

export function listProfileActivity({ action, ...list }: ProfileActivityParams, signal?: AbortSignal) {
  // Modo de teste: as ações do próprio `TESTER` na auditoria local.
  if (isTestAccount()) {
    const query = toListQuery(list, { action, userId: currentClaims()?.id })
    return Promise.resolve(adminSandboxCall(`/activity-logs${query}`) as Paginated<ActivityLogDto>)
  }

  return request<Paginated<ActivityLogDto>>(`/profile/activity${toListQuery(list, { action })}`, { signal })
}
