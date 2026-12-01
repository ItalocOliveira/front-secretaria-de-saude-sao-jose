import { lazy, Suspense } from "react"
import type { DateRange } from "react-day-picker"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { CalendarIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"

// `react-day-picker` é pesado e só é necessário quando o popover abre.
const Calendar = lazy(() => import("@/components/ui/calendar").then((module) => ({ default: module.Calendar })))

function formatRange(range: DateRange | undefined, placeholder: string) {
  if (!range?.from) {
    return placeholder
  }

  const from = format(range.from, "dd/MM/yyyy", { locale: ptBR })

  if (!range.to) {
    return `A partir de ${from}`
  }

  return `${from} até ${format(range.to, "dd/MM/yyyy", { locale: ptBR })}`
}

export function DateRangePicker({
  id,
  value,
  onValueChange,
  maxDays,
  placeholder = "Selecione o período",
}: {
  id?: string
  value: DateRange | undefined
  onValueChange: (range: DateRange | undefined) => void
  /** Maior período aceito, contando o primeiro e o último dia. Escolher além disso recomeça a seleção. */
  maxDays?: number
  /** Texto sem período escolhido. */
  placeholder?: string
}) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button id={id} variant="outline" className="w-full justify-between font-normal">
            <span className="truncate">{formatRange(value, placeholder)}</span>
            <CalendarIcon data-icon="inline-end" />
          </Button>
        }
      />
      <PopoverContent align="start" className="w-auto p-0">
        <Suspense fallback={<Skeleton className="h-72 w-64" />}>
          <Calendar
            mode="range"
            locale={ptBR}
            numberOfMonths={1}
            selected={value}
            onSelect={onValueChange}
            // `max` do react-day-picker conta a diferença entre as datas, não os dias incluídos.
            max={maxDays === undefined ? undefined : maxDays - 1}
            autoFocus
          />
        </Suspense>
      </PopoverContent>
    </Popover>
  )
}
