# Prontuário: esclarecimento do laudo (médico ↔ laboratório)

Branch `feat/prontuario-esclarecimento`. Mudança **aditiva**. Migration `20261222120000_lab_report_messages` (aplicar em
produção **antes** do merge).

## Regras

- **Em teste: só o `TESTER`**, nos dois lados.
- A conversa pertence a **uma versão** do laudo. Retificado o laudo, a conversa antiga fica só para leitura (`closed: true`).
  A versão anterior está em `previousReportId`.
- O médico (solicitante do pedido) inicia; o laboratório só responde onde há pergunta.
- **Mensagem não se edita nem se apaga.** Para corrigir, envie outra.
- Não marca o laudo como analisado e **não é tempo real**: buscar ao abrir o laudo ou num botão "Atualizar".

## Rotas

| Médico                                           | Laboratório                                     | O que faz                          |
| ------------------------------------------------ | ----------------------------------------------- | ---------------------------------- |
| `GET /prontuario/lab-reports/:id/messages`       | `GET /laboratory/reports/:id/messages`          | Conversa da versão                 |
| `POST /prontuario/lab-reports/:id/messages`      | `POST /laboratory/reports/:id/messages`         | Envia                              |
| `POST /prontuario/lab-reports/:id/messages/read` | `POST /laboratory/reports/:id/messages/read`    | Marca como lidas as do outro lado  |
| —                                                | `GET /laboratory/report-messages?page&pageSize` | Laudos com pergunta ainda não lida |

`:id` é o id do laudo. A fila `GET /prontuario/lab-reports` ganhou `unreadMessages` por linha.

## Tipos

```ts
interface LabMessage {
  id: string
  side: "MEDICO" | "LABORATORIO"
  senderName: string
  mine: boolean
  text: string
  sentAt: string
  readAt: string | null
  readBy: string | null
}
interface LabThread {
  reportId: string
  version: number
  previousReportId: string | null
  closed: boolean
  messages: LabMessage[]
}
interface LabInbox {
  data: {
    reportId: string
    version: number
    closed: boolean
    orderId: string
    orderNumber: number
    patientName: string
    unread: number
    waitingSince: string | null
  }[]
  pagination: { page: number; pageSize: number; total: number; totalPages: number }
}
```

## Envio

```json
{ "messageId": "8f14e45f-ceea-4e1c-9d2a-0a1b2c3d4e5f", "text": "Pode confirmar a contagem de plaquetas?" }
```

Gere o `messageId` (UUID) ao criar a mensagem e **repita o mesmo** se o envio falhar: não duplica. `text`: 1 a 2000
caracteres. Resposta: `201` com a `LabMessage` (`200` se já estava gravada).

`read` responde `{ "marked": 1 }`. Chame depois de exibir a conversa.

Erros: `400` texto em branco; `403` cargo; `404` laudo fora do alcance; `409` laudo retificado, laboratório sem pergunta
ou `messageId` já usado.

## O que o front faz

1. No laudo do médico: painel da conversa, campo de texto e botão "Atualizar". Manter o texto digitado se o envio falhar.
2. No laboratório: lista de perguntas pendentes e a conversa no laudo.
3. Com `closed: true`, esconder o campo de envio.
4. Não oferecer editar nem apagar.
