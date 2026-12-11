# Status de APAC: novo `EM_ANALISE` ("Em análise")

**API:** branch `feat/status-em-analise`, migration `20261117140000_status_em_analise` · **Aditivo** (nada que já
existe mudou).

Continuação de `2026-11-17-status-aguardo-para-inserido.md`. Lá, o antigo `AGUARDO` virou `INSERIDO`. Agora
volta um status **"Em análise"**, com outra função, como valor novo: `EM_ANALISE`. Nenhuma APAC existente está
nele: ele começa vazio.

## Contrato

```ts
type ApacStatus = "PENDENTE" | "INSERIDO" | "EM_ANALISE" | "APROVADO" | "CANCELADO" | "NEGADO" | "ENTREGUE"
```

- `GET /apacs`: aceita `?status=EM_ANALISE`; APACs podem vir com esse status.
- `POST /apacs` e `PATCH /apacs/:id`: aceitam `status: "EM_ANALISE"`.
- **Conta como pendente.** `PENDING_STATUSES` = `["PENDENTE", "INSERIDO", "EM_ANALISE"]`:
  - `POST /reports/apacs` → `pendingQueue.statuses` e `pendingQueue.total` incluem `EM_ANALISE`;
    `countByStatus*` podem trazer a chave `EM_ANALISE`.
  - `GET /notifications` → `urgentApacs` inclui urgentes em `EM_ANALISE`; `statuses` traz o valor novo.

## O que mudar no front

Em `src/lib/apac.ts`, acrescentar depois de `INSERIDO` (a ordem do enum é a ordem do fluxo):

```ts
EM_ANALISE: "EM_ANALISE",       // APAC_STATUS
EM_ANALISE: "Em análise",       // label
EM_ANALISE: "info",             // variante do badge (sugestão; diferente do "warning" do Inserido)
```

- `src/components/apacs/apac-stats.tsx`: card `{ label: "Em análise", status: APAC_STATUS.EM_ANALISE }`, se
  quiserem a contagem.
- `src/lib/dashboard.ts`: incluir `EM_ANALISE` na lista de status e dar uma cor.
- Selects/filtros de status que montam a lista a partir de `APAC_STATUS` passam a mostrar a opção sozinhos.
- Textos do dashboard ("pendentes e inseridas") podem passar a mencionar "em análise".

## Deploy

É aditivo: a API pode subir antes do front sem quebrar nada. O front só não deve mandar `EM_ANALISE` antes da API
nova estar no ar (→ `400`).
