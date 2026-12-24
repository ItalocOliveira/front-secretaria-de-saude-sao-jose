/**
 * Modo de teste do módulo de Vacinação infantil.
 *
 * Enquanto o módulo não é lançado, só o `TESTER` o acessa (comunicado 2026-12-17-cargo-tester-acesso-vacinacao) e
 * precisa de liberdade total para testar. Para isso, **nada do que ele faz em `/vaccination/*` chega à API**: todas as
 * rotas do módulo são respondidas aqui, a partir de um armazenamento temporário do navegador (`sessionStorage`). Cadastrar,
 * agendar, aplicar, corrigir e até abrir a ficha de uma criança (que na API grava auditoria) ficam só nesta aba, e **somem quando a sessão acaba** (fechar a aba, sair ou expirar o login).
 *
 * - O contrato de resposta é o mesmo da API (`api/docs/CONTRATO_VACINACAO.md`), em camelCase — `camelize` do cliente é
 *   idempotente. Os corpos de envio chegam em `snake_case`, como na API.
 * - **CPF e CNS da criança nunca são gravados**: são validados e descartados (dado de saúde não vai para storage).
 * - No lançamento, tire os cargos de `VACCINATION_SANDBOX_ROLES` (`@/lib/permissions`) e o módulo volta a falar com a API.
 */

import { stripAccents } from "@/lib/names"
import { ApiError, type RequestOptions } from "@/api/client"
import type { VaccinationNotificationsDto } from "@/api/notifications"
import { VACCINATION_SANDBOX_ROLES } from "@/lib/permissions"
import { decodeToken, getToken } from "@/lib/session"
import { TENANT_SLUG } from "@/lib/tenant"
import { isValidCpf } from "@/lib/utils"
import { ageLabel, completedMonths, todayInFortaleza } from "@/lib/vaccination"

const STORAGE_PREFIX = "sjr.vaccination.sandbox.v1"
const TESTER_NAME = "Tester (modo de teste)"
const MAX_CHILD_AGE_MONTHS = 24
const MAX_WINDOW_DAYS = 1000

// ---------------------------------------------------------------------------
// Tipos do armazenamento
// ---------------------------------------------------------------------------

type ChildStatus = "EM_ACOMPANHAMENTO" | "CONCLUIDO" | "INATIVO"
type Situation = "APLICADA" | "AGUARDANDO_AGENDAMENTO" | "ATRASADA" | "PENDENTE"
type HistoryAction = "AGENDADA" | "REAGENDADA" | "AGENDAMENTO_CANCELADO" | "APLICADA" | "APLICACAO_CORRIGIDA"

type StoredVaccine = { id: string; code: string; name: string; active: boolean; createdAt: string; updatedAt: string }

type StoredEntry = {
  id: string
  templateCode: string | null
  vaccineId: string
  doseLabel: string
  recommendedAgeMonths: number
  minAgeDays: number | null
  maxAgeDays: number | null
  notes: string | null
  countsForCompletion: boolean
  active: boolean
}

type StoredChild = {
  id: string
  name: string
  birthDate: string
  guardianName: string
  guardianPhone: string
  hasAllergy: boolean
  allergyDescription: string | null
  notes: string | null
  status: ChildStatus
  concludedAt: string | null
  statusReason: string | null
}

type StoredDose = {
  id: string
  childId: string
  entryId: string
  vaccineCode: string
  vaccineName: string
  doseLabel: string
  recommendedAgeMonths: number
  minAgeDays: number | null
  maxAgeDays: number | null
  countsForCompletion: boolean
  scheduledDate: string | null
  scheduledTime: string | null
  appliedAt: string | null
  professionalId: string | null
  notes: string | null
}

type StoredHistory = {
  id: string
  doseId: string
  action: HistoryAction
  previousDate: string | null
  previousTime: string | null
  newDate: string | null
  newTime: string | null
  reason: string | null
  userName: string
  createdAt: string
}

type StoredNote = { id: string; childId: string; text: string; userName: string; createdAt: string }
type StoredProfessional = { id: string; name: string; active: boolean; createdAt: string; updatedAt: string }

type Store = {
  version: 1
  /** Login a que os dados pertencem (`id:exp` do token): outro login começa do zero. */
  session: string
  vaccines: StoredVaccine[]
  entries: StoredEntry[]
  children: StoredChild[]
  doses: StoredDose[]
  history: StoredHistory[]
  notes: StoredNote[]
  professionals: StoredProfessional[]
}

type Body = Record<string, unknown>

// ---------------------------------------------------------------------------
// Padrão PNI (rascunho do comunicado): 28 doses de 0 a 15 meses
// ---------------------------------------------------------------------------

type TemplateRow = {
  months: number
  code: string
  name: string
  label: string
  counts: boolean
  minDays: number | null
  maxDays: number | null
}

const row = (
  months: number,
  code: string,
  name: string,
  label: string,
  counts = true,
  minDays: number | null = null,
  maxDays: number | null = null
): TemplateRow => ({ months, code, name, label, counts, minDays, maxDays })

const TEMPLATE: readonly TemplateRow[] = [
  row(0, "BCG", "BCG", "Dose única"),
  row(0, "HEPATITE_B", "Hepatite B", "Dose única"),
  row(2, "PENTA", "Penta", "1ª dose"),
  row(2, "VIP", "VIP", "1ª dose"),
  row(2, "ROTAVIRUS", "Rotavírus", "1ª dose", true, 45, 105),
  row(2, "PNEUMO_10V", "Pneumocócica 10v", "1ª dose"),
  row(3, "MENINGO_C", "Meningocócica C", "1ª dose"),
  row(4, "PENTA", "Penta", "2ª dose"),
  row(4, "VIP", "VIP", "2ª dose"),
  row(4, "ROTAVIRUS", "Rotavírus", "2ª dose", true, 105, 239),
  row(4, "PNEUMO_10V", "Pneumocócica 10v", "2ª dose"),
  row(5, "MENINGO_C", "Meningocócica C", "2ª dose"),
  row(6, "PENTA", "Penta", "3ª dose"),
  row(6, "VIP", "VIP", "3ª dose"),
  row(6, "COVID_19", "Covid-19", "1ª dose", false),
  row(6, "INFLUENZA", "Influenza", "1ª dose", false),
  row(7, "COVID_19", "Covid-19", "2ª dose", false),
  row(7, "INFLUENZA", "Influenza", "2ª dose", false),
  row(9, "FEBRE_AMARELA", "Febre amarela", "Dose única"),
  row(9, "COVID_19", "Covid-19", "3ª dose", false),
  row(12, "PNEUMO_10V", "Pneumocócica 10v", "Reforço"),
  row(12, "MENINGO_ACWY", "Meningocócica ACWY", "Reforço"),
  row(12, "TRIPLICE_VIRAL", "Tríplice viral", "1ª dose"),
  row(15, "TRIPLICE_VIRAL", "Tríplice viral", "2ª dose"),
  row(15, "HEPATITE_A", "Hepatite A", "Dose única"),
  row(15, "DTP", "DTP", "1º reforço"),
  row(15, "VIP", "VIP", "Reforço"),
  row(15, "VARICELA", "Varicela", "1ª dose"),
]

