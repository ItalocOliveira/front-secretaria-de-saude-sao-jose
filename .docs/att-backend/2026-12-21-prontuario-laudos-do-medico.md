# Prontuário: fila de laudos do médico e primeira leitura

- **Estado:** implementado na API (migrations `20261221140000_lab_report_reads` e `20261221150000_lab_report_analyses`,
  **aditivas**: aplique em produção **antes** do deploy; sem elas `POST /laboratory/reports/list` responde `500`, porque lê as
  tabelas novas). Issue #98.
- **Compatibilidade:** aditivo. Rotas novas em `/prontuario`; `POST /laboratory/reports/list` ganha três campos por laudo.
- **Quem acessa:** **em fase de teste, só `TESTER`** (`PRONTUARIO_LAB_ROLES`); os demais recebem `403`. Na liberação entram `MEDICO` e
  `DEV`. O médico vem **sempre do token**: a fila mostra só os laudos liberados dos pedidos em que ele é o solicitante
  (`requesterId` da ficha do laboratório). Chave extra na query (`requester_id`...) é descartada. Quem não pediu exame nenhum
  recebe fila vazia (`200`).
- **Não depende** da regra de "vínculo assistencial", que continua pendente de confirmação externa (`docs/PENDENCIAS.md`).
- **Erros:** `{ statusCode, error, message }`; mostre a `message`. Laudo de outro médico, rascunho, não liberado ou devolvido
  responde `404` (como se não existisse).

## Resumo

| Rota                                             | O que faz                                                 |
| ------------------------------------------------ | --------------------------------------------------------- |
| `GET /prontuario/lab-reports`                    | Fila paginada de laudos liberados do médico, com filtros  |
| `POST /prontuario/lab-reports/open`              | Link do PDF (5 min). **Não** conta como leitura           |
| `POST /prontuario/lab-reports/loaded`            | Registra a **primeira leitura**, depois de o PDF carregar |
| `GET /prontuario/lab-reports/:id/analysis`       | Lê a própria análise (rascunho ou concluída)              |
| `POST /prontuario/lab-reports/analysis/draft`    | Salva o rascunho da avaliação                             |
| `POST /prontuario/lab-reports/analysis/conclude` | "Marcar como analisado"                                   |

## Fila: `GET /prontuario/lab-reports`

Query (todos opcionais): `page` (1), `pageSize` (50, máx. 100), `search` (nome do paciente), `document` (CPF de 11 ou CNS de 15
dígitos, com ou sem pontuação), `order` (número da ficha), `read` (`READ` | `UNREAD`), `analysis` (`PENDING` = análise não concluída, inclui rascunho | `ANALYZED`), `from` e `to` (`YYYY-MM-DD`, data de
**liberação**, dia inteiro). Documento com outro tamanho ou data inválida → `400`. Ordem: liberados mais recentes primeiro.

```json
{
  "data": [
    {
      "id": "uuid-do-laudo",
      "orderId": "uuid-do-pedido",
      "orderNumber": 7,
      "patient": { "name": "LÚCIA ..." },
      "documentLabel": "CPF ••• 4725",
      "exams": ["Hemograma"],
      "version": 1,
      "releasedAt": "2026-12-21T12:00:00.000Z",
      "releasedBy": "Nome de quem liberou",
      "read": false,
      "firstReadAt": null,
      "analysisStatus": "NAO_ANALISADO",
      "analyzedAt": null
    }
  ],
  "pagination": { "page": 1, "pageSize": 50, "total": 1, "totalPages": 1 },
  "summary": { "total": 8, "unread": 3, "read": 5, "analyzed": 2, "pendingAnalysis": 6 }
}
```

- Só aparece a **versão vigente**. Laudo retificado volta à fila como a versão nova, **não visualizada**, e a leitura da
  versão antiga continua guardada.
- `summary` conta a **fila inteira** do médico, **sem** os filtros da tela. `unread` + `read` = `total` e `analyzed` +
  `pendingAnalysis` = `total`. Leitura e análise são fatos distintos: `unread` **nunca** soma com `pendingAnalysis` (este inclui o
  laudo já lido e ainda sem análise concluída).
- `analysisStatus`: `NAO_ANALISADO` | `RASCUNHO` | `ANALISADO`. `analyzedAt` só vem na análise concluída.
- O documento vem mascarado; o CPF/CNS inteiro nunca sai aqui.
- Listar não grava registro de atividade.

## Abrir e registrar a leitura

1. `POST /prontuario/lab-reports/open` com `{ "id": "<laudo>" }` → `{ "url": "..." }` (link de 5 minutos). Grava
   `PRONTUARIO_LAB_REPORT_OPENED`. Um link emitido **não prova** que o PDF apareceu, por isso **não conta** como leitura.
2. O front baixa o PDF, mostra a prévia e calcula o **SHA-256** (hex minúsculo, 64 caracteres) do arquivo recebido.
3. `POST /prontuario/lab-reports/loaded` com `{ "id": "<laudo>", "digest": "<sha256>" }`. A API confere o arquivo e só então
   grava a primeira leitura (`INSERT ... ON CONFLICT DO NOTHING`):

