import type { DateRange } from "react-day-picker"

import { ALL } from "@/lib/apac-filters"

/**
 * Domínio de itens do almoxarifado — espelha o contrato de `/itens`.
 *
 * `erasableSyntaxOnly` proíbe `enum`, então os valores vivem em `const objects`
 * e os tipos são derivados deles (mesmo padrão de `src/lib/apac.ts`).
 */

export const ITEM_STATUS = {
  DISPONIVEL: "DISPONIVEL",
  EMPRESTADO: "EMPRESTADO",
} as const

export type ItemStatus = (typeof ITEM_STATUS)[keyof typeof ITEM_STATUS]

export const ITEM_STATUS_LABEL: Record<ItemStatus, string> = {
  DISPONIVEL: "Disponível",
  EMPRESTADO: "Emprestado",
}

/** Variante de `Badge` usada para cada status — só tokens semânticos. */
export const ITEM_STATUS_BADGE: Record<ItemStatus, "default" | "secondary" | "destructive" | "outline"> = {
  DISPONIVEL: "default",
  EMPRESTADO: "secondary",
}

export const ITEM_STATUS_LIST = Object.values(ITEM_STATUS)

/** Mesma regra do `GET /notifications`: `min_amount` `0` desliga o alerta. */
export function isLowStock(item: { amount: number; min_amount?: number | null }) {
  const min = item.min_amount ?? 0
  return min > 0 && item.amount < min
}

export const ITEM_TYPE = {
  MEDICAMENTO: "MEDICAMENTO",
  ODONTOLOGICO: "ODONTOLOGICO",
  LABORATORIAL: "LABORATORIAL",
  EXPEDIENTE: "EXPEDIENTE",
  INSUMO: "INSUMO",
  CONSUMO_GERAL: "CONSUMO_GERAL",
  MATERIAL_DE_LIMPEZA: "MATERIAL_DE_LIMPEZA",
  EQUIPAMENTO: "EQUIPAMENTO",
} as const

export type ItemType = (typeof ITEM_TYPE)[keyof typeof ITEM_TYPE]

export const ITEM_TYPE_LABEL: Record<ItemType, string> = {
  MEDICAMENTO: "Medicamento",
  ODONTOLOGICO: "Odontológico",
  LABORATORIAL: "Laboratorial",
  EXPEDIENTE: "Expediente",
  INSUMO: "Insumo",
  CONSUMO_GERAL: "Consumo geral",
  MATERIAL_DE_LIMPEZA: "Material de limpeza",
  EQUIPAMENTO: "Equipamento",
}

export const ITEM_TYPE_LIST = Object.values(ITEM_TYPE)

/** Movimento de estoque — lançado via `POST /itens/:id/movements` na tela de detalhe do produto. */
export const MOVEMENT_TYPE = {
  ENTRADA: "ENTRADA",
  SAIDA: "SAIDA",
} as const

export type MovementType = (typeof MOVEMENT_TYPE)[keyof typeof MOVEMENT_TYPE]

export const MOVEMENT_TYPE_LABEL: Record<MovementType, string> = {
  ENTRADA: "Entrada",
  SAIDA: "Saída",
}

/** Variante de `Badge` usada para cada movimento no extrato — só tokens semânticos. */
export const MOVEMENT_TYPE_BADGE: Record<MovementType, "default" | "secondary" | "destructive" | "outline"> = {
  ENTRADA: "default",
  SAIDA: "secondary",
}

export const MOVEMENT_TYPE_LIST = Object.values(MOVEMENT_TYPE)

/**
 * A API não restringe o `Content-Type` do upload — a chave no bucket é
 * `itens/<id>`, sem extensão. `accept` aqui é só UX (evitar que o usuário
 * escolha um arquivo que claramente não é foto).
 */
export const ITEM_IMAGE_MIME_ACCEPT = "image/*"

export function isImageFile(file: File): boolean {
  return file.type.startsWith("image/")
}

/** `location.state` aceito por `/almoxarifado` — o sino abre a listagem buscando o item e já mostra o detalhe. */
export type ItensLocationState = {
  search?: string
  itemId?: string
}

export function readItensLocationState(state: unknown): { search: string; itemId: string | null } {
  if (typeof state !== "object" || state === null) {
    return { search: "", itemId: null }
  }

  const { search, itemId } = state as Record<string, unknown>
  return { search: typeof search === "string" ? search : "", itemId: typeof itemId === "string" ? itemId : null }
}

