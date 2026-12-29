# Prontuário global: busca de pacientes e linha do tempo

Branch `feat/prontuario-global-linha-do-tempo`. Sem migration. Em teste: **só o `TESTER`**. Os endpoints de paciente são novos.

## Quem aparece

**Prontuário global:** todo médico vê qualquer paciente do município, com o histórico inteiro. Não é preciso ter pedido exame
dele. Paciente inexistente ou de outro município: `404`.

## O que mudou em rotas que já existiam

- **Evoluções:** `GET /prontuario/evolutions?patientId=` traz as concluídas de **todos** os médicos, mais os rascunhos de quem
  consulta. `GET /prontuario/evolutions/:id` abre a concluída de um colega. Criar vale para qualquer paciente. As respostas
  ganharam `mine: boolean`: **editar, concluir e retificar continuam só do autor** (`404` para os demais), então esconda esses
  botões quando `mine` for `false`.
- **Laudos:** `open`, `loaded` e a análise passam a aceitar qualquer laudo liberado do município. Cada médico tem a própria
  leitura e análise. A fila `GET /prontuario/lab-reports` continua só com os pedidos em que ele é o solicitante.
- **Ainda não:** ver a análise de um colega, editar a evolução de outro, abrir pendência, retorno ou conversa de esclarecimento
  que não são seus.

## `POST /prontuario/patients/search`

Corpo: `{ "search": "maria", "page": 1, "pageSize": 50 }` (tudo opcional). `search` com 11 dígitos é CPF, com 15 é CNS
(pontuação é ignorada); o resto é nome (sem diferenciar maiúsculas nem acentos). Ordem alfabética.

```ts
type PatientSummary = {
  id: string
  name: string
  cpf: string | null
  cns: string | null
  birthDate: string | null // AAAA-MM-DD
  age: number | null
}
// resposta: { data: PatientSummary[], pagination: { page, pageSize, total, totalPages } }
```

## `GET /prontuario/patients/:id`

`PatientSummary` mais `phone`, `municipality` e `nextReturnAt` (próximo retorno agendado do paciente, ou `null`).

## `GET /prontuario/patients/:id/timeline`

Query opcional: `type`, `from`, `to` (`AAAA-MM-DD`), `page`, `pageSize`. Do mais novo para o mais antigo.

Todo item tem `type`, `id` (do registro de origem) e `occurredAt`. **Não traz texto clínico**: abra o registro pela rota dele.

| `type`               | O que traz                                                                        | O que entra                        |
| -------------------- | --------------------------------------------------------------------------------- | ---------------------------------- |
| `APAC`               | `code`, `procedure`, `status`, `priority`, `acs`, `unit`, `note`, `hasPdf`        | todas                              |
| `PENDENCIA_APAC`     | `apacId`, `round`, `reason`, `status`, `authorName`                               | todas                              |
| `PEDIDO_LABORATORIO` | `code`, `exams`, `status`, `location`, `scheduledFor`, `authorName`               | todos                              |
| `LAUDO`              | `orderId`, `exams`, `version`, `readAt`, `analyzedAt`, `authorName`               | liberados e vigentes               |
| `EVOLUCAO`           | `version`, `status` (`RASCUNHO`/`CONCLUIDA`), `authorName`, `mine`                | concluídas e os próprios rascunhos |
| `RETORNO`            | `status`, `location`, `suggestedFrom`, `suggestedTo`, `scheduledAt`, `authorName` | todos                              |

`readAt` e `analyzedAt` são de quem está consultando.

### Tipos dos itens

```ts
type Base = { id: string; occurredAt: string } // ISO 8601
type TimelineItem = Base &
  (
    | {
        type: "APAC"
        code: string
        procedure: string
        status: string
        priority: string
        acs: string
        unit: string | null
        note: string | null
        hasPdf: boolean
      }
    | { type: "PENDENCIA_APAC"; apacId: string; round: number; reason: string; status: string; authorName: string }
    | {
        type: "PEDIDO_LABORATORIO"
        code: string
        exams: string[]
        status: string
        location: string
        scheduledFor: string | null
        authorName: string
      }
    | {
        type: "LAUDO"
        orderId: string
        exams: string[]
        version: number
        readAt: string | null
        analyzedAt: string | null
        authorName: string | null
      }
    | { type: "EVOLUCAO"; version: number; status: "RASCUNHO" | "CONCLUIDA"; authorName: string; mine: boolean }
    | {
        type: "RETORNO"
        status: string
        location: string
        suggestedFrom: string
        suggestedTo: string | null
        scheduledAt: string | null
        authorName: string
      }
  )
// resposta: { data: TimelineItem[], pagination }
```

### O que dá para abrir a partir de um item

| Item                                        | Como abrir                                             | Limite                                  |
| ------------------------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `LAUDO`                                     | `POST /prontuario/lab-reports/open` e depois `/loaded` | qualquer médico                         |
| `EVOLUCAO`                                  | `GET /prontuario/evolutions/:id`                       | concluída de todos, rascunho só o autor |
| `APAC`, `PENDENCIA_APAC`, `RETORNO`, pedido | rotas já existentes, com as regras de acesso de sempre | mostre só o resumo se a rota recusar    |

## Erros

| Status | Quando                                                         |
| ------ | -------------------------------------------------------------- |
| `400`  | `Período inválido.` ou campo fora do formato                   |
| `401`  | sem sessão                                                     |
| `403`  | cargo sem acesso (hoje, qualquer um que não seja `TESTER`)     |
| `404`  | `Paciente não encontrado.` (inexistente ou de outro município) |

## Edição das evoluções

Cada médico **adiciona** as próprias, para qualquer paciente, e **retifica** as próprias (nova versão com justificativa; a
anterior fica guardada). `GET /prontuario/evolutions?patientId=&history=true` traz também as versões substituídas. A API não
calcula a diferença entre versões: para mostrar o que mudou, abra as duas e compare no front.

A APAC traz só a situação atual, sem o histórico de mudanças. Vacinação e documentos não entram.

## O que o front faz

- Tela de pacientes com a busca; abrir um paciente chama a ficha e a linha do tempo.
- Filtros por tipo e período na linha do tempo.
- Esconder editar, concluir e retificar quando `mine` for `false`.
- Não colocar o texto pesquisado na URL da página.
