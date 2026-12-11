# Contrato: agentes de saúde (ACS) e procedimentos cadastráveis

Branch da API: `feat/catalogo-acs-procedimentos`. Migration: `20261130120000_catalogo_acs_procedimentos`.

ACS e procedimentos deixaram de ser listas fixas no código (enums do Postgres) e viraram tabelas
cadastradas pelo **painel admin**:

- **Agentes de saúde (`health_agents`)** são **por município** (`tenant_id`). Todos os 16 ACS que
  existiam passaram a pertencer a São José dos Ramos (`saojosedosramos.pb`).
- **Procedimentos (`procedures`)** são **globais**, iguais para todos os municípios. Os 200 valores
  do antigo enum foram copiados com o nome de exibição que o front usava (`APAC_PROCEDURE_LABEL`).

Cada item tem `code` (o valor gravado na APAC, `SCREAMING_SNAKE_CASE`, **imutável**), `name` (nome de
exibição, editável) e `active`. Desativado continua valendo nas APACs que já o usam, mas não entra em
APAC nova.

## O que NÃO muda (compatível)

As rotas de APAC continuam iguais: `acs` e `procedure` seguem sendo os mesmos códigos
(`"MARLON"`, `"CONSULTA_EM_CARDIOLOGIA"`). O relatório (`countByAcsInPeriod`,
`countByProcedureInPeriod`) também continua com os códigos como chave.

Mudam as respostas de erro:

| Situação                                                           | Antes                  | Agora                                                                              |
| ------------------------------------------------------------------ | ---------------------- | ---------------------------------------------------------------------------------- |
| `procedure` inexistente ou desativado (criar, ou trocar na edição) | `400` genérico do enum | `400 { "error": "Procedimento inválido ou desativado." }`                          |
| `acs` inexistente, desativado ou de outro município                | `400` genérico do enum | `400 { "error": "Agente de saúde (ACS) inválido ou desativado neste município." }` |

Na edição (`PATCH /apacs/:id`), reenviar o **mesmo** `acs`/`procedure` que a APAC já tem é sempre
aceito, mesmo que ele tenha sido desativado depois.

## Rotas dos municípios (somente leitura)

Autenticadas (todos os cargos que criam APAC ou veem relatório). Sem paginação, ordenadas por `name`.
Query opcional: `search` (parte do nome) e `active` (`true`/`false`).

### `GET /health-agents`

ACS do município do token (inclui os desativados, com `active: false`).

```json
[
  {
    "id": "6c1f…",
    "code": "MARIA_DE_LOURDES",
    "name": "Maria de Lourdes",
    "active": true,
    "created_at": "2026-11-30T12:00:00.000Z",
    "updated_at": "2026-11-30T12:00:00.000Z"
  }
]
```

### `GET /procedures`

Todos os procedimentos, mesmo formato.

**No front:** o select de APAC nova usa só `active: true`; para mostrar o nome de uma APAC existente
(lista, detalhe, relatório), use a lista completa, porque o código pode ser de um item desativado.
`APAC_ACS`, `APAC_ACS_LABEL`, `APAC_PROCEDURE` e `APAC_PROCEDURE_LABEL` deixam de ser a fonte da
verdade: um item criado pelo painel não estará lá.

## Rotas do painel admin (`/admin`)

Listar: qualquer perfil da plataforma. Criar, editar e excluir: **só `ADMIN`** (`403` para `DEV`).
Erros no formato `{ statusCode, message }`, como o resto do painel.

### Agentes de saúde de um município

| Método   | Rota                                              | Body                                        |
| -------- | ------------------------------------------------- | ------------------------------------------- |
| `GET`    | `/admin/tenants/:tenantId/health-agents`          | — (query `search`, `active`)                |
| `POST`   | `/admin/tenants/:tenantId/health-agents`          | `{ "name": "José da Silva", "code"?: "…" }` |
| `PATCH`  | `/admin/tenants/:tenantId/health-agents/:agentId` | `{ "name"?: "…", "active"?: false }`        |
| `DELETE` | `/admin/tenants/:tenantId/health-agents/:agentId` | —                                           |

### Procedimentos (globais)

| Método   | Rota                             | Body                                        |
| -------- | -------------------------------- | ------------------------------------------- |
| `GET`    | `/admin/procedures`              | — (query `search`, `active`)                |
| `POST`   | `/admin/procedures`              | `{ "name": "Consulta em X", "code"?: "…" }` |
| `PATCH`  | `/admin/procedures/:procedureId` | `{ "name"?: "…", "active"?: false }`        |
| `DELETE` | `/admin/procedures/:procedureId` | —                                           |

- As respostas do painel trazem, além dos campos acima, `apacs`: quantas APACs usam o item (no
  procedimento, somando todos os municípios).
- `code` é opcional na criação: sem ele, é gerado do nome (`"José da Silva"` → `JOSE_DA_SILVA`). Se
  vier, precisa ser `A-Z`, `0-9` e `_` (até 100) → senão `400`. Código repetido → `409` (ACS: no mesmo
  município).
- Nome do procedimento é gravado em maiúsculas (padrão SISREG); nome do ACS, como digitado.
- `code` não pode ser editado: o `PATCH` não aceita esse campo (é descartado).
- `DELETE` só para item **sem nenhuma APAC** → `204`. Em uso → `409` com a mensagem pedindo para
  desativar.

### Registro de ações

- Painel (`/admin/audit-logs`): `HEALTH_AGENT_CREATED|UPDATED|DELETED` (com `tenantId`) e
  `PROCEDURE_CREATED|UPDATED|DELETED` (sem município). `details` traz `code`, `name` e, nas edições,
  `{ campo: { from, to } }`.
- Município (`tenant_activity_logs`): `PLATFORM_HEALTH_AGENT_CREATED|UPDATED|DELETED`. Entram na
  notificação `support` de `GET /notifications`. O front do município precisa de rótulo para essas três
  ações.

## Exclusão de usuário pelo ADMIN

Já existia: `DELETE /admin/tenants/:tenantId/users/:userId` com `{ "reason": "…" }` (só `ADMIN`). Ver
`docs/CONTRATO_PAINEL_ADMIN.md`.

## Deploy

A migration precisa rodar em produção **antes** do merge. Ela é compatível com o código atual: o
cliente Prisma antigo continua lendo e gravando nas colunas, que viraram texto. Ela aborta sem mudar
nada se existir APAC de outro município que não São José. Os tipos `"Acs"` e `"Procedures"` ficam no
banco por enquanto e serão apagados numa migration futura.
