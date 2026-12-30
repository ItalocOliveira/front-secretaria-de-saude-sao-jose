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

/**
 * Cargos do laboratório (comunicado 2026-12-17-modulo-laboratorio). Ficam **fora** de `ALL_ROLES`, que alimenta as
 * listas de APACs e ofícios: eles só acessam o laboratório. Podem ser atribuídos em `POST /users`.
 */
const LABORATORY_STAFF_ROLES: readonly UserRole[] = [
  "COORDENADOR_LABORATORIO",
  "BIOQUIMICO",
  "BIOMEDICO",
  "TECNICO_LABORATORIO",
  "AUXILIAR_LABORATORIO",
]

/** Cargos com acesso a todos os endpoints (comunicado 2026-12-01-novos-cargos: inclui `SETOR_ADMINISTRATIVO`). */
const FULL_ACCESS_ROLES: readonly UserRole[] = [
  "DEV",
  "DIRETOR",
  "SECRETARIO",
  "REGULADOR",
  "COORDENADOR",
  "SETOR_ADMINISTRATIVO",
  // Sem feature nova em teste, o `TESTER` vê tudo — sempre no navegador, sem API (`API_BLOCKED_ROLES`).
  "TESTER",
]

/**
 * `FULL_ACCESS_ROLES` + `MEDICO`/`ENFERMEIRO`/`DENTISTA`: APACs (inclusive excluir), ofícios e almoxarifado. Os três
 * não têm dashboard, notificações, relatório, usuários nem auditoria (comunicados 2026-12-01-novos-cargos e
 * 2026-12-07-cargo-dentista).
 */
const OPERATIONAL_ROLES: readonly UserRole[] = [...FULL_ACCESS_ROLES, "MEDICO", "ENFERMEIRO", "DENTISTA"]

/**
 * Cargos que veem APACs e laboratório **em modo de teste** (dados fictícios no `sessionStorage`), para provar as
 * telas novas do prontuário no lugar onde elas vão ficar.
 */
export const APAC_SANDBOX_ROLES: readonly UserRole[] = ["TESTER"]

/** Guia temporário do fluxo do prontuário (`ProntuarioGuidePage`): continua só do `TESTER` mesmo na liberação. */
export const PRONTUARIO_GUIDE_ROLES: readonly UserRole[] = ["TESTER"]

/** Roles com acesso à tela de APACs: `POST /apacs`, `GET /apacs` e `PATCH /apacs/:id`. */
export const APAC_ROLES: readonly UserRole[] = [...ALL_ROLES, "TESTER"]

/** Roles que podem chamar `DELETE /apacs/:id` (`RECEPCIONISTA` cria, lista e edita, mas não exclui). */
export const APAC_DELETE_ROLES: readonly UserRole[] = OPERATIONAL_ROLES

/** Roles com acesso a `/users` (listar e criar). */
export const USER_MANAGEMENT_ROLES = FULL_ACCESS_ROLES

/**
 * Roles que podem chamar `DELETE /users/:id` (comunicados 2026-11-16-lgpd-users-e-pdf-apacs, seção 5,
 * e 2026-11-16-dev-acesso-total). Os demais recebem `403`: o botão de excluir não aparece.
 */
export const USER_DELETE_ROLES: readonly UserRole[] = ["DEV", "SECRETARIO", "TESTER"]

/**
 * Cadastro de ACS pelo município (comunicado 2026-12-29-unidades-de-saude).
 */
export const HEALTH_AGENT_MANAGE_ROLES = FULL_ACCESS_ROLES

/** Roles com acesso a `/itens` (almoxarifado). */
export const ITEM_ROLES = OPERATIONAL_ROLES

/** Roles com acesso à tela de ofícios — basta `POST /documents` (criar). */
export const DOCUMENT_ROLES: readonly UserRole[] = [...ALL_ROLES, "TESTER"]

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
export const AUDIT_ROLES: readonly UserRole[] = ["DEV", "SECRETARIO", "DIRETOR", "TESTER"]

