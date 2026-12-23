# Contrato: retornos (Prontuário)

Branch `feat/prontuario-retornos`. **Aditivo**: só rotas novas. Migration `20261222200000_patient_returns`
(aplicar em produção **antes** do deploy). **Em teste: só o `TESTER`**, nos dois lados.

O médico pede o retorno, a recepção combina o horário com o paciente e registra o que aconteceu. Nada é apagado: cada
mudança fica no `history`.

## Rotas

| Quem     | Método e rota                         | Para quê                             |
| -------- | ------------------------------------- | ------------------------------------ |
| Médico   | `POST /prontuario/returns`            | Pedir retorno                        |
| Médico   | `GET /prontuario/returns`             | Os próprios pedidos e o calendário   |
| Médico   | `GET /prontuario/returns/:id`         | Detalhe com motivo e histórico       |
| Médico   | `POST /prontuario/returns/:id/cancel` | Cancelar                             |
| Recepção | `GET /returns`                        | Fila, agenda do dia e calendário     |
| Recepção | `GET /returns/:id`                    | Detalhe (sem o motivo clínico)       |
| Recepção | `POST /returns/:id/schedule`          | Agendar ou reagendar                 |
| Recepção | `POST /returns/:id/attendance`        | Registrar comparecimento ou ausência |
| Recepção | `POST /returns/:id/cancel`            | Cancelar                             |

## Pedir

```json
{
  "requestId": "uuid gerado pelo front",
  "patientId": "uuid (o mesmo patient.id da fila de laudos)",
  "reason": "Reavaliar joelho",
  "unit": "UBS Centro",
  "suggestedFrom": "2027-01-10",
  "suggestedTo": "2027-01-20",
  "notes": "Trazer a ressonância"
}
```

- `suggestedTo` e `notes` são opcionais (aceitam `null`). Limites: `reason` 1000, `unit` 120, `notes` 500.
- **Gere o `requestId` uma vez por formulário** e reenvie o mesmo depois de uma falha: não duplica.
- `notes` é o que a recepção lê; `reason` é clínico e **só o médico vê**. Avise isso no formulário.
- Só para paciente com pedido de laboratório do próprio médico (regra provisória); senão `404`.

## Listar

`?status=&search=&from=&to=&page=&pageSize=` (o médico também aceita `patientId`). `search` é o nome do paciente.
`from`/`to` (`YYYY-MM-DD`) filtram o **horário confirmado**: use no calendário e na agenda do dia. A fila sem horário é
`status=AGUARDANDO_CONTATO` sem datas. Resposta: `{ data, pagination }`.

```ts
type ReturnStatus = "AGUARDANDO_CONTATO" | "AGENDADO" | "REALIZADO" | "AUSENTE" | "CANCELADO"
type ReturnAction = "SOLICITADO" | "AGENDADO" | "REAGENDADO" | "COMPARECEU" | "FALTOU" | "CANCELADO"

interface ReturnSummary {
  id: string
  patient: { id: string; name: string; document: string | null; phone?: string | null } // phone: só na recepção
  doctorName: string
  unit: string
  suggestedFrom: string // YYYY-MM-DD
  suggestedTo: string | null
  status: ReturnStatus
  scheduledAt: string | null // ISO
  version: number
  createdAt: string
  updatedAt: string
}

interface ReturnDetail extends ReturnSummary {
  reason?: string // só no lado do médico
  notes: string | null
  history: {
    action: ReturnAction
    actorName: string
    scheduledAt: string | null
    note: string | null
    createdAt: string
  }[]
}
```

O telefone vem do pedido de laboratório mais recente que o informou; pode ser `null`.

## Mudar a situação

Todas devolvem o `ReturnDetail` e exigem a `version` que está na tela.

- Agendar/reagendar: `{ "scheduledAt": "2027-01-12T09:00", "version": 1, "note": null }` (horário futuro).
- Comparecimento: `{ "attended": true, "version": 2 }`, só `AGENDADO` e a partir do dia marcado.
- Cancelar: `{ "reason": "Paciente mudou de cidade", "version": 2 }`.

`REALIZADO` e `CANCELADO` são finais. `AUSENTE` pode ser reagendado.

## Erros

`400` dado inválido; `403` cargo; `404` não encontrado (ou de outro médico); `409` versão antiga ("O retorno mudou.
Reabra para conferir."), retorno encerrado ou `requestId` usado em outro pedido.

## Ainda não faz parte

Notificações à recepção e ao médico, e o indicador de "retornos do dia" na Visão geral.
