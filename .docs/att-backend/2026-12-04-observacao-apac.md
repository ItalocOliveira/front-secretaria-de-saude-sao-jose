# Observação na APAC (`note`)

- **Branch da API:** `feat/comprovante-movimentacao-obrigatorio`
- **Compatibilidade:** aditivo. Nada quebra se o front não usar o campo.

## O que mudou

A APAC ganhou um campo opcional de texto livre, `note` (observação), pedido pelo cliente.

| Regra       | Valor                                                         |
| ----------- | ------------------------------------------------------------- |
| Obrigatório | Não                                                           |
| Tamanho     | Até 2000 caracteres (acima disso → `400`)                     |
| Tipo        | `string` ou `null`                                            |
| Tratamento  | Espaços nas pontas são removidos; vazio vira "sem observação" |

## Endpoints

### `POST /apacs`

Aceita `note` no body, opcional:

```json
{
  "name": "MARIA DA SILVA",
  "cns": "123456789012345",
  "procedure": "OCI_AVALIACAO_CARDIOLOGICA",
  "acs": "MARLON",
  "priority": "ELETIVO",
  "note": "Paciente com mobilidade reduzida, precisa de transporte."
}
```

`null`, `""` ou só espaços = APAC criada sem observação.

### `PATCH /apacs/:id`

- `note` com texto → grava/substitui a observação.
- `note: null` ou `note: ""` → **apaga** a observação.
- Campo ausente → não mexe na observação.

Como o formulário reenvia tudo, mande sempre o valor atual do campo (texto ou `""`).

### Respostas (`GET /apacs`, `POST /apacs`, `PATCH /apacs/:id`)

A APAC passa a trazer `note` **quando houver observação**. Sem observação o campo **não vem** na resposta (não vem `null`).

```json
{
  "id": "…",
  "name": "MARIA DA SILVA",
  "municipality": "São José dos Ramos",
  "note": "Paciente com mobilidade reduzida, precisa de transporte.",
  "has_pdf": true
}
```

## Tipos sugeridos

```ts
interface Apac {
  // ...campos existentes
  note?: string
}

interface ApacCreatePayload {
  // ...campos existentes
  note?: string | null
}

interface ApacUpdatePayload {
  // ...campos existentes
  note?: string | null // null ou "" apaga
}
```

## O que o front precisa fazer

1. Adicionar um campo "Observação" (textarea, opcional, `maxLength={2000}`) nos formulários de criar e editar APAC.
2. Na edição, preencher com `apac.note ?? ""` e enviar o valor no `PATCH`.
3. Exibir a observação nos detalhes/listagem da APAC quando `note` existir.
4. Tratar o `400` de tamanho (a mensagem vem do schema, ex.: `body/note must NOT have more than 2000 characters`).
