import { request } from "@/api/client"
import { isTestAccount, SANDBOX_CHAT_ANSWER, SANDBOX_FAQ } from "@/lib/account-sandbox"

/**
 * Assistente de ajuda (Dona Iquinha) — `.docs/att-backend/2026-12-17-assistente-de-ajuda.md`.
 *
 * Não acessa dado nem endpoint do sistema: só explica como usar o ICOS. `GET /assistant/faq`
 * é fixo (sem LLM); `POST /assistant/chat` vai a um provedor externo, por isso o corpo leva
 * **só** `{ role, content }` — nunca cargo, nome, município nem contexto da tela.
 */

export type FaqItem = {
  id: number
  category: string
  question: string
  /** Outras formas de perguntar — servem só para a busca local. */
  variations: string[]
  /** Markdown simples (negrito, listas, `código`). */
  answer: string
}

export type ChatRole = "user" | "assistant"

export type ChatMessageDto = {
  role: ChatRole
  content: string
}

export async function getAssistantFaq(signal?: AbortSignal) {
  if (isTestAccount()) return SANDBOX_FAQ
  const { data } = await request<{ data: FaqItem[] }>("/assistant/faq", { signal })
  return data
}

/** Responde com Markdown simples. A API não guarda a conversa: o histórico é reenviado a cada pergunta. */
export async function sendAssistantMessages(messages: ChatMessageDto[], signal?: AbortSignal) {
  if (isTestAccount()) return SANDBOX_CHAT_ANSWER
  const { answer } = await request<{ answer: string }>("/assistant/chat", {
    method: "POST",
    body: { messages },
    signal,
  })
  return answer
}
