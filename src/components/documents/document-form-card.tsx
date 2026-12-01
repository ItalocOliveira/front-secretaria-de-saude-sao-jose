import { useState, type DragEvent } from "react"
import { CheckIcon, FileTextIcon, FileUpIcon, XIcon } from "lucide-react"

import {
  DOCUMENT_DESTINATION_LABEL,
  DOCUMENT_DESTINATION_LIST,
  DOCUMENT_PDF_MIME,
  DOCUMENT_TYPE,
  documentTitle,
  type DocumentDestination,
  type DocumentType,
} from "@/lib/document"
import { cn, formatFileSize } from "@/lib/utils"
import { useCreateDocument, useUploadDocumentPdf } from "@/hooks/use-documents"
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
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  DocumentIdentificationFields,
  type DocumentIdentificationValue,
} from "@/components/documents/document-identification-fields"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { MAX_NAME_LENGTH, MAX_TEXT_LENGTH } from "@/lib/field-limits"

const INITIAL_FORM = {
  identification: { type: "", otherType: "" } as DocumentIdentificationValue,
  note: "",
  destination: "" as DocumentDestination | "",
  otherDestination: "",
  pdfFile: null as File | null,
}

/**
 * Documento já criado, mas o `PUT` pro R2 falhou (link expirado, rede caiu no meio do
 * envio...). Guarda só o necessário pra reenviar sem recriar o registro — não há
 * endpoint pra regerar a `uploadUrl` isoladamente.
 */
type PendingUpload = { uploadUrl: string; file: File; documentName: string }

/** Área de seleção/arraste do PDF. Rejeita o que não for PDF com um aviso. */
function PdfDropzone({ disabled, onFile }: { disabled: boolean; onFile: (file: File) => void }) {
  const [dragging, setDragging] = useState(false)

  const accept = (file: File | undefined) => {
    if (file === undefined) return
    if (file.type !== DOCUMENT_PDF_MIME) {
      toast.add({ title: "Arquivo inválido", description: "Selecione um arquivo PDF." })
      return
    }
    onFile(file)
  }

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragging(false)
    if (!disabled) accept(event.dataTransfer.files[0])
  }

  return (
    <label
      htmlFor="documento-pdf"
      data-dragging={dragging || undefined}
      onDragOver={(event) => {
        event.preventDefault()
        if (!disabled) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-input px-4 py-6 text-center transition-colors hover:bg-muted/50 has-focus-visible:border-ring has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50 data-dragging:border-primary data-dragging:bg-muted/50",
        disabled && "pointer-events-none opacity-50"
      )}
    >
      <FileUpIcon className="mb-1 size-5 text-muted-foreground" />
      <span className="text-sm font-medium">Selecionar ou arrastar arquivo PDF</span>
      <span className="text-xs text-muted-foreground">Anexo opcional</span>
      <input
        id="documento-pdf"
        type="file"
        accept={DOCUMENT_PDF_MIME}
        disabled={disabled}
        className="sr-only"
        onChange={(event) => {
          accept(event.target.files?.[0])
          event.target.value = ""
        }}
      />
    </label>
  )
}

