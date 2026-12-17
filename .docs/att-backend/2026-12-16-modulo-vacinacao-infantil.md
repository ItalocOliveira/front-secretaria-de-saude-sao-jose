# Módulo de Vacinação infantil (crianças de 0 a 24 meses)

- **Branch da API:** `feat/vacinacao-fase1-schema` (fase 1) e as próximas fases, uma branch por fase
- **Compatibilidade:** aditivo. Nenhum endpoint existente muda, exceto `GET /notifications` (fase 6, ganha o grupo `vaccination`).
- **Origem:** issue #93. Plano completo da API em `api/docs/PLANO_VACINACAO.md`.

> **Status da API hoje: as 7 fases estão prontas (banco, calendário PNI, profissionais, crianças, doses, conclusão, anotações, agenda, notificações e edição do calendário). Já respondem: `/vaccination/professionals`, `/vaccination/children` (inclusive `conclude` e `outside-plan-notes`), `/vaccination/doses`, `/vaccination/agenda`, `/vaccination/calendar`, `/vaccination/calendar/template` e `/vaccination/vaccines`. `GET /notifications` já traz o grupo `vaccination`. A edição do calendário e das vacinas (`POST`/`PATCH` em `/vaccination/calendar/entries` e `/vaccination/vaccines`) também já responde.**
> Este documento é o **contrato proposto** que o front já pode usar para montar as telas e os tipos. Cada fase publicada
> ganha um aviso em `att-backend`; ajustes de campo que surgirem na implementação serão registrados lá.

| Fase | Conteúdo                                                                 | Situação                                                         |
| ---- | ------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| 1    | Banco, calendário PNI por município, regras de data                      | Pronta                                                           |
| 2    | Profissionais                                                            | **Pronta** (`/vaccination/professionals`, testável na API local) |
| 3    | Crianças (cadastro, listagem, detalhe, inativar) e leitura do calendário | **Pronta** (testável na API local)                               |
| 4    | Doses: agendar, aplicar, corrigir, histórico, concluir, anotações        | **Pronta** (testável na API local)                               |
| 5    | Agenda geral                                                             | **Pronta** (testável na API local)                               |
| 6    | Notificações (`GET /notifications`)                                      | **Pronta** (testável na API local)                               |
| 7    | Edição do calendário e das vacinas pelo município                        | **Pronta** (testável na API local)                               |

## Quem acessa

> **ATENÇÃO — acesso temporário só para os cargos `TESTER` e `DEV`.** Enquanto o módulo não é lançado, **só eles** acessam
> `/vaccination/*` (o `TESTER` também edita o calendário; o `DEV` corrige aplicações e só lê o calendário). Os demais cargos da tabela abaixo recebem `403`
> e voltam a ter o acesso descrito no lançamento. Detalhes e o que o front muda: `2026-12-17-cargo-tester-acesso-vacinacao.md`.
> A tabela abaixo é o desenho final.

| Quem                                                                             | O que pode                                                                         |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `DIRETOR`, `SECRETARIO`, `COORDENADOR`, `MEDICO`, `ENFERMEIRO`, `DEV`            | Todo o módulo (crianças, doses, agenda, profissionais) e **leitura** do calendário |
| `DIRETOR`, `COORDENADOR`, `SECRETARIO`                                           | Além disso, **editam** o calendário e o catálogo de vacinas do município           |
| `SECRETARIO`, `DIRETOR`, `COORDENADOR`, `DEV`                                    | **Corrigem** uma aplicação já registrada (com motivo obrigatório)                  |
| Demais cargos (`RECEPCIONISTA`, `REGULADOR`, `SETOR_ADMINISTRATIVO`, `DENTISTA`) | Sem acesso: `403` nas rotas, esconda o menu                                        |

O `ADMIN` do painel da plataforma **não** tem papel aqui. Todas as rotas exigem `Authorization: Bearer` e o `X-Tenant` já usado no resto do sistema; os dados são sempre do município do token.

## Conceitos que mudam a tela

### Etapas por idade, não 15 meses seguidos

O acompanhamento segue o **Calendário Nacional (PNI)**: as doses se concentram em poucas idades e **um mesmo mês pode ter várias vacinas**.
A tela agrupa as doses por **idade recomendada** (`recommended_age_months`): ao nascer, 2, 3, 4, 5, 6, 7, 9, 12 e 15 meses. Meses sem dose
não aparecem. O calendário é editável pelo município, então **não fixe a lista de idades no front**: monte os grupos a partir da resposta.

