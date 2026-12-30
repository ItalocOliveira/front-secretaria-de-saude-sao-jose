/**
 * Modo de teste da ficha do paciente (comunicado 2026-12-22-ficha-do-paciente): a ficha que liga APACs e laboratório
 * de teste. Nomes e histórico ficam no `sessionStorage`; CPF/CNS digitados ficam **só na memória da aba** (ao
 * recarregar, sobram os 4 últimos dígitos).
 */
import type { Patient, PatientChange } from "@/api/patients"
import { ApiError, type RequestOptions } from "@/api/client"
import { ACTIVITY_ACTION } from "@/lib/activity"
import { logSandboxActivity } from "@/lib/admin-sandbox"
import { samePersonName, stripAccents } from "@/lib/names"
import { decodeToken, getToken } from "@/lib/session"
import { TENANT_SLUG } from "@/lib/tenant"
import { isValidCpf, onlyDigits } from "@/lib/utils"

type Documents = { cpf: string | null; cns: string | null }
type StoredPatient = Documents & {
  id: string
  name: string
  phone: string | null
  birthDate: string | null
  municipality: string | null
  /** Do mais antigo ao mais recente. */
  history: PatientChange[]
}
type Store = { version: 1; session: string; patients: StoredPatient[] }

/** Pacientes de exemplo, com documentos fictícios. */
const SEED: readonly (Documents & { id: string; name: string })[] = [
  { id: "paciente-exemplo-1", name: "LUCIA PEREIRA (EXEMPLO)", cpf: "52998224725", cns: null },
  { id: "paciente-exemplo-2", name: "JOAO BATISTA (EXEMPLO)", cpf: "11144477735", cns: null },
  { id: "paciente-exemplo-3", name: "MARIA DAS DORES (EXEMPLO)", cpf: null, cns: "898001234567890" },
]

/** O modo de teste não conhece o nome do tenant: paciente novo nasce neste. */
const SYSTEM_MUNICIPALITY = "São José dos Ramos"

const documents = new Map<string, Documents>()
type PatientData = { id: string; name: string; municipality: string | null }
const changeListeners: ((patient: PatientData) => void)[] = []
let cache: Store | null = null

const storageKey = () => `icos.patient-sandbox.v1.${TENANT_SLUG ?? "local"}`

function currentUser() {
  const token = getToken()
  return token === null ? null : decodeToken(token)
}

const sessionMark = () => `${currentUser()?.id}:${currentUser()?.exp}`

function fail(status: number, message: string): never {
  throw new ApiError(status, message)
}

const mask = (value: string | null) => (value === null ? null : `••• ${value.slice(-4)}`)

const documentsOf = (patient: StoredPatient): Documents =>
  documents.get(patient.id) ?? SEED.find((item) => item.id === patient.id) ?? patient

function buildSeed(): Store {
  return {
    version: 1,
    session: sessionMark(),
    patients: SEED.map(({ id, name, cpf, cns }) => ({
      id,
      name,
      cpf: mask(cpf),
      cns: mask(cns),
      phone: "83999990000",
      birthDate: null,
      municipality: SYSTEM_MUNICIPALITY,
      history: [],
    })),
  }
}

function persist(store: Store) {
  try {
    window.sessionStorage.setItem(storageKey(), JSON.stringify(store))
  } catch {
    // Sem storage: segue em memória até recarregar.
  }
}

function load(): Store {
  if (cache !== null && cache.session === sessionMark()) return cache
  documents.clear()
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(storageKey()) ?? "null") as Store | null
    cache = parsed?.version === 1 && parsed.session === sessionMark() ? parsed : buildSeed()
  } catch {
    cache = buildSeed()
  }
  persist(cache)
  return cache
}

export function resetPatientSandbox() {
  documents.clear()
  cache = buildSeed()
  persist(cache)
}

/** Os módulos de teste que copiam dados do paciente se atualizam quando a ficha é corrigida. */
export function onSandboxPatientChange(listener: (patient: PatientData) => void) {
  changeListeners.push(listener)
}

const findByCpf = (store: Store, cpf: string) => store.patients.find((item) => documentsOf(item).cpf === cpf)
const findByCns = (store: Store, cns: string) => store.patients.find((item) => documentsOf(item).cns === cns)

function setDocuments(patient: StoredPatient, next: Documents) {
  documents.set(patient.id, next)
  patient.cpf = mask(next.cpf)
  patient.cns = mask(next.cns)
}

