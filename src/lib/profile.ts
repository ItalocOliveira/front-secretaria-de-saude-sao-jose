/** Limites do perfil — `.docs/att-backend/2026-12-20-perfil-do-usuario.md`. */

export const AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const
export type AvatarMimeType = (typeof AVATAR_MIME_TYPES)[number]

export const AVATAR_MIME_ACCEPT = AVATAR_MIME_TYPES.join(",")

/** Tamanho máximo aceito pela API. O recorte do front gera algo bem menor (512×512). */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024
export const AVATAR_OUTPUT_SIZE = 512

export const PROFILE_NAME_MIN_LENGTH = 2
export const PROFILE_NAME_MAX_LENGTH = 100
export const MIN_PASSWORD_LENGTH = 8

export function isAvatarMimeType(value: string): value is AvatarMimeType {
  return (AVATAR_MIME_TYPES as readonly string[]).includes(value)
}

/** Iniciais para o avatar sem foto: primeira letra do primeiro e do último nome. */
export function initialsOf(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  const first = parts.at(0)?.charAt(0) ?? ""
  const last = parts.length > 1 ? (parts.at(-1)?.charAt(0) ?? "") : ""
  return (first + last).toLocaleUpperCase("pt-BR")
}
