/**
 * Modo de teste do módulo de Laboratório.
 *
 * A API liberou o laboratório só para o `TESTER` (comunicado 2026-12-17-modulo-laboratorio). Para ele testar sem
 * efeito colateral, **nada do que faz em `/laboratory/*` chega à API**: todas as rotas são respondidas aqui, a partir
 * de um armazenamento temporário do navegador (`sessionStorage`). Cadastrar, agendar, enviar e liberar laudos, mexer no
 * estoque — tudo fica só nesta aba e **some quando a sessão acaba** (fechar a aba, sair ou expirar o login).
 *
 * - O contrato de resposta é o da API (`.docs/att-backend/2026-12-17-modulo-laboratorio.md`), com as mesmas
 *   mensagens de erro e as mesmas regras de conflito (`409` de "mudou", de saldo, de laudo vigente...).
 * - **CPF e CNS são validados e descartados**: só o rótulo mascarado (`CPF ••• 4725`) é guardado. Por isso a busca por
 *   documento completo não existe neste modo, e o campo `document` do detalhe traz o rótulo.
 * - **PDFs de laudo nunca vão para o storage**: o arquivo vive só na memória da aba (um `Map`), então o laudo enviado
 *   deixa de abrir depois de recarregar a página (o registro continua).
 * - No lançamento, esvazie `LABORATORY_SANDBOX_ROLES` (`@/lib/permissions`) e o módulo volta a falar com a API.
 */

import { ApiError, type RequestOptions } from "@/api/client"
import { LABORATORY_SANDBOX_ROLES } from "@/lib/permissions"
import { decodeToken, getToken } from "@/lib/session"
import { TENANT_SLUG } from "@/lib/tenant"
import { isValidCpf } from "@/lib/utils"
import { LAB_MAX_AMOUNT, LAB_MAX_PDF_BYTES, LAB_MAX_REASON_LENGTH, nowInFortaleza } from "@/lib/laboratory"
import type {
  LabLocation,
  LabOrderState,
  LabResult,
  LabReview,
  LabReviewFilter,
  LabSearchMode,
  LabStatusAction,
} from "@/lib/laboratory"

const STORAGE_PREFIX = "sjr.laboratory.sandbox.v1"
const TESTER_NAME = "Tester (modo de teste)"
const MAX_TEXT = 2000

// ---------------------------------------------------------------------------
// Tipos do armazenamento
// ---------------------------------------------------------------------------

type StoredDoctor = { id: string; name: string }
type StoredExam = { id: string; name: string; category: string; global: boolean; enabled: boolean }
type StoredSlot = { id: string; location: LabLocation; startsAt: string; capacity: number; blocked: boolean }
type StoredEvent = { action: string; created_at: string }
type StoredHistory = {
  authorized_name: string | null
  starts_at: string
  previous_at: string | null
  created_at: string
  reason: string | null
}

type StoredOrder = {
  id: string
  number: number
  state: LabOrderState
  createdAt: string
  updatedAt: string
  location: LabLocation
  name: string
  requester: string
  requesterId: string | null
  documentLabel: string
  phone: string | null
  address: string | null
  notes: string | null
  examIds: string[]
  slotId: string | null
  overbooked: boolean
  events: StoredEvent[]
  history: StoredHistory[]
}

type StoredReport = {
  id: string
  orderId: string
  examIds: string[]
  notes: string | null
  version: number
  replacesId: string | null
  correctionReason: string | null
  confirmedAt: string | null
  loadedDigest: string | null
  releasedAt: string | null
  releasedName: string | null
  supersededAt: string | null
  rejectedAt: string | null
  rejectionReason: string | null
}

type StoredLot = { id: string; item_id: string; code: string; expiry: string; amount: number }
type StoredStockItem = {
  id: string
  name: string
  protocol_number: number
  unit: string
  shelf: string
  minimum: number
}
type StoredMovement = {
  id: string
  item_id: string
  name: string
  lot: string
  operation: "ENTRADA" | "SAIDA"
  amount: number
  actor: string
  destination: string | null
  note: string | null
  created_at: string
}
type StoredService = {
  id: string
  asset_id: string
  actor: string
  owner: string
  notes: string
  started: string
  expected: string | null
  finished: string | null
  finished_by: string | null
}
type StoredAsset = {
  id: string
  code: string
  name: string
  sector: string
  supplies: string[]
  services: StoredService[]
}

type Store = {
  version: 1
  /** Login a que os dados pertencem (`id:exp` do token): outro login começa do zero. */
  session: string
  seq: { order: number; stock: number }
  doctors: StoredDoctor[]
  exams: StoredExam[]
  slots: StoredSlot[]
  orders: StoredOrder[]
  reports: StoredReport[]
  stock: StoredStockItem[]
  lots: StoredLot[]
  movements: StoredMovement[]
  assets: StoredAsset[]
}

type Body = Record<string, unknown>

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

const uuid = () => crypto.randomUUID()
const nowIso = () => new Date().toISOString()
const today = () => nowInFortaleza().slice(0, 10)
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "")
const optional = (value: unknown) => (text(value) === "" ? null : text(value))
const digits = (value: unknown) => text(value).replace(/\D/g, "")
const isDay = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
const isSlotTime = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(value)

function fail(status: number, message: string): never {
  throw new ApiError(status, message)
}

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
}

function addDays(day: string, amount: number) {
  const [y, m, d] = day.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d + amount)).toISOString().slice(0, 10)
}

/** Soma minutos a `YYYY-MM-DDTHH:mm` (aritmética de relógio, sem fuso). */
function addMinutes(value: string, minutes: number) {
  const [day, time] = value.split("T")
  const [h, m] = time.split(":").map(Number)
  const total = h * 60 + m + minutes
  const dayShift = Math.floor(total / 1440)
  const rest = ((total % 1440) + 1440) % 1440
  return `${addDays(day, dayShift)}T${String(Math.floor(rest / 60)).padStart(2, "0")}:${String(rest % 60).padStart(2, "0")}`
}

function bodyOf(options: RequestOptions): Body {
  const body = options.body
  if (body === undefined) return {}
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    fail(400, "Corpo da requisição deve ser um objeto JSON.")
  }
  return body as Body
}

function textLimit(value: string, label: string, max = MAX_TEXT) {
  if (value.length > max) fail(400, `${label} passa de ${max} caracteres.`)
  return value
}

function paginate<T>(items: T[], body: { page?: unknown; pageSize?: unknown }) {
  const pageSize = Math.min(Math.max(Number(body.pageSize) || 50, 1), 100)
  const total = items.length
  const totalPages = Math.max(Math.ceil(total / pageSize), 1)
  const page = Math.max(Number(body.page) || 1, 1)
  return {
    data: items.slice((page - 1) * pageSize, page * pageSize),
    pagination: { page, pageSize, total, totalPages },
  }
}

// ---------------------------------------------------------------------------
// Armazenamento
// ---------------------------------------------------------------------------

const storageKey = () => `${STORAGE_PREFIX}.${TENANT_SLUG ?? "local"}`

let cache: Store | null = null

/** Arquivos dos laudos: só na memória da aba (nunca no storage). */
const files = new Map<string, File>()
const objectUrls = new Map<string, string>()

function sessionMark() {
  const token = getToken()
  const claims = token === null ? null : decodeToken(token)
  return claims === null ? "anonimo" : `${claims.id}:${claims.exp}`
}

