import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { FileTextIcon, PencilIcon, Trash2Icon } from "lucide-react"

import type { Apac } from "@/api/apacs"
import { APAC_PRIORITY_LABEL, APAC_STATUS_BADGE, APAC_STATUS_LABEL } from "@/lib/apac"
import { useCatalogLabels } from "@/hooks/use-catalog"
import { useOpenApacPdf } from "@/hooks/use-apacs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item"

const NOT_PROVIDED = "Não informado"

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Item variant="muted" size="sm">
      <ItemContent>
        <ItemDescription>{label}</ItemDescription>
        <ItemTitle>{children}</ItemTitle>
      </ItemContent>
    </Item>
  )
}

function formatDate(value: string | null) {
  if (value === null) {
    return NOT_PROVIDED
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? NOT_PROVIDED : format(date, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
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

  return (
    <Dialog open={apac !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{apac?.name ?? "APAC"}</DialogTitle>
          <DialogDescription>Dados retornados por GET /apacs.</DialogDescription>
        </DialogHeader>

        {apac === null ? null : (
          <ItemGroup className="gap-2">
            <DetailRow label="CNS">{apac.cns}</DetailRow>
            <DetailRow label="CPF">{apac.cpf ?? NOT_PROVIDED}</DetailRow>
            <DetailRow label="Agente de Saúde">{acsLabel(apac.acs)}</DetailRow>
            <DetailRow label="Procedimento">
              <Badge variant="secondary">{procedureLabel(apac.procedure)}</Badge>
            </DetailRow>
            <DetailRow label="Município">{apac.municipality ?? NOT_PROVIDED}</DetailRow>
            <DetailRow label="Data de nascimento">{formatDate(apac.birthDate)}</DetailRow>
            <DetailRow label="Cadastrada em">{formatDate(apac.createdAt)}</DetailRow>
            <DetailRow label="Atualizada em">{formatDate(apac.updatedAt)}</DetailRow>
            <DetailRow label="Situação">
              <Badge variant={APAC_STATUS_BADGE[apac.status]}>{APAC_STATUS_LABEL[apac.status]}</Badge>
              <Badge variant={apac.priority === "URGENTE" ? "destructive" : "outline"}>
                {APAC_PRIORITY_LABEL[apac.priority]}
              </Badge>
            </DetailRow>
          </ItemGroup>
        )}

        <DialogFooter>
          <DialogClose render={<Button variant="outline">Fechar</Button>} />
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
