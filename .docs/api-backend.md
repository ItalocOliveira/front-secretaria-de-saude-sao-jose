# API da Secretária de Saúde de São José dos Ramos

Esta é a documentação de requisitos para a API da Secretária de Saúde. A API gerencia **usuários** e **APACs** (Autorização de Procedimento Ambulatorial de Alta Complexidade), com autenticação JWT e controle de acesso por papéis (`Roles`).

> ⚠️ **Mudanças de contrato (segurança, paginação e multi-tenant):** as listagens (`GET /apacs`, `/documents`, `/itens`, `/users`) agora devolvem `{ data, pagination }`, com `page`/`pageSize`/`search`/`status` na query; os `500` não trazem mais `details`; `PATCH`/`DELETE` por id respondem `404`; há `429` (rate limit), `413` (body > 100 KB) e limites de tamanho por campo. Onde este documento divergir, vale [`.docs/temp/MUDANCAS_CONTRATO_SEGURANCA.md`](temp/MUDANCAS_CONTRATO_SEGURANCA.md).

## Funcionalidades

A API expõe três módulos principais:

| Módulo       | Prefixo  | Responsabilidade                                        |
| ------------ | -------- | ------------------------------------------------------- |
| Autenticação | `/auth`  | Login, sessão via JWT e consulta do usuário autenticado |
| Usuários     | `/users` | Cadastro e listagem de contas do sistema                |
| APACs        | `/apacs` | Cadastro e listagem de autorizações de procedimentos    |

Somente usuários autenticados podem operar recursos protegidos. Cada operação exige uma role específica, validada pelo middleware de autorização.

## Requisitos funcionais

### Autenticação e autorização

- [x] Autenticar usuário com `cpf` e `password`, retornando token JWT (`POST /auth/login`)
- [x] Consultar dados do usuário autenticado a partir do token (`GET /auth/me`)
- [x] Proteger endpoints com middleware `authenticate` (header `Authorization: Bearer <token>`)
- [x] Restringir endpoints por role com middleware `authorize`
- [ ] Renovação ou revogação de tokens
- [ ] Recuperação de senha

### Gestão de usuários

Campos do modelo `User` (schema Prisma): `id`, `name`, `cpf_hash`, `cpf_encrypted`, `password_hash`, `role`, `created_at`, `updated_at`.

- [x] Cadastrar usuário com `name`, `cpf`, `password` e `role` (`POST /users`)
- [x] Listar todos os usuários (`GET /users`)
- [ ] Consultar usuário por `id`
- [ ] Atualizar dados de usuário
- [ ] Excluir usuário

### Gestão de APACs

Campos do modelo `Apac` (schema Prisma): `id`, `name`, `birth_date`, `cns_hash`, `cns_encrypted`, `cpf_hash`, `cpf_encrypted`, `status`, `municipality`, `procedure`, `priority`, `acs`, `created_at`, `updated_at`.

- [x] Cadastrar APAC com dados textuais do paciente e do procedimento (`POST /apacs`)
- [x] Visualizar todas as APACs cadastradas (`GET /apacs`)
- [ ] Consultar APAC por `id`
- [x] Atualizar `name`/`acs`/`procedure`/`municipality`/`status` (`PATCH /apacs/:id`), incluindo transição de status
- [x] Excluir APACs (`DELETE /apacs/:id`)
- [x] Anexar PDFs às APACs (indireto: `POST /apacs` devolve uma presigned URL do Cloudflare R2, o navegador envia o PDF direto pro bucket)

**Campos aceitos na criação** (`ApacCreateDto`):

| Campo          | Obrigatório | Tipo / enum                                                      |
| -------------- | :---------: | ---------------------------------------------------------------- |
| `name`         |     Sim     | `string` — nome do paciente                                      |
| `cns`          |     Sim     | `string` — Cartão Nacional de Saúde                              |
| `procedure`    |     Sim     | ver enum `Procedures` — chave `SCREAMING_SNAKE_CASE`, sem acento |
| `priority`     |     Sim     | `URGENTE` \| `ELETIVO`                                           |
| `acs`          |     Sim     | ver enum `Acs` abaixo — Agente Comunitário de Saúde responsável  |
| `birth_date`   |     Não     | `Date` (ISO 8601)                                                |
| `cpf`          |     Não     | `string`                                                         |
| `municipality` |     Não     | `string`                                                         |

