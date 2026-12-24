import { useState } from "react"
import { useLocation } from "react-router"
import { ArchiveIcon, ArrowLeftIcon, CheckCheckIcon, CornerUpLeftIcon, EyeIcon, HistoryIcon } from "lucide-react"

import type { ReviewListItem, ReviewState } from "@/api/prontuario"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useConcludeReview, useSentReviews } from "@/hooks/use-prontuario"
import {
  REVIEW_REASON_LABEL,
  REVIEW_STATE_BADGE,
  REVIEW_STATE_LABEL,
  type SentReviewLocationState,
} from "@/lib/prontuario"
import { initialsOf } from "@/lib/profile"
import { cn } from "@/lib/utils"
import { AppHeader } from "@/components/layout/app-header"
import { ApacReviewHistory } from "@/components/prontuario/apac-review-history"
import { ForwardDialog, type ForwardTarget } from "@/components/prontuario/forward-dialog"
import { ProntuarioSandboxNotice } from "@/components/prontuario/sandbox-notice"
import { ConfirmButton, ErrorAlert, ListSkeleton } from "@/components/prontuario/shared"
import { ListPagination } from "@/components/list-pagination"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { toast } from "@/components/ui/toast"

/** Cinza = aguardando leitura, azul = lida, verde = resposta enviada (não é aprovação). */
const AVATAR_TONE: Partial<Record<ReviewState, string>> = {
  LIDA: "bg-info/15 text-info",
  REVISADA: "bg-success/15 text-success",
}

function DoctorAvatar({ review }: { review: ReviewListItem }) {
  return (
    <Avatar title={`${review.assignedTo.name} · ${REVIEW_STATE_LABEL[review.state]}`}>
      <AvatarFallback className={cn(AVATAR_TONE[review.state])}>{initialsOf(review.assignedTo.name)}</AvatarFallback>
    </Avatar>
  )
}

const describeApac = (apac: { protocol: number; protocolCode?: string | null; patientName: string }) =>
  `${apac.protocolCode || `APAC nº ${apac.protocol}`} · ${apac.patientName}`

