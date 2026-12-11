# Chamado: observação (`note`) da APAC não é gravada

- **Aberto em:** 2026-12-04
- **Aberto por:** frontend (ICOS, Secretaria de Saúde), após o comunicado [2026-12-04-observacao-apac](../att-backend/2026-12-04-observacao-apac.md)
- **Severidade:** média. Nada quebra, mas a observação digitada pelo usuário some sem aviso.
- **Ambiente:** API local (branch `feat/observacao-apac`, commit `7e94291`) em `http://localhost:3000`
- **Front afetado:** `http://saojosedosramos.pb.localhost:3001/apacs` (cadastro, detalhe e edição de APAC)

## Resumo

O front envia `note` no `POST /apacs` e no `PATCH /apacs/:id`, como pede o comunicado. A API aceita o
campo (o schema valida e não dá `400`), mas **não o grava**: a APAC volta sem `note` em `GET /apacs` e
na própria resposta do `POST`/`PATCH`. No teste, APACs cadastradas com observação aparecem sem ela
no detalhe, e a edição abre com o campo vazio.

## Causa provável

Em `src/services/apac.service.ts`:

- `normalizeNote()` foi criada (fim do arquivo), mas **nunca é chamada**.
- `create()` monta `apecDataForDb` campo a campo (`municipality` incluso) e **não copia `note`**.
- `update()` monta `apacDataForDb` do mesmo jeito e também **não copia `note`**.

O resto da cadeia já está pronto: o schema (`src/schemas/index.ts`) aceita `note`, o repositório
(`src/repositories/apac.repository.ts`) grava `data.note` no `create` e no `update` e devolve `note` nas
leituras, e a coluna existe no `schema.prisma`. O dado só se perde no service.

## Como reproduzir

```bash
# 1. Cria com observação
curl -s -X POST http://localhost:3000/apacs \
  -H "Authorization: Bearer <token>" -H "X-Tenant: saojosedosramos.pb" -H "Content-Type: application/json" \
  -d '{"name":"TESTE","cns":"111111111111111","procedure":"AUDIOMETRIA","acs":"MARLON","priority":"ELETIVO","note":"Paciente precisa de transporte."}'
# Esperado: apac.note = "Paciente precisa de transporte."  Recebido: sem `note`.

# 2. Edita a observação
curl -s -X PATCH http://localhost:3000/apacs/<id> \
  -H "Authorization: Bearer <token>" -H "X-Tenant: saojosedosramos.pb" -H "Content-Type: application/json" \
  -d '{"note":"Nova observação"}'
# Esperado: note = "Nova observação".  Recebido: sem `note`.
```

## Sugestão de correção

```ts
// create()
if (data.note !== undefined) {
  apecDataForDb.note = normalizeNote(data.note)
}

// update() — ausente não mexe; null ou "" apaga (normalizeNote devolve null)
if (data.note !== undefined) {
  apacDataForDb.note = normalizeNote(data.note)
}
```

Conferir se `ApacRepositoryCreateInput`/`ApacRepositoryUpdateInput` aceitam `note: string | null`
(o repositório já usa `data.note`).

## Critério de aceite

- `POST /apacs` com `note` → a resposta e o `GET /apacs` trazem o `note` (sem espaços nas pontas).
- `POST` com `note` `""`, só espaços ou `null` → APAC sem observação (campo ausente).
- `PATCH` com texto substitui; com `""` ou `null` apaga; sem o campo não mexe.
- `note` com mais de 2000 caracteres → `400` (já funciona).

## Lado do front

Nenhuma mudança necessária depois da correção: cadastro, detalhe, prévia na tabela e edição já
leem e enviam `note` conforme o comunicado. As APACs cadastradas até a correção ficaram sem
observação e precisam ser preenchidas de novo pela edição.