**Enum `Acs`:**

`MARLON`, `MARIA_JOSE_SILVA_RIBEIRO`, `MARIA_JOSE_DE_ARAUJO`, `MARIA_DE_LOURDES`, `MANOEL_BATISTA`, `LEYDIANE_ARAUJO`, `KAIO_VICTOR`, `JOAO_MANOEL`, `ELANE_CRISTINA`, `EDILEUZA_ALVES`, `ANA_EMILIA`, `DEYSE`, `JOELMA_FERNANDES`, `FLAVIO`

**Status da APAC** (`Status`, definido no schema — padrão `PENDENTE` na criação):

`PENDENTE` → `INSERIDO` → `APROVADO` | `CANCELADO` | `NEGADO` → `ENTREGUE`

> O campo `status` não é informado no cadastro; novas APACs entram sempre como `PENDENTE`.

## Regras de negócio

### Usuários

- Todo usuário deve possuir `name`, `cpf`, `password` e `role`
- O `cpf` é chave única no banco (`cpf_hash` com constraint `@unique`)
- A senha é armazenada como hash (Argon2); o CPF é armazenado com hash e criptografia
- Roles válidas: `DEV`, `SECRETARIO`, `DIRETOR`, `RECEPCIONISTA`, `REGULADOR`, `COORDENADOR`

### APACs

- Toda APAC deve possuir `name`, `cns`, `procedure` e `priority`
- `cns` e `cpf` (quando informado) são persistidos com hash e criptografia, mas trafegam em **texto puro** nas respostas da API
- `status` inicia como `PENDENTE`; a transição (`INSERIDO`/`APROVADO`/`CANCELADO`/`NEGADO`/`ENTREGUE`) é feita via `PATCH /apacs/:id`
- `procedure` é um enum Prisma (`Procedures`) — a chave é `SCREAMING_SNAKE_CASE` sem acento (ex.: `CONSULTA_EM_DERMATOLOGIA_PEDIATRIA`), não o texto formatado exibido na tela. `EXAME`/`CIRURGIA` eram os valores originais; hoje é um catálogo de ~199 procedimentos, ver `APAC_PROCEDURE`/`APAC_PROCEDURE_LABEL` em `src/lib/apac.ts`
- `priority` aceita apenas `URGENTE` ou `ELETIVO` (`ELETIVO` era `NORMAL` antes desta mudança de regra de negócio)

### Segurança e acesso

- Endpoints de APACs e usuários exigem autenticação
- Token JWT expira em **1 hora**
- Respostas de acesso negado: `401` (não autenticado) e `403` (role insuficiente)

## Poderes — Roles de usuários

> Matriz completa (inclui almoxarifado, documentos e relatório): [`.docs/temp/PERMISSOES.md`](temp/PERMISSOES.md). `DEV`, `DIRETOR`, `SECRETARIO`, `REGULADOR` e `COORDENADOR` acessam tudo; `RECEPCIONISTA` só acessa `POST /documents`, `POST`/`GET /apacs`, `PATCH /apacs/:id` e `POST /reports/apacs`.

### Usuários (`/users`)

| Role            | Criar | Listar | Editar | Excluir |
| --------------- | :---: | :----: | :----: | :-----: |
| `DEV`           |  ✅   |   ✅   |   —    |    —    |
| `DIRETOR`       |  ✅   |   ✅   |   —    |    —    |
| `SECRETARIO`    |  ✅   |   ✅   |   —    |    —    |
| `REGULADOR`     |  ✅   |   ✅   |   —    |    —    |
| `COORDENADOR`   |  ✅   |   ✅   |   —    |    —    |
| `RECEPCIONISTA` |  ❌   |   ❌   |   —    |    —    |

