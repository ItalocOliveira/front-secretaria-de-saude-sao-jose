import { ACTIVITY_AREA_LABEL, type ActivityArea } from "@/lib/activity"
import { ACTIVITY_ALL } from "@/components/audit/activity-action-select"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const AREAS = Object.keys(ACTIVITY_AREA_LABEL) as ActivityArea[]

const areaLabel = (value: string) =>
  value === ACTIVITY_ALL ? "Todos os módulos" : ACTIVITY_AREA_LABEL[value as ActivityArea]

/** Filtro por módulo da auditoria (`area` de `GET /activity-logs`). */
export function ActivityAreaSelect({
  value,
  onValueChange,
}: {
  value: string
  onValueChange: (value: string | null) => void
}) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger aria-label="Módulo" className="w-full sm:w-56">
        <SelectValue>{areaLabel}</SelectValue>
      </SelectTrigger>
      {/* Sempre abaixo do campo: não cobre o gatilho nem vira para cima; a lista rola se faltar espaço. */}
      <SelectContent alignItemWithTrigger={false} collisionAvoidance={{ side: "none" }}>
        <SelectGroup>
          <SelectItem value={ACTIVITY_ALL}>{areaLabel(ACTIVITY_ALL)}</SelectItem>
          {AREAS.map((area) => (
            <SelectItem key={area} value={area}>
              {ACTIVITY_AREA_LABEL[area]}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
