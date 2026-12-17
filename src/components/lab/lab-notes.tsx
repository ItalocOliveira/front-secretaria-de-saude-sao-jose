import { useState } from "react"
import { LockKeyholeIcon, MessageSquareTextIcon } from "lucide-react"
import { Textarea } from "@/components/ui/textarea"

export function NoteField({
  report = false,
  initial = "",
  onEdit,
}: {
  report?: boolean
  initial?: string
  onEdit?: (text: string) => void
}) {
  const [size, setSize] = useState(initial.length)
  const limit = report ? 1500 : 1000
  const Icon = report ? MessageSquareTextIcon : LockKeyholeIcon
  const title = report ? "Observações para a médica" : "Anotações internas"
  return (
    <div className="grid min-w-0 gap-2 rounded-xl border bg-muted/20 p-3 text-sm focus-within:border-primary/50">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-medium">
          <Icon className="size-4 text-primary" />
          {title}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {size} / {limit}
        </span>
      </div>
      <Textarea
        name="notes"
        aria-label={title}
        maxLength={limit}
        defaultValue={initial}
        onChange={(e) => {
          setSize(e.target.value.length)
          onEdit?.(e.target.value)
        }}
        className="max-h-52 min-h-24 resize-y rounded-xl bg-background p-3 leading-relaxed"
        placeholder={
          report
            ? "Escreva informações complementares sobre este laudo"
            : "Registre orientações de contato, coleta ou visita"
        }
      />
      <p className="text-xs text-muted-foreground">
        {report
          ? "O texto acompanha esta versão do laudo."
          : "Somente a equipe do laboratório pode ler. O texto não acompanha o laudo."}
      </p>
    </div>
  )
}

export function NoteDisplay({ text, report = false }: { text: string; report?: boolean }) {
  const Icon = report ? MessageSquareTextIcon : LockKeyholeIcon
  return (
    <div className="grid min-w-0 gap-1.5 rounded-xl border bg-muted/25 p-3 text-sm">
      <span className="flex items-center gap-2 font-medium">
        <Icon className="size-4 text-primary" />
        {report ? "Observações para a médica" : "Anotações internas"}
      </span>
      <p className="max-h-48 overflow-y-auto leading-relaxed wrap-anywhere whitespace-pre-wrap">{text}</p>
    </div>
  )
}
