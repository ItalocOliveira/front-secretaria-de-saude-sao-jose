# API mockada

Mock da API descrita em [`.docs/api-backend.md`](../.docs/api-backend.md), para testar chamadas do front sem depender do backend.

```bash
pnpm api:mock              # http://localhost:3000
pnpm api:mock --port 4000  # outra porta (ou PORT=4000)
pnpm api:mock --reset      # descarta os dados e recomeça do seed
pnpm api:seed              # regera o seed (mock/gen-seed.mjs) com datas relativas a hoje
```

## Arquivos

| Arquivo        |                                                         |
| -------------- | ------------------------------------------------------- |
| `server.mjs`   | JWT, roles e validações por cima do json-server         |
| `db.seed.json` | dados iniciais, versionados (gerado por `gen-seed.mjs`) |
| `gen-seed.mjs` | gerador determinístico do seed (`pnpm api:seed`)        |
| `db.json`      | banco em uso — gitignored, recriado a partir do seed    |

Escritas (`POST`, `PATCH`, `PUT`, `DELETE`) persistem em `db.json` e sobrevivem a reinicializações. Para voltar ao estado inicial, `pnpm api:mock --reset`.

## Seed

14 usuários (todos os cargos), 72 APACs (todos os status e prioridades, vários municípios, com/sem CNS, CPF, observação; 30 no mês atual), 25 itens do almoxarifado em todos os tipos (5 abaixo do mínimo, 1 emprestado, 208 movimentações que fecham com o estoque) e 30 documentos (todos os tipos, destinos e status; numeração por tipo e ano). As datas são relativas ao dia em que o seed foi gerado: se o mês atual ficar vazio no dashboard, rode `pnpm api:seed` e depois `pnpm api:mock --reset`. Fotos e PDFs não vêm no seed (`has_image`/`has_pdf` = `false`).

## Município (`X-Tenant`)

`GET /auth/tenant` conhece `saojosedosramos.pb` e `salgadodesaofelix.pb`; outro slug dá `404 "Município não encontrado."`. Não há município padrão: sem o header, `GET /auth/tenant` e `POST /auth/login` dão `400 "Município não informado."`, como a API real. Só isso é simulado: contas e dados **não** são separados por município. Para testar a tela de erro, abra `http://naoexiste.pb.localhost:3001`; `http://localhost:3001` (sem município) mostra a landing e não chama o mock.

`mari.pb` existe mas está **suspenso** (`active: false`): o login dá `403` e as rotas autenticadas dão `401`, os dois com `"Acesso deste município suspenso. Procure o suporte do ICOS."`. Abra `http://mari.pb.localhost:3001` para ver a tela de acesso suspenso.

## Credenciais

Uma conta por role, para exercitar a matriz de permissões:

| Role                   | CPF           | Senha            |
| ---------------------- | ------------- | ---------------- |
| `DEV`                  | `11111111111` | `dev123`         |
| `DIRETOR`              | `22222222222` | `diretor123`     |
| `SECRETARIO`           | `33333333333` | `secretaria123`  |
| `RECEPCIONISTA`        | `44444444444` | `recepcao123`    |
| `REGULADOR`            | `55555555555` | `regulador123`   |
| `COORDENADOR`          | `66666666666` | `coordenador123` |
| `SETOR_ADMINISTRATIVO` | `77777777777` | `setoradm123`    |
| `MEDICO`               | `88888888888` | `medico123`      |
| `MEDICO`               | `99999999999` | `medica123`      |
| `ENFERMEIRO`           | `10101010101` | `enfermeiro123`  |
| `DENTISTA`             | `12121212121` | `dentista123`    |
| `RECEPCIONISTA`        | `13131313131` | `recepcao123`    |
| `REGULADOR`            | `14141414141` | `regulador123`   |
| `COORDENADOR`          | `15151515151` | `coordenador123` |

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"cpf":"11111111111","password":"dev123"}' | jq -r .token)

