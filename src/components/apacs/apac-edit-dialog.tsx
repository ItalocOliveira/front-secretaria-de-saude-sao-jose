import { useRef, useState, type ChangeEvent } from "react"
import { CheckIcon, ExternalLinkIcon, FileTextIcon, FileUpIcon } from "lucide-react"

import type { Apac, UpdateApacPayload } from "@/api/apacs"
import { APAC_STATUS_LABEL, APAC_STATUS_LIST, type ApacAcs, type ApacProcedure, type ApacStatus } from "@/lib/apac"
import { APAC_PDF_MIME } from "@/lib/apac-form"
import { useAttachApacPdf, useOpenApacPdf, useUpdateApac } from "@/hooks/use-apacs"
import { ApacSection } from "@/components/apacs/apac-section"
import { ApacAcsSelect } from "@/components/apacs/apac-acs-select"
import { ApacProcedureCombobox } from "@/components/apacs/apac-procedure-combobox"
import { ApacUnitField } from "@/components/apacs/apac-unit-field"
import { useAgentUnit } from "@/hooks/use-agent-unit"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Attachment,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from "@/components/ui/attachment"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
import { Textarea } from "@/components/ui/textarea"
import { samePersonName } from "@/lib/names"
import { MAX_NAME_LENGTH, MAX_TEXT_LENGTH } from "@/lib/field-limits"

type FormValues = {
  name: string
  acs: ApacAcs
  unit: string
  procedure: ApacProcedure
  note: string
  status: ApacStatus
}

function toFormValues(apac: Apac): FormValues {
  return {
    name: apac.name,
    acs: apac.acs,
    unit: apac.unit ?? "",
    procedure: apac.procedure,
    note: apac.note ?? "",
    status: apac.status,
  }
}

function diffPayload(apac: Apac, values: FormValues): UpdateApacPayload {
  const payload: UpdateApacPayload = {}

  if (values.name !== apac.name) payload.name = values.name
  if (values.acs !== apac.acs) payload.acs = values.acs
  // Ao trocar o ACS a unidade vai junto; vazia não apaga, então não é enviada.
  if (values.unit !== "" && (values.unit !== apac.unit || values.acs !== apac.acs)) payload.unit = values.unit
  if (values.procedure !== apac.procedure) payload.procedure = values.procedure
  // A API apara as pontas e trata "" como "apagar".
  if (values.note.trim() !== (apac.note ?? "").trim()) payload.note = values.note.trim()
  if (values.status !== apac.status) payload.status = values.status

  return payload
}

