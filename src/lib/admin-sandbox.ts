/**
 * Modo de teste de usuários, auditoria, ACS, unidades e ações do suporte. Nada vai para a API; CPF e senha digitados
 * no cadastro de usuário são descartados, nunca gravados.
 */
import type { ActivityLogDto, ActivityLogUser } from "@/api/activity-logs"
import type { RequestOptions } from "@/api/client"
import type { HealthAgentDto, CatalogItemDto } from "@/api/catalog"
import type { SupportActivityDto } from "@/api/notifications"
import type { UserDto } from "@/api/users"
import { ACTIVITY_ACTION, ACTIVITY_ACTION_META } from "@/lib/activity"
import { APAC_ACS_LABEL, type UserRole } from "@/lib/apac"
import { stripAccents } from "@/lib/names"
import {
  createSandboxStore,
  currentClaims,
  daysAgo,
  fail,
  normalize,
  nowIso,
  paginate,
  text,
} from "@/lib/sandbox-store"

type Store = { users: UserDto[]; logs: ActivityLogDto[]; agents: HealthAgentDto[]; units: CatalogItemDto[] }

const catalogItem = (code: string, name: string): CatalogItemDto => ({
  id: code,
  code,
  name,
  active: true,
  created_at: daysAgo(90),
  updated_at: daysAgo(90),
})

function me(): ActivityLogUser {
  return { id: currentClaims()?.id ?? "tester", name: "Tester (modo de teste)", role: "TESTER" }
}

function buildSeed(): Store {
  const user = (index: number, name: string, role: UserRole): UserDto => ({
    id: `usuario-exemplo-${index}`,
    name,
    role,
    created_at: daysAgo(60 - index),
    updated_at: daysAgo(60 - index),
  })
  const users = [
    { ...me(), created_at: daysAgo(30), updated_at: daysAgo(30) },
    user(1, "ANA DIRETORA (EXEMPLO)", "DIRETOR"),
    user(2, "BRUNO REGULADOR (EXEMPLO)", "REGULADOR"),
    user(3, "CARLA RECEPCAO (EXEMPLO)", "RECEPCIONISTA"),
    user(4, "DANIEL MEDICO (EXEMPLO)", "MEDICO"),
    user(5, "ELAINE BIOQUIMICA (EXEMPLO)", "BIOQUIMICO"),
  ]
  const log = (days: number, action: string, author: UserDto): ActivityLogDto => ({
    id: crypto.randomUUID(),
    action,
    created_at: daysAgo(days),
    target_id: null,
    details: null,
    user: { id: author.id, name: author.name, role: author.role },
  })
  const units = [catalogItem("UBS_CENTRO", "UBS Centro"), catalogItem("UBS_RURAL", "UBS Zona Rural")]
  return {
    users,
    units,
    agents: Object.entries(APAC_ACS_LABEL).map(([code, name]) => ({ ...catalogItem(code, name), unit: units[0].code })),
    logs: [
      log(0.01, ACTIVITY_ACTION.LOGIN, users[0]),
      log(0.2, ACTIVITY_ACTION.APAC_CREATED, users[3]),
      log(1, ACTIVITY_ACTION.ITEM_MOVEMENT, users[1]),
      log(2, ACTIVITY_ACTION.DOCUMENT_CREATED, users[2]),
      log(3, ACTIVITY_ACTION.USER_CREATED, users[1]),
    ],
  }
}

const store = createSandboxStore("admin", buildSeed)
export const resetAdminSandbox = () => store.reset()

/** Registra na auditoria de teste o que o `TESTER` fez. */
export function logSandboxActivity(action: string, targetId: string | null = null) {
  store.load().logs.unshift({
    id: crypto.randomUUID(),
    action,
    created_at: nowIso(),
    target_id: targetId,
    details: null,
    user: me(),
  })
  store.save()
}

export function sandboxSupport(): SupportActivityDto {
  return {
    count: 1,
    days: 30,
    items: [
      {
        id: "suporte-exemplo-1",
        action: "PLATFORM_USER_CREATED",
        created_at: daysAgo(4),
        target_id: null,
        details: { name: "CARLA RECEPCAO (EXEMPLO)", role: "RECEPCIONISTA", platformAdmin: "Suporte ICOS" },
      },
    ],
  }
}

type Body = Record<string, unknown>

function createUser(data: Store, body: Body) {
  if (text(body.name) === "") fail(400, "Informe o nome.")
  const user: UserDto = {
    id: crypto.randomUUID(),
    name: stripAccents(text(body.name)).toUpperCase(),
    role: body.role as UserRole,
    created_at: nowIso(),
    updated_at: nowIso(),
  }
  data.users.push(user)
  logSandboxActivity(ACTIVITY_ACTION.USER_CREATED, user.id)
  return user
}

