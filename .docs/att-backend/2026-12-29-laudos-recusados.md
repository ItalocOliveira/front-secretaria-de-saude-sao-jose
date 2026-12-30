# Laudos recusados e em conferência

Branch `feat/laudos-recusados`. **Aditivo** (nada muda de formato). Sem migration.

## 1. Quem enviou e quem recusou

`POST /laboratory/reports/list` passa a devolver, em cada laudo:

```json
{ "author_name": "MARIA DA SILVA", "rejected_name": "JOAO SOUZA" }
```

`rejected_name` é `null` quando o laudo não foi recusado. Os dois são o nome **atual** do usuário e vêm `null` se ele foi excluído.

## 2. Sino (`GET /notifications`)

Dois grupos novos, ambos somados no `total`. Vêm `null` para quem não tem o cargo.

| Grupo                | Quem recebe                                             | O que é                                   |
| -------------------- | ------------------------------------------------------- | ----------------------------------------- |
| `labReportsRejected` | quem envia laudo (acesso total, coordenador do lab,     | recusados que ainda não foram reenviados  |
|                      | técnico, bioquímico, biomédico)                         |                                           |
| `labReportsToReview` | quem libera (bioquímico, biomédico, coordenador do lab) | enviados esperando liberação ou devolução |

```json
{
  "labReportsRejected": {
    "count": 1,
    "items": [
      {
        "report_id": "uuid",
        "order_id": "uuid",
        "order_number": 12,
        "order_code": "LAB26-4821-K",
        "patient_name": "MARIA DA SILVA",
        "exams": ["Hemograma"],
        "since": "2026-12-29T13:00:00.000Z"
      }
    ]
  }
}
```

- `items` traz no máximo 10, os mais antigos primeiro; `count` é o total.
- `since` é a data da recusa (`labReportsRejected`) ou do envio (`labReportsToReview`).
- Em `labReportsRejected`, `exams` são só os que **ainda faltam reenviar**.
- `GET /notifications` agora responde `200` também para técnico, bioquímico, biomédico e coordenador do laboratório
  (antes `403`); os outros grupos vêm `null` para eles.

## 3. Filtro de fichas com laudo recusado

- `GET /laboratory/orders?review=rejected` (combina com `search`, `status`, `page`).
- `POST /laboratory/search` com `"review": "rejected"`.

A ficha sai do filtro quando um novo laudo é **enviado e confirmado** para todos os exames recusados (rascunho não conta),
quando o exame é retirado do pedido ou quando o pedido é cancelado ou marcado como ausente.

## Tipos

```ts
type LabReportAlert = {
  report_id: string
  order_id: string
  order_number: number
  order_code: string | null
  patient_name: string
  exams: string[]
  since: string
}
type LabReportGroup = { count: number; items: LabReportAlert[] } | null
```

## O que o front faz

1. Mostrar `author_name` e `rejected_name` na lista de laudos da ficha.
2. Incluir os dois grupos no sino, abrindo a ficha por `order_id`, e não assumir que todo usuário do sino vê os outros grupos.
3. Adicionar o filtro "Com laudo recusado" na lista de fichas.