/**
 * Roles com acesso a `GET /notifications` (sino do header). `MEDICO` e `ENFERMEIRO` entram pela vacinação (comunicado
 * 2026-12-16-modulo-vacinacao-infantil) e `RECEPCIONISTA` pelos retornos: cada grupo vem `null` para quem não o enxerga.
 */
export const NOTIFICATION_ROLES: readonly UserRole[] = [...FULL_ACCESS_ROLES, "MEDICO", "ENFERMEIRO", "RECEPCIONISTA"]

/**
 * Módulo de vacinação infantil (comunicado 2026-12-16-modulo-vacinacao-infantil): crianças, doses, agenda e
 * profissionais, mais a leitura do calendário. `DEV` fica por ser cargo de suporte com acesso total. Os demais
 * (`RECEPCIONISTA`, `REGULADOR`, `SETOR_ADMINISTRATIVO`, `DENTISTA`) recebem `403`.
 */
export const VACCINATION_ROLES: readonly UserRole[] = [
  "DEV",
  "DIRETOR",
  "SECRETARIO",
  "COORDENADOR",
  "MEDICO",
  "ENFERMEIRO",
  "TESTER",
]

/**
 * Cargos da vacinação em **modo de teste**: nada vai para a API, tudo fica no `sessionStorage`
 * (`src/lib/vaccination-sandbox.ts`).
 */
export const VACCINATION_SANDBOX_ROLES: readonly UserRole[] = ["TESTER"]

/** Quem edita o calendário PNI e o catálogo de vacinas do município; os demais só consultam (`403` no `POST`/`PATCH`). */
export const VACCINATION_CALENDAR_EDIT_ROLES: readonly UserRole[] = ["DIRETOR", "COORDENADOR", "SECRETARIO", "TESTER"]

export function canEditVaccinationCalendar(role: UserRole) {
  return VACCINATION_CALENDAR_EDIT_ROLES.includes(role)
}

/** Quem **corrige** uma aplicação já registrada (com motivo obrigatório). */
export const VACCINATION_CORRECT_ROLES: readonly UserRole[] = ["DEV", "DIRETOR", "SECRETARIO", "COORDENADOR", "TESTER"]

export function canAccessVaccination(role: UserRole) {
  return VACCINATION_ROLES.includes(role)
}

export function canCorrectVaccination(role: UserRole) {
  return VACCINATION_CORRECT_ROLES.includes(role)
}

/**
 * Módulo de laboratório (comunicado 2026-12-17-modulo-laboratorio). Grupos de rotas da API; o cargo é lido do banco,
 * então a lista daqui só esconde o que o perfil não alcança (a API responde `403`). Cargos de acesso total
 * (`FULL_ACCESS_ROLES`) entram em todos os grupos, **menos** Liberar e Encaixe.
 */
const LABORATORY_FULL_ACCESS_ROLES: readonly UserRole[] = FULL_ACCESS_ROLES

/** **Ficha**: fichas, agenda, busca, anotação, exames do pedido, situação e médicos. Quem entra no módulo. */
export const LABORATORY_ROLES: readonly UserRole[] = [
  ...LABORATORY_FULL_ACCESS_ROLES,
  "COORDENADOR_LABORATORIO",
  "RECEPCIONISTA",
  "BIOQUIMICO",
  "BIOMEDICO",
  "TECNICO_LABORATORIO",
  "AUXILIAR_LABORATORIO",
]

/** **Config**: criar e bloquear horários, catálogo de exames, cadastrar insumo e ajustar limites. */
export const LABORATORY_CONFIG_ROLES: readonly UserRole[] = [...LABORATORY_FULL_ACCESS_ROLES, "COORDENADOR_LABORATORIO"]

/** **Laudos**: enviar, confirmar, listar e abrir laudo; cadastro, manutenção e insumos dos equipamentos. */
export const LABORATORY_REPORT_ROLES: readonly UserRole[] = [
  ...LABORATORY_CONFIG_ROLES,
  "BIOQUIMICO",
  "BIOMEDICO",
  "TECNICO_LABORATORIO",
]

/** **Estoque**: ler o estoque e os equipamentos, movimentar e ver o histórico. */
export const LABORATORY_STOCK_ROLES: readonly UserRole[] = [...LABORATORY_REPORT_ROLES, "AUXILIAR_LABORATORIO"]

