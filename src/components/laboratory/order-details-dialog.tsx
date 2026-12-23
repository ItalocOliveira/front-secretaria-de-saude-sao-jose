import { useState, type ReactNode } from "react"
import { BanIcon, CheckCheckIcon, RotateCcwIcon, SaveIcon, UserXIcon } from "lucide-react"

import { codeOrNumber } from "@/lib/code"
import type { LabOrderDetail } from "@/api/laboratory"
import { MAX_TEXT_LENGTH } from "@/lib/field-limits"
import {
  LAB_EVENT_LABEL,
  LAB_LOCATION_LABEL,
  LAB_STATE_BADGE,
  LAB_STATE_LABEL,
  formatInstant,
  type LabStatusAction,
} from "@/lib/laboratory"
import {
  useChangeLabStatus,
  useLabExams,
  useLabOrder,
  useSaveLabNotes,
  useReloadOnConflict,
  useSaveLabSelection,
} from "@/hooks/use-laboratory"
import { MutationError } from "@/components/laboratory/mutation-error"
import { OrderReportsPanel } from "@/components/laboratory/order-reports-panel"
import { OrderSchedulePanel } from "@/components/laboratory/order-schedule-panel"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useLabAccess } from "@/hooks/use-laboratory-access"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { ApacSection } from "@/components/apacs/apac-section"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import { CopyValue } from "@/components/copy-value"

/** Par rótulo/valor em caixa, no mesmo desenho do detalhe da APAC. */
function Info({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  const empty = value === null || value === ""
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5 rounded-lg border px-3 py-2", className)}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("text-sm font-medium break-words tabular-nums", empty && "font-normal text-muted-foreground")}>
        {empty ? "Não informado" : value}
      </dd>
    </div>
  )
}

function NotesSection({ order }: { order: LabOrderDetail }) {
  const original = order.notes ?? ""
  const [draft, setDraft] = useState<string | null>(null)
  const save = useSaveLabNotes()
  const onConflict = useReloadOnConflict()
  const value = draft ?? original

  return (
    <section className="flex flex-col gap-2">
      <MutationError error={save.error} title="Não foi possível salvar a anotação" />
      <Field>
        <FieldLabel htmlFor="lab-ficha-anotacao">Anotação interna</FieldLabel>
        <Textarea
          id="lab-ficha-anotacao"
          rows={3}
          maxLength={MAX_TEXT_LENGTH}
          value={value}
          onChange={(event) => setDraft(event.target.value)}
        />
        <FieldDescription>Só a equipe vê. Deixe em branco para remover.</FieldDescription>
      </Field>
      <div>
        <Button
          size="sm"
          variant="outline"
          disabled={save.isPending || value === original}
          onClick={() =>
            save.mutate(
              { id: order.id, notes: value, original },
              {
                onSuccess: () => {
                  setDraft(null)
                  toast.add({ title: "Anotação salva" })
                },
                onError: onConflict,
              }
            )
          }
        >
          {save.isPending ? <Spinner data-icon="inline-start" /> : <SaveIcon data-icon="inline-start" />}
          Salvar anotação
        </Button>
      </div>
    </section>
  )
}