### Idade conta desde o nascimento

A **data recomendada** de cada dose é `nascimento + idade do calendário` (`recommended_date`, só informativa). A **data prevista** (`scheduled_date`)
é a que o profissional escolhe, e é ela que define Pendente/Atrasada. `started_at` (data da 1ª dose aplicada) é só informação.

### Situação da dose (a API calcula, não grave no front)

| `situation`              | Quando                                                                              | Cor sugerida |
| ------------------------ | ----------------------------------------------------------------------------------- | ------------ |
| `APLICADA`               | Existe `applied_at`                                                                 | Verde        |
| `AGUARDANDO_AGENDAMENTO` | Sem `scheduled_date` e sem aplicação (nunca fica atrasada)                          | Cinza        |
| `ATRASADA`               | `scheduled_date` anterior a hoje e sem aplicação                                    | Vermelho     |
| `PENDENTE`               | `scheduled_date` de hoje ou futura e sem aplicação (o próprio dia ainda é Pendente) | Amarelo      |

"Hoje" é o dia no fuso de Fortaleza. As datas de calendário trafegam como `"YYYY-MM-DD"`.

### Conclusão só com confirmação do usuário

Aplicar a última dose **não** conclui a criança. A resposta traz `conclusion_pending: true` e o front mostra um aviso com duas saídas:

1. **Aceitar a conclusão** → `POST /vaccination/children/:id/conclude`.
2. **Revisar os dados** → editar/corrigir e confirmar depois (a flag some sozinha se uma correção reabrir uma dose).

Contam para concluir só as doses com `counts_for_completion: true` (influenza e covid-19 **não** contam).

### Nada é apagado

Não existe `DELETE` no módulo. Criança sai do acompanhamento por **concluir** ou **inativar** (reversível, com motivo). Profissional é **desativado**.

## Tipos TS sugeridos

```ts
type VaccinationChildStatus = "EM_ACOMPANHAMENTO" | "CONCLUIDO" | "INATIVO"
type DoseSituation = "APLICADA" | "AGUARDANDO_AGENDAMENTO" | "ATRASADA" | "PENDENTE"
type DoseHistoryAction = "AGENDADA" | "REAGENDADA" | "AGENDAMENTO_CANCELADO" | "APLICADA" | "APLICACAO_CORRIGIDA"

interface VaccinationDose {
  id: string
  vaccine: { code: string; name: string } // nome gravado no momento da aplicação, se já aplicada
  dose_label: string // "1ª dose", "Reforço"...
  recommended_age_months: number
  recommended_date: string // YYYY-MM-DD, informativa
  scheduled_date: string | null
  scheduled_time: string | null // "HH:mm"
  applied_at: string | null
  professional: { id: string; name: string } | null
  situation: DoseSituation
  counts_for_completion: boolean
  notes: string | null
  age_window_warning: "ANTES_DA_JANELA" | "DEPOIS_DA_JANELA" | null // só aviso
}

interface VaccinationChild {
  id: string
  name: string
  birth_date: string
  cpf?: string // só dígitos, quando informado
  cns?: string
  guardian_name: string
  guardian_phone: string
  has_allergy: boolean
  allergy_description: string | null // destaque na tela
  notes: string | null
  status: VaccinationChildStatus
  started_at: string | null // 1ª dose aplicada (informativo)
  concluded_at: string | null
  status_reason: string | null
  age_exceeded: boolean // passou de 24 meses: só aviso
  conclusion_pending: boolean
}

interface VaccinationProfessional {
  id: string
  name: string
  active: boolean
}

interface ChildListItem extends VaccinationChild {
  age_label: string // ex.: "5 meses"
  next_dose: { id: string; vaccine: string; scheduled_date: string | null; situation: DoseSituation } | null
}

interface Paginated<T> {
  data: T[]
  pagination: { page: number; pageSize: number; total: number; totalPages: number }
}
```

**Convenção:** campos de corpo e de resposta em `snake_case`, como em `GET /apacs` e `GET /itens`. Parâmetros de query seguem o padrão já usado (`pageSize`, `startDate`: camelCase), e as chaves dos grupos de `GET /notifications` seguem as existentes (`lowStock`, `vaccination`).

## Endpoints (prefixo `/vaccination`)

### Crianças — fase 3

