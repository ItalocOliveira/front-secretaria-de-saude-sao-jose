import { NoteDisplay, NoteField } from "@/components/lab/lab-notes"
import { LabSelect, PanelTitle } from "@/components/lab/lab-controls"
import { CalendarPlusIcon, ListChecksIcon } from "lucide-react"
import { ExamPicker } from "@/components/lab/exam-picker"
import { PaperclipIcon, UploadCloudIcon } from "lucide-react"
import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { SendIcon, FileTextIcon, HistoryIcon } from "lucide-react"
import type { Order, Detail, Slot } from "@/api/lab"
import { flow, type Report } from "@/api/lab-flow"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "@/components/ui/toast"
import { useReports } from "@/hooks/use-lab-flow"
import { useLabChange } from "@/hooks/use-lab"
import { useSession } from "@/hooks/use-session"
import { date, places } from "@/lib/lab"
import { canReviewLab, canOverbookLab } from "@/lib/permissions"

export function Overbook({ order, slots, close }: { order: Order; slots: Slot[]; close: () => void }) {
  const { claims } = useSession()
  const save = useLabChange(flow.change)
  const [slotId, setSlotId] = useState("")
  const [reason, setReason] = useState("")
  const full = slots.filter(
    (s) => s.location === order.location && !s.blocked && s.remaining === 0 && s.id !== order.slot?.id
  )
  if (!claims || !canOverbookLab(claims.role) || !full.length) return null
  return (
    <details className="group/panel">
      <PanelTitle icon={<CalendarPlusIcon />}>Autorizar encaixe</PanelTitle>
      <form
        className="mt-3 grid gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate(
            {
              path: "overbook",
              body: { orderId: order.id, slotId, previousSlotId: order.slot?.id ?? null, reason: reason.trim() },
            },
            {
              onSuccess: () => {
                toast.add({ title: "Encaixe autorizado e registrado." })
                close()
              },
            }
          )
        }}
      >
        <p>
          O encaixe ultrapassa o limite deste horário ({places[order.location].toLowerCase()}).{" "}
          {order.slot ? "O horário anterior será liberado." : ""}
        </p>
        <div className="grid gap-1.5">
          Horário lotado
          <LabSelect
            label="Horário lotado"
            placeholder="Selecione o horário"
            value={slotId}
            change={setSlotId}
            items={full.map((s) => ({
              value: s.id,
              label: date(s.starts_at) + " · " + s.capacity + (s.capacity === 1 ? " vaga regular" : " vagas regulares"),
            }))}
          />
        </div>
        <label>
          Justificativa do encaixe
          <textarea
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            className="mt-1 w-full rounded-lg border p-2"
          />
        </label>
        {save.error && (
          <p role="alert" className="text-destructive">
            {save.error.message}
          </p>
        )}
        <Button type="submit" disabled={save.isPending || !reason.trim() || !full.some((s) => s.id === slotId)}>
          Autorizar e agendar encaixe
        </Button>
      </form>
    </details>
  )
}