### APACs (`/apacs`)

| Role            | Criar | Listar | Editar | Excluir |
| --------------- | :---: | :----: | :----: | :-----: |
| `DEV`           |  ✅   |   ✅   |   ✅   |   ✅    |
| `DIRETOR`       |  ✅   |   ✅   |   ✅   |   ✅    |
| `SECRETARIO`    |  ✅   |   ✅   |   ✅   |   ✅    |
| `REGULADOR`     |  ✅   |   ✅   |   ✅   |   ✅    |
| `COORDENADOR`   |  ✅   |   ✅   |   ✅   |   ✅    |
| `RECEPCIONISTA` |  ✅   |   ✅   |   ✅   |   ❌    |

> ✅ = implementado · ❌ = sem permissão · — = requisito previsto, ainda não implementado

---

# Documentação dos Endpoints — API

Base URL: `http://localhost:3000`

## Autenticação

Endpoints protegidos exigem o header:

```http
Authorization: Bearer <token>
```

O token JWT é obtido em `POST /auth/login` e expira em **1 hora**.

---

## Roles disponíveis

| Role            | Descrição              |
| --------------- | ---------------------- |
| `DEV`           | Desenvolvedor          |
| `DIRETOR`       | Diretor Geral          |
| `SECRETARIO`    | Secretário(a) de Saúde |
| `RECEPCIONISTA` | Recepcionista          |
| `REGULADOR`     | Regulador              |
| `COORDENADOR`   | Coordenador            |

---

## Resumo de permissões

| Endpoint                                       | Método             | Autenticação | Roles permitidas              |
| ---------------------------------------------- | ------------------ | ------------ | ----------------------------- |
| `/auth/login`                                  | POST               | Não          | Público                       |
| `/auth/me`                                     | GET                | Sim          | Qualquer role autenticada     |
| `/auth/admin`                                  | GET                | Sim          | Todos, exceto `RECEPCIONISTA` |
| `/users`                                       | POST               | Sim          | Todos, exceto `RECEPCIONISTA` |
| `/users`                                       | GET                | Sim          | Todos, exceto `RECEPCIONISTA` |
| `/apacs`                                       | POST               | Sim          | Todos os cargos               |
| `/apacs`                                       | GET                | Sim          | Todos os cargos               |
| `/apacs/:id`                                   | PATCH              | Sim          | Todos os cargos               |
| `/apacs/:id`                                   | DELETE             | Sim          | Todos, exceto `RECEPCIONISTA` |
| `/reports/apacs`                               | POST               | Sim          | Todos os cargos               |
| `/itens`, `/itens/:id`, `/itens/:id/movements` | todos              | Sim          | Todos, exceto `RECEPCIONISTA` |
| `/documents`                                   | POST               | Sim          | Todos os cargos               |
| `/documents`, `/documents/:id`                 | GET, PATCH, DELETE | Sim          | Todos, exceto `RECEPCIONISTA` |

> **Nota:** o `RECEPCIONISTA` tem acesso por rota (cria/lista/edita APAC, cria ofício, gera relatório); os demais cargos acessam todas. Qualquer cargo com acesso a `POST /users` pode criar usuário de **qualquer** cargo, inclusive `DEV` (a API ainda não limita). Detalhes em [`.docs/temp/PERMISSOES.md`](temp/PERMISSOES.md).

---

## Auth — `/auth`

### `POST /auth/login`

Autentica um usuário e retorna um token JWT.

**Autenticação:** não requerida (público)

**Request body:**

```json
{
  "cpf": "12345678901",
  "password": "senha123"
}
```

| Campo      | Tipo     | Obrigatório | Descrição        |
| ---------- | -------- | ----------- | ---------------- |
| `cpf`      | `string` | Sim         | CPF do usuário   |
| `password` | `string` | Sim         | Senha do usuário |

**Resposta de sucesso (200):**

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Resposta de erro (401):**

