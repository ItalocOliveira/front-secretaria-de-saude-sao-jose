import { useState } from "react"
import {
  BanIcon,
  CalendarClockIcon,
  CalendarPlusIcon,
  CircleCheckIcon,
  HistoryIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  ShieldAlertIcon,
  SyringeIcon,
  TriangleAlertIcon,
} from "lucide-react"

import type { ChildDetail, VaccinationDose } from "@/api/vaccination"
import { canCorrectVaccination } from "@/lib/permissions"
import {
  ageLabel,
  ageMonthsLabel,
  CHILD_STATUS,
  CHILD_STATUS_BADGE,
  CHILD_STATUS_LABEL,
  formatApplied,
  formatDay,
  formatSchedule,
  groupByAge,
  MAX_OUTSIDE_NOTE_LENGTH,
} from "@/lib/vaccination"
import { cn } from "@/lib/utils"
import { useSession } from "@/hooks/use-session"
import { useAddOutsidePlanNote, useChild, useConcludeChild } from "@/hooks/use-vaccination"
import { ChildFormDialog } from "@/components/vaccination/child-form-dialog"
import { ChildStatusDialog } from "@/components/vaccination/child-status-dialog"
import { DoseApplyDialog } from "@/components/vaccination/dose-apply-dialog"
import { DoseHistoryDialog } from "@/components/vaccination/dose-history-dialog"
import { DoseScheduleDialog } from "@/components/vaccination/dose-schedule-dialog"
import { DoseSituationBadge } from "@/components/vaccination/dose-situation-badge"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { CopyValue } from "@/components/copy-value"
import { ChildDocument } from "@/components/vaccination/child-document"

function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium break-words">{children}</dd>
    </div>
  )
}

type Indicator = { label: string; value: number; className?: string }

/**
 * Modal de acompanhamento vacinal (abre ao clicar no nome da criança). Dados, alergia em destaque,
 * indicadores, doses agrupadas por idade recomendada, anotações fora do plano e o aviso de
 * conclusão. As situações vêm calculadas da API; os grupos de idade saem da resposta, nunca fixos.
 * Abrir o detalhe fica registrado no log de atividade do município.
 */
