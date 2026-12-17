import { NoteDisplay, NoteField } from "@/components/lab/lab-notes"
import { HistoryIcon, ClipboardPenIcon, CalendarDaysIcon } from "lucide-react"
import { PanelTitle } from "@/components/lab/lab-controls"
import { LabSelect, Quantity } from "@/components/lab/lab-controls"
import { ExamPicker } from "@/components/lab/exam-picker"
import { useAction, useDoctors } from "@/hooks/use-lab-flow"
import { Reports, Overbook } from "@/components/lab/lab-review"
import { Attendance } from "@/components/lab/lab-care"
import { useState } from "react"
import { toast } from "@/components/ui/toast"
import { lab, type Order, type Place } from "@/api/lab"
import { useExams, useSlots, useDetail, useLabChange } from "@/hooks/use-lab"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { isValidCpf } from "@/lib/utils"

import { date, places } from "@/lib/lab"
const field = "grid gap-1.5 text-sm font-medium"
function PlaceField({ value, change }: { value: Place; change: (v: Place) => void }) {
  return (
    <div className={field}>
      Local
      <LabSelect
        label="Local"
        value={value}
        change={(v) => change(v as Place)}
        items={[
          { value: "UNIDADE", label: "Laboratório" },
          { value: "DOMICILIO", label: "Domicílio" },
        ]}
      />
    </div>
  )
}
export function Failure({ error }: { error: Error | null }) {
  return error ? (
    <p role="alert" className="text-sm text-destructive">
      {error.message}
    </p>
  ) : null
}

export function NewSheet({ close, initialDay = "" }: { close: () => void; initialDay?: string }) {
  const exams = useExams()
  const doctors = useDoctors()
  const [doctor, setDoctor] = useState("")
  const [day, setDay] = useState(initialDay)
  const localDay = (v: string) => new Date(v).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" })
  const slots = useSlots()
  const [slotId, setSlotId] = useState("")
  const save = useLabChange(lab.create)
  const [location, setLocation] = useState<Place>("UNIDADE")
  const options = slots.data?.filter((s) => s.location === location && s.remaining > 0) ?? []

  const [ids, setIds] = useState<string[]>([])
  const [problem, setProblem] = useState("")
  return (
    <form
      autoComplete="off"
      className="grid min-w-0 grid-cols-1 gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        if (!doctor) {
          setProblem("Selecione a médica solicitante.")
          return
        }
        const schedule = Boolean(slotId)
        if (schedule && !options.some((s) => s.id === slotId)) {
          setProblem("Escolha um horário disponível.")
          return
        }
        const get = (key: string) => String(form.get(key) ?? "").trim()
        const document = get("document").replace(/[.\s-]/g, "")
        if (!(document.length === 11 && isValidCpf(document)) && !/^\d{15}$/.test(document)) {
          setProblem("Informe um CPF válido ou CNS de 15 dígitos.")
          return
        }
        setProblem("")
        save.mutate(
          {
            name: get("name"),
            document,
            location,
            phone: get("phone"),
            requester: doctors.data?.find((x) => x.id === doctor)?.name ?? get("requester"),
            ...(doctor && doctor !== "external" ? { requesterId: doctor } : {}),
            ...(location === "DOMICILIO"
              ? {
                  visit: {
                    street: get("street"),
                    number: get("number"),
                    city: get("city"),
                    district: get("district"),
                    reference: get("reference"),
                  },
                }
              : {}),
            notes: get("notes"),
            exams: ids,
            ...(schedule ? { slotId } : {}),
          },
          {
            onSuccess: (data) => {
              toast.add({ title: "Pedido nº " + data.number + (schedule ? " agendado." : " salvo para agendamento.") })
              close()
            },
          }
        )
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={field}>
          Nome completo
          <Input name="name" required maxLength={150} />
        </label>
        <label className={field}>
          CPF ou CNS
          <Input name="document" inputMode="numeric" required maxLength={20} />
        </label>
        <label className={field}>
          Telefone
          <Input name="phone" type="tel" maxLength={30} />
        </label>
        <div className={field}>
          Médica solicitante
          <LabSelect
            label="Médica solicitante"
            placeholder="Selecione a solicitante"
            value={doctor}
            change={setDoctor}
            items={[
              ...(doctors.data ?? []).map((d) => ({ value: d.id, label: d.name })),
              { value: "external", label: "Sem cadastro no ICOS" },
            ]}
          />
        </div>
        {doctor === "external" && (
          <label className={field}>
            Nome da solicitante
            <Input required name="requester" maxLength={150} />
          </label>
        )}
        <Failure error={doctors.error} />
        <PlaceField
          value={location}
          change={(v) => {
            setLocation(v)
            setDay(initialDay)
            setSlotId("")
          }}
        />
        <div className="sm:col-span-full">
          <NoteField />
        </div>
        {location === "DOMICILIO" && (
          <>
            {(
              [
                ["city", "Município", 80],
                ["street", "Rua ou localidade", 130],
                ["number", "Número ou s/n", 20],
                ["district", "Bairro ou zona", 80],
                ["reference", "Ponto de referência", 150],
              ] as const
            ).map(([key, label, max]) => (
              <label key={key} className={field + (key === "reference" ? " sm:col-span-2" : "")}>
                {label}
                <Input name={key} maxLength={max} required={key !== "reference"} />
              </label>
            ))}
          </>
        )}
      </div>
      {exams.isPending ? (
        <p>Carregando exames…</p>
      ) : exams.error ? (
        <Failure error={exams.error} />
      ) : (
        <ExamPicker choices={exams.data ?? []} selected={ids} change={setIds} />
      )}{" "}
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      <div className="grid items-end gap-3 border-t pt-4 sm:grid-cols-3">
        <div>
          <strong className="text-sm">Agendamento</strong>
          <p className="text-xs text-muted-foreground">Horário de Brasília</p>
        </div>
        <div className={field}>
          Data
          <LabSelect
            label="Data"
            value={day}
            change={(v) => {
              setDay(v)
              setSlotId("")
            }}
            items={[
              { value: "", label: options.length ? "Escolha a data" : "Sem vagas" },
              ...[...new Set([...options.map((s) => localDay(s.starts_at)), ...(day ? [day] : [])])]
                .sort()
                .map((d) => ({
                  value: d,
                  label:
                    d.split("-").reverse().join("/") +
                    (options.some((s) => localDay(s.starts_at) === d) ? "" : " · Sem vagas"),
                })),
            ]}
          />
        </div>
        <div className={field}>
          Horário
          <LabSelect
            label="Horário"
            disabled={!day || !options.some((s) => localDay(s.starts_at) === day)}
            value={slotId}
            change={setSlotId}
            items={[
              { value: "", label: "Escolha o horário" },
              ...options
                .filter((s) => localDay(s.starts_at) === day)
                .map((s) => ({
                  value: s.id,
                  label: date(s.starts_at).slice(-5) + " · " + s.remaining + (s.remaining === 1 ? " vaga" : " vagas"),
                })),
            ]}
          />
        </div>
      </div>
      <Failure error={slots.error || save.error} />
      <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t bg-background py-3">
        <Button type="button" variant="ghost" onClick={close}>
          Cancelar
        </Button>
        <Button type="submit" variant="outline" disabled={save.isPending || !ids.length || !!slotId}>
          Salvar ficha
        </Button>
        <Button type="submit" value="schedule" disabled={save.isPending || !ids.length || !slotId}>
          Salvar e agendar
        </Button>
      </div>
    </form>
  )
}

