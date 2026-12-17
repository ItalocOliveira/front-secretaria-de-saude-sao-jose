import { useEffect, useState, type ReactNode } from "react"
import { CheckIcon, RotateCcwIcon } from "lucide-react"

import type {
  CalendarEntry,
  CreateCalendarEntryPayload,
  TemplateEntry,
  UpdateCalendarEntryPayload,
} from "@/api/vaccination"
import {
  ageMonthsLabel,
  formatAgeWindow,
  MAX_CALENDAR_AGE_MONTHS,
  MAX_CALENDAR_NOTES_LENGTH,
  MAX_CALENDAR_WINDOW_DAYS,
  MAX_DOSE_LABEL_LENGTH,
} from "@/lib/vaccination"
import {
  useCalendarTemplate,
  useCreateCalendarEntry,
  useRestoreCalendarEntry,
  useUpdateCalendarEntry,
  useVaccines,
} from "@/hooks/use-vaccination"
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
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"

/** O calendário guarda a idade em meses e a janela em dias; o formulário aceita as duas unidades. */
type AgeUnit = "MESES" | "DIAS"

const UNIT_LABEL: Record<AgeUnit, string> = { MESES: "meses", DIAS: "dias" }
const UNITS: readonly AgeUnit[] = ["MESES", "DIAS"]
/** Conversão usada pelo formulário: 1 mês = 30 dias. */
const DAYS_PER_MONTH = 30

type FormState = {
  vaccineId: string
  doseLabel: string
  ageMonths: string
  ageUnit: AgeUnit
  minDays: string
  minUnit: AgeUnit
  maxDays: string
  maxUnit: AgeUnit
  notes: string
  counts: boolean
  active: boolean
}

function initialState(entry: CalendarEntry | null): FormState {
  return {
    vaccineId: entry?.vaccine.id ?? "",
    doseLabel: entry?.doseLabel ?? "",
    ageMonths: entry === null ? "" : String(entry.recommendedAgeMonths),
    ageUnit: "MESES",
    minDays: entry?.minAgeDays == null ? "" : String(entry.minAgeDays),
    minUnit: "DIAS",
    maxDays: entry?.maxAgeDays == null ? "" : String(entry.maxAgeDays),
    maxUnit: "DIAS",
    notes: entry?.notes ?? "",
    // Nova dose nasce desativada: contar para a conclusão é uma escolha consciente, não um padrão.
    counts: entry?.countsForCompletion ?? false,
    active: entry?.active ?? true,
  }
}

/** Inteiro sem sinal; vazio vale `null` quando `optional`. `undefined` = inválido. */
function parseCount(value: string, optional: boolean): number | null | undefined {
  const text = value.trim()
  if (text === "") return optional ? null : undefined
  return /^\d+$/.test(text) ? Number(text) : undefined
}

/** Idade recomendada em meses inteiros (em dias, só múltiplos de 30). `undefined` = inválido. */
function toMonths(value: string, unit: AgeUnit): number | undefined {
  const count = parseCount(value, false)
  if (count === undefined || count === null) return undefined
  const months = unit === "MESES" ? count : count / DAYS_PER_MONTH
  return Number.isInteger(months) && months <= MAX_CALENDAR_AGE_MONTHS ? months : undefined
}

/** Janela em dias (meses valem 30 dias). `null` = vazio (sem limite); `undefined` = inválido. */
function toDays(value: string, unit: AgeUnit): number | null | undefined {
  const count = parseCount(value, true)
  if (count === null || count === undefined) return count
  const days = unit === "MESES" ? count * DAYS_PER_MONTH : count
  return days <= MAX_CALENDAR_WINDOW_DAYS ? days : undefined
}

