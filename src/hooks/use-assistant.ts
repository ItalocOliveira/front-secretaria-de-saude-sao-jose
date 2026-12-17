import { useMutation, useQuery } from "@tanstack/react-query"

import { getAssistantFaq, sendAssistantMessages, type ChatMessageDto } from "@/api/assistant"

/** O FAQ é igual para todos os cargos e muda só em deploy: vale cachear por toda a sessão. */
export const ASSISTANT_FAQ_QUERY_KEY = ["assistant", "faq"] as const

export function useAssistantFaq(enabled: boolean) {
  return useQuery({
    queryKey: ASSISTANT_FAQ_QUERY_KEY,
    queryFn: ({ signal }) => getAssistantFaq(signal),
    enabled,
    staleTime: Infinity,
  })
}

/**
 * Pergunta ao chat. Sem cache nem retry: cada envio é uma chamada ao provedor externo e o
 * texto digitado não pode ficar guardado em lugar nenhum (nem no cache do React Query).
 */
export function useAssistantChat() {
  return useMutation({
    mutationFn: (messages: ChatMessageDto[]) => sendAssistantMessages(messages),
    retry: false,
    gcTime: 0,
  })
}
