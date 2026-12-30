import { useId, useRef, useState } from "react"
import { PaperclipIcon, XIcon } from "lucide-react"

import type { ReviewAttachment, ReviewSide } from "@/api/prontuario"
import { useAttachReviewFile, useOpenAttachment, useRemoveReviewAttachment } from "@/hooks/use-prontuario"
import { PRONTUARIO_ATTACHMENT_TYPES, PRONTUARIO_MAX_ATTACHMENT_BYTES } from "@/lib/prontuario"
import { cn } from "@/lib/utils"
import { ErrorAlert } from "@/components/prontuario/shared"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"

const SIDE_LABEL: Record<ReviewSide, string> = { PEDIDO: "Anexos do pedido", RESPOSTA: "Anexos da resposta" }

/**
 * Anexos de um lado da devolução. `openAs` é quem está olhando (define a rota que gera o link);
 * `canAttach` libera o envio e a remoção (só até a resposta ser reenviada).
 */
export function Attachments({
  reviewId,
  side,
  openAs,
  attachments,
  canAttach,
  compact = false,
}: {
  reviewId: string
  side: ReviewSide
  openAs: ReviewSide
  attachments: ReviewAttachment[]
  canAttach: boolean
  /** Na caixa de resposta do chat: só um botão de clipe, sem o campo de arquivo inteiro. */
  compact?: boolean
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const attach = useAttachReviewFile()
  const open = useOpenAttachment()
  const remove = useRemoveReviewAttachment()
  const [invalid, setInvalid] = useState<string | null>(null)
  const items = attachments.filter((item) => item.side === side)

  if (items.length === 0 && !canAttach) return null

  const send = (file: File | undefined) => {
    if (file === undefined) return
    if (!PRONTUARIO_ATTACHMENT_TYPES.includes(file.type)) return setInvalid("Envie PDF, PNG, JPEG ou WEBP.")
    if (file.size > PRONTUARIO_MAX_ATTACHMENT_BYTES) return setInvalid("O arquivo passa de 20 MB.")
    setInvalid(null)
    attach.mutate({ reviewId, side, file })
  }

  return (
    <div className="flex flex-col gap-2">
      <ErrorAlert error={attach.error ?? open.error ?? remove.error} title="Anexo" />
      {items.length === 0 ? null : (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">{SIDE_LABEL[side]}</span>
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-1">
              <Button
                variant="link"
                size="sm"
                className="min-w-0 shrink justify-start"
                onClick={() => open.mutate({ reviewId, side: openAs, attachmentId: item.id })}
              >
                <PaperclipIcon data-icon="inline-start" />
                <span className="truncate">{item.name}</span>
              </Button>
              {canAttach ? (
                <Button
                  variant="destructive"
                  size="xs"
                  aria-label={`Remover o anexo ${item.name}`}
                  disabled={remove.isPending}
                  onClick={() => remove.mutate({ reviewId, side, attachmentId: item.id })}
                >
                  <XIcon data-icon="inline-start" />
                  Remover
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      )}
      {canAttach && compact ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="ghost" disabled={attach.isPending} onClick={() => input.current?.click()}>
            {attach.isPending ? <Spinner data-icon="inline-start" /> : <PaperclipIcon data-icon="inline-start" />}
            Anexar arquivo
          </Button>
          <span
            className={cn("text-xs", invalid === null ? "text-muted-foreground" : "text-destructive")}
            role="status"
          >
            {invalid ?? "PDF ou imagem, até 20 MB."}
          </span>
          <input
            ref={input}
            type="file"
            className="hidden"
            accept={PRONTUARIO_ATTACHMENT_TYPES.join(",")}
            onChange={(event) => {
              send(event.target.files?.[0])
              event.target.value = ""
            }}
          />
        </div>
      ) : canAttach ? (
        <Field data-invalid={invalid !== null}>
          <FieldLabel htmlFor={id}>
            Anexar arquivo {attach.isPending ? <Spinner aria-label="Enviando" /> : null}
          </FieldLabel>
          <Input
            id={id}
            type="file"
            accept={PRONTUARIO_ATTACHMENT_TYPES.join(",")}
            aria-invalid={invalid !== null}
            disabled={attach.isPending}
            onChange={(event) => {
              send(event.target.files?.[0])
              event.target.value = ""
            }}
          />
          <FieldDescription>{invalid ?? "PDF ou imagem, até 20 MB."}</FieldDescription>
        </Field>
      ) : null}
    </div>
  )
}