const templateCode = (item: TemplateRow) =>
  `${item.code}_${normalize(item.label)
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .toUpperCase()}`

// ---------------------------------------------------------------------------
// Datas e textos
// ---------------------------------------------------------------------------

const today = todayInFortaleza
const nowIso = () => new Date().toISOString()
const uuid = () => crypto.randomUUID()

function addDays(day: string, amount: number) {
  const [y, m, d] = day.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d + amount)).toISOString().slice(0, 10)
}

function addMonths(day: string, amount: number) {
  const [y, m, d] = day.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1 + amount, 1))
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()
  date.setUTCDate(Math.min(d, last))
  return date.toISOString().slice(0, 10)
}

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)
}

const isDay = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
const isTime = (value: unknown): value is string => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
const squash = (value: string) => value.trim().replace(/\s+/g, " ")

function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
}

const text = (value: unknown) => (typeof value === "string" ? value : "")
const digits = (value: unknown) => text(value).replace(/\D/g, "")

function fail(status: number, message: string): never {
  throw new ApiError(status, message)
}

// ---------------------------------------------------------------------------
// Armazenamento
// ---------------------------------------------------------------------------

const storageKey = () => `${STORAGE_PREFIX}.${TENANT_SLUG ?? "local"}`

let cache: Store | null = null

/** Identifica o login atual; muda a cada novo login, então os dados do login anterior nunca reaparecem. */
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

/** Apaga o que o tester fez e volta aos dados de exemplo. */
export function resetVaccinationSandbox() {
  cache = buildSeed()
  persist(cache)
}

/** `true` quando o cargo da sessão só trabalha no armazenamento local (nada vai para a API). */
export function isVaccinationSandbox() {
  const token = getToken()
  const claims = token === null ? null : decodeToken(token)
  return claims !== null && VACCINATION_SANDBOX_ROLES.includes(claims.role)
}

// ---------------------------------------------------------------------------
// Regras de domínio
// ---------------------------------------------------------------------------

function situationOf(dose: StoredDose): Situation {
  if (dose.appliedAt !== null) return "APLICADA"
  if (dose.scheduledDate === null) return "AGUARDANDO_AGENDAMENTO"
  return dose.scheduledDate < today() ? "ATRASADA" : "PENDENTE"
}

function createChildRecord(store: Store, data: Omit<StoredChild, "id" | "status" | "concludedAt" | "statusReason">) {
  const child: StoredChild = { id: uuid(), status: "EM_ACOMPANHAMENTO", concludedAt: null, statusReason: null, ...data }
  store.children.push(child)
  // As doses nascem do calendário ativo do município naquele momento; mudar o calendário depois não mexe nelas.
  for (const entry of store.entries) {
    const vaccine = store.vaccines.find((item) => item.id === entry.vaccineId)
    if (!entry.active || vaccine === undefined || !vaccine.active) continue
    store.doses.push({
      id: uuid(),
      childId: child.id,
      entryId: entry.id,
      vaccineCode: vaccine.code,
      vaccineName: vaccine.name,
      doseLabel: entry.doseLabel,
      recommendedAgeMonths: entry.recommendedAgeMonths,
      minAgeDays: entry.minAgeDays,
      maxAgeDays: entry.maxAgeDays,
      countsForCompletion: entry.countsForCompletion,
      scheduledDate: null,
      scheduledTime: null,
      appliedAt: null,
      professionalId: null,
      notes: null,
    })
  }
  return child
}

const dosesOf = (store: Store, child: StoredChild) => store.doses.filter((dose) => dose.childId === child.id)

/** `counts_for_completion` vale também para quem já está cadastrado: lê da entrada do calendário, se ainda existir. */
function countsFor(store: Store, dose: StoredDose) {
  return store.entries.find((entry) => entry.id === dose.entryId)?.countsForCompletion ?? dose.countsForCompletion
}

function conclusionPending(store: Store, child: StoredChild) {
  if (child.status !== "EM_ACOMPANHAMENTO") return false
  const required = dosesOf(store, child).filter((dose) => countsFor(store, dose))
  return required.length > 0 && required.every((dose) => dose.appliedAt !== null)
}

function ageWindowWarning(dose: StoredDose, child: StoredChild) {
  if (dose.appliedAt === null) return null
  const days = daysBetween(child.birthDate, dose.appliedAt)
  if (dose.minAgeDays !== null && days < dose.minAgeDays) return "ANTES_DA_JANELA"
  if (dose.maxAgeDays !== null && days > dose.maxAgeDays) return "DEPOIS_DA_JANELA"
  return null
}

function professionalOf(store: Store, dose: StoredDose) {
  const professional = store.professionals.find((item) => item.id === dose.professionalId)
  return professional === undefined ? null : { id: professional.id, name: professional.name }
}

function toDose(store: Store, dose: StoredDose, child: StoredChild) {
  return {
    id: dose.id,
    vaccine: { code: dose.vaccineCode, name: dose.vaccineName },
    doseLabel: dose.doseLabel,
    recommendedAgeMonths: dose.recommendedAgeMonths,
    recommendedDate: addMonths(child.birthDate, dose.recommendedAgeMonths),
    scheduledDate: dose.scheduledDate,
    scheduledTime: dose.scheduledTime,
    appliedAt: dose.appliedAt,
    professional: professionalOf(store, dose),
    situation: situationOf(dose),
    countsForCompletion: countsFor(store, dose),
    notes: dose.notes,
    ageWindowWarning: ageWindowWarning(dose, child),
  }
}

