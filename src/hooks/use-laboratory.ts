import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { ApiError } from "@/api/client"
import {
  blockLabSlot,
  bookLabOrder,
  changeLabStatus,
  correctLabReport,
  createLabAsset,
  deleteLabAsset,
  deleteLabStockItem,
  editLabAsset,
  editLabStockItem,
  createLabCatalogExam,
  createLabOrder,
  createLabSchedule,
  createLabSlot,
  createLabStockItem,
  finishLabAssetRepair,
  getLabAssets,
  getLabCalendar,
  getLabCatalog,
  getLabOrder,
  getLabStock,
  getLabSummary,
  linkLabAssetSupply,
  getLabStockHistory,
  getLabStockTotals,
  updateLabOrderAddress,
  listLabDoctors,
  listLabRequesters,
  listLabExams,
  listLabOrders,
  listLabReports,
  listLabSlots,
  markLabReportLoaded,
  moveLabStock,
  openLabReport,
  overbookLabOrder,
  rejectLabReport,
  releaseLabReport,
  saveLabNotes,
  saveLabSelection,
  searchLabOrders,
  sendLabReport,
  startLabAssetRepair,
  toggleLabCatalogExam,
  updateLabStockItem,
  type LabOrderListParams,
  type LabSearchParams,
  type LabStockHistoryParams,
} from "@/api/laboratory"
import { NOTIFICATIONS_QUERY_KEY } from "@/hooks/use-notifications"

export const LABORATORY_QUERY_KEY = ["laboratory"] as const
const key = (...parts: unknown[]) => [...LABORATORY_QUERY_KEY, ...parts] as const

export const useLabDoctors = () =>
  useQuery({ queryKey: key("doctors"), queryFn: ({ signal }) => listLabDoctors(signal) })
/** Sempre busca de novo ao abrir o formulário: usuário recém-criado já entra na lista. */
export const useLabRequesters = () =>
  useQuery({ queryKey: key("requesters"), queryFn: ({ signal }) => listLabRequesters(signal), staleTime: 0 })
export const useLabExams = () => useQuery({ queryKey: key("exams"), queryFn: ({ signal }) => listLabExams(signal) })
export const useLabSummary = () =>
  useQuery({ queryKey: key("summary"), queryFn: ({ signal }) => getLabSummary(signal) })
export const useLabSlots = () => useQuery({ queryKey: key("slots"), queryFn: ({ signal }) => listLabSlots(signal) })

export function useLabSearch(params: LabSearchParams) {
  return useQuery({
    queryKey: key("search", params),
    queryFn: ({ signal }) => searchLabOrders(params, signal),
    placeholderData: keepPreviousData,
  })
}

export function useLabOrders(params: LabOrderListParams) {
  return useQuery({
    queryKey: key("orders", params),
    queryFn: ({ signal }) => listLabOrders(params, signal),
    placeholderData: keepPreviousData,
  })
}

/** `id: null` não busca. Cada abertura fica registrada na auditoria da API — não refaz sozinho. */
export function useLabOrder(id: string | null) {
  return useQuery({
    queryKey: key("order", id),
    queryFn: ({ signal }) => getLabOrder(id as string, signal),
    enabled: id !== null,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: Infinity,
  })
}

export function useLabReports(orderId: string | null) {
  return useQuery({
    queryKey: key("reports", orderId),
    queryFn: ({ signal }) => listLabReports(orderId as string, signal),
    enabled: orderId !== null,
    refetchOnWindowFocus: false,
  })
}

export function useLabCalendar(month: string) {
  return useQuery({
    queryKey: key("calendar", month),
    queryFn: ({ signal }) => getLabCalendar(month, signal),
    placeholderData: keepPreviousData,
  })
}

export const useLabCatalog = () =>
  useQuery({ queryKey: key("catalog"), queryFn: ({ signal }) => getLabCatalog(signal) })
export const useLabStock = () => useQuery({ queryKey: key("stock"), queryFn: ({ signal }) => getLabStock(signal) })
export const useLabAssets = () => useQuery({ queryKey: key("assets"), queryFn: ({ signal }) => getLabAssets(signal) })

export function useLabStockHistory(params: LabStockHistoryParams) {
  return useQuery({
    queryKey: key("stock-history", params),
    queryFn: ({ signal }) => getLabStockHistory(params, signal),
    placeholderData: keepPreviousData,
  })
}

/** Entradas e saídas (em unidades) desde o dia `from`. Sob a chave do módulo: toda movimentação o refaz. */
export const useLabStockTotals = (from: string) =>
  useQuery({ queryKey: key("stock-totals", from), queryFn: ({ signal }) => getLabStockTotals(from, signal) })

/** Refaz tudo do módulo (fichas, agenda, laudos, estoque...) depois de uma mudança. */
export function useInvalidateLab() {
  const queryClient = useQueryClient()
  // Laudo liberado ou retificado muda a fila do prontuário.
  return () =>
    Promise.all(
      [LABORATORY_QUERY_KEY, ["prontuario"], NOTIFICATIONS_QUERY_KEY].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey })
      )
    )
}

