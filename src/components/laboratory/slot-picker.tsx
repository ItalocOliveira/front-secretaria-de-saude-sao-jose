import { useState } from "react"

import type { LabSlot } from "@/api/laboratory"
import { formatDayWithWeekday } from "@/lib/laboratory"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { NativeSelect } from "@/components/ui/native-select"

/**
 * Escolha de horário em dois passos: primeiro o dia (com o dia da semana), depois o horário daquele dia em botões.
 * Horário lotado fica desabilitado, a não ser que `allowFull` (agendamento da ficha, onde ele vira encaixe).
 */
export function SlotPicker({
  id,
  slots,
  value,
  onChange,
  allowFull = false,
}: {
  id: string
  slots: LabSlot[]
  /** Id do horário escolhido, ou `""`. */
  value: string
  onChange: (slotId: string) => void
  allowFull?: boolean
}) {
  const [pickedDay, setPickedDay] = useState("")
  const chosen = slots.find((slot) => slot.id === value)
  const day = chosen?.starts_at.slice(0, 10) ?? pickedDay

  const days = [...new Set(slots.map((slot) => slot.starts_at.slice(0, 10)))].sort()
  const ofDay = slots
    .filter((slot) => slot.starts_at.startsWith(day))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))

  return (
    <div className="flex flex-col gap-2">
      <NativeSelect
        id={id}
        className="w-full"
        aria-label="Dia"
        value={days.includes(day) ? day : ""}
        onChange={(event) => {
          setPickedDay(event.target.value)
          onChange("")
        }}
      >
        <option value="">{days.length === 0 ? "Nenhum dia com horário" : "Escolha o dia…"}</option>
        {days.map((option) => {
          const free = slots.filter((slot) => slot.starts_at.startsWith(option) && slot.remaining > 0).length
          return (
            <option key={option} value={option} disabled={free === 0 && !allowFull}>
              {formatDayWithWeekday(option)} —{" "}
              {free === 0 ? "lotado" : `${free} horário${free === 1 ? "" : "s"} livre${free === 1 ? "" : "s"}`}
            </option>
          )
        })}
      </NativeSelect>

      {day === "" ? null : (
        <div role="group" aria-label="Horários do dia" className="flex flex-wrap gap-2">
          {ofDay.map((slot) => {
            const full = slot.remaining <= 0
            return (
              <Button
                key={slot.id}
                type="button"
                size="sm"
                variant={slot.id === value ? "default" : "outline"}
                aria-pressed={slot.id === value}
                disabled={full && !allowFull}
                className={cn("tabular-nums", full && "text-muted-foreground")}
                onClick={() => onChange(slot.id === value ? "" : slot.id)}
              >
                {slot.starts_at.slice(11)}
                <span className="text-xs font-normal opacity-80">
                  {full ? "lotado" : `${slot.remaining} vaga${slot.remaining === 1 ? "" : "s"}`}
                </span>
              </Button>
            )
          })}
        </div>
      )}
    </div>
  )
}
