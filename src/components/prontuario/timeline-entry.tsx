import type { ComponentType, ReactNode } from "react"
import {
  Building2Icon,
  CalendarClockIcon,
  ClipboardListIcon,
  FilePlus2Icon,
  FileSearchIcon,
  FileTextIcon,
  FileWarningIcon,
  FlaskConicalIcon,
  HouseIcon,
} from "lucide-react"

import type { TimelineItem, TimelineType } from "@/api/prontuario"
import { useCatalogLabels, useUnitLabel } from "@/hooks/use-catalog"
import { APAC_PRIORITY_LABEL, APAC_STATUS_BADGE, APAC_STATUS_LABEL } from "@/lib/apac"
import { LAB_LOCATION_LABEL, LAB_STATE_BADGE, LAB_STATE_LABEL } from "@/lib/laboratory"
import {
  EVOLUTION_STATUS_BADGE,
  EVOLUTION_STATUS_LABEL,
  formatDay,
  formatProntuarioInstant,
  REVIEW_REASON_LABEL,
  REVIEW_STATE_BADGE,
  REVIEW_STATE_LABEL,
  TIMELINE_TYPE_LABEL,
} from "@/lib/prontuario"
import { cn } from "@/lib/utils"
import { RETURN_STATUS_BADGE, RETURN_STATUS_LABEL, suggestedPeriod } from "@/lib/returns"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

type BadgeVariant = React.ComponentProps<typeof Badge>["variant"]

/** Os status e afins chegam como texto livre: o que não estiver no mapa aparece como veio. */
const lookup = <T,>(map: Record<string, T>, key: string): T | undefined => map[key]

const statusBadge = (labels: Record<string, string>, variants: Record<string, BadgeVariant>, status: string) => (
  <Badge variant={lookup(variants, status) ?? "outline"}>{lookup(labels, status) ?? status}</Badge>
)

const place = (location: string) => lookup<string>(LAB_LOCATION_LABEL, location) ?? location

/** O ícone ajuda a achar o tipo de registro sem ler. */
const TYPE_ICON: Record<TimelineType, ComponentType<{ className?: string }>> = {
  APAC: FileTextIcon,
  PENDENCIA_APAC: FileWarningIcon,
  PEDIDO_LABORATORIO: FlaskConicalIcon,
  LAUDO: FilePlus2Icon,
  EVOLUCAO: ClipboardListIcon,
  RETORNO: CalendarClockIcon,
}

/** Urgente em vermelho e eletiva em azul, na etiqueta e na borda do registro. */
const PRIORITY_BADGE: Record<string, BadgeVariant> = { URGENTE: "destructive", ELETIVO: "info" }
const PRIORITY_BORDER: Record<string, string> = { URGENTE: "border-l-destructive", ELETIVO: "border-l-info" }

type Content = { title: ReactNode; badge?: ReactNode; lines: (string | null)[]; action?: ReactNode }

