import type { ReactNode } from "react"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { FileTextIcon, PencilIcon, Trash2Icon } from "lucide-react"

import type { Apac } from "@/api/apacs"
import { APAC_PRIORITY_LABEL, APAC_STATUS_BADGE, APAC_STATUS_LABEL } from "@/lib/apac"
import { useCatalogLabels, useUnitLabel } from "@/hooks/use-catalog"
import { useOpenApacPdf } from "@/hooks/use-apacs"
import { useSession } from "@/hooks/use-session"
import { canUseProntuario } from "@/lib/permissions"
import { ApacDoctorSection } from "@/components/prontuario/apac-doctor-section"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ApacSection } from "@/components/apacs/apac-section"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import { CopyValue } from "@/components/copy-value"

const NOT_PROVIDED = "Não informado"

/** Par rótulo/valor da grade. Valor ausente fica apagado, para não competir com o que foi preenchido. */
function Detail({ label, value, className }: { label: string; value: ReactNode | null; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5 rounded-lg border px-3 py-2", className)}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("text-sm font-medium break-words", value === null && "font-normal text-muted-foreground")}>
        {value ?? NOT_PROVIDED}
      </dd>
    </div>
  )
}

function formatDate(value: string | null, pattern = "dd/MM/yyyy") {
  if (value === null) {
    return null
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : format(date, pattern, { locale: ptBR })
}

/** Nascimento vem como meia-noite UTC: formatar no fuso local jogaria para o dia anterior. */
function formatBirthDate(value: string | null) {
  return value === null ? null : formatDate(value.slice(0, 10) + "T12:00:00")
}

export function ApacDetailsDialog({
  apac,
  onOpenChange,
  onEdit,
  onDelete,
}: {
  apac: Apac | null
  onOpenChange: (open: boolean) => void
  onEdit: (apac: Apac) => void
  /** Omitido quando o perfil não pode excluir (`canDeleteApacs`) — o botão some. */
  onDelete?: (apac: Apac) => void
}) {
  const openPdf = useOpenApacPdf()
  const { procedureLabel, acsLabel } = useCatalogLabels()
  const unitLabel = useUnitLabel()
  const { claims } = useSession()
  const showDoctor = claims !== null && canUseProntuario(claims.role)

  return (
    <Dialog open={apac !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{apac?.name ?? "APAC"}</DialogTitle>
        </DialogHeader>

        {apac === null ? null : (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-2">
              {apac.protocolCode === null ? null : (
                <span className="mr-1 text-sm font-semibold tabular-nums">{apac.protocolCode}</span>
              )}
              <Badge variant={APAC_STATUS_BADGE[apac.status]}>{APAC_STATUS_LABEL[apac.status]}</Badge>
              <Badge variant={apac.priority === "URGENTE" ? "destructive" : "outline"}>
                {APAC_PRIORITY_LABEL[apac.priority]}
              </Badge>
              {apac.hasPdf ? (
                <Badge variant="secondary">
                  <FileTextIcon data-icon="inline-start" />
                  PDF anexado
                </Badge>
              ) : null}
            </div>

            <ApacSection title="Solicitação">
              <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Detail label="Procedimento" value={procedureLabel(apac.procedure)} className="sm:col-span-2" />
                <Detail label="Agente de Saúde (ACS)" value={acsLabel(apac.acs)} />
                <Detail label="Município" value={apac.municipality} />
                <Detail label="Unidade de saúde" value={apac.unit === null ? null : unitLabel(apac.unit)} />
              </dl>
            </ApacSection>

            <Separator />

            <ApacSection title="Paciente">
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-[1.5fr_1.2fr_1fr]">
                <Detail
                  label="CNS"
                  value={apac.cns === null ? null : <CopyValue kind="CNS" value={apac.cns} />}
                  className="col-span-2 sm:col-span-1"
                />
                <Detail label="CPF" value={apac.cpf === null ? null : <CopyValue kind="CPF" value={apac.cpf} />} />
                <Detail label="Nascimento" value={formatBirthDate(apac.birthDate)} />
              </dl>
            </ApacSection>

            <Separator />

            <ApacSection title="Observação">
              {apac.note === null ? (
                <p className="rounded-lg border border-dashed px-3 py-2.5 text-sm text-muted-foreground">
                  Sem observação.
                </p>
              ) : (
                <p className="rounded-lg border bg-muted/50 px-3 py-2.5 text-sm break-words whitespace-pre-wrap">
                  {apac.note}
                </p>
              )}
            </ApacSection>

            {showDoctor ? (
              <>
                <Separator />
                <ApacDoctorSection key={apac.id} apac={apac} />
              </>
            ) : null}

            <p className="text-xs text-muted-foreground">
              Cadastrada em {formatDate(apac.createdAt, "dd/MM/yyyy 'às' HH:mm") ?? "—"} · atualizada em{" "}
              {formatDate(apac.updatedAt, "dd/MM/yyyy 'às' HH:mm") ?? "—"}
            </p>
          </div>
        )}

        <DialogFooter>
          {apac === null || onDelete === undefined ? null : (
            <Button variant="destructive" onClick={() => onDelete(apac)}>
              <Trash2Icon data-icon="inline-start" />
              Excluir
            </Button>
          )}
          {apac === null ? null : (
            <Button variant="outline" onClick={() => onEdit(apac)}>
              <PencilIcon data-icon="inline-start" />
              Editar
            </Button>
          )}
          {apac?.hasPdf === true ? (
            <Button disabled={openPdf.pendingId === apac.id} onClick={() => openPdf.open(apac.id)}>
              {openPdf.pendingId === apac.id ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <FileTextIcon data-icon="inline-start" />
              )}
              Ver PDF
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