function ExamsSection({ order }: { order: LabOrderDetail }) {
  const catalog = useLabExams()
  const original = order.selections.map((selection) => selection.exam_id)
  const [draft, setDraft] = useState<string[] | null>(null)
  const save = useSaveLabSelection()
  const onConflict = useReloadOnConflict()
  const selected = draft ?? original
  const changed = selected.length !== original.length || selected.some((id) => !original.includes(id))
  const editable = order.state === "ABERTO"

  // Exames já no pedido que saíram do catálogo continuam listados (para poder manter ou retirar).
  const options = [
    ...(catalog.data ?? []).map((exam) => ({ id: exam.id, name: exam.name })),
    ...order.selections
      .filter((selection) => !(catalog.data ?? []).some((exam) => exam.id === selection.exam_id))
      .map((selection) => ({ id: selection.exam_id, name: selection.name })),
  ]

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">Exames</h3>
      {editable ? (
        <>
          <MutationError error={save.error} title="Não foi possível trocar os exames" />
          <div className="grid max-h-56 grid-cols-1 gap-x-4 gap-y-1.5 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2">
            {options.map((exam) => (
              <label key={exam.id} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={selected.includes(exam.id)}
                  onCheckedChange={(checked) =>
                    setDraft(checked ? [...selected, exam.id] : selected.filter((id) => id !== exam.id))
                  }
                />
                {exam.name}
              </label>
            ))}
          </div>
          <div>
            <Button
              size="sm"
              variant="outline"
              disabled={save.isPending || !changed || selected.length === 0}
              onClick={() =>
                save.mutate(
                  { id: order.id, exams: selected, original },
                  {
                    onSuccess: () => {
                      setDraft(null)
                      toast.add({ title: "Exames atualizados" })
                    },
                    onError: onConflict,
                  }
                )
              }
            >
              {save.isPending ? <Spinner data-icon="inline-start" /> : <SaveIcon data-icon="inline-start" />}
              Salvar exames
            </Button>
          </div>
        </>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {order.exams.map((name) => (
            <li key={name}>
              <Badge variant="outline">{name}</Badge>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function StatusSection({ order }: { order: LabOrderDetail }) {
  const change = useChangeLabStatus()
  const onConflict = useReloadOnConflict()
  const [confirmCancel, setConfirmCancel] = useState(false)

  const run = (action: LabStatusAction) =>
    change.mutate(
      { id: order.id, action, slotId: order.slot?.id ?? null },
      { onSuccess: () => toast.add({ title: "Situação atualizada" }), onError: onConflict }
    )

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">Situação do pedido</h3>
      <MutationError error={change.error} title="Não foi possível mudar a situação" />
      <div className="flex flex-wrap gap-2">
        {order.state === "ABERTO" ? (
          <>
            <Button size="sm" disabled={change.isPending} onClick={() => run("REALIZADO")}>
              <CheckCheckIcon data-icon="inline-start" />
              Marcar como realizado
            </Button>
            <Button size="sm" variant="outline" disabled={change.isPending} onClick={() => run("AUSENTE")}>
              <UserXIcon data-icon="inline-start" />
              Paciente ausente
            </Button>
            <Button size="sm" variant="destructive" disabled={change.isPending} onClick={() => setConfirmCancel(true)}>
              <BanIcon data-icon="inline-start" />
              Cancelar pedido
            </Button>
          </>
        ) : null}
        {order.state === "CANCELADO" || order.state === "AUSENTE" ? (
          <Button size="sm" variant="outline" disabled={change.isPending} onClick={() => run("REABERTO")}>
            <RotateCcwIcon data-icon="inline-start" />
            Reabrir pedido
          </Button>
        ) : null}
        {order.state === "REALIZADO" ? (
          <p className="text-sm text-muted-foreground">Pedido realizado. Os laudos seguem na aba Laudos.</p>
        ) : null}
      </div>

      <AlertDialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar este pedido?</AlertDialogTitle>
            <AlertDialogDescription>
              O pedido deixa de aceitar laudos. Dá para reabri-lo depois, se preciso.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setConfirmCancel(false)
                run("CANCELADO")
              }}
            >
              Cancelar pedido
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}

function OrderBody({ order }: { order: LabOrderDetail }) {
  const { reports: canSeeReports } = useLabAccess()
  return (
    <Tabs defaultValue="ficha">
      <TabsList>
        <TabsTrigger value="ficha">Ficha</TabsTrigger>
        <TabsTrigger value="agenda">Agenda</TabsTrigger>
        {canSeeReports ? <TabsTrigger value="laudos">Laudos</TabsTrigger> : null}
      </TabsList>

      <TabsContent value="ficha" className="flex flex-col gap-5 pt-3">
        <ApacSection title="Paciente">
          <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Info
              label="Documento"
              value={order.document ? <CopyValue kind="Documento" value={order.document} /> : null}
            />
            <Info label="Telefone" value={order.phone ? <CopyValue kind="Telefone" value={order.phone} /> : null} />
            <Info label="Endereço da visita" value={order.address} className="sm:col-span-2" />
          </dl>
        </ApacSection>
        <Separator />
        <ApacSection title="Pedido">
          <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Info label="Solicitante" value={order.requester} />
            <Info label="Local" value={LAB_LOCATION_LABEL[order.location]} />
            <Info label="Criada em" value={formatInstant(order.created_at)} />
          </dl>
        </ApacSection>
        <Separator />
        <StatusSection order={order} />
        <ExamsSection order={order} />
        <NotesSection order={order} />
        {order.events.length === 0 ? null : (
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">Histórico</h3>
            <ul className="flex flex-col gap-1 text-sm">
              {[...order.events].reverse().map((event, index) => (
                <li key={`${event.created_at}-${index}`} className="flex justify-between gap-3">
                  <span>{LAB_EVENT_LABEL[event.action] ?? event.action}</span>
                  <span className="text-muted-foreground tabular-nums">{formatInstant(event.created_at)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </TabsContent>

      <TabsContent value="agenda" className="pt-3">
        <OrderSchedulePanel order={order} />
      </TabsContent>

      {canSeeReports ? (
        <TabsContent value="laudos" className="pt-3">
          <OrderReportsPanel order={order} />
        </TabsContent>
      ) : null}
    </Tabs>
  )
}

/**
 * Ficha de um pedido: dados, situação, exames, anotação interna, agenda e laudos. O detalhe só é pedido quando a
 * ficha abre (na API real fica na auditoria, com o CPF/CNS inteiro) e não refaz sozinho.
 */
export function OrderDetailsDialog({
  orderId,
  onOpenChange,
}: {
  orderId: string | null
  onOpenChange: (open: boolean) => void
}) {
  const { data: order, isPending, error } = useLabOrder(orderId)

  return (
    <Dialog open={orderId !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {order === undefined
              ? "Ficha"
              : `Ficha ${codeOrNumber(order.code, order.number, "#")} · ${order.patient.name}`}
            {order === undefined ? null : (
              <Badge variant={LAB_STATE_BADGE[order.state]}>{LAB_STATE_LABEL[order.state]}</Badge>
            )}
          </DialogTitle>
          <DialogDescription>Dados do pedido, agenda de coleta e laudos em PDF.</DialogDescription>
        </DialogHeader>

        {error === null ? null : (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível abrir a ficha</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}
        {isPending && orderId !== null ? <Skeleton className="h-64 w-full" /> : null}
        {order === undefined ? null : <OrderBody order={order} />}
      </DialogContent>
    </Dialog>
  )
}
