# Status de APAC: `AGUARDO` virou `INSERIDO`

**API:** branch `feat/dev-acesso-dashboard`, migration `20261117130000_status_aguardo_para_inserido` · **Quebra contrato.**

O cliente pediu que o status exibido como "Em análise" passe a se chamar **"Inserido"**. No banco o valor
`AGUARDO` foi **renomeado** para `INSERIDO` (`ALTER TYPE ... RENAME VALUE`): todas as APACs que estavam em
`AGUARDO` agora vêm como `INSERIDO`, sem recadastro. **O valor `AGUARDO` não existe mais na API.**

Um novo status "Em análise", com outra função, virá numa próxima mudança (valor novo, ex. `EM_ANALISE`). Até
lá, não use "Em análise" como label de nenhum status.

---

## O que mudou no contrato

Enum `Status`, em toda a API:

```ts
// antes
type ApacStatus = "PENDENTE" | "AGUARDO" | "APROVADO" | "CANCELADO" | "NEGADO" | "ENTREGUE"
// agora
type ApacStatus = "PENDENTE" | "INSERIDO" | "APROVADO" | "CANCELADO" | "NEGADO" | "ENTREGUE"
```

Afeta:

- `GET /apacs`: `status` das APACs e o filtro `?status=` (`?status=AGUARDO` agora → `400`).
- `POST /apacs` e `PATCH /apacs/:id`: mandar `status: "AGUARDO"` → `400`.
- `POST /reports/apacs`: chaves de `countByStatus` / `countByStatusInPeriod` e
  `pendingQueue.statuses` = `["PENDENTE", "INSERIDO"]`.
- `GET /notifications`: `urgentApacs.statuses` = `["PENDENTE", "INSERIDO"]`.

A fila de pendentes **não mudou de comportamento**: "Inserido" conta como pendente, exatamente como o
antigo `AGUARDO`.

---

## O que mudar no front

Trocar `AGUARDO` por `INSERIDO` e o texto "Em análise" por "Inserido":

| Arquivo                               | Hoje                                                       | Depois                                                |
| ------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------- |
| `src/lib/apac.ts:12`                  | `AGUARDO: "AGUARDO"`                                       | `INSERIDO: "INSERIDO"`                                |
| `src/lib/apac.ts:278`                 | `AGUARDO: "Em análise"`                                    | `INSERIDO: "Inserido"`                                |
| `src/lib/apac.ts:288`                 | `AGUARDO: "warning"`                                       | `INSERIDO: "warning"`                                 |
| `src/components/apacs/apac-stats.tsx` | `{ label: "Em análise", status: APAC_STATUS.AGUARDO }`     | `{ label: "Inserido", status: APAC_STATUS.INSERIDO }` |
| `src/lib/dashboard.ts:9` e `:19`      | `APAC_STATUS.AGUARDO`, `AGUARDO: "var(--sidebar-primary)"` | `INSERIDO`                                            |

Revisar também os textos soltos que falam em "em análise" referindo-se a esse status:

- `src/components/dashboard/dashboard-kpis.tsx` ("pendentes e em análise" → "pendentes e inseridas").
- `src/components/dashboard/dashboard-urgent-card.tsx` ("urgentes pendentes ou em análise").
- `src/index.css` (comentário "amarelo = pendente/em análise").
- `src/components/apacs/apac-flow.tsx` ("3. Análise / Em análise pela regulação") é uma **etapa do fluxo**,
  não o status. Manter, salvo pedido do cliente.

Depois rode o typecheck: se o tipo de status vem de `APAC_STATUS`, qualquer `AGUARDO` restante aparece como erro.

## Deploy

A migration **já foi aplicada em produção**. O front publicado hoje ainda manda e espera `AGUARDO`; publique esta
mudança o quanto antes, junto com o deploy da API.