| Método  | Rota                       | Função                                                                |
| ------- | -------------------------- | --------------------------------------------------------------------- |
| `POST`  | `/children`                | Cadastra a criança e gera as doses do calendário do município         |
| `GET`   | `/children`                | Lista paginada                                                        |
| `GET`   | `/children/:id`            | Detalhe para o modal: dados, doses, indicadores, histórico, anotações |
| `PATCH` | `/children/:id`            | Edita o cadastro (CPF/CNS não mudam)                                  |
| `POST`  | `/children/:id/deactivate` | Inativa. Body: `{ "reason": "…" }`                                    |
| `POST`  | `/children/:id/reactivate` | Reativa (inativa ou concluída). Body: `{ "reason": "…" }`             |

`POST /children` — body:

```json
{
  "name": "ANA CLARA SOUZA",
  "birth_date": "2026-09-10",
  "cpf": null,
  "cns": "898001234567890",
  "guardian_name": "MARIA SOUZA",
  "guardian_phone": "83999990000",
  "has_allergy": true,
  "allergy_description": "Alergia a proteína do leite de vaca",
  "notes": null
}
```

Respostas: `POST` → `201` e `PATCH`, `deactivate` e `reactivate` → `200`, todas com o **mesmo formato do detalhe** (`child`, `doses`, `indicators`, `outside_plan_notes`), então o front atualiza a tela sem refazer o `GET`. `cpf` e `cns` só aparecem em `child` quando foram informados. O telefone volta só com dígitos (a máscara é do front).

Regras de validação (`400`):

- `birth_date` não pode ser futura e a criança não pode ter **mais de 24 meses completos** → `"Criança com mais de 24 meses não pode ser cadastrada neste módulo."`. O aviso visual antes de enviar é do front; a API é a palavra final.
- CPF e CNS são **opcionais**; se vierem, CPF com 11 dígitos e dígitos verificadores válidos (`"CPF inválido."`), CNS com 15 dígitos. CPF/CNS repetido no município → `409`.
- `has_allergy: true` exige `allergy_description` (`400`). Com `false`, a API grava `null`.
- `guardian_name`, `guardian_phone` (DDD + número, 10 ou 11 dígitos; a API aceita máscara) e `name` obrigatórios. Espaços repetidos nos nomes são normalizados.
- `birth_date` precisa vir como `YYYY-MM-DD`; outro formato (`2026-07`) → `400`.

`PATCH /children/:id` aceita `name`, `birth_date`, `guardian_name`, `guardian_phone`, `has_allergy`, `allergy_description` e `notes`. Body vazio → `400`; o nascimento também respeita o limite de 24 meses e não pode ficar **depois de uma aplicação já registrada**. `cpf` e `cns` enviados no `PATCH` são ignorados. Mudar o nascimento recalcula as datas recomendadas.

`deactivate` e `reactivate`: `reason` obrigatório (até 500 caracteres). Inativar só vale para criança em acompanhamento; reativar só para inativa ou concluída (outro estado → `409`). Criança de outro município ou inexistente → `404`.

`GET /children` — query: `page`, `pageSize` (máx. 100), `search` (nome da criança ou do responsável; CPF/CNS só por valor completo, com ou sem máscara), `status` (padrão `EM_ACOMPANHAMENTO`),
`situation` (`ATRASADA`, `PENDENTE` ou `AGUARDANDO_AGENDAMENTO`) e `nextFrom` / `nextTo` (`YYYY-MM-DD`). Os dois últimos filtram crianças que têm **ao menos uma dose não aplicada** nessa situação / com data prevista no período; não é a "próxima dose". Data inválida → `400`. Ordem: nome. Resposta `Paginated<ChildListItem>`; cada item traz `age_label` e `next_dose` (a de data prevista mais próxima; sem nenhuma agendada, a primeira pela idade; `null` se tudo aplicado).

`GET /children/:id` — resposta:

```json
{
  "child": {
    "id": "…",
    "name": "ANA CLARA SOUZA",
    "status": "EM_ACOMPANHAMENTO",
    "conclusion_pending": false,
    "age_exceeded": false
  },
  "doses": [
    {
      "id": "…",
      "vaccine": { "code": "BCG", "name": "BCG" },
      "dose_label": "Dose única",
      "recommended_age_months": 0,
      "situation": "APLICADA"
    }
  ],
  "indicators": {
    "total": 23,
    "aplicadas": 4,
    "pendentes": 10,
    "atrasadas": 1,
    "aguardando_agendamento": 8,
    "progress_percent": 17.4
  },
  "outside_plan_notes": [{ "id": "…", "text": "…", "user_name": "Dr. João", "created_at": "2026-12-16T12:00:00.000Z" }]
}
```

