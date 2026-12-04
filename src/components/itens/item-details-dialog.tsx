import { useEffect, useMemo, useState } from "react"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  ChevronRightIcon,
  HistoryIcon,
  ImageIcon,
  PencilIcon,
  RefreshCwIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"

import type { ItemDto, ItemMovementDto } from "@/api/itens"
import {
  ITEM_IMAGE_MIME_ACCEPT,
  ITEM_STATUS_BADGE,
  ITEM_STATUS_LABEL,
  ITEM_TYPE_LABEL,
  isImageFile,
  isLowStock,
  MAX_MOVEMENT_IMAGE_BYTES,
  MOVEMENT_TYPE_BADGE,
  MOVEMENT_TYPE_LABEL,
  type MovementType,
} from "@/lib/itens"
import { useCreateItemMovement } from "@/hooks/use-itens"
import { ItemImageUploadButton } from "@/components/itens/item-image-upload-button"
import { MovementImageUploadButton } from "@/components/itens/movement-image-upload-button"
import { ItemTypeIcon } from "@/components/itens/item-type-icon"
import { formatFileSize } from "@/lib/utils"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from "@/components/ui/attachment"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { ImageLightbox } from "@/components/ui/image-lightbox"
import { Input } from "@/components/ui/input"
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { MAX_ITEM_AMOUNT, MAX_NAME_LENGTH, parseItemAmount } from "@/lib/field-limits"

const MOVEMENT_FORM_ID = "item-movement-form"

function formatDateTime(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : format(date, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })
}

/** Sem `has_image` (API antiga), tenta a URL e esconde no erro; com ele, só mostra o comprovante de verdade. */
function hasMovementPhoto(movement: ItemMovementDto, failedIds: ReadonlySet<string>) {
  return movement.image_url !== undefined && movement.has_image !== false && !failedIds.has(movement.id)
}

/**
 * Parte C: saldo + extrato. Ao clicar em Entrada/Saída, o extrato dá lugar
 * temporariamente a um mini-formulário de quantidade — em vez de abrir um
 * dialog/sheet separado por cima.
 */
