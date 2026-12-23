/**
 * Domínio da vacinação infantil — contrato em `.docs/att-backend/2026-12-16-modulo-vacinacao-infantil.md`.
 *
 * Datas de calendário trafegam como `YYYY-MM-DD` (nunca passe por `new Date(texto)`: vira UTC e
 * mostra o dia anterior). A situação das doses vem calculada da API; o front só exibe.
 */

import { format, parseISO } from "date-fns"
import type { DateRange } from "react-day-picker"

import { ALL } from "@/lib/apac-filters"
import { onlyDigits } from "@/lib/utils"

type BadgeVariant = "default" | "success" | "warning" | "info" | "destructive" | "secondary"

export const CHILD_STATUS = {
  EM_ACOMPANHAMENTO: "EM_ACOMPANHAMENTO",
  CONCLUIDO: "CONCLUIDO",
  INATIVO: "INATIVO",
} as const

export type VaccinationChildStatus = (typeof CHILD_STATUS)[keyof typeof CHILD_STATUS]

export const CHILD_STATUS_LIST: readonly VaccinationChildStatus[] = ["EM_ACOMPANHAMENTO", "CONCLUIDO", "INATIVO"]

export const CHILD_STATUS_LABEL: Record<VaccinationChildStatus, string> = {
  EM_ACOMPANHAMENTO: "Em acompanhamento",
  CONCLUIDO: "Concluído",
  INATIVO: "Inativo",
}

export const CHILD_STATUS_BADGE: Record<VaccinationChildStatus, BadgeVariant> = {
  EM_ACOMPANHAMENTO: "info",
  CONCLUIDO: "success",
  INATIVO: "secondary",
}

export const DOSE_SITUATION = {
  APLICADA: "APLICADA",
  AGUARDANDO_AGENDAMENTO: "AGUARDANDO_AGENDAMENTO",
  ATRASADA: "ATRASADA",
  PENDENTE: "PENDENTE",
} as const

export type DoseSituation = (typeof DOSE_SITUATION)[keyof typeof DOSE_SITUATION]

/** Ordem de exibição nos filtros e nos indicadores. */
export const DOSE_SITUATION_LIST: readonly DoseSituation[] = [
  "ATRASADA",
  "PENDENTE",
  "AGUARDANDO_AGENDAMENTO",
  "APLICADA",
]

/** A agenda só aceita estas situações (`AGUARDANDO_AGENDAMENTO` não tem data e dá `400`). */
export const AGENDA_SITUATION_LIST: readonly DoseSituation[] = ["ATRASADA", "PENDENTE", "APLICADA"]

/** A listagem de crianças filtra por dose não aplicada (`APLICADA` dá `400`). */
export const CHILD_SITUATION_LIST: readonly DoseSituation[] = ["ATRASADA", "PENDENTE", "AGUARDANDO_AGENDAMENTO"]

export const DOSE_SITUATION_LABEL: Record<DoseSituation, string> = {
  APLICADA: "Aplicada",
  AGUARDANDO_AGENDAMENTO: "Aguardando agendamento",
  ATRASADA: "Atrasada",
  PENDENTE: "Pendente",
}

/** Verde / cinza / vermelho / amarelo, como sugere o contrato. */
export const DOSE_SITUATION_BADGE: Record<DoseSituation, BadgeVariant> = {
  APLICADA: "success",
  AGUARDANDO_AGENDAMENTO: "secondary",
  ATRASADA: "destructive",
  PENDENTE: "warning",
}

export type DoseHistoryAction = "AGENDADA" | "REAGENDADA" | "AGENDAMENTO_CANCELADO" | "APLICADA" | "APLICACAO_CORRIGIDA"

export const DOSE_HISTORY_LABEL: Record<DoseHistoryAction, string> = {
  AGENDADA: "Agendada",
  REAGENDADA: "Reagendada",
  AGENDAMENTO_CANCELADO: "Agendamento cancelado",
  APLICADA: "Aplicação registrada",
  APLICACAO_CORRIGIDA: "Aplicação corrigida",
}

export type AgeWindowWarning = "ANTES_DA_JANELA" | "DEPOIS_DA_JANELA"

export const AGE_WINDOW_WARNING_LABEL: Record<AgeWindowWarning, string> = {
  ANTES_DA_JANELA: "Aplicada antes da idade recomendada pelo calendário.",
  DEPOIS_DA_JANELA: "Aplicada depois da janela de idade recomendada pelo calendário.",
}

/** Limites da API (`400` acima disso). */
export const MAX_OUTSIDE_NOTE_LENGTH = 1000
export const MAX_PROFESSIONAL_NAME_LENGTH = 200
export const MAX_VACCINATION_REASON_LENGTH = 500

/** Meses completos aceitos no cadastro (a API é a palavra final). */
export const MAX_CHILD_AGE_MONTHS = 24

/** `YYYY-MM-DD` de hoje no fuso de Fortaleza, o mesmo que a API usa para Pendente/Atrasada. */
export function todayInFortaleza(): string {
  // `en-CA` formata como `YYYY-MM-DD`.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza" }).format(new Date())
}

/** `2026-12-16` → `16/12/2026`. Texto vazio vira "—". */
export function formatDay(value: string | null | undefined): string {
  if (value === null || value === undefined || value === "") {
    return "—"
  }
  const date = parseISO(value)
  return Number.isNaN(date.getTime()) ? "—" : format(date, "dd/MM/yyyy")
}

/** `appliedAt` pode vir como data (`YYYY-MM-DD`) ou ISO completo — mostra sempre só o dia. */
export function formatApplied(value: string | null): string {
  return formatDay(value === null ? null : value.slice(0, 10))
}

