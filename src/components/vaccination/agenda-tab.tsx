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
import { CalendarOffIcon, ChevronLeftIcon, ChevronRightIcon, SearchIcon, TriangleAlertIcon, XIcon } from "lucide-react"

import type { AgendaItem } from "@/api/vaccination"
import { ALL } from "@/lib/apac-filters"
import { MAX_SEARCH_LENGTH } from "@/api/pagination"
import { matchesSearch, normalizeSearchText } from "@/lib/search"
import {
  DOSE_SITUATION_LABEL,
  AGENDA_SITUATION_LIST,
  DOSE_SITUATION_LIST,
  formatDay,
  todayInFortaleza,
  type DoseSituation,
} from "@/lib/vaccination"
import { cn } from "@/lib/utils"
import { useAgenda, useProfessionals } from "@/hooks/use-vaccination"
import { ChildDetailsDialog } from "@/components/vaccination/child-details-dialog"
import { DoseSituationBadge } from "@/components/vaccination/dose-situation-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
const NO_ITEMS: AgendaItem[] = []
/** A API aceita até 366 dias por consulta. */
const DAY_DOT: Record<DoseSituation, string> = {
  APLICADA: "bg-success",
  AGUARDANDO_AGENDAMENTO: "bg-muted-foreground",
  ATRASADA: "bg-destructive",
  PENDENTE: "bg-warning",
}

/** "Dezembro de 2026" — só a inicial maiúscula (o `capitalize` do CSS poria "De" também). */
function monthTitle(date: Date) {
  const text = format(date, "MMMM 'de' yyyy", { locale: ptBR })
  return text.charAt(0).toUpperCase() + text.slice(1)
}

const iso = (date: Date) => format(date, "yyyy-MM-dd")

function AgendaRow({ item, onOpen, showDate = false }: { item: AgendaItem; onOpen: () => void; showDate?: boolean }) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border px-3 py-2.5 text-left transition-colors hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium">{item.childName}</span>
          <span className="truncate text-[0.8125rem] text-muted-foreground">
            {item.vaccine} · {item.doseLabel}
            {item.professional === null ? "" : ` · ${item.professional.name}`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[0.8125rem] text-muted-foreground tabular-nums">
            {showDate ? formatDay(item.scheduledDate) : null}
            {showDate && item.scheduledTime !== null ? " · " : null}
            {item.scheduledTime ?? (showDate ? null : "Sem horário")}
          </span>
          <DoseSituationBadge situation={item.situation} />
        </div>
      </button>
    </li>
  )
}

/**
 * Aba "Agenda": calendário mensal (cada dia mostra a situação das doses previstas), lista do dia
 * selecionado e seção de atrasadas. Filtros por profissional e situação vão na API; o filtro por
 * criança é por nome, sobre o período já carregado. Clicar numa dose abre o acompanhamento, onde se
 * agenda, reagenda e aplica.
 */
