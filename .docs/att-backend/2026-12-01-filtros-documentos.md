# Filtros de tipo, destino e período em `GET /documents` (01/12)

Resposta ao chamado `.docs/chamados/2026-12-01-filtros-listagem-documentos.md`. Branch da API:
`feat/filtros-documentos` (PR #83), depois do PR #82 (tipo + número), que já está na `main`. **Aditivo**: o contrato
segue exatamente o que o chamado pediu (e o que o mock já faz).

## Parâmetros novos (opcionais, combináveis com `page`, `pageSize`, `search` e `status`)

| Parâmetro     | Valores                    | Regra                                                             |
| ------------- | -------------------------- | ----------------------------------------------------------------- |
| `type`        | `DocumentTypes`            | igualdade; `OUTRO` traz também os documentos antigos migrados     |
| `destination` | `DocumentDestinations`     | igualdade                                                         |
| `startDate`   | `YYYY-MM-DD` (ou ISO 8601) | `created_at >=` início do dia no horário da Paraíba; vale sozinho |
| `endDate`     | `YYYY-MM-DD` (ou ISO 8601) | `created_at <=` fim do dia no horário da Paraíba; vale sozinho    |

- `pagination.total` já considera todos os filtros.
- Erros `400`:
  - `type`/`destination` fora do enum → `{ "message": "querystring/type must be equal to one of the allowed values" }`
    (mesmo formato do `status`).
  - Data inválida (`2026-11`, `2026-02-31`, ano fora de 1900–2100) → `{ "error": "\"startDate\" inválida. Use ..." }`.
  - `startDate` depois de `endDate` → `{ "error": "\"startDate\" deve ser anterior ou igual a \"endDate\"." }`.

## Exemplo

```
GET /documents?type=MEMORANDO&destination=RH&startDate=2026-01-01&endDate=2026-12-31&page=1&pageSize=20
```

Nada muda no formato da resposta.