/** `scheduledDate` + `scheduledTime` → "10/01/2027 às 09:30". */
export function formatSchedule(date: string | null, time: string | null): string {
  if (date === null) {
    return "—"
  }
  return time === null ? formatDay(date) : `${formatDay(date)} às ${time}`
}

/** "Ao nascer", "2 meses"… */
export function ageMonthsLabel(months: number): string {
  if (months === 0) {
    return "Ao nascer"
  }
  return months === 1 ? "1 mês" : `${months} meses`
}

/** Idade em meses completos na data `at` (padrão: hoje), em `YYYY-MM-DD`. */
export function completedMonths(birthDate: string, at: string = todayInFortaleza()): number {
  const [by = 0, bm = 0, bd = 0] = birthDate.split("-").map(Number)
  const [ay = 0, am = 0, ad = 0] = at.split("-").map(Number)
  const months = (ay - by) * 12 + (am - bm) - (ad < bd ? 1 : 0)
  return Math.max(months, 0)
}

/** "5 meses", "1 ano e 3 meses". */
export function ageLabel(birthDate: string): string {
  const months = completedMonths(birthDate)
  if (months < 12) {
    return months === 1 ? "1 mês" : `${months} meses`
  }
  const years = Math.floor(months / 12)
  const rest = months % 12
  const yearsText = years === 1 ? "1 ano" : `${years} anos`
  if (rest === 0) {
    return yearsText
  }
  return `${yearsText} e ${rest === 1 ? "1 mês" : `${rest} meses`}`
}

/** `83999990000` → `(83) 99999-0000`. Tolera números incompletos enquanto digita. */
export function formatPhone(value: string): string {
  const digits = onlyDigits(value, 11)
  if (digits.length <= 2) {
    return digits === "" ? "" : `(${digits}`
  }
  const area = digits.slice(0, 2)
  const rest = digits.slice(2)
  const split = rest.length > 8 ? 5 : 4
  return rest.length <= split ? `(${area}) ${rest}` : `(${area}) ${rest.slice(0, split)}-${rest.slice(split)}`
}

/** Filtros da listagem de crianças. Todos vão na query de `GET /vaccination/children`. */
/** Faixas do filtro de idade (meses completos, inclusive) — comunicado 2026-12-23-vacinacao-filtro-por-idade. */
export const CHILD_AGE_RANGES = {
  UP_TO_5: { label: "Até 5 meses", minAgeMonths: undefined, maxAgeMonths: 5 },
  FROM_6_TO_11: { label: "6 a 11 meses", minAgeMonths: 6, maxAgeMonths: 11 },
  FROM_12_TO_24: { label: "12 a 24 meses", minAgeMonths: 12, maxAgeMonths: 24 },
} as const

export type ChildAgeRange = keyof typeof CHILD_AGE_RANGES

export const CHILD_AGE_RANGE_LIST = Object.keys(CHILD_AGE_RANGES) as ChildAgeRange[]

export type ChildrenFiltersValue = {
  search: string
  status: VaccinationChildStatus
  situation: DoseSituation | typeof ALL
  age: ChildAgeRange | typeof ALL
  /** Período da data da próxima dose (`nextFrom`/`nextTo`). */
  period: DateRange | undefined
}

export const EMPTY_CHILDREN_FILTERS: ChildrenFiltersValue = {
  search: "",
  status: CHILD_STATUS.EM_ACOMPANHAMENTO,
  situation: ALL,
  age: ALL,
  period: undefined,
}

export function isChildrenFiltersDirty(value: ChildrenFiltersValue): boolean {
  return (
    value.search !== "" ||
    value.status !== EMPTY_CHILDREN_FILTERS.status ||
    value.situation !== ALL ||
    value.age !== ALL ||
    value.period !== undefined
  )
}

/** Agrupa as doses por idade recomendada, em ordem crescente. Os grupos vêm da resposta, nunca fixos. */
export function groupByAge<T extends { recommendedAgeMonths: number }>(doses: readonly T[]) {
  const groups = new Map<number, T[]>()
  for (const dose of doses) {
    const list = groups.get(dose.recommendedAgeMonths)
    if (list === undefined) {
      groups.set(dose.recommendedAgeMonths, [dose])
    } else {
      list.push(dose)
    }
  }
  return [...groups.entries()].sort(([a], [b]) => a - b).map(([ageMonths, items]) => ({ ageMonths, items }))
}

/**
 * `location.state` aceito por `/vacinacao` — o sino abre a ficha da criança por ele. Vai no `state`, **não** na
 * query string: o nome e o id de uma criança não devem parar na URL/histórico.
 */
export type VaccinationLocationState = { childId?: string }

export function readVaccinationLocationState(state: unknown): string | null {
  if (typeof state !== "object" || state === null) return null
  const { childId } = state as Record<string, unknown>
  return typeof childId === "string" ? childId : null
}

/** Limites do calendário (contrato): idade de 0 a 24 meses, janela de 0 a 1000 dias. */
export const MAX_CALENDAR_AGE_MONTHS = 24
export const MAX_CALENDAR_WINDOW_DAYS = 1000
export const MAX_DOSE_LABEL_LENGTH = 60
export const MAX_CALENDAR_NOTES_LENGTH = 500
export const MAX_VACCINE_NAME_LENGTH = 100

/** "de 42 dias" / "até 30 dias" / "de 42 a 60 dias"; `null` quando não há janela. */
export function formatAgeWindow(minDays: number | null, maxDays: number | null): string | null {
  if (minDays === null && maxDays === null) return null
  if (minDays !== null && maxDays !== null) return `de ${minDays} a ${maxDays} dias de vida`
  return minDays !== null ? `a partir de ${minDays} dias de vida` : `até ${maxDays} dias de vida`
}
