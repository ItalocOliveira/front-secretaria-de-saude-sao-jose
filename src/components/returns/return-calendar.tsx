import { lazy, Suspense, useState } from "react"
import { ptBR } from "date-fns/locale"
import { format } from "date-fns"

import type { ReturnSide } from "@/api/returns"
import { useReturns } from "@/hooks/use-returns"
import { dayInFortaleza, todayInFortaleza } from "@/lib/prontuario"
import { formatReturnDay } from "@/lib/returns"
import { ErrorAlert } from "@/components/prontuario/shared"
import { ReturnList } from "@/components/returns/return-list"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

const Calendar = lazy(() => import("@/components/ui/calendar").then((module) => ({ default: module.Calendar })))

const toDay = (date: Date) => format(date, "yyyy-MM-dd")
/** Meio-dia local: o dia não muda com o fuso do navegador. */
const toDate = (day: string) => new Date(`${day}T12:00:00`)

/** Calendário do mês, com os dias que têm horário confirmado destacados, e a agenda do dia escolhido. */
export function ReturnCalendar({ side }: { side: ReturnSide }) {
  const [day, setDay] = useState(todayInFortaleza)
  const [month, setMonth] = useState(() => toDate(todayInFortaleza()))
  const monthly = useReturns(side, {
    from: toDay(new Date(month.getFullYear(), month.getMonth(), 1)),
    to: toDay(new Date(month.getFullYear(), month.getMonth() + 1, 0)),
    pageSize: 100,
  })
  const busy = (monthly.data?.data ?? []).flatMap((item) =>
    item.scheduledAt === null || item.status === "CANCELADO" ? [] : [toDate(dayInFortaleza(item.scheduledAt))]
  )

  return (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
      <Card className="self-start">
        <CardContent className="flex flex-col gap-2">
          <Suspense fallback={<Skeleton className="h-72 w-64" />}>
            <Calendar
              mode="single"
              required
              locale={ptBR}
              month={month}
              onMonthChange={setMonth}
              selected={toDate(day)}
              onSelect={(date) => setDay(toDay(date))}
              modifiers={{ busy }}
              modifiersClassNames={{ busy: "font-bold underline underline-offset-4" }}
            />
          </Suspense>
          <p className="text-sm text-muted-foreground">Dias sublinhados têm retorno marcado.</p>
          <ErrorAlert error={monthly.error} title="Não foi possível carregar o mês" />
        </CardContent>
      </Card>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <h2 className="text-lg font-semibold">Agenda de {formatReturnDay(day)}</h2>
        <ReturnList key={day} side={side} day={day} />
      </div>
    </div>
  )
}
