# Módulo de Laboratório

- **Branch da API:** `codex/novos-modulos-icos`
- **Migrations** (aplique em produção **antes** do merge, na ordem): `20261216221000_laboratorio`, `20261216232500_laboratorio_fluxos`, `20261216235500_insumos_equipamentos`, `20261216235900_encaixes_liberacao`, `20261217000100_laboratorio_agenda_solicitante`, `20261217130000_almoxarifado_laboratorio_independente` e `20261217140000_laboratorio_padronizacao`. Só criam tabelas, colunas e valores novos de enum (nada que o resto do sistema leia).
- **Compatibilidade:** aditivo para o resto do sistema (módulo novo, prefixo `/laboratory`; 5 cargos novos no campo `role`). **Quebra em relação ao protótipo anterior do laboratório** (veja "O que mudou em relação ao protótipo").
- **Regras do lado da API:** `AGENTS.md`, seção "Laboratório (`/laboratory`)".

Todas as rotas exigem `Authorization: Bearer <token>` e o `X-Tenant` do município, como o resto do sistema. Os dados são sempre do município do token. Erros no formato `{ "statusCode": 409, "error": "Conflict", "message": "..." }`: nos `4xx` a `message` é para mostrar ao usuário.

## Cargos

Cinco valores novos no campo `role` (somam-se a `DEV`, `SECRETARIO`, `DIRETOR`, `RECEPCIONISTA`, `REGULADOR`, `COORDENADOR`, `SETOR_ADMINISTRATIVO`, `MEDICO`, `ENFERMEIRO`, `DENTISTA` e `TESTER`):

`BIOQUIMICO`, `BIOMEDICO`, `TECNICO_LABORATORIO`, `AUXILIAR_LABORATORIO`, `COORDENADOR_LABORATORIO`.

Quem acessa cada grupo de rotas (os cargos de acesso total são `DEV`, `DIRETOR`, `SECRETARIO`, `COORDENADOR`, `REGULADOR`, `SETOR_ADMINISTRATIVO` e `TESTER`):

| Grupo       | Cargos                                                                                                                             | Rotas                                                                                    |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **Ficha**   | acesso total, `COORDENADOR_LABORATORIO`, `RECEPCIONISTA`, `BIOQUIMICO`, `BIOMEDICO`, `TECNICO_LABORATORIO`, `AUXILIAR_LABORATORIO` | ficha, agenda, busca, anotação, exames do pedido, situação, médicos, resumo              |
| **Config**  | acesso total, `COORDENADOR_LABORATORIO`                                                                                            | criar horários, bloquear horário, catálogo de exames, cadastrar insumo e ajustar limites |
| **Laudos**  | Config + `BIOQUIMICO`, `BIOMEDICO`, `TECNICO_LABORATORIO`                                                                          | enviar, confirmar, listar e abrir laudo; equipamentos (cadastro, manutenção, insumos)    |
| **Estoque** | Laudos + `AUXILIAR_LABORATORIO`                                                                                                    | ler o estoque e os equipamentos, movimentar, histórico                                   |
| **Liberar** | `BIOQUIMICO`, `BIOMEDICO`, `COORDENADOR_LABORATORIO` (**fora** do acesso total)                                                    | liberar, devolver e retificar laudo                                                      |
| **Encaixe** | `COORDENADOR_LABORATORIO` (**fora** do acesso total)                                                                               | `POST /laboratory/overbook`                                                              |

Os demais cargos (clínicos das APACs, por exemplo) recebem `403`. O cargo é lido do banco (com cache de até 30 segundos), então uma troca vale quase na hora. Esconda no front o que o cargo não acessa, mas trate o `403`.

## Convenções

- **Quase tudo é `POST` com body**, inclusive leituras com filtro (`/search`, `/calendar`, `/stock/history`, `/reports/list`). São só estas leituras por `GET`: `/doctors`, `/exams`, `/orders`, `/orders/:id`, `/slots`, `/summary`, `/catalog`, `/stock`, `/assets`.
- **Campos opcionais aceitam `null`** (e também podem ser omitidos). `null` e texto em branco significam "não informado". Campos desconhecidos no body são ignorados.
- **Datas:** `YYYY-MM-DD` (dia), `YYYY-MM-DDTHH:mm` (horário, sempre no relógio de Fortaleza, sem fuso) ou ISO 8601 nas respostas.
- **Paginação:** igual à das APACs, documentos e itens (`GET /orders` usa a query string). Nas listagens com `page` no body (`/search` e `/stock/history`) mande `page` (padrão 1) e `pageSize` (padrão 50, máximo 100) e leia `{ "data": [...], "pagination": { "page": 1, "pageSize": 50, "total": 83, "totalPages": 2 } }`.
- **Valores fixos sem acentuação:** todos os valores de enum e de ação abaixo são `MAIÚSCULAS_COM_SUBLINHADO`.