```json
{
  "message": "Credenciais inválidas."
}
```

---

### `GET /auth/me`

Retorna os dados do usuário autenticado a partir do token JWT.

**Autenticação:** requerida

**Roles permitidas:** qualquer role autenticada (`DEV`, `DIRETOR`, `SECRETARIO`, `RECEPCIONISTA`, `REGULADOR`, `COORDENADOR`)

**Request body:** nenhum

**Resposta de sucesso (200):**

```json
{
  "id": "uuid-do-usuario",
  "cpf": "hash-do-cpf",
  "role": "DEV"
}
```

---

### `GET /auth/admin`

Endpoint de teste restrito a roles administrativas.

**Autenticação:** requerida

**Roles permitidas:** todas as roles, exceto `RECEPCIONISTA`

**Request body:** nenhum

**Resposta de sucesso (200):**

```json
{
  "message": "Bem-vindo à área SUPREMA, apenas pessoal autorizado pode obter esta mensagem",
  "user": {
    "id": "uuid-do-usuario",
    "cpf": "hash-do-cpf",
    "role": "DIRETOR"
  }
}
```

**Resposta de erro (403):**

```json
{
  "message": "Acesso negado. Privilégios insuficientes."
}
```

---

## Usuários — `/users`

### `POST /users`

Cadastra um novo usuário no sistema.

**Autenticação:** requerida

**Roles permitidas:** todas as roles

**Request body:**

```json
{
  "name": "Maria Silva",
  "cpf": "12345678901",
  "password": "senhaSegura123",
  "role": "RECEPCIONISTA"
}
```

| Campo      | Tipo     | Obrigatório | Descrição                                                                                  |
| ---------- | -------- | ----------- | ------------------------------------------------------------------------------------------ |
| `name`     | `string` | Sim         | Nome completo do usuário                                                                   |
| `cpf`      | `string` | Sim         | CPF (deve ser único no banco)                                                              |
| `password` | `string` | Sim         | Senha em texto plano (será hasheada)                                                       |
| `role`     | `string` | Sim         | Uma das roles: `DEV`, `SECRETARIO`, `DIRETOR`, `RECEPCIONISTA`, `REGULADOR`, `COORDENADOR` |

**Resposta de sucesso (200):**

```json
{
  "id": "uuid-gerado",
  "name": "Maria Silva",
  "cpf_encrypted": "valor-criptografado",
  "role": "RECEPCIONISTA"
}
```

---

### `GET /users`

Lista todos os usuários cadastrados.

**Autenticação:** requerida

**Roles permitidas:** todas as roles

**Request body:** nenhum

**Resposta de sucesso (200):**

```json
[
  {
    "id": "uuid-do-usuario",
    "name": "Maria Silva",
    "cpf_encrypted": "valor-criptografado",
    "role": "RECEPCIONISTA"
  }
]
```

---

## APACs — `/apacs`

### `POST /apacs`

Cadastra uma nova APAC (Autorização de Procedimento Ambulatorial de Alta Complexidade).

**Autenticação:** requerida

**Roles permitidas:** todas as roles

**Request body:**

```json
{
  "name": "João da Silva",
  "cns": "123456789012345",
  "procedure": "CONSULTA_EM_PEDIATRIA",
  "priority": "URGENTE",
  "acs": "MARLON",
  "birth_date": "1990-05-15T00:00:00.000Z",
  "cpf": "98765432100",
  "municipality": "São José dos Ramos"
}
```

| Campo          | Tipo                | Obrigatório | Descrição                                                |
| -------------- | ------------------- | ----------- | -------------------------------------------------------- |
| `name`         | `string`            | Sim         | Nome do paciente                                         |
| `cns`          | `string`            | Sim         | Cartão Nacional de Saúde                                 |
| `procedure`    | `string`            | Sim         | Tipo de procedimento — ver enum `Procedures`             |
| `priority`     | `string`            | Sim         | Prioridade: `URGENTE` ou `ELETIVO`                       |
| `acs`          | `string`            | Sim         | Agente Comunitário de Saúde responsável — ver enum `Acs` |
| `birth_date`   | `string` (ISO 8601) | Não         | Data de nascimento                                       |
| `cpf`          | `string`            | Não         | CPF do paciente                                          |
| `municipality` | `string`            | Não         | Município                                                |

