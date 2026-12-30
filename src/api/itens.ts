import type { ItemStatus, ItemType, MovementType } from "@/lib/itens"
import { request, type RequestOptions } from "@/api/client"
import { MAX_PAGE_SIZE, toListQuery, type ListParams, type Paginated } from "@/api/pagination"
import { itensSandboxCall, itensSandboxStoreFile } from "@/lib/itens-sandbox"
import { isTesterSandbox } from "@/lib/sandbox-store"

/** No modo de teste nada chega à API. */
function call<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return isTesterSandbox() ? Promise.resolve(itensSandboxCall(path, options) as T) : request<T>(path, options)
}

export type ItemMovementDto = {
  id: string
  itemId: string
  /**
   * Id de quem registrou. `"SISTEMA"` no ajuste automático de inventário que a API gera uma vez
   * para itens antigos cujo histórico não fechava com o estoque (`destination: "Ajuste de inventário"`,
   * `description` começando com `"Ajuste automático de inventário: ..."`, sem foto).
   */
  userId: string
  movementType: MovementType
  amount: number
  destination: string
  description: string
  dateTime: string
  /**
   * `true` = comprovante conferido no R2. `false` = sem comprovante (movimentações antigas, "Estoque
   * inicial", ajustes do `SISTEMA`) e o `image_url` aponta para o placeholder "Item sem foto.".
   * Ausente na API anterior ao comunicado 2026-12-01-comprovante-movimentacao.
   */
  has_image?: boolean
  /** Presigned URL de download (1h), gerada a cada `GET /itens`: a foto ou o placeholder. */
  image_url?: string
}

/** `ItemDomain` do backend — `status` sai `DISPONIVEL` por padrão. `movements` vem do mais recente para o mais antigo. */
export type ItemDto = {
  id: string
  name: string
  status: ItemStatus
  description?: string
  amount: number
  /**
   * Quantidade mínima em estoque: abaixo dela (`amount < min_amount`) o item entra no sino
   * (`GET /notifications`). `0` = sem alerta — padrão dos itens antigos.
   */
  min_amount: number
  type: ItemType
  movements: ItemMovementDto[]
  /**
   * `true` só depois do `POST /itens/:id/image/confirm` — é **isto** que diz se o item tem
   * foto, não o `image_url`. Itens antigos podem vir `false` até o backfill do backend; o
   * "Adicionar imagem" resolve.
   */
  has_image: boolean
  /**
   * Presigned URL de download, válida por 1h, gerada a cada `GET /itens` —
   * presente mesmo que nenhuma foto tenha sido enviada ainda (aí dá 404), então
   * use `has_image` para decidir se renderiza. Não vem no `PATCH` nem no `confirm`.
   */
  image_url?: string
}

/** Sem `amount`: o item nasce zerado e sem histórico (comunicado 2026-12-24-almoxarifado). */
export type CreateItemPayload = {
  name: string
  description?: string
  type: ItemType
  /** Inteiro de 0 a 1.000.000, opcional (padrão `0` = sem alerta de estoque baixo). */
  min_amount?: number
}

export type CreateItemResult = {
  item: ItemDto
  /** Presigned PUT do Cloudflare R2, válida por 15 min, sempre devolvida. Usar com `attachItemImage`. */
  uploadUrl: string
}

/**
 * Todos os campos opcionais — envie só o que for alterar. Não gera movimento nem mexe na foto.
 * **Sem `amount`**: a API ignora a quantidade no `PATCH` — o estoque só muda por
 * `createItemMovement` (`ENTRADA` soma, `SAIDA` subtrai), para o histórico sempre fechar com o saldo.
 * `min_amount` **é** editável: é só o limite do alerta, não mexe no estoque.
 */
export type UpdateItemPayload = {
  name?: string
  description?: string
  status?: ItemStatus
  type?: ItemType
  min_amount?: number
}

