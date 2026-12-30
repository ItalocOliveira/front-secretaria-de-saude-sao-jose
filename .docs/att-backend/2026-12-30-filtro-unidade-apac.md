# Contrato: filtro de APACs por unidade de saúde (PSF)

**Data:** 2026-12-30. **Rota:** `GET /apacs`. **Aditivo, sem migration.** Cargos e formato da resposta não mudam.

## `unit`

- É o `code` da unidade (o mesmo do campo `unit` da APAC e de `GET /health-units`), não o nome.
- Opcional. Para "Todas as unidades", **não envie** o parâmetro.
- Valor exato, um só por vez, até 200 caracteres.
- Combina (lógica E) com `search`, `status`, `priority`, `procedure`, `startDate`, `endDate`, `page` e `pageSize`.
- Código inexistente ou sem APAC → `200` com `data: []`.
- APAC sem unidade gravada não aparece em nenhum filtro de unidade, só na lista sem `unit`.
- O filtro usa a unidade gravada na APAC: se o ACS mudar de unidade, as APACs antigas continuam na anterior.

```
GET /apacs?unit=CODIGO_DA_UNIDADE&page=1&pageSize=50
```

```json
{
  "data": [{ "id": "…", "name": "MARIA DA SILVA", "unit": "CODIGO_DA_UNIDADE" }],
  "pagination": { "page": 1, "pageSize": 50, "total": 1, "totalPages": 1 }
}
```

(APAC resumida no exemplo.)

## Tipos

```ts
interface ApacListQuery {
  page?: number
  pageSize?: number
  search?: string
  status?: Status
  priority?: "URGENTE" | "ELETIVO"
  procedure?: string // code de GET /procedures
  unit?: string // code de GET /health-units
  startDate?: string
  endDate?: string
}
```

## O que o front faz

1. Adicionar o seletor "Todas as unidades", com as opções de `GET /health-units` (mostra `name`, envia `code`).
2. Incluir também as unidades desativadas, se vierem na lista: pode haver APACs com elas.
3. Incluir o filtro em "Limpar filtros" e voltar para `page=1` ao mudar.
