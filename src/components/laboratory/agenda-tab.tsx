import { useState } from "react"
import {
  BanIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleCheckIcon,
  InboxIcon,
  PlusIcon,
  RowsIcon,
} from "lucide-react"

import type { LabCalendarSlot } from "@/api/laboratory"
import { LAB_LOCATION_LABEL, formatDayWithWeekday, nowInFortaleza, type LabLocation } from "@/lib/laboratory"
import {
  useBlockLabSlot,
  useCreateLabSchedule,
  useCreateLabSlot,
  useLabCalendar,
  useReloadOnConflict,
} from "@/hooks/use-laboratory"
import { MutationError } from "@/components/laboratory/mutation-error"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { useLabAccess } from "@/hooks/use-laboratory-access"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { toast } from "@/components/ui/toast"

const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
]

function shiftMonth(month: string, delta: number) {
  const [year, number] = month.split("-").map(Number)
  const date = new Date(Date.UTC(year, number - 1 + delta, 1))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`
}

const monthTitle = (month: string) => {
  const [year, number] = month.split("-").map(Number)
  return `${MONTH_NAMES[number - 1]} de ${year}`
}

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

function SlotRow({ slot }: { slot: LabCalendarSlot }) {
  const block = useBlockLabSlot()
  const { config: canConfig } = useLabAccess()
  const onConflict = useReloadOnConflict()
  const used = slot._count.orders

  return (
    <TableRow>
      <TableCell className="pl-5 tabular-nums">{slot.starts_at.slice(11)}</TableCell>
      <TableCell>{LAB_LOCATION_LABEL[slot.location]}</TableCell>
      <TableCell className="tabular-nums">
        {used} / {slot.capacity}
      </TableCell>
      <TableCell>
        {slot.blocked ? (
          <Badge variant="destructive">Bloqueado</Badge>
        ) : used >= slot.capacity ? (
          <Badge variant="warning">Lotado</Badge>
        ) : (
          <Badge variant="success">Disponível</Badge>
        )}
      </TableCell>
      <TableCell className="pr-5 text-right">
        {canConfig ? (
          <Button
            size="sm"
            variant="ghost"
            disabled={block.isPending}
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
      </TableCell>
    </TableRow>
  )
}

/** Agenda de coleta: horários do mês por dia, criação avulsa ou em lote e bloqueio (só sem pedidos). */
export function LaboratoryAgendaTab() {
  const { config: canConfig } = useLabAccess()
  const [month, setMonth] = useState(() => nowInFortaleza().slice(0, 7))
  const [creating, setCreating] = useState(false)
  const [batching, setBatching] = useState(false)
  const { data, isPending, error } = useLabCalendar(month)

  const days = [...new Set((data ?? []).map((slot) => slot.starts_at.slice(0, 10)))]

  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="pb-3.5">
        <CardTitle className="flex items-center gap-1 text-base font-semibold">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Mês anterior"
            onClick={() => setMonth(shiftMonth(month, -1))}
          >
            <ChevronLeftIcon />
          </Button>
          <span className="min-w-36 text-center capitalize">{monthTitle(month)}</span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Próximo mês"
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            <ChevronRightIcon />
          </Button>
        </CardTitle>
        {canConfig ? (
          <CardAction className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setBatching(true)}>
              <RowsIcon data-icon="inline-start" />
              Em lote
            </Button>
            <Button size="sm" onClick={() => setCreating(true)}>
              <PlusIcon data-icon="inline-start" />
              Novo horário
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>

      <CardContent className="px-0">
        {error === null ? null : (
          <div className="p-4">
            <Alert variant="destructive">
              <AlertTitle>Não foi possível carregar a agenda</AlertTitle>
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          </div>
        )}
        {isPending ? <Skeleton className="m-4 h-32" /> : null}
        {!isPending && days.length === 0 ? (
          <Empty className="py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <InboxIcon />
              </EmptyMedia>
              <EmptyTitle>Nenhum horário neste mês</EmptyTitle>
              <EmptyDescription>Crie um horário avulso ou vários de uma vez, em lote.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : null}

        {days.map((day) => (
          <div key={day} className="border-t first:border-t-0">
            <h3 className="bg-muted/50 px-5 py-2 text-sm font-medium tabular-nums">{formatDayWithWeekday(day)}</h3>
            <Table>
              <TableHeader className="sr-only">
                <TableRow>
                  <TableHead>Horário</TableHead>
                  <TableHead>Local</TableHead>
                  <TableHead>Ocupação</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead>Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data ?? [])
                  .filter((slot) => slot.starts_at.startsWith(day))
                  .map((slot) => (
                    <SlotRow key={slot.id} slot={slot} />
                  ))}
              </TableBody>
            </Table>
          </div>
        ))}
      </CardContent>

      <NewSlotDialog open={creating} onOpenChange={setCreating} />
      <BatchDialog open={batching} onOpenChange={setBatching} />
    </Card>
  )
}