export function AgendaTab() {
  const today = todayInFortaleza()
  const [month, setMonth] = useState(() => startOfMonth(parseISO(today)))
  const [selected, setSelected] = useState(today)
  const [professionalId, setProfessionalId] = useState<string>(ALL)
  const [situation, setSituation] = useState<DoseSituation | typeof ALL>(ALL)
  const [childSearch, setChildSearch] = useState("")
  const [openChildId, setOpenChildId] = useState<string | null>(null)

  const gridStart = startOfWeek(month)
  const gridEnd = endOfWeek(endOfMonth(month))
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd })

  const filters = {
    professionalId: professionalId === ALL ? undefined : professionalId,
    situation: situation === ALL ? undefined : situation,
  }

  const agenda = useAgenda({ from: iso(gridStart), to: iso(gridEnd), ...filters })
  // Sem período a API devolve todas as atrasadas, de qualquer data. Atrasada não tem profissional
  // (só dose aplicada tem), então o filtro por profissional não vale aqui.
  const overdue = useAgenda({ situation: "ATRASADA" })
  const professionals = useProfessionals({ pageSize: 100 })

  const matchesChild = (item: AgendaItem) =>
    childSearch === "" || matchesSearch(normalizeSearchText(item.childName), childSearch)
  const items = (agenda.data ?? NO_ITEMS).filter(matchesChild)
  const overdueItems = (overdue.data ?? NO_ITEMS).filter(matchesChild)

  const byDay = new Map<string, AgendaItem[]>()
  for (const item of items) {
    const list = byDay.get(item.scheduledDate)
    if (list === undefined) byDay.set(item.scheduledDate, [item])
    else list.push(item)
  }
  const dayItems = byDay.get(selected) ?? NO_ITEMS

  const professionalLabel = (id: string) =>
    professionals.data?.data.find((professional) => professional.id === id)?.name ?? "Profissional"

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
            aria-label="Filtrar a agenda pelo nome da criança"
            placeholder="Filtrar por criança"
            maxLength={MAX_SEARCH_LENGTH}
            value={childSearch}
            onChange={(event) => setChildSearch(event.target.value)}
          />
          {childSearch ? (
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs" aria-label="Limpar filtro" onClick={() => setChildSearch("")}>
                <XIcon />
              </InputGroupButton>
            </InputGroupAddon>
          ) : null}
        </InputGroup>

        <div className="w-full sm:w-56">
          <Select value={professionalId} onValueChange={(value: string | null) => setProfessionalId(value ?? ALL)}>
            <SelectTrigger aria-label="Filtrar por profissional" className="w-full">
              <SelectValue>
                {(value: string | null) =>
                  value === null || value === ALL ? "Todos os profissionais" : professionalLabel(value)
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL}>Todos os profissionais</SelectItem>
                {(professionals.data?.data ?? []).map((professional) => (
                  <SelectItem key={professional.id} value={professional.id}>
                    {professional.active ? professional.name : `${professional.name} (desativado)`}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="w-full sm:w-56">
          <Select
            value={situation}
            onValueChange={(value: string | null) => setSituation((value ?? ALL) as DoseSituation | typeof ALL)}
          >
            <SelectTrigger aria-label="Filtrar por situação" className="w-full">
              <SelectValue>
                {(value: string | null) =>
                  value === null || value === ALL ? "Todas as situações" : DOSE_SITUATION_LABEL[value as DoseSituation]
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL}>Todas as situações</SelectItem>
                {AGENDA_SITUATION_LIST.map((value) => (
                  <SelectItem key={value} value={value}>
                    {DOSE_SITUATION_LABEL[value]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      {agenda.error === null ? null : (
        <Alert variant="destructive">
          <AlertTitle>Não foi possível carregar a agenda</AlertTitle>
          <AlertDescription>{agenda.error.message}</AlertDescription>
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

            {agenda.isPending ? (
              <Skeleton className="h-80 w-full" />
            ) : (
              <div className="grid grid-cols-7 gap-1">
                {days.map((day) => {
                  const key = iso(day)
                  const list = byDay.get(key) ?? NO_ITEMS
                  const situations = [...new Set(list.map((item) => item.situation))]
                  const isSelected = key === selected
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`${format(day, "dd 'de' MMMM", { locale: ptBR })}${list.length === 0 ? "" : `, ${list.length} ${list.length === 1 ? "dose" : "doses"}`}`}
                      onClick={() => setSelected(key)}
                      className={cn(
                        "flex min-h-16 flex-col items-start gap-1 rounded-lg border p-1.5 text-left transition-colors hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                        !isSameMonth(day, month) && "text-muted-foreground/60",
                        key === today && "border-primary",
                        isSelected && "bg-muted ring-2 ring-primary/40"
                      )}
                    >
                      <span className={cn("text-sm tabular-nums", key === today && "font-bold")}>
                        {format(day, "d")}
                      </span>
                      {list.length === 0 ? null : (
                        <span className="flex items-center gap-1">
                          <span className="flex gap-0.5" aria-hidden>
                            {situations.map((value) => (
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
              {DOSE_SITUATION_LIST.map((value) => (
                <li key={value} className="flex items-center gap-1.5">
                  <span className={cn("size-2 rounded-full", DAY_DOT[value])} aria-hidden />
                  {DOSE_SITUATION_LABEL[value]}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                {selected === today ? "Hoje" : formatDay(selected)}
                <Badge variant="outline" className="tabular-nums">
                  {dayItems.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {dayItems.length === 0 ? (
                <Empty className="py-8">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <CalendarOffIcon />
                    </EmptyMedia>
                    <EmptyTitle>Nenhuma dose neste dia</EmptyTitle>
                    <EmptyDescription>Agende pela ficha da criança, na aba Crianças.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <ul className="flex flex-col gap-2">
                  {dayItems.map((item) => (
                    <AgendaRow key={item.doseId} item={item} onOpen={() => setOpenChildId(item.childId)} />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <TriangleAlertIcon className="size-4 text-destructive" aria-hidden />
                Atrasadas
                <Badge variant={overdueItems.length > 0 ? "destructive" : "outline"} className="tabular-nums">
                  {overdueItems.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {overdue.isPending ? (
                <Skeleton className="h-16 w-full" />
              ) : overdueItems.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma dose atrasada.</p>
              ) : (
                <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto">
                  {overdueItems.map((item) => (
                    <AgendaRow key={item.doseId} showDate item={item} onOpen={() => setOpenChildId(item.childId)} />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ChildDetailsDialog childId={openChildId} onOpenChange={(open) => (open ? null : setOpenChildId(null))} />
    </div>
  )
}