/** Um registro da linha do tempo: só o resumo, que é tudo o que a API manda (sem texto clínico). */
export function TimelineEntry({
  item,
  onOpenReport,
  onOpenEvolution,
}: {
  item: TimelineItem
  onOpenReport: (item: Extract<TimelineItem, { type: "LAUDO" }>) => void
  onOpenEvolution: (id: string) => void
}) {
  const { procedureLabel, acsLabel } = useCatalogLabels()
  const unitLabel = useUnitLabel()

  const describe = (): Content => {
    switch (item.type) {
      case "APAC":
        return {
          title: `${item.code} · ${procedureLabel(item.procedure)}`,
          badge: (
            <>
              {statusBadge(APAC_PRIORITY_LABEL, PRIORITY_BADGE, item.priority)}
              {statusBadge(APAC_STATUS_LABEL, APAC_STATUS_BADGE, item.status)}
            </>
          ),
          lines: [
            [
              `ACS ${acsLabel(item.acs)}`,
              item.unit === null ? null : unitLabel(item.unit),
              item.hasPdf ? "com PDF" : null,
            ]
              .filter(Boolean)
              .join(" · "),
            item.note,
          ],
        }
      case "PENDENCIA_APAC":
        return {
          title: lookup<string>(REVIEW_REASON_LABEL, item.reason) ?? item.reason,
          badge: statusBadge(REVIEW_STATE_LABEL, REVIEW_STATE_BADGE, item.status),
          lines: [`Turno ${item.round} · pedido por ${item.authorName}`],
        }
      case "PEDIDO_LABORATORIO":
        return {
          title: `${item.code} · ${item.exams.join(", ")}`,
          badge: statusBadge(LAB_STATE_LABEL, LAB_STATE_BADGE, item.status),
          lines: [
            `Solicitante: ${item.authorName} · ${place(item.location)}`,
            item.scheduledFor === null ? null : `Coleta em ${formatProntuarioInstant(item.scheduledFor)}`,
          ],
        }
      case "LAUDO":
        return {
          title: item.exams.join(", "),
          badge: (
            <>
              <Badge variant={item.readAt === null ? "secondary" : "info"}>
                {item.readAt === null ? "Não visualizado" : "Visualizado"}
              </Badge>
              {item.analyzedAt === null ? null : <Badge variant="success">Analisado</Badge>}
            </>
          ),
          lines: [`Versão ${item.version}${item.authorName === null ? "" : ` · ${item.authorName}`}`],
          action: (
            <Button size="sm" onClick={() => onOpenReport(item)}>
              <FileSearchIcon data-icon="inline-start" />
              Abrir laudo
            </Button>
          ),
        }
      case "EVOLUCAO":
        return {
          title: item.mine ? "Sua evolução" : item.authorName,
          badge: statusBadge(EVOLUTION_STATUS_LABEL, EVOLUTION_STATUS_BADGE, item.status),
          lines: [`Atendimento de ${formatDay(item.occurredAt)} · versão ${item.version}`],
          action: (
            <Button size="sm" variant="outline" onClick={() => onOpenEvolution(item.id)}>
              Abrir
            </Button>
          ),
        }
      case "RETORNO":
        return {
          title: (
            <span className="flex items-center gap-2 text-base">
              {item.location === "DOMICILIO" ? <HouseIcon className="size-4" /> : <Building2Icon className="size-4" />}
              {place(item.location)}
            </span>
          ),
          badge: statusBadge(RETURN_STATUS_LABEL, RETURN_STATUS_BADGE, item.status),
          lines: [
            `Sugerido: ${suggestedPeriod(item)} · pedido por ${item.authorName}`,
            item.scheduledAt === null ? null : `Marcado para ${formatProntuarioInstant(item.scheduledAt)}`,
          ],
        }
    }
  }

  const { title, badge, lines, action } = describe()
  const TypeIcon = TYPE_ICON[item.type]
  const priority = item.type === "APAC" ? lookup(PRIORITY_BORDER, item.priority) : undefined

  return (
    <li className={cn("flex flex-wrap items-start gap-3 rounded-lg border p-3", priority && ["border-l-4", priority])}>
      <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex items-center gap-2 rounded-md bg-type-tag px-2.5 py-1 text-base font-bold tracking-wide uppercase">
            <TypeIcon className="size-5" />
            {TIMELINE_TYPE_LABEL[item.type]}
          </span>
          <span className="text-sm text-muted-foreground tabular-nums">{formatDay(item.occurredAt)}</span>
          {badge}
        </div>
        <div className="text-sm font-medium break-words">{title}</div>
        {lines.map((line, index) =>
          line === null || line === "" ? null : (
            <p key={index} className="text-sm break-words text-muted-foreground">
              {line}
            </p>
          )
        )}
      </div>
      {action === undefined ? null : <div className="ml-auto self-center">{action}</div>}
    </li>
  )
}
