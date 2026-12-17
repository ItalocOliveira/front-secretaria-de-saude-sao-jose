import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { ArrowLeftIcon, InfoIcon, MessageCircleIcon, SearchIcon, SendIcon, XIcon } from "lucide-react"

import type { ChatMessageDto, FaqItem } from "@/api/assistant"
import { ApiError } from "@/api/client"
import {
  ASSISTANT_HISTORY_LIMIT,
  ASSISTANT_MAX_LENGTH,
  ASSISTANT_PRIVACY_NOTICE,
  ASSISTANT_PROVIDER_NOTICE,
  normalizeSearch,
} from "@/lib/assistant"
import { cn } from "@/lib/utils"
import { useAssistantChat, useAssistantFaq } from "@/hooks/use-assistant"
import { AssistantMarkdown } from "@/components/assistant/assistant-markdown"
import { DonaIquinha } from "@/components/assistant/dona-iquinha"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"

/** Sem `Retry-After` na resposta, espera um minuto antes de liberar o envio de novo. */
const DEFAULT_RETRY_SECONDS = 60
const SEARCH_RESULT_LIMIT = 20
/** Duração da animação de saída do painel; o desmonte espera esse tempo (mantenha igual ao `duration` das classes de saída). */
const PANEL_EXIT_MS = 200

type View = { kind: "home" } | { kind: "faq"; id: number } | { kind: "chat" }

/**
 * Botão flutuante da Dona Iquinha + painel do assistente de ajuda. Fica no `AppShell`, então
 * aparece em qualquer módulo. O FAQ é o caminho principal; o chat livre é o secundário.
 */
export function AssistantWidget() {
  // `open` é o que o usuário quer; `mounted` mantém o painel na tela durante a animação de saída.
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  // Muda a cada abertura: reabrir no meio da saída monta um painel novo (a conversa não sobrevive ao fechar).
  const [session, setSession] = useState(0)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const unmountTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(unmountTimer.current), [])

  function openPanel() {
    clearTimeout(unmountTimer.current)
    setSession((current) => current + 1)
    setMounted(true)
    setOpen(true)
  }

  function close() {
    setOpen(false)
    // Timer em vez de `animationend`: com "reduzir movimento" não há animação e o evento nunca chegaria.
    clearTimeout(unmountTimer.current)
    unmountTimer.current = setTimeout(() => setMounted(false), PANEL_EXIT_MS)
    launcherRef.current?.focus()
  }

  return (
    <div className="print:hidden">
      {mounted ? <AssistantPanel key={session} closing={!open} onClose={close} /> : null}
      {/* `z-40`: precisa ficar acima do conteúdo e da sidebar fixa, e abaixo dos diálogos. */}
      <button
        ref={launcherRef}
        type="button"
        onClick={() => (open ? close() : openPanel())}
        aria-expanded={open}
        aria-label={open ? "Fechar o assistente de ajuda" : "Abrir o assistente de ajuda (Dona Iquinha)"}
        title="Dona Iquinha — ajuda"
        className={cn(
          // Em repouso o botão se achata numa pílula (mesma largura, altura menor); com o mouse em cima, ou com o foco
          // do teclado, volta a ser o círculo com a Dona Iquinha. Aberto, fica sempre circular (mostra o X).
          "group fixed right-4 bottom-4 z-40 flex w-16 items-center justify-center overflow-hidden rounded-full border bg-card shadow-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50 motion-safe:transition-[height,transform] motion-safe:duration-200 motion-safe:ease-out motion-safe:active:scale-95",
          open ? "h-16" : "h-9 hover:h-16 focus-visible:h-16"
        )}
      >
        {open ? (
          <XIcon className="size-6 text-muted-foreground group-hover:rotate-90 group-focus-visible:rotate-90 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out" />
        ) : (
          <DonaIquinha className="size-7 group-hover:size-12 group-focus-visible:size-12 motion-safe:transition-[width,height] motion-safe:duration-200 motion-safe:ease-out" />
        )}
      </button>
    </div>
  )
}