/**
 * `itemId` vem da URL e `userId` do token — a `description` é gerada pela API.
 * `amount` é inteiro de 1 a 1.000.000. Duas saídas simultâneas que passem do
 * estoque: a segunda recebe `400` `"Estoque insuficiente para esta saída."`.
 * `destination` é obrigatório para os dois tipos de movimento (entrada e
 * saída), sem enum/whitelist no backend.
 */
export type CreateItemMovementPayload = {
  /**
   * UUID reservado por `requestMovementUploadUrl` — o comprovante precisa estar no R2 antes.
   * Omita para registrar sem comprovante (comunicado 2026-12-04-comprovante-movimentacao-opcional);
   * nunca mande `""` (`400`).
   */
  movementId?: string
  movementType: MovementType
  amount: number
  destination: string
}

/** `GET /itens` paginado, mais recentes primeiro. */
export function listItens(params: ListParams<ItemStatus>, signal?: AbortSignal) {
  return call<Paginated<ItemDto>>(`/itens${toListQuery(params)}`, { signal })
}

/** Só o que o inventário completo do relatório exibe — sem `movements`/`image_url`. */
export type InventoryItem = Pick<ItemDto, "id" | "name" | "type" | "status" | "amount" | "min_amount">

/**
 * Todos os itens (com `movements`), em todas as páginas. `GET /itens` só entrega 100 por página:
 * busca a primeira para saber o total e as demais em paralelo.
 */
async function listEveryItem(signal?: AbortSignal): Promise<ItemDto[]> {
  const pageSize = MAX_PAGE_SIZE
  const first = await listItens({ page: 1, pageSize }, signal)
  const rest = await Promise.all(
    Array.from({ length: Math.max(first.pagination.totalPages - 1, 0) }, (_, index) =>
      listItens({ page: index + 2, pageSize }, signal)
    )
  )

  // Um item cadastrado entre uma página e outra pode aparecer duas vezes: deduplica pelo id.
  const byId = new Map<string, ItemDto>()
  for (const page of [first, ...rest]) {
    for (const item of page.data) {
      byId.set(item.id, item)
    }
  }
  return [...byId.values()]
}

/** Todos os itens do almoxarifado, para o inventário completo do relatório. */
export async function listAllItens(signal?: AbortSignal): Promise<InventoryItem[]> {
  const items = await listEveryItem(signal)
  return items.map(({ id, name, type, status, amount, min_amount }) => ({ id, name, type, status, amount, min_amount }))
}

/** Uma movimentação com o produto a que pertence (o histórico geral mistura todos). */
export type ItemMovementRow = ItemMovementDto & { itemName: string; itemType: ItemType }

/**
 * Histórico geral do almoxarifado, do mais recente para o mais antigo. A API não tem endpoint
 * próprio: o extrato vem dentro de cada item, então junta o de todos eles.
 */
export async function listAllItemMovements(signal?: AbortSignal): Promise<ItemMovementRow[]> {
  const items = await listEveryItem(signal)
  return items
    .flatMap((item) => item.movements.map((movement) => ({ ...movement, itemName: item.name, itemType: item.type })))
    .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime())
}

export function createItem(payload: CreateItemPayload) {
  return call<CreateItemResult>("/itens", { method: "POST", body: payload })
}

export function updateItem(id: string, payload: UpdateItemPayload) {
  return call<ItemDto>(`/itens/${id}`, { method: "PATCH", body: payload })
}

/** `404` se o `id` não existir (ou for de outro município). A imagem no bucket é apagada junto (idempotente). */
export async function deleteItem(id: string): Promise<void> {
  await call<undefined>(`/itens/${id}`, { method: "DELETE" })
}

/**
 * PUT direto pro bucket com uma presigned URL (`createItem`, `requestItemImageUploadUrl` ou a
 * foto comprovante de `createItemMovement`). O backend nunca vê o arquivo, então isso **não**
 * passa por `request()`: sem `Bearer`. A URL não é assinada com um mime fixo — mandamos o tipo
 * real do arquivo para o navegador exibir certo depois. Se a URL expirou (>15 min), volta 403.
 */
