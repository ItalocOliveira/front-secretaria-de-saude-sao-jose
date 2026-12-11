# Chamado: `GET /documents` devolve 500 em produção ("Erro ao listar Documents")

- **Aberto em:** 2026-12-01
- **Aberto por:** frontend (ICOS, Secretaria de Saúde)
- **Severidade:** alta. A tela de Documentos não lista nada e os indicadores não carregam. O cadastro provavelmente também falha.
- **Ambiente:** produção, `https://secretaria-de-saude-sao-jose.onrender.com`
- **Front afetado:** `https://saojosedosramos.pb.icosaude.com.br/documents`

## Sintoma

Toda chamada a `GET /documents` responde `500` com `{ "error": "Erro ao listar Documents" }`. Isso inclui a
mais simples, `?page=1&pageSize=1` sem nenhum filtro (a mesma que o front antigo fazia). As outras rotas,
como `GET /auth/tenant`, respondem `200`.

## Causa provável (confirmada pelo estado do banco)

A migration **`20261202120000_remove_legado_documentos` já foi aplicada no banco de produção**, mas o
código que espera por ela **não está no ar**:

- `prisma migrate status` contra o banco do `.env` da API (`ep-falling-haze…`) diz que as **47** migrations
  estão aplicadas, inclusive a `20261202120000_remove_legado_documentos`.
- Essa migration remove as colunas `documents.name` e `documents.sequence_number`.
- A `main` da API (deploy atual: PR #82 + PR #83, merge `54f0ec1`) **não tem essa migration**, e o
  `schema.prisma` dela ainda declara `name String?` e `sequence_number Int @unique`.
- O Prisma Client gerado a partir da `main` seleciona essas colunas no `findMany`, o Postgres responde
  "column does not exist" e o controller transforma isso em `500 Erro ao listar Documents`.
- A branch que remove as colunas do schema, `chore/remove-legado-documentos` (commit `b3efddf`), existe só
  localmente: não foi enviada ao GitHub e não tem PR.

A própria migration avisa: _"NÃO é aditiva: só aplicar em produção DEPOIS que o código … estiver no ar."_
Ela foi aplicada antes do código.

> Confirme que o `DATABASE_URL` do `.env` local da API é o mesmo do serviço no Render. Se não for, o
> raciocínio vale para o banco que o Render usa: rode `prisma migrate status` nele.

## Como resolver (escolher um)

1. **Recomendado:** publicar e fazer deploy da `chore/remove-legado-documentos` (push, PR, merge na
   `main`). O schema passa a não ter `name`/`sequence_number`, e o banco já está assim.
2. **Reverter o banco:** recriar as colunas (`name TEXT NULL`, `sequence_number SERIAL UNIQUE`) e remover
   a linha da migration em `_prisma_migrations`. É pior: perde a sequência original e exige reaplicar depois.

## Como validar

```bash
curl -i "https://secretaria-de-saude-sao-jose.onrender.com/documents?page=1&pageSize=1" \
  -H "Authorization: Bearer <token>" -H "X-Tenant: saojosedosramos.pb"
# esperado: 200 { data: [...], pagination: {...} }
```

Depois disso, a tela de Documentos deve carregar a lista e os três indicadores sem mudança nenhuma no front.

## Resposta da API (2026-12-01)

Diagnóstico confirmado no banco de produção (só leitura): a `20261202120000_remove_legado_documentos` foi
aplicada às 18:01 UTC e `documents.name`/`sequence_number` não existem mais. Os 7 documentos têm `other_type`
preenchido, então nenhum dado se perdeu.

Correção pela opção 1: PR #84 (`chore/remove-legado-documentos`), que tira as duas colunas do schema e do
repository. Não há nada a rodar no banco. Depois do merge e do deploy no Render, valide com o `curl` acima.