function readStored(): Store | null {
  try {
    const raw = window.sessionStorage.getItem(storageKey())
    if (raw === null) return null
    const parsed = JSON.parse(raw) as Partial<Store>
    return parsed.version === 1 && parsed.session === sessionMark() ? (parsed as Store) : null
  } catch {
    return null
  }
}

function persist(store: Store) {
  try {
    window.sessionStorage.setItem(storageKey(), JSON.stringify(store))
  } catch {
    // Sem storage (modo privado, cota cheia): o modo de teste continua em memória até recarregar.
  }
}

function load(): Store {
  if (cache === null || cache.session !== sessionMark()) {
    cache = readStored() ?? buildSeed()
    persist(cache)
  }
  return cache
}

function dropFiles() {
  for (const url of objectUrls.values()) URL.revokeObjectURL(url)
  objectUrls.clear()
  files.clear()
}

/** Apaga o que o tester fez e volta aos dados de exemplo. */
export function resetLaboratorySandbox() {
  dropFiles()
  cache = buildSeed()
  persist(cache)
}

/** `true` quando o cargo da sessão só trabalha no armazenamento local (nada vai para a API). */
export function isLaboratorySandbox() {
  const token = getToken()
  const claims = token === null ? null : decodeToken(token)
  return claims !== null && LABORATORY_SANDBOX_ROLES.includes(claims.role)
}

/** Guarda o PDF enviado na memória da aba (substitui o `PUT` no R2). */
export function laboratorySandboxStoreFile(reportId: string, file: File) {
  files.set(reportId, file)
}

// ---------------------------------------------------------------------------
// Dados de exemplo
// ---------------------------------------------------------------------------

const EXAM_SEED: readonly (readonly [string, string])[] = [
  ["Hemograma completo", "Hematologia"],
  ["Glicemia de jejum", "Bioquímica"],
  ["Colesterol total", "Bioquímica"],
  ["Triglicerídeos", "Bioquímica"],
  ["Ureia", "Bioquímica"],
  ["Creatinina", "Bioquímica"],
  ["TGO (AST)", "Bioquímica"],
  ["TGP (ALT)", "Bioquímica"],
  ["TSH", "Hormônios"],
  ["Urina tipo I", "Urinálise"],
  ["Parasitológico de fezes", "Parasitologia"],
  ["Beta-HCG", "Hormônios"],
  ["PSA total", "Hormônios"],
  ["Vitamina D", "Bioquímica"],
]

