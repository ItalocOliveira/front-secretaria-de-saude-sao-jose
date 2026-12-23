import { ApiError, request, type RequestOptions } from "@/api/client"
import { toListQuery, type ListParams, type Paginated } from "@/api/pagination"
import { isVaccinationSandbox, vaccinationSandboxCall } from "@/lib/vaccination-sandbox"
import type { AgeWindowWarning, DoseHistoryAction, DoseSituation, VaccinationChildStatus } from "@/lib/vaccination"

/**
 * Módulo de vacinação infantil — contrato em `.docs/att-backend/2026-12-16-modulo-vacinacao-infantil.md`.
 * A API fala `snake_case` nos dois sentidos (query em camelCase). Os corpos de envio já seguem a API;
 * as respostas passam por `camelize`, então os tipos abaixo ficam em camelCase.
 *
 * CPF/CNS da criança são dado de saúde: não vão para query string, log nem storage.
 */

export type VaccinationDose = {
  id: string
  vaccine: { code: string; name: string }
  doseLabel: string
  recommendedAgeMonths: number
  /** `YYYY-MM-DD`, só informativa. */
  recommendedDate: string
  scheduledDate: string | null
  /** `HH:mm`. */
  scheduledTime: string | null
  appliedAt: string | null
  professional: { id: string; name: string } | null
  situation: DoseSituation
  countsForCompletion: boolean
  notes: string | null
  /** Só aviso: a aplicação é aceita mesmo fora da janela. */
  ageWindowWarning: AgeWindowWarning | null
}

export type VaccinationChild = {
  id: string
  name: string
  birthDate: string
  cpf?: string
  cns?: string
  guardianName: string
  guardianPhone: string
  hasAllergy: boolean
  allergyDescription: string | null
  notes: string | null
  status: VaccinationChildStatus
  startedAt: string | null
  concludedAt: string | null
  statusReason: string | null
  /** Passou de 24 meses: só aviso. */
  ageExceeded: boolean
  conclusionPending: boolean
}

export type ChildNextDose = {
  id: string
  vaccine: string
  scheduledDate: string | null
  situation: DoseSituation
}

export type ChildListItem = VaccinationChild & {
  ageLabel: string
  nextDose: ChildNextDose | null
}

export type ChildIndicators = {
  total: number
  aplicadas: number
  pendentes: number
  atrasadas: number
  aguardandoAgendamento: number
  progressPercent: number
}

export type OutsidePlanNote = {
  id: string
  text: string
  userName: string
  createdAt: string
}

export type ChildDetail = {
  child: VaccinationChild
  doses: VaccinationDose[]
  indicators: ChildIndicators
  outsidePlanNotes: OutsidePlanNote[]
}

/** `previous*`/`new*` são datas de agendamento, ou a data de aplicação em `APLICADA`/`APLICACAO_CORRIGIDA`. */
export type DoseHistoryEntry = {
  id: string
  action: DoseHistoryAction
  previousDate: string | null
  previousTime: string | null
  newDate: string | null
  newTime: string | null
  /** Só nas correções. */
  reason: string | null
  userName: string | null
  createdAt: string
}

export type VaccinationProfessional = {
  id: string
  name: string
  active: boolean
}

export type AgendaItem = {
  doseId: string
  childId: string
  childName: string
  /** A alergia vem só como flag; a descrição fica no detalhe da criança. */
  hasAllergy: boolean
  vaccine: string
  doseLabel: string
  scheduledDate: string
  scheduledTime: string | null
  situation: DoseSituation
  professional: { id: string; name: string } | null
}

type RawAgendaItem = {
  doseId: string
  child: { id: string; name: string; hasAllergy: boolean }
  vaccine: { code: string; name: string }
  doseLabel: string
  scheduledDate: string
  scheduledTime: string | null
  situation: DoseSituation
  professional: { id: string; name: string } | null
}

/** Converte as chaves `snake_case` da resposta para camelCase (valores não mudam). */
function camelize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(camelize)
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase()),
        camelize(item),
      ])
    )
  }
  return value
}

async function call<T>(path: string, options: RequestOptions = {}): Promise<T> {
  // Modo de teste (`VACCINATION_SANDBOX_ROLES`, hoje vazia): responde com o armazenamento local, sem chamar a API nem gravar auditoria.
  if (isVaccinationSandbox()) {
    return camelize(vaccinationSandboxCall(path, options)) as T
  }

  try {
    return camelize(await request<unknown>(path, options)) as T
  } catch (error) {
    // `403` em `/vaccination/*` = cargo sem acesso ao módulo (comunicado 2026-12-17-cargo-tester-acesso-vacinacao).
    if (error instanceof ApiError && error.status === 403) {
      throw new ApiError(403, "Seu perfil não tem acesso a este módulo.")
    }

    throw error
  }
}

/** `schedule`, `cancel-schedule`, `apply` e `application` devolvem o detalhe da criança mais a dose alterada. */
async function callDose(path: string, options: RequestOptions): Promise<DoseMutationResult> {
  const response = await call<ChildDetail & { dose: VaccinationDose }>(path, options)
  return { dose: response.dose, conclusionPending: response.child.conclusionPending, detail: response }
}

