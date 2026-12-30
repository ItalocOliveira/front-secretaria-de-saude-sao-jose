import { useEffect, useRef, useState } from "react"
import { RefreshCwIcon, SendIcon } from "lucide-react"

import { ApiError } from "@/api/client"
import type { MessageSide } from "@/api/report-messages"
import { useMarkReportMessagesRead, useReportThread, useSendReportMessage } from "@/hooks/use-report-messages"
import { formatProntuarioInstant, PRONTUARIO_MAX_TEXT } from "@/lib/prontuario"
import { cn } from "@/lib/utils"
import { ChatBubble } from "@/components/prontuario/chat-bubble"
import { ErrorAlert, ListSkeleton } from "@/components/prontuario/shared"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"

const THREAD_TITLE: Record<MessageSide, string> = {
  MEDICO: "Pergunte ao laboratório",
  LABORATORIO: "Esclarecimento com o médico",
}

/**
 * Conversa sobre **uma versão** do laudo, vista pelo médico ou pelo laboratório. O médico inicia; o laboratório só
 * responde. Mensagem não se edita nem se apaga. Exibir a conversa marca como lidas as do outro lado.
 */
export function ReportThread({
  side,
  reportId,
  hideWhenRefused = false,
}: {
  side: MessageSide
  reportId: string
  /** Laudo aberto fora da própria fila: se a API recusar a conversa (não é de quem consulta), ela some. */
  hideWhenRefused?: boolean
}) {
  const thread = useReportThread(side, reportId)
  const send = useSendReportMessage(side, reportId)
  const { mutate: markRead } = useMarkReportMessagesRead(side, reportId)
  const [text, setText] = useState("")
  const [showPrevious, setShowPrevious] = useState(false)
  // Repete o `messageId` enquanto o texto for o mesmo (reenvio após falha); texto novo, id novo.
  const attempt = useRef<{ messageId: string; text: string } | null>(null)

  const messages = thread.data?.messages
  const unread = messages?.filter((message) => !message.mine && message.readAt === null).length ?? 0

  // Conversa longa abre (e continua) na mensagem mais recente.
  const list = useRef<HTMLUListElement>(null)
  const count = messages?.length ?? 0
  useEffect(() => {
    if (list.current !== null && count > 0) list.current.scrollTop = list.current.scrollHeight
  }, [count])

  useEffect(() => {
    if (unread > 0) markRead()
  }, [unread, markRead])

  const closed = thread.data?.closed === true
  const waitingQuestion = side === "LABORATORIO" && messages !== undefined && messages.length === 0
  const inputId = `laudo-mensagem-${side}-${reportId}`

  const submit = () => {
    const value = text.trim()
    if (value === "" || send.isPending) return
    if (attempt.current?.text !== value) attempt.current = { messageId: crypto.randomUUID(), text: value }
    send.mutate(attempt.current, {
      onSuccess: () => {
        attempt.current = null
        setText("")
      },
    })
  }

  const refused = thread.error instanceof ApiError && (thread.error.status === 403 || thread.error.status === 404)
  // Enquanto não se sabe se há acesso, nada aparece: evita a caixa surgir e sumir.
  if (hideWhenRefused && (refused || thread.isPending)) return null

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">
          {THREAD_TITLE[side]}
          {thread.data === undefined ? null : ` · versão ${thread.data.version}`}
        </h3>
        <Button size="sm" variant="ghost" disabled={thread.isFetching} onClick={() => void thread.refetch()}>
          <RefreshCwIcon data-icon="inline-start" className={cn(thread.isFetching && "animate-spin")} />
          Atualizar
        </Button>
      </div>

      <ErrorAlert error={thread.error} title="Não foi possível carregar a conversa" />

      {messages === undefined ? (
        thread.error === null ? (
          <ListSkeleton />
        ) : null
      ) : messages.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma mensagem nesta versão.</p>
      ) : (
        <ul ref={list} className="flex max-h-72 flex-col gap-2 overflow-y-auto">
          {messages.map((message) => (
            <ChatBubble
              key={message.id}
              mine={message.mine}
              name={message.senderName}
              role={message.side === "MEDICO" ? "Médico" : "Laboratório"}
              avatarUrl={message.senderAvatarUrl}
              text={message.text}
              footer={`${formatProntuarioInstant(message.sentAt)}${
                message.mine
                  ? message.readAt === null
                    ? " · não lida"
                    : ` · lida por ${message.readBy ?? "—"} em ${formatProntuarioInstant(message.readAt)}`
                  : ""
              }`}
            />
          ))}
        </ul>
      )}

      {closed ? (
        <p className="text-sm text-muted-foreground">
          Este laudo foi retificado: a conversa desta versão fica só para leitura.
        </p>
      ) : waitingQuestion ? (
        <p className="text-sm text-muted-foreground">O laboratório só responde depois que o médico perguntar.</p>
      ) : thread.data === undefined ? null : (
        <>
          <ErrorAlert error={send.error} title="Não foi possível enviar" />
          <Field>
            <FieldLabel htmlFor={inputId}>{side === "MEDICO" ? "Sua pergunta" : "Sua resposta"}</FieldLabel>
            <Textarea
              id={inputId}
              rows={3}
              maxLength={PRONTUARIO_MAX_TEXT}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            <FieldDescription>Depois de enviada, a mensagem não pode ser editada nem apagada.</FieldDescription>
          </Field>
          <Button className="self-end" size="sm" disabled={text.trim() === "" || send.isPending} onClick={submit}>
            {send.isPending ? <Spinner data-icon="inline-start" /> : <SendIcon data-icon="inline-start" />}
            Enviar
          </Button>
        </>
      )}

      {thread.data?.previousReportId ? (
        <>
          <Button
            className="self-start"
            size="sm"
            variant="link"
            aria-expanded={showPrevious}
            onClick={() => setShowPrevious(!showPrevious)}
          >
            {showPrevious ? "Ocultar" : "Ver"} conversa da versão anterior
          </Button>
          {showPrevious ? <ReportThread side={side} reportId={thread.data.previousReportId} /> : null}
        </>
      ) : null}
    </section>
  )
}