/** Recarrega o módulo quando a API responde `409` (algo mudou desde a leitura): a regra é reler e mostrar o atual. */
export function useReloadOnConflict() {
  const reload = useInvalidateLab()
  return (error: Error) => {
    if (error instanceof ApiError && error.status === 409) void reload()
  }
}

function useLabMutation<TVariables, TData>(mutationFn: (variables: TVariables) => Promise<TData>) {
  const invalidate = useInvalidateLab()
  return useMutation({ mutationFn, onSuccess: invalidate })
}

export const useUpdateLabOrderAddress = () =>
  useLabMutation(({ id, ...payload }: { id: string } & Parameters<typeof updateLabOrderAddress>[1]) =>
    updateLabOrderAddress(id, payload)
  )

export const useCreateLabOrder = () => useLabMutation(createLabOrder)
export const useSaveLabNotes = () => useLabMutation(saveLabNotes)
export const useSaveLabSelection = () => useLabMutation(saveLabSelection)
export const useCreateLabSlot = () => useLabMutation(createLabSlot)
export const useCreateLabSchedule = () => useLabMutation(createLabSchedule)
export const useBlockLabSlot = () => useLabMutation(blockLabSlot)
export const useBookLabOrder = () => useLabMutation(bookLabOrder)
export const useOverbookLabOrder = () => useLabMutation(overbookLabOrder)
export const useChangeLabStatus = () => useLabMutation(changeLabStatus)
export const useSendLabReport = () => useLabMutation(sendLabReport)
export const useCorrectLabReport = () => useLabMutation(correctLabReport)
export const useReleaseLabReport = () => useLabMutation(releaseLabReport)
export const useRejectLabReport = () => useLabMutation(rejectLabReport)
export const useCreateLabCatalogExam = () => useLabMutation(createLabCatalogExam)
export const useToggleLabCatalogExam = () => useLabMutation(toggleLabCatalogExam)
export const useCreateLabStockItem = () => useLabMutation(createLabStockItem)
export const useUpdateLabStockItem = () => useLabMutation(updateLabStockItem)
export const useEditLabStockItem = () => useLabMutation(editLabStockItem)
export const useDeleteLabStockItem = () => useLabMutation(deleteLabStockItem)
export const useEditLabAsset = () => useLabMutation(editLabAsset)
export const useDeleteLabAsset = () => useLabMutation(deleteLabAsset)
export const useMoveLabStock = () => useLabMutation(moveLabStock)
export const useCreateLabAsset = () => useLabMutation(createLabAsset)
export const useLinkLabAssetSupply = () => useLabMutation(linkLabAssetSupply)
export const useStartLabAssetRepair = () => useLabMutation(startLabAssetRepair)
export const useFinishLabAssetRepair = () => useLabMutation(finishLabAssetRepair)

/**
 * Abrir o PDF para conferir: pede o link, **baixa os bytes**, calcula o SHA-256 e avisa a API (`loaded`) — sem isso a
 * liberação é recusada. A aba abre no próprio clique (senão o navegador bloqueia o pop-up depois do `await`).
 * Devolve o digest para a tela mostrar.
 */
/** Abre o PDF na aba já criada no clique e avisa a API do conteúdo conferido. */
async function showReport(id: string, tab: Window | null) {
  const { url } = await openLabReport(id)
  const response = await fetch(url)
  if (!response.ok) throw new Error("Não foi possível abrir o PDF do laudo.")
  const { sha256Hex } = await import("@/lib/laboratory")
  const digest = await sha256Hex(await response.arrayBuffer())
  await markLabReportLoaded({ id, digest })
  if (tab !== null) tab.location.href = url
  return digest
}

export function useOpenLabReport() {
  const invalidate = useInvalidateLab()
  return useMutation({
    mutationFn: async (id: string) => {
      const tab = window.open("", "_blank")
      try {
        return await showReport(id, tab)
      } catch (error) {
        tab?.close()
        throw error
      }
    },
    onSuccess: invalidate,
  })
}

/**
 * Abre o laudo liberado de uma ficha direto da lista. Só quando há um único PDF: senão devolve `false`, e quem chamou
 * mostra a ficha para escolher.
 */
export function useOpenOrderReport() {
  const invalidate = useInvalidateLab()
  return useMutation({
    mutationFn: async (orderId: string) => {
      // A aba nasce no clique; depois de um `await` o navegador a bloquearia.
      const tab = window.open("", "_blank")
      try {
        const reports = await listLabReports(orderId)
        const released = reports.filter(
          (report) => report.released_at !== null && report.superseded_at === null && report.rejected_at === null
        )
        if (released.length !== 1) {
          tab?.close()
          return false
        }
        await showReport(released[0].id, tab)
        return true
      } catch (error) {
        tab?.close()
        throw error
      }
    },
    onSuccess: invalidate,
  })
}