// ---------------------------------------------------------------------------
// Crianças
// ---------------------------------------------------------------------------

/** `search` é só por nome da criança ou do responsável — a UI não manda CPF/CNS. */
export type ChildListParams = ListParams<VaccinationChildStatus> & {
  situation?: DoseSituation
  nextFrom?: string
  nextTo?: string
  /** Meses completos hoje, 0 a 24, inclusive. */
  minAgeMonths?: number
  maxAgeMonths?: number
}

export function listChildren(params: ChildListParams, signal?: AbortSignal) {
  const { situation, nextFrom, nextTo, minAgeMonths, maxAgeMonths, ...list } = params
  const query = toListQuery(list, {
    situation,
    nextFrom,
    nextTo,
    minAgeMonths: minAgeMonths?.toString(),
    maxAgeMonths: maxAgeMonths?.toString(),
  })
  return call<Paginated<ChildListItem>>(`/vaccination/children${query}`, { signal })
}

/** Abrir o detalhe fica registrado no log de atividade do município. */
export function getChild(id: string, signal?: AbortSignal) {
  return call<ChildDetail>(`/vaccination/children/${id}`, { signal })
}

export type CreateChildPayload = {
  name: string
  birth_date: string
  cpf: string | null
  cns: string | null
  guardian_name: string
  guardian_phone: string
  has_allergy: boolean
  allergy_description: string | null
  notes: string | null
}

/** CPF/CNS não mudam depois do cadastro. */
export type UpdateChildPayload = Partial<Omit<CreateChildPayload, "cpf" | "cns">>

export function createChild(payload: CreateChildPayload) {
  return call<ChildDetail>("/vaccination/children", { method: "POST", body: payload })
}

export function updateChild(id: string, payload: UpdateChildPayload) {
  return call<ChildDetail>(`/vaccination/children/${id}`, { method: "PATCH", body: payload })
}

export function deactivateChild(id: string, reason: string) {
  return call<ChildDetail>(`/vaccination/children/${id}/deactivate`, { method: "POST", body: { reason } })
}

export function reactivateChild(id: string, reason: string) {
  return call<ChildDetail>(`/vaccination/children/${id}/reactivate`, { method: "POST", body: { reason } })
}

export function concludeChild(id: string, notes?: string) {
  const body = notes === undefined || notes === "" ? undefined : { notes }
  return call<ChildDetail>(`/vaccination/children/${id}/conclude`, { method: "POST", body })
}

export function addOutsidePlanNote(childId: string, text: string) {
  return call<OutsidePlanNote>(`/vaccination/children/${childId}/outside-plan-notes`, {
    method: "POST",
    body: { text },
  })
}

// ---------------------------------------------------------------------------
// Doses
// ---------------------------------------------------------------------------

/** `conclusionPending: true` na resposta de `apply` → abrir o aviso de conclusão na hora. */
export type DoseMutationResult = {
  dose: VaccinationDose
  conclusionPending: boolean
  detail: ChildDetail
}

export type SchedulePayload = { scheduled_date: string; scheduled_time: string | null }

export function scheduleDose(id: string, payload: SchedulePayload) {
  return callDose(`/vaccination/doses/${id}/schedule`, { method: "PUT", body: payload })
}

export function cancelDoseSchedule(id: string) {
  return callDose(`/vaccination/doses/${id}/cancel-schedule`, { method: "POST" })
}

export type ApplyDosePayload = {
  applied_at: string
  professional_id: string
  notes: string | null
}

export function applyDose(id: string, payload: ApplyDosePayload) {
  return callDose(`/vaccination/doses/${id}/apply`, { method: "POST", body: payload })
}

/** Só `SECRETARIO`, `DIRETOR`, `COORDENADOR` e `DEV`; `reason` é obrigatório. */
export type CorrectApplicationPayload = {
  reason: string
  applied_at?: string
  professional_id?: string
  notes?: string | null
}

export function correctDoseApplication(id: string, payload: CorrectApplicationPayload) {
  return callDose(`/vaccination/doses/${id}/application`, { method: "PATCH", body: payload })
}

export async function getDoseHistory(id: string, signal?: AbortSignal): Promise<DoseHistoryEntry[]> {
  const response = await call<{ data: DoseHistoryEntry[] }>(`/vaccination/doses/${id}/history`, { signal })
  return response.data
}

// ---------------------------------------------------------------------------
// Profissionais
// ---------------------------------------------------------------------------

export type ProfessionalListParams = ListParams & { active?: boolean }

export function listProfessionals(params: ProfessionalListParams, signal?: AbortSignal) {
  const { active, ...list } = params
  const query = toListQuery(list, { active: active === undefined ? undefined : String(active) })
  return call<Paginated<VaccinationProfessional>>(`/vaccination/professionals${query}`, { signal })
}

export function createProfessional(name: string) {
  return call<VaccinationProfessional>("/vaccination/professionals", { method: "POST", body: { name } })
}

export function updateProfessional(id: string, payload: { name?: string; active?: boolean }) {
  return call<VaccinationProfessional>(`/vaccination/professionals/${id}`, { method: "PATCH", body: payload })
}