curl http://localhost:3000/apacs -H "Authorization: Bearer $TOKEN"
```

O token é um JWT HS256 real: a assinatura é verificada, o `exp` é de 1 hora e o payload (`{ id, cpf, role, iat, exp }`) pode ser decodificado no front. Token ausente, mal formatado, adulterado ou expirado devolve os mesmos `401` da doc; role insuficiente devolve `403`.

## Endpoints

Iguais aos da doc — mesmos códigos de status, mesmas mensagens de erro, mesma matriz de roles. `GET /` lista todas as rotas.

Além do que a doc marca como implementado, o mock também responde a rotas ainda **previstas** no backend, para você poder construir a tela antes da API existir:

- `GET /users/:id`, `GET /apacs/:id`
- `PATCH`, `PUT`, `DELETE` em `/users/:id` e `/apacs/:id`

Elas usam as mesmas roles da coleção. Atenção: `PATCH /apacs/:id` aceita qualquer `status` — a transição `PENDENTE → INSERIDO → EM_ANALISE → APROVADO | CANCELADO | NEGADO` **não** é validada aqui.

### Vacinação infantil (`/vaccination/*`)

O módulo ainda **não existe** na API real (só a fase 1, banco). O mock (`mock/vaccination.mjs`) implementa o **contrato proposto** de [`.docs/att-backend/2026-12-16-modulo-vacinacao-infantil.md`](../.docs/att-backend/2026-12-16-modulo-vacinacao-infantil.md) — crianças, doses, histórico, anotações fora do plano, profissionais e agenda — com o calendário PNI (28 doses) e 8 crianças de exemplo (alergia, atrasadas, conclusão pendente, concluída, inativa). Acesso: `DEV`, `DIRETOR`, `SECRETARIO`, `COORDENADOR`, `MEDICO`, `ENFERMEIRO`. Fora do mock: calendário/vacinas (`/calendar`, `/vaccines`) e o grupo `vaccination` de `GET /notifications`. Quando a API publicar cada fase, confira os campos contra o comunicado dela.

### Query params

As listagens (`GET /apacs`, `/documents`, `/itens`, `/users`) seguem o contrato paginado da API real (`.docs/temp/MUDANCAS_CONTRATO_SEGURANCA.md`): respondem `{ data, pagination }` e aceitam só `page`, `pageSize` (1–100, padrão 50), `search` (nome) e `status` (em `/users`, filtra o `role`). `GET /apacs` aceita também `priority`, `procedure` (código) e `startDate`/`endDate` (`YYYY-MM-DD`). Valor fora da regra → `400`.

```
GET /apacs?page=2&pageSize=20
GET /apacs?search=maria&status=PENDENTE
GET /apacs?priority=URGENTE&procedure=CONSULTA_EM_CARDIOLOGIA&startDate=2026-11-01
GET /users?status=RECEPCIONISTA
```

Ordem: mais recentes primeiro; usuários em ordem alfabética. `pdf_url`/`image_url` vêm em todos os itens.

### Notificações e quantidade mínima

`GET /notifications` (a `RECEPCIONISTA` recebe os grupos vazios; o mock não simula os retornos) calcula na hora os alertas do sino: itens com `amount < min_amount` (menor quantidade primeiro) e APACs `URGENTE` em `PENDENTE`/`INSERIDO`/`EM_ANALISE` (mais antigas primeiro), até 10 de cada. As APACs do mock não têm `protocol_number`: o mock usa a posição na base. `POST`/`PATCH /itens` aceitam `min_amount` (inteiro 0–1.000.000, `null` = 0); itens antigos saem com `0` (sem alerta). Para `DEV`/`SECRETARIO`/`DIRETOR` vem também `support` com 4 ações fictícias da plataforma (datas relativas a agora, nomes dos usuários da base); os outros cargos recebem `null`. Contrato em [`.docs/att-backend/2026-11-12-notificacoes-e-estoque-minimo.md`](../.docs/att-backend/2026-11-12-notificacoes-e-estoque-minimo.md).

### Auditoria

`DELETE /users/:id` (só `DEV`/`SECRETARIO`; só `DEV` exclui `DEV`) responde `204` e grava `USER_DELETED` no registro de atividade; `400` para a própria conta e `409` se o alvo for o último `SECRETARIO`/`DIRETOR` (gestor) — comunicado [`.docs/att-backend/2026-11-16-lgpd-users-e-pdf-apacs.md`](../.docs/att-backend/2026-11-16-lgpd-users-e-pdf-apacs.md), seção 5. Excluir apaga a conta do `db.json` (recupere com `pnpm api:mock --reset`).

`GET /activity-logs` (só `DEV`/`SECRETARIO`/`DIRETOR`; os outros recebem `403`) devolve o registro de atividade paginado, com `action` e `userId` na query — contrato em [`.docs/att-backend/2026-11-16-auditoria-municipio.md`](../.docs/att-backend/2026-11-16-auditoria-municipio.md). O registro vive **em memória**: começa com ~18 ações fictícias relativas a "agora" e ganha registros reais de `LOGIN`/`LOGIN_FAILED` e `APAC_PDF_VIEWED` (`download-url`) enquanto o mock roda; reiniciar zera.

### Upload e download de PDF

`POST /apacs` devolve `{ apac, uploadUrl }`. `uploadUrl` aponta pra um endpoint local (`PUT /mock-uploads/:id.pdf?exp=...`) que imita a presigned URL de upload do Cloudflare R2 da API real: sem `Authorization`, validade de 15 min (`exp` embutido na própria URL, não em token). Depois do `exp`, o `PUT` devolve `403`, igual a um link do R2 vencido. Os arquivos "enviados" ficam em `mock/uploads/` (gitignored).

`GET /apacs` devolve um `pdf_url` em cada item — `GET /mock-uploads/:id.pdf?exp=...`, mesma lógica de validade (**5 min** para APACs, 1h para ofícios e imagens de itens) e mesmo `403` se expirado. O front não usa mais esse campo nas APACs: pede o link com `POST /apacs/:id/pdf/download-url` (`{ downloadUrl }`, 5 min, `409` sem PDF confirmado); o mock não tem o registro de atividade (`APAC_PDF_VIEWED`) da API real. Se o PDF ainda não foi enviado (nenhum arquivo em `mock/uploads/` com esse id), o link devolve `404`, igual a um objeto inexistente no R2.

Anexar/substituir o PDF de uma APAC já cadastrada (`.docs/temp/CONTRATO_PDF_APACS.md`): `POST /apacs/:id/pdf/upload-url` devolve `{ uploadUrl }` (mesmo esquema acima) e, depois do `PUT`, `POST /apacs/:id/pdf/confirm` confere se o arquivo está em `mock/uploads/` e marca `has_pdf: true` (`409` se não chegou). Toda APAC sai com `has_pdf` (`false` em registros antigos do seed).

Foto de item já cadastrado (`.docs/att-backend/2026-11-12-imagem-itens-almoxarifado.md`): `POST /itens/:id/image/upload-url` devolve `{ uploadUrl }` e `POST /itens/:id/image/confirm` confere o arquivo em `mock/uploads/` e marca `has_image: true` (`409` se não chegou; a resposta vem sem `image_url`, como na API real). Todo item sai com `has_image` (`false` em registros antigos do seed — use "Adicionar imagem").

## Limites

Só para desenvolvimento local:

- o segredo do JWT está no código;
- `cpf_hash`/`cns_hash` são SHA-256 simples (o backend usa Argon2 para senha) e `*_encrypted` é base64 reversível, de propósito, para facilitar o debug;
- as senhas ficam em texto plano em `db.json`, na coleção interna `_credentials` — o roteador nunca a expõe, mas não coloque nada real ali;
- CORS liberado para qualquer origem.
