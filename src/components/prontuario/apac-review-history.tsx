import { useApacHistory } from "@/hooks/use-prontuario"
import type { ReviewDetail } from "@/api/prontuario"
import { formatProntuarioInstant, REVIEW_REASON_LABEL, REVIEW_STATE_BADGE, REVIEW_STATE_LABEL } from "@/lib/prontuario"
import { Attachments } from "@/components/prontuario/attachments"
import { ErrorAlert, ListSkeleton } from "@/components/prontuario/shared"
import { Badge } from "@/components/ui/badge"

function Round({ review }: { review: ReviewDetail }) {
  return (
    <li className="flex flex-col gap-2 rounded-lg border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">
          Rodada {review.round} · {REVIEW_REASON_LABEL[review.reason]}
        </span>
        <Badge variant={REVIEW_STATE_BADGE[review.state]}>{REVIEW_STATE_LABEL[review.state]}</Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        {review.requestedByName} → {review.assignedTo.name} em {formatProntuarioInstant(review.requestedAt)}
        {review.firstReadAt === null ? "" : ` · lida em ${formatProntuarioInstant(review.firstReadAt)}`}
      </p>
      <p className="text-sm whitespace-pre-wrap">{review.request}</p>
      <Attachments
        reviewId={review.id}
        side="PEDIDO"
        openAs="PEDIDO"
        attachments={review.attachments}
        canAttach={review.respondedAt === null && review.closure === null}
      />
      {review.response === null ? null : (
        <div className="flex flex-col gap-1 border-t pt-2">
          <span className="text-sm font-medium">Resposta de {review.respondedByName}</span>
          <p className="text-sm whitespace-pre-wrap">{review.response}</p>
        </div>
      )}
      <Attachments
        reviewId={review.id}
        side="RESPOSTA"
        openAs="PEDIDO"
        attachments={review.attachments}
        canAttach={false}
      />
      {review.statusMessage === null ? null : <p className="text-sm font-medium">{review.statusMessage}</p>}
    </li>
  )
}

/** Rodadas de uma APAC, da mais nova para a mais antiga. */
export function ApacReviewHistory({ apacId }: { apacId: string }) {
  const history = useApacHistory(apacId)
  if (history.data === undefined) {
    return history.error === null ? <ListSkeleton /> : <ErrorAlert error={history.error} />
  }
  if (history.data.data.length === 0) {
    return <p className="text-sm text-muted-foreground">Esta APAC ainda não foi encaminhada ao médico.</p>
  }
  return (
    <ul className="flex flex-col gap-3">
      {history.data.data.map((review) => (
        <Round key={review.id} review={review} />
      ))}
    </ul>
  )
}