function buildSeed(): Store {
  const created = nowIso()
  const day = today()
  const exams: StoredExam[] = EXAM_SEED.map(([name, category]) => ({
    id: uuid(),
    name,
    category,
    global: true,
    enabled: true,
  }))
  const doctors: StoredDoctor[] = ["Dra. Helena Souza", "Dr. Rafael Lima", "Dra. Camila Torres"].map((name) => ({
    id: uuid(),
    name,
  }))

  const slot = (location: LabLocation, startsAt: string, capacity: number): StoredSlot => ({
    id: uuid(),
    location,
    startsAt,
    capacity,
    blocked: false,
  })
  // Um horário já passado (hoje 00:00) deixa o tester marcar "realizado"/"ausente" sem esperar.
  const past = slot("UNIDADE", `${day}T00:00`, 5)
  const slots: StoredSlot[] = [past]
  // Agenda de exemplo: três dias já passados, hoje à tarde e as próximas duas semanas.
  for (const offset of [-3, -2, -1]) {
    const date = addDays(day, offset)
    for (const time of ["08:00", "08:30", "09:00"]) slots.push(slot("UNIDADE", `${date}T${time}`, 2))
    slots.push(slot("DOMICILIO", `${date}T14:00`, 3))
  }
  slots.push(slot("UNIDADE", `${day}T14:00`, 2), slot("DOMICILIO", `${day}T15:00`, 3))
  for (let offset = 1; offset <= 14; offset++) {
    const date = addDays(day, offset)
    for (const time of ["08:00", "08:30", "09:00", "09:30"]) slots.push(slot("UNIDADE", `${date}T${time}`, 2))
    if (offset % 2 === 1) slots.push(slot("DOMICILIO", `${date}T14:00`, 3))
  }
  slots[slots.length - 1].blocked = true
  const slotAt = (offset: number, time: string, location: LabLocation = "UNIDADE") =>
    (slots.find((item) => item.startsAt === `${addDays(day, offset)}T${time}` && item.location === location) ?? past).id

  const order = (
    number: number,
    name: string,
    location: LabLocation,
    documentLabel: string,
    examNames: string[],
    slotId: string | null,
    state: LabOrderState = "ABERTO",
    address: string | null = null
  ): StoredOrder => {
    const when = slots.find((item) => item.id === slotId)?.startsAt ?? null
    const stamp =
      state === "REALIZADO" && when !== null && when.slice(0, 10) === day
        ? created
        : `${addDays(day, -4)}T09:00:00.000Z`
    return {
      id: uuid(),
      number,
      state,
      createdAt: slotId === null ? created : `${addDays(day, -5)}T10:00:00.000Z`,
      updatedAt: stamp,
      location,
      name,
      requester: doctors[number % doctors.length].name,
      requesterId: doctors[number % doctors.length].id,
      documentLabel,
      phone: `8399${String(1000000 + number * 7919).slice(-7)}`,
      address: location === "DOMICILIO" ? (address ?? "Rua das Flores, 10, Centro, São José dos Ramos") : null,
      notes: number % 4 === 0 ? "Paciente em jejum de 12 horas." : null,
      examIds: examNames.map((examName) => exams.find((exam) => exam.name === examName)?.id ?? ""),
      slotId,
      overbooked: false,
      events: state === "ABERTO" ? [] : [{ action: state, created_at: stamp }],
      history: [],
    }
  }
  const orders = [
    order(1, "Maria da Silva", "UNIDADE", "CPF ••• 4725", ["Hemograma completo", "Glicemia de jejum"], past.id),
    order(2, "João Pereira", "DOMICILIO", "CNS ••• 1180", ["Colesterol total", "Triglicerídeos"], null),
    order(3, "Ana Souza", "UNIDADE", "CPF ••• 0914", ["TSH"], null),
    order(4, "Carlos Eduardo Lima", "UNIDADE", "CPF ••• 3321", ["Ureia", "Creatinina"], slotAt(0, "14:00")),
    order(
      5,
      "Francisca das Chagas",
      "DOMICILIO",
      "CNS ••• 7745",
      ["Glicemia de jejum", "TSH"],
      slotAt(0, "15:00", "DOMICILIO"),
      "ABERTO",
      "Sítio Boa Vista, s/n, Zona Rural"
    ),
    order(
      6,
      "Antônio Ferreira",
      "DOMICILIO",
      "CPF ••• 8812",
      ["Hemograma completo"],
      slotAt(1, "14:00", "DOMICILIO"),
      "ABERTO",
      "Rua José Américo, 233, Bairro Novo"
    ),
    order(
      7,
      "Luciana Barbosa",
      "UNIDADE",
      "CPF ••• 5568",
      ["Urina tipo I", "Parasitológico de fezes"],
      slotAt(1, "08:00")
    ),
    order(8, "Pedro Henrique Alves", "UNIDADE", "CNS ••• 2093", ["Vitamina D"], slotAt(2, "08:30")),
    order(
      9,
      "Josefa Maria Nunes",
      "DOMICILIO",
      "CNS ••• 6640",
      ["Colesterol total", "TGO (AST)", "TGP (ALT)"],
      slotAt(3, "14:00", "DOMICILIO"),
      "ABERTO",
      "Rua Santa Luzia, 87, Centro"
    ),
    order(10, "Rita de Cássia Moura", "UNIDADE", "CPF ••• 1207", ["Beta-HCG"], slotAt(-2, "08:00"), "REALIZADO"),
    order(
      11,
      "Marcos Vinícius Dias",
      "UNIDADE",
      "CPF ••• 9054",
      ["Hemograma completo", "Ureia"],
      slotAt(-2, "08:30"),
      "REALIZADO"
    ),
    order(
      12,
      "Teresinha Cavalcanti",
      "DOMICILIO",
      "CNS ••• 3318",
      ["Glicemia de jejum"],
      slotAt(-1, "14:00", "DOMICILIO"),
      "REALIZADO",
      "Rua do Rosário, 12, Centro"
    ),
    order(13, "Gabriel Santos", "UNIDADE", "CPF ••• 4486", ["PSA total"], slotAt(-1, "08:00"), "AUSENTE"),
    order(14, "Helena Rocha", "UNIDADE", "CPF ••• 7731", ["TSH", "Vitamina D"], slotAt(-3, "09:00"), "REALIZADO"),
    order(15, "Raimundo Nonato", "UNIDADE", "CNS ••• 5102", ["Creatinina"], slotAt(4, "09:00"), "CANCELADO"),
    order(
      16,
      "Sandra Regina Gomes",
      "UNIDADE",
      "CPF ••• 2269",
      ["Hemograma completo", "Glicemia de jejum", "Colesterol total"],
      null
    ),
  ]
  orders[0].history.push({
    authorized_name: null,
    starts_at: past.startsAt,
    previous_at: null,
    created_at: created,
    reason: null,
  })
  // Pedidos de visita já feitos hoje: um realizado agora, para o indicador "Realizados hoje".
  orders[3].state = "REALIZADO"
  orders[3].updatedAt = created
  orders[3].events.push({ action: "REALIZADO", created_at: created })
  for (const item of orders) {
    const placed = slots.find((entry) => entry.id === item.slotId)
    if (placed !== undefined && item.history.length === 0) {
      item.history.push({
        authorized_name: null,
        starts_at: placed.startsAt,
        previous_at: null,
        created_at: item.createdAt,
        reason: null,
      })
    }
  }

  // Laudos de exemplo (só os registros: o arquivo PDF não existe no modo de teste, então não abre).
  const report = (target: StoredOrder, examNames: string[], extra: Partial<StoredReport> = {}): StoredReport => ({
    id: uuid(),
    orderId: target.id,
    examIds: examNames.map((examName) => exams.find((exam) => exam.name === examName)?.id ?? ""),
    notes: null,
    version: 1,
    replacesId: null,
    correctionReason: null,
    confirmedAt: created,
    loadedDigest: null,
    releasedAt: null,
    releasedName: null,
    supersededAt: null,
    rejectedAt: null,
    rejectionReason: null,
    ...extra,
  })
  const released = { loadedDigest: "0".repeat(64), releasedAt: created, releasedName: "Dra. Camila Torres" }
  const original = report(orders[9], ["Beta-HCG"], { ...released, supersededAt: created })
  const reports: StoredReport[] = [
    report(orders[9], ["Beta-HCG"], {
      ...released,
      version: 2,
      replacesId: original.id,
      correctionReason: "Valor de referência corrigido.",
    }),
    original,
    report(orders[10], ["Hemograma completo", "Ureia"], released),
    report(orders[11], ["Glicemia de jejum"]),
    report(orders[13], ["TSH"], released),
  ]

  const stock: StoredStockItem[] = [
    { id: uuid(), name: "Tubo EDTA 4 mL", protocol_number: 1, unit: "caixa", shelf: "A1", minimum: 5 },
    { id: uuid(), name: "Reagente de glicose", protocol_number: 2, unit: "frasco", shelf: "B2", minimum: 4 },
    { id: uuid(), name: "Ponteira 200 µL", protocol_number: 3, unit: "pacote", shelf: "A3", minimum: 10 },
    { id: uuid(), name: "Lâmina para microscopia", protocol_number: 4, unit: "caixa", shelf: "C1", minimum: 6 },
    { id: uuid(), name: "Reagente de colesterol", protocol_number: 5, unit: "frasco", shelf: "B3", minimum: 3 },
    { id: uuid(), name: "Tira de urina", protocol_number: 6, unit: "frasco", shelf: "C2", minimum: 2 },
  ]
  const nextYear = addDays(day, 365)
  const lots: StoredLot[] = [
    { id: uuid(), item_id: stock[0].id, code: "EDTA-001", expiry: nextYear, amount: 12 },
    { id: uuid(), item_id: stock[1].id, code: "GLI-077", expiry: addDays(day, 120), amount: 3 },
    { id: uuid(), item_id: stock[2].id, code: "PON-310", expiry: nextYear, amount: 40 },
    { id: uuid(), item_id: stock[3].id, code: "LAM-052", expiry: addDays(day, 300), amount: 9 },
    { id: uuid(), item_id: stock[4].id, code: "COL-204", expiry: addDays(day, 25), amount: 5 },
    { id: uuid(), item_id: stock[5].id, code: "URI-118", expiry: addDays(day, 200), amount: 6 },
  ]
  const movement = (
    itemIndex: number,
    operation: "ENTRADA" | "SAIDA",
    amount: number,
    daysAgo: number,
    note: string
  ) => ({
    id: uuid(),
    item_id: stock[itemIndex].id,
    name: stock[itemIndex].name,
    lot: lots.find((lot) => lot.item_id === stock[itemIndex].id)?.code ?? "",
    operation,
    amount,
    actor: TESTER_NAME,
    destination: operation === "SAIDA" ? "Bancada" : null,
    note,
    created_at: `${addDays(day, -daysAgo)}T11:00:00.000Z`,
  })
  const movements: StoredMovement[] = [
    movement(0, "ENTRADA", 20, 6, "Compra mensal"),
    movement(0, "SAIDA", 8, 3, "Coletas da semana"),
    movement(1, "ENTRADA", 5, 5, "Reposição"),
    movement(1, "SAIDA", 2, 1, "Rotina de bioquímica"),
    movement(2, "ENTRADA", 40, 2, "Compra mensal"),
  ]
  const asset: StoredAsset = {
    id: uuid(),
    code: "HEM-01",
    name: "Analisador hematológico",
    sector: "Hematologia",
    supplies: [stock[0].id],
    services: [],
  }
  const assets: StoredAsset[] = [
    asset,
    {
      id: uuid(),
      code: "BIO-02",
      name: "Analisador bioquímico",
      sector: "Bioquímica",
      supplies: [stock[1].id, stock[4].id],
      services: [],
    },
    {
      id: uuid(),
      code: "MIC-01",
      name: "Microscópio binocular",
      sector: "Parasitologia",
      supplies: [stock[3].id],
      services: [],
    },
  ]

  return {
    version: 1,
    session: sessionMark(),
    seq: { order: orders.length, stock: stock.length },
    doctors,
    exams,
    slots,
    orders,
    reports,
    stock,
    lots,
    movements,
    assets,
  }
}

// ---------------------------------------------------------------------------
// Regras de domínio
// ---------------------------------------------------------------------------

const isLocation = (value: unknown): value is LabLocation => value === "UNIDADE" || value === "DOMICILIO"

function findOrder(store: Store, id: unknown) {
  return store.orders.find((order) => order.id === id) ?? fail(404, "Ficha não encontrada.")
}

