import { useState } from "react"
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns"
import { ptBR } from "date-fns/locale"
import {
  BanIcon,
  CalendarOffIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleCheckIcon,
  ClipboardListIcon,
  ClockIcon,
  HouseIcon,
  PlusIcon,
  RowsIcon,
  SearchIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react"

import { codeOrNumber } from "@/lib/code"
import { MAX_SEARCH_LENGTH } from "@/api/pagination"
import type { LabCalendarSlot, LabSearchItem } from "@/api/laboratory"
import {
  LAB_LOCATION_LABEL,
  LAB_STATE_BADGE,
  LAB_STATE_LABEL,
  formatDayLab,
  nowInFortaleza,
  type LabLocation,
} from "@/lib/laboratory"
import { cn } from "@/lib/utils"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useLabAccess } from "@/hooks/use-laboratory-access"
import {
  useBlockLabSlot,
  useCreateLabSchedule,
  useCreateLabSlot,
  useLabCalendar,
  useLabSearch,
  useReloadOnConflict,
} from "@/hooks/use-laboratory"
import { MutationError } from "@/components/laboratory/mutation-error"
import { OrderDetailsDialog } from "@/components/laboratory/order-details-dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { NativeSelect } from "@/components/ui/native-select"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
const NO_ROWS: never[] = []

function LocationSelect({
  id,
  value,
  onChange,
}: {
  id: string
  value: LabLocation
  onChange: (value: LabLocation) => void
}) {
  return (
    <NativeSelect
      id={id}
      className="w-full"
      value={value}
      onChange={(event) => onChange(event.target.value as LabLocation)}
    >
      {(Object.keys(LAB_LOCATION_LABEL) as LabLocation[]).map((location) => (
        <option key={location} value={location}>
          {LAB_LOCATION_LABEL[location]}
        </option>
      ))}
    </NativeSelect>
  )
}

function NewSlotDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [location, setLocation] = useState<LabLocation>("UNIDADE")
  const [startsAt, setStartsAt] = useState("")
  const [capacity, setCapacity] = useState("2")
  const create = useCreateLabSlot()

  const close = () => {
    create.reset()
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo horário</DialogTitle>
        </DialogHeader>
        <MutationError error={create.error} title="Não foi possível criar o horário" />
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="lab-slot-local">Local</FieldLabel>
            <LocationSelect id="lab-slot-local" value={location} onChange={setLocation} />
          </Field>
          <Field>
            <FieldLabel htmlFor="lab-slot-inicio">Data e hora</FieldLabel>
            <Input
              id="lab-slot-inicio"
              type="datetime-local"
              min={nowInFortaleza()}
              value={startsAt}
              onChange={(event) => setStartsAt(event.target.value)}
            />
            <FieldDescription>Relógio de Fortaleza. Só horários futuros.</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="lab-slot-vagas">Vagas</FieldLabel>
            <Input
              id="lab-slot-vagas"
              type="number"
              min={1}
              max={100}
              step={1}
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
            />
          </Field>
        </FieldGroup>
        <DialogFooter>
          <DialogClose
            render={
              <Button variant="outline" onClick={close}>
                Cancelar
              </Button>
            }
          />
          <Button
            disabled={create.isPending || startsAt === ""}
            onClick={() =>
              create.mutate(
                { location, startsAt, capacity: Number(capacity) },
                {
                  onSuccess: () => {
                    toast.add({ title: "Horário criado" })
                    close()
                  },
                }
              )
            }
          >
            {create.isPending ? <Spinner data-icon="inline-start" /> : <PlusIcon data-icon="inline-start" />}
            Criar horário
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function BatchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [location, setLocation] = useState<LabLocation>("UNIDADE")
  const [day, setDay] = useState("")
  const [start, setStart] = useState("08:00")
  const [end, setEnd] = useState("11:00")
  const [interval, setIntervalMinutes] = useState("30")
  const [capacity, setCapacity] = useState("2")
  const [weeks, setWeeks] = useState("1")
  const create = useCreateLabSchedule()

  const close = () => {
    create.reset()
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Horários em lote</DialogTitle>
        </DialogHeader>
        <MutationError error={create.error} title="Não foi possível criar os horários" />
        <FieldGroup className="grid grid-cols-2 gap-4">
          <Field className="col-span-2">
            <FieldLabel htmlFor="lab-lote-local">Local</FieldLabel>
            <LocationSelect id="lab-lote-local" value={location} onChange={setLocation} />
          </Field>
          <Field className="col-span-2">
            <FieldLabel htmlFor="lab-lote-dia">Dia</FieldLabel>
            <Input
              id="lab-lote-dia"
              type="date"
              min={nowInFortaleza().slice(0, 10)}
              value={day}
              onChange={(event) => setDay(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="lab-lote-inicio">Início</FieldLabel>
            <Input id="lab-lote-inicio" type="time" value={start} onChange={(event) => setStart(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="lab-lote-fim">Fim</FieldLabel>
            <Input id="lab-lote-fim" type="time" value={end} onChange={(event) => setEnd(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="lab-lote-intervalo">Intervalo (min)</FieldLabel>
            <Input
              id="lab-lote-intervalo"
              type="number"
              min={5}
              step={5}
              value={interval}
              onChange={(event) => setIntervalMinutes(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="lab-lote-vagas">Vagas por horário</FieldLabel>
            <Input
              id="lab-lote-vagas"
              type="number"
              min={1}
              max={100}
              step={1}
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
            />
          </Field>
          <Field className="col-span-2">
            <FieldLabel htmlFor="lab-lote-semanas">Repetir por quantas semanas</FieldLabel>
            <Input
              id="lab-lote-semanas"
              type="number"
              min={1}
              max={12}
              step={1}
              value={weeks}
              onChange={(event) => setWeeks(event.target.value)}
            />
            <FieldDescription>Repete no mesmo dia da semana (1 a 12). Horários repetidos são pulados.</FieldDescription>
          </Field>
        </FieldGroup>
        <DialogFooter>
          <DialogClose
            render={
              <Button variant="outline" onClick={close}>
                Cancelar
              </Button>
            }
          />
          <Button
            disabled={create.isPending || day === ""}
            onClick={() =>
              create.mutate(
                {
                  location,
                  start: `${day}T${start}`,
                  end: `${day}T${end}`,
                  interval: Number(interval),
                  capacity: Number(capacity),
                  weeks: Number(weeks),
                },
                {
                  onSuccess: ({ count }) => {
                    toast.add({ title: count === 1 ? "1 horário criado" : `${count} horários criados` })
                    close()
                  },
                }
              )
            }
          >
            {create.isPending ? <Spinner data-icon="inline-start" /> : <RowsIcon data-icon="inline-start" />}
            Criar horários
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const timeOf = (value: string) => value.slice(11, 16)

/** `3 de 2` → "2 vagas + 1 encaixe"; dentro da capacidade → "1 de 2 vagas ocupadas". */
function occupancyText(slot: LabCalendarSlot) {
  const used = slot._count.orders
  if (slot.blocked) return "Bloqueado"
  if (used > slot.capacity) {
    const extra = used - slot.capacity
    return `${slot.capacity} ${slot.capacity === 1 ? "vaga" : "vagas"} + ${extra} ${extra === 1 ? "encaixe" : "encaixes"}`
  }
  return `${used} de ${slot.capacity} ${slot.capacity === 1 ? "vaga ocupada" : "vagas ocupadas"}`
}

function SlotLine({ slot }: { slot: LabCalendarSlot }) {
  const block = useBlockLabSlot()
  const { config: canConfig } = useLabAccess()
  const onConflict = useReloadOnConflict()

  return (
    <div className="flex flex-wrap items-center gap-2 border-b py-2 text-sm last:border-0">
      <strong className="tabular-nums">{timeOf(slot.starts_at)}</strong>
      <span>{LAB_LOCATION_LABEL[slot.location]}</span>
      <span className="ml-auto text-muted-foreground">{occupancyText(slot)}</span>
      {canConfig ? (
        <Button
          size="sm"
          variant="outline"
          disabled={slot._count.orders > 0 || block.isPending}
          onClick={() =>
            block.mutate(
              { id: slot.id, blocked: !slot.blocked },
              {
                onSuccess: () => toast.add({ title: slot.blocked ? "Horário liberado" : "Horário bloqueado" }),
                onError: (error) => {
                  onConflict(error)
                  toast.add({ title: "Não foi possível alterar", description: error.message })
                },
              }
            )
          }
        >
          {slot.blocked ? <CircleCheckIcon data-icon="inline-start" /> : <BanIcon data-icon="inline-start" />}
          {slot.blocked ? "Desbloquear" : "Bloquear"}
        </Button>
      ) : null}
    </div>
  )
}

type DayKind = "OPEN" | "FULL" | "BLOCKED"

const DAY_DOT: Record<DayKind, string> = {
  OPEN: "bg-success",
  FULL: "bg-warning",
  BLOCKED: "bg-destructive",
}

const DAY_KIND_LABEL: Record<DayKind, string> = {
  OPEN: "Com vagas",
  FULL: "Lotado",
  BLOCKED: "Bloqueado",
}

const kindOf = (slot: LabCalendarSlot): DayKind =>
  slot.blocked ? "BLOCKED" : slot._count.orders >= slot.capacity ? "FULL" : "OPEN"

/** "Dezembro de 2026" — só a inicial maiúscula (o `capitalize` do CSS poria "De" também). */
function monthTitle(date: Date) {
  const text = format(date, "MMMM 'de' yyyy", { locale: ptBR })
  return text.charAt(0).toUpperCase() + text.slice(1)
}

const iso = (date: Date) => format(date, "yyyy-MM-dd")

function OrderRow({ item, onOpen, waiting = false }: { item: LabSearchItem; onOpen: () => void; waiting?: boolean }) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border px-3 py-2.5 text-left transition-colors hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium">{item.patient.name}</span>
          <span className="truncate text-[0.8125rem] text-muted-foreground">
            Ficha {codeOrNumber(item.code, item.number, "#")} · {LAB_LOCATION_LABEL[item.location]}
            {item.location === "DOMICILIO" && item.address ? ` · ${item.address}` : ""}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[0.8125rem] text-muted-foreground tabular-nums">
            {waiting
              ? `Cadastrada em ${formatDayLab(item.created_at.slice(0, 10))}`
              : item.scheduled_for === null
                ? "Sem horário"
                : timeOf(item.scheduled_for)}
          </span>
          <Badge variant={LAB_STATE_BADGE[item.state]}>{LAB_STATE_LABEL[item.state]}</Badge>
        </div>
      </button>
    </li>
  )
}

/**
 * Página "Agendamentos": calendário mensal (cada dia mostra a situação dos horários e quantas fichas há), horários e
 * fichas do dia selecionado e a fila de fichas aguardando agendamento. Local e busca por paciente filtram o dia; clicar
 * numa ficha abre o detalhe, onde se agenda, reagenda e registra o atendimento.
 */
export function LaboratoryAgendaTab() {
  const today = nowInFortaleza().slice(0, 10)
  const { config: canConfig } = useLabAccess()
  const [month, setMonth] = useState(() => startOfMonth(parseISO(today)))
  const [selected, setSelected] = useState(today)
  const [location, setLocation] = useState<LabLocation | "">("")
  const [search, setSearch] = useState("")
  const [openId, setOpenId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [batching, setBatching] = useState(false)
  const query = useDebouncedValue(search)

  const gridStart = startOfWeek(month)
  const gridEnd = endOfWeek(endOfMonth(month))
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd })

  const calendar = useLabCalendar(format(month, "yyyy-MM"))
  const dayOrders = useLabSearch({
    mode: "agenda",
    day: selected,
    query,
    pageSize: 100,
    location: location === "" ? null : location,
  })
  const waiting = useLabSearch({ mode: "waiting", pageSize: 100 })

  const slots = (calendar.data ?? NO_ROWS).filter((slot) => location === "" || slot.location === location)
  const byDay = new Map<string, LabCalendarSlot[]>()
  for (const slot of slots) {
    const key = slot.starts_at.slice(0, 10)
    const list = byDay.get(key)
    if (list === undefined) byDay.set(key, [slot])
    else list.push(slot)
  }
  const daySlots = byDay.get(selected) ?? NO_ROWS
  const orders = dayOrders.data?.data ?? NO_ROWS
  const queue = waiting.data?.data ?? NO_ROWS

  const goToMonth = (next: Date) => {
    setMonth(next)
    setSelected(iso(isSameMonth(next, parseISO(today)) ? parseISO(today) : next))
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <InputGroup className="min-w-0 flex-[1_1_220px]">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Filtrar o dia pelo nome do paciente"
            placeholder="Filtrar por paciente"
            maxLength={MAX_SEARCH_LENGTH}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {search ? (
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs" aria-label="Limpar filtro" onClick={() => setSearch("")}>
                <XIcon />
              </InputGroupButton>
            </InputGroupAddon>
          ) : null}
        </InputGroup>

        <div className="w-full sm:w-56">
          <NativeSelect
            aria-label="Filtrar pelo local"
            className="w-full"
            value={location}
            onChange={(event) => setLocation(event.target.value as LabLocation | "")}
          >
            <option value="">Todos os locais</option>
            {(Object.keys(LAB_LOCATION_LABEL) as LabLocation[]).map((value) => (
              <option key={value} value={value}>
                {LAB_LOCATION_LABEL[value]}
              </option>
            ))}
          </NativeSelect>
        </div>

        {canConfig ? (
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setBatching(true)}>
              <RowsIcon data-icon="inline-start" />
              Em lote
            </Button>
            <Button onClick={() => setCreating(true)}>
              <PlusIcon data-icon="inline-start" />
              Novo horário
            </Button>
          </div>
        ) : null}
      </div>

      {calendar.error === null ? null : (
        <Alert variant="destructive">
          <AlertTitle>Não foi possível carregar a agenda</AlertTitle>
          <AlertDescription>{calendar.error.message}</AlertDescription>
        </Alert>
      )}

      <div className="grid items-start gap-6 *:min-w-0 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">{monthTitle(month)}</CardTitle>
            <CardAction className="flex items-center gap-1">
              <Button variant="outline" size="sm" onClick={() => goToMonth(startOfMonth(parseISO(today)))}>
                Hoje
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Mês anterior"
                onClick={() => goToMonth(addMonths(month, -1))}
              >
                <ChevronLeftIcon />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Próximo mês"
                onClick={() => goToMonth(addMonths(month, 1))}
              >
                <ChevronRightIcon />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground">
              {WEEKDAYS.map((weekday) => (
                <span key={weekday}>{weekday}</span>
              ))}
            </div>

            {calendar.isPending ? (
              <Skeleton className="h-80 w-full" />
            ) : (
              <div className="grid grid-cols-7 gap-1">
                {days.map((day) => {
                  const key = iso(day)
                  const list = byDay.get(key) ?? NO_ROWS
                  const kinds = [...new Set(list.map(kindOf))]
                  const booked = list.reduce((sum, slot) => sum + slot._count.orders, 0)
                  // Horário bloqueado não oferece vaga; encaixe deixa as ocupadas acima do total.
                  const capacity = list.reduce((sum, slot) => sum + (slot.blocked ? 0 : slot.capacity), 0)
                  const visit = list.some((slot) => slot.location === "DOMICILIO" && slot._count.orders > 0)
                  const isSelected = key === selected
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`${format(day, "dd 'de' MMMM", { locale: ptBR })}${key === today ? ", hoje" : ""}${list.length === 0 ? "" : `, ${list.length} ${list.length === 1 ? "horário" : "horários"}, ${booked} ${booked === 1 ? "ficha" : "fichas"}, ${capacity} ${capacity === 1 ? "vaga" : "vagas"}`}`}
                      onClick={() => (isSameMonth(day, month) ? setSelected(key) : goToMonth(startOfMonth(day)))}
                      className={cn(
                        "flex min-h-16 flex-col items-start gap-1 rounded-lg border p-1.5 text-left transition-colors hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                        !isSameMonth(day, month) && "text-muted-foreground/60",
                        key === today && "border-primary",
                        isSelected && "bg-muted ring-2 ring-primary/40"
                      )}
                    >
                      <span className="flex w-full items-center justify-between gap-1">
                        <span className={cn("text-sm tabular-nums", key === today && "font-bold")}>
                          {format(day, "d")}
                        </span>
                        {key === today ? <span className="text-[0.6875rem] font-semibold text-info">Hoje</span> : null}
                      </span>
                      {list.length === 0 ? null : (
                        <span className="mt-auto flex items-center gap-1 self-end">
                          {visit ? <HouseIcon className="size-3 text-muted-foreground" aria-hidden /> : null}
                          <span className="flex gap-0.5" aria-hidden>
                            {kinds.map((value) => (
                              <span key={value} className={cn("size-1.5 rounded-full", DAY_DOT[value])} />
                            ))}
                          </span>
                          {capacity === 0 && booked === 0 ? null : (
                            <span className="text-[0.6875rem] font-medium tabular-nums">
                              {booked}/{capacity}
                            </span>
                          )}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )}

            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {(Object.keys(DAY_DOT) as DayKind[]).map((value) => (
                <li key={value} className="flex items-center gap-1.5">
                  <span className={cn("size-2 rounded-full", DAY_DOT[value])} aria-hidden />
                  {DAY_KIND_LABEL[value]}
                </li>
              ))}
              <li className="flex items-center gap-1.5">
                <HouseIcon className="size-3" aria-hidden />
                Visita domiciliar
              </li>
            </ul>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                {selected === today ? "Hoje" : formatDayLab(selected)}
                <Badge variant="outline" className="tabular-nums">
                  {orders.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col">
                <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
                  <ClockIcon className="size-4 text-muted-foreground" aria-hidden />
                  Horários e vagas ({daySlots.length})
                </h3>
                {daySlots.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum horário aberto para esta data.</p>
                ) : (
                  <div className="max-h-56 overflow-y-auto">
                    {daySlots.map((slot) => (
                      <SlotLine key={slot.id} slot={slot} />
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <ClipboardListIcon className="size-4 text-muted-foreground" aria-hidden />
                  Fichas agendadas
                </h3>
                {dayOrders.error === null ? null : (
                  <Alert variant="destructive">
                    <AlertTitle>Não foi possível carregar as fichas</AlertTitle>
                    <AlertDescription>{dayOrders.error.message}</AlertDescription>
                  </Alert>
                )}
                {dayOrders.isPending ? (
                  <Skeleton className="h-16 w-full" />
                ) : orders.length === 0 ? (
                  <Empty className="py-8">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <CalendarOffIcon />
                      </EmptyMedia>
                      <EmptyTitle>Nenhuma ficha neste dia</EmptyTitle>
                      <EmptyDescription>Agende pela ficha do paciente, na página Fichas.</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {orders.map((item) => (
                      <OrderRow key={item.id} item={item} onOpen={() => setOpenId(item.id)} />
                    ))}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <TriangleAlertIcon className="size-4 text-warning" aria-hidden />
                Aguardando agendamento
                <Badge variant={queue.length > 0 ? "warning" : "outline"} className="tabular-nums">
                  {waiting.data?.pagination.total ?? queue.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {waiting.isPending ? (
                <Skeleton className="h-16 w-full" />
              ) : queue.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma ficha aguardando horário.</p>
              ) : (
                <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto">
                  {queue.map((item) => (
                    <OrderRow key={item.id} waiting item={item} onOpen={() => setOpenId(item.id)} />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <OrderDetailsDialog orderId={openId} onOpenChange={(open) => (open ? null : setOpenId(null))} />
      <NewSlotDialog open={creating} onOpenChange={setCreating} />
      <BatchDialog open={batching} onOpenChange={setBatching} />
    </div>
  )
}
