# Contrato: prontuário completo do paciente (para o PDF)

**Branch:** `feat/prontuario-exportacao`. **Aditivo**, sem migration. Só `TESTER` por enquanto.

## Rota

`GET /prontuario/patients/:id/record` (mesmo `:id` da busca de pacientes; autenticada). Responde `200` com JSON;
`404 "Paciente não encontrado."`; `401`/`403` como nas demais. Não há paginação nem filtro: vem o histórico inteiro.

Cada chamada fica registrada como `PRONTUARIO_EXPORTED`. Chame **só quando o usuário pedir o PDF**, não para montar a tela
(para isso há a linha do tempo).

## O que vem

- Só o que está fechado: **não vêm** rascunhos (evolução, análise, resposta de pendência não enviada) nem laudo não liberado ou devolvido.
- Laudos retificados e evoluções retificadas vêm com `superseded: true`. **Marque-os no PDF** como substituídos.
- Análises concluídas vêm de **todos os médicos** (na tela, cada um vê só a sua).
- Não vêm: os arquivos (PDF do laudo, anexos), a anotação interna do laboratório, endereços de visita, vacinas e APACs antigas sem vínculo com o paciente.

## Tipos

```ts
type Date_ = string // ISO 8601
interface Record {
  generatedAt: Date_
  retention: { years: number; lastRecordAt: Date_ | null; retainUntil: Date_ | null } // null = paciente sem registro
  patient: {
    id: string
    name: string
    cpf: string | null
    cns: string | null
    birthDate: string | null
    age: number | null
    phone: string | null
    municipality: string | null
  }
  apacs: {
    id: string
    createdAt: Date_
    code: string
    procedure: string
    status: string
    priority: string
    acs: string
    unit: string | null
    note: string | null
    hasPdf: boolean
    reviews: {
      round: number
      reason: string
      status: string
      requestedAt: Date_
      requestedBy: string
      request: string
      respondedAt: Date_ | null
      respondedBy: string | null
      response: string | null
      closedAt: Date_ | null
      closedBy: string | null
      attachments: { side: string; name: string; createdAt: Date_ }[]
    }[]
  }[]
  labOrders: {
    id: string
    createdAt: Date_
    code: string
    status: string
    requester: string
    location: string
    scheduledFor: Date_ | null
    exams: string[]
    reports: {
      id: string
      exams: string[]
      version: number
      releasedAt: Date_
      releasedBy: string | null
      superseded: boolean
      notes: string | null
      correctionReason: string | null
      analyses: { author: string; concludedAt: Date_; evaluation: string | null }[]
      messages: { side: "MEDICO" | "LABORATORIO"; author: string; createdAt: Date_; text: string }[]
    }[]
  }[]
  evolutions: {
    id: string
    version: number
    replacesId: string | null
    superseded: boolean
    author: string
    occurredAt: Date_
    concludedAt: Date_
    reason: string | null
    assessment: string | null
    plan: string | null
    cid: string | null
    correctionReason: string | null
  }[]
  returns: {
    id: string
    createdAt: Date_
    status: string
    doctor: string
    location: string
    suggestedFrom: string
    suggestedTo: string | null
    scheduledAt: Date_ | null
    reason: string
    notes: string | null
    events: { action: string; author: string; createdAt: Date_; scheduledAt: Date_ | null; note: string | null }[]
  }[]
}
```

As listas vêm em ordem cronológica (mais antigo primeiro). Os valores de `status`, `priority`, `reason`, `action` etc. são os
mesmos das rotas de cada módulo.

## Retenção

20 anos a partir do **último registro** do paciente (`retention.retainUntil`). Pode ir no rodapé do PDF. Nada é apagado.

## O que o front faz

1. Botão "Gerar prontuário (PDF)" na ficha do paciente.
2. Montar o PDF com os blocos acima, com data de geração, nome de quem gerou (do usuário logado) e aviso de documento sigiloso.
3. Não guardar o JSON nem o PDF em cache, armazenamento local ou log.
