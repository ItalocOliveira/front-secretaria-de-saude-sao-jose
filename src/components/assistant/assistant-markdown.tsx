import { Fragment, type ReactNode } from "react"

/**
 * Renderizador mínimo do Markdown simples do assistente: parágrafos, **negrito**, `código`,
 * listas numeradas (`1.`) e com marcadores (`-`/`*`).
 *
 * Feito à mão de propósito: a resposta vem de um LLM e é texto **não confiável**. Aqui tudo
 * vira elemento React (o React escapa o texto) — nunca HTML cru, e links ficam como texto,
 * nunca viram `<a>` (o suporte aparece escrito, como no menu lateral).
 */

const INLINE = /(\*\*[^*\n]+\*\*|`[^`\n]+`)/g

function renderInline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={index}>{part.slice(2, -2)}</strong>
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={index} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] break-all">
          {part.slice(1, -1)}
        </code>
      )
    }
    return <Fragment key={index}>{part}</Fragment>
  })
}

type Block = { kind: "p"; text: string } | { kind: "ol" | "ul"; items: string[] }

const ORDERED = /^\s*\d+[.)]\s+(.*)$/
const BULLET = /^\s*[-*•]\s+(.*)$/

function parseBlocks(source: string): Block[] {
  const blocks: Block[] = []

  for (const line of source.replace(/\r\n/g, "\n").split("\n")) {
    if (line.trim() === "") {
      blocks.push({ kind: "p", text: "" })
      continue
    }

    const ordered = ORDERED.exec(line)
    const bullet = ordered === null ? BULLET.exec(line) : null
    const kind = ordered !== null ? "ol" : bullet !== null ? "ul" : null
    const item = ordered?.[1] ?? bullet?.[1]
    const last = blocks.at(-1)

    if (kind !== null && item !== undefined) {
      if (last !== undefined && last.kind === kind) {
        last.items.push(item)
      } else {
        blocks.push({ kind, items: [item] })
      }
      continue
    }

    // Linha comum logo depois de um item: continuação do item (quebra de linha dentro dele).
    if (last !== undefined && last.kind !== "p" && /^\s{2,}/.test(line)) {
      last.items[last.items.length - 1] += ` ${line.trim()}`
      continue
    }

    if (last !== undefined && last.kind === "p" && last.text !== "") {
      last.text += `\n${line.trim()}`
    } else {
      blocks.push({ kind: "p", text: line.trim() })
    }
  }

  return blocks.filter((block) => block.kind !== "p" || block.text !== "")
}

export function AssistantMarkdown({ source }: { source: string }) {
  return (
    <div className="flex flex-col gap-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">
      {parseBlocks(source).map((block, index) => {
        if (block.kind === "p") {
          return (
            <p key={index} className="whitespace-pre-line">
              {renderInline(block.text)}
            </p>
          )
        }
        const List = block.kind
        return (
          <List key={index} className="flex flex-col gap-1">
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>{renderInline(item)}</li>
            ))}
          </List>
        )
      })}
    </div>
  )
}
