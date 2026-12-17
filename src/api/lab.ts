import { request } from "@/api/client"
export type Place = "UNIDADE" | "DOMICILIO"
export type Exam = { id: string; name: string; category: string }
export type Slot = {
  id: string
  starts_at: string
  remaining: number
  capacity: number
  blocked: boolean
  location: Place
}
export type Order = {
  hasNotes: boolean
  requester: string
  scheduled_for: string | null
  documentLabel: string
  pdfs: number
  updated_at: string
  id: string
  state: string
  result: string
  review: string
  overbooked: boolean
  exams?: string[]
  phone?: string | null
  address?: string | null
  number: number
  created_at: string
  patient: { name: string }
  location: Place
  slot: Pick<Slot, "id" | "starts_at"> | null
}
export type Detail = {
  requesterId: string | null
  document: string
  selections: { exam_id: string; name: string }[]
  events: { action: string; created_at: string }[]
  requester: string
  phone: string | null
  address: string | null
  notes: string | null
  exams: string[]
  history: { reason: string | null; authorized_name: string | null; starts_at: string; created_at: string }[]
}
export type NewOrder = {
  requesterId?: string
  visit?: { street: string; number: string; district: string; city: string; reference: string }
  name: string
  document: string
  slotId?: string
  location: Place
  phone: string
  requester: string
  address?: string
  notes: string
  exams: string[]
}
export const lab = {
  orders: (signal: AbortSignal) => request<Order[]>("/laboratory/orders", { signal }),
  exams: (signal: AbortSignal) => request<Exam[]>("/laboratory/exams", { signal }),
  slots: (signal: AbortSignal) => request<Slot[]>("/laboratory/slots", { signal }),
  detail: (id: string, signal: AbortSignal) => request<Detail>("/laboratory/orders/" + id, { signal }),
  create: (body: NewOrder) => request<{ id: string; number: number }>("/laboratory/orders", { method: "POST", body }),
  slot: (body: { startsAt: string; capacity: number; location: Place }) =>
    request<{ id: string }>("/laboratory/slots", { method: "POST", body }),
  book: (body: { orderId: string; slotId: string; previousSlotId: string | null }) =>
    request<{ id: string }>("/laboratory/bookings", { method: "POST", body }),
}