function listLogs(data: Store, params: URLSearchParams) {
  const action = params.get("action")
  const area = params.get("area")
  const userId = params.get("userId")
  const rows = data.logs
    .filter((log) => action === null || log.action === action)
    .filter(
      (log) =>
        area === null ||
        ACTIVITY_ACTION_META[log.action as keyof typeof ACTIVITY_ACTION_META]?.area.toUpperCase() === area
    )
    .filter((log) => userId === null || log.user?.id === userId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
  return paginate(rows, params)
}

/** Usada pelo `apacSandboxCall` para o catálogo de ACS; `agentInUse` vem das APACs de teste. */
function agentRoute(data: Store, id: string, method: string, body: Body, agentInUse: (code: string) => boolean) {
  const agent = data.agents.find((item) => item.id === id) ?? fail(404, "ACS não encontrado.")
  if (method === "DELETE") {
    if (agentInUse(agent.code)) fail(409, "Há APACs com este ACS: desative em vez de excluir.")
    data.agents = data.agents.filter((item) => item !== agent)
    return undefined
  }
  if (typeof body.name === "string") agent.name = stripAccents(body.name.trim())
  if (typeof body.unit === "string") agent.unit = body.unit
  if (typeof body.active === "boolean") agent.active = body.active
  agent.updated_at = nowIso()
  return agent
}

function unitRoute(data: Store, id: string | undefined, method: string, body: Body) {
  const name = text(body.name)
  if (id === undefined) {
    if (name === "") fail(400, "Informe o nome.")
    const code = stripAccents(name).toUpperCase().replace(/\W+/g, "_")
    if (data.units.some((item) => item.code === code)) fail(409, "Já existe uma unidade com este nome.")
    const unit: CatalogItemDto = { ...catalogItem(code, name), created_at: nowIso() }
    data.units.push(unit)
    logSandboxActivity(ACTIVITY_ACTION.HEALTH_UNIT_CREATED, unit.id)
    return unit
  }
  const unit = data.units.find((item) => item.id === id) ?? fail(404, "Unidade não encontrada.")
  if (method !== "PATCH") return fail(404, "Rota não simulada no modo de teste.")
  if (name !== "") unit.name = name
  if (typeof body.active === "boolean") unit.active = body.active
  unit.updated_at = nowIso()
  logSandboxActivity(ACTIVITY_ACTION.HEALTH_UNIT_UPDATED, unit.id)
  return unit
}

function route(data: Store, path: string, method: string, body: Body, agentInUse: (code: string) => boolean) {
  const url = new URL(path, "http://sandbox")
  const key = `${method} ${url.pathname}`
  if (key === "GET /users") {
    const search = normalize(url.searchParams.get("search") ?? "")
    const role = url.searchParams.get("status")
    const rows = data.users
      .filter((user) => normalize(user.name).includes(search))
      .filter((user) => role === null || user.role === role)
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    return paginate(rows, url.searchParams)
  }
  if (key === "POST /users") return createUser(data, body)
  if (key === "GET /activity-logs") return listLogs(data, url.searchParams)
  if (key === "GET /health-units") return data.units
  if (key === "POST /health-units") return unitRoute(data, undefined, method, body)
  if (key === "GET /health-agents") return [...data.agents].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
  if (key === "POST /health-agents") {
    const name = stripAccents(text(body.name))
    if (name === "") fail(400, "Informe o nome.")
    const code = name.toUpperCase().replace(/\W+/g, "_")
    if (data.agents.some((item) => item.code === code)) fail(409, "Já existe um ACS com este nome.")
    const agent: HealthAgentDto = { ...catalogItem(code, name), unit: text(body.unit), created_at: nowIso() }
    data.agents.push(agent)
    return agent
  }

  const [, area, id] = url.pathname.split("/")
  if (area === "health-units") return unitRoute(data, decodeURIComponent(id), method, body)
  if (area === "health-agents") return agentRoute(data, decodeURIComponent(id), method, body, agentInUse)
  if (area === "users" && method === "DELETE") {
    if (id === currentClaims()?.id) fail(400, "Você não pode excluir a própria conta.")
    const user = data.users.find((item) => item.id === decodeURIComponent(id)) ?? fail(404, "Usuário não encontrado.")
    data.users = data.users.filter((item) => item !== user)
    logSandboxActivity(ACTIVITY_ACTION.USER_DELETED, user.id)
    return undefined
  }
  return fail(404, "Rota não simulada no modo de teste.")
}

export function adminSandboxCall(
  path: string,
  options: RequestOptions = {},
  agentInUse: (code: string) => boolean = () => false
): unknown {
  const data = store.load()
  const result = route(data, path, options.method ?? "GET", (options.body ?? {}) as Body, agentInUse)
  store.save()
  return result === undefined ? undefined : structuredClone(result)
}
