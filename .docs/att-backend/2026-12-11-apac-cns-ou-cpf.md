# APAC: CNS ou CPF (pelo menos um) e validação do CPF

- **Branch da API:** `feat/apac-cns-ou-cpf`
- **Compatibilidade:** quem já manda CNS continua funcionando. O que muda é que o CNS deixa de ser obrigatório e que CPF inválido passa a ser recusado.

## O que mudou

Pedido do cliente: cadastrar APAC **sem CNS, desde que tenha CPF, e vice-versa** (regra OU; os dois juntos também vale).

| Situação em `POST /apacs`               | Resultado                                        |
| --------------------------------------- | ------------------------------------------------ |
| Só `cns`                                | `201`                                            |
| Só `cpf`                                | `201`                                            |
| `cns` e `cpf`                           | `201`                                            |
| Nenhum dos dois (ausente, `null`, `""`) | `400` `{ "error": "Informe o CNS ou o CPF." }`   |
| `cns` com tamanho diferente de 15       | `400` `"CNS deve conter exatamente 15 dígitos."` |
| `cpf` com tamanho diferente de 11       | `400` `"CPF deve conter exatamente 11 dígitos."` |
| `cpf` com 11 dígitos mas inválido       | `400` `"CPF inválido."`                          |

`null`, `""` e só espaços contam como "não informado". Mande CNS e CPF **só com dígitos**.

### Validação do CPF

Agora a API confere os dois dígitos verificadores e recusa sequências repetidas (`11111111111`). Vale também para criar usuário (`POST /users`) e para o painel admin. O **login não valida** (usuários antigos continuam entrando).

O CNS continua só com a checagem de tamanho (15 dígitos).

### Respostas (`GET /apacs`, `POST /apacs`, `PATCH /apacs/:id`)

`cns` passa a ser **opcional**: sem CNS o campo **não vem** (nem `null`), igual ao `cpf` já era.

```json
{ "id": "…", "name": "MARIA DA SILVA", "cpf": "52998224725", "has_pdf": false }
```

A edição (`PATCH`) **não altera** CNS nem CPF, como antes.

## Tipos sugeridos

```ts
interface Apac {
  cns?: string // antes obrigatório
  cpf?: string
}

interface ApacCreatePayload {
  cns?: string | null // pelo menos um entre cns e cpf
  cpf?: string | null
}
```

## O que o front precisa fazer

1. Tirar a obrigatoriedade do campo CNS no formulário de criar APAC.
2. Validar no formulário "preencha CNS ou CPF" (pelo menos um), ou deixar a API responder o `400` e mostrar a mensagem.
3. Validar o CPF no front com o mesmo cálculo (dígitos verificadores) para avisar antes de enviar; a API é a palavra final.
4. Tratar `apac.cns` e `apac.cpf` ausentes em listagem, detalhes, busca e impressão (hoje o front pode assumir que `cns` sempre existe, ex.: `apac.cns.slice(...)`, máscara, `.length`).
5. Exibir os `400` novos: `"Informe o CNS ou o CPF."` e `"CPF inválido."`.