`outside_plan_notes` vem vazio até a fase 4 (as anotações ainda não podem ser criadas). `doses` vem ordenada por idade recomendada e cada dose já traz `situation`, `recommended_date` e `age_window_warning`.

Abrir o detalhe de uma criança **fica registrado** no log de atividade do município (leitura de dado de saúde). Os indicadores contam **todas** as doses da criança (inclusive influenza e covid-19); `progress_percent` = aplicadas ÷ total.

### Doses — fase 4

Prefixo `/vaccination/doses`. O `:id` é o id da **dose** (vem em `doses[].id` do detalhe da criança).

| Método  | Rota                         | Quem                                          | Função                                                                                                                         |
| ------- | ---------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `PUT`   | `/doses/:id/schedule`        | Todo o módulo                                 | Agenda ou reagenda. Body: `{ "scheduled_date": "2027-01-10", "scheduled_time": "09:30" }` (`scheduled_time` opcional, `HH:mm`) |
| `POST`  | `/doses/:id/cancel-schedule` | Todo o módulo                                 | Cancela o agendamento (volta a `AGUARDANDO_AGENDAMENTO`). Sem body                                                             |
| `POST`  | `/doses/:id/apply`           | Todo o módulo                                 | Registra a aplicação. Body: `{ "applied_at": "2027-01-11", "professional_id": "…", "notes": null }`                            |
| `PATCH` | `/doses/:id/application`     | `SECRETARIO`, `DIRETOR`, `COORDENADOR`, `DEV` | Corrige (ou desfaz) a aplicação. `reason` obrigatório (até 500)                                                                |
| `GET`   | `/doses/:id/history`         | Todo o módulo                                 | Histórico de agendamentos, aplicações e correções                                                                              |

**Resposta de `schedule`, `cancel-schedule`, `apply` e `PATCH application`:** `200` com o **mesmo formato do detalhe da criança** (`child`, `doses`, `indicators`, `outside_plan_notes`) **mais `dose`** (a dose que acabou de mudar). Não precisa refazer o `GET`: use `child.conclusion_pending` e `indicators` direto dessa resposta.

Regras (`400` salvo indicação):

- Agendar/reagendar só dose **não aplicada** (`409` se já aplicada), com data **não passada**. Reenviar a mesma data e horário → `400`. Cada ação entra no histórico; nada é apagado.
- `scheduled_time` é opcional; mandar `null` ou omitir limpa o horário. Hora fora de `HH:mm` → `400`.
- Cancelar dose sem agendamento → `409`.
- Aplicar: `applied_at` `YYYY-MM-DD`, **não futura** e **não anterior ao nascimento**; `professional_id` obrigatório, de profissional **ativo do município** (`400` se não existir ou estiver desativado). Dose já aplicada → `409`. `notes` opcional (até 1000).
- **Pode aplicar fora de ordem** (etapa posterior antes da anterior). Não bloqueie no front.
- Fora da janela de idade do PNI (ex.: rotavírus) a dose traz `age_window_warning` (`ANTES_DA_JANELA` / `DEPOIS_DA_JANELA`), só para **exibir um alerta**; o registro é aceito.
- A data prevista (`scheduled_date`) **não é apagada** ao aplicar: ela e `applied_at` são campos separados.
- A primeira aplicação grava `child.started_at` (informativo). Aplicar uma dose em data anterior recua o `started_at`; corrigir ou desfazer recalcula.
- **Dose de criança concluída ou inativa → `409`** ("Reative-a para alterar as doses"). Vale para agendar, cancelar, aplicar e corrigir.
- **Não existe aplicação fora do calendário.** Vacina aplicada fora do plano vira **anotação de texto** (abaixo).

`PATCH /doses/:id/application` — só o que vier no body é alterado:

```json
{ "reason": "Data digitada errada", "applied_at": "2026-12-09", "professional_id": "…", "notes": "…" }
```

- Dose ainda não aplicada → `409`. Nenhum dos três campos → `400`. Sem permissão → `403`.
- **Desfazer a aplicação** (lançada na criança errada, por exemplo): `{ "reason": "…", "applied_at": null }`. A dose volta a não aplicada, mantendo a data prevista, e o `conclusion_pending` da criança é recalculado. Com `applied_at: null`, mandar `professional_id` ou `notes` → `400`.
- Médico e enfermeiro não veem o botão de corrigir (a API devolve `403`).