function findSlot(store: Store, id: unknown) {
  return store.slots.find((slot) => slot.id === id) ?? fail(404, "Horário não encontrado.")
}

const slotOf = (store: Store, order: StoredOrder) => store.slots.find((slot) => slot.id === order.slotId) ?? null
const occupied = (store: Store, slotId: string) => store.orders.filter((order) => order.slotId === slotId).length
const remaining = (store: Store, slot: StoredSlot) => Math.max(slot.capacity - occupied(store, slot.id), 0)

function addEvent(order: StoredOrder, action: string) {
  order.events.push({ action, created_at: nowIso() })
  order.updatedAt = nowIso()
}

/** Laudos confirmados que valem agora (não devolvidos nem substituídos). */
const vigentReports = (store: Store, order: StoredOrder) =>
  store.reports.filter(
    (report) =>
      report.orderId === order.id &&
      report.confirmedAt !== null &&
      report.rejectedAt === null &&
      report.supersededAt === null
  )

function resultOf(store: Store, order: StoredOrder): LabResult {
  const covered = new Set(vigentReports(store, order).flatMap((report) => report.examIds))
  if (covered.size === 0) return "AGUARDANDO_RESULTADO"
  return order.examIds.every((id) => covered.has(id)) ? "COMPLETO" : "PARCIAL"
}

function reviewOf(store: Store, order: StoredOrder): LabReview {
  const vigent = vigentReports(store, order)
  if (vigent.some((report) => report.releasedAt === null)) return "AGUARDANDO_REVISAO"
  const released = new Set(vigent.flatMap((report) => report.examIds))
  if (released.size === 0) return "SEM_LIBERACAO"
  return order.examIds.every((id) => released.has(id)) ? "LIBERADO" : "LIBERACAO_PARCIAL"
}

const hasReleased = (store: Store, order: StoredOrder) =>
  store.reports.some(
    (report) => report.orderId === order.id && report.releasedAt !== null && report.supersededAt === null
  )

function matchesReview(store: Store, order: StoredOrder, filter: LabReviewFilter) {
  const review = reviewOf(store, order)
  if (filter === "missing") return review === "SEM_LIBERACAO"
  if (filter === "pending") return review === "AGUARDANDO_REVISAO"
  if (filter === "released") return review === "LIBERADO" || review === "LIBERACAO_PARCIAL"
  return store.reports.some(
    (report) => report.orderId === order.id && report.replacesId !== null && report.releasedAt !== null
  )
}

function documentLabel(raw: string) {
  const kind = raw.length === 11 ? "CPF" : "CNS"
  return `${kind} ••• ${raw.slice(-4)}`
}

function examNames(store: Store, ids: string[]) {
  return ids.map((id) => store.exams.find((exam) => exam.id === id)?.name ?? "Exame removido")
}

// --- Fichas -----------------------------------------------------------------

function checkBookable(order: StoredOrder, slot: StoredSlot) {
  if (
    order.state !== "ABERTO" ||
    slot.blocked ||
    slot.startsAt <= nowInFortaleza() ||
    slot.location !== order.location
  ) {
    fail(400, "Horário incompatível com o pedido.")
  }
}

function createOrder(store: Store, body: Body) {
  const name = text(body.name)
  if (name === "") fail(400, "Informe o nome do paciente.")
  textLimit(name, "O nome", 200)

  const document = digits(body.document)
  if (document.length === 11) {
    if (!isValidCpf(document)) fail(400, "CPF inválido.")
  } else if (document.length !== 15) {
    fail(400, "Informe um CPF (11 dígitos) ou um CNS (15 dígitos).")
  }

  if (!isLocation(body.location)) fail(400, "Local inválido.")
  const doctor = body.requesterId == null ? null : store.doctors.find((item) => item.id === body.requesterId)
  if (body.requesterId != null && doctor === undefined) fail(400, "Médico solicitante não encontrado.")
  const requester = doctor?.name ?? text(body.requester)
  if (requester === "") fail(400, "Informe o solicitante.")

  let address: string | null = null
  if (body.location === "DOMICILIO") {
    const visit = (body.visit ?? null) as Record<string, unknown> | null
    if (visit !== null && typeof visit === "object") {
      const parts = ["street", "number", "district", "city"].map((key) => text(visit[key]))
      if (parts.some((part) => part === "")) fail(400, "Informe rua, número, bairro e cidade da visita.")
      const reference = optional(visit.reference)
      address = `${parts[0]}, ${parts[1]}, ${parts[2]}, ${parts[3]}${reference === null ? "" : ` (${reference})`}`
    } else {
      address = optional(body.address)
      if (address === null) fail(400, "Informe o endereço da visita domiciliar.")
    }
  }

  const examIds = Array.isArray(body.exams) ? [...new Set(body.exams.map(String))] : []
  if (examIds.length === 0) fail(400, "Selecione ao menos um exame.")
  if (examIds.some((id) => !store.exams.some((exam) => exam.id === id && exam.enabled)))
    fail(400, "Exame indisponível.")

  const order: StoredOrder = {
    id: uuid(),
    number: store.seq.order + 1,
    state: "ABERTO",
    createdAt: nowIso(),
    updatedAt: nowIso(),
    location: body.location,
    name,
    requester,
    requesterId: doctor?.id ?? null,
    documentLabel: documentLabel(document),
    phone: optional(digits(body.phone)),
    address,
    notes: optional(textLimit(text(body.notes), "A anotação")),
    examIds,
    slotId: null,
    overbooked: false,
    events: [],
    history: [],
  }

  // Reserva o horário antes de criar: se falhar, nada é criado.
  if (body.slotId != null) {
    const slot = findSlot(store, body.slotId)
    checkBookable(order, slot)
    if (remaining(store, slot) <= 0) fail(409, "Horário indisponível.")
    order.slotId = slot.id
    order.history.push({
      authorized_name: null,
      starts_at: slot.startsAt,
      previous_at: null,
      created_at: nowIso(),
      reason: null,
    })
  }

  store.seq.order += 1
  store.orders.push(order)
  return { id: order.id, number: order.number }
}

const listItemOf = (store: Store, order: StoredOrder) => {
  const slot = slotOf(store, order)
  return {
    id: order.id,
    number: order.number,
    state: order.state,
    created_at: order.createdAt,
    location: order.location,
    patient: { name: order.name },
    slot: slot === null ? null : { id: slot.id, starts_at: slot.startsAt },
  }
}

function listOrders(store: Store, params: URLSearchParams) {
  const search = normalize(params.get("search") ?? "")
  const status = params.get("status")
  const rows = store.orders
    .filter((order) => (search === "" ? true : normalize(order.name).includes(search)))
    .filter((order) => (status === null ? true : order.state === status))
    .sort((a, b) => b.number - a.number)
    .map((order) => listItemOf(store, order))
  return paginate(rows, { page: params.get("page"), pageSize: params.get("pageSize") })
}

function orderDetail(store: Store, order: StoredOrder) {
  return {
    ...listItemOf(store, order),
    requester: order.requester,
    requesterId: order.requesterId,
    document: order.documentLabel,
    phone: order.phone,
    address: order.address,
    notes: order.notes,
    exams: examNames(store, order.examIds),
    selections: order.examIds.map((id, index) => ({
      name: examNames(store, [id])[0] ?? `Exame ${index + 1}`,
      exam_id: id,
    })),
    events: order.events,
    history: [...order.history].reverse(),
  }
}