function toChild(store: Store, child: StoredChild) {
  const firstApplied = dosesOf(store, child)
    .flatMap((dose) => (dose.appliedAt === null ? [] : [dose.appliedAt]))
    .sort()[0]
  return {
    id: child.id,
    name: child.name,
    birthDate: child.birthDate,
    guardianName: child.guardianName,
    guardianPhone: child.guardianPhone,
    hasAllergy: child.hasAllergy,
    allergyDescription: child.hasAllergy ? child.allergyDescription : null,
    notes: child.notes,
    status: child.status,
    startedAt: firstApplied ?? null,
    concludedAt: child.concludedAt,
    statusReason: child.statusReason,
    ageExceeded: completedMonths(child.birthDate) > MAX_CHILD_AGE_MONTHS,
    conclusionPending: conclusionPending(store, child),
  }
}

function indicators(store: Store, child: StoredChild) {
  const doses = dosesOf(store, child)
  const count = (situation: Situation) => doses.filter((dose) => situationOf(dose) === situation).length
  const applied = count("APLICADA")
  return {
    total: doses.length,
    aplicadas: applied,
    pendentes: count("PENDENTE"),
    atrasadas: count("ATRASADA"),
    aguardandoAgendamento: count("AGUARDANDO_AGENDAMENTO"),
    progressPercent: doses.length === 0 ? 0 : Math.round((applied / doses.length) * 1000) / 10,
  }
}

