# Chamado: API devolve 500 em toda rota que resolve o município (`X-Tenant`)

- **Aberto em:** 2026-11-16 (último teste: 21:23 UTC)
- **Aberto por:** frontend (ICOS — Secretaria de Saúde)
- **Severidade:** crítica, com o sistema fora do ar para os municípios. Ninguém consegue nem ver a tela de login.
- **Ambiente:** produção, `https://secretaria-de-saude-sao-jose.onrender.com`
- **Front afetado:** `https://saojosedosramos.pb.icosaude.com.br` (e qualquer outro `<municipio>.<uf>.icosaude.com.br`)

## Resumo

Qualquer requisição cujo `X-Tenant` tenha formato válido (`<municipio>.<uf>`) recebe
**`500 Internal Server Error`**. Isso vale para um município que existe, para um que não existe e para
o `POST /auth/login`. Rotas que respondem **antes** de consultar o município continuam normais. Por isso
o erro parece estar na **busca do município no banco** (ou em algo que roda logo depois dela, para todo
slug bem formado), e não em um endpoint específico.

Não é rede nem cold start: a API responde rápido (0,2 a 2 s) e de forma consistente, e as rotas que não
dependem do município funcionam.

## Como reproduzir

```bash
# Município existente → esperado 200 com { name, slug, active, logos }; recebido 500
curl -i https://secretaria-de-saude-sao-jose.onrender.com/auth/tenant -H "X-Tenant: saojosedosramos.pb"

# Slug bem formado mas inexistente → esperado 404 "Município não encontrado."; recebido 500
curl -i https://secretaria-de-saude-sao-jose.onrender.com/auth/tenant -H "X-Tenant: abc.pb"

# Login com credencial inválida → esperado 401; recebido 500
curl -i -X POST https://secretaria-de-saude-sao-jose.onrender.com/auth/login \
  -H "Content-Type: application/json" -H "X-Tenant: saojosedosramos.pb" \
  -d '{"cpf":"00000000000","password":"x-invalida-123"}'
```

Corpo de todos os 500:

```json
{ "statusCode": 500, "error": "Internal Server Error", "message": "Erro interno do servidor." }
```

## Matriz de testes (2026-11-16)

| Requisição                                                  | Esperado | Recebido | Consulta o município?   |
| ----------------------------------------------------------- | -------- | -------- | ----------------------- |
| `GET /auth/tenant` com `X-Tenant: saojosedosramos.pb`       | 200      | **500**  | sim                     |
| `GET /auth/tenant` com `X-Tenant: abc.pb` (não existe)      | 404      | **500**  | sim                     |
| `POST /auth/login` (credencial inválida), tenant válido     | 401      | **500**  | sim                     |
| `GET /auth/tenant` sem `X-Tenant`                           | 400      | 400 ✅   | não                     |
| `GET /auth/tenant` com `X-Tenant: saojosedosramos` (sem UF) | 404      | 404 ✅   | não (formato inválido)  |
| `GET /auth/tenant` com `X-Tenant: x`                        | 404      | 404 ✅   | não (formato inválido)  |
| `POST /auth/login` com corpo `{}`                           | 400      | 400 ✅   | não (validação do body) |
| `GET /apacs` sem token                                      | 401      | 401 ✅   | não (auth antes)        |

**Leitura:** tudo que é recusado antes de chegar ao banco funciona. Tudo que precisa buscar o município
quebra, inclusive quando a resposta correta seria 404.

## Hipóteses (para checar nos logs do Render)

1. **Banco / Prisma**: a conexão com o PostgreSQL caiu, as credenciais ou a `DATABASE_URL` mudaram, o pool
   está esgotado, ou falta uma **migration** em produção (por exemplo, uma coluna nova na tabela de
   municípios que o Prisma Client já espera). Essa é a mais provável, porque até um slug inexistente dá
   500, e um `findUnique` que não acha nada devolveria `null`/404.
2. **Deploy de hoje (logos do município)**: o comunicado `2026-11-16-logos-municipio` adicionou `logos` ao
   `GET /auth/tenant` (URLs assinadas do R2). Se o `select`/`include` do município passou a ler colunas novas
   (ex.: chave da logo) e a migration não rodou em produção, a busca quebra para qualquer slug, o que
   bate com a hipótese 1. Uma variável do R2 faltando, sozinha, não explicaria o 500 no slug inexistente
   nem no login.
3. Middleware de tenant que lança uma exceção não tratada depois do parse do slug (cache, Redis, log de
   atividade, etc.).

Peço que confirmem pelo stack trace do 500 nos logs, em qualquer uma das requisições acima.

## Impacto no front

- Sem o `GET /auth/tenant`, o `TenantGate` não consegue validar o município, e o login também falha (500).
- Hoje o front ainda **amplifica** o erro: fica num loop de novas tentativas em `/auth/tenant` (cerca de 25
  requisições a cada 36 s por aba aberta) e só mostra um spinner. Isso será corrigido no front
  (`retryOnMount: false` no `useTenant`). Mesmo assim o sistema fica inutilizável enquanto a API devolver 500.

## Critério de aceite

- `GET /auth/tenant` com `X-Tenant: saojosedosramos.pb` → `200` com `{ name, slug, active, logos }`.
- `GET /auth/tenant` com `X-Tenant: abc.pb` → `404 "Município não encontrado."`.
- `POST /auth/login` com credencial inválida → `401`; com credencial válida → `200` com token.
- Se a causa for migration ou schema, avisar por um comunicado em `.docs/att-backend/` caso algo mude no
  contrato.
