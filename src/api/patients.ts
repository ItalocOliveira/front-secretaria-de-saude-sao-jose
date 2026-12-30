import { request, type RequestOptions } from "@/api/client"
import { patientSandboxCall } from "@/lib/patient-sandbox"
import { PATIENT_SANDBOX_ROLES } from "@/lib/permissions"
import { decodeToken, getToken } from "@/lib/session"

/**
 * Ficha do paciente — comunicado `.docs/att-backend/2026-12-22-ficha-do-paciente.md`. A busca é `POST` para CPF/CNS
 * não irem na URL.
 */
export type Patient = {
  id: string
  name: string
  cpf: string | null
  cns: string | null
  phone: string | null
  /** `YYYY-MM-DD`. */
  birthDate: string | null
  /** Onde o paciente mora. */
  municipality: string | null
}
/** `POST /patients`: CPF ou CNS obrigatório; `409` quando o documento já tem ficha. */
export type CreatePatientPayload = Omit<Patient, "id">
export type PatientUpdate = Partial<Pick<Patient, "name" | "cpf" | "cns" | "phone" | "birthDate" | "municipality">>
export type PatientChange = {
  field: "name" | "cpf" | "cns" | "phone" | "birthDate" | "municipality"
  from: string | null
  to: string | null
  actorName: string
  createdAt: string
}

async function call<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = getToken()
  const role = token === null ? undefined : decodeToken(token)?.role
  if (role !== undefined && PATIENT_SANDBOX_ROLES.includes(role)) {
    return patientSandboxCall(path, options) as T
  }
  return request<T>(path, options)
}

export const createPatient = (payload: CreatePatientPayload) =>
  call<Patient>("/patients", { method: "POST", body: payload })

export const searchPatient = (document: { cpf: string } | { cns: string }) =>
  call<Patient>("/patients/search", { method: "POST", body: document })

export const updatePatient = (id: string, payload: PatientUpdate) =>
  call<Patient>(`/patients/${encodeURIComponent(id)}`, { method: "PATCH", body: payload })

export const listPatientHistory = (id: string, signal?: AbortSignal) =>
  call<PatientChange[]>(`/patients/${encodeURIComponent(id)}/history`, { signal })
