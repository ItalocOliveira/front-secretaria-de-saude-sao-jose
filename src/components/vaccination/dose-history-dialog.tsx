import { format } from "date-fns"

import type { DoseHistoryEntry, VaccinationDose } from "@/api/vaccination"
import { DOSE_HISTORY_LABEL, formatApplied, formatSchedule } from "@/lib/vaccination"
import { useDoseHistory } from "@/hooks/use-vaccination"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"

/** Histórico de agendamentos e aplicações de uma dose (`GET /doses/:id/history`). Nada é apagado. */
/** `previous*`/`new*` guardam a data de agendamento, ou a de aplicação nas ações de aplicação. */
function describeChange(entry: DoseHistoryEntry) {
  const previous = entry.previousDate === null ? null : formatSchedule(entry.previousDate, entry.previousTime)
  const next = entry.newDate === null ? null : formatSchedule(entry.newDate, entry.newTime)
  switch (entry.action) {
    case "AGENDADA":
      return `Previsto para ${next ?? "—"}`
    case "REAGENDADA":
      return `De ${previous ?? "—"} para ${next ?? "—"}`
    case "AGENDAMENTO_CANCELADO":
      return `Era para ${previous ?? "—"}`
    case "APLICADA":
      return `Aplicada em ${entry.newDate === null ? "—" : formatApplied(entry.newDate)}`
    case "APLICACAO_CORRIGIDA":
      if (entry.newDate === null) return "Aplicação desfeita"
      return `Aplicação de ${entry.previousDate === null ? "—" : formatApplied(entry.previousDate)} para ${formatApplied(entry.newDate)}`
  }
}

export function DoseHistoryDialog({
  dose,
  onOpenChange,
}: {
  dose: VaccinationDose | null
  onOpenChange: (open: boolean) => void
}) {
  const { data, isPending, error } = useDoseHistory(dose?.id ?? null)

  return (
    <Dialog open={dose !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Histórico — {dose?.vaccine.name}{" "}
            <span className="font-normal text-muted-foreground">{dose?.doseLabel}</span>
          </DialogTitle>
        </DialogHeader>

        {error === null ? null : (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível carregar o histórico</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        {isPending && error === null ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : null}

        {data !== undefined && data.length === 0 ? (
          <Empty className="py-8">
            <EmptyHeader>
              <EmptyTitle>Sem movimentações</EmptyTitle>
              <EmptyDescription>Esta dose ainda não foi agendada nem aplicada.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : null}

        {data !== undefined && data.length > 0 ? (
          <ol className="flex flex-col gap-3">
            {data.map((entry) => (
              <li key={entry.id} className="flex flex-col gap-1 rounded-lg border p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant={entry.action === "APLICADA" ? "success" : "outline"}>
                    {DOSE_HISTORY_LABEL[entry.action]}
                  </Badge>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {format(new Date(entry.createdAt), "dd/MM/yyyy HH:mm")}
                    {entry.userName === null ? "" : ` · ${entry.userName}`}
                  </span>
                </div>
                <span>{describeChange(entry)}</span>
                {entry.reason === null ? null : <span className="text-muted-foreground">Motivo: {entry.reason}</span>}
              </li>
            ))}
          </ol>
        ) : null}

        <DialogFooter>
          <DialogClose render={<Button variant="outline">Fechar</Button>} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