/**
 * Liga um cadastro de APAC ou de ficha do laboratório à ficha do paciente (cria se não existir), com as mesmas
 * recusas da API. `requireCpf` é a regra do laboratório.
 */
export function resolveSandboxPatient(input: {
  name: string
  cpf: string
  cns: string
  phone?: string | null
  birthDate?: string | null
  municipality?: string
  requireCpf: boolean
}) {
  const store = load()
  const cpf = input.cpf === "" ? null : input.cpf
  const cns = input.cns === "" ? null : input.cns
  if (cpf !== null && !isValidCpf(cpf)) fail(400, "CPF inválido.")
  if (cns !== null && cns.length !== 15) fail(400, "O CNS tem 15 dígitos.")

  const byCpf = cpf === null ? undefined : findByCpf(store, cpf)
  const byCns = cns === null ? undefined : findByCns(store, cns)
  if (byCpf !== undefined && !samePersonName(byCpf.name, input.name)) {
    fail(409, "Já existe um paciente com esse CPF, mas com outro nome.")
  }
  if (byCpf === undefined && byCns !== undefined && !samePersonName(byCns.name, input.name)) {
    fail(409, "Já existe um paciente com esse CNS, mas com outro nome.")
  }
  const cnsOfAnother =
    byCns !== undefined &&
    (byCpf !== undefined ? byCns.id !== byCpf.id : cpf !== null && documentsOf(byCns).cpf !== null)
  if (cnsOfAnother) fail(409, "CNS já cadastrado para outro paciente.")

  let patient = byCpf ?? byCns
  if (input.birthDate && patient?.birthDate && patient.birthDate !== input.birthDate) {
    fail(409, "Já existe um paciente com esse documento, mas com outra data de nascimento.")
  }
  if (patient === undefined) {
    if (input.requireCpf && cpf === null) fail(400, "Informe o CPF para cadastrar o paciente.")
    patient = {
      id: crypto.randomUUID(),
      name: stripAccents(input.name),
      cpf: null,
      cns: null,
      phone: null,
      birthDate: null,
      municipality: null,
      history: [],
    }
    store.patients.push(patient)
  } else if (input.requireCpf && cpf === null && documentsOf(patient).cpf === null) {
    fail(400, "Informe o CPF do paciente.")
  }

  const current = documentsOf(patient)
  setDocuments(patient, { cpf: current.cpf ?? cpf, cns: current.cns ?? cns })
  if (input.phone) patient.phone = input.phone
  patient.birthDate ??= input.birthDate || null
  // Só preenche quem ainda não tem: o município registrado não é sobrescrito.
  patient.municipality ??= input.municipality?.trim() || SYSTEM_MUNICIPALITY
  persist(store)
  return { id: patient.id, name: patient.name, municipality: patient.municipality }
}

const toPatient = (patient: StoredPatient): Patient => {
  const { cpf, cns } = documentsOf(patient)
  return {
    id: patient.id,
    name: patient.name,
    cpf: documents.has(patient.id) || cpf?.length === 11 ? cpf : patient.cpf,
    cns: documents.has(patient.id) || cns?.length === 15 ? cns : patient.cns,
    phone: patient.phone,
    birthDate: patient.birthDate,
    municipality: patient.municipality,
  }
}

/** Todas as fichas de teste, para a busca do prontuário. */
export const listSandboxPatients = (): Patient[] => load().patients.map(toPatient)

const findById = (store: Store, id: string) =>
  store.patients.find((item) => item.id === id) ?? fail(404, "Ficha não encontrada.")

