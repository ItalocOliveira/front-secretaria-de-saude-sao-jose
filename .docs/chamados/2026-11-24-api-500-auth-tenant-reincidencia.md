# Chamado: API volta a devolver 500 em toda rota que resolve o município (reincidência)

- **Aberto em:** 2026-11-24 (último teste: 11:57 UTC)
- **Aberto por:** frontend (ICOS, Secretaria de Saúde)
- **Severidade:** crítica, com o sistema fora do ar para os municípios. A tela de login nem chega a aparecer: fica só o spinner.
- **Ambiente:** produção, `https://secretaria-de-saude-sao-jose.onrender.com`
- **Front afetado:** `https://saojosedosramos.pb.icosaude.com.br` (e qualquer outro `<municipio>.<uf>.icosaude.com.br`)
- **Chamado anterior com o mesmo sintoma:** [`2026-11-16-api-500-resolucao-municipio.md`](2026-11-16-api-500-resolucao-municipio.md)

## Resumo

É o **mesmo quadro do chamado de 16/11**. Qualquer requisição com `X-Tenant` em formato válido
(`<municipio>.<uf>`) recebe **`500 Internal Server Error`**, inclusive para um município que não existe.
Rotas recusadas **antes** de consultar o município (falta de header, slug mal formado, body inválido,
falta de token) respondem normalmente.

Não é rede nem cold start: a API responde em menos de 1 s, de forma consistente, e as rotas que não
dependem do município funcionam.

## Como reproduzir

```bash
# Município existente → esperado 200 com { name, slug, active, suspendAt, logos }; recebido 500
curl -i https://secretaria-de-saude-sao-jose.onrender.com/auth/tenant -H "X-Tenant: saojosedosramos.pb"

# Slug bem formado mas inexistente → esperado 404 "Município não encontrado."; recebido 500
curl -i https://secretaria-de-saude-sao-jose.onrender.com/auth/tenant -H "X-Tenant: abc.pb"
```

Corpo de todos os 500:

```json
{ "statusCode": 500, "error": "Internal Server Error", "message": "Erro interno do servidor." }
```

No navegador (console do front em produção):

```
GET https://secretaria-de-saude-sao-jose.onrender.com/auth/tenant 500 (Internal Server Error)   ×3
```

## Matriz de testes (2026-11-24, 11:57 UTC)

| Requisição                                                  | Esperado | Recebido        | Consulta o município?   |
| ----------------------------------------------------------- | -------- | --------------- | ----------------------- |
| `GET /auth/tenant` com `X-Tenant: saojosedosramos.pb`       | 200      | **500** (0,9 s) | sim                     |
| `GET /auth/tenant` com `X-Tenant: abc.pb` (não existe)      | 404      | **500** (0,8 s) | sim                     |
| `GET /auth/tenant` sem `X-Tenant`                           | 400      | 400 ✅          | não                     |
| `GET /auth/tenant` com `X-Tenant: saojosedosramos` (sem UF) | 404      | 404 ✅          | não (formato inválido)  |
| `POST /auth/login` com corpo `{}`                           | 400      | 400 ✅          | não (validação do body) |
| `GET /apacs` sem token                                      | 401      | 401 ✅          | não (auth antes)        |

**Leitura:** tudo que é recusado antes de chegar ao banco funciona. Tudo que precisa buscar o município
quebra, inclusive quando a resposta correta seria 404. Um `findUnique` que não acha nada devolveria
`null`/404, então a falha está na **própria consulta** ao município, não no dado de São José.

## Hipótese principal: deploy da suspensão agendada sem migration

O comunicado [`2026-11-24-suspensao-agendada.md`](../att-backend/2026-11-24-suspensao-agendada.md), de hoje,
acrescenta a coluna `suspend_at` ao município e o campo `suspendAt` ao `GET /auth/tenant`. Se o código novo
(Prisma Client já gerado com `suspend_at`) subiu no Render sem `prisma migrate deploy` no banco de produção,
toda leitura da tabela de municípios quebra (coluna inexistente). Isso bate com o 500 para qualquer slug
bem formado.

