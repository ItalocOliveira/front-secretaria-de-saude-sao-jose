import type { MouseEvent } from "react"
import { CopyIcon } from "lucide-react"

import { toast } from "@/components/ui/toast"
import { cn, formatDocument, onlyDigits } from "@/lib/utils"
import { formatPhone } from "@/lib/vaccination"

/**
 * CPF, CNS ou telefone em modo de consulta: clicar copia **só os dígitos**. Valor que não é um número completo
 * (mascarado `••• 1234`, cifrado, vazio) aparece como veio, sem botão — copiaria um número errado.
 */
export function CopyValue({
  value,
  kind,
  prefix,
  className,
}: {
  value: string
  kind: "CPF" | "CNS" | "Telefone" | "Documento"
  /** Texto antes do número (ex.: "CPF"), fora do que é copiado. */
  prefix?: string
  className?: string
}) {
  const digits = onlyDigits(value)
  const isPhone = kind === "Telefone"
  const sizes = isPhone ? [10, 11] : [11, 15]
  const copyable = /^[\d\s().-]+$/.test(value) && sizes.includes(digits.length)
  const text = copyable ? (isPhone ? formatPhone(digits) : formatDocument(digits)) : value
  const shown = prefix === undefined ? text : `${prefix} ${text}`

  if (!copyable) {
    return <span className={cn("tabular-nums", className)}>{shown}</span>
  }

  const copy = async (event: MouseEvent) => {
    // Dentro de linha clicável: copiar não abre o detalhe.
    event.stopPropagation()
    try {
      await navigator.clipboard.writeText(digits)
      toast.add({ title: `${kind} copiado` })
    } catch {
      toast.add({ title: "Não foi possível copiar", description: "Selecione o número e copie manualmente." })
    }
  }

  return (
    <button
      type="button"
      title={`Copiar ${kind === "Telefone" ? "telefone" : kind === "Documento" ? "documento" : kind}`}
      onClick={copy}
      className={cn(
        "inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-sm text-left tabular-nums outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      )}
    >
      {shown}
      <CopyIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  )
}
