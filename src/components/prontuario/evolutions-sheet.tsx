import { useState } from "react"
import { ArrowLeftIcon, CheckCheckIcon, FilePenLineIcon, PlusIcon, SaveIcon } from "lucide-react"

import type { Evolution, EvolutionFields } from "@/api/prontuario"
import {
  useCreateEvolution,
  useEvolution,
  useEvolutions,
  useRectifyEvolution,
  useSaveEvolution,
} from "@/hooks/use-prontuario"
import {
  dayInFortaleza,
  EVOLUTION_STATUS_BADGE,
  EVOLUTION_STATUS_LABEL,
  formatDay,
  formatProntuarioInstant,
  PRONTUARIO_MAX_CID,
  PRONTUARIO_MAX_CORRECTION,
  PRONTUARIO_MAX_TEXT,
  todayInFortaleza,
} from "@/lib/prontuario"
import { ConfirmButton, ErrorAlert, ListSkeleton } from "@/components/prontuario/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"

const TEXT_FIELDS = [
  ["reason", "Motivo da consulta / queixa"],
  ["assessment", "Hipótese diagnóstica / avaliação"],
  ["plan", "Conduta"],
] as const

function EvolutionForm({
  evolution,
  onVersion,
  onDraftSaved,
}: {
  evolution: Evolution
  onVersion: (id: string) => void
  onDraftSaved: () => void
}) {
  // Evolução de um colega é só leitura: a API responde `404` a quem tenta mudar.
  const draft = evolution.status === "RASCUNHO" && evolution.mine
  const save = useSaveEvolution()
  const rectify = useRectifyEvolution()
  const [values, setValues] = useState({
    reason: evolution.reason ?? "",
    assessment: evolution.assessment ?? "",
    plan: evolution.plan ?? "",
    cid: evolution.cid ?? "",
    occurredAt: dayInFortaleza(evolution.occurredAt),
  })
  const [justification, setJustification] = useState<string | null>(null)

  const change = (field: keyof typeof values) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [field]: event.target.value }))
  const orNull = (value: string) => (value.trim() === "" ? null : value.trim())
  const fields: EvolutionFields = {
    reason: orNull(values.reason),
    assessment: orNull(values.assessment),
    plan: orNull(values.plan),
    cid: orNull(values.cid),
    occurredAt: values.occurredAt,
  }
  const filled = [fields.reason, fields.assessment, fields.plan, fields.cid].some((value) => value !== null)

  const submit = (conclude: boolean) =>
    save.mutate(
      { id: evolution.id, fields, conclude },
      {
        onSuccess: () => {
          toast.add({ title: conclude ? "Evolução concluída" : "Rascunho salvo" })
          if (!conclude) onDraftSaved()
        },
      }
    )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Badge variant={EVOLUTION_STATUS_BADGE[evolution.status]}>{EVOLUTION_STATUS_LABEL[evolution.status]}</Badge>
        <span>
          Versão {evolution.version} · {evolution.authorName}
          {evolution.concludedAt === null ? "" : ` · concluída em ${formatProntuarioInstant(evolution.concludedAt)}`}
        </span>
      </div>
      {evolution.correctionReason === null ? null : (
        <p className="text-sm">Justificativa da correção: {evolution.correctionReason}</p>
      )}

      <ErrorAlert error={save.error ?? rectify.error} />

      {/* Pedindo a justificativa, só ela aparece: os campos travados da versão concluída pareciam um erro. */}
      <FieldGroup className={justification === null ? undefined : "hidden"}>
        <Field>
          <FieldLabel htmlFor="evolucao-dia">Dia do atendimento</FieldLabel>
          <Input
            id="evolucao-dia"
            type="date"
            max={todayInFortaleza()}
            readOnly={!draft}
            value={values.occurredAt}
            onChange={change("occurredAt")}
          />
        </Field>
        {TEXT_FIELDS.map(([field, label]) => (
          <Field key={field}>
            <FieldLabel htmlFor={`evolucao-${field}`}>{label}</FieldLabel>
            <Textarea
              id={`evolucao-${field}`}
              rows={3}
              maxLength={PRONTUARIO_MAX_TEXT}
              readOnly={!draft}
              value={values[field]}
              onChange={change(field)}
            />
          </Field>
        ))}
        <Field>
          <FieldLabel htmlFor="evolucao-cid">CID</FieldLabel>
          <Input
            id="evolucao-cid"
            maxLength={PRONTUARIO_MAX_CID}
            readOnly={!draft}
            value={values.cid}
            onChange={change("cid")}
          />
          <FieldDescription>Texto livre, ainda sem validação pelo catálogo oficial.</FieldDescription>
        </Field>
      </FieldGroup>

      {draft ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={save.isPending} onClick={() => submit(false)}>
            {save.isPending ? <Spinner data-icon="inline-start" /> : <SaveIcon data-icon="inline-start" />}
            Salvar rascunho
          </Button>
          <ConfirmButton
            trigger={
              <Button disabled={!filled || save.isPending}>
                <CheckCheckIcon data-icon="inline-start" />
                Concluir
              </Button>
            }
            title="Concluir a evolução?"
            description="Depois de concluída ela não muda mais. Um erro se corrige por retificação."
            action="Concluir evolução"
            onConfirm={() => submit(true)}
          />
        </div>
      ) : evolution.status === "CONCLUIDA" && evolution.mine ? (
        justification === null ? (
          <Button variant="outline" className="self-start" onClick={() => setJustification("")}>
            <FilePenLineIcon data-icon="inline-start" />
            Retificar
          </Button>
        ) : (
          <Field>
            <FieldLabel htmlFor="evolucao-justificativa">Justificativa da correção</FieldLabel>
            <Textarea
              id="evolucao-justificativa"
              rows={2}
              maxLength={PRONTUARIO_MAX_CORRECTION}
              value={justification}
              autoFocus
              onChange={(event) => setJustification(event.target.value)}
            />
            <FieldDescription>
              Escreva a justificativa e clique em Continuar. Os campos da evolução aparecem em seguida, já preenchidos,
              para você corrigir em uma nova versão.
            </FieldDescription>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={justification.trim() === "" || rectify.isPending}
                onClick={() =>
                  rectify.mutate(
                    { id: evolution.id, reason: justification.trim() },
                    { onSuccess: (next) => onVersion(next.id) }
                  )
                }
              >
                {rectify.isPending ? <Spinner data-icon="inline-start" /> : null}
                Continuar
              </Button>
              <Button variant="outline" onClick={() => setJustification(null)}>
                Cancelar
              </Button>
            </div>
          </Field>
        )
      ) : null}
    </div>
  )
}