function detail(store: Store, child: StoredChild) {
  return {
    child: toChild(store, child),
    doses: dosesOf(store, child)
      .sort((a, b) => a.recommendedAgeMonths - b.recommendedAgeMonths || a.vaccineName.localeCompare(b.vaccineName))
      .map((dose) => toDose(store, dose, child)),
    indicators: indicators(store, child),
    outsidePlanNotes: store.notes
      .filter((note) => note.childId === child.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(({ id, text: body, userName, createdAt }) => ({ id, text: body, userName, createdAt })),
  }
}

function nextDoseOf(store: Store, child: StoredChild) {
  const open = dosesOf(store, child).filter((dose) => dose.appliedAt === null)
  if (open.length === 0) return null
  const scheduled = open
    .filter((dose) => dose.scheduledDate !== null)
    .sort((a, b) => (a.scheduledDate ?? "").localeCompare(b.scheduledDate ?? ""))
  const next = scheduled[0] ?? [...open].sort((a, b) => a.recommendedAgeMonths - b.recommendedAgeMonths)[0]
  return { id: next.id, vaccine: next.vaccineName, scheduledDate: next.scheduledDate, situation: situationOf(next) }
}

function addHistory(
  store: Store,
  dose: StoredDose,
  action: HistoryAction,
  change: {
    previousDate?: string | null
    previousTime?: string | null
    newDate?: string | null
    newTime?: string | null
  },
  reason: string | null = null
) {
  store.history.push({
    id: uuid(),
    doseId: dose.id,
    action,
    previousDate: change.previousDate ?? null,
    previousTime: change.previousTime ?? null,
    newDate: change.newDate ?? null,
    newTime: change.newTime ?? null,
    reason,
    userName: TESTER_NAME,
    createdAt: nowIso(),
  })
}

function paginate<T>(list: T[], params: URLSearchParams) {
  const pageSize = Math.min(Math.max(Number.parseInt(params.get("pageSize") ?? "50", 10) || 50, 1), 100)
  const page = Math.max(Number.parseInt(params.get("page") ?? "1", 10) || 1, 1)
  return {
    data: list.slice((page - 1) * pageSize, page * pageSize),
    pagination: { page, pageSize, total: list.length, totalPages: Math.max(Math.ceil(list.length / pageSize), 1) },
  }
}

// ---------------------------------------------------------------------------
// Dados de exemplo
// ---------------------------------------------------------------------------

function buildSeed(): Store {
  const stamp = nowIso()
  const store: Store = {
    version: 1,
    session: sessionMark(),
    vaccines: [],
    entries: [],
    children: [],
    doses: [],
    history: [],
    notes: [],
    professionals: [],
  }

  for (const item of TEMPLATE) {
    let vaccine = store.vaccines.find((entry) => entry.code === item.code)
    if (vaccine === undefined) {
      vaccine = { id: uuid(), code: item.code, name: item.name, active: true, createdAt: stamp, updatedAt: stamp }
      store.vaccines.push(vaccine)
    }
    store.entries.push({
      id: uuid(),
      templateCode: templateCode(item),
      vaccineId: vaccine.id,
      doseLabel: item.label,
      recommendedAgeMonths: item.months,
      minAgeDays: item.minDays,
      maxAgeDays: item.maxDays,
      notes: null,
      countsForCompletion: item.counts,
      active: true,
    })
  }

  const professionals = ["MARIA SANTOS", "JOÃO SILVA", "ANA PAULA REIS"].map((name) => ({
    id: uuid(),
    name,
    active: true,
    createdAt: stamp,
    updatedAt: stamp,
  }))
  professionals.push({
    id: uuid(),
    name: "CARLOS ANTIGO (DESLIGADO)",
    active: false,
    createdAt: stamp,
    updatedAt: stamp,
  })
  store.professionals.push(...professionals)

  const now = today()
  const add = (data: Partial<StoredChild> & { name: string; guardianName: string }, months: number) =>
    createChildRecord(store, {
      guardianPhone: "83999990000",
      hasAllergy: false,
      allergyDescription: null,
      notes: null,
      ...data,
      birthDate: addMonths(now, -months),
    })

  /** Aplica o que já passou da idade e agenda o que está na vez (atrasada, hoje, futura). */
  const progress = (child: StoredChild, months: number) => {
    let pick = 0
    const offsets = [-4, 0, 3, null]
    for (const dose of dosesOf(store, child).sort((a, b) => a.recommendedAgeMonths - b.recommendedAgeMonths)) {
      if (dose.recommendedAgeMonths < months - 1) {
        const day = addDays(addMonths(child.birthDate, dose.recommendedAgeMonths), 1)
        dose.appliedAt = day > now ? now : day
        dose.professionalId = professionals[pick++ % 3].id
      } else if (dose.recommendedAgeMonths <= months + 1) {
        const offset = offsets[pick++ % offsets.length]
        if (offset !== null) {
          dose.scheduledDate = addDays(now, offset)
          dose.scheduledTime = offset === 0 ? "09:30" : null
        }
      }
    }
  }

  const ana = add(
    {
      name: "ANA CLARA SOUZA",
      guardianName: "MARIA SOUZA",
      hasAllergy: true,
      allergyDescription: "Alergia a proteína do leite de vaca",
    },
    5
  )
  progress(ana, 5)
  progress(add({ name: "BENICIO ALMEIDA", guardianName: "JULIANA ALMEIDA", guardianPhone: "83988887777" }, 3), 3)
  add({ name: "FRANCISCO NETO", guardianName: "LUCIANA NETO", guardianPhone: "83944443333" }, 0)

  // Todas as doses obrigatórias aplicadas, sem concluir: mostra o aviso de conclusão.
  const almost = add({ name: "GAEL RODRIGUES", guardianName: "FERNANDA RODRIGUES", guardianPhone: "83933332222" }, 16)
  for (const dose of dosesOf(store, almost)) {
    if (dose.countsForCompletion) {
      dose.appliedAt = addDays(addMonths(almost.birthDate, dose.recommendedAgeMonths), 2)
      dose.professionalId = professionals[0].id
    }
  }

  const inactive = add({ name: "IGOR TEIXEIRA", guardianName: "SANDRA TEIXEIRA", guardianPhone: "83911110000" }, 4)
  inactive.status = "INATIVO"
  inactive.statusReason = "Família mudou de município."

  return store
}

// ---------------------------------------------------------------------------
// Crianças
// ---------------------------------------------------------------------------

function listChildren(store: Store, params: URLSearchParams) {
  const status = params.get("status") ?? "EM_ACOMPANHAMENTO"
  const search = normalize(params.get("search") ?? "")
  const situation = params.get("situation")
  const nextFrom = params.get("nextFrom")
  const nextTo = params.get("nextTo")
  for (const value of [nextFrom, nextTo]) {
    if (value !== null && !isDay(value)) fail(400, "Data inválida (use YYYY-MM-DD).")
  }
  if (situation !== null && !["ATRASADA", "PENDENTE", "AGUARDANDO_AGENDAMENTO"].includes(situation)) {
    fail(400, "situation inválida.")
  }

  const [minAge, maxAge] = ["minAgeMonths", "maxAgeMonths"].map((name) => {
    const raw = params.get(name)
    if (raw === null) return null
    const months = Number(raw)
    if (raw === "" || !Number.isInteger(months) || months < 0 || months > MAX_CHILD_AGE_MONTHS) {
      fail(400, `${name} inválido.`)
    }
    return months
  })
  if (minAge !== null && maxAge !== null && minAge > maxAge) {
    fail(400, '"minAgeMonths" deve ser menor ou igual a "maxAgeMonths".')
  }

  const items = store.children
    .filter((child) => child.status === status)
    .filter((child) => {
      const months = completedMonths(child.birthDate)
      return (minAge === null || months >= minAge) && (maxAge === null || months <= maxAge)
    })
    .filter(
      (child) =>
        search === "" || normalize(child.name).includes(search) || normalize(child.guardianName).includes(search)
    )
    .filter((child) => {
      const open = dosesOf(store, child).filter((dose) => dose.appliedAt === null)
      return open.some(
        (dose) =>
          (situation === null || situationOf(dose) === situation) &&
          (nextFrom === null || (dose.scheduledDate !== null && dose.scheduledDate >= nextFrom)) &&
          (nextTo === null || (dose.scheduledDate !== null && dose.scheduledDate <= nextTo))
      )
    })
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((child) => ({
      ...toChild(store, child),
      ageLabel: ageLabel(child.birthDate),
      nextDose: nextDoseOf(store, child),
    }))

  return paginate(items, params)
}

/** Valida o corpo de `POST`/`PATCH /children`; devolve a mensagem do `400`. */
function validateChild(body: Body, creating: boolean, current?: StoredChild) {
  if ((creating || body.name !== undefined) && squash(text(body.name)) === "") fail(400, "name é obrigatório.")
  if ((creating || body.guardian_name !== undefined) && squash(text(body.guardian_name)) === "") {
    fail(400, "guardian_name é obrigatório.")
  }
  if (creating || body.guardian_phone !== undefined) {
    const phone = digits(body.guardian_phone)
    if (phone.length < 10 || phone.length > 11) fail(400, "guardian_phone deve ter DDD + número (10 ou 11 dígitos).")
  }
  if (creating || body.birth_date !== undefined) {
    if (!isDay(body.birth_date)) fail(400, "birth_date deve estar no formato YYYY-MM-DD.")
    if (body.birth_date > today()) fail(400, "A data de nascimento não pode ser futura.")
    if (completedMonths(body.birth_date) > MAX_CHILD_AGE_MONTHS) {
      fail(400, "Criança com mais de 24 meses não pode ser cadastrada neste módulo.")
    }
  }
  const hasAllergy = body.has_allergy ?? current?.hasAllergy
  if (creating && typeof body.has_allergy !== "boolean") fail(400, "has_allergy é obrigatório.")
  if (hasAllergy === true) {
    const description =
      body.allergy_description === undefined ? current?.allergyDescription : text(body.allergy_description)
    if (squash(description ?? "") === "") fail(400, "allergy_description é obrigatório quando has_allergy é true.")
  }
}

function createChild(store: Store, body: Body) {
  validateChild(body, true)
  // CPF/CNS: validados e descartados — dado de saúde não vai para o storage do navegador.
  const cpf = digits(body.cpf)
  const cns = digits(body.cns)
  if (cpf !== "" && !isValidCpf(cpf)) fail(400, "CPF inválido.")
  if (cns !== "" && cns.length !== 15) fail(400, "CNS deve ter 15 dígitos.")

  const child = createChildRecord(store, {
    name: stripAccents(squash(text(body.name))),
    birthDate: text(body.birth_date),
    guardianName: stripAccents(squash(text(body.guardian_name))),
    guardianPhone: digits(body.guardian_phone),
    hasAllergy: body.has_allergy === true,
    allergyDescription: body.has_allergy === true ? squash(text(body.allergy_description)) : null,
    notes: squash(text(body.notes)) === "" ? null : squash(text(body.notes)),
  })
  return detail(store, child)
}

function updateChild(store: Store, child: StoredChild, body: Body) {
  const fields = [
    "name",
    "birth_date",
    "guardian_name",
    "guardian_phone",
    "has_allergy",
    "allergy_description",
    "notes",
  ]
  if (!fields.some((field) => body[field] !== undefined)) fail(400, "Informe ao menos um campo para alterar.")
  validateChild(body, false, child)

  if (body.birth_date !== undefined) {
    const birth = text(body.birth_date)
    if (dosesOf(store, child).some((dose) => dose.appliedAt !== null && dose.appliedAt < birth)) {
      fail(400, "O nascimento não pode ficar depois de uma aplicação já registrada.")
    }
    child.birthDate = birth
  }
  if (body.name !== undefined) child.name = stripAccents(squash(text(body.name)))
  if (body.guardian_name !== undefined) child.guardianName = stripAccents(squash(text(body.guardian_name)))
  if (body.guardian_phone !== undefined) child.guardianPhone = digits(body.guardian_phone)
  if (body.has_allergy !== undefined) {
    child.hasAllergy = body.has_allergy === true
    child.allergyDescription = child.hasAllergy
      ? squash(text(body.allergy_description ?? child.allergyDescription))
      : null
  } else if (body.allergy_description !== undefined && child.hasAllergy) {
    child.allergyDescription = squash(text(body.allergy_description))
  }
  if (body.notes !== undefined) child.notes = squash(text(body.notes)) === "" ? null : squash(text(body.notes))
  return detail(store, child)
}

function reasonOf(body: Body) {
  const reason = squash(text(body.reason))
  if (reason === "") fail(400, "reason é obrigatório.")
  if (reason.length > 500) fail(400, "reason aceita no máximo 500 caracteres.")
  return reason
}

function setChildStatus(store: Store, child: StoredChild, action: "deactivate" | "reactivate", body: Body) {
  const reason = reasonOf(body)
  if (action === "deactivate") {
    if (child.status !== "EM_ACOMPANHAMENTO") fail(409, "Só é possível inativar uma criança em acompanhamento.")
    child.status = "INATIVO"
  } else {
    if (child.status === "EM_ACOMPANHAMENTO") fail(409, "A criança já está em acompanhamento.")
    child.status = "EM_ACOMPANHAMENTO"
    child.concludedAt = null
  }
  child.statusReason = reason
  return detail(store, child)
}

function concludeChild(store: Store, child: StoredChild, body: Body) {
  if (child.status === "CONCLUIDO") fail(409, "O acompanhamento já está concluído.")
  if (child.status === "INATIVO") fail(409, "Reative a criança antes de concluir.")
  if (!conclusionPending(store, child)) fail(409, "Ainda há dose obrigatória sem aplicação.")
  const notes = squash(text(body.notes))
  if (notes.length > 500) fail(400, "notes aceita no máximo 500 caracteres.")
  child.status = "CONCLUIDO"
  child.concludedAt = nowIso()
  child.statusReason = notes === "" ? null : notes
  return detail(store, child)
}

function addNote(store: Store, child: StoredChild, body: Body) {
  const value = text(body.text).trim()
  if (value === "") fail(400, "text é obrigatório.")
  if (value.length > 1000) fail(400, "text aceita no máximo 1000 caracteres.")
  const note: StoredNote = { id: uuid(), childId: child.id, text: value, userName: TESTER_NAME, createdAt: nowIso() }
  store.notes.push(note)
  const { id, text: body2, userName, createdAt } = note
  return { id, text: body2, userName, createdAt }
}

// ---------------------------------------------------------------------------
// Doses
// ---------------------------------------------------------------------------

function mutableChildOf(store: Store, dose: StoredDose) {
  const child = store.children.find((item) => item.id === dose.childId)
  if (child === undefined) fail(404, "Criança não encontrada.")
  if (child.status !== "EM_ACOMPANHAMENTO") fail(409, "Reative a criança para alterar as doses.")
  return child
}

function doseResult(store: Store, dose: StoredDose, child: StoredChild) {
  return { ...detail(store, child), dose: toDose(store, dose, child) }
}

function scheduleDose(store: Store, dose: StoredDose, body: Body) {
  const child = mutableChildOf(store, dose)
  if (dose.appliedAt !== null) fail(409, "Dose já aplicada não pode ser agendada.")
  if (!isDay(body.scheduled_date)) fail(400, "scheduled_date deve estar no formato YYYY-MM-DD.")
  if (body.scheduled_date < today()) fail(400, "A data do agendamento não pode ser passada.")
  const time = body.scheduled_time ?? null
  if (time !== null && !isTime(time)) fail(400, "scheduled_time deve estar no formato HH:mm.")
  if (dose.scheduledDate === body.scheduled_date && dose.scheduledTime === time) {
    fail(400, "A dose já está agendada para esta data e horário.")
  }

  const rescheduling = dose.scheduledDate !== null
  addHistory(store, dose, rescheduling ? "REAGENDADA" : "AGENDADA", {
    previousDate: dose.scheduledDate,
    previousTime: dose.scheduledTime,
    newDate: body.scheduled_date,
    newTime: time,
  })
  dose.scheduledDate = body.scheduled_date
  dose.scheduledTime = time
  return doseResult(store, dose, child)
}

function cancelSchedule(store: Store, dose: StoredDose) {
  const child = mutableChildOf(store, dose)
  if (dose.appliedAt !== null) fail(409, "Dose já aplicada não tem agendamento.")
  if (dose.scheduledDate === null) fail(409, "A dose não está agendada.")
  addHistory(store, dose, "AGENDAMENTO_CANCELADO", {
    previousDate: dose.scheduledDate,
    previousTime: dose.scheduledTime,
  })
  dose.scheduledDate = null
  dose.scheduledTime = null
  return doseResult(store, dose, child)
}

function checkApplication(store: Store, child: StoredChild, appliedAt: unknown, professionalId: unknown) {
  if (!isDay(appliedAt)) fail(400, "applied_at deve estar no formato YYYY-MM-DD.")
  if (appliedAt > today()) fail(400, "A data da aplicação não pode ser futura.")
  if (appliedAt < child.birthDate) fail(400, "A data da aplicação não pode ser anterior ao nascimento.")
  const professional = store.professionals.find((item) => item.id === professionalId)
  if (professional === undefined || !professional.active) {
    fail(400, "professional_id deve ser um profissional ativo do município.")
  }
}

function cleanNotes(value: unknown) {
  const notes = text(value).trim()
  if (notes.length > 1000) fail(400, "notes aceita no máximo 1000 caracteres.")
  return notes === "" ? null : notes
}

function applyDose(store: Store, dose: StoredDose, body: Body) {
  const child = mutableChildOf(store, dose)
  if (dose.appliedAt !== null) fail(409, "Esta dose já foi aplicada.")
  checkApplication(store, child, body.applied_at, body.professional_id)

  dose.appliedAt = text(body.applied_at)
  dose.professionalId = text(body.professional_id)
  dose.notes = cleanNotes(body.notes)
  addHistory(store, dose, "APLICADA", { newDate: dose.appliedAt })
  return doseResult(store, dose, child)
}

function correctApplication(store: Store, dose: StoredDose, body: Body) {
  const child = mutableChildOf(store, dose)
  if (dose.appliedAt === null) fail(409, "A dose ainda não foi aplicada.")
  const reason = reasonOf(body)
  const undoing = body.applied_at === null
  if (body.applied_at === undefined && body.professional_id === undefined && body.notes === undefined) {
    fail(400, "Informe applied_at, professional_id ou notes.")
  }
  if (undoing && (body.professional_id !== undefined || body.notes !== undefined)) {
    fail(400, "Ao desfazer a aplicação, não envie professional_id nem notes.")
  }

  const previous = dose.appliedAt
  if (undoing) {
    dose.appliedAt = null
    dose.professionalId = null
    dose.notes = null
  } else {
    checkApplication(store, child, body.applied_at ?? dose.appliedAt, body.professional_id ?? dose.professionalId)
    if (body.applied_at !== undefined) dose.appliedAt = text(body.applied_at)
    if (body.professional_id !== undefined) dose.professionalId = text(body.professional_id)
    if (body.notes !== undefined) dose.notes = cleanNotes(body.notes)
  }
  addHistory(store, dose, "APLICACAO_CORRIGIDA", { previousDate: previous, newDate: dose.appliedAt }, reason)
  return doseResult(store, dose, child)
}

// ---------------------------------------------------------------------------
// Profissionais e agenda
// ---------------------------------------------------------------------------

function listProfessionals(store: Store, params: URLSearchParams) {
  const search = normalize(params.get("search") ?? "")
  const active = params.get("active")
  return paginate(
    store.professionals
      .filter((item) => search === "" || normalize(item.name).includes(search))
      .filter((item) => active === null || String(item.active) === active)
      .sort((a, b) => a.name.localeCompare(b.name)),
    params
  )
}

function createProfessional(store: Store, body: Body) {
  const name = stripAccents(squash(text(body.name)))
  if (name === "") fail(400, "name é obrigatório.")
  if (store.professionals.some((item) => normalize(item.name) === normalize(name))) {
    fail(409, "Já existe um profissional com este nome.")
  }
  const stamp = nowIso()
  const professional = { id: uuid(), name, active: true, createdAt: stamp, updatedAt: stamp }
  store.professionals.push(professional)
  return professional
}

function updateProfessional(store: Store, professional: StoredProfessional, body: Body) {
  if (body.name === undefined && body.active === undefined) fail(400, "Informe name ou active.")
  if (body.name !== undefined) {
    const name = stripAccents(squash(text(body.name)))
    if (name === "") fail(400, "name não pode ficar vazio.")
    if (store.professionals.some((item) => item.id !== professional.id && normalize(item.name) === normalize(name))) {
      fail(409, "Já existe um profissional com este nome.")
    }
    professional.name = name
  }
  if (body.active !== undefined) professional.active = body.active === true
  professional.updatedAt = nowIso()
  return professional
}

function agenda(store: Store, params: URLSearchParams) {
  const from = params.get("from")
  const to = params.get("to")
  const professionalId = params.get("professionalId")
  const childId = params.get("childId")
  const situation = params.get("situation")
  if (situation !== null && !["ATRASADA", "PENDENTE", "APLICADA"].includes(situation)) fail(400, "situation inválida.")

  const noPeriod = from === null && to === null
  if (noPeriod) {
    if (situation !== "ATRASADA") fail(400, "Informe from e to (YYYY-MM-DD) ou use situation=ATRASADA.")
  } else {
    if (!isDay(from) || !isDay(to)) fail(400, "from e to são obrigatórios juntos (YYYY-MM-DD).")
    if (to < from) fail(400, "from não pode ser depois de to.")
    if (daysBetween(from, to) + 1 > 366) fail(400, "O período deve ter no máximo 366 dias.")
  }

  const items = store.doses
    .filter((dose) => dose.scheduledDate !== null)
    .filter(
      (dose) =>
        noPeriod ||
        (dose.scheduledDate !== null && dose.scheduledDate >= (from ?? "") && dose.scheduledDate <= (to ?? ""))
    )
    .filter((dose) => childId === null || dose.childId === childId)
    .filter((dose) => professionalId === null || dose.professionalId === professionalId)
    .filter((dose) => situation === null || situationOf(dose) === situation)
    .flatMap((dose) => {
      const child = store.children.find((item) => item.id === dose.childId)
      return child !== undefined && child.status === "EM_ACOMPANHAMENTO" ? [{ dose, child }] : []
    })
    .sort(
      (a, b) =>
        (a.dose.scheduledDate ?? "").localeCompare(b.dose.scheduledDate ?? "") ||
        (a.dose.scheduledTime ?? "99:99").localeCompare(b.dose.scheduledTime ?? "99:99") ||
        a.dose.id.localeCompare(b.dose.id)
    )
    .map(({ dose, child }) => ({
      doseId: dose.id,
      child: {
        id: child.id,
        name: child.name,
        birthDate: child.birthDate,
        guardianName: child.guardianName,
        guardianPhone: child.guardianPhone,
        hasAllergy: child.hasAllergy,
      },
      vaccine: { code: dose.vaccineCode, name: dose.vaccineName },
      doseLabel: dose.doseLabel,
      recommendedAgeMonths: dose.recommendedAgeMonths,
      scheduledDate: dose.scheduledDate,
      scheduledTime: dose.scheduledTime,
      appliedAt: dose.appliedAt,
      professional: professionalOf(store, dose),
      situation: situationOf(dose),
    }))

  return { period: noPeriod ? null : { from, to }, total: items.length, data: items }
}

// ---------------------------------------------------------------------------
// Calendário e vacinas
// ---------------------------------------------------------------------------

function toEntry(store: Store, entry: StoredEntry) {
  const vaccine = store.vaccines.find((item) => item.id === entry.vaccineId)
  return {
    id: entry.id,
    templateCode: entry.templateCode,
    vaccine: {
      id: entry.vaccineId,
      code: vaccine?.code ?? "",
      name: vaccine?.name ?? "",
      active: vaccine?.active ?? false,
    },
    doseLabel: entry.doseLabel,
    recommendedAgeMonths: entry.recommendedAgeMonths,
    minAgeDays: entry.minAgeDays,
    maxAgeDays: entry.maxAgeDays,
    notes: entry.notes,
    countsForCompletion: entry.countsForCompletion,
    active: entry.active,
  }
}

function groupByAge<T extends { recommendedAgeMonths: number }>(items: T[]) {
  const months = [...new Set(items.map((item) => item.recommendedAgeMonths))].sort((a, b) => a - b)
  return months.map((age) => ({
    recommendedAgeMonths: age,
    entries: items.filter((item) => item.recommendedAgeMonths === age),
  }))
}

function getCalendar(store: Store, params: URLSearchParams) {
  const active = params.get("active")
  const entries = store.entries
    .filter((entry) => active === null || String(entry.active) === active)
    .map((entry) => toEntry(store, entry))
    .sort((a, b) => a.vaccine.name.localeCompare(b.vaccine.name) || a.doseLabel.localeCompare(b.doseLabel))
  return { groups: groupByAge(entries) }
}

function getTemplate() {
  const entries = TEMPLATE.map((item) => ({
    code: templateCode(item),
    vaccine: { code: item.code, name: item.name },
    doseLabel: item.label,
    recommendedAgeMonths: item.months,
    minAgeDays: item.minDays,
    maxAgeDays: item.maxDays,
    notes: null,
    countsForCompletion: item.counts,
  }))
  return { groups: groupByAge(entries) }
}

function windowOf(body: Body, current?: StoredEntry) {
  const pick = (key: "min_age_days" | "max_age_days", fallback: number | null) => {
    const value = body[key]
    if (value === undefined) return fallback
    if (value === null) return null
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > MAX_WINDOW_DAYS) {
      fail(400, `${key} deve ser um inteiro de 0 a ${MAX_WINDOW_DAYS}.`)
    }
    return value
  }
  const min = pick("min_age_days", current?.minAgeDays ?? null)
  const max = pick("max_age_days", current?.maxAgeDays ?? null)
  if (min !== null && max !== null && min > max) fail(400, "A idade mínima não pode passar da máxima.")
  return { min, max }
}