function saveNotes(store: Store, body: Body) {
  const order = findOrder(store, body.id)
  if ((order.notes ?? "") !== text(body.original)) fail(409, "A anotação mudou. Reabra o pedido para conferir.")
  const notes = optional(textLimit(text(body.notes), "A anotação"))
  order.notes = notes
  addEvent(order, notes === null ? "ANOTACAO_INTERNA_REMOVIDA" : "ANOTACAO_INTERNA_SALVA")
  return { id: order.id }
}

function saveSelection(store: Store, body: Body) {
  const order = findOrder(store, body.id)
  if (order.state !== "ABERTO") fail(409, "Só é possível trocar exames de um pedido aberto.")
  const original = Array.isArray(body.original) ? body.original.map(String) : []
  if (original.length !== order.examIds.length || original.some((id) => !order.examIds.includes(id))) {
    fail(409, "Os exames mudaram. Reabra o pedido para conferir.")
  }
  const next = Array.isArray(body.exams) ? [...new Set(body.exams.map(String))] : []
  if (next.length === 0) fail(400, "Selecione ao menos um exame.")
  const removed = order.examIds.filter((id) => !next.includes(id))
  const added = next.filter((id) => !order.examIds.includes(id))
  if (
    removed.some((id) =>
      store.reports.some(
        (report) =>
          report.orderId === order.id &&
          report.confirmedAt !== null &&
          report.examIds.includes(id) &&
          report.rejectedAt === null &&
          report.supersededAt === null
      )
    )
  ) {
    fail(409, "Um exame retirado já tem laudo confirmado.")
  }
  if (added.some((id) => !store.exams.some((exam) => exam.id === id && exam.enabled))) fail(400, "Exame indisponível.")
  order.examIds = next
  added.forEach(() => addEvent(order, "EXAME_INCLUIDO"))
  removed.forEach(() => addEvent(order, "EXAME_REMOVIDO"))
  return { id: order.id }
}

// --- Agenda -------------------------------------------------------------------

function listSlots(store: Store) {
  const now = nowInFortaleza()
  return store.slots
    .filter((slot) => slot.startsAt > now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .map((slot) => ({
      id: slot.id,
      location: slot.location,
      starts_at: slot.startsAt,
      blocked: slot.blocked,
      capacity: slot.capacity,
      remaining: remaining(store, slot),
    }))
}

function validCapacity(value: unknown) {
  const capacity = Number(value)
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) fail(400, "A capacidade deve ser de 1 a 100.")
  return capacity
}

function addSlot(store: Store, location: LabLocation, startsAt: string, capacity: number) {
  if (store.slots.some((slot) => slot.location === location && slot.startsAt === startsAt)) return null
  const slot: StoredSlot = { id: uuid(), location, startsAt, capacity, blocked: false }
  store.slots.push(slot)
  return slot
}

function createSlot(store: Store, body: Body) {
  if (!isLocation(body.location)) fail(400, "Local inválido.")
  if (!isSlotTime(body.startsAt)) fail(400, "Informe o horário no formato AAAA-MM-DDTHH:mm.")
  if (body.startsAt <= nowInFortaleza()) fail(400, "O horário precisa ser no futuro.")
  const slot = addSlot(store, body.location, body.startsAt, validCapacity(body.capacity))
  if (slot === null) fail(409, "Já existe um horário neste local e hora.")
  return { id: slot.id }
}

function createSchedule(store: Store, body: Body) {
  if (!isLocation(body.location)) fail(400, "Local inválido.")
  if (!isSlotTime(body.start) || !isSlotTime(body.end)) fail(400, "Informe início e fim no formato AAAA-MM-DDTHH:mm.")
  if (body.start.slice(0, 10) !== body.end.slice(0, 10)) fail(400, "Início e fim precisam ser no mesmo dia.")
  if (body.end < body.start) fail(400, "O fim precisa ser depois do início.")
  const interval = Number(body.interval)
  if (!Number.isInteger(interval) || interval < 5 || interval > 480)
    fail(400, "O intervalo deve ser de 5 a 480 minutos.")
  const capacity = validCapacity(body.capacity)
  const weeks = body.weeks == null ? 1 : Number(body.weeks)
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > 12) fail(400, "As semanas devem ser de 1 a 12.")

  const now = nowInFortaleza()
  let count = 0
  for (let week = 0; week < weeks; week += 1) {
    const shift = week * 7 * 1440
    for (
      let cursor = addMinutes(body.start, shift);
      cursor <= addMinutes(body.end, shift);
      cursor = addMinutes(cursor, interval)
    ) {
      if (cursor > now && addSlot(store, body.location, cursor, capacity) !== null) count += 1
    }
  }
  return { count }
}

function blockSlot(store: Store, body: Body) {
  const slot = findSlot(store, body.id)
  if (body.blocked === true && occupied(store, slot.id) > 0) fail(409, "O horário já tem pedidos.")
  slot.blocked = body.blocked === true
  return { id: slot.id }
}

function book(store: Store, body: Body, overbook: boolean) {
  const order = findOrder(store, body.orderId)
  const slot = findSlot(store, body.slotId)
  const previous = body.previousSlotId == null ? null : String(body.previousSlotId)
  const reason = text(body.reason)
  if (overbook && reason === "") fail(400, "Informe a justificativa do encaixe.")
  if (reason.length > LAB_MAX_REASON_LENGTH) fail(400, `A justificativa passa de ${LAB_MAX_REASON_LENGTH} caracteres.`)

  if (previous !== order.slotId) fail(409, "A agenda mudou. Atualize a ficha.")
  checkBookable(order, slot)
  if (slot.id === order.slotId) fail(409, "Horário indisponível.")
  if (overbook) {
    if (remaining(store, slot) > 0) fail(409, "Há vaga disponível. Faça o agendamento normal.")
  } else if (remaining(store, slot) <= 0) {
    fail(409, "Horário indisponível.")
  }

  const before = slotOf(store, order)
  order.slotId = slot.id
  order.overbooked = overbook
  order.history.push({
    authorized_name: overbook ? TESTER_NAME : null,
    starts_at: slot.startsAt,
    previous_at: before?.startsAt ?? null,
    created_at: nowIso(),
    reason: overbook ? reason : null,
  })
  if (overbook) addEvent(order, "ENCAIXE_AUTORIZADO")
  order.updatedAt = nowIso()
  return { id: order.id }
}

function changeStatus(store: Store, body: Body) {
  const order = findOrder(store, body.id)
  const action = body.action as LabStatusAction
  const slot = slotOf(store, order)
  if (!["CANCELADO", "AUSENTE", "REALIZADO", "REABERTO"].includes(String(action))) fail(400, "Ação inválida.")
  if ((body.slotId ?? null) !== (order.slotId ?? null)) fail(409, "A situação do pedido mudou.")

  if (action === "REABERTO") {
    if (order.state !== "CANCELADO" && order.state !== "AUSENTE") fail(409, "A situação do pedido mudou.")
  } else {
    if (order.state !== "ABERTO") fail(409, "A situação do pedido mudou.")
    if ((action === "CANCELADO" || action === "AUSENTE") && hasReleased(store, order)) {
      fail(409, "Pedido com laudo liberado não pode ser cancelado nem ficar ausente.")
    }
    if (action !== "CANCELADO" && (slot === null || slot.startsAt > nowInFortaleza())) {
      fail(400, "Aguarde o horário do atendimento.")
    }
  }

  order.state = action === "REABERTO" ? "ABERTO" : action
  addEvent(order, action)
  return { id: order.id }
}

