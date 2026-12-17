import { useRef, type ReactNode } from "react"
import { ChevronDownIcon, MinusIcon, PlusIcon } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectItem, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select"

export function LabSelect({
  label,
  items,
  value,
  change,
  name,
  placeholder,
  disabled,
  compact = false,
}: {
  label: string
  items: { value: string; label: string }[]
  value: string
  change: (value: string) => void
  name?: string
  placeholder?: string
  disabled?: boolean
  compact?: boolean
}) {
  return (
    <Select
      items={items}
      value={value === "" && placeholder ? null : value}
      onValueChange={(v) => change(v ?? "")}
      name={name}
      disabled={disabled}
    >
      <SelectTrigger
        aria-label={label}
        className={
          (compact ? "w-auto max-w-full " : "w-full min-w-0 ") + "rounded-xl bg-background data-[size=default]:h-9"
        }
      >
        <SelectValue className="truncate" placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="rounded-xl p-1 shadow-lg ring-1 ring-border">
        {items.map((i) => (
          <SelectItem key={i.value} value={i.value} className="rounded-lg py-2">
            {i.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function Quantity({
  name,
  label,
  min = 1,
  max,
  initial,
}: {
  name: string
  label: string
  min?: number
  max?: number
  initial?: number
}) {
  const ref = useRef<HTMLInputElement>(null)
  function step(delta: number) {
    const input = ref.current
    if (!input) return
    if (input.value === "") input.value = String(min)
    else if (delta > 0) input.stepUp()
    else input.stepDown()
    input.focus()
  }
  return (
    <div className="grid gap-1.5">
      <label htmlFor={"quantity-" + name}>{label}</label>
      <div className="flex h-9 min-w-0 items-center rounded-xl border bg-background p-1 focus-within:ring-2 focus-within:ring-ring/40">
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className="rounded-lg bg-muted"
          aria-label={"Diminuir " + label.toLowerCase()}
          onClick={() => step(-1)}
        >
          <MinusIcon />
        </Button>
        <Input
          id={"quantity-" + name}
          ref={ref}
          className="min-w-0 flex-1 [appearance:textfield] appearance-none border-0 bg-transparent text-center tabular-nums shadow-none focus-visible:ring-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          inputMode="numeric"
          name={name}
          type="number"
          required
          min={min}
          max={max}
          defaultValue={initial}
        />
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className="rounded-lg bg-muted"
          aria-label={"Aumentar " + label.toLowerCase()}
          onClick={() => step(1)}
        >
          <PlusIcon />
        </Button>
      </div>
    </div>
  )
}
export function PanelTitle({ children, icon }: { children: ReactNode; icon: ReactNode }) {
  return (
    <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl border bg-background px-3 py-2.5 text-sm font-medium transition-colors hover:bg-muted/50 [&::-webkit-details-marker]:hidden">
      <span className="text-muted-foreground [&_svg]:size-4">{icon}</span>
      <span className="flex-1">{children}</span>
      <ChevronDownIcon className="size-4 text-muted-foreground group-open/panel:rotate-180 motion-safe:transition-transform motion-safe:duration-200" />
    </summary>
  )
}