É o mesmo padrão da hipótese levantada em 16/11 (deploy das logos, colunas novas sem migration).

Outras hipóteses, menos prováveis:

1. Conexão com o PostgreSQL caída, `DATABASE_URL` alterada ou pool esgotado.
2. Exceção não tratada no middleware de tenant depois do parse do slug, por exemplo na comparação de
   `suspend_at` com o relógio, que o comunicado diz ser feita "a cada requisição".

**Pedido:** confirmar pelo stack trace do 500 nos logs do Render, em qualquer uma das requisições acima.

## Impacto no front

- Sem o `GET /auth/tenant`, o `TenantGate` não valida o município. O login também depende do município, então
  o sistema fica inutilizável enquanto a API devolver 500.
- O spinner infinito de 16/11 voltou porque a correção prometida no chamado anterior (`retryOnMount: false`
  no `useTenant`) não tinha sido aplicada. Agora está aplicada: com a API em 500, o front faz 3 tentativas
  e mostra o login, sem repetir a busca. O login continua falhando enquanto a API devolver 500.
- Nada muda no contrato para o front: assim que a rota voltar a responder `200`, o app volta sozinho, sem deploy.

## Pedido de prevenção

É a segunda vez em 8 dias que um deploy que mexe no município derruba todas as prefeituras. Sugestões:

- Rodar `prisma migrate deploy` no build/start do Render (antes de subir o servidor), para o código nunca
  ficar à frente do schema.
- Um smoke test pós-deploy: `GET /auth/tenant` com um município conhecido precisa dar `200`, e com `abc.pb`
  precisa dar `404`.

## Critério de aceite

- `GET /auth/tenant` com `X-Tenant: saojosedosramos.pb` → `200` com `{ name, slug, active, suspendAt, logos }`.
- `GET /auth/tenant` com `X-Tenant: abc.pb` → `404 "Município não encontrado."`.
- `POST /auth/login` com credencial inválida → `401`; com credencial válida → `200` com token.
- Informar a causa confirmada neste chamado (ou num comunicado em `.docs/att-backend/`, se algo mudar no contrato).

---

## Resolução (backend, 2026-11-24)

**Status:** resolvido. Nada muda no contrato para o front.

**Causa confirmada:** a hipótese principal estava certa. O PR #70 (suspensão agendada) foi mergeado às 03:23 UTC
e o Render publicou o código novo. O build do Render não roda `prisma migrate deploy`, então a migration
`20261124120000_tenant_suspend_at` ficou pendente no banco de produção (confirmado com `prisma migrate status`).
O `TenantRepository` passou a selecionar `suspend_at` em `findBySlug`/`findById`, a coluna não existia e toda
consulta ao município falhava (500), inclusive para slug inexistente e no `authenticate`. A lógica de suspensão em
si não participou do erro: a falha acontecia antes, na consulta.

**Correção:** `npx prisma migrate deploy` em produção (`ALTER TABLE "tenants" ADD COLUMN "suspend_at" TIMESTAMP(3)`,
coluna nula, sem backfill). Não precisou de redeploy.

**Critérios de aceite, verificados depois da correção:**

| Requisição                                            | Resultado                                                     |
| ----------------------------------------------------- | ------------------------------------------------------------- |
| `GET /auth/tenant` com `X-Tenant: saojosedosramos.pb` | `200` `{ name, slug, active: true, suspendAt: null, logos }`  |
| `GET /auth/tenant` com `X-Tenant: abc.pb`             | `404 "Município não encontrado."`                             |
| `POST /auth/login` com credencial inválida            | `401 "Credenciais inválidas."`                                |
| `GET /apacs` com token inválido                       | `401` (o `authenticate` voltou a consultar o município)       |
| `POST /auth/login` com credencial válida              | não testado pelo backend (sem credencial); confirmar no front |

**Prevenção:** em análise colocar `prisma migrate deploy` no deploy do Render e um smoke test do `/auth/tenant`
(200 para município conhecido, 404 para `abc.pb`) depois de cada deploy.
