import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import * as api from "@/api/report-messages"
import { PRONTUARIO_QUERY_KEY } from "@/hooks/use-prontuario"

export const REPORT_MESSAGES_QUERY_KEY = ["report-messages"] as const

/**
 * Recarrega só o que as mensagens mudam: conversas, perguntas pendentes e a fila do médico. O detalhe da ficha fica
 * de fora de propósito (cada leitura dele é auditada).
 */
function useInvalidateMessages() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all(
      [REPORT_MESSAGES_QUERY_KEY, [...PRONTUARIO_QUERY_KEY, "reports"]].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey })
      )
    )
}

/** A conversa não é em tempo real: busca ao abrir e no botão "Atualizar". */
export const useReportThread = (side: api.MessageSide, reportId: string) =>
  useQuery({
    queryKey: [...REPORT_MESSAGES_QUERY_KEY, side, reportId],
    queryFn: ({ signal }) => api.getReportThread(side, reportId, signal),
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  })

export function useSendReportMessage(side: api.MessageSide, reportId: string) {
  const invalidate = useInvalidateMessages()
  return useMutation({
    mutationFn: (body: { messageId: string; text: string }) => api.sendReportMessage(side, reportId, body),
    // Também no erro: um `409` quer dizer que o laudo foi retificado.
    onSettled: invalidate,
  })
}

export function useMarkReportMessagesRead(side: api.MessageSide, reportId: string) {
  const invalidate = useInvalidateMessages()
  return useMutation({
    mutationFn: () => api.markReportMessagesRead(side, reportId),
    onSuccess: invalidate,
  })
}

export const useLabQuestions = (page: number) =>
  useQuery({
    queryKey: [...REPORT_MESSAGES_QUERY_KEY, "inbox", page],
    queryFn: ({ signal }) => api.listLabQuestions({ page, pageSize: 5 }, signal),
    placeholderData: keepPreviousData,
    refetchOnMount: "always",
  })