`GET /doses/:id/history` → `{ "data": [ { "id", "action", "previous_date", "previous_time", "new_date", "new_time", "reason", "user_name", "created_at" } ] }`, mais recente primeiro. `action`: `AGENDADA`, `REAGENDADA`, `AGENDAMENTO_CANCELADO`, `APLICADA`, `APLICACAO_CORRIGIDA` (o `reason` só vem nas correções). `user_name` é o nome de quem fez, gravado na hora.

### Conclusão — fase 4

`POST /children/:id/conclude` — body **opcional** `{ "notes": "…" }` (até 500; pode chamar sem body). Passa a criança para `CONCLUIDO` (`concluded_at` preenchido, `notes` em `status_reason`) e responde `200` com o detalhe.

- A conclusão **nunca é automática**. Quando a última dose obrigatória é aplicada, a resposta do `apply` traz `child.conclusion_pending: true` e o front abre o aviso na hora; o mesmo campo vem no detalhe e na listagem. O usuário **aceita** (`conclude`) ou **revisa** (edita dados, corrige aplicações) e confirma depois.
- Se uma correção desfizer uma aplicação obrigatória, `conclusion_pending` volta a `false` sozinho.
- Doses com `counts_for_completion: false` (influenza e covid-19) **não** entram: a criança pode concluir com elas pendentes.
- `409`: dose obrigatória sem aplicação, criança já concluída, ou criança inativa ("Reative a criança antes de concluir").
- Concluída continua consultável com `?status=CONCLUIDO` e pode ser **reativada** (`POST /children/:id/reactivate`, com `reason`), voltando a `EM_ACOMPANHAMENTO`. Nada é apagado.

### Anotações "fora do plano" — fase 4

| Método | Rota                               | Função                                                                     |
| ------ | ---------------------------------- | -------------------------------------------------------------------------- |
| `GET`  | `/children/:id/outside-plan-notes` | Lista (mais recentes primeiro)                                             |
| `POST` | `/children/:id/outside-plan-notes` | Adiciona. Body: `{ "text": "Aplicada dose X em …" }` (até 1000 caracteres) |

`GET` → `{ "data": [ { "id", "text", "user_name", "created_at" } ] }`. `POST` → `201` com a anotação criada; texto vazio ou só espaços → `400`; mais de 1000 caracteres → `400`; criança de outro município ou inexistente → `404`. Qualquer cargo do módulo lê e adiciona, e vale também para criança concluída ou inativa. As anotações vêm também no `outside_plan_notes` do detalhe.

É só texto, com data e autor. **Não edita nem apaga** (uma anotação errada se corrige com outra). Não entra em agenda, indicadores, notificações nem conclusão.

### Profissionais — fase 2

| Método  | Rota                 | Função                                                                |
| ------- | -------------------- | --------------------------------------------------------------------- |
| `GET`   | `/professionals`     | Lista paginada, com `search` por nome (`?active=true` para o seletor) |
| `POST`  | `/professionals`     | Cria. Body: `{ "name": "…" }`. Nome repetido no município → `409`     |
| `PATCH` | `/professionals/:id` | Edita nome ou `active`                                                |

Resposta de um profissional (igual na criação, na edição e em cada item de `data` da listagem): `{ "id", "name", "active", "created_at", "updated_at" }`.
Erros: `400` (nome vazio, ou `PATCH` sem `name` nem `active`), `404` (id inexistente), `409` (nome repetido no município, sem diferenciar maiúsculas e acentos de caixa). Espaços nas pontas e repetidos são normalizados pela API.

Cadastro **independente** (não é usuário do sistema); qualquer cargo do módulo cria e edita. Para cadastrar na tela de aplicação sem perder o formulário:
chame o `POST /professionals`, selecione o profissional retornado e siga com o `apply`. Não há `DELETE`: profissional que saiu da equipe fica `active: false`
(some do seletor, continua no histórico).

### Agenda geral — fase 5

`GET /vaccination/agenda` — todo o módulo. Query:

| Parâmetro        | Função                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| `from`, `to`     | `YYYY-MM-DD`, **sempre juntos**, no máximo **366 dias** (inclusive). Filtram a **data prevista** |
| `situation`      | `ATRASADA`, `PENDENTE` ou `APLICADA`                                                             |
| `professionalId` | Aplicações feitas por esse profissional (só dose aplicada tem profissional)                      |
| `childId`        | Só as doses dessa criança                                                                        |

