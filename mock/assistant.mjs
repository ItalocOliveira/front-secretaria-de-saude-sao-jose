/**
 * Mock do assistente de ajuda (`.docs/att-backend/2026-12-17-assistente-de-ajuda.md`).
 *
 * - `GET /assistant/faq`: as 90 perguntas de `.docs/rag/faq-icos.md`, lidas do arquivo.
 * - `POST /assistant/chat`: sem LLM — devolve uma resposta de exemplo. Reproduz só o que o
 *   front precisa exercitar: validação do corpo, filtro de dado pessoal (`PERSONAL_DATA`),
 *   limite de 300 caracteres e o `429` com `Retry-After`. O filtro real é bem mais amplo.
 */
import { readFileSync, existsSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const FAQ_FILE = join(dirname(fileURLToPath(import.meta.url)), "..", ".docs", "rag", "faq-icos.md")
const MAX_LENGTH = 300
const RATE_LIMIT = 15
const RATE_WINDOW_MS = 10 * 60 * 1000

function parseFaq() {
  if (!existsSync(FAQ_FILE)) return []

  const items = []
  let category = ""
  let current = null
  let field = null

  const flush = () => {
    if (current) {
      current.answer = current.answer.trim()
      items.push(current)
    }
    current = null
    field = null
  }

  for (const line of readFileSync(FAQ_FILE, "utf8").split(/\r?\n/)) {
    const cat = /^## [A-Z]\. (.+)$/.exec(line)
    if (cat) {
      flush()
      category = cat[1].trim()
      continue
    }
    const head = /^### (\d+)\. (.+)$/.exec(line)
    if (head) {
      flush()
      current = { id: Number(head[1]), category, question: head[2].trim(), variations: [], answer: "" }
      continue
    }
    if (!current) continue
    if (line.startsWith("**Variações:**")) {
      current.variations = line
        .slice("**Variações:**".length)
        .split(";")
        .map((part) => part.trim().replace(/\.$/, ""))
        .filter(Boolean)
      field = "variations"
      continue
    }
    if (line.startsWith("**Resposta:**")) {
      current.answer = line.slice("**Resposta:**".length).trim()
      field = "answer"
      continue
    }
    if (line.trim() === "---") continue
    if (field === "answer") current.answer += `\n${line}`
  }
  flush()
  return items
}

const FAQ = parseFaq()
const hits = new Map()

/** 7+ dígitos (CPF, CNS, telefone, protocolo), e-mail ou data completa — versão enxuta do filtro da API. */
function personalDataReasons(text) {
  const reasons = []
  if ((text.match(/\d/g) ?? []).length >= 7) reasons.push("NUMERO")
  if (/\S+@\S+\.\S+/.test(text)) reasons.push("EMAIL")
  if (/\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/.test(text)) reasons.push("DATA")
  return reasons
}

export function createAssistant({ send, readJsonBody }) {
  return {
    async handle(req, res, rest, user) {
      if (req.method === "GET" && rest[0] === "faq") return send(res, 200, { data: FAQ })

      if (req.method === "POST" && rest[0] === "chat") {
        const now = Date.now()
        const recent = (hits.get(user.id) ?? []).filter((at) => now - at < RATE_WINDOW_MS)
        if (recent.length >= RATE_LIMIT) {
          const retryAfter = Math.ceil((RATE_WINDOW_MS - (now - recent[0])) / 1000)
          res.setHeader("Retry-After", String(retryAfter))
          return send(res, 429, {
            statusCode: 429,
            error: "Too Many Requests",
            message: "Limite de perguntas atingido.",
          })
        }

        const body = await readJsonBody(req)
        const messages = Array.isArray(body?.messages) ? body.messages : []
        const last = messages.at(-1)
        const extra = Object.keys(body ?? {}).some((key) => key !== "messages")
        const valid =
          !extra &&
          messages.length > 0 &&
          messages.every((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string") &&
          last?.role === "user" &&
          last.content.trim() !== "" &&
          last.content.length <= MAX_LENGTH
        if (!valid) {
          return send(res, 400, { statusCode: 400, error: "Bad Request", message: "body/messages is invalid" })
        }

        const reasons = personalDataReasons(last.content)
        if (reasons.length > 0) {
          return send(res, 400, {
            statusCode: 400,
            error: "Bad Request",
            code: "PERSONAL_DATA",
            message:
              "Sua mensagem parece conter dados pessoais. Reescreva sem números, e-mails ou datas e tente de novo.",
          })
        }

        hits.set(user.id, [...recent, now])
        return send(res, 200, {
          answer:
            "Esta é uma **resposta de exemplo** do mock (sem IA).\n\nPara dúvidas comuns, use as perguntas prontas:\n\n1. Abra a lista de perguntas.\n2. Escolha o assunto.\n\nSuporte: `italo.oliveira@wirgo.com.br`.",
        })
      }

      return send(res, 404, { statusCode: 404, error: "Not Found", message: "Rota não encontrada." })
    },
  }
}