export function ApacEditDialog({ apac, onOpenChange }: { apac: Apac | null; onOpenChange: (open: boolean) => void }) {
  const [values, setValues] = useState<FormValues | null>(null)
  const pdfInputRef = useRef<HTMLInputElement>(null)
  const { mutate: updateApac, isPending: saving, error, reset } = useUpdateApac()
  const {
    mutate: attachPdf,
    isPending: uploadingPdf,
    error: pdfError,
    data: attachedApac,
    reset: resetAttachPdf,
  } = useAttachApacPdf()
  const openPdf = useOpenApacPdf()
  const agentUnit = useAgentUnit()

  const isPending = saving || uploadingPdf

  // Deriva do `apac` recebido, mas permite o usuário digitar por cima — sem `useEffect`.
  const current = values ?? (apac === null ? null : toFormValues(apac))

  // O `apac` recebido é um retrato de quando o diálogo abriu; depois do `confirm`, vale a resposta dele.
  const pdfSource = attachedApac !== undefined && attachedApac.id === apac?.id ? attachedApac : apac
  const hasPdf = pdfSource?.hasPdf === true

  const close = () => {
    reset()
    resetAttachPdf()
    setValues(null)
    onOpenChange(false)
  }

  // O PDF é enviado assim que escolhido (`upload-url` → `PUT` no R2 → `confirm`), independente do "Salvar".
  const handlePdfChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null
    event.target.value = ""
    if (apac === null || file === null) {
      return
    }
    if (file.type !== APAC_PDF_MIME) {
      toast.add({ title: "Arquivo inválido", description: "Selecione um arquivo PDF." })
      return
    }

    const replacing = hasPdf
    attachPdf(
      { id: apac.id, file },
      {
        onSuccess: () =>
          toast.add({
            title: replacing ? "PDF substituído" : "PDF anexado",
            description: `Documento da APAC de ${apac.name} enviado com sucesso.`,
          }),
      }
    )
  }

  const submit = () => {
    if (apac === null || current === null) {
      return
    }

    const payload = diffPayload(apac, current)
    if (Object.keys(payload).length === 0) {
      close()
      return
    }

    updateApac(
      { id: apac.id, payload },
      {
        onSuccess: (saved) => {
          toast.add({ title: "APAC atualizada", description: `Os dados de ${saved.name} foram salvos.` })
          close()
        },
      }
    )
  }

  return (
    <Dialog open={apac !== null} onOpenChange={(open) => (open ? null : close())}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Editar APAC</DialogTitle>
        </DialogHeader>

        {current === null ? null : (
          <div className="flex flex-col gap-5">
            {error === null ? null : (
              <Alert variant="destructive">
                <AlertTitle>Não foi possível salvar</AlertTitle>
                <AlertDescription>{error.message}</AlertDescription>
              </Alert>
            )}

            <ApacSection title="Paciente">
              <Field>
                <FieldLabel htmlFor="editar-nome">Nome completo</FieldLabel>
                <Input
                  id="editar-nome"
                  maxLength={MAX_NAME_LENGTH}
                  autoComplete="name"
                  value={current.name}
                  onChange={(event) => setValues({ ...current, name: event.target.value })}
                />
                {apac?.patientId && !samePersonName(current.name, apac.name) ? (
                  <FieldDescription className="text-warning">
                    Mudar o nome corrige a ficha do paciente: ele muda em todo o sistema.
                  </FieldDescription>
                ) : null}
              </Field>
            </ApacSection>

            <Separator />

            <ApacSection title="Solicitação">
              <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field className="sm:col-span-2">
                  <FieldLabel htmlFor="editar-procedimento">Tipo de procedimento</FieldLabel>
                  <ApacProcedureCombobox
                    id="editar-procedimento"
                    value={current.procedure}
                    keep={apac?.procedure}
                    onValueChange={(procedure) => setValues({ ...current, procedure: procedure ?? current.procedure })}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="editar-acs">ACS responsável</FieldLabel>
                  <ApacAcsSelect
                    id="editar-acs"
                    value={current.acs}
                    keep={apac?.acs}
                    onValueChange={(acs) => {
                      if (acs === null) return
                      // Voltar ao ACS original devolve a unidade que a APAC já tinha.
                      const unit = acs === apac?.acs ? (apac.unit ?? "") : agentUnit(acs)
                      setValues({ ...current, acs, unit })
                    }}
                  />
                </Field>
                <ApacUnitField
                  id="editar-unidade"
                  value={current.unit}
                  keep={apac?.unit ?? undefined}
                  onValueChange={(unit) => setValues({ ...current, unit })}
                />
                <Field>
                  <FieldLabel htmlFor="editar-status">Situação</FieldLabel>
                  <Select
                    value={current.status}
                    onValueChange={(status: string | null) =>
                      setValues({ ...current, status: (status ?? current.status) as ApacStatus })
                    }
                  >
                    <SelectTrigger id="editar-status" className="w-full">
                      <SelectValue placeholder="Selecione a situação">
                        {(status: string | null) =>
                          status ? APAC_STATUS_LABEL[status as ApacStatus] : "Selecione a situação"
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {APAC_STATUS_LIST.map((status) => (
                          <SelectItem key={status} value={status}>
                            {APAC_STATUS_LABEL[status]}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              </FieldGroup>
            </ApacSection>

            <Separator />

            <ApacSection title="Observação">
              <Field data-disabled={isPending || undefined}>
                <FieldLabel htmlFor="editar-observacao" className="sr-only">
                  Observação
                </FieldLabel>
                <Textarea
                  id="editar-observacao"
                  maxLength={MAX_TEXT_LENGTH}
                  rows={3}
                  disabled={isPending}
                  value={current.note}
                  onChange={(event) => setValues({ ...current, note: event.target.value })}
                />
                <FieldDescription>Opcional. Deixe em branco para remover a observação.</FieldDescription>
              </Field>
            </ApacSection>

            <Separator />

            <ApacSection title="Documento (PDF)">
              <Field data-disabled={isPending || undefined}>
                <FieldLabel htmlFor="editar-pdf" className="sr-only">
                  Documento (PDF)
                </FieldLabel>
                {pdfError === null ? null : (
                  <Alert variant="destructive">
                    <AlertTitle>Não foi possível enviar o PDF</AlertTitle>
                    <AlertDescription>{pdfError.message}</AlertDescription>
                  </Alert>
                )}
                <Attachment className="w-full" state={uploadingPdf ? "uploading" : hasPdf ? "done" : "idle"}>
                  <AttachmentMedia>{uploadingPdf ? <Spinner /> : <FileTextIcon />}</AttachmentMedia>
                  <AttachmentContent>
                    <AttachmentTitle>
                      {uploadingPdf ? "Enviando PDF…" : hasPdf ? "PDF anexado" : "Sem PDF"}
                    </AttachmentTitle>
                    <AttachmentDescription>
                      {hasPdf ? "Enviar outro arquivo substitui o atual." : "Esta APAC ainda não tem documento."}
                    </AttachmentDescription>
                  </AttachmentContent>
                  <AttachmentActions className="gap-1">
                    {hasPdf && pdfSource !== null ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isPending || openPdf.pendingId === pdfSource.id}
                        onClick={() => openPdf.open(pdfSource.id)}
                      >
                        {openPdf.pendingId === pdfSource.id ? (
                          <Spinner data-icon="inline-start" />
                        ) : (
                          <ExternalLinkIcon data-icon="inline-start" />
                        )}
                        Ver
                      </Button>
                    ) : null}
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => pdfInputRef.current?.click()}
                    >
                      <FileUpIcon data-icon="inline-start" />
                      {hasPdf ? "Substituir PDF" : "Anexar PDF"}
                    </Button>
                  </AttachmentActions>
                </Attachment>
                <input
                  ref={pdfInputRef}
                  id="editar-pdf"
                  type="file"
                  accept={APAC_PDF_MIME}
                  className="sr-only"
                  tabIndex={-1}
                  disabled={isPending}
                  onChange={handlePdfChange}
                />
                <FieldDescription>Enviado na hora, sem precisar clicar em Salvar.</FieldDescription>
              </Field>
            </ApacSection>
          </div>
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
