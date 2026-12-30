import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import * as api from "@/api/patients"
import { APACS_QUERY_KEY } from "@/hooks/use-apacs"
import { LABORATORY_QUERY_KEY } from "@/hooks/use-laboratory"
import { PRONTUARIO_QUERY_KEY } from "@/hooks/use-prontuario"

/** A busca é uma mutação de propósito: CPF/CNS não ficam na chave nem no cache do React Query. */
export const useSearchPatient = () => useMutation({ mutationFn: api.searchPatient, gcTime: 0 })

export const usePatientHistory = (id: string) =>
  useQuery({
    queryKey: ["patient-history", id],
    queryFn: ({ signal }) => api.listPatientHistory(id, signal),
    gcTime: 0,
  })

/** A ficha é a fonte do nome, CPF e CNS: corrigir recarrega tudo que os mostra. */
export function useUpdatePatient() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: api.PatientUpdate }) => api.updatePatient(id, payload),
    gcTime: 0,
    onSuccess: (_patient, { id }) =>
      Promise.all(
        [["patient-history", id], APACS_QUERY_KEY, LABORATORY_QUERY_KEY, PRONTUARIO_QUERY_KEY].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey })
        )
      ),
  })
}

/** `gcTime: 0`: CPF/CNS das variáveis não ficam no cache. */
export const useCreatePatient = () => useMutation({ mutationFn: api.createPatient, gcTime: 0 })
