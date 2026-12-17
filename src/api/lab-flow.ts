import { request } from "@/api/client"
import { uploadApacPdf } from "@/api/apacs"
import type { Order, Place } from "@/api/lab"
export type View = "all" | "waiting" | "agenda" | "results"
export type Criteria = {
  mode: View
  page: number
  query: string
  day?: string
  location?: string
  result?: string
  review?: string
  state?: string
  from?: string
  to?: string
}
export type Schedule = {
  id: string
  starts_at: string
  capacity: number
  location: Place
  blocked: boolean
  _count: { orders: number }
}
export type CatalogEntry = { id: string; name: string; category: string; enabled: boolean; global: boolean }
export type Report = {
  version: number
  replaces_id: string | null
  correction_reason: string | null
  rejection_reason: string | null
  released_at: string | null
  released_name: string | null
  rejected_at: string | null
  superseded_at: string | null
  id: string
  exam_ids: string[]
  notes: string | null
  confirmed_at: string
}
export type StockItem = {
  id: string
  name: string
  protocol_number: number
  labStock: {
    minimum: number
    unit: string
    shelf: string
    lots: { id: string; amount: number; code: string; expiry: string }[]
  }
}
export type Equipment = {
  supplies: { item_id: string }[]
  id: string
  name: string
  code: string
  sector: string
  services: {
    id: string
    started: string
    finished: string | null
    expected: string | null
    owner: string
    notes: string
  }[]
}
const post = <T>(path: string, body: unknown, signal?: AbortSignal) =>
  request<T>("/laboratory/" + path, { method: "POST", body, signal })
export type HistoryQuery = { page: number; item?: string; from?: string; to?: string }
export type Movement = {
  item_id: string
  id: string
  name: string
  actor: string
  operation: string
  amount: number
  destination: string
  lot: string
  note: string | null
  created_at: string
}
function fileTarget(url: string) {
  const target = new URL(url)
  return import.meta.env.DEV && import.meta.env.MODE === "lab" && target.origin === "http://127.0.0.1:4594"
    ? "/lab-files" + target.pathname + target.search
    : url
}
export const flow = {
  doctors: (signal: AbortSignal) => request<{ id: string; name: string }[]>("/laboratory/doctors", { signal }),
  summary: (signal: AbortSignal) => request<Record<string, number>>("/laboratory/summary", { signal }),
  history: (data: HistoryQuery, signal: AbortSignal) =>
    post<{ items: Movement[]; total: number }>("stock/history", data, signal),
  search: (criteria: Criteria, signal: AbortSignal) =>
    post<{ items: Order[]; total: number }>("search", criteria, signal),
  calendar: (month: string, signal: AbortSignal) => post<Schedule[]>("calendar", { month }, signal),
  catalog: (signal: AbortSignal) => request<CatalogEntry[]>("/laboratory/catalog", { signal }),
  stock: (signal: AbortSignal) => request<StockItem[]>("/laboratory/stock", { signal }),
  assets: (signal: AbortSignal) => request<Equipment[]>("/laboratory/assets", { signal }),
  reports: (id: string, signal: AbortSignal) => post<Report[]>("reports/list", { id }, signal),
  change: ({ path, body }: { path: string; body: object }) => post<{ id?: string; count?: number }>(path, body),
  open: async (id: string) => {
    const { url } = await post<{ url: string }>("reports/open", { id })
    const response = await fetch(fileTarget(url), {
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
    })
    if (!response.ok) throw new Error("PDF indisponível")
    const bytes = await response.arrayBuffer()
    const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (b) =>
      b.toString(16).padStart(2, "0")
    ).join("")
    await post("reports/loaded", { id, digest })
    return new Blob([bytes], { type: "application/pdf" })
  },
  upload: async ({
    file,
    ...data
  }: { file: File; notes: string; id: string } & ({ exams: string[] } | { previous: string; reason: string })) => {
    if (!file.size || file.size > 20 * 1024 * 1024 || file.type !== "application/pdf")
      throw new Error("Selecione um PDF de até 20 MB.")
    const draft = await post<{ id: string; uploadUrl: string }>(
      "previous" in data ? "reports/correct" : "reports",
      data
    )
    await uploadApacPdf(fileTarget(draft.uploadUrl), file)
    return post("reports/confirm", { id: draft.id })
  },
}
