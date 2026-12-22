// Código de protocolo da APAC (`APAC26-4821-K`) e da ficha do laboratório (`LAB26-4821-K`). Comunicado
// 2026-12-22-codigos-apac-e-ficha-o-que-mudar: mostrar o código, sem "nº" ou "#"; o número antigo só se ele vier vazio.

export const codeOrNumber = (code: string | null | undefined, number: number, prefix = "") =>
  code || `${prefix}${number}`

const FULL_CODE = /^(APAC|LAB)\d{2}-?\d{4}-?[A-HJ-NP-Z]$/i

/** Os filtros por ficha só aceitam um número ou um código completo; qualquer outro texto responde `400`. */
export const isNumberOrCode = (value: string) => /^\d{1,9}$/.test(value) || FULL_CODE.test(value)

/** Compara códigos sem diferenciar maiúsculas nem hífen. */
export const normalizeCode = (value: string) => value.replace(/-/g, "").toUpperCase()

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"

/** Só o modo de teste: código fictício e estável a partir do número. */
export function sandboxCode(kind: "APAC" | "LAB", number: number) {
  const digits = kind === "LAB" ? 4000 + number : number
  const year = String(new Date().getFullYear()).slice(2)
  return `${kind}${year}-${String(digits % 10000).padStart(4, "0")}-${LETTERS[digits % LETTERS.length]}`
}