function checkAge(value: unknown) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > MAX_CHILD_AGE_MONTHS) {
    fail(400, "recommended_age_months deve ser um inteiro de 0 a 24.")
  }
  return value
}

function checkLabel(store: Store, label: unknown, vaccineId: string, selfId?: string) {
  const value = squash(text(label))
  if (value === "") fail(400, "dose_label é obrigatório.")
  if (value.length > 60) fail(400, "dose_label aceita no máximo 60 caracteres.")
  if (
    store.entries.some(
      (entry) => entry.id !== selfId && entry.vaccineId === vaccineId && normalize(entry.doseLabel) === normalize(value)
    )
  ) {
    fail(409, "Já existe uma dose com este rótulo para esta vacina.")
  }
  return value
}

function cleanEntryNotes(value: unknown) {
  const notes = text(value).trim()
  if (notes.length > 500) fail(400, "notes aceita no máximo 500 caracteres.")
  return notes === "" ? null : notes
}

function createEntry(store: Store, body: Body) {
  const vaccine = store.vaccines.find((item) => item.id === body.vaccine_id)
  if (vaccine === undefined || !vaccine.active) fail(400, "A vacina precisa existir no município e estar ativa.")
  const { min, max } = windowOf(body)
  const entry: StoredEntry = {
    id: uuid(),
    templateCode: null,
    vaccineId: vaccine.id,
    doseLabel: checkLabel(store, body.dose_label, vaccine.id),
    recommendedAgeMonths: checkAge(body.recommended_age_months),
    minAgeDays: min,
    maxAgeDays: max,
    notes: cleanEntryNotes(body.notes),
    countsForCompletion: body.counts_for_completion === undefined ? true : body.counts_for_completion === true,
    active: true,
  }
  store.entries.push(entry)
  return toEntry(store, entry)
}