/** Situação do estoque na listagem — derivada do saldo e do `min_amount`, não é campo da API. */
export type StockSituation = "SEM_ESTOQUE" | "BAIXO" | "NORMAL"

export function stockSituation(item: { amount: number; min_amount?: number | null }): StockSituation {
  if (item.amount <= 0) {
    return "SEM_ESTOQUE"
  }
  return isLowStock(item) ? "BAIXO" : "NORMAL"
}

export const STOCK_SITUATION_LABEL: Record<StockSituation, string> = {
  SEM_ESTOQUE: "Sem estoque",
  BAIXO: "Estoque baixo",
  NORMAL: "Normal",
}

export const STOCK_SITUATION_BADGE: Record<StockSituation, "destructive-soft" | "warning-soft" | "success-soft"> = {
  SEM_ESTOQUE: "destructive-soft",
  BAIXO: "warning-soft",
  NORMAL: "success-soft",
}

/** Dias do período padrão do almoxarifado (hoje incluso). */
export const DEFAULT_ITEM_PERIOD_DAYS = 7

/** Período padrão: os últimos 7 dias, de hoje para trás. */
export function defaultItemPeriodRange(now = new Date()): DateRange {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const from = new Date(today)
  from.setDate(today.getDate() - (DEFAULT_ITEM_PERIOD_DAYS - 1))
  return { from, to: today }
}

/** Intervalo fechado em horário local; sem período escolhido valem os últimos 7 dias. */
export function resolveItemPeriod(range: DateRange | undefined, now = new Date()) {
  const { from, to = from } = range?.from === undefined ? defaultItemPeriodRange(now) : range
  const start = from ?? now
  const last = to ?? start
  const end = new Date(last.getFullYear(), last.getMonth(), last.getDate(), 23, 59, 59, 999)
  return {
    start: new Date(start.getFullYear(), start.getMonth(), start.getDate()),
    end,
    /** Período que chega até hoje: o saldo final é o estoque atual. */
    endsNow: end.getTime() >= now.getTime(),
  }
}

export type ItemPeriodSummary = {
  /** Saldo no início do período. */
  previous: number
  entries: number
  outputs: number
  /** Saldo no fim do período (igual a `amount` quando o período termina hoje). */
  current: number
  /** `dateTime` da movimentação mais recente do item, em qualquer data. */
  lastMovementAt: string | null
}

/**
 * Colunas do período calculadas a partir do histórico **do próprio item** (`movements` vem
 * completo em cada item de `GET /itens`). Nada é somado entre itens: os totais gerais vêm do
 * `inventory` de `POST /reports/apacs`, porque a listagem é paginada.
 */
export function summarizeItemPeriod(
  item: { amount: number; movements: { movementType: MovementType; amount: number; dateTime: string }[] },
  period: { start: Date; end: Date }
): ItemPeriodSummary {
  const start = period.start.getTime()
  const end = period.end.getTime()
  let entries = 0
  let outputs = 0
  // Movimentações depois do fim do período: desfeitas para chegar ao saldo daquela data.
  let after = 0
  let lastMovementAt: string | null = null
  let lastTime = -Infinity

  for (const movement of item.movements) {
    const time = new Date(movement.dateTime).getTime()
    const signed = movement.movementType === MOVEMENT_TYPE.ENTRADA ? movement.amount : -movement.amount
    if (time > lastTime) {
      lastTime = time
      lastMovementAt = movement.dateTime
    }
    if (time > end) {
      after += signed
    } else if (time >= start) {
      if (signed > 0) {
        entries += signed
      } else {
        outputs -= signed
      }
    }
  }

  const current = item.amount - after
  return { previous: current - entries + outputs, entries, outputs, current, lastMovementAt }
}

/** Filtros da tela do almoxarifado. Busca e situação vão para `GET /itens`. */
export type ItensFiltersValue = {
  search: string
  status: ItemStatus | typeof ALL
  /**
   * Não filtra a lista: define o período das colunas de entradas/saídas e dos indicadores.
   * `undefined` = últimos 7 dias (`defaultItemPeriodRange`).
   */
  period: DateRange | undefined
}

export const EMPTY_ITENS_FILTERS: ItensFiltersValue = { search: "", status: ALL, period: undefined }

/** Limite do comprovante de movimentação na API (imagem de até 10 MB). */
export const MAX_MOVEMENT_IMAGE_BYTES = 10 * 1024 * 1024
