import { useState } from "react"
import { PencilIcon, PlusIcon, RefreshCwIcon, SyringeIcon } from "lucide-react"

import type { CalendarEntry } from "@/api/vaccination"
import { ageMonthsLabel, formatAgeWindow } from "@/lib/vaccination"
import { canEditVaccinationCalendar } from "@/lib/permissions"
import { cn } from "@/lib/utils"
import { useCalendar } from "@/hooks/use-vaccination"
import { useSession } from "@/hooks/use-session"
import { CalendarEntryDialog } from "@/components/vaccination/calendar-entry-dialog"
import { VaccinesDialog } from "@/components/vaccination/vaccines-dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

type EntryDialog = { entry: CalendarEntry | null }

function EntryRow({ entry, canEdit, onEdit }: { entry: CalendarEntry; canEdit: boolean; onEdit: () => void }) {
  const window = formatAgeWindow(entry.minAgeDays, entry.maxAgeDays)
  return (
    <li className={cn("flex items-start justify-between gap-3 px-4 py-3", !entry.active && "opacity-60")}>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{entry.vaccine.name}</span>
          <span className="text-sm text-muted-foreground">{entry.doseLabel}</span>
          {entry.active ? null : <Badge variant="secondary">Desativada</Badge>}
          {entry.countsForCompletion ? null : <Badge variant="outline">Não conta para a conclusão</Badge>}
          {entry.templateCode === null ? <Badge variant="info">Criada pelo município</Badge> : null}
        </div>
        {window === null ? null : <span className="text-xs text-muted-foreground">Janela: {window}</span>}
        {entry.notes === null ? null : <span className="text-sm text-muted-foreground">{entry.notes}</span>}
      </div>
      {canEdit ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Editar ${entry.vaccine.name} ${entry.doseLabel}`}
                onClick={onEdit}
              >
                <PencilIcon />
              </Button>
            }
          />
          <TooltipContent>Editar</TooltipContent>
        </Tooltip>
      ) : null}
    </li>
  )
}

/**
 * Aba "Calendário": o calendário PNI do município agrupado por idade recomendada (uma idade pode ter várias
 * vacinas) e o catálogo de vacinas. Todo o módulo consulta; só `DIRETOR`, `COORDENADOR` e `SECRETARIO` editam.
 */
export function CalendarTab() {
  const { claims } = useSession()
  const canEdit = claims !== null && canEditVaccinationCalendar(claims.role)
  const [showInactive, setShowInactive] = useState(false)
  const [entryDialog, setEntryDialog] = useState<EntryDialog | null>(null)
  const [vaccinesOpen, setVaccinesOpen] = useState(false)

  // Sem filtro vêm todas; com o switch desligado, só as ativas.
  const { data, isPending, isFetching, error, refetch } = useCalendar(showInactive ? undefined : true)
  const groups = data ?? []

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Calendário de vacinação do município</CardTitle>
          <CardDescription>
            Doses agrupadas pela idade recomendada.{" "}
            {canEdit ? "Você pode editar as doses e o catálogo de vacinas." : "Somente consulta."}
          </CardDescription>
          <CardAction className="flex flex-wrap items-center gap-2">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Atualizar calendário"
                    disabled={isFetching}
                    onClick={() => void refetch()}
                  >
                    <RefreshCwIcon className={cn(isFetching && "animate-spin")} />
                  </Button>
                }
              />
              <TooltipContent>Atualizar</TooltipContent>
            </Tooltip>
            <Button variant="outline" size="sm" onClick={() => setVaccinesOpen(true)}>
              <SyringeIcon data-icon="inline-start" />
              Vacinas
            </Button>
            {canEdit ? (
              <Button size="sm" onClick={() => setEntryDialog({ entry: null })}>
                <PlusIcon data-icon="inline-start" />
                Nova dose
              </Button>
            ) : null}
          </CardAction>
        </CardHeader>
        <CardContent>
          <label className="flex w-fit items-center gap-2 text-sm">
            <Switch checked={showInactive} onCheckedChange={setShowInactive} aria-label="Mostrar doses desativadas" />
            Mostrar doses desativadas
          </label>
        </CardContent>
      </Card>

      {error === null ? null : (
        <Alert variant="destructive">
          <AlertTitle>Não foi possível carregar o calendário</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}

      {isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : null}

      {groups.map((group) => (
        <Card key={group.recommendedAgeMonths} className="gap-0 pb-0">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              {ageMonthsLabel(group.recommendedAgeMonths)}
              <Badge variant="outline" className="tabular-nums">
                {group.entries.length}
              </Badge>
            </CardTitle>
          </CardHeader>
          <ul className="divide-y border-t">
            {group.entries.map((entry) => (
              <EntryRow key={entry.id} entry={entry} canEdit={canEdit} onEdit={() => setEntryDialog({ entry })} />
            ))}
          </ul>
        </Card>
      ))}

      {entryDialog === null ? null : (
        <CalendarEntryDialog
          key={entryDialog.entry?.id ?? "new"}
          open
          entry={entryDialog.entry}
          onOpenChange={(open) => (open ? null : setEntryDialog(null))}
        />
      )}
      <VaccinesDialog open={vaccinesOpen} canEdit={canEdit} onOpenChange={setVaccinesOpen} />
    </div>
  )
}
