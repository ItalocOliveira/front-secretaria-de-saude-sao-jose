import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import {
  addOutsidePlanNote,
  applyDose,
  cancelDoseSchedule,
  concludeChild,
  correctDoseApplication,
  createChild,
  createProfessional,
  deactivateChild,
  getAgenda,
  getChild,
  getDoseHistory,
  listChildren,
  listProfessionals,
  reactivateChild,
  scheduleDose,
  updateChild,
  updateProfessional,
  createCalendarEntry,
  createVaccine,
  getCalendar,
  getCalendarTemplate,
  listVaccines,
  restoreCalendarEntry,
  updateCalendarEntry,
  updateVaccine,
  type AgendaParams,
  type ApplyDosePayload,
  type ChildListParams,
  type CorrectApplicationPayload,
  type ProfessionalListParams,
  type SchedulePayload,
  type UpdateCalendarEntryPayload,
  type UpdateChildPayload,
} from "@/api/vaccination"
import { NOTIFICATIONS_QUERY_KEY } from "@/hooks/use-notifications"

export const VACCINATION_QUERY_KEY = ["vaccination"] as const
const CHILDREN_KEY = [...VACCINATION_QUERY_KEY, "children"] as const
const PROFESSIONALS_KEY = [...VACCINATION_QUERY_KEY, "professionals"] as const
const AGENDA_KEY = [...VACCINATION_QUERY_KEY, "agenda"] as const

export function useChildren(params: ChildListParams) {
  return useQuery({
    queryKey: [...CHILDREN_KEY, "list", params],
    queryFn: ({ signal }) => listChildren(params, signal),
    placeholderData: keepPreviousData,
  })
}

/** `id: null` não busca. Cada abertura do detalhe fica registrada na auditoria — não refaz sozinho. */
export function useChild(id: string | null) {
  return useQuery({
    queryKey: [...CHILDREN_KEY, "detail", id],
    queryFn: ({ signal }) => getChild(id as string, signal),
    enabled: id !== null,
    refetchOnWindowFocus: false,
  })
}

/** Qualquer mudança em criança/dose refaz lista, detalhe, agenda e o sino. */
function useInvalidateVaccination() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: CHILDREN_KEY }),
      queryClient.invalidateQueries({ queryKey: AGENDA_KEY }),
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY }),
    ])
}

export function useCreateChild() {
  const invalidate = useInvalidateVaccination()
  return useMutation({ mutationFn: createChild, onSuccess: invalidate })
}

export function useUpdateChild() {
  const invalidate = useInvalidateVaccination()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateChildPayload }) => updateChild(id, payload),
    onSuccess: invalidate,
  })
}

export function useDeactivateChild() {
  const invalidate = useInvalidateVaccination()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => deactivateChild(id, reason),
    onSuccess: invalidate,
  })
}

export function useReactivateChild() {
  const invalidate = useInvalidateVaccination()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => reactivateChild(id, reason),
    onSuccess: invalidate,
  })
}

export function useConcludeChild() {
  const invalidate = useInvalidateVaccination()
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) => concludeChild(id, notes),
    onSuccess: invalidate,
  })
}

export function useAddOutsidePlanNote() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ childId, text }: { childId: string; text: string }) => addOutsidePlanNote(childId, text),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHILDREN_KEY }),
  })
}

export function useScheduleDose() {
  const invalidate = useInvalidateVaccination()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: SchedulePayload }) => scheduleDose(id, payload),
    onSuccess: invalidate,
  })
}

export function useCancelDoseSchedule() {
  const invalidate = useInvalidateVaccination()
  return useMutation({ mutationFn: (id: string) => cancelDoseSchedule(id), onSuccess: invalidate })
}

export function useApplyDose() {
  const invalidate = useInvalidateVaccination()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ApplyDosePayload }) => applyDose(id, payload),
    onSuccess: invalidate,
  })
}

export function useCorrectDoseApplication() {
  const invalidate = useInvalidateVaccination()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CorrectApplicationPayload }) =>
      correctDoseApplication(id, payload),
    onSuccess: invalidate,
  })
}

export function useDoseHistory(id: string | null) {
  return useQuery({
    queryKey: [...VACCINATION_QUERY_KEY, "history", id],
    queryFn: ({ signal }) => getDoseHistory(id as string, signal),
    enabled: id !== null,
  })
}

export function useProfessionals(params: ProfessionalListParams, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [...PROFESSIONALS_KEY, params],
    queryFn: ({ signal }) => listProfessionals(params, signal),
    enabled,
    placeholderData: keepPreviousData,
  })
}

export function useCreateProfessional() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createProfessional,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PROFESSIONALS_KEY }),
  })
}

export function useUpdateProfessional() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { name?: string; active?: boolean } }) =>
      updateProfessional(id, payload),
    // O nome do profissional também aparece nas doses e na agenda.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: PROFESSIONALS_KEY }),
        queryClient.invalidateQueries({ queryKey: CHILDREN_KEY }),
        queryClient.invalidateQueries({ queryKey: AGENDA_KEY }),
      ]),
  })
}

export function useAgenda(params: AgendaParams) {
  return useQuery({
    queryKey: [...AGENDA_KEY, params],
    queryFn: ({ signal }) => getAgenda(params, signal),
    placeholderData: keepPreviousData,
  })
}

const CALENDAR_KEY = [...VACCINATION_QUERY_KEY, "calendar"] as const
const VACCINES_KEY = [...VACCINATION_QUERY_KEY, "vaccines"] as const

export function useCalendar(active?: boolean) {
  return useQuery({
    queryKey: [...CALENDAR_KEY, "entries", active ?? "all"],
    queryFn: ({ signal }) => getCalendar(active, signal),
    placeholderData: keepPreviousData,
  })
}

/** Padrão PNI para comparar antes de restaurar: só busca quando `enabled`. */
export function useCalendarTemplate(enabled: boolean) {
  return useQuery({
    queryKey: [...CALENDAR_KEY, "template"],
    queryFn: ({ signal }) => getCalendarTemplate(signal),
    enabled,
    staleTime: Infinity,
  })
}

export function useVaccines(active?: boolean) {
  return useQuery({
    queryKey: [...VACCINES_KEY, active ?? "all"],
    queryFn: ({ signal }) => listVaccines(active, signal),
  })
}

/** Editar o calendário muda as datas recomendadas e a conclusão das crianças já cadastradas. */
function useInvalidateCalendar() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: CALENDAR_KEY }),
      queryClient.invalidateQueries({ queryKey: VACCINES_KEY }),
      queryClient.invalidateQueries({ queryKey: CHILDREN_KEY }),
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY }),
    ])
}

export function useCreateCalendarEntry() {
  const invalidate = useInvalidateCalendar()
  return useMutation({ mutationFn: createCalendarEntry, onSuccess: invalidate })
}

export function useUpdateCalendarEntry() {
  const invalidate = useInvalidateCalendar()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateCalendarEntryPayload }) =>
      updateCalendarEntry(id, payload),
    onSuccess: invalidate,
  })
}

export function useRestoreCalendarEntry() {
  const invalidate = useInvalidateCalendar()
  return useMutation({ mutationFn: (id: string) => restoreCalendarEntry(id), onSuccess: invalidate })
}

export function useCreateVaccine() {
  const invalidate = useInvalidateCalendar()
  return useMutation({ mutationFn: createVaccine, onSuccess: invalidate })
}

export function useUpdateVaccine() {
  const invalidate = useInvalidateCalendar()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { name?: string; active?: boolean } }) =>
      updateVaccine(id, payload),
    onSuccess: invalidate,
  })
}