function validate(form: FormState, creating: boolean) {
  const errors: Partial<Record<"vaccineId" | "doseLabel" | "ageMonths" | "minDays" | "maxDays", string>> = {}
  if (creating && form.vaccineId === "") errors.vaccineId = "Escolha a vacina."
  if (form.doseLabel.trim() === "") errors.doseLabel = "Informe o rótulo da dose (ex.: 1ª dose, Reforço)."
  if (toMonths(form.ageMonths, form.ageUnit) === undefined) {
    errors.ageMonths =
      form.ageUnit === "MESES"
        ? `Informe um número inteiro de 0 a ${MAX_CALENDAR_AGE_MONTHS} meses.`
        : `Em dias, use múltiplos de ${DAYS_PER_MONTH} (de 0 a ${MAX_CALENDAR_AGE_MONTHS * DAYS_PER_MONTH}).`
  }
  const windowError = `Use de 0 a ${MAX_CALENDAR_WINDOW_DAYS} dias (${Math.floor(MAX_CALENDAR_WINDOW_DAYS / DAYS_PER_MONTH)} meses).`
  const min = toDays(form.minDays, form.minUnit)
  const max = toDays(form.maxDays, form.maxUnit)
  if (min === undefined) errors.minDays = windowError
  if (max === undefined) errors.maxDays = windowError
  if (typeof min === "number" && typeof max === "number" && min > max) {
    errors.minDays = "O mínimo não pode passar do máximo."
  }
  return errors
}

/** "2 meses = 60 dias" — mostra o que será gravado quando a unidade escolhida não é a do contrato. */
function conversionHint(value: string, unit: AgeUnit, target: "DIAS" | "MESES") {
  const count = parseCount(value, true)
  if (typeof count !== "number" || unit === target) return null
  return target === "DIAS"
    ? `${count} meses = ${count * DAYS_PER_MONTH} dias`
    : `${count} dias = ${count / DAYS_PER_MONTH} meses`
}

/** Campo numérico com a unidade (meses/dias) numa lista à direita. */
function AmountInput({
  id,
  value,
  unit,
  invalid,
  max,
  onValueChange,
  onUnitChange,
}: {
  id: string
  value: string
  unit: AgeUnit
  invalid: boolean
  max: number
  onValueChange: (value: string) => void
  onUnitChange: (unit: AgeUnit) => void
}) {
  return (
    <InputGroup>
      <InputGroupInput
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        max={max}
        step={1}
        aria-invalid={invalid}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
      />
      {/* Campo e unidade formam um controle só: a lista fica colada à direita, separada por uma divisória. */}
      <InputGroupAddon align="inline-end" className="self-stretch border-l p-0">
        <Select value={unit} onValueChange={(next: string | null) => onUnitChange((next ?? unit) as AgeUnit)}>
          <SelectTrigger
            aria-label="Unidade"
            className="h-full w-24 rounded-l-none rounded-r-lg border-0 shadow-none focus-visible:ring-0"
          >
            <SelectValue>{(next: string | null) => UNIT_LABEL[(next ?? unit) as AgeUnit]}</SelectValue>
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} align="end">
            <SelectGroup>
              {UNITS.map((item) => (
                <SelectItem key={item} value={item}>
                  {UNIT_LABEL[item]}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </InputGroupAddon>
    </InputGroup>
  )
}

/** Tempo em que o botão de confirmação fica bloqueado, para o aviso não ser ignorado no automático. */
const CONFIRM_LOCK_MS = 1500

/** `AlertDialogAction` que só habilita depois de `CONFIRM_LOCK_MS` (monta junto com o aviso, então reinicia a cada abertura). */
function LockedAlertAction({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), CONFIRM_LOCK_MS)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <AlertDialogAction disabled={!ready} onClick={onClick}>
      {children}
    </AlertDialogAction>
  )
}

function templateSummary(template: TemplateEntry) {
  const window = formatAgeWindow(template.minAgeDays, template.maxAgeDays)
  return [
    `${template.doseLabel} · ${ageMonthsLabel(template.recommendedAgeMonths)}`,
    window === null ? "Sem janela de idade" : `Janela ${window}`,
    template.countsForCompletion ? "Conta para a conclusão" : "Não conta para a conclusão",
    template.notes ?? "Sem observação",
  ]
}

