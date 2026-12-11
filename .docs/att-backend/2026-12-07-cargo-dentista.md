# Novo cargo: Dentista (07/12)

Branch da API: `feat/cargo-dentista`. **Aditivo**: um valor novo no `role` do usuário, **`DENTISTA`**. Nenhuma
rota mudou de formato; só quem pode acessar cada uma.

## Rótulo sugerido

| `role`     | Rótulo   |
| ---------- | -------- |
| `DENTISTA` | Dentista |

## Permissões

`DENTISTA` tem **exatamente as mesmas permissões de `MEDICO` e `ENFERMEIRO`** (grupo clínico, ver
`2026-12-01-novos-cargos.md`):

- APACs: criar, listar, editar, anexar/abrir PDF e **excluir**;
- ofícios: criar, listar, editar e excluir;
- almoxarifado completo (itens, movimentações, imagens);
- listas de ACS e procedimentos.
- **Sem** dashboard e notificações (`GET /notifications` → `403`), **sem** relatório (`POST /reports/apacs` →
  `403`), sem usuários e sem auditoria.

## O que o front precisa fazer

### Front do município

- [ ] Incluir `"DENTISTA"` no tipo `UserRole`:

  ```ts
  export type UserRole =
    | "DEV"
    | "SECRETARIO"
    | "DIRETOR"
    | "RECEPCIONISTA"
    | "REGULADOR"
    | "COORDENADOR"
    | "MEDICO"
    | "ENFERMEIRO"
    | "SETOR_ADMINISTRATIVO"
    | "DENTISTA"
  ```

- [ ] Adicionar o rótulo "Dentista" no mapa de rótulos de cargo e no seletor de "Criar usuário" (quem cria
      usuário pode atribuir `DENTISTA`; só `DEV` cria `DEV`).
- [ ] Em `src/lib/permissions.ts`, incluir `DENTISTA` nas mesmas listas do Médico/Enfermeiro: `APAC_ROLES`,
      `APAC_DELETE_ROLES`, `ITEM_ROLES`, `DOCUMENT_ROLES`, `DOCUMENT_MANAGE_ROLES` e `DOCUMENT_DELETE_ROLES`.
      **Não** incluir em `REPORT_ROLES`, `DASHBOARD_ROLES`, `NOTIFICATION_ROLES`, `USER_MANAGEMENT_ROLES` nem
      `AUDIT_ROLES`. Se existir um grupo `CLINICAL_ROLES` no front, basta acrescentar lá.
- [ ] Conferir que o `homeRouteFor` manda o Dentista para `/apacs` (ele não acessa o dashboard) e que o sino do
      header não chama `GET /notifications` para esse cargo.

### Painel admin (`icosaude-admin`)

- [ ] Incluir `DENTISTA` no tipo de cargo e no mapa de rótulos.
- [ ] Oferecer "Dentista" no seletor de cargo ao criar usuário e ao trocar cargo.

## Como testar

1. Criar um usuário com `role: "DENTISTA"` (`POST /users` ou pelo painel).
2. Logar com ele: `GET /auth/me` devolve `role: "DENTISTA"`; a home deve ser `/apacs`.
3. APACs, ofícios e almoxarifado funcionam; dashboard, relatório, usuários e auditoria não aparecem no menu.

## Deploy

A migration (`20261207120000_cargo_dentista`, `ALTER TYPE "Roles" ADD VALUE 'DENTISTA'`) precisa estar aplicada
em produção antes do deploy da API. Até a API nova estar no ar, criar usuário `DENTISTA` dá erro; o front
pode subir antes sem quebrar nada.