- Sem `from`/`to` só vale com `situation=ATRASADA`: devolve **todas as atrasadas**, de qualquer data (use para a seção "atrasadas"). Qualquer outro caso sem período → `400`.
- `PENDENTE` = não aplicada com data de hoje em diante; `ATRASADA` = não aplicada com data anterior a hoje; `APLICADA` = aplicada que tinha data prevista. Sem `situation`, vêm as três.
- Só entram crianças **em acompanhamento** (inativas e concluídas ficam fora) e só doses **com data prevista** (doses "aguardando agendamento" não aparecem na agenda: use a listagem de crianças com `situation=AGUARDANDO_AGENDAMENTO`).
- Não é paginada: o calendário mensal precisa do período inteiro. Mais de 5000 linhas → `400` ("Reduza o intervalo ou use filtros").
- Ordem: data, depois horário (**sem horário vem depois** do horário marcado do mesmo dia), depois id.

Resposta:

```json
{
  "period": { "from": "2026-12-01", "to": "2026-12-31" },
  "total": 3,
  "data": [
    {
      "dose_id": "…",
      "child": {
        "id": "…",
        "name": "ANA CLARA SOUZA",
        "birth_date": "2026-08-10",
        "guardian_name": "MARIA SOUZA",
        "guardian_phone": "83988881111",
        "has_allergy": false
      },
      "vaccine": { "code": "BCG", "name": "BCG" },
      "dose_label": "Dose única",
      "recommended_age_months": 0,
      "scheduled_date": "2026-12-16",
      "scheduled_time": "14:00",
      "applied_at": null,
      "professional": null,
      "situation": "PENDENTE"
    }
  ]
}
```

`period` é `null` no pedido só de atrasadas. A alergia vem só como `has_allergy` (a descrição fica no detalhe da criança). Para abrir a dose, use `dose_id` com as rotas de `/vaccination/doses/:id/*` e `child.id` com `GET /vaccination/children/:id`. Erros: `400` (período ausente, só um dos dois, `from` depois de `to`, mais de 366 dias, data inválida, `situation` fora da lista), `401`, `403`.

### Notificações — fase 6

`GET /notifications` passa a ser acessível também a `MEDICO` e `ENFERMEIRO`. **Cada grupo vem `null` para o cargo que não o enxerga**, e o `total` do badge soma só os grupos visíveis:

| Cargo                               | `lowStock` / `urgentApacs` | `support` | `vaccination` |
| ----------------------------------- | -------------------------- | --------- | ------------- |
| `DEV`, `DIRETOR`, `SECRETARIO`      | sim                        | sim       | sim           |
| `COORDENADOR`                       | sim                        | `null`    | sim           |
| `REGULADOR`, `SETOR_ADMINISTRATIVO` | sim                        | `null`    | **`null`**    |
| `MEDICO`, `ENFERMEIRO`              | **`null`**                 | `null`    | sim           |
| `RECEPCIONISTA` e demais            | `403`                      | —         | —             |

> **Mudança de tipo:** `lowStock` e `urgentApacs` agora podem ser `null` (para médico e enfermeiro), e `vaccination` é novo. Trate `null` nos quatro grupos antes de somar ou desenhar. Os cargos que já usavam o dashboard continuam recebendo `lowStock`/`urgentApacs` como antes.

```json
{
  "total": 5,
  "lowStock": null,
  "urgentApacs": null,
  "support": null,
  "vaccination": {
    "overdue": {
      "count": 1,
      "items": [
        {
          "dose_id": "…",
          "child_id": "…",
          "child_name": "Ana Clara Souza",
          "vaccine": "Rotavírus humano",
          "dose_label": "2ª dose",
          "scheduled_date": "2026-12-13",
          "scheduled_time": null
        }
      ]
    },
    "today": {
      "count": 3,
      "items": [
        {
          "dose_id": "…",
          "child_id": "…",
          "child_name": "Ana Clara Souza",
          "vaccine": "Pneumocócica 10-valente",
          "dose_label": "1ª dose",
          "scheduled_date": "2026-12-16",
          "scheduled_time": "08:00"
        }
      ]
    },
    "pendingConclusion": { "count": 1, "items": [{ "child_id": "…", "child_name": "Bruno Lima" }] }
  }
}
```

- `overdue`: dose não aplicada com data prevista **anterior a hoje** (mais antigas primeiro). `today`: não aplicada com data de hoje (por horário; sem horário por último). `pendingConclusion`: criança em acompanhamento com todas as doses obrigatórias aplicadas, esperando o usuário aceitar a conclusão.
- `items` traz só os **10 primeiros**; `count` é o total real. O `total` soma `overdue + today + pendingConclusion` (mais `lowStock` e `urgentApacs` para quem os vê); `support` continua fora.
- Alertas calculados na hora, sem "lida": somem sozinhos quando a dose é aplicada, o agendamento é cancelado ou remarcado, ou a conclusão é aceita. Só entram crianças **em acompanhamento**.
- Os itens não trazem CPF, CNS, alergia nem dados do responsável. Para abrir, use `dose_id` com `/vaccination/doses/:id/*` e `child_id` com `GET /vaccination/children/:id`.

