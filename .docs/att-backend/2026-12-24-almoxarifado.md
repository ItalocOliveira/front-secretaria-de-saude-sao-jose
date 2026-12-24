# Almoxarifado: item nasce zerado e gestão do estoque do laboratório

Branch `feat/almoxarifado-laboratorio`. Sem migration.

## O que mudou

| Mudança                                                                                     | Tipo       | Quem                                   |
| ------------------------------------------------------------------------------------------- | ---------- | -------------------------------------- |
| `POST /itens` cria o item com saldo **0** e sem histórico; `amount` no corpo é **ignorado** | **Quebra** | todos os cargos de `/itens`            |
| Editar e excluir insumo e equipamento do laboratório                                        | Aditivo    | só `TESTER`                            |
| `labLowStock` em `GET /notifications`                                                       | Aditivo    | só `TESTER` (os demais recebem `null`) |
| `labInventory` em `POST /reports/apacs`                                                     | Aditivo    | só `TESTER` (os demais recebem `null`) |

## 1. Almoxarifado geral: o item nasce zerado

```json
{ "name": "Luva", "type": "INSUMO", "min_amount": 10 }
```

A resposta traz `item.amount: 0` e `item.movements: []`. Não existe mais a entrada automática "Estoque inicial" (as
antigas continuam no histórico). Para lançar o saldo, registre uma `ENTRADA` em `POST /itens/:id/movements`.
Item com `min_amount > 0` já nasce no alerta de estoque baixo.

**O front faz:** tira o campo "Quantidade inicial" do cadastro (se ficar, o valor é descartado sem erro).

## 2. Laboratório: editar e excluir (só `TESTER`)

| Rota                             | Corpo                                                  | Resposta        |
| -------------------------------- | ------------------------------------------------------ | --------------- |
| `POST /laboratory/stock/edit`    | `{ "id", "name", "unit", "shelf", "minimum" }` (todos) | `{ "item_id" }` |
| `POST /laboratory/stock/delete`  | `{ "id" }`                                             | `{ "id" }`      |
| `POST /laboratory/assets/edit`   | `{ "id", "name", "sector", "code" }` (todos)           | `{ "id" }`      |
| `POST /laboratory/assets/delete` | `{ "id" }`                                             | `{ "id" }`      |

- Edição vale com ou sem histórico. Nome de insumo e código de equipamento repetidos → `409 "Registro já existente."`.
- Exclusão só **sem histórico**: insumo sem nenhuma movimentação (`409 "Insumo com movimentações não pode ser excluído."`);
  equipamento sem nenhuma manutenção (`409 "Equipamento com manutenção registrada não pode ser excluído."`).
  Os vínculos entre insumo e equipamento não contam como histórico e são desfeitos junto.
- `404` para id inexistente ou de outro município. Ações novas no registro de atividade: `LAB_STOCK_DELETED`,
  `LAB_ASSET_UPDATED`, `LAB_ASSET_DELETED` (a edição de insumo usa `LAB_STOCK_UPDATED`).

## 3. Notificações

```ts
labLowStock: {
  count: number
  items: {
    id: string
    name: string
    protocol_number: number
    unit: string
    amount: number // saldo utilizável (lote vencido não conta)
    expired_amount: number
    min_amount: number
  }[] // no máximo 10, menor saldo primeiro
} | null
```

Entra no `total` do sino. Alerta quando `amount < min_amount`; `min_amount = 0` não alerta.

## 4. Relatório

```ts
labInventory: {
  stock: { totalItems: number; totalUnits: number; expiredUnits: number; lowStockCount: number } // estado atual
  movementsInPeriod: {
    entries: { count: number; units: number }
    outputs: { count: number; units: number }
    balance: number
    outputsByDestination: Record<string, { count: number; units: number }>
    topOutputItems: { id: string; name: string; unit: string; amount: number; units: number }[] // 10 mais retirados
  }
} | null
```

`totalUnits` é o saldo utilizável; o vencido vem separado em `expiredUnits`. O laboratório não tem tipo nem status de
item, então não há `byType`/`byStatus`.