export async function uploadItemImage(uploadUrl: string, file: File, signal?: AbortSignal) {
  if (itensSandboxStoreFile(uploadUrl, file)) return
  let response: Response
  try {
    response = await fetch(uploadUrl, {
      method: "PUT",
      headers: file.type === "" ? undefined : { "Content-Type": file.type },
      body: file,
      signal,
    })
  } catch (error) {
    if (signal?.aborted === true) {
      throw error
    }
    throw new Error("Não foi possível enviar a imagem. Verifique sua conexão e tente novamente.", { cause: error })
  }

  if (!response.ok) {
    throw new Error(
      response.status === 403
        ? "O link de envio expirou (validade de 15 minutos). Tente enviar a imagem de novo."
        : "Não foi possível enviar a imagem."
    )
  }
}

/**
 * `POST /itens/:id/image/upload-url` — presigned PUT (15 min) para adicionar ou **substituir**
 * a foto de um item já cadastrado. Sem body.
 */
export async function requestItemImageUploadUrl(id: string): Promise<string> {
  const data = await call<{ uploadUrl: string }>(`/itens/${id}/image/upload-url`, { method: "POST" })
  return data.uploadUrl
}

/**
 * `POST /itens/:id/image/confirm` — chamar depois do `PUT` no R2. A API confere o arquivo no
 * bucket e marca `has_image`; `409` se ele não chegou. Idempotente. A resposta **não** traz
 * `image_url` — a foto nova aparece quando a listagem é recarregada.
 */
export function confirmItemImage(id: string) {
  return call<ItemDto>(`/itens/${id}/image/confirm`, { method: "POST" })
}

/**
 * Fluxo completo da foto do item: `upload-url` (se não vier uma URL pronta, como a do
 * `POST /itens`) → `PUT` no R2 → `confirm`. Sem o `confirm`, o item fica com
 * `has_image: false` mesmo com o arquivo no bucket. Repetir tudo é seguro: gera outra URL e
 * substitui o arquivo.
 */
export async function attachItemImage(id: string, file: File, uploadUrl?: string): Promise<ItemDto> {
  await uploadItemImage(uploadUrl ?? (await requestItemImageUploadUrl(id)), file)
  return confirmItemImage(id)
}

export type MovementUploadReservation = { movementId: string; uploadUrl: string }

/**
 * `POST /itens/:id/movements/upload-url` — passo 1 do comprovante (opcional desde o
 * comunicado 2026-12-04-comprovante-movimentacao-opcional): reserva um `movementId` e a URL do `PUT` (15 min). Não grava nada.
 */
export function requestMovementUploadUrl(id: string) {
  return call<MovementUploadReservation>(`/itens/${id}/movements/upload-url`, { method: "POST" })
}

export type CreateItemMovementResult = { item: ItemDto }

/**
 * Passo 3, depois do `PUT` do comprovante. `409` "Anexe a imagem..." = o arquivo não chegou;
 * `409` "já foi registrada" = `movementId` repetido (trate como sucesso); `400` de arquivo = a API
 * apagou a imagem (peça URL nova); `400` "Estoque insuficiente" mantém a imagem e o `movementId`.
 */
export function createItemMovement(id: string, payload: CreateItemMovementPayload) {
  return call<CreateItemMovementResult>(`/itens/${id}/movements`, { method: "POST", body: payload })
}

/**
 * Anexa o comprovante a uma movimentação registrada sem foto (`has_image: false`):
 * `POST .../movements/:movementId/image/upload-url` → `PUT` no R2 → `POST .../image/confirm`.
 * `409` no `upload-url` = já tem comprovante (não se troca); `409` no `confirm` = o arquivo não chegou.
 */
export async function attachMovementImage(itemId: string, movementId: string, file: File) {
  const base = `/itens/${itemId}/movements/${movementId}/image`
  const { uploadUrl } = await call<{ uploadUrl: string }>(`${base}/upload-url`, { method: "POST" })
  await uploadItemImage(uploadUrl, file)
  return call<CreateItemMovementResult>(`${base}/confirm`, { method: "POST" })
}
