# Comprovante da movimentação volta a ser opcional

**Data:** 04/12/2026 · **API:** branch `feat/comprovante-movimentacao-opcional` · **Não quebra compatibilidade**

O cliente decidiu que a imagem anexada a uma entrada/saída de estoque **não é mais obrigatória**. O cadastro do item
continua sem exigir foto, como antes.

## O que mudou na API

`POST /itens/:id/movements`: o campo **`movementId` passou a ser opcional**.

- **Com imagem:** fluxo igual ao de 01/12: `POST /itens/:id/movements/upload-url` → `PUT` da imagem →
  `POST /itens/:id/movements` com `movementId`. A API continua conferindo o arquivo no bucket (`409` se o `PUT` não
  chegou, `400` se não for imagem de até 10 MB).
- **Sem imagem:** chame só o `POST /itens/:id/movements` **sem** `movementId` (ou com `movementId: null`):

  ```json
  { "movementType": "SAIDA", "amount": 3, "destination": "UBS Centro" }
  ```

  Resposta `201 { item }`, igual. A movimentação vem com `has_image: false` e `image_url` apontando para o
  placeholder "Item sem foto." (o mesmo das movimentações antigas).

Não mande `movementId: ""`: string que não for UUID responde `400 body/movementId must match pattern`.

```ts
export interface RegisterMovementBody {
  movementId?: string | null // omita para registrar sem comprovante
  movementType: "ENTRADA" | "SAIDA"
  amount: number // inteiro, 1 a 1.000.000
  destination: string // até 200
}
```

## O que o front precisa fazer

1. No formulário de entrada/saída, o campo de imagem deixa de ser obrigatório (marcar como "Opcional" e não
   desabilitar o "Registrar" sem arquivo).
2. Com arquivo: manter os 3 passos como estão.
3. Sem arquivo: pular o `upload-url` e o `PUT`, e chamar direto o `POST /itens/:id/movements` sem `movementId`.

O front publicado hoje continua funcionando com a API nova (sempre manda `movementId`); a mudança só libera o
registro sem imagem.

## Anexar o comprovante depois

Para movimentação registrada **sem** foto (`has_image: false`), inclusive as antigas e o "Estoque inicial":

```
1. POST /itens/:id/movements/:movementId/image/upload-url   → 200 { uploadUrl }   (15 min)
2. PUT  <uploadUrl>  (corpo = arquivo, Content-Type = tipo da imagem; image/*, até 10 MB)
3. POST /itens/:id/movements/:movementId/image/confirm      → 200 { item }
```

`:movementId` é o `id` da movimentação em `item.movements[]`. Sem body nos dois `POST`. Mesmos cargos de `/itens`.

| Status | `error`                                                                     | Quando                                                                      |
| ------ | --------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `404`  | `Movimentação não encontrada.`                                              | Id inexistente, de outro item ou de outro município.                        |
| `409`  | `Esta movimentação já tem comprovante.`                                     | Só no `upload-url`: o comprovante não se troca (é a prova da movimentação). |
| `409`  | `A imagem de comprovação não foi enviada. Envie o arquivo e tente de novo.` | `confirm` sem o `PUT` ter chegado.                                          |
| `400`  | `O arquivo precisa ser uma imagem de até 10 MB. Envie outro arquivo.`       | A API apagou o arquivo; peça outra URL e envie outra imagem.                |

O `confirm` é idempotente e grava `ITEM_MOVEMENT_IMAGE_CONFIRMED` no registro de atividade
(`details: { name, movementId }`). Na próxima listagem, a movimentação vem com `has_image: true` e a foto em
`image_url`.

No front: no extrato do item, mostrar "Anexar comprovante" nas movimentações com `has_image: false` (esconder nas
que já têm). Registrar o rótulo da ação nova em `src/lib/activity.ts`:
`ITEM_MOVEMENT_IMAGE_CONFIRMED: { label: "Anexou comprovante de movimentação", area: "almoxarifado" }`.
