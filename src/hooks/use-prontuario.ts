import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query"

import * as api from "@/api/prontuario"
import { LABORATORY_QUERY_KEY } from "@/hooks/use-laboratory"
import { NOTIFICATIONS_QUERY_KEY } from "@/hooks/use-notifications"

export const PRONTUARIO_QUERY_KEY = ["prontuario"] as const

const key = (...parts: unknown[]) => [...PRONTUARIO_QUERY_KEY, ...parts]

/**
 * A leitura e a análise também aparecem nos laudos do laboratório: os dois módulos são recarregados juntos. O sino
 * vai junto por causa das pendências de APAC.
 */
export function useInvalidateProntuario() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all(
      [PRONTUARIO_QUERY_KEY, LABORATORY_QUERY_KEY, NOTIFICATIONS_QUERY_KEY].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey })
      )
    )
}

/**
 * Mutação do módulo: com sucesso **ou** erro, recarrega tudo (um `409` quer dizer que o estado mudou).
 * O módulo é pequeno, então não vale escolher chave por chave.
 */
function useProntuarioMutation<TVariables, TData>(mutationFn: (variables: TVariables) => Promise<TData>) {
  const invalidate = useInvalidateProntuario()
  return useMutation({
    mutationFn,
    onSettled: invalidate,
  })
}

export const useDoctorReports = (params: api.LabReportQueueParams) =>
  useQuery({
    queryKey: key("reports", params),
    queryFn: ({ signal }) => api.listDoctorReports(params, signal),
    placeholderData: keepPreviousData,
  })

export const useAnalysis = (reportId: string, enabled: boolean) =>
  useQuery({
    queryKey: key("analysis", reportId),
    queryFn: ({ signal }) => api.getAnalysis(reportId, signal),
    enabled,
  })

export const useSaveAnalysisDraft = () => useProntuarioMutation(api.saveAnalysisDraft)
export const useConcludeAnalysis = () => useProntuarioMutation(api.concludeAnalysis)

export const useEvolutions = (patientId: string, history: boolean) =>
  useQuery({
    queryKey: key("evolutions", patientId, history),
    queryFn: ({ signal }) => api.listEvolutions({ patientId, history, pageSize: 100 }, signal),
  })

/** Abrir a evolução é leitura auditada: só no clique, sem refetch automático. */
export const useEvolution = (id: string | null) =>
  useQuery({
    queryKey: key("evolution", id),
    queryFn: ({ signal }) => api.getEvolution(id as string, signal),
    enabled: id !== null,
    staleTime: Infinity,
  })

/**
 * O texto pesquisado pode ser CPF ou CNS: fica fora da chave do cache, que leva só um id por pesquisa, e a resposta é
 * descartada ao sair da tela.
 */
export const usePatientSearch = (searchId: string, search: string, page: number) =>
  useQuery({
    queryKey: key("patient-search", searchId, page),
    queryFn: ({ signal }) => api.searchPatients({ search: search || undefined, page, pageSize: 20 }, signal),
    placeholderData: keepPreviousData,
    gcTime: 0,
  })

export const usePatientRecord = (id: string) =>
  useQuery({ queryKey: key("patient", id), queryFn: ({ signal }) => api.getPatientRecord(id, signal) })

export const usePatientTimeline = (id: string, params: api.TimelineParams) =>
  useQuery({
    queryKey: key("timeline", id, params),
    queryFn: ({ signal }) => api.getPatientTimeline(id, params, signal),
    placeholderData: keepPreviousData,
  })

/** Mutação, e não consulta: cada chamada é auditada e a resposta não fica em cache (`gcTime: 0` + `reset`). */
export const useExportPatientRecord = () => useMutation({ mutationFn: api.exportPatientRecord, gcTime: 0 })

export const useCreateEvolution = () => useProntuarioMutation(api.createEvolution)

export const useSaveEvolution = () =>
  useProntuarioMutation(
    async ({ id, fields, conclude }: { id: string; fields: api.EvolutionFields; conclude: boolean }) => {
      const saved = await api.saveEvolutionDraft(id, fields)
      return conclude ? api.concludeEvolution(id) : saved
    }
  )

export const useRectifyEvolution = () =>
  useProntuarioMutation(({ id, reason }: { id: string; reason: string }) => api.rectifyEvolution(id, reason))

export const useReviewDoctors = () =>
  useQuery({ queryKey: key("doctors"), queryFn: ({ signal }) => api.listReviewDoctors(signal) })

export const useForwardApac = () =>
  useProntuarioMutation(({ apacId, payload }: { apacId: string; payload: api.ReviewForwardPayload }) =>
    api.forwardApac(apacId, payload)
  )

export const useApacHistory = (apacId: string) =>
  useQuery({ queryKey: key("history", apacId), queryFn: ({ signal }) => api.listApacHistory(apacId, signal) })

export const useSentReviews = (params: Parameters<typeof api.listSentReviews>[0]) =>
  useQuery({
    queryKey: key("sent", params),
    queryFn: ({ signal }) => api.listSentReviews(params, signal),
    placeholderData: keepPreviousData,
  })

export const useRequestMore = () =>
  useProntuarioMutation(({ id, payload }: { id: string; payload: api.ReviewForwardPayload }) =>
    api.requestMoreReview(id, payload)
  )

export const useConcludeReview = () => useProntuarioMutation(api.concludeReview)

export const useDoctorReviews = (params: Parameters<typeof api.listDoctorReviews>[0]) =>
  useQuery({
    queryKey: key("doctor-reviews", params),
    queryFn: ({ signal }) => api.listDoctorReviews(params, signal),
    placeholderData: keepPreviousData,
  })

export const useDoctorReview = (id: string) =>
  useQuery({ queryKey: key("doctor-review", id), queryFn: ({ signal }) => api.getDoctorReview(id, signal) })

export const useMarkReviewRead = () => useProntuarioMutation(api.markReviewRead)

export const useSaveReviewDraft = () =>
  useProntuarioMutation(({ id, response }: { id: string; response: string | null }) =>
    api.saveReviewDraft(id, response)
  )

export const useRespondReview = () =>
  useProntuarioMutation(async ({ id, response }: { id: string; response: string }) => {
    await api.saveReviewDraft(id, response)
    return api.respondReview(id)
  })

export const useAttachReviewFile = () => useProntuarioMutation(api.attachReviewFile)
export const useRemoveReviewAttachment = () => useProntuarioMutation(api.removeReviewAttachment)

/** Abre a aba **no próprio clique** (senão o navegador bloqueia o pop-up depois do `await`). */
export const useOpenAttachment = () =>
  useMutation({
    mutationFn: async (payload: { reviewId: string; side: api.ReviewSide; attachmentId: string }) => {
      const tab = window.open("", "_blank")
      try {
        const { downloadUrl } = await api.getAttachmentUrl(payload.reviewId, payload.side, payload.attachmentId)
        if (tab !== null) tab.location.href = downloadUrl
      } catch (error) {
        tab?.close()
        throw error
      }
    },
  })
