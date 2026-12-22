# Prontuário: pendências de APAC (Regulação ↔ médico)

- **Estado:** implementado na API (migration `20261221170000_apac_review_rounds`, **aditiva**: índice único, três tipos e duas
  tabelas novas; aplique em produção **antes** do deploy). Issue #98, seção 3.
- **Compatibilidade:** aditivo. Nenhuma rota existente muda; a APAC, o protocolo e o `status` dela **nunca** são alterados por
  estas rotas.
- **Reenviar é uma ação interna do ICOS.** Não aprova a APAC, não muda a decisão do regulador e não envia nada a sistema externo.
  O estado "revisada" só sinaliza que o médico respondeu e que a Regulação ainda precisa conferir.
- **Quem acessa:** **em fase de teste, só `TESTER`**, na Regulação e no médico; os demais recebem `403`, e só um `TESTER` pode ser
  designado (`doctorId`). Na liberação, a Regulação volta a ser `FULL_ACCESS_ROLES` e o médico `MEDICO`/`DEV`/`TESTER`. O
  município e o usuário vêm sempre do token. Só se enxergam as devoluções **designadas a quem chama** na área do médico; devolução de
  outro ou inexistente → `404`.
- **Erros:** `{ statusCode, error, message }`; mostre a `message`.

## Como funciona

Cada envio da Regulação ao médico é uma **devolução** (`round` 1, 2, 3...: 1ª devolução, 2ª devolução...) da mesma APAC. Só existe **uma devolução aberta por APAC**. A
devolução termina de um de dois jeitos, e **nenhuma é apagada ou editada depois de terminar**:

```
Regulação encaminha ──► AGUARDANDO_LEITURA ──► (médico abre e o front chama /read) ──► LIDA
        ▲                                                                              │ rascunho não muda o estado
        │                                                                              ▼
   RETORNADA ◄── Regulação pede novo complemento ◄── REVISADA ◄── médico reenvia (/respond)
 (abre a devolução seguinte)                             │
                                                         └── Regulação confere ──► CONFERIDA (volta ao fluxo normal da APAC)
```

`state` é **calculado**, nunca gravado: `AGUARDANDO_LEITURA` · `LIDA` · `REVISADA` · `CONFERIDA` · `RETORNADA`.