function AssistantPanel({ onClose, closing }: { onClose: () => void; closing: boolean }) {
  const [view, setView] = useState<View>({ kind: "home" })
  // A conversa vive só aqui, em memória: fechar o painel desmonta e descarta tudo (sem storage, sem log).
  const [messages, setMessages] = useState<ChatMessageDto[]>([])
  const [draft, setDraft] = useState("")
  const panelRef = useRef<HTMLDivElement>(null)

  const faq = useAssistantFaq(true)
  const selected = view.kind === "faq" ? faq.data?.find((item) => item.id === view.id) : undefined

  useEffect(() => {
    panelRef.current?.focus()
  }, [])

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.stopPropagation()
      onClose()
    }
  }

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Assistente de ajuda"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className={cn(
        "fixed right-2 bottom-24 left-2 z-40 flex h-[min(34rem,calc(100dvh-7rem))] origin-bottom-right flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl outline-none motion-safe:ease-out sm:right-4 sm:left-auto sm:w-96",
        closing
          ? "pointer-events-none motion-safe:animate-out motion-safe:duration-200 motion-safe:fill-mode-forwards motion-safe:zoom-out-50 motion-safe:fade-out motion-safe:slide-out-to-bottom-8"
          : "motion-safe:animate-in motion-safe:duration-250 motion-safe:zoom-in-50 motion-safe:fade-in motion-safe:slide-in-from-bottom-8"
      )}
    >
      <header className="flex items-center gap-2 border-b px-3 py-2">
        {view.kind === "home" ? (
          <DonaIquinha className="size-9 shrink-0" />
        ) : (
          <Button variant="ghost" size="icon" aria-label="Voltar" onClick={() => setView({ kind: "home" })}>
            <ArrowLeftIcon />
          </Button>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">Dona Iquinha</p>
          <p className="truncate text-xs text-muted-foreground">Assistente de ajuda do ICOS</p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Fechar" onClick={onClose}>
          <XIcon />
        </Button>
      </header>

      {view.kind === "home" ? (
        <FaqHome
          items={faq.data}
          loading={faq.isPending}
          failed={faq.isError}
          onOpen={(id) => setView({ kind: "faq", id })}
          onChat={() => setView({ kind: "chat" })}
        />
      ) : null}

      {view.kind === "faq" ? (
        <FaqAnswer item={selected} onChat={() => setView({ kind: "chat" })} onBack={() => setView({ kind: "home" })} />
      ) : null}

      {view.kind === "chat" ? (
        <AssistantChat messages={messages} setMessages={setMessages} draft={draft} setDraft={setDraft} />
      ) : null}
    </div>
  )
}

type FaqHomeProps = {
  items: FaqItem[] | undefined
  loading: boolean
  failed: boolean
  onOpen: (id: number) => void
  onChat: () => void
}

