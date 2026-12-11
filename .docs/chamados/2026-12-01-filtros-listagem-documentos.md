# Chamado: `GET /documents` não filtra por tipo, destino nem período

- **Aberto em:** 2026-12-01
- **Aberto por:** frontend (ICOS, Secretaria de Saúde), issue #71 (tela "Documentos e protocolos")
- **Severidade:** média. Nada quebra, mas a tela mostra filtros que não fazem efeito.
- **Ambiente:** API local (branch `chore/remove-legado-documentos`, que inclui `feat/tipos-documentos`) com o banco de teste do `.env.dev`
- **Front afetado:** branch `feat/documentos-protocolos`, em `http://saojosedosramos.pb.localhost:3001/documents`

## Resumo

A issue #71 pede filtros na listagem de documentos: tipo, destino, situação e período de cadastro.
O front envia todos eles na query de `GET /documents`, mas a API só aplica `search` e `status`. Os
outros parâmetros são **ignorados em silêncio**, sem `400`, e a listagem volta inteira. No print do
teste, com "Memorando" selecionado, a lista continuou mostrando Despacho, Ofício, Notificação etc.

Em `src/repositories/document.repository.ts`, o `getAll` só monta `where.OR` (search) e `where.status`.
Em `src/schemas/index.ts`, o `listQuerySchema` de documentos não declara propriedades extras.

## Como reproduzir

```bash
# Esperado: só memorandos. Recebido: todos os tipos (mesmo total de sem filtro).
curl -s "http://localhost:3000/documents?type=MEMORANDO&pageSize=100" \
  -H "Authorization: Bearer <token>" -H "X-Tenant: saojosedosramos.pb"

# Esperado: só documentos para RH. Recebido: todos.
curl -s "http://localhost:3000/documents?destination=RH" -H "Authorization: Bearer <token>" -H "X-Tenant: saojosedosramos.pb"

# Esperado: só cadastrados entre 25 e 30/11. Recebido: todos.
curl -s "http://localhost:3000/documents?startDate=2026-11-25&endDate=2026-11-30" -H "Authorization: Bearer <token>" -H "X-Tenant: saojosedosramos.pb"
```

## O que o front já envia (contrato pedido)

Parâmetros novos e opcionais em `GET /documents`, combináveis entre si e com `page`/`pageSize`/`search`/`status`:

| Parâmetro     | Valores                                      | Regra                                                                 |
| ------------- | -------------------------------------------- | --------------------------------------------------------------------- |
| `type`        | `DocumentTypes` (`MEMORANDO` … `OUTRO`)      | igualdade em `type`; `OUTRO` traz também os antigos migrados          |
| `destination` | `DocumentDestinations` (`COMPRAS` … `OUTRO`) | igualdade em `destination`                                            |
| `startDate`   | `YYYY-MM-DD`                                 | `created_at >=` início do dia **no horário da Paraíba**; vale sozinho |
| `endDate`     | `YYYY-MM-DD`                                 | `created_at <=` fim do dia no horário da Paraíba; vale sozinho        |

- **Mesmo comportamento de `GET /apacs`** com `startDate`/`endDate`: dia inteiro em UTC−3, cada um vale
  sozinho, formato inválido ou `startDate > endDate` → `400` com mensagem em português.
- **Valor fora do enum** → `400`, como já acontece com `status`.
- **`pagination.total`** precisa refletir os filtros. O front não filtra nem conta a página carregada.
- O front monta a query em `listDocuments` (`src/api/documents.ts`), com `toListQuery(list, { type, destination, startDate, endDate })`.

## Sugestão de implementação

1. Em `src/schemas/index.ts`, passar ao `listQuerySchema` de documentos as propriedades extras `type`
   (enum `DocumentTypes`), `destination` (enum `DocumentDestinations`) e `startDate`/`endDate` (mesmo
   formato das APACs). Em seguida, estender o `ListQueryDto` de documentos.
2. Em `DocumentRepository.getAll`, somar ao `where`: `type`, `destination` e
   `created_at: { gte, lte }`, convertendo as datas como a listagem de APACs já converte.
3. Atualizar `.docs` com um comunicado em `att-backend/` (`AAAA-MM-DD-filtros-documentos.md`).

## Enquanto isso

O mock do front (`mock/server.mjs`, `parseDocumentFilters`) já implementa esse contrato, e é por isso que
o problema só apareceu contra a API real. O PR do front fica aguardando: ou esta mudança na API,
ou a decisão de esconder os três filtros até ela sair.

## Resposta da API (2026-12-01)

Resolvido no PR #83 (`feat/filtros-documentos`), commit "feat: filtros de tipo, destino e período em
GET /documents", com o contrato acima sem alterações. Testado na API local com o banco dev: cada filtro
sozinho, combinados, `total` filtrado e os `400`. Detalhes em `att-backend/2026-12-01-filtros-documentos.md`.
Para testar localmente, rode a API na branch `chore/remove-legado-documentos` (já inclui a correção).
