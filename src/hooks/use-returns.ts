import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import * as api from "@/api/returns"
import { NOTIFICATIONS_QUERY_KEY } from "@/hooks/use-notifications"
import { PRONTUARIO_QUERY_KEY } from "@/hooks/use-prontuario"

/** Sob a chave do prontuário: restaurar o modo de teste recarrega os retornos junto. */
const key = (...parts: unknown[]) => [...PRONTUARIO_QUERY_KEY, "returns", ...parts]

export const useReturns = (side: api.ReturnSide, params: api.ReturnListParams) =>
  useQuery({
    queryKey: key(side, "list", params),
    queryFn: ({ signal }) => api.listReturns(side, params, signal),
    placeholderData: keepPreviousData,
  })

export const useReturn = (side: api.ReturnSide, id: string) =>
  useQuery({ queryKey: key(side, "detail", id), queryFn: ({ signal }) => api.getReturn(side, id, signal) })

/** Com sucesso ou erro, recarrega (lista e sino): um `409` quer dizer que o retorno mudou. */
function useReturnMutation<TVariables, TData>(mutationFn: (variables: TVariables) => Promise<TData>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () =>
      Promise.all([key(), NOTIFICATIONS_QUERY_KEY].map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  })
}

export const useRequestReturn = () => useReturnMutation(api.requestReturn)

export const useCancelReturn = (side: api.ReturnSide) =>
  useReturnMutation(({ id, reason, version }: { id: string; reason: string; version: number }) =>
    api.cancelReturn(side, id, { reason, version })
  )

export const useScheduleReturn = () =>
  useReturnMutation(({ id, ...payload }: { id: string; scheduledAt: string; version: number; note: string | null }) =>
    api.scheduleReturn(id, payload)
  )

export const useRegisterAttendance = () =>
  useReturnMutation(({ id, ...payload }: { id: string; attended: boolean; version: number }) =>
    api.registerAttendance(id, payload)
  )

export const useUpdateReturnAddress = (side: api.ReturnSide) =>
  useReturnMutation(({ id, ...payload }: api.ReturnAddressPayload & { id: string }) =>
    api.updateReturnAddress(side, id, payload)
  )