/** Corrige a ficha e registra no histórico cada campo que mudou. */
export function updateSandboxPatient(id: string, body: Record<string, unknown>): Patient {
  const store = load()
  const patient = findById(store, id)
  const current = documentsOf(patient)
  const next: Documents = { cpf: current.cpf, cns: current.cns }
  let { name, phone, birthDate, municipality } = patient

  if (["name", "cpf", "cns", "phone", "birthDate", "municipality"].every((field) => body[field] === undefined))
    fail(400, "Nada para alterar.")
  if (body.name !== undefined) {
    name = stripAccents(String(body.name ?? "").trim())
    if (name === "") fail(400, "Informe o nome do paciente.")
  }
  if (body.cpf !== undefined) {
    next.cpf = onlyDigits(String(body.cpf ?? ""))
    if (!isValidCpf(next.cpf)) fail(400, "CPF inválido.")
    const other = findByCpf(store, next.cpf)
    if (other !== undefined && other.id !== id) fail(409, "CPF já cadastrado para outro paciente.")
  }
  if (body.cns !== undefined) {
    next.cns = onlyDigits(String(body.cns ?? "")) || null
    if (next.cns !== null && next.cns.length !== 15) fail(400, "O CNS tem 15 dígitos.")
    const other = next.cns === null ? undefined : findByCns(store, next.cns)
    if (other !== undefined && other.id !== id) fail(409, "CNS já cadastrado para outro paciente.")
  }
  if (next.cpf === null && next.cns === null) fail(400, "O paciente não pode ficar sem CPF e sem CNS.")
  if (body.phone !== undefined) phone = onlyDigits(String(body.phone ?? "")) || null

  if (body.birthDate !== undefined) {
    birthDate = String(body.birthDate ?? "") || null
    const invalid = birthDate !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || new Date(birthDate) > new Date())
    if (invalid) fail(400, "Data de nascimento inválida.")
  }
  if (body.municipality !== undefined) municipality = String(body.municipality ?? "").trim() || null

  const record = (field: PatientChange["field"], from: string | null, to: string | null) => {
    if (from === to) return
    patient.history.push({ field, from, to, actorName: "Tester (modo de teste)", createdAt: new Date().toISOString() })
  }
  const renamed = !samePersonName(patient.name, name)
  if (renamed) record("name", patient.name, name)
  record("cpf", mask(current.cpf), mask(next.cpf))
  record("cns", mask(current.cns), mask(next.cns))
  record("phone", patient.phone, phone)
  record("birthDate", patient.birthDate, birthDate)
  record("municipality", patient.municipality, municipality)

  if (renamed) patient.name = name
  patient.phone = phone
  patient.birthDate = birthDate
  patient.municipality = municipality
  setDocuments(patient, next)
  persist(store)
  for (const listener of changeListeners) listener({ id, name: patient.name, municipality })
  return toPatient(patient)
}

/** `POST /patients`: recusa documento que já tem ficha, em vez de atualizá-la. */
function createSandboxPatient(body: Record<string, unknown>): Patient {
  const store = load()
  const cpf = onlyDigits(String(body.cpf ?? ""))
  const cns = onlyDigits(String(body.cns ?? ""))
  const name = String(body.name ?? "").trim()
  if (name === "") fail(400, "Informe o nome do paciente.")
  if (cpf === "" && cns === "") fail(400, "Informe o CPF ou o CNS.")
  if (cpf !== "" && findByCpf(store, cpf) !== undefined) fail(409, "CPF já cadastrado para outro paciente.")
  if (cns !== "" && findByCns(store, cns) !== undefined) fail(409, "CNS já cadastrado para outro paciente.")
  const { id } = resolveSandboxPatient({
    name,
    cpf,
    cns,
    phone: onlyDigits(String(body.phone ?? "")) || null,
    birthDate: String(body.birthDate ?? "") || null,
    municipality: String(body.municipality ?? ""),
    requireCpf: false,
  })
  logSandboxActivity(ACTIVITY_ACTION.PATIENT_CREATED, id)
  return toPatient(findById(load(), id))
}

export function patientSandboxCall(path: string, options: RequestOptions) {
  const store = load()
  const body = (options.body ?? {}) as Record<string, unknown>
  const key = `${options.method ?? "GET"} ${path}`
  let found: RegExpExecArray | null

  if (key === "POST /patients") return createSandboxPatient(body)
  if (key === "POST /patients/search") {
    const cpf = onlyDigits(String(body.cpf ?? ""))
    const cns = onlyDigits(String(body.cns ?? ""))
    const patient = cpf !== "" ? findByCpf(store, cpf) : cns !== "" ? findByCns(store, cns) : undefined
    return toPatient(patient ?? fail(404, "Não há ficha com esse documento neste município."))
  }
  if ((found = /^PATCH \/patients\/([^/]+)$/.exec(key))) return updateSandboxPatient(found[1], body)
  if ((found = /^GET \/patients\/([^/]+)\/history$/.exec(key))) {
    return structuredClone([...findById(store, found[1]).history].reverse())
  }
  return fail(404, "Rota não simulada no modo de teste.")
}