function FaqHome({ items, loading, failed, onOpen, onChat }: FaqHomeProps) {
  const [query, setQuery] = useState("")

  // Busca local: a pergunta e as variações do FAQ. O texto buscado nunca sai do navegador.
  const index = useMemo(
    () =>
      (items ?? []).map((item) => ({
        item,
        haystack: normalizeSearch(`${item.question} ${item.variations.join(" ")}`),
      })),
    [items]
  )
  const term = normalizeSearch(query)
  const results = term === "" ? [] : index.filter((entry) => entry.haystack.includes(term)).map((entry) => entry.item)

  const categories = useMemo(() => {
    const map = new Map<string, FaqItem[]>()
    for (const item of items ?? []) {
      map.set(item.category, [...(map.get(item.category) ?? []), item])
    }
    return [...map.entries()]
  }, [items])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-2 p-3 pb-2">
        <p className="text-sm">Oi! Eu sou a Dona Iquinha. Escolha uma dúvida abaixo ou busque pelo assunto.</p>
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar uma dúvida…"
            aria-label="Buscar nas perguntas frequentes"
            className="pl-8"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-2">
        {loading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Spinner /> Carregando as perguntas…
          </div>
        ) : null}

        {failed ? (
          <Alert variant="destructive">
            <AlertDescription>
              Não consegui carregar as perguntas prontas agora. Tente de novo em instantes.
            </AlertDescription>
          </Alert>
        ) : null}

        {term !== "" ? (
          results.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">Nenhuma pergunta pronta com esse assunto.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {results.slice(0, SEARCH_RESULT_LIMIT).map((item) => (
                <li key={item.id}>
                  <QuestionButton item={item} onOpen={onOpen} />
                </li>
              ))}
            </ul>
          )
        ) : (
          <Accordion>
            {categories.map(([category, list]) => (
              <AccordionItem key={category} value={category}>
                <AccordionTrigger>{category}</AccordionTrigger>
                <AccordionContent>
                  <ul className="flex flex-col gap-1.5">
                    {list.map((item) => (
                      <li key={item.id}>
                        <QuestionButton item={item} onOpen={onOpen} />
                      </li>
                    ))}
                  </ul>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        )}
      </div>

      <div className="border-t p-3">
        <Button variant="outline" className="w-full" onClick={onChat}>
          <MessageCircleIcon data-icon="inline-start" />
          Não achou? Pergunte com suas palavras
        </Button>
      </div>
    </div>
  )
}

function QuestionButton({ item, onOpen }: { item: FaqItem; onOpen: (id: number) => void }) {
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-auto w-full justify-start py-1.5 text-left whitespace-normal"
      onClick={() => onOpen(item.id)}
    >
      {item.question}
    </Button>
  )
}

type FaqAnswerProps = { item: FaqItem | undefined; onChat: () => void; onBack: () => void }