// ---------------------------------------------------------------------------
// Agenda
// ---------------------------------------------------------------------------

export type AgendaParams = {
  from?: string
  to?: string
  professionalId?: string
  childId?: string
  situation?: DoseSituation
}

/**
 * `from`/`to` sempre juntos (até 366 dias). Sem período só vale `situation: "ATRASADA"` (todas as
 * atrasadas, de qualquer data) — por isso os dois campos são opcionais aqui.
 */
export async function getAgenda(params: AgendaParams, signal?: AbortSignal): Promise<AgendaItem[]> {
  const query = toListQuery(
    {},
    {
      from: params.from,
      to: params.to,
      professionalId: params.professionalId,
      childId: params.childId,
      situation: params.situation,
    }
  )
  const response = await call<{ data: RawAgendaItem[] }>(`/vaccination/agenda${query}`, { signal })
  return response.data.map(({ child, vaccine, ...rest }) => ({
    ...rest,
    childId: child.id,
    childName: child.name,
    hasAllergy: child.hasAllergy,
    vaccine: vaccine.name,
  }))
}

// ---------------------------------------------------------------------------
// Calendário PNI do município e catálogo de vacinas
// ---------------------------------------------------------------------------

export type CatalogVaccine = {
  id: string
  code: string
  name: string
  active: boolean
  createdAt: string
  updatedAt: string
}

export type CalendarEntry = {
  id: string
  /** Código da entrada no padrão PNI; `null` = entrada criada pelo município (não tem padrão para restaurar). */
  templateCode: string | null
  vaccine: { id: string; code: string; name: string; active: boolean }
  doseLabel: string
  recommendedAgeMonths: number
  /** Janela de idade em dias (`null` = sem limite). Fora dela a aplicação é aceita, com aviso. */
  minAgeDays: number | null
  maxAgeDays: number | null
  notes: string | null
  /** Influenza e covid-19 não contam: a criança conclui com elas pendentes. */
  countsForCompletion: boolean
  active: boolean
}

export type CalendarGroup = { recommendedAgeMonths: number; entries: CalendarEntry[] }

/** Entrada do padrão PNI (sem `id`/`active`), para comparar antes de restaurar. */
export type TemplateEntry = {
  code: string
  vaccine: { code: string; name: string }
  doseLabel: string
  recommendedAgeMonths: number
  minAgeDays: number | null
  maxAgeDays: number | null
  notes: string | null
  countsForCompletion: boolean
}

export type TemplateGroup = { recommendedAgeMonths: number; entries: TemplateEntry[] }

/** `active: false` inclui só as desativadas; sem filtro, vêm todas. */
export async function getCalendar(active: boolean | undefined, signal?: AbortSignal): Promise<CalendarGroup[]> {
  const query = toListQuery({}, { active: active === undefined ? undefined : String(active) })
  const response = await call<{ groups: CalendarGroup[] }>(`/vaccination/calendar${query}`, { signal })
  return response.groups
}

export async function getCalendarTemplate(signal?: AbortSignal): Promise<TemplateGroup[]> {
  const response = await call<{ groups: TemplateGroup[] }>("/vaccination/calendar/template", { signal })
  return response.groups
}

/** Só `DIRETOR`, `COORDENADOR` e `SECRETARIO` editam. */
export type CreateCalendarEntryPayload = {
  vaccine_id: string
  dose_label: string
  recommended_age_months: number
  min_age_days: number | null
  max_age_days: number | null
  notes: string | null
  counts_for_completion: boolean
}

/** A vacina da entrada não muda. */
export type UpdateCalendarEntryPayload = Partial<Omit<CreateCalendarEntryPayload, "vaccine_id">> & { active?: boolean }

export function createCalendarEntry(payload: CreateCalendarEntryPayload) {
  return call<CalendarEntry>("/vaccination/calendar/entries", { method: "POST", body: payload })
}

export function updateCalendarEntry(id: string, payload: UpdateCalendarEntryPayload) {
  return call<CalendarEntry>(`/vaccination/calendar/entries/${id}`, { method: "PATCH", body: payload })
}

/** Devolve rótulo, idade, janela, observação e `counts_for_completion` ao padrão PNI (não mexe em `active`). */
export function restoreCalendarEntry(id: string) {
  return call<CalendarEntry>(`/vaccination/calendar/entries/${id}/restore`, { method: "POST" })
}

export async function listVaccines(active: boolean | undefined, signal?: AbortSignal): Promise<CatalogVaccine[]> {
  const query = toListQuery({}, { active: active === undefined ? undefined : String(active) })
  const response = await call<{ data: CatalogVaccine[] }>(`/vaccination/vaccines${query}`, { signal })
  return response.data
}

/** `code` é opcional (a API gera do nome) e não muda depois. */
export function createVaccine(payload: { name: string; code?: string }) {
  return call<CatalogVaccine>("/vaccination/vaccines", { method: "POST", body: payload })
}

export function updateVaccine(id: string, payload: { name?: string; active?: boolean }) {
  return call<CatalogVaccine>(`/vaccination/vaccines/${id}`, { method: "PATCH", body: payload })
}
