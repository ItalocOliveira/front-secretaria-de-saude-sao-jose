/** Modo de teste do almoxarifado: itens, movimentações e fotos, tudo no navegador. */
import type { RequestOptions } from "@/api/client"
import type { ItemDto, ItemMovementDto } from "@/api/itens"
import { ACTIVITY_ACTION } from "@/lib/activity"
import { logSandboxActivity } from "@/lib/admin-sandbox"
import { isLowStock, ITEM_STATUS_LIST, type ItemStatus, type ItemType, type MovementType } from "@/lib/itens"
import {
  createSandboxFiles,
  createSandboxStore,
  currentClaims,
  daysAgo,
  fail,
  normalize,
  nowIso,
  paginate,
  text,
} from "@/lib/sandbox-store"

const files = createSandboxFiles("sandbox:item:")

function movement(
  itemId: string,
  movementType: MovementType,
  amount: number,
  destination: string,
  dateTime: string,
  id: string = crypto.randomUUID()
): ItemMovementDto {
  const verb = movementType === "ENTRADA" ? "adição" : "saída"
  return {
    id,
    itemId,
    userId: currentClaims()?.id ?? "tester",
    movementType,
    amount,
    destination,
    description: `Tester (modo de teste) registrou a ${verb} de ${amount} unidade(s).`,
    dateTime,
    has_image: false,
  }
}

function buildSeed(): ItemDto[] {
  const item = (index: number, name: string, type: ItemType, amount: number, out: number, min: number): ItemDto => {
    const id = `item-exemplo-${index}`
    return {
      id,
      name,
      type,
      status: "DISPONIVEL",
      amount,
      min_amount: min,
      has_image: false,
      movements: [
        movement(id, "SAIDA", out, "UBS Centro", daysAgo(index)),
        movement(id, "ENTRADA", amount + out, "Fornecedor local", daysAgo(index + 5)),
      ],
    }
  }
  return [
    item(1, "Dipirona 500 mg (exemplo)", "MEDICAMENTO", 600, 120, 200),
    item(2, "Luva de procedimento (exemplo)", "INSUMO", 40, 80, 100),
    item(3, "Papel A4 (exemplo)", "EXPEDIENTE", 25, 5, 10),
    item(4, "Álcool 70% (exemplo)", "MATERIAL_DE_LIMPEZA", 8, 12, 20),
  ]
}

const store = createSandboxStore("itens", buildSeed)

export function resetItensSandbox() {
  files.clear()
  store.reset()
}

export const itensSandboxStoreFile = (uploadUrl: string, file: File) => files.store(uploadUrl, file)

/** Foto e comprovante existem só enquanto o arquivo está na memória da aba. */
function view(item: ItemDto): ItemDto {
  return {
    ...item,
    has_image: files.has(item.id),
    image_url: files.url(item.id),
    movements: item.movements.map((entry) => ({
      ...entry,
      has_image: files.has(entry.id),
      image_url: files.url(entry.id),
    })),
  }
}

/** Todos os itens, para o relatório e o sino. */
export const sandboxItens = () => structuredClone(store.load())

export function sandboxLowStock() {
  const low = sandboxItens()
    .filter(isLowStock)
    .sort((a, b) => a.amount - b.amount)
  return {
    count: low.length,
    items: low.slice(0, 10).map(({ id, name, type, amount, min_amount }) => ({ id, name, type, amount, min_amount })),
  }
}

type Body = Record<string, unknown>

function create(items: ItemDto[], body: Body) {
  if (text(body.name) === "") fail(400, "Informe o nome do item.")
  const item: ItemDto = {
    id: crypto.randomUUID(),
    name: text(body.name),
    type: body.type as ItemType,
    status: "DISPONIVEL",
    description: text(body.description) || undefined,
    amount: 0,
    min_amount: Number(body.min_amount ?? 0),
    movements: [],
    has_image: false,
  }
  items.unshift(item)
  logSandboxActivity(ACTIVITY_ACTION.ITEM_CREATED, item.id)
  return { item, uploadUrl: files.uploadUrl(item.id) }
}

function move(item: ItemDto, body: Body) {
  const type = body.movementType as MovementType
  const amount = Number(body.amount)
  if (!Number.isInteger(amount) || amount < 1) fail(400, "Quantidade inválida.")
  if (type === "SAIDA" && amount > item.amount) fail(400, "Estoque insuficiente para esta saída.")
  item.amount += type === "ENTRADA" ? amount : -amount
  const id = text(body.movementId) || undefined
  item.movements.unshift(movement(item.id, type, amount, text(body.destination), nowIso(), id))
  logSandboxActivity(ACTIVITY_ACTION.ITEM_MOVEMENT, item.id)
  return { item: view(item) }
}

function route(items: ItemDto[], path: string, method: string, body: Body): unknown {
  const url = new URL(path, "http://sandbox")
  const parts = url.pathname.split("/").slice(2)
  if (parts.length === 0) {
    if (method === "POST") return create(items, body)
    const search = normalize(url.searchParams.get("search") ?? "")
    const status = url.searchParams.get("status")
    const rows = items
      .filter((item) => normalize(item.name).includes(search))
      .filter((item) => status === null || item.status === status)
    const page = paginate(rows, url.searchParams)
    return { ...page, data: page.data.map(view) }
  }

  const [id, ...rest] = parts
  const item = items.find((entry) => entry.id === id) ?? fail(404, "Item não encontrado.")
  const action = rest.join("/")
  if (action === "") {
    if (method === "DELETE") {
      items.splice(items.indexOf(item), 1)
      logSandboxActivity(ACTIVITY_ACTION.ITEM_DELETED, item.id)
      return undefined
    }
    if (typeof body.name === "string") item.name = body.name.trim()
    if (typeof body.description === "string") item.description = body.description.trim()
    if (ITEM_STATUS_LIST.includes(body.status as ItemStatus)) item.status = body.status as ItemStatus
    if (typeof body.type === "string") item.type = body.type as ItemType
    if (typeof body.min_amount === "number") item.min_amount = body.min_amount
    logSandboxActivity(ACTIVITY_ACTION.ITEM_UPDATED, item.id)
    return view(item)
  }
  if (action === "image/upload-url") return { uploadUrl: files.uploadUrl(item.id) }
  if (action === "image/confirm") {
    if (!files.has(item.id)) fail(409, "A imagem ainda não foi recebida.")
    logSandboxActivity(ACTIVITY_ACTION.ITEM_IMAGE_CONFIRMED, item.id)
    return view(item)
  }
  if (action === "movements/upload-url") {
    const movementId = crypto.randomUUID()
    return { movementId, uploadUrl: files.uploadUrl(movementId) }
  }
  if (action === "movements") return move(item, body)

  const image = /^movements\/([^/]+)\/image\/(upload-url|confirm)$/.exec(action)
  if (image !== null) {
    const [, movementId, step] = image
    if (step === "upload-url") return { uploadUrl: files.uploadUrl(movementId) }
    if (!files.has(movementId)) fail(409, "A imagem ainda não foi recebida.")
    logSandboxActivity(ACTIVITY_ACTION.ITEM_MOVEMENT_IMAGE_CONFIRMED, item.id)
    return { item: view(item) }
  }
  return fail(404, "Rota não simulada no modo de teste.")
}

export function itensSandboxCall(path: string, options: RequestOptions = {}): unknown {
  const items = store.load()
  const result = route(items, path, options.method ?? "GET", (options.body ?? {}) as Body)
  store.save()
  return result === undefined ? undefined : structuredClone(result)
}
