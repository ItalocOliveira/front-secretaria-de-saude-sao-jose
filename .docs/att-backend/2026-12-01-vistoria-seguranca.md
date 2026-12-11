# Contrato: ajustes de segurança da vistoria (01/12)

Branch da API: `fix/vistoria-seguranca`. Sem migration.

Quase tudo é compatível com o front atual. O que pode aparecer de diferente para o usuário está marcado
com **(ação)**.

## 1. `POST /users`: senha mínima e CPF só com dígitos **(ação)**

Antes a rota aceitava senha de 1 caractere e qualquer texto de 11 caracteres no `cpf`.

| Situação               | Agora                                                          |
| ---------------------- | -------------------------------------------------------------- |
| Senha com menos de 8   | `400 { "error": "A senha deve ter pelo menos 8 caracteres." }` |
| CPF fora de 11 dígitos | `400 { "error": "CPF deve conter exatamente 11 dígitos." }`    |

O que fazer: validar no formulário de cadastro de usuário (mínimo 8 caracteres) e mandar o CPF sem máscara,
como o login já espera. Mostrar o `error` da resposta continua funcionando.

## 2. A sessão segue o banco (exclusão e troca de cargo valem na hora)

O `authenticate` agora relê o usuário a cada requisição (cache de até 30 s):

- **Usuário excluído** recebe `401 { "message": "Sessão expirada. Faça login novamente." }` na próxima
  chamada. Antes continuava entrando até o token expirar (1 h).
- **Cargo trocado** (pelo painel) vale na próxima requisição. Se o cargo novo não puder acessar a tela aberta,
  a API responde `403`.

Nada muda no tratamento: `401` já leva ao login. Se a tela mostra o cargo vindo do token salvo, prefira o
`GET /auth/me`, que devolve o cargo atual.

## 3. `GET /auth/me` sem `cpf`

Resposta nova: `{ "id": "...", "role": "SECRETARIO", "tenantId": "..." }`. O `cpf` (que era o hash) saiu, e
o JWT novo também não o carrega. O front não usava o campo; basta tirar `cpf` do tipo `AuthenticatedUser`
(`src/api/auth.ts`) e acrescentar `tenantId`, se quiser:

```ts
export type AuthenticatedUser = {
  id: string
  role: UserRole
  tenantId: string
}
```

## 4. `GET /apacs` sem `pdf_url`

O campo foi removido. O front já não usava desde 16/11 (o PDF abre por `POST /apacs/:id/pdf/download-url`).
Nada a fazer, além de apagar o comentário em `src/api/apacs.ts` que diz que o campo ainda vem.

## 5. Limites nos `confirm` de upload **(ação)**

A presigned URL não limita o tamanho do arquivo, então o `confirm` passou a conferir e **apaga** o arquivo
que não passar:

| Rota                            | Regra                  | Erro                                                                                     |
| ------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------- |
| `POST /apacs/:id/pdf/confirm`   | PDF de até 20 MB       | `400 { "error": "O PDF passa de 20 MB. Envie um arquivo menor." }`                       |
| `POST /itens/:id/image/confirm` | `image/*` de até 10 MB | `400 { "error": "O arquivo precisa ser uma imagem de até 10 MB. Envie outro arquivo." }` |

O que fazer: checar `file.size` antes do `PUT` (20 MB no PDF da APAC, 10 MB na imagem do item) para avisar
antes de enviar, e mostrar o `error` do `400` se ele vier. Ofícios e fotos de movimentação não têm `confirm` e
não mudaram.

## 6. `GET /auth/admin` removido

Era uma rota de teste. O front não chamava.