/** APACs → Pendências: o que a Regulação encaminhou aos médicos. */
export function ApacReviewsPage() {
  const location = useLocation()
  const fromBell = location.state as SentReviewLocationState | null
  const [locationKey, setLocationKey] = useState(location.key)
  const [state, setState] = useState<ReviewState | "">(fromBell === null ? "" : "REVISADA")
  const [term, setTerm] = useState(fromBell?.patientName ?? "")
  const [page, setPage] = useState(1)
  const [target, setTarget] = useState<ForwardTarget | null>(null)
  const [historyOf, setHistoryOf] = useState<{ apacId: string; label: string } | null>(fromBell)
  // Concluídas ficam arquivadas: fora da lista principal, para não misturar com o que ainda espera alguém.
  const [archived, setArchived] = useState(false)
  const search = useDebouncedValue(term.trim())
  const queue = useSentReviews({
    state: archived ? "CONFERIDA" : state || undefined,
    excludeConcluded: archived || state !== "" ? undefined : true,
    search: search || undefined,
    page,
  })
  const conclude = useConcludeReview()

  // Clique no sino já estando na tela: ajuste durante o render, sem `useEffect`.
  if (location.key !== locationKey) {
    setLocationKey(location.key)
    if (fromBell !== null) {
      setState("REVISADA")
      setTerm(fromBell.patientName)
      setPage(1)
      setArchived(false)
      setHistoryOf(fromBell)
    }
  }

  return (
    <>
      <AppHeader section="APACs" page="Pendências" />

      <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-7">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-[1.625rem] leading-tight font-bold tracking-tight">Pendências</h1>
          <p className="text-muted-foreground">APACs encaminhadas ao médico para complemento.</p>
        </div>

        <ProntuarioSandboxNotice />

        <Card>
          <CardHeader>
            <CardTitle>{archived ? "Concluídas arquivadas" : "Pendências enviadas"}</CardTitle>
            <CardDescription>
              {archived
                ? "Pendências já encerradas pela Regulação. O histórico continua disponível."
                : "Avatar cinza: aguardando leitura. Azul: lida. Verde: resposta enviada."}
            </CardDescription>
            <CardAction>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setArchived(!archived)
                  setState("")
                  setPage(1)
                }}
              >
                {archived ? <ArrowLeftIcon data-icon="inline-start" /> : <ArchiveIcon data-icon="inline-start" />}
                {archived ? "Voltar às pendências" : "Ver concluídas"}
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className={cn("grid gap-3 *:min-w-0", !archived && "sm:grid-cols-2")}>
              <Field>
                <FieldLabel htmlFor="pendencias-paciente">Paciente</FieldLabel>
                <Input
                  id="pendencias-paciente"
                  value={term}
                  onChange={(event) => {
                    setTerm(event.target.value)
                    setPage(1)
                  }}
                />
              </Field>
              {archived ? null : (
                <Field>
                  <FieldLabel htmlFor="pendencias-estado">Situação</FieldLabel>
                  <NativeSelect
                    id="pendencias-estado"
                    className="w-full"
                    value={state}
                    onChange={(event) => {
                      setState(event.target.value as ReviewState | "")
                      setPage(1)
                    }}
                  >
                    <NativeSelectOption value="">Todas em aberto</NativeSelectOption>
                    {Object.entries(REVIEW_STATE_LABEL)
                      .filter(([value]) => value !== "CONFERIDA")
                      .map(([value, label]) => (
                        <NativeSelectOption key={value} value={value}>
                          {label}
                        </NativeSelectOption>
                      ))}
                  </NativeSelect>
                </Field>
              )}
            </div>

            <ErrorAlert error={queue.error ?? conclude.error} />

            {queue.data === undefined ? (
              queue.error === null ? (
                <ListSkeleton />
              ) : null
            ) : queue.data.data.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>{archived ? "Nenhuma concluída" : "Nenhuma pendência"}</EmptyTitle>
                  <EmptyDescription>
                    {archived
                      ? "Ao concluir uma pendência, ela vem para cá."
                      : "Encaminhe uma APAC ao médico para ela aparecer aqui."}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <ul className="flex flex-col gap-2">
                {queue.data.data.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
                    <DoctorAvatar review={item} />
                    <div className="flex min-w-0 flex-col">
                      <span className="font-medium">{describeApac(item)}</span>
                      <span className="text-sm text-muted-foreground">
                        {item.assignedTo.name} · {item.round}ª devolução · {REVIEW_REASON_LABEL[item.reason]}
                      </span>
                    </div>
                    <div className="ml-auto flex flex-wrap items-center gap-2">
                      <Badge variant={REVIEW_STATE_BADGE[item.state]}>{REVIEW_STATE_LABEL[item.state]}</Badge>
                      {/* Do menos ao mais usado: concluir fica discreto e longe do canto, para não ser clicado por engano. */}
                      {item.state === "REVISADA" ? (
                        <>
                          <ConfirmButton
                            trigger={
                              <Button size="xs" variant="ghost" className="border-primary bg-primary/20">
                                <CheckCheckIcon data-icon="inline-start" />
                                Concluir
                              </Button>
                            }
                            title="Concluir a pendência?"
                            description="A devolução é encerrada e a APAC volta ao fluxo normal. O status dela não muda."
                            action="Concluir"
                            onConfirm={() =>
                              conclude.mutate(item.id, {
                                onSuccess: () =>
                                  toast.add({
                                    title: "Pendência concluída",
                                    description: "Ela foi para as arquivadas.",
                                  }),
                              })
                            }
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setTarget({ mode: "more", id: item.id, apacId: item.apacId, label: describeApac(item) })
                            }
                          >
                            <CornerUpLeftIcon data-icon="inline-start" />
                            Novo complemento
                          </Button>
                        </>
                      ) : null}
                      <Button
                        size={item.respondedAt === null ? "sm" : "default"}
                        variant={item.respondedAt === null ? "outline" : "default"}
                        onClick={() => setHistoryOf({ apacId: item.apacId, label: describeApac(item) })}
                      >
                        {item.respondedAt === null ? (
                          <HistoryIcon data-icon="inline-start" />
                        ) : (
                          <EyeIcon data-icon="inline-start" />
                        )}
                        {item.respondedAt === null ? "Histórico" : "Visualizar resposta"}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
          {queue.data === undefined ? null : (
            <ListPagination pagination={queue.data.pagination} label="pendências" onPageChange={setPage} />
          )}
        </Card>

        <ForwardDialog target={target} onClose={() => setTarget(null)} />

        <Dialog open={historyOf !== null} onOpenChange={(open) => (open ? null : setHistoryOf(null))}>
          <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Resposta e histórico</DialogTitle>
              <DialogDescription>{historyOf?.label}</DialogDescription>
            </DialogHeader>
            {historyOf === null ? null : (
              <ApacReviewHistory
                apacId={historyOf.apacId}
                onRequestMore={(id) => {
                  setHistoryOf(null)
                  setTarget({ mode: "more", id, apacId: historyOf.apacId, label: historyOf.label })
                }}
              />
            )}
          </DialogContent>
        </Dialog>
      </div>
    </>
  )
}
