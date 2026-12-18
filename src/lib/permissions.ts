/**
 * Matriz de permissões do frontend — espelha `.docs/temp/PERMISSOES.md` (que por sua
 * vez espelha as listas de cargos nos controllers da API).
 *
 * A API é a autoridade (responde 403); isto existe para a UI esconder o que o
 * perfil não pode fazer, em vez de deixar o usuário bater na parede.
 *
 * As listas são explícitas de propósito, como na API: um cargo novo não ganha
 * acesso a nada sozinho, precisa ser incluído em cada lista que deve liberá-lo.
 */

import type { UserRole } from "@/lib/apac"

/** Todos os cargos. */
const ALL_ROLES: readonly UserRole[] = [
  "DEV",
  "DIRETOR",
  "SECRETARIO",
  "REGULADOR",
  "COORDENADOR",
  "SETOR_ADMINISTRATIVO",
  "MEDICO",
  "ENFERMEIRO",
  "DENTISTA",
  "RECEPCIONISTA",
]

/** Cargos com acesso a todos os endpoints (comunicado 2026-12-01-novos-cargos: inclui `SETOR_ADMINISTRATIVO`). */
const FULL_ACCESS_ROLES: readonly UserRole[] = [
  "DEV",
  "DIRETOR",
  "SECRETARIO",
  "REGULADOR",
  "COORDENADOR",
  "SETOR_ADMINISTRATIVO",
]

/**
 * `FULL_ACCESS_ROLES` + `MEDICO`/`ENFERMEIRO`/`DENTISTA`: APACs (inclusive excluir), ofícios e almoxarifado. Os três
 * não têm dashboard, notificações, relatório, usuários nem auditoria (comunicados 2026-12-01-novos-cargos e
 * 2026-12-07-cargo-dentista).
 */
const OPERATIONAL_ROLES: readonly UserRole[] = [...FULL_ACCESS_ROLES, "MEDICO", "ENFERMEIRO", "DENTISTA"]

/** Roles com acesso à tela de APACs: `POST /apacs`, `GET /apacs` e `PATCH /apacs/:id`. */
export const APAC_ROLES = ALL_ROLES

/** Roles que podem chamar `DELETE /apacs/:id` (`RECEPCIONISTA` cria, lista e edita, mas não exclui). */
export const APAC_DELETE_ROLES = OPERATIONAL_ROLES

/** Roles com acesso a `/users` (listar e criar). */
export const USER_MANAGEMENT_ROLES = FULL_ACCESS_ROLES

/**
 * Roles que podem chamar `DELETE /users/:id` (comunicados 2026-11-16-lgpd-users-e-pdf-apacs, seção 5,
 * e 2026-11-16-dev-acesso-total). Os demais recebem `403`: o botão de excluir não aparece.
 */
export const USER_DELETE_ROLES: readonly UserRole[] = ["DEV", "SECRETARIO"]

/** Roles com acesso a `/itens` (almoxarifado). */
export const ITEM_ROLES = OPERATIONAL_ROLES

/** Roles com acesso à tela de ofícios — basta `POST /documents` (criar). */
export const DOCUMENT_ROLES = ALL_ROLES

/**
 * Roles que podem listar e editar ofícios (`GET /documents`, `PATCH /documents/:id`).
 * `RECEPCIONISTA` só cria: a tela mostra apenas o formulário.
 */
export const DOCUMENT_MANAGE_ROLES = OPERATIONAL_ROLES

/** Roles que podem chamar `DELETE /documents/:id` (apaga o registro **e** o PDF no bucket). */
export const DOCUMENT_DELETE_ROLES = OPERATIONAL_ROLES

/** Roles com acesso a `POST /reports/apacs` (relatórios). */
export const REPORT_ROLES: readonly UserRole[] = [...FULL_ACCESS_ROLES, "RECEPCIONISTA"]

/**
 * Roles com acesso ao dashboard geral (decisão de produto): todos menos `RECEPCIONISTA`, `MEDICO`, `ENFERMEIRO` e `DENTISTA`. O dashboard
 * se apoia no `GET /notifications`, que já dá `403` para ela.
 */
export const DASHBOARD_ROLES = FULL_ACCESS_ROLES

