> Cópia de `api/docs/CONTRATO_PERFIL.md`.

# Perfil do usuário: nome, foto, senha e "Minha atividade"

- **Estado:** implementado na API (migration `20261220120000_perfil_do_usuario`, **aditiva**: aplique em produção
  **antes** do deploy; sem ela toda rota que lê usuário responde `500`).
- **Compatibilidade:** aditivo para o front atual. Rotas novas; `GET /auth/me` e `GET /users` ganham campos. Único
  comportamento que muda: depois de uma **troca de senha** (pelo próprio usuário ou pela redefinição do painel admin) os
  tokens anteriores deixam de valer (ver "Senha"). Tokens emitidos antes do deploy continuam válidos.
- **Quem acessa:** `/profile/*` aceita **todos os cargos** (qualquer usuário autenticado). O usuário só mexe no **próprio**
  perfil: o id vem do token, nunca da URL ou do corpo.
- **Erros:** os de regra vêm no formato `{ statusCode, error, message }`; mostre a `message`. Erro de schema → `400`.
  O header `X-Tenant` continua opcional nas rotas autenticadas (como no resto da API).

## Resumo

| Rota                              | O que faz                                         |
| --------------------------------- | ------------------------------------------------- |
| `GET /auth/me`                    | Perfil completo (já existe; ganha campos)         |
| `PATCH /profile`                  | Troca o nome (uma vez a cada 72 h)                |
| `POST /profile/avatar/upload-url` | Passo 1 da troca de foto                          |
| `POST /profile/avatar/confirm`    | Passo 3 da troca de foto                          |
| `POST /profile/password`          | Troca a senha e encerra as outras sessões         |
| `GET /profile/activity`           | "Minha atividade": só as ações do próprio usuário |

**Não existe `DELETE` de foto.** A foto só é trocada. Sem foto só fica quem acabou de ser criado **com outro cargo que não
`DEV` nem `TESTER`**: o front mostra as iniciais do nome enquanto `avatarUrl` for `null`. Usuários **`DEV` e `TESTER`
nascem com a foto padrão do ICOS** (a logo), então para eles o `avatarUrl` já vem preenchido desde a criação; trocar a foto
funciona igual, e a padrão deixa de valer só para aquele usuário.

## `GET /auth/me` (campos novos)

```json
{
  "id": "...",
  "name": "MARIA DA SILVA",
  "role": "ENFERMEIRO",
  "tenantId": "...",
  "tenant": { "name": "São José dos Ramos", "slug": "saojosedosramos.pb" },
  "avatarUrl": "https://...",
  "createdAt": "2026-11-10T12:00:00.000Z",
  "nameChangeAvailableAt": null
}
```

- `avatarUrl`: link de download de **1 hora**, ou `null` se o usuário nunca enviou foto (`DEV` e `TESTER` criados a partir
  de 20/12 já vêm com a foto padrão; usuários antigos não ganharam). Peça `/auth/me` de novo (ou
  guarde o horário) quando o link expirar; não grave a URL em `localStorage`.
- `createdAt`: "membro desde".
- `nameChangeAvailableAt`: `null` = pode trocar o nome agora; senão, ISO 8601 com o instante em que volta a poder.
  Use para desabilitar o campo e mostrar "Você poderá alterar novamente em dd/mm às hh:mm".
- Cargo (`role`) e município (`tenant.name`) são **somente leitura**: não existe rota para o usuário mudar nenhum dos dois.

## Nome: `PATCH /profile`

Body (qualquer outra chave, como `role`, `cpf`, `tenant_id` ou `password`, é **descartada** pela API: não tem efeito):

```json
{ "name": "Maria da Silva Santos" }
```

Resposta `200`: `{ "name": "MARIA DA SILVA SANTOS", "nameChangeAvailableAt": "2026-12-23T15:00:00.000Z" }`.

Regras:

- Texto aparado e com espaços repetidos reduzidos a um, de **2 a 100 caracteres**, sem caracteres de controle. O servidor
  grava em **maiúsculas**, como no cadastro de usuário (mostre o `name` da resposta, não o que foi digitado).
- **Só pode ser trocado de novo 72 horas depois da última troca.** A primeira troca é livre (o nome de cadastro não conta).
  Dentro da janela → **`429`** `"Você poderá alterar o nome novamente em dd/mm/aaaa às hh:mm."` (hora no fuso do
  município). A checagem é atômica no banco (`updateMany` com a condição), então dois cliques simultâneos não passam.
