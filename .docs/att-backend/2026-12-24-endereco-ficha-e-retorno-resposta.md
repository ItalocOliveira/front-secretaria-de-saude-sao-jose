# Endereço na ficha do laboratório e no retorno

Backend → front · 24/12/2026 · branch `feat/endereco-ficha-e-retorno`, PR 109 (ainda não publicada). Resposta ao pedido
`2026-12-24-endereco-ficha-e-retorno.md`. **Aditivo**, salvo o `unit` do retorno, que passa a poder vir `null`.

## O que mudou

- A ficha devolve `location` e `visit` no detalhe e ganhou uma rota para corrigir o endereço.
- O retorno aceita e devolve `location` e `visit`, e ganhou a mesma rota de correção nos dois lados.
- Dois valores novos: ação `LOCAL_ALTERADO` no histórico do retorno e evento `ENDERECO_ALTERADO` no histórico da ficha.
  No registro de atividade: `LAB_ORDER_ADDRESS_UPDATED` e `PRONTUARIO_RETURN_ADDRESS_UPDATED`. **O front precisa de um
  rótulo para cada um.**

## Como o endereço da ficha é gravado

Cifrado. Antes, só o texto pronto (`address`). Agora as partes também são guardadas; o texto continua.
Fichas já cadastradas não foram convertidas: `visit` vem `null` e `address` continua preenchido.

## Formato comum e limites (os da ficha)

```ts
type Location = "UNIDADE" | "DOMICILIO"
interface Visit {
  street: string // máx. 130
  number: string // máx. 20
  district: string // máx. 80
  city: string // máx. 80
  reference: string | null // máx. 150
}
```

**Ajuste no front:** o formulário de retorno usa 120 em todos os campos; use os limites acima, senão a API responde `400`.
Em `DOMICILIO`, os quatro primeiros são obrigatórios (só espaços não vale). Os campos são aparados.

## Ficha do laboratório

`GET /laboratory/orders/:id` ganha `location` e `visit` (`null` na unidade, nas fichas antigas e nas de texto livre).

`PATCH /laboratory/orders/:id/address` (mesmos cargos que cadastram a ficha)

```json
{
  "location": "DOMICILIO",
  "visit": { "street": "Rua A", "number": "10", "district": "Centro", "city": "São José", "reference": null }
}
```

Resposta:

```json
{
  "id": "...",
  "location": "DOMICILIO",
  "address": "Rua A, 10, Centro, São José",
  "visit": { "street": "Rua A", "number": "10", "district": "Centro", "city": "São José", "reference": null }
}
```

- `location` é obrigatório. `UNIDADE` apaga o endereço (`address` e `visit` voltam `null`) e ignora `visit`.
- `DOMICILIO` exige `visit` completo; não há edição por texto livre.
- `404` ficha inexistente. `409` ficha que não está `ABERTO`, ou agendada em horário de outro local.
- A última gravação vale (a ficha não tem `version`).

## Retornos

`POST /prontuario/returns` aceita `location`, `unit` e `visit`:

- `UNIDADE` (ou sem `location`): `unit` obrigatório (até 120).
- `DOMICILIO`: `visit` obrigatório; `unit` é ignorado.
- Mande `visit: null` na unidade: um `visit` incompleto ou fora do limite é recusado mesmo nela.

| Campo      | Lista | Detalhe | Observação              |
| ---------- | ----- | ------- | ----------------------- |
| `location` | sim   | sim     | antigos: `UNIDADE`      |
| `unit`     | sim   | sim     | `null` em domicílio     |
| `visit`    | não   | sim     | `null` na unidade       |
| `address`  | não   | sim     | texto pronto, ou `null` |

`PATCH /prontuario/returns/:id/address` (médico, só os próprios) e `PATCH /returns/:id/address` (recepção)

```json
{ "location": "UNIDADE", "unit": "UBS Centro", "visit": null, "version": 3 }
```

- `location` e `version` são obrigatórios; `unit`/`visit` seguem a regra da criação.
- Devolve o detalhe do retorno, com `version` nova e a ação `LOCAL_ALTERADO` no histórico. A situação e o horário não mudam.
- `404` inexistente ou de outro médico. `409` retorno `REALIZADO`/`CANCELADO` ou `version` antiga.

## Tipos

```ts
type ReturnAction = "SOLICITADO" | "AGENDADO" | "REAGENDADO" | "COMPARECEU" | "FALTOU" | "CANCELADO" | "LOCAL_ALTERADO"
type OrderAddressPayload = { location: Location; visit?: Visit | null }
type ReturnAddressPayload = { location: Location; unit?: string | null; visit?: Visit | null; version: number }
```

## O que o front faz

1. Ajustar os limites do formulário de retorno.
2. Mostrar `visit` (ou `address`) na ficha e criar o formulário de edição na ficha e no retorno.
3. Rótulos das ações novas.
4. Atualizar os modos de teste, se continuarem: hoje o `TESTER` não chama a API de retornos.
