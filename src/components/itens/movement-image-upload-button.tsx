import { useRef, type ChangeEvent } from "react"
import { ImagePlusIcon } from "lucide-react"

import { ITEM_IMAGE_MIME_ACCEPT, isImageFile, MAX_MOVEMENT_IMAGE_BYTES } from "@/lib/itens"
import { useAttachMovementImage } from "@/hooks/use-itens"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"

/**
 * "Anexar comprovante" de uma movimentação registrada sem foto (comunicado
 * 2026-12-04-comprovante-movimentacao-opcional). O comprovante não se troca: só aparece com `has_image: false`.
 */
export function MovementImageUploadButton({ itemId, movementId }: { itemId: string; movementId: string }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const { mutate: attach, isPending } = useAttachMovementImage()

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null
    event.target.value = ""
    if (file === null) {
      return
    }
    if (!isImageFile(file) || file.size > MAX_MOVEMENT_IMAGE_BYTES) {
      toast.add({ title: "Arquivo inválido", description: "Selecione uma imagem de até 10 MB." })
      return
    }
    attach(
      { itemId, movementId, file },
      {
        onSuccess: () => toast.add({ title: "Comprovante anexado", description: "A foto foi enviada com sucesso." }),
        onError: (error) => toast.add({ title: "Não foi possível anexar o comprovante", description: error.message }),
      }
    )
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" disabled={isPending} onClick={() => inputRef.current?.click()}>
        {isPending ? <Spinner data-icon="inline-start" /> : <ImagePlusIcon data-icon="inline-start" />}
        {isPending ? "Enviando…" : "Anexar comprovante"}
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept={ITEM_IMAGE_MIME_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        disabled={isPending}
        onChange={handleChange}
      />
    </>
  )
}
