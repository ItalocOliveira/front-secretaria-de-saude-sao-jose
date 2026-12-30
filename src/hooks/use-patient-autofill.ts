import { useEffect, useEffectEvent, useRef, useState } from "react"

import { ApiError } from "@/api/client"
import { searchPatient, type Patient } from "@/api/patients"
import { isValidCpf } from "@/lib/utils"

const FIELDS = ["name", "cpf", "cns", "phone", "birthDate", "municipality"] as const
type PatientFields = Partial<Record<(typeof FIELDS)[number], string>>
type Document = { type: "cpf" | "cns"; value: string }

export type PatientAutofillState = { status: "idle" | "searching" | "found"; error: string | null }
const IDLE: PatientAutofillState = { status: "idle", error: null }

/** CPF mascarado (modo de teste) ou incompleto não entra no formulário. */
const usable = (field: keyof PatientFields, value: string) =>
  (field !== "cpf" || /^\d{11}$/.test(value)) && (field !== "cns" || /^\d{15}$/.test(value))

/**
 * Preenche o formulário de quem já tem ficha quando o CPF ou o CNS fica completo (comunicado
 * 2026-12-30-preenchimento-do-paciente). Cada busca entra no registro de atividade: uma por documento. Se o documento
 * mudar, apaga o que foi preenchido sozinho (o que o usuário alterou depois fica). CPF/CNS e a resposta ficam só na
 * memória do componente.
 */
export function usePatientAutofill({
  cpf = "",
  cns = "",
  current,
  onFill,
  enabled = true,
}: {
  cpf?: string
  cns?: string
  /** O que o formulário tem hoje, nos campos que ele aceita preencher. */
  current: PatientFields
  onFill: (fields: PatientFields) => void
  enabled?: boolean
}): PatientAutofillState {
  const [state, setState] = useState<PatientAutofillState>(IDLE)
  const source = useRef<Document | null>(null)
  const filled = useRef<PatientFields>({})
  /** `null` = já buscado e sem ficha. */
  const searches = useRef(new Map<string, Promise<Patient | null>>())

  /** Apaga o preenchimento de um documento que já não está no campo e devolve o documento a buscar. */
  const prepare = useEffectEvent((): Document[] => {
    const documents = { cpf, cns }
    if (cpf === "" && cns === "") searches.current.clear()

    const previous = source.current
    if (previous !== null) {
      if (documents[previous.type] === previous.value) return []
      const cleared: PatientFields = {}
      for (const field of FIELDS) {
        if (field === previous.type || filled.current[field] === undefined) continue
        if (current[field] === filled.current[field]) cleared[field] = ""
      }
      source.current = null
      filled.current = {}
      if (cleared.cpf === "") documents.cpf = ""
      if (cleared.cns === "") documents.cns = ""
      if (Object.keys(cleared).length > 0) onFill(cleared)
    }

    setState(IDLE)
    const candidates: Document[] = []
    if (isValidCpf(documents.cpf)) candidates.push({ type: "cpf", value: documents.cpf })
    if (documents.cns.length === 15) candidates.push({ type: "cns", value: documents.cns })
    return candidates
  })

  const fill = useEffectEvent((patient: Patient, document: Document) => {
    const next: PatientFields = {}
    for (const field of FIELDS) {
      const value = patient[field]
      // Campo que o formulário não tem, ou o próprio documento digitado, fica como está.
      if (!(field in current) || field === document.type || !value || !usable(field, value)) continue
      if (current[field] !== value) next[field] = value
    }
    source.current = document
    filled.current = next
    setState({ status: "found", error: null })
    if (Object.keys(next).length > 0) onFill(next)
  })

  useEffect(() => {
    if (!enabled) return
    let stale = false

    const lookup = async ([document, ...rest]: Document[]) => {
      const key = `${document.type}:${document.value}`
      let search = searches.current.get(key)
      if (search === undefined) {
        setState({ status: "searching", error: null })
        search = searchPatient(document.type === "cpf" ? { cpf: document.value } : { cns: document.value }).catch(
          (error: unknown) => {
            if (error instanceof ApiError && error.status === 404) return null
            // Falha passageira: vale tentar de novo quando o documento for digitado outra vez.
            searches.current.delete(key)
            throw error
          }
        )
        searches.current.set(key, search)
      }

      try {
        const patient = await search
        if (stale) return
        if (patient !== null) fill(patient, document)
        else if (rest.length > 0) await lookup(rest)
        else setState(IDLE)
      } catch (error) {
        if (stale) return
        // Só o `400` é do campo; sem a busca o cadastro segue normalmente.
        const message = error instanceof ApiError && error.status === 400 ? error.message : null
        setState({ status: "idle", error: message })
      }
    }

    const candidates = prepare()
    if (candidates.length > 0) void lookup(candidates)

    return () => {
      stale = true
    }
  }, [cpf, cns, enabled])

  return state
}