function summary(store: Store) {
  const day = today()
  const onDay = (order: StoredOrder) => slotOf(store, order)?.startsAt.startsWith(day) === true
  const count = (filter: LabReviewFilter) => store.orders.filter((order) => matchesReview(store, order, filter)).length
  return {
    all: store.orders.length,
    waiting: store.orders.filter((order) => order.state === "ABERTO" && order.slotId === null).length,
    scheduled: store.orders.filter((order) => order.state === "ABERTO" && onDay(order)).length,
    visits: store.orders.filter(
      (order) => order.location === "DOMICILIO" && order.state !== "CANCELADO" && onDay(order)
    ).length,
    done: store.orders.filter((order) => order.state === "REALIZADO" && order.updatedAt.slice(0, 10) === day).length,
    missing: count("missing"),
    pending: count("pending"),
    released: count("released"),
    corrected: count("corrected"),
  }
}

function calendar(store: Store, body: Body) {
  const month = text(body.month)
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) fail(400, "Informe o mês no formato AAAA-MM.")
  return store.slots
    .filter((slot) => slot.startsAt.startsWith(month))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .map((slot) => ({
      id: slot.id,
      location: slot.location,
      starts_at: slot.startsAt,
      capacity: slot.capacity,
      blocked: slot.blocked,
      _count: { orders: occupied(store, slot.id) },
    }))
}

function search(store: Store, body: Body) {
  const mode = (text(body.mode) || "all") as LabSearchMode
  const query = normalize(text(body.query))
  const queryDigits = query.replace(/\D/g, "")
  const day = isDay(body.day) ? body.day : null
  const from = isDay(body.from) ? body.from : null
  const to = isDay(body.to) ? body.to : null

  const rows = store.orders
    .map((order) => ({ order, slot: slotOf(store, order) }))
    .filter(({ order, slot }) => {
      if (mode === "agenda" && slot === null) return false
      if (mode === "waiting" && !(order.state === "ABERTO" && slot === null)) return false
      if (query !== "") {
        const byName = normalize(order.name).includes(query)
        const byNumber =
          queryDigits !== "" && queryDigits.length <= 9 && String(order.number) === String(Number(queryDigits))
        if (!byName && !byNumber) return false
      }
      const reference = (mode === "agenda" ? slot?.startsAt : order.createdAt)?.slice(0, 10) ?? ""
      if (day !== null && reference !== day) return false
      if (from !== null && reference < from) return false
      if (to !== null && reference > to) return false
      if (body.location != null && order.location !== body.location) return false
      if (body.state != null && order.state !== body.state) return false
      if (body.result != null && resultOf(store, order) !== body.result) return false
      if (body.review != null && !matchesReview(store, order, body.review as LabReviewFilter)) return false
      return true
    })
    .sort((a, b) =>
      mode === "agenda"
        ? (a.slot?.startsAt ?? "").localeCompare(b.slot?.startsAt ?? "")
        : b.order.createdAt.localeCompare(a.order.createdAt)
    )

  const items = rows.map(({ order, slot }) => ({
    id: order.id,
    number: order.number,
    overbooked: order.overbooked,
    state: order.state,
    location: order.location,
    created_at: order.createdAt,
    scheduled_for: slot?.startsAt ?? null,
    requester: order.requester,
    slot: slot === null ? null : { id: slot.id, starts_at: slot.startsAt },
    patient: { name: order.name },
    documentLabel: order.documentLabel,
    phone: mode === "results" ? null : order.phone,
    hasNotes: order.notes !== null,
    pdfs: store.reports.filter((report) => report.orderId === order.id && report.confirmedAt !== null).length,
    updated_at: order.updatedAt,
    review: reviewOf(store, order),
    result: resultOf(store, order),
    ...(mode === "agenda" ? { address: order.address, exams: examNames(store, order.examIds) } : {}),
  }))
  return paginate(items, body)
}

// --- Laudos -------------------------------------------------------------------

function findReport(store: Store, id: unknown) {
  return store.reports.find((report) => report.id === id) ?? fail(404, "Laudo não encontrado.")
}

function findConfirmedReport(store: Store, id: unknown) {
  const report = findReport(store, id)
  if (report.confirmedAt === null)
    fail(409, "O PDF ainda não foi recebido. Envie o arquivo pela uploadUrl e confirme de novo.")
  return report
}

function newReport(
  store: Store,
  order: StoredOrder,
  base: Partial<StoredReport> & { examIds: string[]; notes: string | null }
) {
  const report: StoredReport = {
    id: uuid(),
    orderId: order.id,
    version: 1,
    replacesId: null,
    correctionReason: null,
    confirmedAt: null,
    loadedDigest: null,
    releasedAt: null,
    releasedName: null,
    supersededAt: null,
    rejectedAt: null,
    rejectionReason: null,
    ...base,
  }
  store.reports.push(report)
  return { id: report.id, uploadUrl: `sandbox://laboratory/reports/${report.id}` }
}

function createReport(store: Store, body: Body) {
  const order = findOrder(store, body.id)
  if (order.state === "CANCELADO" || order.state === "AUSENTE")
    fail(400, "Pedido cancelado ou ausente não aceita laudo.")
  const examIds = Array.isArray(body.exams) ? [...new Set(body.exams.map(String))] : []
  if (examIds.length === 0) fail(400, "Selecione ao menos um exame.")
  if (examIds.some((id) => !order.examIds.includes(id))) fail(400, "Os exames precisam ser do pedido.")
  const covered = new Set(vigentReports(store, order).flatMap((report) => report.examIds))
  if (examIds.some((id) => covered.has(id))) {
    fail(409, "Há um laudo para esses exames. Revise ou retifique a versão existente.")
  }
  return newReport(store, order, { examIds, notes: optional(textLimit(text(body.notes), "A observação")) })
}

function confirmReport(store: Store, body: Body) {
  const report = findReport(store, body.id)
  if (report.confirmedAt !== null) return { id: report.id }
  const file = files.get(report.id)
  if (file === undefined) fail(409, "O PDF ainda não foi recebido. Envie o arquivo pela uploadUrl e confirme de novo.")

  const reject = (message: string): never => {
    files.delete(report.id)
    store.reports = store.reports.filter((item) => item.id !== report.id)
    return fail(400, message)
  }
  if (file.size > LAB_MAX_PDF_BYTES) reject("O PDF passa de 20 MB. Envie um arquivo menor.")
  if (file.type !== "application/pdf") reject("O arquivo enviado não é um PDF válido. Envie o laudo em PDF.")

  report.confirmedAt = nowIso()
  addEvent(findOrder(store, report.orderId), report.replacesId === null ? "LAUDO_CONFIRMADO" : "RETIFICACAO_ANEXADA")
  return { id: report.id }
}

function openReport(store: Store, body: Body) {
  const report = findConfirmedReport(store, body.id)
  const file = files.get(report.id)
  if (file === undefined) {
    fail(409, "O arquivo de teste não está mais disponível (a página foi recarregada). Envie o laudo de novo.")
  }
  let url = objectUrls.get(report.id)
  if (url === undefined) {
    url = URL.createObjectURL(file)
    objectUrls.set(report.id, url)
  }
  addEvent(findOrder(store, report.orderId), "LINK_LAUDO_SOLICITADO")
  return { url }
}

function loadedReport(store: Store, body: Body) {
  const report = findConfirmedReport(store, body.id)
  const digest = text(body.digest)
  if (!/^[0-9a-f]{64}$/.test(digest))
    fail(400, "O digest deve ser um SHA-256 em hexadecimal minúsculo (64 caracteres).")
  report.loadedDigest = digest
  addEvent(findOrder(store, report.orderId), "PDF_CARREGADO")
  return { id: report.id }
}

