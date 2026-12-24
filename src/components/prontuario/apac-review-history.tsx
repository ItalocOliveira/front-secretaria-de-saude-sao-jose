import { useState, type ReactNode } from "react"
import { ChevronLeftIcon, ChevronRightIcon, CornerUpLeftIcon } from "lucide-react"

import { useApacHistory } from "@/hooks/use-prontuario"
import type { ReviewDetail } from "@/api/prontuario"
import { formatProntuarioInstant, REVIEW_REASON_LABEL, REVIEW_STATE_BADGE, REVIEW_STATE_LABEL } from "@/lib/prontuario"
import { cn } from "@/lib/utils"
import { Attachments } from "@/components/prontuario/attachments"
import { ErrorAlert, ListSkeleton } from "@/components/prontuario/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { UserAvatar } from "@/components/user-avatar"

/**
 * Uma fala da devolução: foto, quem enviou (grande), o papel dele, para quem e quando. Com `emphasis`, é a mensagem
 * que se veio ler (a janela do médico): texto maior e caixa em destaque.
 */
export function Message({
  emphasis = false,
  kind,
  from,
  fromRole,
  photo,
  to,
  at,
  text,
  children,
}: {
  kind: "Pedido" | "Resposta"
  from: string
  fromRole: string
  photo?: string | null
  to: string
  at: string
  text: string
  emphasis?: boolean
  children?: ReactNode
}) {
  return (
    <article className="flex gap-3">
      <UserAvatar name={from} src={photo} size="lg" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <header className="flex flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-semibold">{from}</span>
            <Badge variant={kind === "Pedido" ? "warning" : "info"}>
              {fromRole} · {kind === "Pedido" ? "pediu" : "respondeu"}
            </Badge>
          </div>
          <span className="text-xs text-muted-foreground">
            Para <span className="font-medium text-foreground">{to}</span> · {at}
          </span>
        </header>
        <div
          className={cn(
            "flex flex-col gap-2 rounded-lg rounded-tl-none border p-3",
            kind === "Pedido" ? "bg-muted/50" : "border-primary/40 bg-primary/10",
            emphasis && "gap-3 border-warning/50 bg-warning/10 p-4"
          )}
        >
          <p className={cn("break-words whitespace-pre-wrap", emphasis ? "text-base leading-relaxed" : "text-sm")}>
            {text}
          </p>
          {children}
        </div>
      </div>
    </article>
  )
}

function Round({ review, onRequestMore }: { review: ReviewDetail; onRequestMore?: (reviewId: string) => void }) {
  return (
    <li className="flex flex-col gap-4 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
        <span className="text-sm text-muted-foreground">
          {review.round}ª devolução · {REVIEW_REASON_LABEL[review.reason]}
        </span>
        <Badge variant={REVIEW_STATE_BADGE[review.state]}>{REVIEW_STATE_LABEL[review.state]}</Badge>
      </div>

      <Message
        kind="Pedido"
        from={review.requestedByName}
        fromRole="Regulação"
        photo={review.requestedByAvatarUrl}
        to={review.assignedTo.name}
        at={formatProntuarioInstant(review.requestedAt)}
        text={review.request}
      >
        <Attachments
          reviewId={review.id}
          side="PEDIDO"
          openAs="PEDIDO"
          attachments={review.attachments}
          canAttach={review.respondedAt === null && review.closure === null}
        />
      </Message>

      {review.response === null ? (
        <p className="text-sm text-muted-foreground">
          {review.firstReadAt === null
            ? `${review.assignedTo.name} ainda não leu o pedido.`
            : `${review.assignedTo.name} leu em ${formatProntuarioInstant(review.firstReadAt)} e ainda não respondeu.`}
        </p>
      ) : (
        <Message
          kind="Resposta"
          from={review.respondedByName ?? review.assignedTo.name}
          fromRole="Médico"
          photo={review.assignedToAvatarUrl}
          to={review.requestedByName}
          at={formatProntuarioInstant(review.respondedAt)}
          text={review.response}
        >
          <Attachments
            reviewId={review.id}
            side="RESPOSTA"
            openAs="PEDIDO"
            attachments={review.attachments}
            canAttach={false}
          />
        </Message>
      )}

      {review.statusMessage === null ? null : (
        <p className="border-t pt-2 text-xs text-muted-foreground">{review.statusMessage}</p>
      )}

      {review.state === "REVISADA" && onRequestMore !== undefined ? (
        <Button size="sm" variant="outline" className="self-end" onClick={() => onRequestMore(review.id)}>
          <CornerUpLeftIcon data-icon="inline-start" />
          Novo complemento
        </Button>
      ) : null}
    </li>
  )
}

/** Devoluções de uma APAC, **uma por vez**: abre na mais nova; as setas andam para as anteriores. */
export function ApacReviewHistory({
  apacId,
  onRequestMore,
}: {
  apacId: string
  /** Só a Regulação passa: mostra "Novo complemento" na devolução já respondida. */
  onRequestMore?: (reviewId: string) => void
}) {
  const history = useApacHistory(apacId)
  // `null` = a mais nova, inclusive uma que acabou de ser encaminhada.
  const [selected, setSelected] = useState<number | null>(null)
  if (history.data === undefined) {
    return history.error === null ? <ListSkeleton /> : <ErrorAlert error={history.error} />
  }
  const rounds = history.data.data.toSorted((a, b) => a.round - b.round)
  if (rounds.length === 0) {
    return <p className="text-sm text-muted-foreground">Esta APAC ainda não foi encaminhada ao médico.</p>
  }
  const found = rounds.findIndex((review) => review.round === selected)
  const index = found === -1 ? rounds.length - 1 : found

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {rounds.length === 1 ? null : (
        <nav className="flex items-center justify-between gap-2" aria-label="Devoluções da APAC">
          <Button
            size="sm"
            variant="outline"
            disabled={index === 0}
            onClick={() => setSelected(rounds[index - 1].round)}
          >
            <ChevronLeftIcon data-icon="inline-start" />
            Anterior
          </Button>
          <span className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
            {index + 1} de {rounds.length}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={index === rounds.length - 1}
            onClick={() => setSelected(rounds[index + 1].round)}
          >
            Próxima
            <ChevronRightIcon data-icon="inline-end" />
          </Button>
        </nav>
      )}
      <ul className="flex flex-col">
        <Round key={rounds[index].id} review={rounds[index]} onRequestMore={onRequestMore} />
      </ul>
    </div>
  )
}
