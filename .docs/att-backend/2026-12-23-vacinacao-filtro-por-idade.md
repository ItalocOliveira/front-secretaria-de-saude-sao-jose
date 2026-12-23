# Contrato: filtro por idade nas crianças da vacinação

**Data:** 2026-12-23. **Rota:** `GET /vaccination/children`. **Aditivo**, sem migration. Cargos e resposta não mudam.

## Parâmetros novos

| Parâmetro      | Tipo    | Regras | Descrição                                   |
| -------------- | ------- | ------ | ------------------------------------------- |
| `minAgeMonths` | inteiro | 0 a 24 | Idade mínima, em meses completos, inclusive |
| `maxAgeMonths` | inteiro | 0 a 24 | Idade máxima, em meses completos, inclusive |

- A faixa vai de 0 a 24 meses, o público do módulo. Quem já completou **25 meses** e segue em acompanhamento só aparece
  **sem** o filtro de idade.
- São independentes e opcionais. Sem filtro, **não envie** (string vazia dá `400`).
- A idade é a de **hoje** (fuso da Paraíba), contada como no `age_label`.
- `maxAgeMonths=11` inclui quem tem 11 meses e 29 dias e exclui quem já completou 12.
- Combinam (lógica E) com `search`, `status`, `situation`, `nextFrom`, `nextTo` e a paginação. Sem `status`, continua valendo
  `EM_ACOMPANHAMENTO`.

```
GET /vaccination/children?minAgeMonths=6&maxAgeMonths=11&page=1
```

A resposta é a mesma `{ data, pagination }`, com `total` já filtrado.

## Erros (`400`)

- `minAgeMonths` maior que `maxAgeMonths`: `"minAgeMonths" deve ser menor ou igual a "maxAgeMonths".`
- Valor fora de 0 a 24 ou que não é inteiro: erro de validação da query.

## Tipos

```ts
interface ChildListQuery {
  // ...filtros que já existem
  minAgeMonths?: number
  maxAgeMonths?: number
}
```

## O que o front faz

Adicionar um seletor **Idade** na aba Crianças e voltar para `page=1` quando ele mudar. Sugestão de faixas (podem ser
ajustadas sem mudar a API):

| Opção           | Parâmetros                        |
| --------------- | --------------------------------- |
| Todas as idades | nenhum                            |
| Até 5 meses     | `maxAgeMonths=5`                  |
| 6 a 11 meses    | `minAgeMonths=6&maxAgeMonths=11`  |
| 12 a 24 meses   | `minAgeMonths=12&maxAgeMonths=24` |

"Limpar filtros" também limpa a idade.
