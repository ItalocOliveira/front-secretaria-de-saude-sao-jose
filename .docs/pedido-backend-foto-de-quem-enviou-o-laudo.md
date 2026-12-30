# Pedido ao backend: foto de quem enviou o laudo

Na lista de laudos da ficha, o front mostra a foto ao lado de "Enviado por …".

`POST /laboratory/reports/list` (complemento de [laudos recusados](att-backend/2026-12-29-laudos-recusados.md)):

```json
{ "author_name": "MARIA DA SILVA", "author_avatar_url": "https://…" }
```

- Mesmo formato do `avatarUrl` de `GET /auth/me`: link assinado de 1 h.
- `null` quando a pessoa não tem foto ou foi excluída.
- Aditivo. Enquanto o campo não vem, o front mostra as iniciais do nome, então a ordem de publicação não importa.