function updateEntry(store: Store, entry: StoredEntry, body: Body) {
  const fields = [
    "dose_label",
    "recommended_age_months",
    "min_age_days",
    "max_age_days",
    "notes",
    "counts_for_completion",
    "active",
  ]
  if (!fields.some((field) => body[field] !== undefined)) fail(400, "Informe ao menos um campo para alterar.")
  const { min, max } = windowOf(body, entry)
  const label =
    body.dose_label === undefined ? entry.doseLabel : checkLabel(store, body.dose_label, entry.vaccineId, entry.id)
  const age =
    body.recommended_age_months === undefined ? entry.recommendedAgeMonths : checkAge(body.recommended_age_months)

  entry.doseLabel = label
  entry.recommendedAgeMonths = age
  entry.minAgeDays = min
  entry.maxAgeDays = max
  if (body.notes !== undefined) entry.notes = cleanEntryNotes(body.notes)
  if (body.counts_for_completion !== undefined) entry.countsForCompletion = body.counts_for_completion === true
  if (body.active !== undefined) entry.active = body.active === true
  return toEntry(store, entry)
}

function restoreEntry(store: Store, entry: StoredEntry) {
  const template = TEMPLATE.find((item) => templateCode(item) === entry.templateCode)
  if (entry.templateCode === null || template === undefined)
    fail(409, "Esta dose foi criada pelo município e não tem padrão PNI.")
  entry.doseLabel = template.label
  entry.recommendedAgeMonths = template.months
  entry.minAgeDays = template.minDays
  entry.maxAgeDays = template.maxDays
  entry.notes = null
  entry.countsForCompletion = template.counts
  return toEntry(store, entry)
}

