import {
  ACTIVITY_ACTION_LIST,
  ACTIVITY_ACTION_META,
  ACTIVITY_AREA_LABEL,
  isActivityAction,
  type ActivityArea,
} from "@/lib/activity"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

/** Valor de "sem filtro". */
export const ACTIVITY_ALL = "__all__"

const AREAS = Object.keys(ACTIVITY_AREA_LABEL) as ActivityArea[]

function actionLabel(action: string) {
  if (action === ACTIVITY_ALL) {
    return "Todas as ações"
  }
  if (!isActivityAction(action)) {
    return action
  }
  const { label, area } = ACTIVITY_ACTION_META[action]
  return area === "suporte" ? `${label} (suporte)` : label
}

/**
 * Filtro por ação, agrupado por área (ordem de `ACTIVITY_ACTION_META`). `personal` mostra só o que o próprio
 * usuário faz — sem a área "Suporte da plataforma", que `GET /profile/activity` nunca devolve. `area` limita a
 * lista ao módulo escolhido na auditoria.
 */
export function ActivityActionSelect({
  value,
  onValueChange,
  personal = false,
  area: onlyArea,
}: {
  value: string
  onValueChange: (value: string | null) => void
  personal?: boolean
  /** Lista só as ações deste módulo. */
  area?: ActivityArea
}) {
  const groups = AREAS.filter(
    (area) => !(personal && area === "suporte") && (onlyArea === undefined || area === onlyArea)
  ).map((area) => ({
    area,
    actions: ACTIVITY_ACTION_LIST.filter((action) => ACTIVITY_ACTION_META[action].area === area),
  }))

  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger aria-label="Ação" className="w-full sm:w-64">
        <SelectValue>{(current: string) => actionLabel(current)}</SelectValue>
      </SelectTrigger>
      {/* Sempre abaixo do campo: não cobre o gatilho nem vira para cima; a lista rola se faltar espaço. */}
      <SelectContent alignItemWithTrigger={false} collisionAvoidance={{ side: "none" }}>
        <SelectGroup>
          <SelectItem value={ACTIVITY_ALL}>Todas as ações</SelectItem>
        </SelectGroup>
        {groups.map(({ area, actions }) => (
          <SelectGroup key={area}>
            <SelectLabel>{ACTIVITY_AREA_LABEL[area]}</SelectLabel>
            {actions.map((item) => (
              <SelectItem key={item} value={item}>
                {ACTIVITY_ACTION_META[item].label}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  )
}