/**
 * Roles com acesso a `GET /activity-logs` (auditoria do município — comunicados
 * 2026-11-16-auditoria-municipio e 2026-11-16-dev-acesso-total). Os demais recebem `403`: a tela e o
 * card somem. Os mesmos cargos recebem `support` no `GET /notifications`.
 */
export const AUDIT_ROLES: readonly UserRole[] = ["DEV", "SECRETARIO", "DIRETOR"]

/**
 * Roles com acesso a `GET /notifications` (sino do header). `MEDICO` e `ENFERMEIRO` voltaram a receber `403`
 * (comunicado 2026-12-17-cargo-tester-acesso-vacinacao: só entravam nesta rota pela vacinação); o grupo `vaccination`
 * vem `null` para quem não acessa o módulo.
 */
export const NOTIFICATION_ROLES: readonly UserRole[] = [...FULL_ACCESS_ROLES, "TESTER"]

/**
 * Módulo de vacinação infantil (comunicados 2026-12-16-modulo-vacinacao-infantil e
 * 2026-12-17-cargo-tester-acesso-vacinacao). **Trava de teste:** enquanto o módulo não for lançado só o `TESTER`
 * e o `DEV` acessam; os demais recebem `403`. O `DEV` usa a API de verdade (lê o calendário, mas não o edita); o
 * `TESTER` usa o modo de teste local. No lançamento, acrescente aqui `DIRETOR`, `SECRETARIO`, `COORDENADOR`,
 * `MEDICO` e `ENFERMEIRO` (e `MEDICO`/`ENFERMEIRO` em `NOTIFICATION_ROLES`) — a API avisa em `.docs/att-backend/`.
 */
export const VACCINATION_ROLES: readonly UserRole[] = ["TESTER", "DEV"]

/**
 * Cargos que usam o módulo em **modo de teste**: nada vai para a API nem para o banco, tudo fica no `sessionStorage`
 * do navegador (`src/lib/vaccination-sandbox.ts`). No lançamento, esvazie esta lista junto de `VACCINATION_ROLES`.
 */
export const VACCINATION_SANDBOX_ROLES: readonly UserRole[] = ["TESTER"]

/** Quem **corrige** uma aplicação já registrada (com motivo obrigatório). */
/**
 * Quem edita o calendário PNI e o catálogo de vacinas do município; os demais cargos do módulo só consultam
 * (`403` no `POST`/`PATCH`).
 */
export const VACCINATION_CALENDAR_EDIT_ROLES: readonly UserRole[] = ["DIRETOR", "COORDENADOR", "SECRETARIO", "TESTER"]

export function canEditVaccinationCalendar(role: UserRole) {
  return VACCINATION_CALENDAR_EDIT_ROLES.includes(role)
}

export const VACCINATION_CORRECT_ROLES: readonly UserRole[] = ["DEV", "DIRETOR", "SECRETARIO", "COORDENADOR", "TESTER"]

export function canAccessVaccination(role: UserRole) {
  return VACCINATION_ROLES.includes(role)
}

export function canCorrectVaccination(role: UserRole) {
  return VACCINATION_CORRECT_ROLES.includes(role)
}

/**
 * Módulo de laboratório (comunicado 2026-12-17-modulo-laboratorio). **Trava de teste:** a API liberou o módulo só
 * para o `TESTER` e ele roda em modo de teste (nada vai para a API, tudo no `sessionStorage` —
 * `src/lib/laboratory-sandbox.ts`). No lançamento, acrescente os cargos de acesso total e os cinco cargos do
 * laboratório aqui, esvazie `LABORATORY_SANDBOX_ROLES` e ative as listas por grupo (Config, Laudos, Estoque,
 * Liberar e Encaixe) do comunicado — no modo de teste o `TESTER` faz tudo.
 */
export const LABORATORY_ROLES: readonly UserRole[] = ["TESTER"]

/** Cargos do laboratório que trabalham em modo de teste (sem API). Esvazie no lançamento. */
export const LABORATORY_SANDBOX_ROLES: readonly UserRole[] = ["TESTER"]

export function canAccessLaboratory(role: UserRole) {
  return LABORATORY_ROLES.includes(role)
}