## Valores fixos

| Campo                           | Valores                                                                                                                                                                                                                                                                                                        |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `location`                      | `UNIDADE`, `DOMICILIO`                                                                                                                                                                                                                                                                                         |
| `state` (situação do pedido)    | `ABERTO`, `CANCELADO`, `AUSENTE`, `REALIZADO`                                                                                                                                                                                                                                                                  |
| `result` (resultado, calculado) | `AGUARDANDO_RESULTADO`, `PARCIAL`, `COMPLETO`                                                                                                                                                                                                                                                                  |
| `review` (revisão, calculado)   | `AGUARDANDO_REVISAO`, `SEM_LIBERACAO`, `LIBERACAO_PARCIAL`, `LIBERADO`                                                                                                                                                                                                                                         |
| `operation` (estoque)           | `ENTRADA`, `SAIDA`                                                                                                                                                                                                                                                                                             |
| `events[].action` (histórico)   | `ANOTACAO_INTERNA_SALVA`, `ANOTACAO_INTERNA_REMOVIDA`, `EXAME_INCLUIDO`, `EXAME_REMOVIDO`, `CANCELADO`, `REALIZADO`, `AUSENTE`, `REABERTO`, `ENCAIXE_AUTORIZADO`, `LAUDO_CONFIRMADO`, `RETIFICACAO_ANEXADA`, `LAUDO_LIBERADO`, `LAUDO_RETIFICADO`, `LAUDO_DEVOLVIDO`, `LINK_LAUDO_SOLICITADO`, `PDF_CARREGADO` |

## Ficha e agenda

### `GET /laboratory/doctors` · `GET /laboratory/exams`

`[{ id, name }]` (médicos do município, para o campo "solicitante") e `[{ id, name, category }]` (exames que o município pode pedir: catálogo global menos os que ele desligou).

### `POST /laboratory/orders` — criar ficha

```json
{
  "name": "Maria da Silva",
  "document": "52998224725",
  "requester": "Dr. João",
  "requesterId": null,
  "location": "DOMICILIO",
  "visit": { "street": "Rua A", "number": "10", "district": "Centro", "city": "São José", "reference": null },
  "phone": "83999990000",
  "notes": null,
  "address": null,
  "slotId": null,
  "exams": ["<uuid do exame>"]
}
```

- `document`: **CPF (11 dígitos) ou CNS (15)**, só dígitos. CPF é validado pelos dígitos verificadores (`400 "CPF inválido."`).
- `requesterId`: médico do município (de `/doctors`); quando enviado, o nome dele substitui `requester`.
- `DOMICILIO` exige endereço: ou `visit` completo (rua, número, bairro, cidade) ou `address` em texto. Na `UNIDADE` o endereço é ignorado.
- `slotId`: já reserva o horário (precisa ter vaga, ser da mesma `location` e futuro). Se a reserva falha, **nada é criado**.
- Mesmo documento com nome diferente → `409 "Nome divergente para este documento. Confira o cadastro."`
- Resposta: `{ "id": "<uuid>", "number": 41 }`. O `number` (da ficha) é sequencial **por município**: cada município começa no 1.

### `GET /laboratory/orders` · `GET /laboratory/orders/:id`

A lista é paginada (`?page=1&pageSize=50`, `?search=` pelo nome do paciente e `?status=` pela situação do pedido: `ABERTO`, `CANCELADO`, `AUSENTE`, `REALIZADO`), da ficha mais nova para a mais antiga, e devolve `{ data: [{ id, number, state, created_at, location, patient: { name }, slot: { id, starts_at } | null }], pagination }`.

O detalhe devolve o **CPF/CNS inteiro** e os dados de contato, por isso cada abertura fica no registro de atividade (`LAB_ORDER_VIEWED`). Não abra a ficha em segundo plano nem pré-carregue:

```json
{
  "requester": "Dr. João",
  "requesterId": null,
  "document": "52998224725",
  "phone": "83999990000",
  "address": null,
  "notes": "anotação interna",
  "exams": ["Hemograma"],
  "selections": [{ "name": "Hemograma", "exam_id": "<uuid>" }],
  "events": [{ "action": "LAUDO_CONFIRMADO", "created_at": "..." }],
  "history": [
    {
      "authorized_name": "Coord. Ana",
      "starts_at": "...",
      "previous_at": null,
      "created_at": "...",
      "reason": "texto ou null"
    }
  ]
}
```

`history` é o histórico de agendamentos (`reason` só existe nos encaixes). `404` se a ficha não é do município.

### `POST /laboratory/notes` — anotação interna

`{ "id": "<pedido>", "notes": "texto", "original": "<texto que o front leu>" }` → `{ "id" }`. Texto em branco remove a anotação. Se a anotação mudou desde a leitura, `409 "A anotação mudou. Reabra o pedido para conferir."` — reabra a ficha e mostre o texto atual.

### `POST /laboratory/selection` — trocar exames da ficha

`{ "id": "<pedido>", "exams": ["<uuid>"], "original": ["<uuid>"] }` → `{ "id" }`. `original` são os exames que o front leu. `409` se o pedido não está `ABERTO`, se mudou desde a leitura ou se um exame retirado já tem laudo confirmado; `400 "Exame indisponível."` se um exame novo não está no catálogo do município.

### `GET /laboratory/slots` · `POST /laboratory/slots` · `POST /laboratory/schedule` · `POST /laboratory/block`

- `GET /slots` → horários futuros: `[{ id, location, starts_at, blocked, capacity, remaining }]`.
- `POST /slots` (**Config**) `{ "location", "startsAt": "2030-05-10T08:00", "capacity": 5 }` → `{ id }`. Horário repetido (mesmo local e hora) → `409`.
- `POST /schedule` (**Config**), horários em lote no mesmo dia: `{ "location", "start": "2030-05-10T08:00", "end": "2030-05-10T11:00", "interval": 30, "capacity": 2, "weeks": 4 }` → `{ "count": 12 }` (`weeks` opcional, de 1 a 12, repete no mesmo dia da semana; duplicados são pulados). Só horários futuros.
- `POST /block` (**Config**) `{ "id": "<horário>", "blocked": true }` → `{ id }`. `409` se o horário já tem pedido.

### `POST /laboratory/bookings` e `POST /laboratory/overbook` — agendar

`{ "orderId", "slotId", "previousSlotId": null }` → `{ "id": "<pedido>" }`. `previousSlotId` é o horário atual do pedido (ou `null`): serve para detectar que a agenda mudou.

- `409 "Horário indisponível."` (lotado ou é o mesmo horário), `409 "A agenda mudou. Atualize a ficha."`, `400 "Horário incompatível com o pedido."` (bloqueado, no passado, outro local, pedido não `ABERTO`).
- `POST /overbook` (**Encaixe**) é igual, com `"reason": "texto"` obrigatório (até 500). Só vale com o horário **lotado** (`409 "Há vaga disponível. Faça o agendamento normal."`). Quem autorizou e a justificativa aparecem em `history` do detalhe.

### `POST /laboratory/status` — cancelar, marcar ausência, realizar, reabrir

`{ "id": "<pedido>", "action": "REALIZADO", "slotId": "<horário atual do pedido ou null>" }` → `{ "id" }`.

`action`: `CANCELADO`, `AUSENTE`, `REALIZADO` (a partir de `ABERTO`) e `REABERTO` (a partir de `CANCELADO`/`AUSENTE`). `AUSENTE` e `REALIZADO` só depois do horário do atendimento (`400 "Aguarde o horário do atendimento."`). Pedido com laudo liberado não cancela nem fica ausente (`409`). `slotId` diferente do atual → `409 "A situação do pedido mudou."`

### `GET /laboratory/summary` e `POST /laboratory/calendar`

- `summary`: `{ all, waiting, scheduled, visits, done, missing, pending, released, corrected }`. `scheduled`, `visits` (domicílio) e `done` são **de hoje** (relógio de Fortaleza); os demais são totais do município (`waiting`: abertas sem horário; `missing`/`pending`/`released`/`corrected`: pedidos por situação do laudo).
- `calendar` `{ "month": "2030-05" }` → `[{ id, location, starts_at, capacity, blocked, _count: { orders } }]`.

### `POST /laboratory/search` — busca

```json
{
  "query": "maria",
  "mode": "all",
  "page": 1,
  "pageSize": 50,
  "day": null,
  "location": null,
  "review": null,
  "result": null,
  "state": null,
  "from": null,
  "to": null
}
```