`reason` (motivo da devolução): `COMPLEMENTO_JUSTIFICATIVA` · `CORRECAO_DADOS` · `DOCUMENTO_FALTANTE` · `OUTRO`. **Hoje nenhum motivo
exige anexo** para reenviar: a Secretaria ainda não decidiu (issue #98, seção 9). A mudança fica num mapa só no back
(`REQUIRED_RESPONSE_ATTACHMENTS`), sem mudar rotas.

## Objeto da devolução

```ts
type ReviewState = "AGUARDANDO_LEITURA" | "LIDA" | "REVISADA" | "CONFERIDA" | "RETORNADA"
interface ReviewListItem {
  id: string
  apacId: string
  protocol: number // protocolo original da APAC
  patientName: string
  procedure: string
  priority: "URGENTE" | "ELETIVO"
  round: number
  reason: "COMPLEMENTO_JUSTIFICATIVA" | "CORRECAO_DADOS" | "DOCUMENTO_FALTANTE" | "OUTRO"
  state: ReviewState
  requestedByName: string
  assignedTo: { id: string; name: string }
  requestedAt: string
  firstReadAt: string | null // primeira leitura da solicitação pelo médico
  respondedAt: string | null
  respondedByName: string | null
  closedAt: string | null
  closedByName: string | null
  closure: "CONFERIDA" | "RETORNADA" | null
  statusMessage: string | null // observação automática depois do reenvio
  hasDraft?: boolean // SÓ nas respostas do médico; a Regulação nunca sabe que existe rascunho
}
interface ReviewDetail extends ReviewListItem {
  request: string // texto do pedido da Regulação
  response: string | null // a Regulação só vê depois do reenvio; o médico vê o rascunho
  attachments: ReviewAttachment[] // só confirmados
  retentionUntil: string
}
interface ReviewAttachment {
  id: string
  side: "PEDIDO" | "RESPOSTA"
  name: string
  contentType: string
  size: number | null
  uploadedByName: string
  createdAt: string
}
```

`statusMessage`, depois do reenvio: _"APAC nº 4821 revisada e justificada por Dra. Janine Lima em 17/12/2026 às 09:53. Aguardando
nova conferência da Regulação."_ (a frase final some quando a devolução já foi conferida ou retornada). O horário é o de
`America/Fortaleza`. A **lista** nunca devolve `request`, `response` nem `attachments`: abra a devolução para ler.

## Regulação

| Rota                                                            | O que faz                                                                                              |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `POST /apacs/:id/reviews`                                       | **Encaminhar ao médico**: abre a devolução seguinte. Corpo `{ doctorId, reason, request }`             |
| `GET /apacs/:id/reviews`                                        | Histórico da APAC: `{ data: ReviewDetail[] }`, da devolução mais nova para a mais antiga               |
| `GET /apac-reviews`                                             | Fila **APACs → Pendências** (paginada)                                                                 |
| `POST /apac-reviews/:id/request-more`                           | Pede **novo complemento**: encerra a devolução como `RETORNADA` e abre a seguinte. Mesmo corpo de cima |
| `POST /apac-reviews/:id/conclude`                               | **Conferir**: encerra como `CONFERIDA` (só depois do reenvio)                                          |
| `POST /apac-reviews/:id/attachments/upload-url`                 | Anexo do **pedido** (só enquanto o médico não reenviou)                                                |
| `POST /apac-reviews/:id/attachments/:attachmentId/confirm`      | Confirma o envio                                                                                       |
| `POST /apac-reviews/:id/attachments/:attachmentId/download-url` | Link de 5 min para abrir o anexo                                                                       |

- **`request`**: obrigatório, até 4000 caracteres (o que o sistema regulador pediu). `doctorId` precisa ser um médico do município
  (`404` se não for). Resposta: `ReviewDetail` da devolução criada.
- **Erros do encaminhar:** `404` APAC ou médico inexistente; `409 "Esta APAC já tem uma pendência em aberto."`.
- **Erros de `request-more`/`conclude`:** `404`; `409 "O médico ainda não reenviou a resposta desta pendência."`;
  `409 "Esta pendência já foi encerrada."`. Duas ações ao mesmo tempo: uma vence, a outra recebe `409`.
- **`GET /apac-reviews`** — query: `state` (um dos cinco), `history` (`true` inclui as `RETORNADA`; padrão `false`), `search`
  (nome do paciente), `protocol`, `doctorId`, `priority`, `page` (1), `pageSize` (50, máx. 100). Sem `state` nem `history` traz as
  abertas e as `CONFERIDA`. Resposta `{ data: ReviewListItem[], pagination }`; ordem: pedido mais recente primeiro.
- A Regulação **não vê** a resposta nem os anexos da resposta **antes do reenvio**.

## Médico (`/prontuario/apac-reviews`)

| Rota                                                                       | O que faz                                                              |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `GET /prontuario/apac-reviews`                                             | Fila de **Pendências de APACs** do médico                              |
| `GET /prontuario/apac-reviews/:id`                                         | Abre a devolução (retorna o texto; fica no registro de atividade)      |
| `POST /prontuario/apac-reviews/:id/read`                                   | **Primeira leitura**: o front chama **depois de exibir** a solicitação |
| `POST /prontuario/apac-reviews/:id/draft`                                  | Salva o rascunho da resposta. Corpo `{ response: string \| null }`     |
| `POST /prontuario/apac-reviews/:id/respond`                                | **Reenviar para a regulação** (idempotente)                            |
| `POST /prontuario/apac-reviews/:id/attachments/upload-url`                 | Anexo da **resposta** (só até reenviar)                                |
| `POST /prontuario/apac-reviews/:id/attachments/:attachmentId/confirm`      | Confirma o envio                                                       |
| `POST /prontuario/apac-reviews/:id/attachments/:attachmentId/download-url` | Link de 5 min (anexos do pedido e da resposta)                         |

- **Fila** — query `state`: `OPEN` (padrão, ainda não reenviadas), `RESPONDED` ou `ALL`; `page`, `pageSize`. Resposta
  `{ data, pagination, summary: { open, responded } }`. `OPEN` vem com as **urgentes primeiro** e, dentro da prioridade, a mais
  antiga primeiro.
- **Primeira leitura (`/read`)**: o gatilho é o front exibir a solicitação com sucesso, não o `GET`. Só a primeira chamada grava; as
  seguintes devolvem o mesmo `firstReadAt`, mesmo em paralelo. A Regulação passa a ver `firstReadAt` (avatar azul). A leitura da
  solicitação e a abertura de cada anexo são **eventos separados**.
- **Rascunho**: exige ter aberto a solicitação (`409 "Abra a solicitação antes de responder."`). `null` ou em branco limpa. Até 4000
  caracteres. Depois do reenvio: `409`. **Rascunho não muda o `state`**.
- **Reenviar**: exige ter lido e ter resposta escrita (`400 "Escreva a resposta antes de reenviar."`); se o motivo exigir anexo e
  faltar, `400`. Registra o médico e o horário; a devolução sai da fila `OPEN` e a Regulação vê `REVISADA`. **Reenviar de novo devolve
  a mesma resposta sem alterar o horário** (duplo clique não duplica nada). Depois do reenvio a resposta e os anexos não mudam.

## Anexos (os dois lados)

Fluxo igual ao dos PDFs das APACs, em três passos:

1. `POST .../attachments/upload-url` com `{ "name": "radiografia.pdf", "contentType": "application/pdf", "size": 183204 }` →
   `{ "attachmentId": "uuid", "uploadUrl": "https://..." }`. Tipos aceitos: `application/pdf`, `image/png`, `image/jpeg`,
   `image/webp`; até 20 MB; **o `Content-Type` do PUT precisa ser o mesmo informado** (vai fixo na assinatura).
2. O front faz `PUT` do arquivo em `uploadUrl` (válida por 15 min).
3. `POST .../attachments/:attachmentId/confirm` → o anexo (`ReviewAttachment`). A API confere o arquivo no R2 (tamanho, tipo e
   assinatura PDF/imagem). Não chegou → `409` (tente confirmar de novo); arquivo recusado → **apagado** e `400`. Confirmar de novo é
   idempotente.

- O anexo só aparece na devolução depois de **confirmado**. Até 10 anexos por lado em cada devolução (conta os confirmados e os envios
  ainda válidos; upload abandonado há mais de 15 min libera a vaga). Devolução já reenviada ou encerrada → `409`.
- O nome do arquivo vai cifrado; a chave do R2 nunca sai da API. O link de abrir vale **5 minutos** e cada abertura fica no
  registro de atividade.

## Registro de atividade

`APAC_REVIEW_FORWARDED | REQUESTED_MORE | CONCLUDED | VIEWED | READ | DRAFT_SAVED | RESPONDED | ATTACHMENT_CONFIRMED | ATTACHMENT_OPENED`.
`details` leva só ids, número da devolução e motivo: **nunca** o texto do pedido ou da resposta, o paciente nem o nome do arquivo.
Abrir a devolução, o histórico e cada anexo é leitura de dado de saúde e fica registrado; listar não.

## O que o front faz

- **Regulação:** botão "Encaminhar ao médico" na APAC (médico, motivo, texto, anexos); fila "APACs → Pendências" com o avatar:
  cinza `AGUARDANDO_LEITURA`, azul `LIDA`, verde `REVISADA` (verde = resposta enviada, **não** aprovação); histórico por devolução.
- **Médico:** "Prontuário → Pendências de APACs" (`GET /prontuario/apac-reviews`); ao abrir, mostrar a solicitação e **só então**
  chamar `/read`; rascunho com autosave; habilitar "Reenviar para a regulação" depois de preencher a resposta.
- Tratar `404` como "pendência não encontrada ou de outro médico" e `409` com a `message` da API.
