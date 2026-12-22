import { formatProntuarioInstant } from "@/lib/prontuario"
import { initialsOf } from "@/lib/profile"
import { cn } from "@/lib/utils"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"

/** No laudo do laboratório: avatar do médico solicitante, azul em "Visualizado" e verde em "Analisado". */
export function RequesterStatus({
  readAt,
  readName,
  analyzedAt,
}: {
  readAt: string | null
  readName: string | null
  analyzedAt: string | null
}) {
  if (readAt === null) {
    return <p className="text-sm text-muted-foreground">Não visualizado pelo médico solicitante.</p>
  }

  return (
    <div className="flex items-center gap-2">
      <Avatar>
        <AvatarFallback className={cn(analyzedAt === null ? "bg-info/15 text-info" : "bg-success/15 text-success")}>
          {initialsOf(readName ?? "?")}
        </AvatarFallback>
      </Avatar>
      <div className="flex flex-col text-sm">
        <span>
          Visualizado por {readName ?? "—"} em {formatProntuarioInstant(readAt)}
        </span>
        {analyzedAt === null ? null : <span>Analisado em {formatProntuarioInstant(analyzedAt)}</span>}
      </div>
    </div>
  )
}