- `mode`: `all` (todas, por data de criação), `agenda` (com horário, por data do horário), `waiting` (abertas sem horário), `results` (voltada a laudos: não traz telefone).
- `query`: nome, número da ficha (até 9 dígitos) ou **CPF/CNS completo** (com ou sem pontuação). Texto vazio = sem filtro.
- `day` filtra um dia; `from`/`to` um período (`YYYY-MM-DD`). `review`: `missing`, `pending`, `released`, `corrected`. `result` e `state` usam os valores fixos acima.
- Resposta `{ data, pagination }` (veja "Convenções"); cada item de `data`:

```json
{
  "id": "...",
  "number": 41,
  "overbooked": false,
  "state": "ABERTO",
  "location": "UNIDADE",
  "created_at": "...",
  "scheduled_for": "... | null",
  "requester": "Dr. João",
  "slot": { "id": "...", "starts_at": "..." },
  "patient": { "name": "Maria da Silva" },
  "documentLabel": "CPF ••• 4725",
  "phone": "83999990000",
  "hasNotes": true,
  "pdfs": 2,
  "updated_at": "...",
  "review": "AGUARDANDO_REVISAO",
  "result": "PARCIAL",
  "address": "só no modo agenda",
  "exams": ["só no modo agenda"]
}
```

O documento **nunca vem inteiro** na busca (só `documentLabel` mascarado); o CPF/CNS completo só no detalhe da ficha.

## Laudos (PDF)

Fluxo completo, com o que o front faz em cada passo:

1. **Enviar:** `POST /laboratory/reports` `{ "id": "<pedido>", "exams": ["<uuid>"], "notes": null }` → `{ "id": "<laudo>", "uploadUrl": "..." }`. Os exames precisam ser do pedido e ainda sem laudo vigente (`409 "Há um laudo para esses exames. Revise ou retifique a versão existente."`); pedido `CANCELADO`/`AUSENTE` → `400`.
2. **Subir o arquivo:** `PUT uploadUrl` com o PDF no corpo e o header `Content-Type: application/pdf`. A URL vale **15 minutos**; o arquivo vai direto ao R2 e não passa pela API.
3. **Confirmar:** `POST /laboratory/reports/confirm` `{ "id": "<laudo>" }` → `{ id }`. A API confere o arquivo no bucket: sem arquivo → `409 "O PDF ainda não foi recebido. Envie o arquivo pela uploadUrl e confirme de novo."`; acima de **20 MB** → `400 "O PDF passa de 20 MB. Envie um arquivo menor."`; não é PDF → `400 "O arquivo enviado não é um PDF válido. Envie o laudo em PDF."`. Nos dois últimos o arquivo é apagado: peça um novo laudo (`POST /reports`) e envie de novo. Só quem enviou confirma. Chamar de novo depois de confirmado é inofensivo.
4. **Conferir o conteúdo (quem vai liberar):** `POST /laboratory/reports/open` `{ "id" }` → `{ "url": "..." }` (link de **5 minutos**; cada pedido fica registrado). Baixe o PDF, calcule o **SHA-256 em hexadecimal minúsculo** dos bytes e envie `POST /laboratory/reports/loaded` `{ "id", "digest": "<64 hex>" }` → `{ id }`. Sem isso a liberação é recusada.
5. **Liberar:** `POST /laboratory/reports/release` `{ "id": "<laudo>", "reviewed": true }` → `{ id }` (**Liberar**). Ou **devolver:** `POST /laboratory/reports/reject` `{ "id", "reason": "..." }` (justificativa obrigatória, até 500).
6. **Retificar um laudo liberado:** `POST /laboratory/reports/correct` `{ "id": "<pedido>", "previous": "<laudo liberado>", "reason": "...", "notes": null }` (**Liberar**) → `{ id, uploadUrl }`. Segue do passo 2 em diante; a nova versão (`version + 1`) só substitui a anterior quando for liberada.

`POST /laboratory/reports/list` `{ "id": "<pedido>" }` → laudos **confirmados** do pedido:

```json
[
  {
    "id": "...",
    "exam_ids": ["<uuid>"],
    "confirmed_at": "...",
    "version": 2,
    "replaces_id": "<laudo anterior ou null>",
    "notes": "texto ou null",
    "correction_reason": "texto ou null",
    "released_at": "... | null",
    "released_name": "Dra. Ana | null",
    "superseded_at": "... | null",
    "rejected_at": "... | null",
    "rejection_reason": "texto ou null"
  }
]
```

