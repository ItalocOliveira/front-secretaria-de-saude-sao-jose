# Suspensão agendada de município

Até agora o painel admin só suspendia um município **na hora** (`PATCH /admin/tenants/:tenantId`
com `active: false`). Agora dá para **agendar** a suspensão para uma data/hora futura e cancelar o
agendamento antes que ele vença.

Na hora marcada o município passa a se comportar exatamente como um suspenso na hora:

- `POST /auth/login` → `403` com `"Acesso deste município suspenso. Procure o suporte do ICOS."`
- qualquer rota autenticada → `401` com a mesma mensagem (o front volta ao login)

A API não usa job para isso: a cada requisição ela compara com o relógio. O bloqueio vale no
instante agendado, mesmo com a API hibernada no Render.

---

## Painel admin (`icosaude-admin`)

### `PATCH /admin/tenants/:tenantId`: campo novo `suspendAt`

Só o perfil `ADMIN` pode usar (o mesmo do `active`). `DEV` → `403`.

| Body                                           | Efeito                                                           |
| ---------------------------------------------- | ---------------------------------------------------------------- |
| `{ "suspendAt": "2026-12-01T08:00:00-03:00" }` | Agenda (ou reagenda) a suspensão para esse instante.             |
| `{ "suspendAt": "2026-12-01" }`                | Agenda para **00:00 de 01/12 no horário de Brasília/Fortaleza**. |
| `{ "suspendAt": null }`                        | Cancela o agendamento (sem agendamento, não faz nada).           |
| `{ "active": false }`                          | Suspende **agora** e apaga o agendamento que houver.             |
| `{ "active": true }`                           | Reativa e apaga o agendamento, inclusive um que já venceu.       |

**Formato da data:** `YYYY-MM-DD` ou ISO 8601 com horário. **Mande sempre o fuso** (`Z` ou
`-03:00`). Sem fuso, o horário é lido como horário de America/Fortaleza. O valor do
`<input type="datetime-local">` não tem fuso: acrescente `-03:00` ou converta com
`new Date(valor).toISOString()`.

`name` pode vir junto com `suspendAt` ou com `active` na mesma requisição.

**Erros:**

| Status | Mensagem                                                                                | Quando                                 |
| ------ | --------------------------------------------------------------------------------------- | -------------------------------------- |
| `400`  | `Envie active ou suspendAt, não os dois.`                                               | Os dois campos no mesmo body           |
| `400`  | `Data de suspensão inválida.`                                                           | Formato inválido, dia inexistente etc. |
| `400`  | `A data de suspensão precisa ser no futuro. Para bloquear agora, suspenda o município.` | Data no passado ou agora               |
| `409`  | `O município já está suspenso.`                                                         | Agendar num município já suspenso      |
| `403`  | `Seu perfil na plataforma não permite esta ação.`                                       | Perfil `DEV`                           |

A resposta (`200`) é o município atualizado, como no `GET`.

### Campo novo nos municípios: `suspend_at`

`GET /admin/tenants`, `GET /admin/tenants/:tenantId` e a resposta do `PATCH` trazem:

```json
{
  "id": "…",
  "name": "São José dos Ramos",
  "slug": "saojosedosramos.pb",
  "active": true,
  "suspend_at": "2026-12-01T11:00:00.000Z",
  "created_at": "…",
  "counts": { "users": 12, "apacs": 340, "documents": 25, "items": 80 }
}
```

- `suspend_at`: instante agendado (ISO em UTC) **ainda por vir**, ou `null` sem agendamento.
  Mostre em horário local ("Suspensão agendada para 01/12/2026 às 08:00") com um botão
  **Cancelar agendamento** (`suspendAt: null`) e outro **Alterar** (novo `suspendAt`).
- `active` passa a ser a **situação de agora**: quando o horário agendado chega, o município
  aparece com `active: false` e `suspend_at: null`, como um suspenso na hora. O botão
  **Reativar** (`active: true`) funciona nos dois casos.
- `GET /admin/overview`: `tenants.active`/`suspended` já contam os agendamentos vencidos como suspensos.

### Registro de ações

Duas ações novas no `GET /admin/audit-logs`:

- `TENANT_SUSPENSION_SCHEDULED`: `details: { name, slug, suspendAt, previousSuspendAt }`
  (`previousSuspendAt` vem preenchido quando foi um reagendamento).
- `TENANT_SUSPENSION_CANCELED`: `details: { name, slug, suspendAt }` (o agendamento cancelado).

A suspensão automática no horário **não** gera registro próprio: o registro é o
`TENANT_SUSPENSION_SCHEDULED`.

---

## Front do município (opcional)

`GET /auth/tenant` (público, com `X-Tenant`) ganhou `suspendAt`:

```json
{
  "name": "São José dos Ramos",
  "slug": "saojosedosramos.pb",
  "active": true,
  "suspendAt": "2026-12-01T11:00:00.000Z",
  "logos": { "prefeitura": "…", "secretaria": "…" }
}
```

- `suspendAt`: suspensão agendada ainda por vir (ISO UTC) ou `null`. Dá para mostrar um aviso,
  por exemplo "O acesso ao ICOS será suspenso em 01/12/2026 às 08:00. Procure o suporte."
- `active` já considera o agendamento vencido (`false` depois do horário).
- Quando o horário chega com o usuário logado, a próxima requisição recebe `401` com a mensagem
  de suspensão. O tratamento atual (voltar ao login) já cobre esse caso.

**Compatibilidade:** só foram acrescentados campos. Fronts que não usam `suspendAt`/`suspend_at`
continuam funcionando.