function FaqAnswer({ item, onChat, onBack }: FaqAnswerProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto p-3 text-sm">
        {item === undefined ? (
          <p className="text-muted-foreground">Essa pergunta não está mais disponível.</p>
        ) : (
          <div className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold">{item.question}</h2>
            <AssistantMarkdown source={item.answer} />
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2 border-t p-3">
        <Button variant="outline" onClick={onBack}>
          Ver outras perguntas
        </Button>
        <Button variant="ghost" onClick={onChat}>
          <MessageCircleIcon data-icon="inline-start" />
          Não resolveu? Pergunte com suas palavras
        </Button>
      </div>
    </div>
  )
}

type AssistantChatProps = {
  messages: ChatMessageDto[]
  setMessages: (update: (current: ChatMessageDto[]) => ChatMessageDto[]) => void
  draft: string
  setDraft: (value: string) => void
}

function AssistantChat({ messages, setMessages, draft, setDraft }: AssistantChatProps) {
  const chat = useAssistantChat()
  const [error, setError] = useState<string | null>(null)
  // Rate limit (`429`): trava o envio até passar o `Retry-After`.
  const [blocked, setBlocked] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const blockTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const pending = chat.isPending
  const length = draft.length
  const overLimit = length > ASSISTANT_MAX_LENGTH
  const canSend = draft.trim() !== "" && !overLimit && !pending && !blocked

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" })
  }, [messages.length, pending, error])

  useEffect(() => () => clearTimeout(blockTimer.current), [])

  function send() {
    if (!canSend) {
      return
    }

    const text = draft.trim()
    const sent: ChatMessageDto = { role: "user", content: text }
    // Só as últimas mensagens vão à API, e só `{ role, content }` — nada de contexto da tela.
    const payload = [...messages, sent].slice(-ASSISTANT_HISTORY_LIMIT)

    setMessages((current) => [...current, sent])
    setDraft("")
    setError(null)

    chat.mutate(payload, {
      onSuccess: (answer) => setMessages((current) => [...current, { role: "assistant", content: answer }]),
      onError: (failure) => {
        // A pergunta não foi respondida: sai do histórico (não é reenviada) e volta para a caixa.
        setMessages((current) => current.filter((message) => message !== sent))
        setDraft(text)

        if (failure instanceof ApiError && failure.status === 429) {
          setBlocked(true)
          clearTimeout(blockTimer.current)
          blockTimer.current = setTimeout(() => setBlocked(false), (failure.retryAfter ?? DEFAULT_RETRY_SECONDS) * 1000)
          setError("Muitas perguntas em pouco tempo. Aguarde um pouco ou use as perguntas prontas.")
        } else if (failure instanceof ApiError && failure.status === 503) {
          setError("O assistente está indisponível no momento. Use as perguntas prontas.")
        } else {
          setError(failure instanceof ApiError ? failure.message : "Não foi possível enviar a pergunta.")
        }
      },
    })
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      send()
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="log" aria-live="polite" className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3 text-sm">
        <Bubble role="assistant">
          Pode perguntar como usar o sistema, por exemplo: &ldquo;por que não vejo o Almoxarifado?&rdquo;.
        </Bubble>

        {messages.map((message, index) => (
          <Bubble key={index} role={message.role}>
            {message.role === "assistant" ? <AssistantMarkdown source={message.content} /> : message.content}
          </Bubble>
        ))}

        {pending ? (
          <Bubble role="assistant" writing>
            <span className="flex items-center gap-2 text-muted-foreground">
              <Spinner /> Dona Iquinha está escrevendo…
            </span>
          </Bubble>
        ) : null}

        {error !== null ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <div ref={endRef} />
      </div>

      <div className="flex flex-col gap-1.5 border-t p-3">
        {/* Aviso fixo (comunicado do assistente, precaução 2): sempre visível, nunca em tooltip. */}
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <InfoIcon className="mt-0.5 size-3.5 shrink-0" />
          <span>{ASSISTANT_PRIVACY_NOTICE}</span>
        </p>
        <Textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          disabled={pending}
          aria-invalid={overLimit}
          aria-label="Escreva sua dúvida sobre o sistema"
          placeholder="Escreva sua dúvida sobre o sistema…"
          className="max-h-28 min-h-10 resize-none"
        />
        <div className="flex items-center justify-between gap-2">
          <span className={cn("text-xs", overLimit ? "font-medium text-destructive" : "text-muted-foreground")}>
            {overLimit ? `Passou do limite: ${length}/${ASSISTANT_MAX_LENGTH}` : `${length}/${ASSISTANT_MAX_LENGTH}`}
          </span>
          <Button size="sm" onClick={send} disabled={!canSend}>
            <SendIcon data-icon="inline-start" />
            Enviar
          </Button>
        </div>
        <p className="text-[0.7rem] leading-snug text-muted-foreground">{ASSISTANT_PROVIDER_NOTICE}</p>
      </div>
    </div>
  )
}

/**
 * Balão do chat. As mensagens da Dona Iquinha levam o mascote ao lado; enquanto ela escreve (`writing`) ele
 * pulsa de leve (parado para quem reduz movimento).
 */
function Bubble({
  role,
  writing = false,
  children,
}: {
  role: ChatMessageDto["role"]
  writing?: boolean
  children: ReactNode
}) {
  if (role === "user") {
    return (
      <div className="max-w-[88%] self-end rounded-xl bg-primary px-3 py-2 break-words whitespace-pre-wrap text-primary-foreground">
        {children}
      </div>
    )
  }

  return (
    <div className="flex max-w-[95%] items-start gap-2 self-start">
      <DonaIquinha className={cn("size-8 shrink-0", writing && "motion-safe:animate-pulse")} />
      <div className="min-w-0 rounded-xl bg-muted px-3 py-2 break-words">{children}</div>
    </div>
  )
}