Situação de cada laudo: **aguardando revisão** (`released_at` e `rejected_at` nulos), **liberado** (`released_at`), **devolvido** (`rejected_at`) e **substituído** (`superseded_at`, é uma versão antiga). Erros comuns: `409 "Este laudo já foi revisado. Atualize a ficha."`, `409 "Abra o PDF desta versão e confira o conteúdo antes de liberar."`, `409 "Já existe laudo vigente para este exame. Use a retificação."`, `403 "Sem autorização para revisar laudos."`

## Catálogo de exames (Config)

- `GET /laboratory/catalog` → `[{ id, name, category, global, enabled }]`. `global: true` são exames do catálogo comum (o município só liga e desliga).
- `POST /laboratory/catalog` `{ "name", "category" }` → `{ id }` (`409 "Exame já cadastrado."`).
- `POST /laboratory/catalog/toggle` `{ "id", "enabled": false }` → `{ id }`.

## Estoque do laboratório

É **independente do almoxarifado** (`/itens`): insumos, lotes e movimentações próprios.

- `GET /laboratory/stock` (**Estoque**) → `[{ id, name, protocol_number, labStock: { unit, shelf, minimum, lots: [{ id, item_id, code, expiry, amount }] } }]`.
- `POST /laboratory/stock/new` (**Config**) `{ "name", "unit", "shelf", "minimum" }` → `{ item_id, name, protocol_number, unit, shelf, minimum }`. O saldo nasce zerado: só movimentação altera.
- `POST /laboratory/stock` (**Config**) `{ "id": "<item_id>", "unit", "shelf", "minimum" }` → `{ item_id }`.
- `POST /laboratory/stock/move` (**Estoque**) `{ "id": "<item_id>", "operation": "ENTRADA", "code": "L123", "expiry": "2030-12-31", "amount": 10, "destination": "Bancada 2", "note": null }` → `{ id }`. O saldo é **por lote** (`code`, convertido para maiúsculas). Entrada em lote existente soma e exige a mesma validade (`409`); lote vencido só aceita `SAIDA` (`400 "Lote vencido. Registre apenas a baixa."`); saída acima do saldo → `409 "Saldo insuficiente no lote."`
- `POST /laboratory/stock/history` (**Estoque**) `{ "page": 1, "pageSize": 50, "item": null, "from": null, "to": null }` → `{ data: [{ id, item_id, name, lot, operation, amount, actor, destination, note, created_at }], pagination }` (`actor` é o nome de quem movimentou).

## Equipamentos

- `GET /laboratory/assets` (**Estoque**) → `[{ id, code, name, sector, supplies: [{ item_id }], services: [{ id, asset_id, actor, owner, notes, started, expected, finished, finished_by }] }]` (`services` é o histórico de manutenções, a mais recente primeiro; sem `finished` = em manutenção).
- `POST /laboratory/assets` (**Laudos**) `{ "name", "sector", "code" }` → `{ id, code, name, sector }` (`409` se o código já existe).
- `POST /laboratory/assets/supply` (**Laudos**) `{ "id": "<equipamento>", "itemId": "<insumo>", "linked": true }` → `{ id }` (liga ou desliga o insumo ao equipamento).
- `POST /laboratory/assets/repair` (**Laudos**) `{ "id": "<equipamento>", "owner": "Oficina X", "notes": "...", "started": "2030-05-10T08:00", "expected": null }` → `{ id }` (início no passado; `409` se já há manutenção em aberto).
- `POST /laboratory/assets/return` (**Laudos**) `{ "id": "<manutenção>" }` → `{ id }` (encerra a manutenção).

## Registro de atividade

Tudo o que muda dado, e a abertura de ficha e de PDF, aparece em `GET /activity-logs` (auditoria do município) com ações `LAB_*`, por exemplo `LAB_ORDER_CREATED`, `LAB_ORDER_VIEWED`, `LAB_REPORT_RELEASED`, `LAB_REPORT_VIEWED`, `LAB_STOCK_MOVEMENT`. Só ids e contagens: nunca nome, documento, telefone, anotação ou conteúdo do laudo. O front pode mostrar os nomes das ações no filtro da tela de auditoria.

## O que mudou em relação ao protótipo

Se alguma tela já foi escrita contra a primeira versão do laboratório (branch `codex/novos-modulos-icos` antes desta padronização):