export function canAccessApacs(role: UserRole) {
  return APAC_ROLES.includes(role)
}

export function canDeleteApacs(role: UserRole) {
  return APAC_DELETE_ROLES.includes(role)
}

export function canManageUsers(role: UserRole) {
  return USER_MANAGEMENT_ROLES.includes(role)
}

/**
 * Se `role` pode excluir uma conta com o cargo `target`. Só `DEV` exclui `DEV` (o `SECRETARIO` recebe
 * `403`). Excluir a si mesmo (`400`) e o último gestor (`409`) quem barra é a API.
 */
export function canDeleteUser(role: UserRole, target: UserRole) {
  return USER_DELETE_ROLES.includes(role) && (target !== "DEV" || role === "DEV")
}

export function canAccessItens(role: UserRole) {
  return ITEM_ROLES.includes(role)
}

export function canAccessDocuments(role: UserRole) {
  return DOCUMENT_ROLES.includes(role)
}

export function canManageDocuments(role: UserRole) {
  return DOCUMENT_MANAGE_ROLES.includes(role)
}

export function canDeleteDocuments(role: UserRole) {
  return DOCUMENT_DELETE_ROLES.includes(role)
}

export function canAccessReports(role: UserRole) {
  return REPORT_ROLES.includes(role)
}

export function canSeeNotifications(role: UserRole) {
  return NOTIFICATION_ROLES.includes(role)
}

export function canAccessDashboard(role: UserRole) {
  return DASHBOARD_ROLES.includes(role)
}

export function canSeeAudit(role: UserRole) {
  return AUDIT_ROLES.includes(role)
}

/**
 * Primeira rota que o perfil consegue abrir.
 *
 * Quem acessa o dashboard cai nele; `RECEPCIONISTA`, `MEDICO`, `ENFERMEIRO` e `DENTISTA` caem em `/apacs`. Os demais ramos ficam
 * como rede de segurança caso a matriz volte a ter cargos sem APACs.
 */
export function homeRouteFor(role: UserRole) {
  if (canAccessDashboard(role)) {
    return "/dashboard"
  }

  if (canAccessApacs(role)) {
    return "/apacs"
  }

  if (canAccessVaccination(role)) {
    return "/vacinacao"
  }

  if (canAccessLaboratory(role)) {
    return "/laboratorio"
  }

  return canManageUsers(role) ? "/usuarios" : "/relatorios"
}

/**
 * Para onde mandar o usuário depois do login.
 *
 * Respeita o destino que ele tentou abrir antes de ser barrado, mas só se o
 * perfil alcançar aquela área — senão ele cairia direto na tela de acesso negado.
 */
export function resolveDestination(from: string | undefined, role: UserRole) {
  const home = homeRouteFor(role)

  if (from === undefined) {
    return home
  }

  if (from.startsWith("/auditoria")) {
    return canSeeAudit(role) ? from : home
  }

  if (from.startsWith("/dashboard")) {
    return canAccessDashboard(role) ? from : home
  }

  if (from.startsWith("/apacs")) {
    return canAccessApacs(role) ? from : home
  }

  if (from.startsWith("/vacinacao")) {
    return canAccessVaccination(role) ? from : home
  }

  if (from.startsWith("/laboratorio")) {
    return canAccessLaboratory(role) ? from : home
  }

  if (from.startsWith("/usuarios")) {
    return canManageUsers(role) ? from : home
  }

  if (from.startsWith("/almoxarifado")) {
    return canAccessItens(role) ? from : home
  }

  if (from.startsWith("/documents")) {
    return canAccessDocuments(role) ? from : home
  }

  if (from.startsWith("/relatorios")) {
    return canAccessReports(role) ? from : home
  }

  return home
}

/**
 * Cargos que o perfil pode atribuir em `POST /users`. Hoje só `DEV` cria `DEV` — para os
 * demais a API responde `403` ("Seu cargo não pode criar usuários com o cargo DEV.").
 */
export function creatableRolesFor(role: UserRole): readonly UserRole[] {
  return role === "DEV" ? ALL_ROLES : ALL_ROLES.filter((candidate) => candidate !== "DEV")
}
