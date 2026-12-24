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
import { CalendarOffIcon, ChevronLeftIcon, ChevronRightIcon, SearchIcon, XIcon } from "lucide-react"

import { MAX_SEARCH_LENGTH } from "@/api/pagination"
import type { ReturnSide, ReturnStatus, ReturnSummary } from "@/api/returns"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useReturns } from "@/hooks/use-returns"
import { dayInFortaleza, formatProntuarioInstant, todayInFortaleza } from "@/lib/prontuario"
import { RETURN_STATUS_BADGE, RETURN_STATUS_LABEL, formatReturnDay, returnPlace, suggestedPeriod } from "@/lib/returns"
import { cn } from "@/lib/utils"
import { ErrorAlert } from "@/components/prontuario/shared"
import { ReturnDetailDialog } from "@/components/returns/return-detail-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Skeleton } from "@/components/ui/skeleton"

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
const NO_ITEMS: ReturnSummary[] = []

/** Só quem tem horário entra no calendário; `AGUARDANDO_CONTATO` se busca na lista de Retornos. */
const DAY_STATUSES = ["AGENDADO", "REALIZADO", "AUSENTE", "CANCELADO"] as const satisfies readonly ReturnStatus[]
type DayStatus = (typeof DAY_STATUSES)[number]

const DAY_DOT: Record<ReturnStatus, string> = {
  AGUARDANDO_CONTATO: "bg-warning",
  AGENDADO: "bg-info",
  REALIZADO: "bg-success",
  AUSENTE: "bg-destructive",
  CANCELADO: "bg-muted-foreground",
}

/** "Dezembro de 2026" — só a inicial maiúscula (o `capitalize` do CSS poria "De" também). */
function monthTitle(date: Date) {
  const text = format(date, "MMMM 'de' yyyy", { locale: ptBR })
  return text.charAt(0).toUpperCase() + text.slice(1)
}

const iso = (date: Date) => format(date, "yyyy-MM-dd")

function ReturnRow({ item, side, onOpen }: { item: ReturnSummary; side: ReturnSide; onOpen: () => void }) {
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
            {side === "MEDICO" ? returnPlace(item) : item.doctorName}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[0.8125rem] text-muted-foreground tabular-nums">
            {item.scheduledAt === null ? suggestedPeriod(item) : formatProntuarioInstant(item.scheduledAt)}
          </span>
          <Badge variant={RETURN_STATUS_BADGE[item.status]}>{RETURN_STATUS_LABEL[item.status]}</Badge>
        </div>
      </button>
    </li>
  )
}

/**
 * Calendário dos retornos, no mesmo desenho das agendas do laboratório e da vacinação: mês (cada dia mostra a
 * situação dos retornos e quantos são) e retornos do dia selecionado.
 */
export function ReturnCalendar({ side }: { side: ReturnSide }) {
  const today = todayInFortaleza()
  const [month, setMonth] = useState(() => startOfMonth(parseISO(today)))
  const [selected, setSelected] = useState(today)
  const [status, setStatus] = useState<DayStatus | "">("")
  const [search, setSearch] = useState("")
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null)
  const query = useDebouncedValue(search.trim()) || undefined

  const gridStart = startOfWeek(month)
  const gridEnd = endOfWeek(endOfMonth(month))
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd })

  const monthly = useReturns(side, {
    from: iso(gridStart),
    to: iso(gridEnd),
    search: query,
    status: status || undefined,
    pageSize: 100,
  })

  const byDay = new Map<string, ReturnSummary[]>()
  for (const item of monthly.data?.data ?? NO_ITEMS) {
    if (item.scheduledAt === null) continue
    const key = dayInFortaleza(item.scheduledAt)
    const list = byDay.get(key)
    if (list === undefined) byDay.set(key, [item])
    else list.push(item)
  }
  const dayItems = [...(byDay.get(selected) ?? NO_ITEMS)].sort((a, b) =>
    (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? "")
  )

  const goToMonth = (next: Date) => {
    setMonth(next)
    setSelected(iso(isSameMonth(next, parseISO(today)) ? parseISO(today) : next))
  }
  const open = (item: ReturnSummary) => setTarget({ id: item.id, name: item.patient.name })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <InputGroup className="min-w-0 flex-[1_1_220px]">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Filtrar os retornos pelo nome do paciente"
            placeholder="Filtrar por paciente"
            autoComplete="off"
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
            aria-label="Filtrar pela situação"
            className="w-full"
            value={status}
            onChange={(event) => setStatus(event.target.value as DayStatus | "")}
          >
            <NativeSelectOption value="">Todas as situações</NativeSelectOption>
            {DAY_STATUSES.map((value) => (
              <NativeSelectOption key={value} value={value}>
                {RETURN_STATUS_LABEL[value]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>

      <ErrorAlert error={monthly.error} title="Não foi possível carregar os retornos" />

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

            {monthly.isPending ? (
              <Skeleton className="h-80 w-full" />
            ) : (
              <div className="grid grid-cols-7 gap-1">
                {days.map((day) => {
                  const key = iso(day)
                  const list = byDay.get(key) ?? NO_ITEMS
                  const statuses = [...new Set(list.map((item) => item.status))]
                  const isSelected = key === selected
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`${format(day, "dd 'de' MMMM", { locale: ptBR })}${key === today ? ", hoje" : ""}${list.length === 0 ? "" : `, ${list.length} ${list.length === 1 ? "retorno" : "retornos"}`}`}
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
                          <span className="flex gap-0.5" aria-hidden>
                            {statuses.map((value) => (
                              <span key={value} className={cn("size-1.5 rounded-full", DAY_DOT[value])} />
                            ))}
                          </span>
                          <span className="text-[0.6875rem] font-medium tabular-nums">{list.length}</span>
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )}

            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {DAY_STATUSES.map((value) => (
                <li key={value} className="flex items-center gap-1.5">
                  <span className={cn("size-2 rounded-full", DAY_DOT[value])} aria-hidden />
                  {RETURN_STATUS_LABEL[value]}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                {selected === today ? "Hoje" : formatReturnDay(selected)}
                <Badge variant="outline" className="tabular-nums">
                  {dayItems.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {monthly.isPending ? (
                <Skeleton className="h-16 w-full" />
              ) : dayItems.length === 0 ? (
                <Empty className="py-8">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <CalendarOffIcon />
                    </EmptyMedia>
                    <EmptyTitle>Nenhum retorno neste dia</EmptyTitle>
                    <EmptyDescription>Os retornos aparecem aqui depois de ter horário marcado.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <ul className="flex flex-col gap-2">
                  {dayItems.map((item) => (
                    <ReturnRow key={item.id} item={item} side={side} onOpen={() => open(item)} />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ReturnDetailDialog target={target} side={side} onClose={() => setTarget(null)} />
    </div>
  )
}