function ensureReviewable(report: StoredReport) {
  if (report.releasedAt !== null || report.rejectedAt !== null || report.supersededAt !== null) {
    fail(409, "Este laudo já foi revisado. Atualize a ficha.")
  }
}

function releaseReport(store: Store, body: Body) {
  const report = findConfirmedReport(store, body.id)
  if (body.reviewed !== true) fail(400, "Confirme que revisou o laudo.")
  ensureReviewable(report)
  if (report.loadedDigest === null) fail(409, "Abra o PDF desta versão e confira o conteúdo antes de liberar.")
  const order = findOrder(store, report.orderId)
  if (
    report.replacesId === null &&
    store.reports.some(
      (item) =>
        item.id !== report.id &&
        item.orderId === order.id &&
        item.releasedAt !== null &&
        item.supersededAt === null &&
        item.examIds.some((id) => report.examIds.includes(id))
    )
  ) {
    fail(409, "Já existe laudo vigente para este exame. Use a retificação.")
  }

  report.releasedAt = nowIso()
  report.releasedName = TESTER_NAME
  const previous = store.reports.find((item) => item.id === report.replacesId)
  if (previous !== undefined) previous.supersededAt = nowIso()
  addEvent(order, report.replacesId === null ? "LAUDO_LIBERADO" : "LAUDO_RETIFICADO")
  return { id: report.id }
}

function rejectReport(store: Store, body: Body) {
  const report = findConfirmedReport(store, body.id)
  const reason = text(body.reason)
  if (reason === "") fail(400, "Informe a justificativa da devolução.")
  if (reason.length > LAB_MAX_REASON_LENGTH) fail(400, `A justificativa passa de ${LAB_MAX_REASON_LENGTH} caracteres.`)
  ensureReviewable(report)
  report.rejectedAt = nowIso()
  report.rejectionReason = reason
  addEvent(findOrder(store, report.orderId), "LAUDO_DEVOLVIDO")
  return { id: report.id }
}

function correctReport(store: Store, body: Body) {
  const order = findOrder(store, body.id)
  const previous = findConfirmedReport(store, body.previous)
  if (previous.orderId !== order.id || previous.releasedAt === null || previous.supersededAt !== null) {
    fail(409, "Só é possível retificar um laudo liberado e vigente.")
  }
  const reason = text(body.reason)
  if (reason === "") fail(400, "Informe o motivo da retificação.")
  if (reason.length > LAB_MAX_REASON_LENGTH) fail(400, `O motivo passa de ${LAB_MAX_REASON_LENGTH} caracteres.`)
  if (
    store.reports.some(
      (item) => item.replacesId === previous.id && item.rejectedAt === null && item.supersededAt === null
    )
  ) {
    fail(409, "Já existe uma retificação em andamento para este laudo.")
  }
  return newReport(store, order, {
    examIds: previous.examIds,
    notes: optional(textLimit(text(body.notes), "A observação")),
    version: previous.version + 1,
    replacesId: previous.id,
    correctionReason: reason,
  })
}

function listReports(store: Store, body: Body) {
  const order = findOrder(store, body.id)
  return store.reports
    .filter((report) => report.orderId === order.id && report.confirmedAt !== null)
    .sort((a, b) => (b.confirmedAt ?? "").localeCompare(a.confirmedAt ?? ""))
    .map((report) => ({
      id: report.id,
      exam_ids: report.examIds,
      confirmed_at: report.confirmedAt,
      version: report.version,
      replaces_id: report.replacesId,
      notes: report.notes,
      correction_reason: report.correctionReason,
      released_at: report.releasedAt,
      released_name: report.releasedName,
      superseded_at: report.supersededAt,
      rejected_at: report.rejectedAt,
      rejection_reason: report.rejectionReason,
    }))
}

// --- Catálogo -----------------------------------------------------------------

function createCatalogExam(store: Store, body: Body) {
  const name = text(body.name)
  const category = text(body.category)
  if (name === "" || category === "") fail(400, "Informe o nome e a categoria do exame.")
  textLimit(name, "O nome", 200)
  if (store.exams.some((exam) => normalize(exam.name) === normalize(name))) fail(409, "Exame já cadastrado.")
  const exam: StoredExam = { id: uuid(), name, category, global: false, enabled: true }
  store.exams.push(exam)
  return { id: exam.id }
}

function toggleCatalogExam(store: Store, body: Body) {
  const exam = store.exams.find((item) => item.id === body.id) ?? fail(404, "Exame não encontrado.")
  exam.enabled = body.enabled === true
  return { id: exam.id }
}

// --- Estoque ------------------------------------------------------------------

function stockSettings(body: Body) {
  const unit = text(body.unit)
  const shelf = text(body.shelf)
  const minimum = Number(body.minimum)
  if (unit === "" || shelf === "") fail(400, "Informe a unidade e a prateleira.")
  if (!Number.isInteger(minimum) || minimum < 0 || minimum > LAB_MAX_AMOUNT)
    fail(400, "O estoque mínimo deve ser um inteiro de 0 a 1.000.000.")
  return { unit, shelf, minimum }
}

function listStock(store: Store) {
  return store.stock.map((item) => ({
    id: item.id,
    name: item.name,
    protocol_number: item.protocol_number,
    labStock: {
      unit: item.unit,
      shelf: item.shelf,
      minimum: item.minimum,
      lots: store.lots.filter((lot) => lot.item_id === item.id),
    },
  }))
}

function createStockItem(store: Store, body: Body) {
  const name = text(body.name)
  if (name === "") fail(400, "Informe o nome do insumo.")
  textLimit(name, "O nome", 200)
  const settings = stockSettings(body)
  store.seq.stock += 1
  const item: StoredStockItem = { id: uuid(), name, protocol_number: store.seq.stock, ...settings }
  store.stock.push(item)
  return { item_id: item.id, name, protocol_number: item.protocol_number, ...settings }
}

function updateStockItem(store: Store, body: Body) {
  const item = store.stock.find((candidate) => candidate.id === body.id) ?? fail(404, "Insumo não encontrado.")
  Object.assign(item, stockSettings(body))
  return { item_id: item.id }
}

function moveStock(store: Store, body: Body) {
  const item = store.stock.find((candidate) => candidate.id === body.id) ?? fail(404, "Insumo não encontrado.")
  const operation = body.operation
  if (operation !== "ENTRADA" && operation !== "SAIDA") fail(400, "Operação inválida.")
  const code = text(body.code).toUpperCase()
  if (code === "") fail(400, "Informe o lote.")
  const amount = Number(body.amount)
  if (!Number.isInteger(amount) || amount < 1 || amount > LAB_MAX_AMOUNT)
    fail(400, "A quantidade deve ser um inteiro de 1 a 1.000.000.")

  let lot = store.lots.find((candidate) => candidate.item_id === item.id && candidate.code === code)
  if (operation === "ENTRADA") {
    if (!isDay(body.expiry)) fail(400, "Informe a validade do lote.")
    if (body.expiry < today()) fail(400, "Lote vencido. Registre apenas a baixa.")
    if (lot !== undefined && lot.expiry !== body.expiry) fail(409, "A validade difere da do lote já cadastrado.")
    if (lot === undefined) {
      lot = { id: uuid(), item_id: item.id, code, expiry: body.expiry, amount: 0 }
      store.lots.push(lot)
    }
    lot.amount += amount
  } else {
    if (lot === undefined) fail(404, "Lote não encontrado.")
    if (amount > lot.amount) fail(409, "Saldo insuficiente no lote.")
    lot.amount -= amount
  }

  const movement: StoredMovement = {
    id: uuid(),
    item_id: item.id,
    name: item.name,
    lot: code,
    operation,
    amount,
    actor: TESTER_NAME,
    destination: optional(body.destination),
    note: optional(textLimit(text(body.note), "A observação")),
    created_at: nowIso(),
  }
  store.movements.push(movement)
  return { id: movement.id }
}

