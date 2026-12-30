import { useEffect, useRef, useState } from "react"
import { SendIcon } from "lucide-react"
import { useLocation } from "react-router"

import type { DoctorReviewState, ReviewDetail } from "@/api/prontuario"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import {
  useDoctorReview,
  useDoctorReviews,
  useMarkReviewRead,
  useRespondReview,
  useSaveReviewDraft,
} from "@/hooks/use-prontuario"
import { fallbackProcedureLabel } from "@/lib/apac"
import {
  formatProntuarioInstant,
  PRONTUARIO_MAX_TEXT,
  REVIEW_REASON_LABEL,
  REVIEW_STATE_BADGE,
  REVIEW_STATE_LABEL,
  type DoctorReviewLocationState,
} from "@/lib/prontuario"
import { Attachments } from "@/components/prontuario/attachments"
import { ChatBubble } from "@/components/prontuario/chat-bubble"
import { ConfirmButton, ErrorAlert, ListSkeleton } from "@/components/prontuario/shared"
import { ListPagination } from "@/components/list-pagination"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"

/** Caixa de resposta do chat, com rascunho automático: grava o texto depois de uma pausa na digitação. */
function ResponseForm({ review }: { review: ReviewDetail }) {
  const [value, setValue] = useState(review.response ?? "")
  const debounced = useDebouncedValue(value, 800)
  const saved = useRef((review.response ?? "").trim())
  const draft = useSaveReviewDraft()
  const respond = useRespondReview()
  const ready = review.firstReadAt !== null
  const save = draft.mutate

  useEffect(() => {
    const text = debounced.trim()
    if (!ready || text === saved.current) return
    saved.current = text
    save({ id: review.id, response: text === "" ? null : text })
  }, [debounced, ready, review.id, save])

  return (
    <div className="flex flex-col gap-3">
      <ErrorAlert error={draft.error ?? respond.error} />
      <Field data-disabled={!ready}>
        <FieldLabel htmlFor="pendencia-resposta">Sua resposta</FieldLabel>
        <Textarea
          id="pendencia-resposta"
          rows={3}
          maxLength={PRONTUARIO_MAX_TEXT}
          disabled={!ready}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <FieldDescription>
          {draft.isPending ? "Salvando rascunho…" : "O rascunho é salvo sozinho e a Regulação não o vê."}
        </FieldDescription>
      </Field>
      <Attachments
        reviewId={review.id}
        side="RESPOSTA"
        openAs="RESPOSTA"
        attachments={review.attachments}
        canAttach={ready}
        compact
      />
      <ConfirmButton
        trigger={
          <Button className="self-end" size="sm" disabled={!ready || value.trim() === "" || respond.isPending}>
            {respond.isPending ? <Spinner data-icon="inline-start" /> : <SendIcon data-icon="inline-start" />}
            Reenviar para a regulação
          </Button>
        }
        title="Reenviar para a regulação?"
        description="A resposta e os anexos não mudam depois do reenvio. Isso não aprova a APAC."
        action="Reenviar"
        onConfirm={() =>
          respond.mutate(
            { id: review.id, response: value.trim() },
            { onSuccess: () => toast.add({ title: "Resposta reenviada para a regulação" }) }
          )
        }
      />
    </div>
  )
}

function ReviewBody({ id }: { id: string }) {
  const detail = useDoctorReview(id)
  const read = useMarkReviewRead()
  const marked = useRef(false)
  const review = detail.data
  const markRead = read.mutate

  // A primeira leitura só é registrada **depois** de a solicitação aparecer na tela.
  useEffect(() => {
    if (review === undefined || review.firstReadAt !== null || marked.current) return
    marked.current = true
    markRead(review.id)
  }, [review, markRead])

  if (review === undefined) {
    return detail.error === null ? <ListSkeleton /> : <ErrorAlert error={detail.error} />
  }

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border p-3">
      <ErrorAlert error={read.error} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Conversa com a Regulação · {review.round}ª devolução</h3>
        <Badge variant="outline">{REVIEW_REASON_LABEL[review.reason]}</Badge>
      </div>

      <ul className="flex flex-col gap-2">
        <ChatBubble
          mine={false}
          name={review.requestedByName}
          role="Regulação"
          avatarUrl={review.requestedByAvatarUrl}
          text={review.request}
          footer={formatProntuarioInstant(review.requestedAt)}
        >
          <Attachments
            reviewId={review.id}
            side="PEDIDO"
            openAs="RESPOSTA"
            attachments={review.attachments}
            canAttach={false}
          />
        </ChatBubble>
        {review.respondedAt === null ? null : (
          <ChatBubble
            mine
            name={review.respondedByName ?? review.assignedTo.name}
            role="Médico"
            avatarUrl={review.assignedToAvatarUrl}
            text={review.response ?? ""}
            footer={formatProntuarioInstant(review.respondedAt)}
          >
            <Attachments
              reviewId={review.id}
              side="RESPOSTA"
              openAs="RESPOSTA"
              attachments={review.attachments}
              canAttach={false}
            />
          </ChatBubble>
        )}
      </ul>

      {review.statusMessage === null ? null : <p className="text-sm font-medium">{review.statusMessage}</p>}
      {review.respondedAt === null ? (
        <ResponseForm review={review} />
      ) : (
        <p className="text-sm text-muted-foreground">Resposta reenviada: não pode mais ser alterada.</p>
      )}
    </section>
  )
}