> O campo `status` **não é aceito na criação** — novas APACs recebem automaticamente o status `PENDENTE`.

**Valores de enum:**

| Enum                        | Valores                                                              |
| --------------------------- | -------------------------------------------------------------------- |
| `procedure`                 | enum `Procedures` — ~199 valores, ver `src/lib/apac.ts`              |
| `priority`                  | `URGENTE`, `ELETIVO`                                                 |
| `acs`                       | ver enum `Acs` no início da seção de APACs                           |
| `status` (somente resposta) | `PENDENTE`, `INSERIDO`, `APROVADO`, `CANCELADO`, `NEGADO`, `ENTREGUE` |

**Resposta de sucesso (201):**

```json
{
  "apac": {
    "name": "João da Silva",
    "cns": "valor-criptografado",
    "procedure": "CONSULTA_EM_PEDIATRIA",
    "priority": "URGENTE",
    "acs": "MARLON",
    "status": "PENDENTE",
    "birth_date": "1990-05-15T00:00:00.000Z",
    "cpf": "valor-criptografado",
    "municipality": "São José dos Ramos",
    "createdAt": "2026-07-31T12:00:00.000Z",
    "updatedAt": "2026-07-31T12:00:00.000Z"
  },
  "uploadUrl": "https://<bucket>.r2.cloudflarestorage.com/apacs/<id>.pdf?X-Amz-..."
}
```

> `uploadUrl` é uma **presigned URL** do Cloudflare R2, válida por **15 minutos**. O backend não recebe o PDF: o cliente faz um `PUT` direto para `uploadUrl` com o binário do arquivo, **sem** header `Authorization`. O objeto fica salvo no bucket como `apacs/<id>.pdf`. Não existe endpoint para regerar essa URL isoladamente — se ela expirar antes do `PUT`, o fluxo de anexo precisa ser refeito (a APAC já criada não deve ser recriada).

**Resposta de erro (500):**

```json
{
  "error": "Erro ao criar Apac"
}
```

---

### `GET /apacs`

Lista todas as APACs cadastradas.

**Autenticação:** requerida

**Roles permitidas:** todas as roles

**Request body:** nenhum

**Resposta de sucesso (200):**

```json
[
  {
    "name": "João da Silva",
    "cns": "valor-criptografado",
    "procedure": "CONSULTA_EM_PEDIATRIA",
    "priority": "URGENTE",
    "acs": "MARLON",
    "status": "PENDENTE",
    "birth_date": "1990-05-15T00:00:00.000Z",
    "cpf": "valor-criptografado",
    "municipality": "São José dos Ramos",
    "createdAt": "2026-07-31T12:00:00.000Z",
    "updatedAt": "2026-07-31T12:00:00.000Z",
    "pdf_url": "https://<bucket>.r2.cloudflarestorage.com/apacs/<id>.pdf?X-Amz-..."
  }
]
```

> `pdf_url` é uma presigned URL de **download**, válida por **1 hora**, gerada a cada chamada. Não está tipada no `ApacDomain` do backend (injetada via spread) — confirmar que o campo realmente vem antes de depender dele no front.

> `cns` e `cpf` agora vêm em **texto puro** (deixaram de ser criptografados na resposta).

---

### `PATCH /apacs/:id`

Edita campos de uma APAC já cadastrada.

**Autenticação:** requerida

**Roles permitidas:** todas as roles

**Request body** (todos os campos são opcionais — envie só o que for alterar):

```json
{
  "name": "João da Silva",
  "acs": "MARLON",
  "procedure": "CONSULTA_EM_CIRURGIA_PLASTICA",
  "municipality": "São José dos Ramos",
  "status": "APROVADO"
}
```