function stockHistory(store: Store, body: Body) {
  const from = isDay(body.from) ? body.from : null
  const to = isDay(body.to) ? body.to : null
  const rows = store.movements
    .filter((movement) => (body.item == null ? true : movement.item_id === body.item))
    .filter((movement) => (from === null ? true : movement.created_at.slice(0, 10) >= from))
    .filter((movement) => (to === null ? true : movement.created_at.slice(0, 10) <= to))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
  return paginate(rows, body)
}

// --- Equipamentos -------------------------------------------------------------

const assetOf = (store: Store, id: unknown) =>
  store.assets.find((asset) => asset.id === id) ?? fail(404, "Equipamento não encontrado.")

function listAssets(store: Store) {
  return store.assets.map((asset) => ({
    id: asset.id,
    code: asset.code,
    name: asset.name,
    sector: asset.sector,
    supplies: asset.supplies.map((item_id) => ({ item_id })),
    services: [...asset.services].sort((a, b) => b.started.localeCompare(a.started)),
  }))
}

function createAsset(store: Store, body: Body) {
  const name = text(body.name)
  const sector = text(body.sector)
  const code = text(body.code).toUpperCase()
  if (name === "" || sector === "" || code === "") fail(400, "Informe o nome, o setor e o código do equipamento.")
  if (store.assets.some((asset) => asset.code === code)) fail(409, "Já existe um equipamento com este código.")
  const asset: StoredAsset = { id: uuid(), code, name, sector, supplies: [], services: [] }
  store.assets.push(asset)
  return { id: asset.id, code, name, sector }
}

function linkSupply(store: Store, body: Body) {
  const asset = assetOf(store, body.id)
  if (!store.stock.some((item) => item.id === body.itemId)) fail(404, "Insumo não encontrado.")
  const itemId = String(body.itemId)
  asset.supplies =
    body.linked === true ? [...new Set([...asset.supplies, itemId])] : asset.supplies.filter((id) => id !== itemId)
  return { id: asset.id }
}

function startRepair(store: Store, body: Body) {
  const asset = assetOf(store, body.id)
  const owner = text(body.owner)
  const notes = text(body.notes)
  if (owner === "" || notes === "") fail(400, "Informe o responsável e o motivo da manutenção.")
  if (!isSlotTime(body.started)) fail(400, "Informe o início no formato AAAA-MM-DDTHH:mm.")
  if (body.started > nowInFortaleza()) fail(400, "O início da manutenção precisa estar no passado.")
  if (asset.services.some((service) => service.finished === null)) fail(409, "O equipamento já está em manutenção.")
  const service: StoredService = {
    id: uuid(),
    asset_id: asset.id,
    actor: TESTER_NAME,
    owner,
    notes,
    started: body.started,
    expected: isSlotTime(body.expected) ? body.expected : null,
    finished: null,
    finished_by: null,
  }
  asset.services.push(service)
  return { id: service.id }
}

function finishRepair(store: Store, body: Body) {
  for (const asset of store.assets) {
    const service = asset.services.find((item) => item.id === body.id)
    if (service === undefined) continue
    if (service.finished !== null) fail(409, "A manutenção já foi encerrada.")
    service.finished = nowInFortaleza()
    service.finished_by = TESTER_NAME
    return { id: service.id }
  }
  return fail(404, "Manutenção não encontrada.")
}

// ---------------------------------------------------------------------------
// Roteador (espelha as rotas de `/laboratory/*`)
// ---------------------------------------------------------------------------

/** Responde uma rota de `/laboratory/*` com os dados locais. Nada sai do navegador. */
export function laboratorySandboxCall(path: string, options: RequestOptions = {}): unknown {
  const store = load()
  const url = new URL(path, "http://sandbox.local")
  const [, area, sub] = url.pathname.split("/").filter(Boolean)
  const method = options.method ?? "GET"
  const params = url.searchParams
  const get = method === "GET"
  const body = () => bodyOf(options)

  const result = ((): unknown => {
    if (area === "doctors" && get) return store.doctors
    if (area === "exams" && get) {
      return store.exams.filter((exam) => exam.enabled).map(({ id, name, category }) => ({ id, name, category }))
    }
    if (area === "orders") {
      if (method === "POST" && sub === undefined) return createOrder(store, body())
      if (get && sub === undefined) return listOrders(store, params)
      if (get && sub !== undefined) return orderDetail(store, findOrder(store, sub))
    }
    if (area === "notes" && method === "POST") return saveNotes(store, body())
    if (area === "selection" && method === "POST") return saveSelection(store, body())
    if (area === "slots") {
      if (get) return listSlots(store)
      if (method === "POST") return createSlot(store, body())
    }
    if (area === "schedule" && method === "POST") return createSchedule(store, body())
    if (area === "block" && method === "POST") return blockSlot(store, body())
    if (area === "bookings" && method === "POST") return book(store, body(), false)
    if (area === "overbook" && method === "POST") return book(store, body(), true)
    if (area === "status" && method === "POST") return changeStatus(store, body())
    if (area === "summary" && get) return summary(store)
    if (area === "calendar" && method === "POST") return calendar(store, body())
    if (area === "search" && method === "POST") return search(store, body())

    if (area === "reports" && method === "POST") {
      if (sub === undefined) return createReport(store, body())
      if (sub === "confirm") return confirmReport(store, body())
      if (sub === "open") return openReport(store, body())
      if (sub === "loaded") return loadedReport(store, body())
      if (sub === "release") return releaseReport(store, body())
      if (sub === "reject") return rejectReport(store, body())
      if (sub === "correct") return correctReport(store, body())
      if (sub === "list") return listReports(store, body())
    }

    if (area === "catalog") {
      if (get)
        return store.exams.map(({ id, name, category, global, enabled }) => ({ id, name, category, global, enabled }))
      if (method === "POST" && sub === undefined) return createCatalogExam(store, body())
      if (method === "POST" && sub === "toggle") return toggleCatalogExam(store, body())
    }

    if (area === "stock") {
      if (get) return listStock(store)
      if (method === "POST" && sub === undefined) return updateStockItem(store, body())
      if (method === "POST" && sub === "new") return createStockItem(store, body())
      if (method === "POST" && sub === "move") return moveStock(store, body())
      if (method === "POST" && sub === "history") return stockHistory(store, body())
    }

    if (area === "assets") {
      if (get) return listAssets(store)
      if (method === "POST" && sub === undefined) return createAsset(store, body())
      if (method === "POST" && sub === "supply") return linkSupply(store, body())
      if (method === "POST" && sub === "repair") return startRepair(store, body())
      if (method === "POST" && sub === "return") return finishRepair(store, body())
    }

    return fail(404, "Rota não encontrada.")
  })()

  if (!get) persist(store)
  // Cópia profunda: o chamador (React Query) não pode alterar o que está no armazenamento.
  return structuredClone(result)
}