export function DocumentFormCard({ ref }: { ref?: React.Ref<HTMLDivElement> }) {
  const [form, setForm] = useState(INITIAL_FORM)
  const [validating, setValidating] = useState(false)
  const [pendingUpload, setPendingUpload] = useState<PendingUpload | null>(null)
  const {
    mutate: createDocument,
    isPending: creating,
    error: createError,
    reset: resetCreateMutation,
  } = useCreateDocument()
  const {
    mutate: uploadPdf,
    isPending: uploading,
    error: uploadError,
    reset: resetUploadMutation,
  } = useUploadDocumentPdf()

  const isPending = creating || uploading

  const patch = (partial: Partial<typeof INITIAL_FORM>) => setForm((current) => ({ ...current, ...partial }))

  // Derivado no render, sem `useEffect`.
  const isOutro = form.destination === "OUTRO"
  // Número e protocolo vêm da API (contagem por tipo e por ano): o formulário só manda o tipo.
  const isOtherType = form.identification.type === DOCUMENT_TYPE.OUTRO
  const typeMissing = form.identification.type === "" || (isOtherType && form.identification.otherType.trim() === "")
  const destinationMissing = form.destination === ""
  const otherDestinationMissing = isOutro && form.otherDestination.trim() === ""
  const isValid = !typeMissing && !destinationMissing && !otherDestinationMissing

  const reset = () => {
    setForm(INITIAL_FORM)
    setValidating(false)
    setPendingUpload(null)
    resetCreateMutation()
    resetUploadMutation()
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!isValid) {
      setValidating(true)
      toast.add({ title: "Campos obrigatórios", description: "Preencha os campos destacados para continuar." })
      return
    }

    createDocument(
      {
        type: form.identification.type as DocumentType,
        other_type: isOtherType ? form.identification.otherType.trim() : undefined,
        note: form.note.trim() === "" ? undefined : form.note,
        destination: form.destination as DocumentDestination,
        other_destination: isOutro ? form.otherDestination : undefined,
      },
      {
        onSuccess: ({ document, uploadUrl }) => {
          const title = documentTitle(document)
          if (form.pdfFile === null) {
            toast.add({ title: `${title} cadastrado`, description: `Protocolo ${document.protocolNumber} gerado.` })
            reset()
            return
          }

          uploadPdf(
            { uploadUrl, file: form.pdfFile },
            {
              onSuccess: () => {
                toast.add({
                  title: `${title} cadastrado`,
                  description: `Protocolo ${document.protocolNumber} gerado. PDF enviado.`,
                })
                reset()
              },
              // Documento já existe — não recriar. Guarda o arquivo pra permitir só o reenvio do PUT.
              onError: () => setPendingUpload({ uploadUrl, file: form.pdfFile as File, documentName: title }),
            }
          )
        },
      }
    )
  }

  const retryUpload = () => {
    if (pendingUpload === null) return

    uploadPdf(
      { uploadUrl: pendingUpload.uploadUrl, file: pendingUpload.file },
      {
        onSuccess: () => {
          toast.add({
            title: "PDF enviado",
            description: `PDF de ${pendingUpload.documentName} enviado com sucesso.`,
          })
          reset()
        },
      }
    )
  }

  const dismissPendingUpload = () => {
    toast.add({
      title: "Documento cadastrado sem o PDF",
      description: "Você pode anexar o documento depois, quando o reenvio estiver disponível.",
    })
    reset()
  }

  return (
    <Card ref={ref}>
      {pendingUpload === null ? (
        <form onSubmit={handleSubmit} className="flex flex-col gap-(--card-spacing)">
          <CardHeader>
            <CardTitle>Cadastro de novo documento</CardTitle>
            <CardDescription>Preencha os dados do documento para gerar um protocolo.</CardDescription>
          </CardHeader>

          <CardContent>
            <FieldGroup>
              {createError === null ? null : (
                <Alert variant="destructive">
                  <AlertTitle>Não foi possível cadastrar o documento</AlertTitle>
                  <AlertDescription>{createError.message}</AlertDescription>
                </Alert>
              )}

              <DocumentIdentificationFields
                idPrefix="documento"
                value={form.identification}
                onValueChange={(identification) => patch({ identification })}
                disabled={isPending}
                validating={validating}
              />

              <Field data-invalid={validating && destinationMissing}>
                <FieldLabel htmlFor="documento-destino">Destino</FieldLabel>
                <Select
                  value={form.destination || null}
                  onValueChange={(destination: string | null) =>
                    patch({
                      destination: (destination ?? "") as DocumentDestination | "",
                      otherDestination: destination === "OUTRO" ? form.otherDestination : "",
                    })
                  }
                >
                  <SelectTrigger id="documento-destino" className="w-full" disabled={isPending}>
                    <SelectValue placeholder="Selecione o destino">
                      {(destination: string | null) =>
                        destination
                          ? DOCUMENT_DESTINATION_LABEL[destination as DocumentDestination]
                          : "Selecione o destino"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {DOCUMENT_DESTINATION_LIST.map((destination) => (
                        <SelectItem key={destination} value={destination}>
                          {DOCUMENT_DESTINATION_LABEL[destination]}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              {isOutro ? (
                <Field data-invalid={validating && otherDestinationMissing}>
                  <FieldLabel htmlFor="documento-outro-destino">Qual destino?</FieldLabel>
                  <Input
                    id="documento-outro-destino"
                    maxLength={MAX_NAME_LENGTH}
                    required
                    disabled={isPending}
                    aria-invalid={validating && otherDestinationMissing}
                    value={form.otherDestination}
                    onChange={(event) => patch({ otherDestination: event.target.value })}
                  />
                </Field>
              ) : null}

              <Field>
                <FieldLabel htmlFor="documento-observacao">Observação</FieldLabel>
                <Textarea
                  id="documento-observacao"
                  maxLength={MAX_TEXT_LENGTH}
                  disabled={isPending}
                  value={form.note}
                  onChange={(event) => patch({ note: event.target.value })}
                />
                <FieldDescription>Opcional.</FieldDescription>
              </Field>

              <Field>
                <FieldLabel htmlFor="documento-pdf">Documento (PDF)</FieldLabel>
                {form.pdfFile === null ? (
                  <PdfDropzone disabled={isPending} onFile={(pdfFile) => patch({ pdfFile })} />
                ) : (
                  <Attachment>
                    <AttachmentMedia>
                      <FileTextIcon />
                    </AttachmentMedia>
                    <AttachmentContent>
                      <AttachmentTitle>{form.pdfFile.name}</AttachmentTitle>
                      <AttachmentDescription>{formatFileSize(form.pdfFile.size)}</AttachmentDescription>
                    </AttachmentContent>
                    <AttachmentActions>
                      <AttachmentAction
                        aria-label="Remover arquivo"
                        disabled={isPending}
                        onClick={() => patch({ pdfFile: null })}
                      >
                        <XIcon />
                      </AttachmentAction>
                    </AttachmentActions>
                  </Attachment>
                )}
              </Field>
            </FieldGroup>
          </CardContent>

          <CardFooter className="justify-end gap-2">
            <Button type="button" variant="ghost" onClick={reset} disabled={isPending}>
              <XIcon data-icon="inline-start" />
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Spinner data-icon="inline-start" /> : <CheckIcon data-icon="inline-start" />}
              Cadastrar documento
            </Button>
          </CardFooter>
        </form>
      ) : (
        <>
          <CardHeader>
            <CardTitle>Cadastro de novo documento</CardTitle>
            <CardDescription>Documento cadastrado — envio do PDF pendente</CardDescription>
          </CardHeader>

          <CardContent>
            <Alert variant="destructive">
              <AlertTitle>O envio do PDF falhou</AlertTitle>
              <AlertDescription>
                O documento {pendingUpload.documentName} já foi cadastrado — só o documento não foi salvo.{" "}
                {uploadError?.message ?? "Tente reenviar o arquivo."}
              </AlertDescription>
            </Alert>
          </CardContent>

          <CardFooter className="justify-end gap-2">
            <Button variant="ghost" onClick={dismissPendingUpload} disabled={uploading}>
              <XIcon data-icon="inline-start" />
              Continuar sem PDF
            </Button>
            <Button onClick={retryUpload} disabled={uploading}>
              {uploading ? <Spinner data-icon="inline-start" /> : <CheckIcon data-icon="inline-start" />}
              Tentar reenviar
            </Button>
          </CardFooter>
        </>
      )}
    </Card>
  )
}
