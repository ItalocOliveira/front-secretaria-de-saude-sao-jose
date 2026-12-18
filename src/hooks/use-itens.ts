import { useCallback, useRef } from "react"
import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"

import {
  attachItemImage,
  attachMovementImage,
  createItem,
  createItemMovement,
  requestMovementUploadUrl,
  deleteItem,
  listAllItemMovements,
  listAllItens,
  listItens,
  updateItem,
  uploadItemImage,
  type CreateItemMovementPayload,
  type UpdateItemPayload,
} from "@/api/itens"
import { ApiError } from "@/api/client"
import type { ListParams } from "@/api/pagination"
import type { ItemStatus } from "@/lib/itens"
import { NOTIFICATIONS_QUERY_KEY } from "@/hooks/use-notifications"
import { REPORTS_QUERY_KEY } from "@/hooks/use-reports"

export const ITENS_QUERY_KEY = ["itens"] as const

/** Estoque e `min_amount` alimentam o sino (`lowStock`) e a seção do almoxarifado do relatório. */
function invalidateItens(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ITENS_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: REPORTS_QUERY_KEY }),
  ])
}

export function useItens(params: ListParams<ItemStatus>) {
  return useQuery({
    queryKey: [...ITENS_QUERY_KEY, params],
    queryFn: ({ signal }) => listItens(params, signal),
    placeholderData: keepPreviousData,
  })
}

/**
 * Todos os itens (todas as páginas) para o inventário completo do relatório. Fica sob
 * `ITENS_QUERY_KEY`, então qualquer mutação de item já o invalida.
 */
export function useAllItens(enabled: boolean) {
  return useQuery({
    queryKey: [...ITENS_QUERY_KEY, "all"],
    queryFn: ({ signal }) => listAllItens(signal),
    enabled,
  })
}

/** Histórico geral de movimentações. Sob `ITENS_QUERY_KEY`: qualquer mutação de item o refaz. */
export function useAllItemMovements() {
  return useQuery({
    queryKey: [...ITENS_QUERY_KEY, "movements"],
    queryFn: ({ signal }) => listAllItemMovements(signal),
  })
}

export function useCreateItem() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createItem,
    onSuccess: () => invalidateItens(queryClient),
  })
}

export function useUpdateItem() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateItemPayload }) => updateItem(id, payload),
    onSuccess: () => invalidateItens(queryClient),
  })
}

export function useDeleteItem() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteItem(id),
    // `404`: o item já não existe — some da tabela do mesmo jeito.
    onSettled: (_data, error) =>
      error === null || (error instanceof ApiError && error.status === 404) ? invalidateItens(queryClient) : undefined,
  })
}

type MovementDraft = Omit<CreateItemMovementPayload, "movementId">

/** Reserva em andamento: reaproveitada em novas tentativas enquanto for do mesmo item e arquivo. */
type MovementReservation = { itemId: string; file: File; movementId: string; uploadUrl: string; uploaded: boolean }

const ALREADY_REGISTERED = "Esta movimentação já foi registrada."

/**
 * Movimentação com comprovante opcional (comunicado 2026-12-04-comprovante-movimentacao-opcional).
 * Com arquivo: `upload-url` → `PUT` no R2 → `POST /movements` com o `movementId`; se algo falha, a
 * próxima tentativa retoma de onde parou (mesmo `movementId`/URL), sem duplicar a movimentação.
 * Sem arquivo: só o `POST /movements`, sem `movementId`.
 */
export function useCreateItemMovement() {
  const queryClient = useQueryClient()
  const reservationRef = useRef<MovementReservation | null>(null)

  const mutation = useMutation({
    mutationFn: async ({ id, payload, file }: { id: string; payload: MovementDraft; file: File | null }) => {
      if (file === null) {
        reservationRef.current = null
        await createItemMovement(id, payload)
        return
      }
      let reservation = reservationRef.current
      if (reservation === null || reservation.itemId !== id || reservation.file !== file) {
        const { movementId, uploadUrl } = await requestMovementUploadUrl(id)
        reservation = { itemId: id, file, movementId, uploadUrl, uploaded: false }
        reservationRef.current = reservation
      }

      if (!reservation.uploaded) {
        try {
          await uploadItemImage(reservation.uploadUrl, file)
        } catch (error) {
          reservationRef.current = null // URL expirada ou rede: a próxima tentativa pede outra.
          throw error
        }
        reservation.uploaded = true
      }

      try {
        await createItemMovement(id, { ...payload, movementId: reservation.movementId })
      } catch (error) {
        if (error instanceof ApiError && error.status === 409 && error.message === ALREADY_REGISTERED) {
          reservationRef.current = null
          return
        }
        if (error instanceof ApiError && error.status === 409) reservation.uploaded = false
        // `400` do arquivo: a API apagou a imagem — recomeça do passo 1. Estoque insuficiente mantém tudo.
        else if (error instanceof ApiError && error.status === 400 && error.message.includes("arquivo"))
          reservationRef.current = null
        throw error
      }
      reservationRef.current = null
    },
    onSuccess: () => invalidateItens(queryClient),
  })

  const { reset } = mutation
  const resetAll = useCallback(() => {
    reservationRef.current = null
    reset()
  }, [reset])

  return { ...mutation, reset: resetAll }
}

/** Anexa o comprovante a uma movimentação sem foto. Invalida a listagem: só o `GET /itens` traz o `image_url`. */
export function useAttachMovementImage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ itemId, movementId, file }: { itemId: string; movementId: string; file: File }) =>
      attachMovementImage(itemId, movementId, file),
    onSettled: () => invalidateItens(queryClient),
  })
}

/**
 * Adiciona/substitui a foto de um item (`upload-url` → `PUT` no R2 → `confirm`). Passe
 * `uploadUrl` para reaproveitar a URL devolvida pelo `POST /itens`; sem ela, gera uma nova.
 * Invalida a listagem porque `has_image` muda e só o `GET /itens` traz o `image_url` novo.
 */
export function useAttachItemImage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, file, uploadUrl }: { id: string; file: File; uploadUrl?: string }) =>
      attachItemImage(id, file, uploadUrl),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ITENS_QUERY_KEY }),
  })
}
