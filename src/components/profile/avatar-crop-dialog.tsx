import { useRef, useState, type PointerEvent } from "react"

import { AVATAR_OUTPUT_SIZE } from "@/lib/profile"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Slider } from "@/components/ui/slider"
import { Spinner } from "@/components/ui/spinner"

/** Lado da área de recorte, em px de tela. */
const VIEWPORT = 256
const MAX_ZOOM = 3

type Size = { width: number; height: number }

/** Quanto a imagem pode se afastar do centro sem deixar borda vazia na área de recorte. */
function clamp(value: number, limit: number) {
  return Math.min(Math.max(value, -limit), limit)
}

/**
 * Recorte quadrado da foto de perfil: arraste para posicionar e use o controle para ampliar. A saída é um JPEG
 * de 512×512 (`AVATAR_OUTPUT_SIZE`), bem abaixo dos 2 MB da API — o recorte e o redimensionamento são do front.
 */
export function AvatarCropDialog({
  src,
  pending,
  onCancel,
  onConfirm,
}: {
  /** Imagem escolhida (data URL); `null` fecha o diálogo. O pai usa `key={src}` para zerar zoom e posição. */
  src: string | null
  pending: boolean
  onCancel: () => void
  onConfirm: (blob: Blob) => void
}) {
  const [natural, setNatural] = useState<Size | null>(null)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [failed, setFailed] = useState(false)
  const imageRef = useRef<HTMLImageElement>(null)

  // Derivado no render: escala do "cover" × zoom e deslocamento já limitado às bordas da imagem.
  const scale = natural === null ? 1 : (VIEWPORT / Math.min(natural.width, natural.height)) * zoom
  const shown =
    natural === null
      ? { width: VIEWPORT, height: VIEWPORT }
      : { width: natural.width * scale, height: natural.height * scale }
  const limitX = (shown.width - VIEWPORT) / 2
  const limitY = (shown.height - VIEWPORT) / 2
  const x = clamp(offset.x, limitX)
  const y = clamp(offset.y, limitY)

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.buttons !== 1) {
      return
    }
    setOffset({ x: x + event.movementX, y: y + event.movementY })
  }

  const handleConfirm = () => {
    const image = imageRef.current
    if (image === null || natural === null) {
      return
    }

    const canvas = document.createElement("canvas")
    canvas.width = AVATAR_OUTPUT_SIZE
    canvas.height = AVATAR_OUTPUT_SIZE
    const context = canvas.getContext("2d")
    if (context === null) {
      setFailed(true)
      return
    }

    // JPEG não tem transparência: PNG com fundo transparente ficaria preto.
    context.fillStyle = "#fff"
    context.fillRect(0, 0, AVATAR_OUTPUT_SIZE, AVATAR_OUTPUT_SIZE)

    const left = (VIEWPORT - shown.width) / 2 + x
    const top = (VIEWPORT - shown.height) / 2 + y
    context.drawImage(
      image,
      -left / scale,
      -top / scale,
      VIEWPORT / scale,
      VIEWPORT / scale,
      0,
      0,
      AVATAR_OUTPUT_SIZE,
      AVATAR_OUTPUT_SIZE
    )

    canvas.toBlob(
      (blob) => {
        if (blob === null) {
          setFailed(true)
          return
        }
        onConfirm(blob)
      },
      "image/jpeg",
      0.9
    )
  }

  return (
    <Dialog open={src !== null} onOpenChange={(open) => (!open && !pending ? onCancel() : undefined)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Ajustar foto</DialogTitle>
          <DialogDescription>Arraste para posicionar e use o controle para ampliar.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4">
          <div
            className="relative cursor-grab touch-none overflow-hidden rounded-full bg-muted ring-1 ring-border active:cursor-grabbing"
            style={{ width: VIEWPORT, height: VIEWPORT }}
            onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
            onPointerMove={handlePointerMove}
          >
            {src === null ? null : (
              <img
                ref={imageRef}
                src={src}
                alt="Pré-visualização do recorte"
                draggable={false}
                className="absolute max-w-none select-none"
                style={{
                  width: shown.width,
                  height: shown.height,
                  left: (VIEWPORT - shown.width) / 2 + x,
                  top: (VIEWPORT - shown.height) / 2 + y,
                }}
                onLoad={(event) =>
                  setNatural({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })
                }
                onError={() => setFailed(true)}
              />
            )}
          </div>

          <Slider
            aria-label="Ampliar"
            className="w-56"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={[zoom]}
            disabled={natural === null || pending}
            onValueChange={(value) => setZoom(Array.isArray(value) ? (value[0] ?? 1) : value)}
          />

          {failed ? (
            <p role="alert" className="text-sm text-destructive">
              Não foi possível ler esta imagem. Escolha outro arquivo.
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={onCancel}>
            Cancelar
          </Button>
          <Button disabled={natural === null || failed || pending} onClick={handleConfirm}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {pending ? "Enviando…" : "Salvar foto"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