/** **Liberar**: liberar, devolver e retificar laudo. Fora do acesso total. */
export const LABORATORY_RELEASE_ROLES: readonly UserRole[] = [
  "BIOQUIMICO",
  "BIOMEDICO",
  "COORDENADOR_LABORATORIO",
  "TESTER",
]

/** **Encaixe**: autorizar encaixe em horário lotado. Fora do acesso total. */
export const LABORATORY_OVERBOOK_ROLES: readonly UserRole[] = ["COORDENADOR_LABORATORIO", "TESTER"]

/** Editar o nome e excluir insumo/equipamento (comunicado 2026-12-30-liberacao-dos-modulos-em-teste). */
export const LABORATORY_MANAGE_ROLES: readonly UserRole[] = ["DEV", "COORDENADOR", "COORDENADOR_LABORATORIO", "TESTER"]

/** Alerta de estoque baixo do laboratório no sino (`labLowStock`). */
export const LABORATORY_ALERT_ROLES: readonly UserRole[] = ["DEV", "COORDENADOR", ...LABORATORY_STAFF_ROLES, "TESTER"]

/**
 * **Criar ficha** (`POST /laboratory/orders`, comunicado 2026-12-30-quem-cria-ficha): todos menos `DIRETOR`,
 * `SECRETARIO` e `BIOMEDICO`, que seguem vendo e editando.
 */
export const LABORATORY_CREATE_ROLES: readonly UserRole[] = [
  "DEV",
  "REGULADOR",
  "COORDENADOR",
  "SETOR_ADMINISTRATIVO",
  "MEDICO",
  "ENFERMEIRO",
  "DENTISTA",
  "RECEPCIONISTA",
  "COORDENADOR_LABORATORIO",
  "BIOQUIMICO",
  "TECNICO_LABORATORIO",
  "AUXILIAR_LABORATORIO",
  "TESTER",
]

/** Só criam a ficha, sem lista nem detalhe (`403`): entram pela tela "Pedir exames" (`/pedido-de-exames`). */
export const LABORATORY_ORDER_ONLY_ROLES: readonly UserRole[] = ["MEDICO", "ENFERMEIRO", "DENTISTA", "TESTER"]

/**
 * Cargos que trabalham o laboratório em **modo de teste** (sem API, tudo no `sessionStorage`, `src/lib/laboratory-sandbox.ts`).
 * O `TESTER` usa este modo para testar o prontuário; os demais cargos usam a API.
 */
export const LABORATORY_SANDBOX_ROLES: readonly UserRole[] = ["TESTER"]

/**
 * Prontuário, lado do médico: laudos, evolução, pacientes, retornos pedidos e pendências de APAC a responder
 * (comunicado 2026-12-30-liberacao-dos-modulos-em-teste). `DIRETOR` e `SECRETARIO` não veem o conteúdo clínico.
 */
export const PRONTUARIO_ROLES: readonly UserRole[] = ["DEV", "MEDICO", "TESTER"]

/** Pendências de APAC, lado da Regulação: encaminhar ao médico, conferir e concluir. */
export const APAC_REVIEW_ROLES: readonly UserRole[] = [
  "DEV",
  "DIRETOR",
  "SECRETARIO",
  "COORDENADOR",
  "REGULADOR",
  "SETOR_ADMINISTRATIVO",
  "TESTER",
]

/** Cargos do prontuário em **modo de teste** (sem API, tudo no `sessionStorage`, `src/lib/prontuario-sandbox.ts`). */
export const PRONTUARIO_SANDBOX_ROLES: readonly UserRole[] = ["TESTER"]

/** Ficha do paciente: corrigir e ver o histórico (comunicado 2026-12-30-liberacao-dos-modulos-em-teste). */
export const PATIENT_RECORD_ROLES: readonly UserRole[] = [
  "DEV",
  "RECEPCIONISTA",
  "REGULADOR",
  "COORDENADOR",
  "SETOR_ADMINISTRATIVO",
  ...LABORATORY_STAFF_ROLES,
  "TESTER",
]
export const PATIENT_SANDBOX_ROLES: readonly UserRole[] = ["TESTER"]

