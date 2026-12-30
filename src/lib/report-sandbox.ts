/** `POST /reports/apacs` no modo de teste: conta as APACs, o almoxarifado e o estoque do laboratório locais. */
import type { ApacDto } from "@/api/apacs"
import type { ApacsReport, ApacsReportRequest, ReportInventory } from "@/api/reports"
import { sandboxItens } from "@/lib/itens-sandbox"
import { ITEM_STATUS_LIST, ITEM_TYPE_LIST, isLowStock } from "@/lib/itens"
import { sandboxLabInventory } from "@/lib/laboratory-sandbox"

const PENDING: ApacDto["status"][] = ["PENDENTE", "INSERIDO", "EM_ANALISE"]
const DAY_MS = 86_400_000
/** `YYYY-MM-DD` no horário da Paraíba (UTC-3). */
const localDay = (iso: string) => new Date(Date.parse(iso) - 3 * 3_600_000).toISOString().slice(0, 10)

function countBy<T>(rows: T[], key: (row: T) => string) {
  const counts: Record<string, number> = {}
  for (const row of rows) counts[key(row)] = (counts[key(row)] ?? 0) + 1
  return counts
}

function inventory(start: string, end: string): ReportInventory {
  const items = sandboxItens()
  const movements = items.flatMap((item) => item.movements).filter((m) => m.dateTime >= start && m.dateTime <= end)
  const total = (rows: typeof movements) => ({
    count: rows.length,
    units: rows.reduce((sum, row) => sum + row.amount, 0),
  })
  const entries = total(movements.filter((m) => m.movementType === "ENTRADA"))
  const outputs = movements.filter((m) => m.movementType === "SAIDA")
  const sum = (rows: typeof items) => rows.reduce((units, item) => units + item.amount, 0)
  return {
    stock: {
      totalItems: items.length,
      totalUnits: sum(items),
      lowStockCount: items.filter(isLowStock).length,
      byType: Object.fromEntries(
        ITEM_TYPE_LIST.map((type) => {
          const rows = items.filter((item) => item.type === type)
          return [type, { items: rows.length, units: sum(rows) }]
        })
      ),
      byStatus: Object.fromEntries(
        ITEM_STATUS_LIST.map((status) => [status, items.filter((item) => item.status === status).length])
      ),
    },
    movementsInPeriod: {
      entries,
      outputs: total(outputs),
      balance: entries.units - total(outputs).units,
      outputsByDestination: Object.fromEntries(
        [...new Set(outputs.map((m) => m.destination))].map((destination) => [
          destination,
          total(outputs.filter((m) => m.destination === destination)),
        ])
      ),
      topOutputItems: items
        .map((item) => ({
          id: item.id,
          name: item.name,
          type: item.type,
          amount: item.amount,
          units: total(outputs.filter((m) => m.itemId === item.id)).units,
        }))
        .filter((item) => item.units > 0)
        .sort((a, b) => b.units - a.units)
        .slice(0, 10),
    },
  }
}

export function sandboxReport(apacs: ApacDto[], body: ApacsReportRequest): ApacsReport {
  const now = new Date()
  const startDate = new Date(
    body.startDate ?? new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
  ).toISOString()
  const endDate = new Date(body.endDate ?? now.toISOString()).toISOString()
  const length = Date.parse(endDate) - Date.parse(startDate)
  const previousPeriod = {
    startDate: new Date(Date.parse(startDate) - length - 1).toISOString(),
    endDate: new Date(Date.parse(startDate) - 1).toISOString(),
  }
  const within = (from: string, to: string) => apacs.filter((a) => a.createdAt >= from && a.createdAt <= to)
  const current = within(startDate, endDate)
  const previousTotal = within(previousPeriod.startDate, previousPeriod.endDate).length
  const difference = current.length - previousTotal
  const queue = apacs.filter((a) => PENDING.includes(a.status))
  const interval = body.interval ?? "day"
  const step = interval === "week" ? 7 : 1
  const perDay = countBy(current, (a) => localDay(a.createdAt))
  const points: { date: string; count: number }[] = []
  const last = Date.parse(localDay(endDate))
  for (let day = Date.parse(localDay(startDate)); day <= last; day += step * DAY_MS) {
    let count = 0
    for (let offset = 0; offset < step; offset++) {
      count += perDay[new Date(day + offset * DAY_MS).toISOString().slice(0, 10)] ?? 0
    }
    points.push({ date: new Date(day).toISOString().slice(0, 10), count })
  }

  return {
    period: { startDate, endDate },
    totalCreatedINperiod: current.length,
    comparisonWithPreviousPeriod: {
      previousPeriod,
      previousTotal,
      difference,
      percentChange: previousTotal === 0 ? null : (difference / previousTotal) * 100,
    },
    countByStatusInPeriod: countBy(current, (a) => a.status),
    countByStatus: countBy(apacs, (a) => a.status),
    countByProcedureInPeriod: countBy(current, (a) => a.procedure),
    countByPriorityInPeriod: countBy(current, (a) => a.priority),
    countByAcsInPeriod: countBy(current, (a) => a.acs),
    countByMunicipalityInPeriod: countBy(current, (a) => a.municipality ?? "NAO_INFORMADO"),
    pendingQueue: {
      statuses: PENDING,
      total: queue.length,
      byPriority: { URGENTE: 0, ELETIVO: 0, ...countBy(queue, (a) => a.priority) },
    },
    createdOverTime: { interval, timeZone: "America/Fortaleza", points },
    inventory: inventory(startDate, endDate),
    labInventory: sandboxLabInventory(startDate, endDate),
  }
}