### Calendário e vacinas — fases 3 (leitura) e 7 (edição)

| Método  | Rota                            | Quem                                   | Função                                                                     |
| ------- | ------------------------------- | -------------------------------------- | -------------------------------------------------------------------------- |
| `GET`   | `/calendar`                     | Todo o módulo                          | Calendário do município, agrupado por idade (`?active=true\|false` filtra) |
| `GET`   | `/calendar/template`            | Todo o módulo                          | Padrão PNI, para comparar                                                  |
| `POST`  | `/calendar/entries`             | `DIRETOR`, `COORDENADOR`, `SECRETARIO` | Cria entrada (vacina, dose, idade…)                                        |
| `PATCH` | `/calendar/entries/:id`         | idem                                   | Edita idade, janela, observação, `active`, `counts_for_completion`         |
| `POST`  | `/calendar/entries/:id/restore` | idem                                   | Restaura a entrada ao padrão PNI                                           |
| `GET`   | `/vaccines`                     | Todo o módulo                          | Catálogo de vacinas do município (`?active` filtra)                        |
| `POST`  | `/vaccines`                     | `DIRETOR`, `COORDENADOR`, `SECRETARIO` | Cria vacina (`code` não muda depois)                                       |
| `PATCH` | `/vaccines/:id`                 | idem                                   | Edita nome ou `active`                                                     |

**Leitura (já disponível na fase 3):**

- `GET /calendar` → `{ "groups": [ { "recommended_age_months": 2, "entries": [ { "id", "template_code", "vaccine": { "id", "code", "name", "active" }, "dose_label", "recommended_age_months", "min_age_days", "max_age_days", "notes", "counts_for_completion", "active" } ] } ] }`. Uma idade pode ter várias vacinas.
- `GET /calendar/template` → mesmo formato, sem `id`/`active`; a entrada traz `code` e `vaccine: { code, name }`.
- `GET /vaccines` → `{ "data": [ { "id", "code", "name", "active", "created_at", "updated_at" } ] }`.
- Município criado depois da migration ganha a cópia do padrão PNI na primeira chamada de calendário, vacinas ou cadastro de criança. O front não faz nada.

**Edição (só `DIRETOR`, `COORDENADOR` e `SECRETARIO`; os demais recebem `403`):**

`POST /vaccines` — body `{ "name": "Dengue (Qdenga)", "code": "DENGUE" }`. O `code` é opcional: sem ele a API gera do nome (`DENGUE_QDENGA`: maiúsculas, sem acento, `_`). Aceita 2 a 60 letras, números ou `_` e **não muda depois**. Resposta `201` com a vacina. Nome repetido (sem diferenciar maiúsculas) ou código repetido no município → `409`.

`PATCH /vaccines/:id` — body com `name` e/ou `active`. `code` enviado é ignorado. Resposta `200` com a vacina. Body vazio → `400`; nome de outra vacina → `409`; id de outro município → `404`.

`POST /calendar/entries` — cria uma dose do calendário:

```json
{
  "vaccine_id": "…",
  "dose_label": "1ª dose",
  "recommended_age_months": 10,
  "min_age_days": 300,
  "max_age_days": 600,
  "notes": "Campanha municipal",
  "counts_for_completion": true
}
```

- `recommended_age_months` inteiro de 0 a 24. `min_age_days` e `max_age_days` são opcionais (`null` = sem janela), de 0 a 1000, e o mínimo não pode passar do máximo (`400`). `counts_for_completion` padrão `true`. A vacina precisa existir no município e estar ativa (`400`).
- Já existir o mesmo rótulo para a vacina → `409`. Várias vacinas na mesma idade são normais. Resposta `201` no mesmo formato de `GET /calendar` (`entries[]`).

`PATCH /calendar/entries/:id` — qualquer um de `dose_label`, `recommended_age_months`, `min_age_days`, `max_age_days`, `notes`, `counts_for_completion`, `active`. A **vacina da entrada não muda**. Body vazio → `400`; rótulo já usado → `409`. Resposta `200` com a entrada.

