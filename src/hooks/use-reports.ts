import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { getApacsReport, type ApacsReportRequest } from "@/api/reports"

export const REPORTS_QUERY_KEY = ["reports"] as const

/** `enabled: false` para quem não tem `REPORT_ROLES` — a API responde `403`. */
export function useApacsReport(body: ApacsReportRequest, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    // É `POST`, mas só lê: os filtros vão no corpo, então entram na chave.
    queryKey: [...REPORTS_QUERY_KEY, "apacs", body.startDate ?? null, body.endDate ?? null, body.interval ?? "day"],
    queryFn: ({ signal }) => getApacsReport(body, signal),
    enabled,
    // Trocar o período mantém o relatório anterior na tela até o novo chegar.
    placeholderData: keepPreviousData,
  })
}
