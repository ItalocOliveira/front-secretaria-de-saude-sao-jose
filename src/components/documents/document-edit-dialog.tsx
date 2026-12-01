import { useState } from "react"
import { CheckIcon } from "lucide-react"

import type { Document, UpdateDocumentPayload } from "@/api/documents"
import {
  DOCUMENT_STATUS_LABEL,
  DOCUMENT_STATUS_LIST,
  DOCUMENT_TYPE,
  documentTitle,
  type DocumentStatus,
} from "@/lib/document"
import { useUpdateDocument } from "@/hooks/use-documents"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import {
  DocumentIdentificationFields,
  type DocumentIdentificationValue,
} from "@/components/documents/document-identification-fields"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { MAX_TEXT_LENGTH } from "@/lib/field-limits"

type FormValues = {
  identification: DocumentIdentificationValue
  note: string
  status: DocumentStatus
}

function toFormValues(document: Document): FormValues {
  return {
    identification: { type: document.type, otherType: document.otherType ?? "" },
    note: document.note ?? "",
    status: document.status,
  }
}

function diffPayload(document: Document, values: FormValues): UpdateDocumentPayload {
  const payload: UpdateDocumentPayload = {}
  const { type, otherType } = values.identification
  const cleanOtherType = otherType.trim()

  // Trocar o tipo renumera na API; "Outro" sempre leva o texto. Mesmo "Outro" com texto novo: só o texto.
  if (type !== "" && type !== document.type) {
    payload.type = type
    if (type === DOCUMENT_TYPE.OUTRO) payload.other_type = cleanOtherType
  } else if (type === DOCUMENT_TYPE.OUTRO && cleanOtherType.toLocaleUpperCase("pt-BR") !== (document.otherType ?? "")) {
    payload.other_type = cleanOtherType
  }
  if (values.note !== (document.note ?? "")) payload.note = values.note
  if (values.status !== document.status) payload.status = values.status

  return payload
}

export function DocumentEditDialog({
  document,
  onOpenChange,
}: {
  document: Document | null
  onOpenChange: (open: boolean) => void
}) {
  const [values, setValues] = useState<FormValues | null>(null)
  const [validating, setValidating] = useState(false)
  const { mutate: updateDocument, isPending, error, reset } = useUpdateDocument()

  // Deriva do `document` recebido, mas permite o usuário digitar por cima — sem `useEffect`.
  const current = values ?? (document === null ? null : toFormValues(document))

  const close = () => {
    reset()
    setValues(null)
    setValidating(false)
    onOpenChange(false)
  }

  const submit = () => {
    if (document === null || current === null) {
      return
    }

    if (current.identification.type === DOCUMENT_TYPE.OUTRO && current.identification.otherType.trim() === "") {
      setValidating(true)
      toast.add({ title: "Campos obrigatórios", description: "Informe o tipo do documento." })
      return
    }

    const payload = diffPayload(document, current)
    if (Object.keys(payload).length === 0) {
      close()
      return
    }

    updateDocument(
      { id: document.id, payload },
      {
        onSuccess: (updated) => {
          toast.add({
            title: `${documentTitle(updated)} atualizado`,
            description: `Protocolo ${updated.protocolNumber}.`,
          })
          close()
        },
      }
    )
  }

  return (
    <Dialog open={document !== null} onOpenChange={(open) => (open ? null : close())}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Editar documento</DialogTitle>
          <DialogDescription>
            {document === null ? "" : `Protocolo ${document.protocolNumber}. Número e protocolo não são editáveis.`}
          </DialogDescription>
        </DialogHeader>

        {current === null ? null : (
          <FieldGroup>
            {error === null ? null : (
              <Alert variant="destructive">
                <AlertTitle>Não foi possível salvar</AlertTitle>
                <AlertDescription>{error.message}</AlertDescription>
              </Alert>
            )}

            <DocumentIdentificationFields
              idPrefix="editar-documento"
              value={current.identification}
              onValueChange={(identification) => setValues({ ...current, identification })}
              current={document ?? undefined}
              validating={validating}
            />

            <Field>
              <FieldLabel htmlFor="editar-documento-observacao">Observação</FieldLabel>
              <Textarea
                id="editar-documento-observacao"
                maxLength={MAX_TEXT_LENGTH}
                value={current.note}
                onChange={(event) => setValues({ ...current, note: event.target.value })}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="editar-documento-status">Situação</FieldLabel>
              <Select
                value={current.status}
                onValueChange={(status: string | null) =>
                  setValues({ ...current, status: (status ?? current.status) as DocumentStatus })
                }
              >
                <SelectTrigger id="editar-documento-status" className="w-full">
                  <SelectValue placeholder="Selecione a situação">
                    {(status: string | null) =>
                      status ? DOCUMENT_STATUS_LABEL[status as DocumentStatus] : "Selecione a situação"
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {DOCUMENT_STATUS_LIST.map((status) => (
                      <SelectItem key={status} value={status}>
                        {DOCUMENT_STATUS_LABEL[status]}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </FieldGroup>
        )}

        <DialogFooter>
          <DialogClose
            render={
              <Button variant="outline" onClick={close} disabled={isPending}>
                Cancelar
              </Button>
            }
          />
          <Button onClick={submit} disabled={isPending}>
            {isPending ? <Spinner data-icon="inline-start" /> : <CheckIcon data-icon="inline-start" />}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
