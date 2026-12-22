import { useId, useState } from "react"
import { PaperclipIcon } from "lucide-react"

import type { ReviewAttachment, ReviewSide } from "@/api/prontuario"
import { useAttachReviewFile, useOpenAttachment } from "@/hooks/use-prontuario"
import { PRONTUARIO_ATTACHMENT_TYPES, PRONTUARIO_MAX_ATTACHMENT_BYTES } from "@/lib/prontuario"
import { ErrorAlert } from "@/components/prontuario/shared"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"

const SIDE_LABEL: Record<ReviewSide, string> = { PEDIDO: "Anexos do pedido", RESPOSTA: "Anexos da resposta" }

/**
 * Anexos de um lado da rodada. `openAs` é quem está olhando (define a rota que gera o link);
 * `canAttach` libera o envio (só até a resposta ser reenviada).
 */
export function Attachments({
  reviewId,
  side,
  openAs,
  attachments,
  canAttach,
}: {
  reviewId: string
  side: ReviewSide
  openAs: ReviewSide
  attachments: ReviewAttachment[]
  canAttach: boolean
}) {
  const id = useId()
  const attach = useAttachReviewFile()
  const open = useOpenAttachment()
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
      <ErrorAlert error={attach.error ?? open.error} title="Anexo" />
      {items.length === 0 ? null : (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">{SIDE_LABEL[side]}</span>
          {items.map((item) => (
            <Button
              key={item.id}
              variant="link"
              size="sm"
              className="self-start"
              onClick={() => open.mutate({ reviewId, side: openAs, attachmentId: item.id })}
            >
              <PaperclipIcon data-icon="inline-start" />
              {item.name}
            </Button>
          ))}
        </div>
      )}
      {canAttach ? (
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