export function ItemDetailsDialog({
  item,
  onOpenChange,
  onEdit,
  onDelete,
  onRefresh,
  isRefreshing,
}: {
  item: ItemDto | null
  onOpenChange: (open: boolean) => void
  onEdit: (item: ItemDto) => void
  onDelete: (item: ItemDto) => void
  /** Refetch da página de `GET /itens` aberta na tabela — é dela que vem o extrato. */
  onRefresh: () => void
  isRefreshing: boolean
}) {
  const [movementType, setMovementType] = useState<MovementType | null>(null)
  const [amount, setAmount] = useState("")
  const [destination, setDestination] = useState("")
  const [movementImageFile, setMovementImageFile] = useState<File | null>(null)
  const [selectedMovementId, setSelectedMovementId] = useState<string | null>(null)
  const [zoomedImageUrl, setZoomedImageUrl] = useState<string | null>(null)
  // Mesmo com `has_image`, a presigned URL pode falhar (expirada, CORS) — guarda a URL que falhou
  // pra cair no placeholder. Depois de trocar a foto, a listagem traz outra URL e ela é tentada de novo.
  // Movimentos não têm `has_image`: `image_url` vem sempre e dá 404 sem foto, daí guardar os ids.
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null)
  const [failedMovementImageIds, setFailedMovementImageIds] = useState<ReadonlySet<string>>(new Set())
  const { mutate: createMovement, isPending, error, reset } = useCreateItemMovement()
  // Derivado no render: se o extrato recarregar sem o movimento, volta sozinho para a lista.
  const selectedMovement = item?.movements.find((movement) => movement.id === selectedMovementId) ?? null

  const movementImagePreviewUrl = useMemo(
    () => (movementImageFile === null ? null : URL.createObjectURL(movementImageFile)),
    [movementImageFile]
  )
  useEffect(() => {
    return () => {
      if (movementImagePreviewUrl !== null) URL.revokeObjectURL(movementImagePreviewUrl)
    }
  }, [movementImagePreviewUrl])

  const cancelMovement = () => {
    reset()
    setAmount("")
    setDestination("")
    setMovementType(null)
    setMovementImageFile(null)
  }

  const close = (open: boolean) => {
    if (!open) {
      cancelMovement()
      setSelectedMovementId(null)
    }
    onOpenChange(open)
  }

  const submitMovement = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const parsedAmount = parseItemAmount(amount, 1)
    if (item === null || movementType === null || parsedAmount === null) {
      return
    }

    createMovement(
      {
        id: item.id,
        payload: { movementType, amount: parsedAmount, destination: destination.trim() },
        file: movementImageFile,
      },
      {
        onSuccess: () => {
          toast.add({
            title: movementType === "ENTRADA" ? "Entrada registrada" : "Saída registrada",
            description: `Estoque de ${item.name} atualizado.`,
          })
          cancelMovement()
        },
      }
    )
  }

  return (
    <Dialog open={item !== null} onOpenChange={close}>
      {/* Header e footer fixos; só o corpo rola — em notebooks com ~700px úteis o conteúdo passa da tela. */}
      <DialogContent className="flex flex-col overflow-hidden sm:max-w-lg">
        {/* `pr-8`: o botão "x" do DialogContent é absoluto no canto — sem folga, cobre o badge de status. */}
        <DialogHeader className="pr-8">
          <DialogTitle className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {item?.name ?? "Produto"}
            {item === null ? null : (
              <Badge variant={ITEM_STATUS_BADGE[item.status]}>{ITEM_STATUS_LABEL[item.status]}</Badge>
            )}
          </DialogTitle>
          <DialogDescription className="flex items-center gap-1.5">
            {item === null ? null : (
              <>
                <ItemTypeIcon type={item.type} className="size-4 shrink-0" />
                {ITEM_TYPE_LABEL[item.type]}
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        {item === null || selectedMovement === null ? null : (
          <div className="-mx-4 flex min-h-0 flex-col gap-4 overflow-y-auto px-4">
            <div className="flex items-center justify-between gap-2">
              <Badge variant={MOVEMENT_TYPE_BADGE[selectedMovement.movementType]}>
                {MOVEMENT_TYPE_LABEL[selectedMovement.movementType]}
              </Badge>
              <span className="font-heading text-2xl font-medium tabular-nums">{selectedMovement.amount}</span>
            </div>

            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
              <dt className="text-muted-foreground">Data</dt>
              <dd>{formatDateTime(selectedMovement.dateTime)}</dd>
              <dt className="text-muted-foreground">
                {selectedMovement.movementType === "ENTRADA" ? "Origem" : "Destino"}
              </dt>
              <dd className="break-words">{selectedMovement.destination || "—"}</dd>
            </dl>

            <div className="flex flex-col gap-1">
              <span className="font-medium">Descrição</span>
              <p className="break-words whitespace-pre-wrap text-muted-foreground">
                {selectedMovement.description || "—"}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-medium">Foto comprovante</span>
              {hasMovementPhoto(selectedMovement, failedMovementImageIds) ? (
                <button
                  type="button"
                  onClick={() => setZoomedImageUrl(selectedMovement.image_url ?? null)}
                  className="cursor-zoom-in rounded-lg"
                  aria-label="Ampliar foto comprovante"
                >
                  <img
                    src={selectedMovement.image_url}
                    alt="Foto comprovante da movimentação"
                    className="max-h-72 w-full rounded-lg border bg-muted/50 object-contain"
                    onError={() => setFailedMovementImageIds((current) => new Set(current).add(selectedMovement.id))}
                  />
                </button>
              ) : (
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <ImageIcon />
                    </EmptyMedia>
                    <EmptyTitle>Sem foto comprovante</EmptyTitle>
                    <EmptyDescription>Esta movimentação foi registrada sem imagem.</EmptyDescription>
                  </EmptyHeader>
                  {selectedMovement.has_image === false ? (
                    <MovementImageUploadButton itemId={item.id} movementId={selectedMovement.id} />
                  ) : null}
                </Empty>
              )}
            </div>
          </div>
        )}

        {item === null || selectedMovement !== null ? null : (
          <div className="-mx-4 flex min-h-0 flex-col gap-4 overflow-y-auto px-4">
            <div className="flex flex-col items-center gap-2">
              {item.has_image && item.image_url !== undefined && failedImageUrl !== item.image_url ? (
                <button
                  type="button"
                  onClick={() => setZoomedImageUrl(item.image_url ?? null)}
                  className="cursor-zoom-in rounded-lg"
                  aria-label={`Ampliar foto de ${item.name}`}
                >
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="size-40 rounded-lg border object-cover"
                    onError={() => setFailedImageUrl(item.image_url ?? null)}
                  />
                </button>
              ) : (
                <div className="flex size-40 items-center justify-center rounded-lg border bg-muted/50 text-muted-foreground">
                  <ImageIcon className="size-10" />
                  <span className="sr-only">Produto sem foto</span>
                </div>
              )}
              <ItemImageUploadButton item={item} variant="ghost" disabled={isPending} />
            </div>

            <div className="flex flex-col items-center gap-3 rounded-lg border bg-muted/50 py-4">
              <span className="text-sm text-muted-foreground">Saldo atual</span>
              <span className="font-heading text-4xl font-medium tabular-nums">{item.amount}</span>
              {(item.min_amount ?? 0) > 0 ? (
                <Badge variant={isLowStock(item) ? "destructive" : "outline"} className="tabular-nums">
                  {isLowStock(item) ? "Abaixo do mínimo" : "Mínimo"} · {item.min_amount}
                </Badge>
              ) : null}
              <div className="flex gap-2">
                <Button
                  variant={movementType === "ENTRADA" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setMovementType("ENTRADA")}
                >
                  <ArrowDownIcon data-icon="inline-start" />
                  Entrada
                </Button>
                <Button
                  variant={movementType === "SAIDA" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setMovementType("SAIDA")}
                >
                  <ArrowUpIcon data-icon="inline-start" />
                  Saída
                </Button>
              </div>
            </div>

            {item.description === undefined || item.description === "" ? null : (
              <p className="text-sm text-muted-foreground">{item.description}</p>
            )}

            {movementType === null ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Extrato</span>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Atualizar extrato"
                          disabled={isRefreshing}
                          onClick={onRefresh}
                        >
                          <RefreshCwIcon className={cn(isRefreshing && "animate-spin")} />
                        </Button>
                      }
                    />
                    <TooltipContent>Atualizar extrato</TooltipContent>
                  </Tooltip>
                </div>

                {item.movements.length === 0 ? (
                  <Empty className="border">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <HistoryIcon />
                      </EmptyMedia>
                      <EmptyTitle>Nenhuma movimentação</EmptyTitle>
                      <EmptyDescription>Registre uma entrada ou saída para começar o extrato.</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <ItemGroup className="gap-2">
                    {item.movements.map((movement) => (
                      <Item
                        key={movement.id}
                        variant="muted"
                        size="sm"
                        className="cursor-pointer text-left hover:bg-muted"
                        render={
                          <button
                            type="button"
                            aria-label={`Ver movimentação de ${formatDateTime(movement.dateTime)}`}
                            onClick={() => setSelectedMovementId(movement.id)}
                          />
                        }
                      >
                        {hasMovementPhoto(movement, failedMovementImageIds) ? (
                          <ItemMedia>
                            <img
                              src={movement.image_url}
                              alt=""
                              className="size-10 rounded-md border object-cover"
                              onError={() => setFailedMovementImageIds((current) => new Set(current).add(movement.id))}
                            />
                          </ItemMedia>
                        ) : null}
                        <ItemContent>
                          <ItemTitle className="justify-between">
                            <Badge variant={MOVEMENT_TYPE_BADGE[movement.movementType]}>
                              {MOVEMENT_TYPE_LABEL[movement.movementType]}
                            </Badge>
                            <span className="tabular-nums">{movement.amount}</span>
                          </ItemTitle>
                          <ItemDescription>{movement.description}</ItemDescription>
                          <ItemDescription className="text-xs">{formatDateTime(movement.dateTime)}</ItemDescription>
                        </ItemContent>
                        <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                      </Item>
                    ))}
                  </ItemGroup>
                )}
              </div>
            ) : (
              <form
                id={MOVEMENT_FORM_ID}
                onSubmit={submitMovement}
                className="flex flex-col gap-3 rounded-lg border p-4"
              >
                {error === null ? null : (
                  <Alert variant="destructive">
                    <AlertTitle>Não foi possível registrar o movimento</AlertTitle>
                    <AlertDescription>{error.message}</AlertDescription>
                  </Alert>
                )}

                <Field>
                  <FieldLabel htmlFor="movimento-quantidade">
                    Quantidade — {MOVEMENT_TYPE_LABEL[movementType]}
                  </FieldLabel>
                  <Input
                    id="movimento-quantidade"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={movementType === "SAIDA" ? Math.min(item.amount, MAX_ITEM_AMOUNT) : MAX_ITEM_AMOUNT}
                    step={1}
                    required
                    autoFocus
                    disabled={isPending}
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                  />
                  <FieldDescription>
                    {movementType === "SAIDA"
                      ? `Número inteiro, até o saldo atual (${item.amount}).`
                      : `Número inteiro, de 1 a ${MAX_ITEM_AMOUNT.toLocaleString("pt-BR")}.`}
                  </FieldDescription>
                </Field>

                <Field>
                  <FieldLabel htmlFor="movimento-destino">
                    {movementType === "ENTRADA" ? "Origem" : "Destino"}
                  </FieldLabel>
                  <Input
                    id="movimento-destino"
                    maxLength={MAX_NAME_LENGTH}
                    required
                    disabled={isPending}
                    value={destination}
                    onChange={(event) => setDestination(event.target.value)}
                    placeholder={
                      movementType === "ENTRADA" ? "Ex.: Fornecedor, doação..." : "Ex.: Setor, unidade, paciente..."
                    }
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="movimento-foto">
                    Foto comprovante <span className="font-normal text-muted-foreground">(opcional)</span>
                  </FieldLabel>
                  {movementImageFile === null ? (
                    <Input
                      id="movimento-foto"
                      type="file"
                      accept={ITEM_IMAGE_MIME_ACCEPT}
                      disabled={isPending}
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null
                        if (file !== null && (!isImageFile(file) || file.size > MAX_MOVEMENT_IMAGE_BYTES)) {
                          toast.add({ title: "Arquivo inválido", description: "Selecione uma imagem de até 10 MB." })
                          event.target.value = ""
                          return
                        }
                        setMovementImageFile(file)
                      }}
                    />
                  ) : (
                    <Attachment>
                      <AttachmentMedia variant="image">
                        {movementImagePreviewUrl === null ? null : <img src={movementImagePreviewUrl} alt="" />}
                      </AttachmentMedia>
                      <AttachmentContent>
                        <AttachmentTitle>{movementImageFile.name}</AttachmentTitle>
                        <AttachmentDescription>{formatFileSize(movementImageFile.size)}</AttachmentDescription>
                      </AttachmentContent>
                      <AttachmentActions>
                        <AttachmentAction
                          aria-label="Remover foto"
                          disabled={isPending}
                          onClick={() => setMovementImageFile(null)}
                        >
                          <XIcon />
                        </AttachmentAction>
                      </AttachmentActions>
                    </Attachment>
                  )}
                  <FieldDescription>
                    Opcional (nota fiscal, foto do material, protocolo assinado…). Imagem de até 10 MB.
                  </FieldDescription>
                </Field>
              </form>
            )}
          </div>
        )}

        <DialogFooter>
          {selectedMovement !== null ? (
            <Button variant="outline" onClick={() => setSelectedMovementId(null)}>
              <ArrowLeftIcon data-icon="inline-start" />
              Voltar ao extrato
            </Button>
          ) : movementType === null ? (
            <>
              <DialogClose render={<Button variant="outline">Fechar</Button>} />
              {item === null ? null : (
                <Button variant="destructive" onClick={() => onDelete(item)}>
                  <Trash2Icon data-icon="inline-start" />
                  Excluir
                </Button>
              )}
              {item === null ? null : (
                <Button variant="outline" onClick={() => onEdit(item)}>
                  <PencilIcon data-icon="inline-start" />
                  Editar
                </Button>
              )}
            </>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={cancelMovement} disabled={isPending}>
                Cancelar
              </Button>
              <Button type="submit" form={MOVEMENT_FORM_ID} disabled={isPending}>
                {isPending ? <Spinner data-icon="inline-start" /> : null}
                Confirmar
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>

      <ImageLightbox src={zoomedImageUrl} onOpenChange={(open) => (open ? null : setZoomedImageUrl(null))} />
    </Dialog>
  )
}