export function DoctorReviewsTab() {
  const [state, setState] = useState<DoctorReviewState>("OPEN")
  const [page, setPage] = useState(1)
  const location = useLocation()
  const fromBell = (location.state as DoctorReviewLocationState | null)?.reviewId ?? null
  const [locationKey, setLocationKey] = useState(location.key)
  const [selected, setSelected] = useState<string | null>(fromBell)

  // Clique no sino já estando na tela: ajuste durante o render, sem `useEffect`.
  if (location.key !== locationKey) {
    setLocationKey(location.key)
    if (fromBell !== null) {
      setState("OPEN")
      setPage(1)
      setSelected(fromBell)
    }
  }

  const queue = useDoctorReviews({ state, page })
  const current = queue.data?.data.find((item) => item.id === selected)

  return (
    <div className="flex flex-col gap-4">
      <Tabs
        value={state}
        onValueChange={(value) => {
          setState(value as DoctorReviewState)
          setPage(1)
        }}
      >
        <TabsList>
          <TabsTrigger value="OPEN">A responder ({queue.data?.summary.open ?? 0})</TabsTrigger>
          <TabsTrigger value="RESPONDED">Reenviadas ({queue.data?.summary.responded ?? 0})</TabsTrigger>
          <TabsTrigger value="ALL">Todas</TabsTrigger>
        </TabsList>
      </Tabs>

      <ErrorAlert error={queue.error} title="Não foi possível carregar as pendências" />

      <Card>
        <CardContent>
          {queue.data === undefined ? (
            queue.error === null ? (
              <ListSkeleton />
            ) : null
          ) : queue.data.data.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Nenhuma pendência</EmptyTitle>
                <EmptyDescription>Quando a Regulação devolver uma APAC para você, ela aparece aqui.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ul className="flex flex-col gap-2">
              {queue.data.data.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
                  <div className="flex min-w-0 flex-col">
                    <span className="font-medium">
                      {item.protocolCode || `APAC nº ${item.protocol}`} · {item.patientName}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {fallbackProcedureLabel(item.procedure)} · {item.round}ª devolução ·{" "}
                      {REVIEW_REASON_LABEL[item.reason]} · {formatProntuarioInstant(item.requestedAt)}
                    </span>
                  </div>
                  <div className="ml-auto flex flex-wrap items-center gap-2">
                    {item.priority === "URGENTE" ? <Badge variant="destructive">Urgente</Badge> : null}
                    {item.hasDraft ? <Badge variant="warning">Rascunho</Badge> : null}
                    <Badge variant={REVIEW_STATE_BADGE[item.state]}>{REVIEW_STATE_LABEL[item.state]}</Badge>
                    <Button size="sm" variant="outline" onClick={() => setSelected(item.id)}>
                      Exibir
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
        {queue.data === undefined ? null : (
          <ListPagination pagination={queue.data.pagination} label="pendências" onPageChange={setPage} />
        )}
      </Card>

      <Dialog open={selected !== null} onOpenChange={(open) => (open ? null : setSelected(null))}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Pendência de APAC</DialogTitle>
            <DialogDescription>
              {current === undefined
                ? "Solicitação da Regulação."
                : `${current.protocolCode || `APAC nº ${current.protocol}`} · ${current.patientName}`}
            </DialogDescription>
          </DialogHeader>
          {selected === null ? null : <ReviewBody key={selected} id={selected} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}