export function SlotForm({ close, initialDay = "" }: { close: () => void; initialDay?: string }) {
  const [location, setLocation] = useState<Place>("UNIDADE")
  const save = useLabChange(lab.slot)
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        save.mutate(
          { location, capacity: Number(form.get("capacity")), startsAt: String(form.get("start")) },
          {
            onSuccess: () => {
              toast.add({ title: "Horário disponível na agenda." })
              close()
            },
          }
        )
      }}
    >
      <PlaceField value={location} change={setLocation} />
      <label className={field}>
        Data e hora de Brasília
        <Input
          required
          type="datetime-local"
          name="start"
          defaultValue={initialDay ? initialDay + "T08:00" : undefined}
        />
      </label>
      <Quantity name="capacity" label="Número de vagas" max={1000} />
      <Failure error={save.error} />
      <Button type="submit" disabled={save.isPending}>
        Abrir horário
      </Button>
    </form>
  )
}

export function SheetDetail({
  order,
  close,
  results = false,
  attach = false,
}: {
  order: Order
  close: () => void
  results?: boolean
  attach?: boolean
}) {
  const detail = useDetail(order.id)
  const slots = useSlots()
  const save = useLabChange(lab.book)
  const [id, setId] = useState("")
  const d = detail.data
  if (results && d) return <Reports order={order} detail={d} attach={attach} />
  const available = slots.data?.filter(
    (s) => s.location === order.location && s.remaining > 0 && s.id !== order.slot?.id
  )
  return (
    <div className="grid gap-4 text-sm">
      <Failure error={detail.error} />
      {detail.isPending && "Carregando ficha…"}
      {d && (
        <>
          <div className="grid gap-2 rounded-lg bg-muted/60 p-4">
            <p>
              {d.document.length === 11 ? "CPF" : "CNS"} · {d.document}
            </p>
            <p>Solicitante · {d.requester}</p>
            <p>
              {places[order.location]} · {d.phone || "Telefone não informado"}
            </p>
            {d.address && <p>{d.address}</p>}
            {d.notes && <NoteDisplay text={d.notes} />}
          </div>
          <div>
            <h3 className="mb-2 font-semibold">Exames solicitados</h3>
            <p className="max-h-28 overflow-y-auto wrap-anywhere">{d.exams.join(" · ")}</p>
            {order.state === "ABERTO" && (
              <Revise key={d.selections.map((s) => s.exam_id).join()} order={order} initial={d.selections} />
            )}
          </div>
          {order.scheduled_for && (
            <p>
              {order.state === "CANCELADO" ? "Horário cancelado" : "Horário do atendimento"} ·{" "}
              {date(order.scheduled_for)}
            </p>
          )}
          {order.state === "ABERTO" && (
            <>
              {" "}
              <div className={field}>
                Horários disponíveis
                <LabSelect
                  label="Horários disponíveis"
                  disabled={!available?.length}
                  value={id}
                  change={setId}
                  placeholder={available?.length ? "Selecione o horário" : "Sem horários disponíveis"}
                  items={(available ?? []).map((s) => ({
                    value: s.id,
                    label: date(s.starts_at) + " · " + s.remaining + (s.remaining === 1 ? " vaga" : " vagas"),
                  }))}
                />
              </div>
              <Failure error={slots.error || save.error} />
              <Button
                disabled={!available?.some((s) => s.id === id) || save.isPending}
                onClick={() =>
                  save.mutate(
                    { orderId: order.id, slotId: id, previousSlotId: order.slot?.id ?? null },
                    {
                      onSuccess: () => {
                        toast.add({ title: "Agendamento confirmado." })
                        close()
                      },
                    }
                  )
                }
              >
                {order.slot ? "Reagendar" : "Agendar"}
              </Button>
            </>
          )}
          {order.state === "ABERTO" && <Overbook order={order} slots={slots.data ?? []} close={close} />}
          <Attendance order={order} close={close} />
          {!!d.events.length && (
            <details className="group/panel">
              <PanelTitle icon={<HistoryIcon />}>Histórico de alterações ({d.events.length})</PanelTitle>
              {d.events.map((v, i) => (
                <p key={i} className="text-xs text-muted-foreground">
                  {date(v.created_at)} · {v.action.replaceAll("_", " ")}
                </p>
              ))}
            </details>
          )}
          {d.history.length > 0 && (
            <details className="group/panel">
              <PanelTitle icon={<CalendarDaysIcon />}>Histórico da agenda</PanelTitle>
              {d.history.map((h) => (
                <p className="mt-2 text-muted-foreground" key={h.created_at}>
                  {date(h.created_at)} · Atendimento para {date(h.starts_at)}
                  {h.reason && (
                    <span className="block break-words">
                      Encaixe autorizado por {h.authorized_name} · {h.reason}
                    </span>
                  )}
                </p>
              ))}
            </details>
          )}
        </>
      )}
    </div>
  )
}

