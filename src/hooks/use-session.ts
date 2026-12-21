import { useMemo, useSyncExternalStore } from "react"

import { decodeToken, getLoginId, getToken, subscribeToSession } from "@/lib/session"

/**
 * Sessão atual, reativa. Como o store é externo, um `401` tratado no client HTTP
 * derruba a sessão e a árvore React re-renderiza sozinha.
 */
export function useSession() {
  const token = useSyncExternalStore(subscribeToSession, getToken)
  const claims = useMemo(() => (token === null ? null : decodeToken(token)), [token])

  // Lido depois do token: `setToken` grava o id do login antes de notificar.
  return { token, claims, loginId: token === null ? null : getLoginId(), isAuthenticated: claims !== null }
}
