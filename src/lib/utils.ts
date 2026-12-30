import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

/**
 * Função utilitária para combinar classes CSS de forma condicional e otimizada.
 * @param inputs - Uma lista de valores de classe que podem ser strings, objetos ou arrays.
 * @returns Uma string contendo as classes combinadas e otimizadas.
 *
 * @example
 * ```ts
 * cn("class1", { "class2": true }, ["class3", "class4"])
 * // => "class1 class2 class3 class4"
 * ```
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Remove tudo que não for dígito; opcionalmente trunca (ex.: CPF = 11, CNS = 15). */
export function onlyDigits(value: string, maxLength?: number) {
  const digits = value.replaceAll(/\D/g, "")
  return maxLength === undefined ? digits : digits.slice(0, maxLength)
}

/** Formata progressivamente para `000.000.000-00` — aceita dígitos crus ou já mascarados. */
export function formatCpf(value: string) {
  const digits = onlyDigits(value, 11)
  const [, p1, p2, p3, p4] = digits.match(/^(\d{0,3})(\d{0,3})?(\d{0,3})?(\d{0,2})?$/) ?? []

  return [p1, p2 && `.${p2}`, p3 && `.${p3}`, p4 && `-${p4}`].filter(Boolean).join("")
}

/**
 * CPF (`000.000.000-00`) ou CNS (`000 0000 0000 0000`) completo, só para exibição.
 * Qualquer outra coisa volta como veio — ex.: o `••• 1234` do modo de teste.
 */
export function formatDocument(value: string) {
  if (/^\d{11}$/.test(value)) return formatCpf(value)
  if (/^\d{15}$/.test(value)) return value.replace(/^(\d{3})(\d{4})(\d{4})(\d{4})$/, "$1 $2 $3 $4")
  return value
}

/** Confere os dois dígitos verificadores e recusa sequências repetidas (`11111111111`) — igual à API. */
export function isValidCpf(value: string) {
  const digits = onlyDigits(value)
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false

  const checkDigit = (length: number) => {
    let sum = 0
    for (let i = 0; i < length; i++) sum += Number(digits[i]) * (length + 1 - i)
    const rest = (sum * 10) % 11
    return rest === 10 ? 0 : rest
  }

  return checkDigit(9) === Number(digits[9]) && checkDigit(10) === Number(digits[10])
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(0)} KB`
  return `${(kb / 1024).toFixed(1)} MB`
}

/** `YYYY-MM-DD` → `DD/MM/AAAA`, sem passar por `Date` (fuso). */
export const formatIsoDate = (date: string) => date.split("-").reverse().join("/")