export function ChildDetailsDialog({
  childId,
  onOpenChange,
}: {
  childId: string | null
  onOpenChange: (open: boolean) => void
}) {
  const { claims } = useSession()
  const canCorrect = claims !== null && canCorrectVaccination(claims.role)
  const { data, isPending, error, refetch } = useChild(childId)

  const [editing, setEditing] = useState(false)
  const [statusAction, setStatusAction] = useState<"deactivate" | "reactivate" | null>(null)
  const [scheduling, setScheduling] = useState<VaccinationDose | null>(null)
  const [applying, setApplying] = useState<{ dose: VaccinationDose; mode: "apply" | "correct" } | null>(null)
  const [history, setHistory] = useState<VaccinationDose | null>(null)
  // "Revisar dados" só esconde o aviso nesta abertura; a API volta a mandar a flag enquanto valer.
  const [reviewDismissed, setReviewDismissed] = useState(false)
  const conclude = useConcludeChild()

  const close = () => {
    setReviewDismissed(false)
    conclude.reset()
    onOpenChange(false)
  }

  const detail: ChildDetail | undefined = data
  const child = detail?.child
  const active = child?.status === CHILD_STATUS.EM_ACOMPANHAMENTO

  const acceptConclusion = () => {
    if (child === undefined) return
    conclude.mutate(
      { id: child.id },
      { onSuccess: () => toast.add({ title: "Acompanhamento concluído", description: child.name }) }
    )
  }

  return (
    <>
      <Dialog open={childId !== null} onOpenChange={(open) => (open ? null : close())}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              <SyringeIcon className="size-5 text-muted-foreground" aria-hidden />
              {child?.name ?? "Acompanhamento vacinal"}
              {child === undefined ? null : (
                <Badge variant={CHILD_STATUS_BADGE[child.status]}>{CHILD_STATUS_LABEL[child.status]}</Badge>
              )}
            </DialogTitle>
          </DialogHeader>

          {error !== null ? (
            <Alert variant="destructive">
              <AlertTitle>Não foi possível carregar o acompanhamento</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
              <AlertAction>
                <Button size="xs" variant="outline" onClick={() => void refetch()}>
                  Tentar de novo
                </Button>
              </AlertAction>
            </Alert>
          ) : null}

          {isPending && error === null ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : null}

          {detail !== undefined && child !== undefined ? (
            <div className="flex flex-col gap-6">
              {/* Alergia sempre em destaque, no topo. */}
              {child.hasAllergy ? (
                <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
                  <ShieldAlertIcon />
                  <AlertTitle>Alergia</AlertTitle>
                  <AlertDescription className="text-[0.9375rem] font-medium">
                    {child.allergyDescription ?? "Alergia informada, sem descrição."}
                  </AlertDescription>
                </Alert>
              ) : null}

              {child.conclusionPending && !reviewDismissed && active ? (
                <Alert className="border-success/40 bg-success/5">
                  <CircleCheckIcon className="text-success" />
                  <AlertTitle>Todas as doses obrigatórias foram aplicadas</AlertTitle>
                  <AlertDescription>
                    Aceite a conclusão para encerrar o acompanhamento ou revise os dados antes de confirmar.
                    {conclude.error === null ? null : (
                      <span className="mt-1 block text-destructive">{conclude.error.message}</span>
                    )}
                  </AlertDescription>
                  <div className="col-start-2 mt-2 flex flex-wrap gap-2">
                    <Button size="sm" onClick={acceptConclusion} disabled={conclude.isPending}>
                      {conclude.isPending ? (
                        <Spinner data-icon="inline-start" />
                      ) : (
                        <CircleCheckIcon data-icon="inline-start" />
                      )}
                      Aceitar conclusão
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setReviewDismissed(true)}>
                      Revisar dados
                    </Button>
                  </div>
                </Alert>
              ) : null}

              {child.ageExceeded && active ? (
                <Alert>
                  <TriangleAlertIcon />
                  <AlertTitle>Passou de 24 meses</AlertTitle>
                  <AlertDescription>
                    A criança passou da idade do módulo. O acompanhamento continua, mas vale conferir a conclusão.
                  </AlertDescription>
                </Alert>
              ) : null}

              {!active && child.statusReason !== null ? (
                <Alert>
                  <BanIcon />
                  <AlertTitle>
                    {CHILD_STATUS_LABEL[child.status]}
                    {child.concludedAt === null ? "" : ` em ${formatApplied(child.concludedAt)}`}
                  </AlertTitle>
                  <AlertDescription>Motivo: {child.statusReason}</AlertDescription>
                </Alert>
              ) : null}

              <Section
                title="Criança e responsável"
                action={
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                      <PencilIcon data-icon="inline-start" />
                      Editar
                    </Button>
                    {active ? (
                      <Button size="sm" variant="outline" onClick={() => setStatusAction("deactivate")}>
                        <BanIcon data-icon="inline-start" />
                        Inativar
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => setStatusAction("reactivate")}>
                        <RotateCcwIcon data-icon="inline-start" />
                        Reativar
                      </Button>
                    )}
                  </div>
                }
              >
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-4">
                  <Info label="Nascimento">{formatDay(child.birthDate)}</Info>
                  <Info label="Idade">{ageLabel(child.birthDate)}</Info>
                  <Info label="CPF ou CNS">
                    <ChildDocument cpf={child.cpf} cns={child.cns} />
                  </Info>
                  <Info label="1ª dose aplicada em">{formatApplied(child.startedAt)}</Info>
                  <Info label="Responsável">{child.guardianName}</Info>
                  <Info label="Telefone">
                    <CopyValue kind="Telefone" value={child.guardianPhone} />
                  </Info>
                  <div className="col-span-2">
                    <Info label="Observações">
                      {child.notes === null ? (
                        <span className="font-normal text-muted-foreground">Sem observações.</span>
                      ) : (
                        <span className="font-normal whitespace-pre-wrap">{child.notes}</span>
                      )}
                    </Info>
                  </div>
                </dl>
              </Section>

              <Separator />

              <Section title="Progresso">
                <Indicators detail={detail} />
              </Section>

              <Separator />

              <Section title="Doses por idade recomendada">
                <div className="flex flex-col gap-4">
                  {groupByAge(detail.doses).map(({ ageMonths, items }) => (
                    <div key={ageMonths} className="overflow-hidden rounded-lg border">
                      <div className="flex items-center justify-between gap-2 bg-muted/50 px-3 py-2">
                        <span className="text-sm font-semibold">{ageMonthsLabel(ageMonths)}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          Recomendada em {formatDay(items[0]?.recommendedDate)}
                        </span>
                      </div>
                      <ul className="divide-y">
                        {items.map((dose) => (
                          <DoseRow
                            key={dose.id}
                            dose={dose}
                            actionsEnabled={active}
                            canCorrect={canCorrect}
                            onSchedule={() => setScheduling(dose)}
                            onApply={() => setApplying({ dose, mode: "apply" })}
                            onCorrect={() => setApplying({ dose, mode: "correct" })}
                            onHistory={() => setHistory(dose)}
                          />
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </Section>

              <Separator />

              <OutsidePlanNotes child={child} notes={detail.outsidePlanNotes} />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <ChildFormDialog open={editing} child={child ?? null} onOpenChange={setEditing} />
      <ChildStatusDialog
        child={statusAction === null ? null : (child ?? null)}
        action={statusAction ?? "deactivate"}
        onOpenChange={(open) => (open ? null : setStatusAction(null))}
      />
      <DoseScheduleDialog
        dose={scheduling}
        childName={child?.name ?? ""}
        onOpenChange={(open) => (open ? null : setScheduling(null))}
      />
      <DoseApplyDialog
        dose={applying?.dose ?? null}
        mode={applying?.mode}
        childName={child?.name ?? ""}
        birthDate={child?.birthDate ?? ""}
        onOpenChange={(open) => (open ? null : setApplying(null))}
        onDone={(result) => {
          // `conclusionPending` na resposta reabre o aviso de conclusão mesmo se já foi dispensado.
          if (result.conclusionPending) setReviewDismissed(false)
        }}
      />
      <DoseHistoryDialog dose={history} onOpenChange={(open) => (open ? null : setHistory(null))} />
    </>
  )
}

function Indicators({ detail }: { detail: ChildDetail }) {
  const { indicators } = detail
  const items: Indicator[] = [
    { label: "Previstas", value: indicators.total },
    { label: "Aplicadas", value: indicators.aplicadas, className: "text-success" },
    { label: "Pendentes", value: indicators.pendentes, className: "text-warning" },
    { label: "Atrasadas", value: indicators.atrasadas, className: indicators.atrasadas > 0 ? "text-destructive" : "" },
    { label: "Aguardando agendamento", value: indicators.aguardandoAgendamento, className: "text-muted-foreground" },
  ]
  const percent = Math.round(indicators.progressPercent * 10) / 10

  return (
    <div className="flex flex-col gap-3">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {items.map((item) => (
          <li key={item.label} className="flex flex-col gap-0.5 rounded-lg border px-3 py-2">
            <span className={cn("text-xl font-bold tabular-nums", item.className)}>{item.value}</span>
            <span className="text-xs text-muted-foreground">{item.label}</span>
          </li>
        ))}
      </ul>
      <Progress value={indicators.progressPercent} aria-label="Progresso do acompanhamento">
        <span className="text-sm text-muted-foreground">Progresso do acompanhamento</span>
        <span className="ml-auto text-sm font-semibold tabular-nums">{percent.toLocaleString("pt-BR")}%</span>
      </Progress>
    </div>
  )
}

function DoseRow({
  dose,
  actionsEnabled,
  canCorrect,
  onSchedule,
  onApply,
  onCorrect,
  onHistory,
}: {
  dose: VaccinationDose
  actionsEnabled: boolean
  canCorrect: boolean
  onSchedule: () => void
  onApply: () => void
  onCorrect: () => void
  onHistory: () => void
}) {
  const applied = dose.situation === "APLICADA"

  return (
    <li className="grid gap-x-4 gap-y-2 px-3 py-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.4fr)_auto_auto] md:items-center">
      <div className="flex min-w-0 flex-col">
        <span className="font-medium">{dose.vaccine.name}</span>
        <span className="flex flex-wrap items-center gap-x-2 text-[0.8125rem] text-muted-foreground">
          {dose.doseLabel}
          {dose.countsForCompletion ? null : (
            <Tooltip>
              <TooltipTrigger
                render={<span className="cursor-help underline decoration-dotted">não conta p/ concluir</span>}
              />
              <TooltipContent>Esta dose não é exigida para concluir o acompanhamento.</TooltipContent>
            </Tooltip>
          )}
        </span>
      </div>

      <div className="flex min-w-0 flex-col text-[0.8125rem]">
        {applied ? (
          <>
            <span className="tabular-nums">Aplicada em {formatApplied(dose.appliedAt)}</span>
            <span className="truncate text-muted-foreground">
              {dose.professional?.name ?? "Profissional não informado"}
            </span>
          </>
        ) : (
          <span className="text-muted-foreground tabular-nums">
            {dose.scheduledDate === null
              ? "Sem data prevista"
              : `Prevista para ${formatSchedule(dose.scheduledDate, dose.scheduledTime)}`}
          </span>
        )}
        {dose.notes === null ? null : (
          <span className="truncate text-muted-foreground" title={dose.notes}>
            {dose.notes}
          </span>
        )}
        {dose.ageWindowWarning === null ? null : (
          <span className="flex items-center gap-1 text-warning">
            <TriangleAlertIcon className="size-3.5 shrink-0" aria-hidden />
            Fora da janela de idade do calendário
          </span>
        )}
      </div>

      <DoseSituationBadge situation={dose.situation} />

      <div className="flex flex-wrap justify-end gap-1">
        {actionsEnabled && !applied ? (
          <>
            <Button size="xs" variant="outline" onClick={onSchedule}>
              {dose.scheduledDate === null ? (
                <CalendarPlusIcon data-icon="inline-start" />
              ) : (
                <CalendarClockIcon data-icon="inline-start" />
              )}
              {dose.scheduledDate === null ? "Agendar" : "Reagendar"}
            </Button>
            <Button size="xs" onClick={onApply}>
              <SyringeIcon data-icon="inline-start" />
              Aplicar
            </Button>
          </>
        ) : null}
        {applied && canCorrect ? (
          <Button size="xs" variant="outline" onClick={onCorrect}>
            <PencilIcon data-icon="inline-start" />
            Corrigir
          </Button>
        ) : null}
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={`Histórico de ${dose.vaccine.name}`}
                onClick={onHistory}
              >
                <HistoryIcon />
              </Button>
            }
          />
          <TooltipContent>Histórico</TooltipContent>
        </Tooltip>
      </div>
    </li>
  )
}

/** Vacina aplicada fora do calendário vira só texto, com data e autor. Não edita nem apaga. */
function OutsidePlanNotes({ child, notes }: { child: ChildDetail["child"]; notes: ChildDetail["outsidePlanNotes"] }) {
  const [text, setText] = useState("")
  const add = useAddOutsidePlanNote()

  const submit = () => {
    const trimmed = text.trim()
    if (trimmed === "") return
    add.mutate(
      { childId: child.id, text: trimmed },
      {
        onSuccess: () => {
          setText("")
          toast.add({ title: "Anotação adicionada", description: child.name })
        },
      }
    )
  }

  return (
    <Section title="Anotações fora do plano">
      <p className="text-[0.8125rem] text-muted-foreground">
        Use para registrar uma vacina aplicada fora do calendário. É só texto: não entra na agenda, nos indicadores nem
        na conclusão, e não pode ser editado — uma anotação errada se corrige com outra.
      </p>

      {notes.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma anotação.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {notes.map((note) => (
            <li key={note.id} className="flex flex-col gap-1 rounded-lg border p-3 text-sm">
              <span className="whitespace-pre-wrap">{note.text}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {note.userName} ·{" "}
                {new Date(note.createdAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
              </span>
            </li>
          ))}
        </ul>
      )}

      <Field>
        <FieldLabel htmlFor="anotacao-fora-plano" className="sr-only">
          Nova anotação
        </FieldLabel>
        <Textarea
          id="anotacao-fora-plano"
          rows={2}
          maxLength={MAX_OUTSIDE_NOTE_LENGTH}
          placeholder="Ex.: Aplicada dose X em 10/01/2027 na UBS de outro município."
          value={text}
          disabled={add.isPending}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="flex items-center justify-between gap-2">
          <FieldDescription className={add.error === null ? undefined : "text-destructive"}>
            {add.error?.message ?? `${text.length}/${MAX_OUTSIDE_NOTE_LENGTH}`}
          </FieldDescription>
          <Button size="sm" variant="outline" onClick={submit} disabled={add.isPending || text.trim() === ""}>
            {add.isPending ? <Spinner data-icon="inline-start" /> : <PlusIcon data-icon="inline-start" />}
            Adicionar anotação
          </Button>
        </div>
      </Field>
    </Section>
  )
}
