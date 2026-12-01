import type { ComponentType } from "react"
import { CircleCheckIcon, ClockIcon, FilesIcon } from "lucide-react"

import type { DocumentsSummary } from "@/api/documents"
import { Skeleton } from "@/components/ui/skeleton"

type Stat = {
  label: string
  hint: string
  icon: ComponentType<{ className?: string }>
  /** Cor do ícone — só tokens semânticos (o tema escuro vem do `src/index.css`). */
  iconClassName?: string
  value: (summary: DocumentsSummary) => number
}

/** Indicadores gerais — não seguem os filtros da tabela. Contagens vêm da API (`useDocumentsSummary`). */
const STATS: Stat[] = [
  {
    label: "Total",
    hint: "Documentos cadastrados",
    icon: FilesIcon,
    value: (summary) => summary.total,
  },
  {
    label: "Solicitados",
    hint: "Aguardando atendimento",
    icon: ClockIcon,
    iconClassName: "text-warning",
    value: (summary) => summary.requested,
  },
  {
    label: "Atendidos",
    hint: "Já respondidos",
    icon: CircleCheckIcon,
    iconClassName: "text-success",
    value: (summary) => summary.attended,
  },
]

export function DocumentsStats({ summary, isPending }: { summary: DocumentsSummary | undefined; isPending: boolean }) {
  return (
    <section aria-label="Resumo dos documentos" className="grid grid-cols-1 gap-3 *:min-w-0 sm:grid-cols-3">
      {STATS.map((stat) => (
        <div
          key={stat.label}
          className="flex flex-col gap-1.5 rounded-xl bg-card px-4 pt-3.5 pb-4 text-card-foreground ring-1 ring-foreground/10"
        >
          <div className="flex items-start justify-between gap-2 text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0">
            <span className="truncate text-[0.8125rem] font-medium">{stat.label}</span>
            <stat.icon className={stat.iconClassName} />
          </div>
          {isPending || summary === undefined ? (
            <Skeleton className="h-7.5 w-10" />
          ) : (
            <span className="text-3xl leading-none font-bold tracking-tight tabular-nums">{stat.value(summary)}</span>
          )}
          <span className="truncate text-xs text-muted-foreground">{stat.hint}</span>
        </div>
      ))}
    </section>
  )
}
