import { CircleCheckIcon, CircleDashedIcon, ClockIcon, TriangleAlertIcon } from "lucide-react"

import { DOSE_SITUATION_BADGE, DOSE_SITUATION_LABEL, type DoseSituation } from "@/lib/vaccination"
import { Badge } from "@/components/ui/badge"

const ICON: Record<DoseSituation, typeof ClockIcon> = {
  APLICADA: CircleCheckIcon,
  AGUARDANDO_AGENDAMENTO: CircleDashedIcon,
  ATRASADA: TriangleAlertIcon,
  PENDENTE: ClockIcon,
}

/** Situação da dose: cor **e** ícone/texto, para não depender só da cor. */
export function DoseSituationBadge({ situation }: { situation: DoseSituation }) {
  const Icon = ICON[situation]

  return (
    <Badge variant={DOSE_SITUATION_BADGE[situation]}>
      <Icon data-icon="inline-start" />
      {DOSE_SITUATION_LABEL[situation]}
    </Badge>
  )
}
