import type { ReactNode } from "react"

import { cn } from "@/lib/utils"
import { UserAvatar } from "@/components/user-avatar"

/**
 * Uma fala das conversas do prontuário (esclarecimento do laudo e pendência de APAC): a própria à direita, a do
 * outro lado à esquerda, com foto, quem falou, o texto e o rodapé (quando e, se houver, a leitura).
 */
export function ChatBubble({
  mine,
  name,
  role,
  avatarUrl,
  text,
  footer,
  children,
}: {
  mine: boolean
  name: string
  role: string
  avatarUrl?: string | null
  text: string
  footer: string
  /** Anexos da mensagem. */
  children?: ReactNode
}) {
  return (
    <li className={cn("flex max-w-[90%] gap-2", mine ? "flex-row-reverse self-end" : "self-start")}>
      <UserAvatar name={name} src={avatarUrl} />
      <div className={cn("flex min-w-0 flex-col gap-1 rounded-lg px-3 py-2", mine ? "bg-primary/10" : "bg-muted")}>
        <span className="text-xs font-medium">
          {name} · {role}
        </span>
        <p className="text-sm break-words whitespace-pre-wrap">{text}</p>
        {children}
        <span className="text-xs text-muted-foreground tabular-nums">{footer}</span>
      </div>
    </li>
  )
}
