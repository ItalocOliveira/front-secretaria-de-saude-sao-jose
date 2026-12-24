# Sino: pendências de APAC

Branch da API: `feat/notificacao-pendencias-apac`. Mudança **aditiva** em `GET /notifications`, sem migration.

## Pendências de APAC (`apacReviewsToAnswer` e `apacReviewsToCheck`)

Dois grupos novos (aditivo), por enquanto **só `TESTER`**; para os outros cargos vêm `null`. Os dois entram no `total`.

- **`apacReviewsToAnswer`** (lado do médico): pendências designadas a quem está logado e **ainda não respondidas**. Mesma
  ordem de `GET /prontuario/apac-reviews?state=OPEN`. Some quando o médico reenvia.
- **`apacReviewsToCheck`** (lado da Regulação): respostas reenviadas pelo médico e **ainda não conferidas** (estado
  `REVISADA`). Some ao conferir ou pedir novo complemento.

`{ count, items }` (até 10). Cada item tem o mesmo formato das listas de pendências
(`CONTRATO_PRONTUARIO_PENDENCIAS_APAC.md`), sem o texto do pedido nem da resposta; `hasDraft` só em `apacReviewsToAnswer`.

```ts
apacReviewsToAnswer: { count: number; items: ApacReviewListItem[] } | null
apacReviewsToCheck: { count: number; items: ApacReviewListItem[] } | null
```

No front: cada item leva à pendência (`id` é o da rodada) na tela do lado correspondente. O `TESTER` vê os dois grupos.