function listVaccines(store: Store, params: URLSearchParams) {
  const active = params.get("active")
  return {
    data: store.vaccines
      .filter((item) => active === null || String(item.active) === active)
      .sort((a, b) => a.name.localeCompare(b.name)),
  }
}

function createVaccine(store: Store, body: Body) {
  const name = squash(text(body.name))
  if (name.length < 2) fail(400, "name deve ter ao menos 2 caracteres.")
  if (name.length > 100) fail(400, "name aceita no máximo 100 caracteres.")
  const generated = normalize(name)
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .toUpperCase()
  const code = (body.code === undefined ? generated : text(body.code).trim().toUpperCase()).slice(0, 60)
  if (!/^[A-Z0-9_]{2,60}$/.test(code)) fail(400, "code aceita de 2 a 60 letras, números ou _.")
  if (store.vaccines.some((item) => normalize(item.name) === normalize(name) || item.code === code)) {
    fail(409, "Já existe uma vacina com este nome ou código.")
  }
  const stamp = nowIso()
  const vaccine: StoredVaccine = { id: uuid(), code, name, active: true, createdAt: stamp, updatedAt: stamp }
  store.vaccines.push(vaccine)
  return vaccine
}

function updateVaccine(store: Store, vaccine: StoredVaccine, body: Body) {
  if (body.name === undefined && body.active === undefined) fail(400, "Informe name ou active.")
  if (body.name !== undefined) {
    const name = squash(text(body.name))
    if (name.length < 2) fail(400, "name deve ter ao menos 2 caracteres.")
    if (store.vaccines.some((item) => item.id !== vaccine.id && normalize(item.name) === normalize(name))) {
      fail(409, "Já existe uma vacina com este nome.")
    }
    vaccine.name = name
  }
  if (body.active !== undefined) vaccine.active = body.active === true
  vaccine.updatedAt = nowIso()
  return vaccine
}

