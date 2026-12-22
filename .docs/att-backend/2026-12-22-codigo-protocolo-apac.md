# Contrato: código de protocolo da APAC

Branch `feat/apac-codigo-protocolo`. **Aditivo:** nenhum campo foi removido nem mudou de tipo na resposta.

## Formato

`APAC26-4821-K`: `APAC` + ano de criação (2 dígitos) + `-` + 4 números + `-` + 1 letra (sem `I` e `O`). Os números e a
letra são sorteados e o código é único no município.

## O que mudou

| Onde                                                                           | Mudança                                                                                   |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `GET /apacs`, `POST /apacs`, `PATCH /apacs/:id`, `POST /apacs/:id/pdf/confirm` | novo campo `protocol_code`                                                                |
| `GET /apacs?search=`                                                           | além do nome, encontra pelo código (com ou sem hífen) e pelo número antigo                |
| `GET /notifications` (`urgentApacs.items`)                                     | novo campo `protocol_code` (`string` ou `null`); `protocol_number` continua               |
| Pendências de APAC                                                             | novo campo `protocolCode` (`string` ou `null`); `protocol` continua sendo o número antigo |
| Filtro `protocol` das pendências da Regulação                                  | agora aceita o código ou o número antigo                                                  |
| Aviso "APAC nº ... revisada"                                                   | usa o código quando existe                                                                |

```json
{ "id": "…", "name": "MARIA", "protocol_code": "APAC26-4821-K" }
```

```ts
interface Apac {
  protocol_code?: string
}
interface UrgentApac {
  protocol_number: number
  protocol_code: string | null
}
interface ApacReview {
  protocol: number
  protocolCode: string | null
}
```

## O que o front faz

- Mostrar `protocol_code` (ou `protocolCode`) e, só se vier vazio, o número antigo.
- Trocar "nº 4821" pelo código nas notificações e nas pendências.
- O campo de filtro por protocolo das pendências deve aceitar texto, não só número.
- Na lista de APACs, a busca já aceita o código; vale mostrar o código em cada linha.

## Publicação (nesta ordem)

1. Aplicar a migration `20261222150000_apac_protocol_code` em produção (só acrescenta coluna e índice).
2. Fazer o deploy: APACs novas já nascem com o código.
3. Fazer backup do banco.
4. `npm run backfill-apac-protocol-code -- --dry-run`, conferir o banco mostrado e a quantidade.
5. `npm run backfill-apac-protocol-code` e guardar a saída (`município;número antigo;código novo`).

Os códigos do `--dry-run` são só exemplos: a execução real sorteia outros. O script pode ser rodado de novo sem efeito
nas APACs já convertidas.
