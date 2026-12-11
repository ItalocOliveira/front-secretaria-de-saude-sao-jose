# 2026-11-16 — Auditoria do município: `GET /activity-logs`

Rota nova para a tela **Auditoria** ("Quem fez o quê neste município").

```
GET /activity-logs?page=1&pageSize=50&action=APAC_PDF_VIEWED&userId=<id>
```

- **Só `SECRETARIO` e `DIRETOR`.** Os outros cargos recebem `403`: esconda a tela para eles.
- Só registros do município do usuário logado. **Sem IP.**
- Query (todos opcionais): `page` (padrão 1), `pageSize` (padrão 50, máx. 100), `action` (uma das ações
  abaixo), `userId` (quem fez).
- Ordem: mais recentes primeiro.

### Resposta

```json
{
  "data": [
    {
      "id": "...",
      "action": "APAC_PDF_VIEWED",
      "created_at": "2026-11-16T13:00:00.000Z",
      "target_id": "<id da APAC>",
      "details": null,
      "user": { "id": "...", "name": "FULANO", "role": "REGULADOR" }
    }
  ],
  "pagination": { "page": 1, "pageSize": 50, "total": 1, "totalPages": 1 }
}
```

- `user` é `null` em duas situações:
  - ação da **plataforma** (`PLATFORM_*`): quem fez está em `details.platformAdmin`;
  - **usuário excluído**: o id dele fica em `details.deletedUserId`, e o registro `USER_DELETED`
    com esse `target_id` tem o nome e o cargo.
- `LOGIN_FAILED` também vem com `user: null` quando o CPF não existe no município.

### Ações (`action`)

| Ação                                                                                                                                 | O que foi                                                                              | `target_id` |
| ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- | ----------- |
| `LOGIN` / `LOGIN_FAILED`                                                                                                             | Entrou / tentou entrar                                                                 | —           |
| `USER_CREATED` / `USER_DELETED`                                                                                                      | Criou / excluiu usuário (`details.name`, `details.role`)                               | usuário     |
| `APAC_CREATED` / `APAC_UPDATED` / `APAC_DELETED`                                                                                     | APAC (em edição, `details` traz só os nomes dos campos)                                | APAC        |
| `APAC_PDF_CONFIRMED`                                                                                                                 | Enviou o PDF da APAC                                                                   | APAC        |
| `APAC_PDF_VIEWED`                                                                                                                    | **Abriu** o PDF da APAC                                                                | APAC        |
| `DOCUMENT_CREATED` / `DOCUMENT_UPDATED` / `DOCUMENT_DELETED`                                                                         | Ofício                                                                                 | ofício      |
| `ITEM_CREATED` / `ITEM_UPDATED` / `ITEM_DELETED` / `ITEM_IMAGE_CONFIRMED`                                                            | Item do almoxarifado                                                                   | item        |
| `ITEM_MOVEMENT`                                                                                                                      | Entrada/saída de estoque                                                               | item        |
| `PLATFORM_TENANT_CREATED`, `PLATFORM_USER_CREATED`, `PLATFORM_USER_UPDATED`, `PLATFORM_USER_PASSWORD_RESET`, `PLATFORM_USER_DELETED` | Ação do suporte da plataforma (`details.platformAdmin`; na exclusão, `details.reason`) | usuário     |

`details` nunca traz senha, CPF nem CNS.

Registros mais antigos que 2 anos serão apagados automaticamente (expurgo ainda não ativo).