- Nome igual ao atual → `400` `"O nome informado é igual ao atual."` (não consome a janela de 72 h).
- Vale na próxima requisição; o nome novo aparece em todas as telas. **Registros que já gravaram o nome** (por exemplo
  `details.name` de um ofício antigo) continuam com o nome da época. O histórico da troca fica em "Minha atividade" e na
  auditoria do município (`PROFILE_NAME_UPDATED`, com `from` e `to`).

## Foto: troca em três passos

Mesmo fluxo das logos do município e do PDF da APAC. A foto vai **direto ao R2**, sem passar pela API.

1. `POST /profile/avatar/upload-url` — body `{ "contentType": "image/png" }` → `{ uploadUrl, key }` (URL válida por
   15 min). `contentType` aceito: `image/jpeg`, `image/png`, `image/webp` (**SVG não é aceito**).
2. `PUT uploadUrl` com o arquivo no corpo e **o mesmo** header `Content-Type` (senão o R2 recusa a assinatura).
3. `POST /profile/avatar/confirm` — body `{ "key": "<key do passo 1>" }` → `200` `{ "avatarUrl": "https://..." }`.

Regras:

- **Tamanho máximo 2 MB.** O recorte quadrado e o redimensionamento são do front (envie algo em torno de 512×512).
- O `confirm` confere o arquivo no bucket (tipo, tamanho e os primeiros bytes, para o arquivo ser mesmo uma imagem do tipo
  declarado). Arquivo recusado é **apagado** do R2 e o `confirm` responde: `409` se o arquivo não chegou (refaça o `PUT`),
  `400` se o tipo ou o tamanho não bate (comece de novo no passo 1).
- `key` de outro usuário ou de outro município → `400`. O servidor só aceita uma chave sob o próprio prefixo do usuário.
- **A foto anterior é apagada do R2 no `confirm`**, depois que a nova ficou gravada no banco. Se a apagada falhar, a nova
  continua valendo e o erro vai só para o log da API.
- Cada troca gera uma chave nova, então a URL muda e não há cache velho de navegador.
- **Limite: 5 trocas de foto por usuário por 24 horas.** Conta cada `upload-url` pedido, então tentativas que não chegam
  ao `confirm` também gastam. Estourou → `429` `"Limite de trocas de foto atingido. Tente novamente mais tarde."`.
  O contador fica em memória: zera a cada deploy e vale por instância (mesma limitação do rate limit atual).
- Arquivos em `tenants/<tenantId>/users/<userId>/avatar-<uuid>`.

## Senha: `POST /profile/password`

Body:

```json
{ "currentPassword": "senha atual", "newPassword": "nova senha" }
```

Resposta `200`: `{ "token": "<JWT novo>" }`.

Regras:

- A nova senha segue a do painel admin: mínimo **8 caracteres** (`MIN_PASSWORD_LENGTH`), Argon2id. Senha curta → `400`.
- A **senha atual é obrigatória** (diferente da redefinição do painel, que é feita por outra pessoa). Errada → **`400`**
  `"Senha atual incorreta."`. É `400` e não `401` de propósito: o front trata `401` como sessão expirada e deslogaria o
  usuário por um erro de digitação.
- Nova igual à atual → `400` `"A nova senha deve ser diferente da atual."`.
- **As outras sessões são encerradas.** O servidor incrementa `token_version` do usuário e o `authenticate` recusa tokens
  com versão antiga (`401` `"Sessão encerrada. Entre novamente."`). O token da resposta já nasce com a versão nova:
  **o front deve trocar o token guardado pelo recebido**, senão a própria sessão também cai na próxima requisição.
- A sessão dos outros dispositivos cai na próxima requisição; com mais de uma instância da API, em até 30 s (mesmo cache
  do cargo).
- Limite de tentativas: **5 por usuário a cada 15 minutos** (conta também as erradas). Estourou → `429`.
- Tokens emitidos antes desta mudança continuam válidos (a versão deles é lida como `0`, igual à coluna).

## "Minha atividade": `GET /profile/activity`

```
GET /profile/activity?page=1&pageSize=50&action=APAC_UPDATED
```

- Só registros do **próprio usuário** no próprio município, mais recentes primeiro. **Sem IP.**
- Query (todos opcionais): `page` (padrão 1), `pageSize` (padrão 50, máx. 100) e `action` (uma das ações da auditoria).
- Formato igual ao `GET /activity-logs` (`docs/CONTRATO_AUDITORIA_MUNICIPIO.md`), com `user` sempre o próprio usuário:

```json
{
  "data": [
    {
      "id": "...",
      "action": "PROFILE_NAME_UPDATED",
      "created_at": "2026-12-20T15:00:00.000Z",
      "target_id": null,
      "details": { "from": "MARIA SILVA", "to": "MARIA DA SILVA SANTOS" },
      "user": { "id": "...", "name": "MARIA DA SILVA SANTOS", "role": "ENFERMEIRO" }
    }
  ],
  "pagination": { "page": 1, "pageSize": 50, "total": 1, "totalPages": 1 }
}
```