/**
 * Cria (`entry === null`) ou edita uma entrada do calendário do município. Só `DIRETOR`, `COORDENADOR` e
 * `SECRETARIO` chegam aqui. A vacina de uma entrada existente não muda.
 */
export function CalendarEntryDialog({
  open,
  entry,
  onOpenChange,
}: {
  open: boolean
  entry: CalendarEntry | null
  onOpenChange: (open: boolean) => void
}) {
  const creating = entry === null
  const [form, setForm] = useState<FormState>(() => initialState(entry))
  const [submitted, setSubmitted] = useState(false)
  const [confirmRestore, setConfirmRestore] = useState(false)
  /** Novo valor de "conta para concluir" aguardando confirmação (`null` = sem pergunta aberta). */
  const [pendingCounts, setPendingCounts] = useState<boolean | null>(null)
  /** O usuário já olhou o switch de conclusão (abriu o aviso dele); sem isso, salvar uma dose nova pergunta antes. */
  const [countsReviewed, setCountsReviewed] = useState(false)
  const [confirmSave, setConfirmSave] = useState(false)

  const vaccines = useVaccines(true)
  const create = useCreateCalendarEntry()
  const update = useUpdateCalendarEntry()
  const restore = useRestoreCalendarEntry()
  const template = useCalendarTemplate(confirmRestore)
  const saving = create.isPending || update.isPending
  const error = create.error ?? update.error ?? restore.error

  const errors = validate(form, creating)
  const visibleErrors: Partial<typeof errors> = submitted ? errors : {}
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const close = () => {
    create.reset()
    update.reset()
    restore.reset()
    setSubmitted(false)
    setConfirmRestore(false)
    setPendingCounts(null)
    setConfirmSave(false)
    onOpenChange(false)
  }

  const submit = () => {
    setSubmitted(true)
    if (Object.keys(errors).length > 0) return
    // Dose nova sem nunca ter tocado no switch: confirma antes de gravar (ver `confirmSave`).
    if (creating && !countsReviewed) {
      setConfirmSave(true)
      return
    }
    save()
  }

  const save = () => {
    const common = {
      dose_label: form.doseLabel.trim(),
      recommended_age_months: toMonths(form.ageMonths, form.ageUnit) as number,
      min_age_days: toDays(form.minDays, form.minUnit) ?? null,
      max_age_days: toDays(form.maxDays, form.maxUnit) ?? null,
      notes: form.notes.trim() === "" ? null : form.notes.trim(),
      counts_for_completion: form.counts,
    }
    const done = (title: string) => () => {
      toast.add({
        title,
        description: `${entry?.vaccine.name ?? vaccines.data?.find((v) => v.id === form.vaccineId)?.name ?? ""} — ${common.dose_label}`,
      })
      close()
    }

    if (creating) {
      const payload: CreateCalendarEntryPayload = { vaccine_id: form.vaccineId, ...common }
      create.mutate(payload, { onSuccess: done("Dose adicionada ao calendário") })
      return
    }
    const payload: UpdateCalendarEntryPayload = { ...common, active: form.active }
    update.mutate({ id: entry.id, payload }, { onSuccess: done("Calendário atualizado") })
  }

  const templateEntry =
    entry === null || entry.templateCode === null
      ? undefined
      : template.data?.flatMap((group) => group.entries).find((item) => item.code === entry.templateCode)

  const doRestore = () => {
    if (entry === null) return
    restore.mutate(entry.id, {
      onSuccess: () => {
        toast.add({ title: "Padrão PNI restaurado", description: `${entry.vaccine.name} — ${entry.doseLabel}` })
        close()
      },
    })
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : close())}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{creating ? "Nova dose no calendário" : "Editar dose do calendário"}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {error === null ? null : (
            <Alert variant="destructive">
              <AlertTitle>Não foi possível salvar</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          )}

          <Alert>
            <AlertTitle>O que muda com a edição</AlertTitle>
            <AlertDescription>
              Criar, ativar ou desativar uma dose vale só para crianças cadastradas depois. Mudar idade, janela ou
              observação atualiza a data recomendada das doses ainda não aplicadas de quem já está no sistema.
            </AlertDescription>
          </Alert>

          <FieldGroup>
            {creating ? (
              <Field data-invalid={visibleErrors.vaccineId !== undefined}>
                <FieldLabel htmlFor="entrada-vacina">Vacina</FieldLabel>
                <Select value={form.vaccineId} onValueChange={(value: string | null) => set("vaccineId", value ?? "")}>
                  <SelectTrigger
                    id="entrada-vacina"
                    className="w-full"
                    aria-invalid={visibleErrors.vaccineId !== undefined}
                  >
                    <SelectValue>
                      {(value: string | null) =>
                        vaccines.data?.find((item) => item.id === value)?.name ?? "Escolha a vacina"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  {/* Sempre abre para baixo, sem alinhar o item selecionado ao botão. */}
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                      {(vaccines.data ?? []).map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {visibleErrors.vaccineId === undefined ? (
                  <FieldDescription>Só aparecem vacinas ativas do catálogo do município.</FieldDescription>
                ) : (
                  <FieldDescription className="text-destructive">{visibleErrors.vaccineId}</FieldDescription>
                )}
              </Field>
            ) : (
              <Field>
                <FieldLabel>Vacina</FieldLabel>
                <p className="text-sm font-medium">{entry.vaccine.name}</p>
                <FieldDescription>A vacina de uma dose do calendário não muda.</FieldDescription>
              </Field>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={visibleErrors.doseLabel !== undefined}>
                <FieldLabel htmlFor="entrada-rotulo">Dose</FieldLabel>
                <Input
                  id="entrada-rotulo"
                  maxLength={MAX_DOSE_LABEL_LENGTH}
                  placeholder="1ª dose, Reforço…"
                  aria-invalid={visibleErrors.doseLabel !== undefined}
                  value={form.doseLabel}
                  onChange={(event) => set("doseLabel", event.target.value)}
                />
                {visibleErrors.doseLabel === undefined ? null : (
                  <FieldDescription className="text-destructive">{visibleErrors.doseLabel}</FieldDescription>
                )}
              </Field>
              <Field data-invalid={visibleErrors.ageMonths !== undefined}>
                <FieldLabel htmlFor="entrada-idade">Idade recomendada</FieldLabel>
                <AmountInput
                  id="entrada-idade"
                  value={form.ageMonths}
                  unit={form.ageUnit}
                  invalid={visibleErrors.ageMonths !== undefined}
                  max={form.ageUnit === "MESES" ? MAX_CALENDAR_AGE_MONTHS : MAX_CALENDAR_AGE_MONTHS * DAYS_PER_MONTH}
                  onValueChange={(value) => set("ageMonths", value)}
                  onUnitChange={(unit) => set("ageUnit", unit)}
                />
                {visibleErrors.ageMonths === undefined ? (
                  <FieldDescription>
                    0 = ao nascer. {conversionHint(form.ageMonths, form.ageUnit, "MESES") ?? ""}
                  </FieldDescription>
                ) : (
                  <FieldDescription className="text-destructive">{visibleErrors.ageMonths}</FieldDescription>
                )}
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={visibleErrors.minDays !== undefined}>
                <FieldLabel htmlFor="entrada-min">Idade mínima</FieldLabel>
                <AmountInput
                  id="entrada-min"
                  value={form.minDays}
                  unit={form.minUnit}
                  invalid={visibleErrors.minDays !== undefined}
                  max={
                    form.minUnit === "DIAS"
                      ? MAX_CALENDAR_WINDOW_DAYS
                      : Math.floor(MAX_CALENDAR_WINDOW_DAYS / DAYS_PER_MONTH)
                  }
                  onValueChange={(value) => set("minDays", value)}
                  onUnitChange={(unit) => set("minUnit", unit)}
                />
                {visibleErrors.minDays === undefined ? (
                  <FieldDescription>
                    Vazio = sem mínimo. {conversionHint(form.minDays, form.minUnit, "DIAS") ?? ""}
                  </FieldDescription>
                ) : (
                  <FieldDescription className="text-destructive">{visibleErrors.minDays}</FieldDescription>
                )}
              </Field>
              <Field data-invalid={visibleErrors.maxDays !== undefined}>
                <FieldLabel htmlFor="entrada-max">Idade máxima</FieldLabel>
                <AmountInput
                  id="entrada-max"
                  value={form.maxDays}
                  unit={form.maxUnit}
                  invalid={visibleErrors.maxDays !== undefined}
                  max={
                    form.maxUnit === "DIAS"
                      ? MAX_CALENDAR_WINDOW_DAYS
                      : Math.floor(MAX_CALENDAR_WINDOW_DAYS / DAYS_PER_MONTH)
                  }
                  onValueChange={(value) => set("maxDays", value)}
                  onUnitChange={(unit) => set("maxUnit", unit)}
                />
                {visibleErrors.maxDays === undefined ? (
                  <FieldDescription>
                    Vazio = sem máximo. Fora da janela a aplicação é aceita, com aviso.
                  </FieldDescription>
                ) : (
                  <FieldDescription className="text-destructive">{visibleErrors.maxDays}</FieldDescription>
                )}
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="entrada-obs">Observação</FieldLabel>
              <Textarea
                id="entrada-obs"
                rows={2}
                maxLength={MAX_CALENDAR_NOTES_LENGTH}
                value={form.notes}
                onChange={(event) => set("notes", event.target.value)}
              />
            </Field>

            <Field orientation="horizontal">
              <Switch
                id="entrada-conta"
                checked={form.counts}
                onCheckedChange={(value) => {
                  setCountsReviewed(true)
                  setPendingCounts(value)
                }}
              />
              <div className="flex flex-col gap-1">
                <FieldLabel htmlFor="entrada-conta">Conta para concluir o acompanhamento</FieldLabel>
                <FieldDescription>
                  Atenção: esta opção vale também para crianças já cadastradas — o aviso de conclusão delas muda na
                  hora.
                </FieldDescription>
              </div>
            </Field>

            {creating ? null : (
              <Field orientation="horizontal">
                <Switch id="entrada-ativa" checked={form.active} onCheckedChange={(value) => set("active", value)} />
                <div className="flex flex-col gap-1">
                  <FieldLabel htmlFor="entrada-ativa">Dose ativa</FieldLabel>
                  <FieldDescription>
                    Desativar não remove a dose de quem já está no sistema: vale só para crianças cadastradas depois.
                  </FieldDescription>
                </div>
              </Field>
            )}
          </FieldGroup>

          {entry === null || entry.templateCode === null ? null : (
            <div className="flex flex-col gap-3 rounded-lg border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-col">
                  <span className="text-sm font-medium">Padrão PNI</span>
                  <span className="text-xs text-muted-foreground">
                    Devolve rótulo, idade, janela, observação e a regra de conclusão ao padrão. Não muda “ativa”.
                  </span>
                </div>
                {confirmRestore ? null : (
                  <Button variant="outline" size="sm" onClick={() => setConfirmRestore(true)}>
                    <RotateCcwIcon data-icon="inline-start" />
                    Comparar e restaurar
                  </Button>
                )}
              </div>

              {confirmRestore ? (
                <>
                  {template.isPending ? <Spinner /> : null}
                  {templateEntry === undefined ? null : (
                    <ul className="flex flex-col gap-0.5 text-sm text-muted-foreground">
                      {templateSummary(templateEntry).map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  )}
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmRestore(false)}
                      disabled={restore.isPending}
                    >
                      Voltar
                    </Button>
                    <Button variant="secondary" size="sm" onClick={doRestore} disabled={restore.isPending}>
                      {restore.isPending ? (
                        <Spinner data-icon="inline-start" />
                      ) : (
                        <RotateCcwIcon data-icon="inline-start" />
                      )}
                      Restaurar ao padrão
                    </Button>
                  </div>
                </>
              ) : null}
            </div>
          )}
        </div>

        <DialogFooter>
          <DialogClose
            render={
              <Button variant="outline" onClick={close} disabled={saving}>
                Cancelar
              </Button>
            }
          />
          <Button onClick={submit} disabled={saving}>
            {saving ? <Spinner data-icon="inline-start" /> : <CheckIcon data-icon="inline-start" />}
            Salvar
          </Button>
        </DialogFooter>

        <AlertDialog open={pendingCounts !== null} onOpenChange={(next) => (next ? null : setPendingCounts(null))}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {pendingCounts === true ? "Passar a contar para a conclusão?" : "Deixar de contar para a conclusão?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                Esta escolha define se a dose é obrigatória para encerrar o acompanhamento da criança.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex flex-col gap-3 text-sm text-muted-foreground">
              {pendingCounts === true ? (
                <>
                  <p>
                    A criança só poderá ser concluída depois que esta dose for aplicada. Crianças que hoje aguardam a
                    confirmação de conclusão e ainda não tomaram esta dose deixam de aparecer como “conclusão pendente”
                    até a aplicação.
                  </p>
                  <p>É a regra das vacinas do calendário básico (BCG, Penta, VIP, Tríplice viral…).</p>
                </>
              ) : (
                <>
                  <p>
                    A criança poderá ser concluída mesmo com esta dose sem aplicação. É o caso de vacinas opcionais ou
                    sazonais, como influenza e covid-19. Crianças que já tomaram todas as outras doses obrigatórias
                    passam a aparecer como “conclusão pendente”, inclusive no sino de notificações.
                  </p>
                  <p>A dose continua aparecendo no calendário e na ficha da criança, só deixa de ser exigida.</p>
                </>
              )}
              <p className="font-medium text-foreground">
                Diferente das outras opções desta tela, esta vale também para crianças que já estão cadastradas, assim
                que você salvar. Revise com a equipe de saúde antes de confirmar.
              </p>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <LockedAlertAction
                onClick={() => {
                  if (pendingCounts !== null) set("counts", pendingCounts)
                  setPendingCounts(null)
                }}
              >
                Entendi, alterar
              </LockedAlertAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <AlertDialog open={confirmSave} onOpenChange={(next) => (next ? null : setConfirmSave(false))}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Revise “Conta para concluir o acompanhamento”</AlertDialogTitle>
              <AlertDialogDescription>
                Você ainda não olhou esta opção, e ela decide se a dose é obrigatória para encerrar o acompanhamento da
                criança.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex flex-col gap-3 text-sm text-muted-foreground">
              <p>
                Como está agora, a dose{" "}
                <strong className="text-foreground">
                  {form.counts ? "conta para a conclusão" : "não conta para a conclusão"}
                </strong>
                .{" "}
                {form.counts
                  ? "A criança só poderá ser concluída depois de tomá-la."
                  : "A criança poderá ser concluída mesmo sem tomá-la, como acontece com influenza e covid-19."}
              </p>
              <p>
                Vacinas do calendário básico costumam contar; vacinas opcionais ou sazonais, não. Depois de salvar, a
                mudança vale também para crianças já cadastradas.
              </p>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel>Voltar e revisar</AlertDialogCancel>
              <LockedAlertAction
                onClick={() => {
                  setCountsReviewed(true)
                  setConfirmSave(false)
                  save()
                }}
              >
                Salvar assim mesmo
              </LockedAlertAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  )
}
