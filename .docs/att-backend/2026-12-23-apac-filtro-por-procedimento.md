# Contrato: filtro de APACs por procedimento (sai o filtro por município)

**Data:** 2026-12-23. **Rota:** `GET /apacs`. **Sem migration.** Cargos e formato da resposta não mudam.

## O que mudou

| Parâmetro      | Antes       | Agora                                             |
| -------------- | ----------- | ------------------------------------------------- |
| `procedure`    | não existia | filtra pelo tipo de procedimento                  |
| `municipality` | filtrava    | **removido**: é ignorado, vêm todos os municípios |

Enviar `municipality` não dá erro, só não filtra mais. Então o seletor antigo **para de funcionar em silêncio** assim que a
API subir: publique o front junto.

## `procedure`

- É o `code` do procedimento (o mesmo do campo `procedure` da APAC), não o nome.
- Opcional. Para "Todos os procedimentos", **não envie** o parâmetro.
- Valor exato, um só por vez, até 200 caracteres.
- Combina (lógica E) com `search`, `status`, `priority`, `startDate`, `endDate`, `page` e `pageSize`.
- Código que nenhuma APAC usa (ou inexistente) → `200` com `data: []`.

```
GET /apacs?procedure=CONSULTA_EM_CARDIOLOGIA&priority=URGENTE&page=1&pageSize=50
```

```json
{
  "data": [{ "id": "…", "name": "MARIA DA SILVA", "procedure": "CONSULTA_EM_CARDIOLOGIA", "priority": "URGENTE" }],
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
  startDate?: string
  endDate?: string
}
```

## O que o front faz

1. **Remover** o seletor "Todos os municípios" (com "Sem município"), o estado e o parâmetro `municipality`, inclusive
   de "Limpar filtros" e da URL, se estiver lá.
2. **Adicionar** o seletor "Todos os procedimentos", com as opções de `GET /procedures` (mostra `name`, envia `code`).
   A rota não é paginada e já vem ordenada por nome.
3. Usar a **lista completa**, com os desativados (`active: false`): há APACs antigas com eles.
4. A lista é grande: use um seletor **com busca** (o mesmo do cadastro de APAC serve).
5. Voltar para `page=1` ao mudar o filtro.

## O que continua igual

O município segue na resposta de cada APAC, no cadastro e edição, na ficha do paciente e no relatório
(`countByMunicipalityInPeriod`). Só o filtro da listagem saiu.
