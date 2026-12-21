import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import type { AuthenticatedUser } from "@/api/auth"
import {
  changePassword,
  listProfileActivity,
  replaceAvatar,
  updateProfileName,
  type ProfileActivityParams,
} from "@/api/profile"
import type { AvatarMimeType } from "@/lib/profile"
import { setToken } from "@/lib/session"
import { useSession } from "@/hooks/use-session"
import { ACTIVITY_LOGS_QUERY_KEY } from "@/hooks/use-activity-logs"
import { AUTH_ME_QUERY_KEY } from "@/hooks/use-auth"
import { USERS_QUERY_KEY } from "@/hooks/use-users"

export const PROFILE_ACTIVITY_QUERY_KEY = ["profile", "activity"] as const

/** Atualiza o `/auth/me` em cache sem esperar outra ida à API. */
function patchMe(queryClient: ReturnType<typeof useQueryClient>, patch: Partial<AuthenticatedUser>) {
  queryClient.setQueryData<AuthenticatedUser>(AUTH_ME_QUERY_KEY, (current) =>
    current === undefined ? current : { ...current, ...patch }
  )
}

function invalidateTrail(queryClient: ReturnType<typeof useQueryClient>) {
  // Cada troca vira registro em "Minha atividade" e na auditoria do município.
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: PROFILE_ACTIVITY_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: ACTIVITY_LOGS_QUERY_KEY }),
  ])
}

/** `PATCH /profile`: mostre o `name` da resposta (a API grava em maiúsculas), não o digitado. */
export function useUpdateProfileName() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateProfileName,
    onSuccess: (data) => {
      patchMe(queryClient, { name: data.name, nameChangeAvailableAt: data.nameChangeAvailableAt })
      void queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY })
      void invalidateTrail(queryClient)
    },
  })
}

/** Foto nova (já recortada): `upload-url` → `PUT` no R2 → `confirm`. */
export function useReplaceAvatar() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ blob, contentType }: { blob: Blob; contentType: AvatarMimeType }) =>
      replaceAvatar(blob, contentType),
    onSuccess: (data) => {
      patchMe(queryClient, { avatarUrl: data.avatarUrl })
      void queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY })
      void invalidateTrail(queryClient)
    },
  })
}

/**
 * Troca de senha. As outras sessões caem; a resposta traz o token da sessão atual, que **substitui** o guardado —
 * sem isso a própria sessão cairia na requisição seguinte.
 */
export function useChangePassword() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: changePassword,
    onSuccess: (data) => {
      setToken(data.token)
      void invalidateTrail(queryClient)
    },
  })
}

/** `GET /profile/activity` — "Minha atividade". Qualquer cargo acessa. */
export function useProfileActivity(params: ProfileActivityParams) {
  const { isAuthenticated } = useSession()

  return useQuery({
    queryKey: [...PROFILE_ACTIVITY_QUERY_KEY, params],
    queryFn: ({ signal }) => listProfileActivity(params, signal),
    enabled: isAuthenticated,
    placeholderData: keepPreviousData,
  })
}