function EvolutionDetail({ id, onSelect }: { id: string; onSelect: (id: string | null) => void }) {
  const evolution = useEvolution(id)

  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" className="self-start" onClick={() => onSelect(null)}>
        <ArrowLeftIcon data-icon="inline-start" />
        Voltar às evoluções
      </Button>
      <ErrorAlert error={evolution.error} title="Não foi possível abrir a evolução" />
      {evolution.data === undefined ? (
        evolution.error === null ? (
          <ListSkeleton />
        ) : null
      ) : (
        // A versão no `key` recarrega o formulário quando o estado muda (concluiu, retificou).
        <EvolutionForm
          key={`${evolution.data.id}:${evolution.data.status}`}
          evolution={evolution.data}
          onVersion={onSelect}
          onDraftSaved={() => onSelect(null)}
        />
      )}
    </div>
  )
}

function EvolutionList({ patientId, onSelect }: { patientId: string; onSelect: (id: string) => void }) {
  const [history, setHistory] = useState(false)
  const evolutions = useEvolutions(patientId, history)
  const create = useCreateEvolution()

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={history} onCheckedChange={setHistory} />
          Mostrar versões substituídas
        </label>
        <Button
          size="sm"
          disabled={create.isPending}
          onClick={() => create.mutate({ patientId }, { onSuccess: (evolution) => onSelect(evolution.id) })}
        >
          {create.isPending ? <Spinner data-icon="inline-start" /> : <PlusIcon data-icon="inline-start" />}
          Nova evolução
        </Button>
      </div>

      <ErrorAlert error={evolutions.error ?? create.error} />

      {evolutions.data === undefined ? (
        evolutions.error === null ? (
          <ListSkeleton />
        ) : null
      ) : evolutions.data.data.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Nenhuma evolução</EmptyTitle>
            <EmptyDescription>
              As evoluções concluídas por qualquer médico e os seus rascunhos aparecem aqui.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-2">
          {evolutions.data.data.map((evolution) => (
            <li key={evolution.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3">
              <span className="text-sm font-medium tabular-nums">{formatDay(evolution.occurredAt)}</span>
              <Badge variant={EVOLUTION_STATUS_BADGE[evolution.status]}>
                {EVOLUTION_STATUS_LABEL[evolution.status]}
              </Badge>
              <span className="text-sm text-muted-foreground">
                Versão {evolution.version} · {evolution.mine ? "Você" : evolution.authorName}
                {evolution.hasContent ? "" : " · sem texto"}
              </span>
              <Button size="sm" variant="outline" className="ml-auto" onClick={() => onSelect(evolution.id)}>
                Abrir
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function SheetBody({ patient, initialId }: { patient: { id: string; name: string }; initialId: string | null }) {
  const [selected, setSelected] = useState(initialId)
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
      {selected === null ? (
        <EvolutionList patientId={patient.id} onSelect={setSelected} />
      ) : (
        <EvolutionDetail key={selected} id={selected} onSelect={setSelected} />
      )}
    </div>
  )
}

export function EvolutionsSheet({
  patient,
  evolutionId = null,
  onClose,
}: {
  patient: { id: string; name: string } | null
  /** Abre direto nesta evolução (linha do tempo). */
  evolutionId?: string | null
  onClose: () => void
}) {
  return (
    <Sheet open={patient !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <SheetContent className="w-full data-[side=right]:sm:max-w-xl">
        {patient === null ? null : (
          <>
            <SheetHeader>
              <SheetTitle>Evolução clínica</SheetTitle>
              <SheetDescription>{patient.name}</SheetDescription>
            </SheetHeader>
            <SheetBody key={`${patient.id}:${evolutionId}`} patient={patient} initialId={evolutionId} />
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