`POST /calendar/entries/:id/restore` (sem body) — devolve rótulo, idade, janela, observação e `counts_for_completion` ao **padrão PNI**. **Não** mexe em `active` nem na vacina. Entrada criada pelo município não tem padrão → `409`. Resposta `200` com a entrada. Use `GET /calendar/template` para mostrar a comparação antes de restaurar.

Cada edição grava no log de atividade do município o **antes e o depois** de cada campo (`GET /activity-logs`). Edição sem mudança real responde `200` e não grava nada.

**Efeito das edições (mostre isso na tela de edição):**

- Criar ou ativar vale **só para crianças cadastradas depois**.
- Desativar vale **só para crianças cadastradas depois**: quem já está no sistema mantém todas as doses que já tinha, aplicadas ou pendentes.
- Mudar idade, janela ou observação de uma entrada altera a **data recomendada exibida** nas doses ainda não aplicadas das crianças existentes. Dose já aplicada guarda o nome da vacina e da dose daquele momento.
- **Exceção importante:** `counts_for_completion` é lido na hora de calcular a conclusão. Mudá-lo **vale também para crianças já cadastradas** (o aviso `conclusion_pending` delas muda na hora). Avise isso na tela, ao lado do campo.
- Entrada com dose aplicada nunca é excluída, só desativada. Toda mudança fica no log de atividade do município (quem, quando, antes e depois).

Médico, enfermeiro e `DEV` só consultam: esconda os botões de edição para eles.

## Padrão PNI carregado (rascunho em validação)

Carga inicial de 0 a 15 meses (28 doses). **A equipe de saúde ainda valida a tabela** (`api/docs/VALIDACAO_CALENDARIO_PNI.pdf`); como cada município edita a própria cópia, ajustes não exigem deploy.

| Idade     | Vacinas                                                                         |
| --------- | ------------------------------------------------------------------------------- |
| Ao nascer | BCG, Hepatite B                                                                 |
| 2 meses   | Penta, VIP, Rotavírus, Pneumocócica 10v (1ª dose)                               |
| 3 meses   | Meningocócica C (1ª)                                                            |
| 4 meses   | Penta, VIP, Rotavírus, Pneumocócica 10v (2ª dose)                               |
| 5 meses   | Meningocócica C (2ª)                                                            |
| 6 meses   | Penta (3ª), VIP (3ª), Covid-19 (1ª)\*, Influenza (1ª)\*                         |
| 7 meses   | Covid-19 (2ª)\*, Influenza (2ª)\*                                               |
| 9 meses   | Febre amarela, Covid-19 (3ª)\*                                                  |
| 12 meses  | Pneumocócica 10v (reforço), Meningocócica ACWY (reforço), Tríplice viral (1ª)   |
| 15 meses  | Tríplice viral (2ª), Hepatite A, DTP (1º reforço), VIP (reforço), Varicela (1ª) |

\* Não contam para concluir o acompanhamento (`counts_for_completion: false`).

## O que o front precisa fazer

1. Criar o módulo "Vacinação infantil" no menu, visível só para `DIRETOR`, `SECRETARIO`, `COORDENADOR`, `MEDICO`, `ENFERMEIRO` e `DEV`.
2. **Listagem de crianças** com busca, filtros (situação, período da próxima dose) e a próxima dose; clique no nome abre o **modal** de acompanhamento.
3. **Modal:** dados da criança e do responsável, **alergia em destaque**, doses **agrupadas por idade** (várias vacinas por grupo), situação em cores, indicadores/barra de progresso e histórico.
4. **Cadastro e edição de criança**, com campo de alergia condicional, observações no padrão da APAC e aviso (só visual) para mais de 24 meses.
5. **Agendar/reagendar/cancelar** e **registrar aplicação** (com seletor de profissional e criação inline, sem perder o formulário).
6. **Aviso de conclusão** quando `conclusion_pending: true`, com "Aceitar conclusão" e "Revisar dados".
7. **Agenda geral** (calendário mensal, lista do dia e atrasadas, filtros por criança, profissional e situação).
8. **Cadastro de profissionais** (lista, busca, criar, editar, desativar).
9. **Anotações fora do plano** no modal da criança.
10. **Tela de calendário** (leitura para todos, edição para `DIRETOR`/`COORDENADOR`/`SECRETARIO`).
11. **Sino de notificações** com o grupo `vaccination`, inclusive para médico e enfermeiro.
12. Tratar `400` (validação), `403`, `404` e `409` com as mensagens da API; `401`/`403` como no resto do sistema.
