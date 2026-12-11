# Novos cargos: Médico, Enfermeiro e Setor Administrativo (01/12)

Issue #78 da API. Três valores novos no `role` do usuário: **`MEDICO`**, **`ENFERMEIRO`** e
**`SETOR_ADMINISTRATIVO`**. Nenhuma rota mudou de formato; só quem pode acessar cada uma.

## Rótulos sugeridos

| `role`                 | Rótulo               |
| ---------------------- | -------------------- |
| `MEDICO`               | Médico(a)            |
| `ENFERMEIRO`           | Enfermeiro(a)        |
| `SETOR_ADMINISTRATIVO` | Setor Administrativo |

Precisam entrar no tipo `UserRole`, no seletor de cargo de "Criar usuário" e em qualquer mapa de rótulos
(front do município **e** painel admin, que também cria usuários e troca cargo).

## Permissões

- **`SETOR_ADMINISTRATIVO`**: igual a `COORDENADOR`/`REGULADOR`. Entra em `FULL_ACCESS_ROLES` do front:
  dashboard, notificações, APACs, ofícios, almoxarifado, relatório e usuários (criar/listar, menos DEV). Não
  exclui usuários nem vê auditoria; `support` vem `null`.
- **`MEDICO` e `ENFERMEIRO`**: APACs (inclusive excluir), ofícios (criar, listar, editar, excluir) e
  almoxarifado. **Sem** dashboard e notificações (`GET /notifications` → `403`), **sem** relatório
  (`POST /reports/apacs` → `403`), sem usuários e sem auditoria. Listas de ACS e procedimentos liberadas.

Em `src/lib/permissions.ts`, para Médico/Enfermeiro: incluir em `APAC_ROLES`, `APAC_DELETE_ROLES`,
`ITEM_ROLES`, `DOCUMENT_ROLES`, `DOCUMENT_MANAGE_ROLES` e `DOCUMENT_DELETE_ROLES`; **não** incluir em
`REPORT_ROLES`, `DASHBOARD_ROLES`, `NOTIFICATION_ROLES`, `USER_MANAGEMENT_ROLES` nem `AUDIT_ROLES`.
Como eles não acessam o dashboard, o `homeRouteFor` já os manda para `/apacs`. O sino do header não deve
chamar `GET /notifications` para esses cargos.

Quem cria usuário (Setor Administrativo incluso) pode atribuir os três cargos novos; só `DEV` cria `DEV`.