```json
{ "id": "uuid-do-laudo", "read": true, "firstReadAt": "2026-12-21T12:42:00.000Z", "firstRead": true }
```

- `firstRead: true` só na chamada que gravou. Reabrir devolve `firstRead: false` e **o mesmo** `firstReadAt`: o horário
  original nunca muda. Duas abas ao mesmo tempo também não duplicam (o banco decide).
- `digest` diferente do arquivo → `409 "Não foi possível conferir o PDF."` e **nada é gravado**.
- Versão retificada (`superseded`) → `409 "Este laudo foi retificado. Atualize a fila."`.
- Listar a fila, receber notificação ou falhar ao carregar **não** contam como leitura.

## Análise do laudo

Só o **próprio médico solicitante** analisa e só vê a própria análise. Pré-condições (conferidas com o laudo travado no banco):
laudo **vigente** (versão retificada → `409 "Este laudo foi retificado. Atualize a fila."`) e **já aberto** pelo médico, isto é,
com a primeira leitura gravada (senão `409 "Abra o laudo antes de analisá-lo."`). Laudo de outro médico, rascunho ou não
liberado → `404`.

- `GET /prontuario/lab-reports/:id/analysis` →
  `{ "id", "status": "NAO_ANALISADO" | "RASCUNHO" | "ANALISADO", "evaluation": string | null, "updatedAt": string | null, "concludedAt": string | null }`.
  Sem análise: `NAO_ANALISADO` e `evaluation: null`. Ler não grava registro de atividade.
- `POST /prontuario/lab-reports/analysis/draft` com `{ "id", "evaluation": string | null }` (até 4000 caracteres; em branco ou
  `null` limpa o rascunho). Pode ser chamado quantas vezes quiser até concluir. Resposta:
  `{ "id", "status": "RASCUNHO", "updatedAt", "concludedAt": null }` (o texto não volta).
- `POST /prontuario/lab-reports/analysis/conclude` com `{ "id", "evaluation"?: string | null }`. **Sem** `evaluation` mantém o
  texto do rascunho; com `evaluation` grava esse texto e conclui. Resposta:
  `{ "id", "status": "ANALISADO", "updatedAt", "concludedAt" }`.
- **Depois de concluída a análise nunca mais muda**: novo rascunho ou nova conclusão → `409 "Esta análise já foi concluída e não
pode mais ser alterada."`. Duas conclusões ao mesmo tempo: uma vence e a outra recebe `409`.
- **Laudo retificado:** a versão nova volta à fila como `NAO_ANALISADO`; a análise da versão antiga continua guardada.
- A avaliação é texto clínico cifrado no banco e **nunca** vai para o registro de atividade
  (`PRONTUARIO_LAB_ANALYSIS_SAVED` / `PRONTUARIO_LAB_ANALYSIS_CONCLUDED`).

## Laboratório: leitura e análise do médico solicitante

`POST /laboratory/reports/list` passa a trazer, em cada laudo:

| Campo                   | Tipo             | O que é                                                                        |
| ----------------------- | ---------------- | ------------------------------------------------------------------------------ |
| `requester_read_at`     | `string \| null` | Primeira leitura do **médico solicitante** do pedido; `null` = não lido        |
| `requester_read_name`   | `string \| null` | Nome dele no momento da leitura (para o avatar e o "Visualizado em")           |
| `requester_analyzed_at` | `string \| null` | Quando ele **concluiu** a análise (rascunho não conta); `null` = não analisado |

Leitura de **outro** usuário (um colega que abriu o laudo) não preenche estes campos. Pedido sem médico vinculado
(só o nome digitado) fica sempre `null`.

## Tipos TS

```ts
interface LabReportQueueItem {
  id: string
  orderId: string
  orderNumber: number
  patient: { name: string }
  documentLabel: string
  exams: string[]
  version: number
  releasedAt: string | null
  releasedBy: string | null
  read: boolean
  firstReadAt: string | null
  analysisStatus: "NAO_ANALISADO" | "RASCUNHO" | "ANALISADO"
  analyzedAt: string | null
}
interface LabReportQueue {
  data: LabReportQueueItem[]
  pagination: { page: number; pageSize: number; total: number; totalPages: number }
  summary: { total: number; unread: number; read: number; analyzed: number; pendingAnalysis: number }
}
```

## O que o front faz

- Fila em Prontuário → Exames, com os filtros acima e os contadores de `summary` (não visualizado e visualizado separados).
- Ao abrir: `open` → baixar o PDF → mostrar a prévia → `loaded` com o SHA-256. Só depois da prévia, nunca antes.
- No laboratório, avatar do médico (iniciais de `requester_read_name`) com "Visualizado em" `requester_read_at`.
- Tela do laudo: "Marcar como analisado" habilitado só depois da prévia carregada (`loaded`); campo de avaliação com rascunho
  (`analysis/draft`) e leitura inicial por `GET .../analysis`. Concluída, a tela fica só de leitura.
- Avatar no laboratório: azul em "Visualizado" (`requester_read_at`), verde em "Analisado" (`requester_analyzed_at`).
- **Fora desta entrega:** pedido de esclarecimento ao laboratório (próxima fatia).
