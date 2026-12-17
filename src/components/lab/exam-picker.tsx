import { useState } from "react"
import { SearchIcon, ListChecksIcon, CheckCheckIcon, MinusIcon } from "lucide-react"
import { normalizeSearchText } from "@/lib/search"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
type Choice = { id: string; name: string }
export function ExamPicker({
  choices,
  selected,
  change,
  report = false,
}: {
  choices: Choice[]
  selected: string[]
  change: (ids: string[]) => void
  report?: boolean
}) {
  const [query, setQuery] = useState("")
  const [only, setOnly] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const single = report && choices.length === 1
  const matched = single
    ? choices
    : choices.filter(
        (x) =>
          normalizeSearchText(x.name).includes(normalizeSearchText(query.trim())) && (!only || selected.includes(x.id))
      )
  const shown = expanded ? matched : matched.slice(0, 6)
  const all = matched.length > 0 && matched.every((x) => selected.includes(x.id))
  return (
    <fieldset className="grid min-w-0 grid-cols-1 gap-3 rounded-xl border bg-muted/15 p-3">
      <legend className="sr-only">{report ? "Exames deste laudo" : "Exames solicitados"}</legend>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <ListChecksIcon className="size-4 text-primary" />
          {report ? "Exames deste laudo" : "Exames solicitados"}
          <Badge variant="info" aria-live="polite">
            {selected.length} de {choices.length}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {report && matched.length > 0 && !only && (
            <Button
              type="button"
              size="sm"
              variant={all ? "outline" : "default"}
              className="h-9 rounded-full px-4 text-sm font-semibold shadow-sm"
              onClick={() =>
                change(
                  all
                    ? selected.filter((id) => !matched.some((x) => x.id === id))
                    : [...new Set([...selected, ...matched.map((x) => x.id)])]
                )
              }
            >
              {all ? <MinusIcon /> : <CheckCheckIcon />}
              {all ? "Desmarcar" : "Marcar"} {query.trim() ? "resultados" : "todos"}
            </Button>
          )}
          {!single && (
            <div className="relative w-full sm:order-first sm:w-44">
              <SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                className="h-8 bg-background pl-8"
                aria-label="Pesquisar exame"
                placeholder="Pesquisar exame"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setExpanded(false)
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault()
                }}
              />
            </div>
          )}
        </div>
      </div>
      {report && !single && (
        <p className="text-xs text-muted-foreground">
          Marque apenas os exames incluídos neste PDF. Os demais continuarão em aberto.
        </p>
      )}
      <div className={single ? "grid" : "grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3"}>
        {shown.map((x) => {
          const checked = selected.includes(x.id)
          return (
            <label
              key={x.id}
              className="flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 py-2 text-sm wrap-anywhere transition-colors hover:border-primary/50 has-aria-checked:border-primary/50 has-aria-checked:bg-primary/5 has-aria-checked:text-primary"
            >
              <Checkbox
                checked={checked}
                onCheckedChange={(next) => change(next ? [...selected, x.id] : selected.filter((id) => id !== x.id))}
              />
              {x.name}
            </label>
          )
        })}
        {!matched.length && (
          <p className="col-span-full py-2 text-center text-sm text-muted-foreground">
            {choices.length ? "Nenhum exame encontrado." : "Nenhum exame disponível."}
          </p>
        )}
      </div>
      {!single && (
        <div className="flex flex-wrap items-center gap-2 empty:hidden">
          {matched.length > 6 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "Mostrar menos" : "Mostrar mais (" + (matched.length - 6) + ")"}
            </Button>
          )}
          {(!!selected.length || only) && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-pressed={only}
              onClick={() => {
                setQuery("")
                setOnly(!only)
                setExpanded(false)
              }}
            >
              {only ? "Todos os exames" : "Ver marcados (" + selected.length + ")"}
            </Button>
          )}
        </div>
      )}
    </fieldset>
  )
}
