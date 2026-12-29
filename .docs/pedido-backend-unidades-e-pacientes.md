# Pedido ao backend: criar unidades e pacientes pelo município

O front quer oferecer os dois cadastros no Gerenciamento, como o de usuários. Hoje a API não tem as rotas.

## Unidades de saúde

O comunicado `2026-12-29-unidades-de-saude` só libera a escrita no painel admin (`/admin/tenants/:tenantId/health-units`,
cargo `ADMIN`). Pedido, para os mesmos cargos do cadastro de ACS (sem `TESTER`):

- `POST /health-units` — `{ "name", "code"? }` → `201` com a unidade
- `PATCH /health-units/:id` — `{ "name"?, "active"? }`

## Pacientes

Não existe rota de criação: o paciente nasce junto da APAC ou da ficha do laboratório, e
`/patients/search` e `PATCH /patients/:id` são só do `TESTER`. Pedido:

- `POST /patients` — `{ "name", "cpf"?, "cns"?, "phone"?, "birthDate"?, "municipality"? }` (CPF ou CNS obrigatório) →
  `201` com a ficha; `409` se o CPF ou o CNS já existir.
- Definir os cargos com acesso.