| Campo          | Tipo     | Descrição                                                                      |
| -------------- | -------- | ------------------------------------------------------------------------------ |
| `name`         | `string` | Nome do paciente                                                               |
| `acs`          | `string` | Agente Comunitário de Saúde responsável — ver enum `Acs`                       |
| `procedure`    | `string` | Tipo de procedimento — ver enum `Procedures`                                   |
| `municipality` | `string` | Município                                                                      |
| `status`       | `string` | `PENDENTE` \| `INSERIDO` \| `APROVADO` \| `CANCELADO` \| `NEGADO` \| `ENTREGUE` |

> Não editável por este endpoint: `cns`, `priority`, `birth_date`, `cpf`.

**Resposta de sucesso (200):** `ApacDomain` completo já atualizado (mesmo shape de `GET /apacs`, ver acima).

**Resposta de erro (500):**

```json
{ "error": "Erro ao editar Apac" }
```

`404` `{ "error": "APAC não encontrada." }` se o `id` não existir (ou for de outro município).

---

### `DELETE /apacs/:id`

Exclui uma APAC.

**Autenticação:** requerida

**Roles permitidas:** todas as roles

**Request body:** nenhum

**Resposta de sucesso:** `204`, sem corpo.

**Resposta de erro (500):**

```json
{ "error": "Erro ao excluir Apac" }
```

> `404` `{ "error": "APAC não encontrada." }` se o `id` não existir (ou for de outro município).

---

## Códigos de erro comuns

| Código | Situação                                                            |
| ------ | ------------------------------------------------------------------- |
| `401`  | Token ausente, mal formatado, inválido ou expirado                  |
| `403`  | Usuário autenticado, porém sem a role necessária para o endpoint    |
| `404`  | `id` inexistente ou de outro município (`PATCH`/`DELETE`)           |
| `409`  | CPF já cadastrado (`POST /users`)                                   |
| `413`  | Body JSON maior que 100 KB                                          |
| `429`  | Mais de 300 req/min por IP (login: 10/min por IP, 5/15 min por CPF) |
| `500`  | Erro interno no servidor (sem detalhes no corpo)                    |

**Exemplos de resposta 401:**

```json
{ "message": "Token de autorização não fornecido." }
```

```json
{ "message": "Token mal formatado." }
```

```json
{ "message": "Token inválido ou expirado." }
```

**Exemplo de resposta 403:**

```json
{ "message": "Acesso negado. Privilégios insuficientes." }
```

---

## Matriz de acesso por role

| Role                | Login | Ver perfil (`/auth/me`) | Admin (`/auth/admin`) | Criar usuário | Listar usuários | Criar APAC | Listar APACs | Editar APAC | Excluir APAC |
| ------------------- | :---: | :---------------------: | :-------------------: | :-----------: | :-------------: | :--------: | :----------: | :---------: | :----------: |
| Público (sem token) |  ✅   |           ❌            |          ❌           |      ❌       |       ❌        |     ❌     |      ❌      |     ❌      |      ❌      |
| `DEV`               |  ✅   |           ✅            |          ✅           |      ✅       |       ✅        |     ✅     |      ✅      |     ✅      |      ✅      |
| `DIRETOR`           |  ✅   |           ✅            |          ✅           |      ✅       |       ✅        |     ✅     |      ✅      |     ✅      |      ✅      |
| `SECRETARIO`        |  ✅   |           ✅            |          ✅           |      ✅       |       ✅        |     ✅     |      ✅      |     ✅      |      ✅      |
| `REGULADOR`         |  ✅   |           ✅            |          ✅           |      ✅       |       ✅        |     ✅     |      ✅      |     ✅      |      ✅      |
| `COORDENADOR`       |  ✅   |           ✅            |          ✅           |      ✅       |       ✅        |     ✅     |      ✅      |     ✅      |      ✅      |
| `RECEPCIONISTA`     |  ✅   |           ✅            |          ❌           |      ❌       |       ❌        |     ✅     |      ✅      |     ✅      |      ❌      |
