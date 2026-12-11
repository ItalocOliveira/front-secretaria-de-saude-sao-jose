# Ofícios: tipo + número no lugar do nome (01/12)

Branch da API: `feat/tipos-documentos`. **Quebra compatibilidade** em `POST /documents` e
`PATCH /documents/:id`: o campo `name` saiu e `type` passou a ser obrigatório na criação. Front e API
precisam subir juntos (a migration vai antes, sem efeito no front atual).

## O que mudou

- O documento não tem mais nome. O usuário escolhe o **tipo** e o **destino** (obrigatórios); observação e
  PDF continuam como estavam.
- Com o tipo **Outro**, aparece um campo de texto para informar o tipo (obrigatório nesse caso).
- O **número do documento é dado pela API**, separado por tipo e por ano no município: podem existir
  "MEMORANDO Nº 1", "DESPACHO Nº 1" e "ATA DE REUNIÃO Nº 1" ao mesmo tempo. Todo tipo "Outro" divide a
  mesma contagem (ATA DE REUNIÃO Nº 1, CERTIDÃO Nº 2...). Em janeiro a contagem de cada tipo volta para 1.
- A API devolve a identificação pronta em `identification` (`"MEMORANDO Nº 158"`). Use esse campo onde
  hoje aparece o `name`.
- **Protocolo:** `MM` + `AAAA` + número do documento com 5 dígitos. O primeiro memorando de 2027, criado
  em fevereiro, é `02202700001`. Mês e ano no horário da Paraíba. Como a contagem é por tipo, o
  **protocolo se repete entre tipos** (Memorando nº 1 e Despacho nº 1 do mesmo mês têm o mesmo): não use
  o protocolo como chave (`key` do React etc.), use o `id`.
- Número e protocolo **não são editáveis**. Só o tipo pode ser trocado; ao trocar, o documento recebe o
  próximo número do tipo novo (o protocolo continua o mesmo).
- **Documentos antigos** viraram tipo `OUTRO`, com o nome antigo em `other_type` e **sem número**:
  `identification` é só o texto (`"MEMO:157"`) e o protocolo continua no formato antigo (12 dígitos). O
  usuário pode corrigir o tipo depois, e aí o documento ganha número.

## Tipos

| `type`                | Rótulo sugerido          |
| --------------------- | ------------------------ |
| `MEMORANDO`           | Memorando                |
| `OFICIO`              | Ofício                   |
| `OFICIO_CIRCULAR`     | Ofício Circular          |
| `COMUNICACAO_INTERNA` | Comunicação Interna (CI) |
| `REQUERIMENTO`        | Requerimento             |
| `DESPACHO`            | Despacho                 |
| `PORTARIA`            | Portaria                 |
| `RELATORIO`           | Relatório                |
| `SOLICITACAO`         | Solicitação              |
| `NOTIFICACAO`         | Notificação              |
| `OUTRO`               | Outro                    |

```ts
export type DocumentType =
  | "MEMORANDO"
  | "OFICIO"
  | "OFICIO_CIRCULAR"
  | "COMUNICACAO_INTERNA"
  | "REQUERIMENTO"
  | "DESPACHO"
  | "PORTARIA"
  | "RELATORIO"
  | "SOLICITACAO"
  | "NOTIFICACAO"
  | "OUTRO"
```

## `POST /documents`

```json
{
  "type": "OUTRO",
  "other_type": "Ata de reunião",
  "destination": "RH",
  "note": "Reunião do conselho"
}
```

- `type` e `destination` obrigatórios. `type` fora da lista → `400`.
- `other_type` (até 200 caracteres) só vale com `type: "OUTRO"`; é obrigatório nesse caso
  (`400 "Informe o tipo do documento quando o tipo selecionado for OUTRO."`) e ignorado nos outros tipos. A
  API grava em maiúsculas.
- `other_destination` continua igual (obrigatório com `destination: "OUTRO"`).
- Um `name` enviado não dá erro, mas é ignorado (não é gravado). Remova do formulário.

Resposta `201` (igual à anterior, com o documento novo):

```json
{
  "document": {
    "id": "8f0c...",
    "protocol_number": "12202600001",
    "type": "OUTRO",
    "other_type": "ATA DE REUNIÃO",
    "document_number": 1,
    "document_year": 2026,
    "identification": "ATA DE REUNIÃO Nº 1",
    "note": "Reunião do conselho",
    "destination": "RH",
    "status": "SOLICITADO",
    "createdAt": "2026-12-01T18:00:00.000Z",
    "updatedAt": "2026-12-01T18:00:00.000Z"
  },
  "uploadUrl": "https://..."
}
```

## `PATCH /documents/:id`

Aceita `type`, `other_type`, `note` e `status`. `name` saiu.

- Trocar `type` → o documento recebe o próximo número do tipo novo (no ano em que foi criado).
- `type: "OUTRO"` exige `other_type`. Sem `type` no body, `other_type` só muda documento que já é `OUTRO`
  (não renumera).
- Resposta: o documento, no mesmo formato de `document` acima.

## `GET /documents`

Cada item de `data` tem os campos novos (`type`, `other_type`, `document_number`, `document_year`,
`identification`) e não tem mais `name`. O `?search` procura no tipo (ex.: `memo` acha os memorandos), no
texto do "Outro", no protocolo e, se for só número, no número do documento.

```ts
export interface Document {
  id: string
  protocol_number: string
  type: DocumentType
  other_type?: string
  document_number?: number // ausente nos documentos antigos
  document_year?: number
  identification: string
  note?: string
  destination: DocumentDestination
  other_destination?: string
  status: DocumentStatus
  createdAt: string
  updatedAt: string
  pdf_url: string // só no GET
}
```

## Registro de atividade

`DOCUMENT_CREATED` / `DOCUMENT_UPDATED` / `DOCUMENT_DELETED` continuam com `details.name`, agora com a
identificação (`"MEMORANDO Nº 3"`). Nada muda na tela de auditoria.

## O que o front precisa fazer

1. Formulário de criação: trocar o campo "Nome" por um seletor de tipo; com "Outro", mostrar o campo de texto
   obrigatório. Não pedir número nem protocolo.
2. Edição: permitir trocar o tipo (e o texto do "Outro"); avisar que o número muda ao trocar o tipo.
3. Listagem, detalhes e comprovantes: mostrar `identification` no lugar de `name`.
4. Usar `id` como chave de lista (protocolo se repete).
