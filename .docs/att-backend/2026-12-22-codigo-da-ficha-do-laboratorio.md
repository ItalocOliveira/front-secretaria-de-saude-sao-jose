# Contrato: código da ficha do laboratório

Branch `feat/lab-codigo-ficha`. **Aditivo na resposta:** nenhum campo foi removido nem mudou de tipo.

## Formato

`LAB26-4821-K`: `LAB` + ano de criação (2 dígitos) + `-` + 4 números + `-` + 1 letra (sem `I` e `O`), sorteados, único no
município.

## O que mudou

| Onde                                                                                                      | Mudança                                                             |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `POST /laboratory/orders`                                                                                 | resposta `{ id, number, code }`                                     |
| `GET /laboratory/orders` e `POST /laboratory/search`                                                      | novo campo `code` (`string` ou `null`) em cada ficha                |
| Fila de laudos do médico (`/prontuario/lab-reports`) e caixa de perguntas (`/laboratory/report-messages`) | novo campo `orderCode` (`string` ou `null`); `orderNumber` continua |
| `GET /laboratory/orders?search=`                                                                          | além do nome, encontra pelo código e pelo número antigo             |
| `POST /laboratory/search` (`query`)                                                                       | nome, documento, código ou número antigo                            |
| Filtro `order` da fila de laudos                                                                          | aceita o código (com ou sem hífen) ou o número antigo               |

```ts
interface LabOrder {
  number: number
  code: string | null
}
interface LabReportRow {
  orderNumber: number
  orderCode: string | null
}
```

## O que o front faz

- Mostrar `code` (ou `orderCode`) e, só se vier vazio, o número antigo. Vale também para a ficha impressa.
- O campo de filtro por ficha deve aceitar texto, não só número.

## Publicação (nesta ordem)

1. Aplicar a migration `20261222180000_lab_order_code` em produção (só acrescenta coluna e índice). Sem ela, as rotas do
   laboratório falham depois do deploy.
2. Fazer o merge e o deploy.
3. Fazer backup do banco.
4. `npm run backfill-lab-order-code -- --dry-run`, conferir o banco mostrado e a quantidade.
5. `npm run backfill-lab-order-code` e guardar a saída (`município;número antigo;código novo`).