function ReportCard({ r, order, names, canCorrect }: { r: Report; order: Order; names: string; canCorrect: boolean }) {
  const { claims } = useSession()
  const allowed = !!claims && canReviewLab(claims.role)
  const [mode, setMode] = useState<"release" | "reject" | "correct" | null>(null)
  const [viewed, setViewed] = useState(false)
  const [checked, setChecked] = useState(false)
  const change = useLabChange(flow.change)
  const upload = useLabChange(flow.upload)
  const busy = change.isPending || upload.isPending
  const archived = !!(r.rejected_at || r.superseded_at)
  const current = !!r.released_at && !archived
  const state = r.rejected_at
    ? "Devolvido"
    : r.superseded_at
      ? "Substituído"
      : current
        ? "Liberado"
        : "Aguardando revisão"
  const open = async () => {
    const win = window.open("about:blank", "_blank")
    if (!win) {
      toast.add({ title: "Permita a abertura do laudo em outra aba." })
      return
    }
    win.opener = null
    try {
      const blob = await flow.open(r.id)
      if (win.closed) throw new Error("Janela fechada")
      const url = URL.createObjectURL(blob)
      win.location.replace(url)
      window.setTimeout(() => URL.revokeObjectURL(url), 300000)
      setViewed(true)
    } catch {
      win.close()
      toast.add({ title: "Não foi possível abrir o laudo." })
    }
  }
  const reset = () => {
    setMode(null)
    setChecked(false)
    change.reset()
    upload.reset()
  }
  const closed = ["AUSENTE", "CANCELADO"].includes(order.state)
  return (
    <article className="grid gap-2 rounded-xl border p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>
          Versão {r.version} · {state}
        </strong>
        <Button size="sm" variant="outline" onClick={() => void open()}>
          <FileTextIcon />
          Ver PDF
        </Button>
      </div>
      <p className="max-h-24 overflow-y-auto font-medium wrap-anywhere">{names}</p>
      <p className="text-xs text-muted-foreground">Anexado em {date(r.confirmed_at)}</p>
      {r.notes && <NoteDisplay report text={r.notes} />}
      {r.correction_reason && <p className="break-words">Motivo da retificação · {r.correction_reason}</p>}
      {r.released_at && (
        <p>
          Liberado por {r.released_name} em {date(r.released_at)}
        </p>
      )}
      {r.rejected_at && (
        <p>
          Devolvido em {date(r.rejected_at)} · {r.rejection_reason}
        </p>
      )}
      {r.superseded_at && <p>Substituído em {date(r.superseded_at)}</p>}
      {allowed && !archived && !mode && (
        <div className="flex flex-wrap gap-2">
          {current ? (
            canCorrect &&
            !closed && (
              <Button variant="outline" onClick={() => setMode("correct")}>
                Retificar laudo
              </Button>
            )
          ) : (
            <>
              <Button disabled={closed} onClick={() => setMode("release")}>
                Revisar e liberar
              </Button>
              <Button variant="outline" onClick={() => setMode("reject")}>
                Devolver para ajuste
              </Button>
            </>
          )}
        </div>
      )}
      {mode && !archived && (
        <form
          className="grid gap-3 border-t pt-3"
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            const reason = String(f.get("reason") ?? "").trim()
            if (mode !== "release" && !reason) {
              toast.add({ title: "Informe a justificativa." })
              return
            }
            if (mode === "correct") {
              const file = f.get("pdf")
              if (file instanceof File)
                upload.mutate(
                  { file, id: order.id, previous: r.id, reason, notes: String(f.get("notes") ?? "") },
                  {
                    onSuccess: () => {
                      reset()
                      toast.add({ title: "Retificação enviada para revisão." })
                    },
                  }
                )
            } else {
              const release = mode === "release"
              change.mutate(
                {
                  path: release ? "reports/release" : "reports/reject",
                  body: release ? { id: r.id, reviewed: checked } : { id: r.id, reason },
                },
                {
                  onSuccess: () => {
                    reset()
                    toast.add({ title: release ? "Laudo liberado." : "Laudo devolvido para ajuste." })
                  },
                }
              )
            }
          }}
        >
          {mode === "release" ? (
            <>
              <p>
                Pedido nº {order.number} · {order.patient.name} · {names}
              </p>
              {r.replaces_id && <p>Esta liberação substituirá a versão anterior, que continuará no histórico.</p>}
              {!viewed && <p className="text-muted-foreground">Abra o PDF acima para conferir o conteúdo.</p>}
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  required
                  disabled={!viewed}
                  checked={checked}
                  onChange={(e) => setChecked(e.target.checked)}
                />
                Conferi o paciente, os exames, o PDF e as observações.
              </label>
            </>
          ) : (
            <>
              <label>
                {mode === "correct" ? "Motivo da retificação" : "Motivo da devolução"}
                <textarea name="reason" required maxLength={500} className="w-full rounded-lg border p-2" />
              </label>
              {mode === "correct" && (
                <>
                  <label>
                    Novo PDF para os mesmos exames
                    <Input type="file" name="pdf" required accept="application/pdf" />
                  </label>
                  <NoteField report initial={r.notes ?? ""} />
                  <p>A versão vigente só muda após a liberação do novo PDF.</p>
                </>
              )}
            </>
          )}
          {(change.error || upload.error) && (
            <p role="alert" className="text-destructive">
              {change.error?.message || upload.error?.message}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy || (mode === "release" && (!checked || !viewed))}>
              {mode === "release"
                ? "Confirmar liberação"
                : mode === "correct"
                  ? "Enviar retificação para revisão"
                  : "Confirmar devolução"}
            </Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={reset}>
              Voltar
            </Button>
          </div>
        </form>
      )}
    </article>
  )
}
export function Reports({ order, detail, attach = false }: { order: Order; detail: Detail; attach?: boolean }) {
  const [selected, setSelected] = useState<string[]>([])
  const [draft, setDraft] = useState(0)
  const [filename, setFilename] = useState("")
  const reports = useReports(order.id)
  const save = useLabChange(flow.upload)
  const all = reports.data ?? []
  const active = all.filter((r) => !r.rejected_at && !r.superseded_at)
  const old = all.filter((r) => r.rejected_at || r.superseded_at)
  const covered = new Set(active.flatMap((r) => r.exam_ids))
  const pending = detail.selections.filter((x) => !covered.has(x.exam_id))
  const picked = selected.filter((id) => pending.some((x) => x.exam_id === id))
  const card = (r: Report) => (
    <ReportCard
      key={r.id}
      r={r}
      order={order}
      canCorrect={!active.some((other) => other.replaces_id === r.id)}
      names={detail.selections
        .filter((e) => r.exam_ids.includes(e.exam_id))
        .map((e) => e.name)
        .join(" · ")}
    />
  )
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 text-sm">
      <div className="grid gap-3 rounded-xl border bg-muted/30 p-4 sm:grid-cols-3">
        <div>
          <p className="text-xs text-muted-foreground">{detail.document.length === 11 ? "CPF" : "CNS"}</p>
          {detail.document}
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Atendimento · {places[order.location]}</p>
          {order.scheduled_for ? date(order.scheduled_for) : "Sem horário"}
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Médica solicitante</p>
          {detail.requester}
        </div>
      </div>
      {covered.size > 0 && (
        <details className="group/panel">
          <PanelTitle icon={<ListChecksIcon />}>Todos os exames do pedido ({detail.selections.length})</PanelTitle>
          <div className="mt-2 flex max-h-28 flex-wrap gap-1 overflow-y-auto">
            {detail.selections.map((x) => (
              <Badge
                key={x.exam_id}
                variant={covered.has(x.exam_id) ? "info" : "secondary"}
                className="h-auto whitespace-normal"
              >
                {x.name}
              </Badge>
            ))}
          </div>
        </details>
      )}
      {reports.error && <p role="alert">{reports.error.message}</p>}
      {reports.isPending && <p>Carregando laudos…</p>}
      {(!attach || !pending.length) && active.map(card)}
      {(!attach || !pending.length) && !!old.length && (
        <details className="group/panel">
          <PanelTitle icon={<HistoryIcon />}>Histórico de versões ({old.length})</PanelTitle>
          <div className="mt-2 grid gap-2">{old.map(card)}</div>
        </details>
      )}
      {reports.isSuccess && !!pending.length && (
        <form
          className="grid min-w-0 grid-cols-1 gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            const form = e.currentTarget
            const f = new FormData(form)
            const file = f.get("pdf")
            if (!(file instanceof File) || !picked.length) {
              toast.add({ title: "Selecione os exames do laudo." })
              return
            }
            save.mutate(
              { id: order.id, file, exams: picked, notes: String(f.get("notes") ?? "") },
              {
                onSuccess: () => {
                  form.reset()
                  setDraft((v) => v + 1)
                  setSelected([])
                  setFilename("")
                  toast.add({ title: "PDF confirmado. Aguardando revisão." })
                },
              }
            )
          }}
        >
          <ExamPicker
            choices={pending.map((x) => ({ id: x.exam_id, name: x.name }))}
            selected={picked}
            change={setSelected}
            report
          />
          <label className="flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border border-dashed p-3 focus-within:ring-2 focus-within:ring-ring hover:bg-muted/30">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <UploadCloudIcon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{filename || "Laudo em PDF"}</span>
              <span className="text-xs text-muted-foreground">Arquivo de até 20 MB</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs font-medium">
              <PaperclipIcon className="size-4" />
              {filename ? "Trocar" : "Anexar PDF"}
            </span>
            <input
              className="sr-only"
              required
              type="file"
              name="pdf"
              aria-label="Anexar PDF"
              accept="application/pdf"
              onChange={(e) => setFilename(e.target.files?.[0]?.name ?? "")}
            />
          </label>
          <NoteField report key={draft} />
          {save.error && (
            <p role="alert" className="text-destructive">
              {save.error.message}
            </p>
          )}
          <Button
            type="submit"
            disabled={save.isPending || !picked.length || !filename || ["AUSENTE", "CANCELADO"].includes(order.state)}
          >
            {save.isPending ? "Conferindo arquivo…" : "Anexar para revisão"}
          </Button>
        </form>
      )}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/25 p-3 wrap-anywhere">
        <div>
          <strong>Prontuário médico</strong>
          <p>
            {detail.requesterId ? "Solicitante cadastrada · " + detail.requester : "Solicitante sem vínculo no ICOS"}
          </p>
          <p className="text-xs text-muted-foreground">Integração indisponível. Nenhum laudo foi enviado.</p>
        </div>
        <Button type="button" className="h-auto max-w-full whitespace-normal" disabled>
          <SendIcon />
          Enviar ao prontuário médico
        </Button>
      </div>
    </div>
  )
}