/**
 * Retornos, lado da recepção (comunicado 2026-12-22-prontuario-retornos). O lado do médico é `PRONTUARIO_ROLES`; o
 * modo de teste dos dois é `PRONTUARIO_SANDBOX_ROLES`.
 */
export const RETURN_RECEPTION_ROLES: readonly UserRole[] = [
  "DEV",
  "RECEPCIONISTA",
  "COORDENADOR",
  "SETOR_ADMINISTRATIVO",
  "TESTER",
]

export function canUsePatientRecord(role: UserRole) {
  return PATIENT_RECORD_ROLES.includes(role)
}

/**
 * Contas de teste: **nada** do que fazem chega à API (`src/api/client.ts` recusa qualquer rota fora da sessão).
 * Cada tela que elas alcançam precisa de uma resposta local; o que faltar falha com `403`, sem sair do navegador.
 */
export const API_BLOCKED_ROLES: readonly UserRole[] = ["TESTER"]

/** Esclarecimento do laudo: o médico de um lado, o laboratório (quem envia laudo) do outro. */
export const REPORT_MESSAGES_ROLES: readonly UserRole[] = [
  "DEV",
  "MEDICO",
  "COORDENADOR_LABORATORIO",
  "BIOQUIMICO",
  "BIOMEDICO",
  "TECNICO_LABORATORIO",
  "TESTER",
]

export function canUseReportMessages(role: UserRole) {
  return REPORT_MESSAGES_ROLES.includes(role)
}

export function canReviewApacs(role: UserRole) {
  return APAC_REVIEW_ROLES.includes(role)
}

export function canCreateLabOrder(role: UserRole) {
  return LABORATORY_CREATE_ROLES.includes(role)
}

export function canUseProntuario(role: UserRole) {
  return PRONTUARIO_ROLES.includes(role)
}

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

export function canManageHealthAgents(role: UserRole) {
  return HEALTH_AGENT_MANAGE_ROLES.includes(role)
}

/**
 * Se `role` pode excluir uma conta com o cargo `target`. Só `DEV` exclui `DEV` (o `SECRETARIO` recebe
 * `403`). Excluir a si mesmo (`400`) e o último gestor (`409`) quem barra é a API.
 */
export function canDeleteUser(role: UserRole, target: UserRole) {
  return USER_DELETE_ROLES.includes(role) && (target !== "DEV" || role === "DEV" || role === "TESTER")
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
  // Quem envia laudo também recebe alertas (comunicado 2026-12-29-laudos-recusados).
  return (
    NOTIFICATION_ROLES.includes(role) || LABORATORY_ALERT_ROLES.includes(role) || LABORATORY_REPORT_ROLES.includes(role)
  )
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

  if (canUseProntuario(role)) {
    return "/prontuario"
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

  // Tela da Regulação: antes do `/apacs`, que mais cargos alcançam.
  if (from.startsWith("/apacs/pendencias")) {
    return APAC_REVIEW_ROLES.includes(role) ? from : home
  }

  if (from.startsWith("/pedido-de-exames")) {
    return LABORATORY_ORDER_ONLY_ROLES.includes(role) ? from : home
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

  // Tela da recepção: antes do `/prontuario`, que é só do médico.
  if (from.startsWith("/prontuario/agendamentos") || from.startsWith("/retornos")) {
    return RETURN_RECEPTION_ROLES.includes(role) ? from : home
  }

  if (from.startsWith("/prontuario/retornos") && RETURN_RECEPTION_ROLES.includes(role)) {
    return from
  }

  if (from.startsWith("/prontuario")) {
    return canUseProntuario(role) ? from : home
  }

  if (from.startsWith("/pacientes/novo")) {
    return PATIENT_RECORD_ROLES.includes(role) ? from : home
  }

  if (from.startsWith("/acs") || from.startsWith("/unidades")) {
    return canManageHealthAgents(role) ? from : home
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
  const roles = [...ALL_ROLES, ...LABORATORY_STAFF_ROLES]
  return role === "DEV" || role === "TESTER" ? roles : roles.filter((candidate) => candidate !== "DEV")
}