function Revise({ order, initial }: { order: Order; initial: { exam_id: string; name: string }[] }) {
  const catalog = useExams(),
    action = useAction()
  const original = initial.map((e) => e.exam_id)
  const [selected, setSelected] = useState(original)

  const choices = [
    ...initial.map((e) => ({ id: e.exam_id, name: e.name })),
    ...(catalog.data ?? []).filter((e) => !original.includes(e.id)),
  ]
  return (
    <details className="group/panel mt-2 space-y-3">
      <PanelTitle icon={<ClipboardPenIcon />}>Editar exames do pedido</PanelTitle>
      <ExamPicker choices={choices} selected={selected} change={setSelected} />{" "}
      <Button
        disabled={!selected.length || action.pending}
        onClick={() => action.run("selection", { id: order.id, exams: selected, original })}
      >
        Salvar seleção ({selected.length})
      </Button>
    </details>
  )
}

export function OrderNotes({ order, close }: { order: Order; close: () => void }) {
  const detail = useDetail(order.id)
  if (!detail.data) return detail.error ? <Failure error={detail.error} /> : <p>Carregando anotações…</p>
  return <EditNote id={order.id} initial={detail.data.notes ?? ""} close={close} />
}
function EditNote({ id, initial, close }: { id: string; initial: string; close: () => void }) {
  const [original] = useState(initial)
  const [notes, setNotes] = useState(initial)
  const action = useAction()
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        action.run("notes", { id, original, notes }, close)
      }}
    >
      <NoteField initial={initial} onEdit={setNotes} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={close}>
          Cancelar
        </Button>
        <Button type="submit" disabled={action.pending || notes.trim() === original}>
          {!notes.trim() && original ? "Remover anotação" : "Salvar anotação"}
        </Button>
      </div>
    </form>
  )
}