- Não mostra ações da plataforma sobre o usuário (`PLATFORM_*`: o `user_id` desses registros é nulo). Elas continuam na
  auditoria do município para `SECRETARIO`/`DIRETOR`.
- Abrir "Minha atividade" **não** grava registro (é o próprio usuário vendo o que é dele).

### Ações novas (`action`)

| Ação                       | O que foi      | `details`                                  |
| -------------------------- | -------------- | ------------------------------------------ |
| `PROFILE_NAME_UPDATED`     | Trocou o nome  | `{ from, to }` (nome do usuário)           |
| `PROFILE_AVATAR_UPDATED`   | Trocou a foto  | `null`                                     |
| `PROFILE_PASSWORD_CHANGED` | Trocou a senha | `{ sessionsRevoked: true }`, nunca a senha |

`from` e `to` guardam o nome do **próprio usuário** (dado administrativo, como o antes/depois do calendário de
vacinação), para ligar registros antigos de ofícios a quem os fez. Nenhum registro leva senha, CPF ou conteúdo da foto.

## O que muda em outras rotas

- **`GET /users`** (município): cada usuário ganha `avatarUrl` (link de 1 h ou `null`), só do próprio município.
- **Painel admin:** as listagens de usuários de um município ganham `avatarUrl`. O painel **pode ver a foto** de qualquer
  usuário. Ver a foto não grava registro (é a URL que já vem na listagem).
- **Redefinição de senha pelo painel admin:** passa a **encerrar todas as sessões** do usuário afetado (próxima requisição
  dele → `401` `"Sessão encerrada. Entre novamente."`; com mais de uma instância, até 30 s). Sem mudança de corpo ou de
  resposta da rota; o painel admin pode avisar "o usuário será desconectado".
- **Exclusão de usuário** (município e painel): apaga também a foto do R2, **antes** do registro, na mesma ordem do
  `DELETE /documents`. Foto órfã é o que esta regra evita.

## Tipos TypeScript

```ts
export type Profile = {
  id: string
  name: string
  role: Roles
  tenantId: string
  tenant: { name: string; slug: string }
  avatarUrl: string | null
  createdAt: string
  nameChangeAvailableAt: string | null
}

export type UpdateNameResponse = { name: string; nameChangeAvailableAt: string }
export type AvatarUploadResponse = { uploadUrl: string; key: string }
export type AvatarConfirmResponse = { avatarUrl: string }
export type ChangePasswordResponse = { token: string }
```

## O que o front faz

1. Tela **Perfil** (foto, nome, cargo e município somente leitura, "membro desde").
2. Campo de nome desabilitado enquanto `nameChangeAvailableAt` for futuro, com a data de liberação.
3. Troca de foto: recorte quadrado, no máximo 2 MB, os 3 passos acima. **Sem botão de remover foto.** Sem foto, iniciais.
4. Troca de senha: pedir senha atual, nova e confirmação; **guardar o `token` da resposta** no lugar do anterior.
5. Tratar `401 "Sessão encerrada. Entre novamente."` como logout normal (sessão derrubada por troca de senha em outro
   dispositivo) e `429` mostrando a mensagem da API.
6. Tela **Minha atividade** com filtro por ação e paginação.

## Limites e erros (resumo)

| Situação                                    | Status | `message`                                                             |
| ------------------------------------------- | ------ | --------------------------------------------------------------------- |
| Nome trocado há menos de 72 h               | `429`  | "Você poderá alterar o nome novamente em dd/mm/aaaa às hh:mm."        |
| Nome igual ao atual                         | `400`  | "O nome informado é igual ao atual."                                  |
| Mais de 5 `upload-url` de foto em 24 h      | `429`  | "Limite de trocas de foto atingido. Tente novamente mais tarde."      |
| `PUT` da foto não chegou ao `confirm`       | `409`  | "Arquivo não encontrado. Envie a foto antes de confirmar."            |
| Foto fora de PNG/JPEG/WEBP ou acima de 2 MB | `400`  | "A foto precisa ser PNG, JPEG ou WEBP com até 2 MB."                  |
| Senha atual errada                          | `400`  | "Senha atual incorreta."                                              |
| Mais de 5 tentativas de senha em 15 min     | `429`  | "Muitas tentativas de troca de senha. Tente novamente em 15 minutos." |
| Token de antes de uma troca de senha        | `401`  | "Sessão encerrada. Entre novamente."                                  |

Nos `429` a API manda também o header `retry-after` (segundos).