// ---------------------------------------------------------------------------
// Notificações (sino)
// ---------------------------------------------------------------------------

/** Mesmo grupo `vaccination` de `GET /notifications`, calculado sobre os dados locais. */
export function sandboxVaccinationNotifications(): VaccinationNotificationsDto {
  const store = load()
  const now = today()
  const active = store.children.filter((child) => child.status === "EM_ACOMPANHAMENTO")
  const alerts = store.doses.flatMap((dose) => {
    const child = active.find((item) => item.id === dose.childId)
    if (child === undefined || dose.appliedAt !== null || dose.scheduledDate === null) return []
    return [
      {
        dose_id: dose.id,
        child_id: child.id,
        child_name: child.name,
        vaccine: dose.vaccineName,
        dose_label: dose.doseLabel,
        scheduled_date: dose.scheduledDate,
        scheduled_time: dose.scheduledTime,
      },
    ]
  })

  const byTime = (a: { scheduled_time: string | null }, b: { scheduled_time: string | null }) =>
    (a.scheduled_time ?? "99:99").localeCompare(b.scheduled_time ?? "99:99")
  const overdue = alerts
    .filter((item) => item.scheduled_date < now)
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date) || byTime(a, b))
  const todays = alerts.filter((item) => item.scheduled_date === now).sort(byTime)
  const pending = active.filter((child) => conclusionPending(store, child))

  return {
    overdue: { count: overdue.length, items: overdue.slice(0, 10) },
    today: { count: todays.length, items: todays.slice(0, 10) },
    pendingConclusion: {
      count: pending.length,
      items: pending.slice(0, 10).map((child) => ({ child_id: child.id, child_name: child.name })),
    },
  }
}

// ---------------------------------------------------------------------------
// Roteador (espelha as rotas de `/vaccination/*`)
// ---------------------------------------------------------------------------

function bodyOf(options: RequestOptions): Body {
  const body = options.body
  if (body === undefined) return {}
  if (body === null || typeof body !== "object" || Array.isArray(body))
    fail(400, "Corpo da requisição deve ser um objeto JSON.")
  return body as Body
}

/** Responde uma rota de `/vaccination/*` com os dados locais. Nada sai do navegador. */
export function vaccinationSandboxCall(path: string, options: RequestOptions = {}): unknown {
  const store = load()
  const url = new URL(path, "http://sandbox.local")
  const [, area, id, action] = url.pathname.split("/").filter(Boolean)
  const rest = url.pathname.split("/").filter(Boolean).length - 1
  const method = options.method ?? "GET"
  const params = url.searchParams

  const result = ((): unknown => {
    if (area === "children") {
      if (rest === 1 && method === "GET") return listChildren(store, params)
      if (rest === 1 && method === "POST") return createChild(store, bodyOf(options))
      const child = store.children.find((item) => item.id === id)
      if (child === undefined) fail(404, "Criança não encontrada.")
      if (rest === 2 && method === "GET") return detail(store, child)
      if (rest === 2 && method === "PATCH") return updateChild(store, child, bodyOf(options))
      if (rest === 3 && method === "POST" && (action === "deactivate" || action === "reactivate")) {
        return setChildStatus(store, child, action, bodyOf(options))
      }
      if (rest === 3 && method === "POST" && action === "conclude") return concludeChild(store, child, bodyOf(options))
      if (rest === 3 && action === "outside-plan-notes") {
        if (method === "POST") return addNote(store, child, bodyOf(options))
        if (method === "GET") {
          return {
            data: store.notes
              .filter((note) => note.childId === child.id)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              .map(({ id: noteId, text: body, userName, createdAt }) => ({
                id: noteId,
                text: body,
                userName,
                createdAt,
              })),
          }
        }
      }
    }

    if (area === "doses" && id !== undefined) {
      const dose = store.doses.find((item) => item.id === id)
      if (dose === undefined) fail(404, "Dose não encontrada.")
      if (rest === 3 && action === "schedule" && method === "PUT") return scheduleDose(store, dose, bodyOf(options))
      if (rest === 3 && action === "cancel-schedule" && method === "POST") return cancelSchedule(store, dose)
      if (rest === 3 && action === "apply" && method === "POST") return applyDose(store, dose, bodyOf(options))
      if (rest === 3 && action === "application" && method === "PATCH")
        return correctApplication(store, dose, bodyOf(options))
      if (rest === 3 && action === "history" && method === "GET") {
        return {
          data: store.history
            .filter((entry) => entry.doseId === dose.id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        }
      }
    }

    if (area === "professionals") {
      if (rest === 1 && method === "GET") return listProfessionals(store, params)
      if (rest === 1 && method === "POST") return createProfessional(store, bodyOf(options))
      const professional = store.professionals.find((item) => item.id === id)
      if (rest === 2 && method === "PATCH") {
        if (professional === undefined) fail(404, "Profissional não encontrado.")
        return updateProfessional(store, professional, bodyOf(options))
      }
    }

    if (area === "agenda" && rest === 1 && method === "GET") return agenda(store, params)

    if (area === "calendar") {
      if (rest === 1 && method === "GET") return getCalendar(store, params)
      if (rest === 2 && id === "template" && method === "GET") return getTemplate()
      if (rest === 2 && id === "entries" && method === "POST") return createEntry(store, bodyOf(options))
      if (id === "entries" && action !== undefined) {
        const entry = store.entries.find((item) => item.id === action)
        if (entry === undefined) fail(404, "Dose do calendário não encontrada.")
        if (rest === 3 && method === "PATCH") return updateEntry(store, entry, bodyOf(options))
        if (rest === 4 && url.pathname.endsWith("/restore") && method === "POST") return restoreEntry(store, entry)
      }
    }

    if (area === "vaccines") {
      if (rest === 1 && method === "GET") return listVaccines(store, params)
      if (rest === 1 && method === "POST") return createVaccine(store, bodyOf(options))
      const vaccine = store.vaccines.find((item) => item.id === id)
      if (rest === 2 && method === "PATCH") {
        if (vaccine === undefined) fail(404, "Vacina não encontrada.")
        return updateVaccine(store, vaccine, bodyOf(options))
      }
    }

    return fail(404, "Rota não encontrada.")
  })()

  if (method !== "GET") persist(store)
  // Cópia profunda: o chamador (React Query) não pode alterar o que está no armazenamento.
  return structuredClone(result)
}
