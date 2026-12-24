# Pedido ao backend: endereço na ficha do laboratório e no retorno

Do front para o backend · 24/12/2026. **Aditivo**, salvo o `unit` do retorno, que passa a aceitar `null`.

## Por quê

- O formulário de retorno passou a ter o mesmo "Local do atendimento" da ficha ("Na unidade" / "Em domicílio"), e a API
  de retornos só conhece `unit`. Hoje o endereço existe apenas no modo de teste (`sessionStorage`).
- A ficha envia o endereço em partes (`visit`), mas a API devolve um texto único (`address`). O front não tem como
  mostrar cada campo nem preencher um formulário de edição com eles.

## O formato comum

O mesmo `visit` que o `POST /laboratory/orders` já aceita, nos dois módulos, na ida e na volta:

```ts
type Location = "UNIDADE" | "DOMICILIO"
interface Visit {
  street: string
  number: string
  district: string
  city: string
  reference: string | null
}
```

Em `DOMICILIO`, `street`, `number`, `district` e `city` são obrigatórios. Limite sugerido: 120 caracteres por campo (o
front já usa no retorno).

## 1. Fichas do laboratório

- `GET /laboratory/orders/:id`: devolver também `location` e `visit`. `address` continua como está.
- `visit` vem `null` na ficha `UNIDADE` e nas fichas cadastradas só com `address` em texto.
- Se hoje as partes são juntadas antes de gravar, passar a guardá-las separadas. Não é preciso converter as antigas.
- Lista e agenda não mudam.

## 2. Retornos

`POST /prontuario/returns` passa a aceitar:

```json
{
  "location": "DOMICILIO",
  "unit": null,
  "visit": { "street": "Rua A", "number": "10", "district": "Centro", "city": "São José", "reference": null }
}
```

- `UNIDADE`: `unit` obrigatório (até 120), `visit` ignorado.
- `DOMICILIO`: `visit` obrigatório, `unit` ignorado.
- Sem `location`, tratar como `UNIDADE`, para não quebrar o front publicado.

Respostas, do médico e da recepção:

| Campo      | Lista | Detalhe | Observação                                       |
| ---------- | ----- | ------- | ------------------------------------------------ |
| `location` | sim   | sim     | retornos antigos: `UNIDADE`                      |
| `unit`     | sim   | sim     | `null` em domicílio                              |
| `visit`    | não   | sim     | `null` na unidade                                |
| `address`  | não   | sim     | texto pronto, montado como o da ficha; ou `null` |

A recepção precisa do endereço para combinar a visita, então ele vai nos dois lados.

## Cuidados

Endereço é dado pessoal: tratar como o da ficha (mesma proteção no banco), nunca em URL, log ou detalhe de auditoria.

## O que pedimos na resposta

- Confirmar como o endereço da ficha é gravado hoje (colunas separadas ou texto único, cifrado ou não).
- Publicar o contrato atualizado em `.docs/att-backend/`.