- **Valores sem acentuação:** `result` passou de `"Aguardando resultado"`/`"Parcial"`/`"Completo"` para `AGUARDANDO_RESULTADO`/`PARCIAL`/`COMPLETO`; `review` de `"Aguardando revisão"`/`"Sem liberação"`/`"Liberação parcial"`/`"Liberado"` para `AGUARDANDO_REVISAO`/`SEM_LIBERACAO`/`LIBERACAO_PARCIAL`/`LIBERADO`; as ações do histórico `ANOTAÇÃO_INTERNA_*`, `EXAME_INCLUÍDO` e `RETIFICAÇÃO_ANEXADA` perderam o acento. O filtro `result` do `/search` aceita só os valores novos.
- **Respostas de escrita simplificadas:** `/block`, `/status`, `/catalog/toggle`, `/assets/supply`, `/assets/return` e `/reports/release`/`reject` respondem `{ id }` (antes devolviam o resultado cru do banco, como `{ count: 1 }`). `/stock` responde `{ item_id }`.
- **Textos cifrados:** `notes`, `correction_reason` e `rejection_reason` em `/reports/list` continuam com esses nomes (já decifrados); o que mudou foi só o nome das colunas no banco.
- **Cargos de acesso total** (`DIRETOR`, `SECRETARIO`, `COORDENADOR`, `REGULADOR`, `SETOR_ADMINISTRATIVO`, `TESTER`) passam a acessar o laboratório, exceto liberar laudo e encaixe.
- **`null`** é aceito em todo campo opcional.
- **Paginação padronizada:** `GET /orders` (antes um array com as 100 últimas fichas), `/search` e `/stock/history` passam a devolver `{ data, pagination }` (os dois últimos deixam de devolver `{ total, items }` com 25 fixos por página), com `pageSize` opcional (padrão 50, máximo 100).
- **Confirmar laudo:** os erros do `confirm` ficaram específicos (veja o passo 3 do fluxo do laudo). O arquivo recusado (acima de 20 MB ou que não é PDF) é apagado do bucket.

## Tipos TypeScript sugeridos

```ts
export type LabLocation = "UNIDADE" | "DOMICILIO"
export type LabOrderState = "ABERTO" | "CANCELADO" | "AUSENTE" | "REALIZADO"
export type LabResult = "AGUARDANDO_RESULTADO" | "PARCIAL" | "COMPLETO"
export type LabReview = "AGUARDANDO_REVISAO" | "SEM_LIBERACAO" | "LIBERACAO_PARCIAL" | "LIBERADO"
export type LabRole =
  "BIOQUIMICO" | "BIOMEDICO" | "TECNICO_LABORATORIO" | "AUXILIAR_LABORATORIO" | "COORDENADOR_LABORATORIO"

export interface Paginated<T> {
  data: T[]
  pagination: { page: number; pageSize: number; total: number; totalPages: number }
}
export interface LabSearchItem {
  id: string
  number: number
  overbooked: boolean
  state: LabOrderState
  location: LabLocation
  created_at: string
  scheduled_for: string | null
  requester: string
  slot: { id: string; starts_at: string } | null
  patient: { name: string }
  documentLabel: string
  phone: string | null
  hasNotes: boolean
  pdfs: number
  updated_at: string
  review: LabReview
  result: LabResult
  address?: string | null // só no modo agenda
  exams?: string[] // só no modo agenda
}
export interface LabReportItem {
  id: string
  exam_ids: string[]
  confirmed_at: string
  version: number
  replaces_id: string | null
  notes: string | null
  correction_reason: string | null
  released_at: string | null
  released_name: string | null
  superseded_at: string | null
  rejected_at: string | null
  rejection_reason: string | null
}
```

## O que o front precisa fazer

1. Tratar os cinco cargos novos no tipo `Role` e no menu; esconder o que cada grupo não acessa e tratar `403`.
2. Usar os **valores novos sem acentuação** em filtros e rótulos (mapeie para texto amigável na tela).
3. No envio de laudo: `PUT` com `Content-Type: application/pdf`, depois `confirm`; no conferir: SHA-256 do PDF baixado (por exemplo `crypto.subtle.digest("SHA-256", bytes)` em hexadecimal minúsculo) e `loaded` antes de `release`.
4. Reabrir a ficha quando vier `409` de "mudou" (anotação, exames, agenda, situação): a regra é sempre ler de novo e mostrar o estado atual.
5. Não pré-carregar o detalhe da ficha nem o link do PDF: cada abertura é registrada.
