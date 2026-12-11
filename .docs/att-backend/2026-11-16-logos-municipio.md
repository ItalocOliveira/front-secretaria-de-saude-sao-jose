# Logos do município (prefeitura e secretaria de saúde)

**API:** branch `feat/logos-municipio` · **Aditivo** (nenhum campo existente mudou).

Cada município pode ter duas logos: a da **prefeitura** e a da **secretaria de saúde**. Elas ficam no
Cloudflare R2 e são enviadas/trocadas **só pelo painel admin** (perfil `ADMIN` da plataforma). O front dos
municípios apenas exibe.

---

## Front dos municípios (`front`)

`GET /auth/tenant` (público, com `X-Tenant`) ganhou o campo `logos`:

```json
{
  "name": "São José dos Ramos",
  "slug": "saojosedosramos.pb",
  "active": true,
  "logos": {
    "prefeitura": "https://<conta>.r2.cloudflarestorage.com/icosaude/tenants/.../branding/prefeitura-<uuid>?X-Amz-...",
    "secretaria": null
  }
}
```

```ts
interface TenantLogos {
  prefeitura: string | null
  secretaria: string | null
}

interface TenantInfo {
  name: string
  slug: string
  active: boolean
  logos: TenantLogos
}
```

O que fazer:

- Use as URLs direto no `<img src>` (login, cabeçalho, relatórios/impressão).
- **`null` = município sem logo** → mostre a logo padrão do ICOS (ou nenhuma).
- As URLs são assinadas e **expiram em 1 hora**. Não salve em `localStorage` por mais tempo que isso; se a
  imagem falhar (`onError`), chame `GET /auth/tenant` de novo para obter uma URL nova.
- Quando a logo é trocada, a URL muda (chave nova no bucket), então não há problema de cache velho.
- Formatos possíveis: PNG, JPEG ou WEBP (nunca SVG).

---

## Painel admin (`admin`)

Rotas novas, todas com token do painel e **só para `role: "ADMIN"`** (`DEV` recebe `403`). Esconda os
botões para `DEV`.

`:kind` = `"prefeitura"` | `"secretaria"`. Limite: **PNG, JPEG ou WEBP com até 2 MB**. Valide no front antes
de enviar (`file.type` e `file.size`), mas a API também confere.

### 1. Pedir a URL de upload

`POST /admin/tenants/:tenantId/logos/:kind/upload-url`

```json
{ "contentType": "image/png" }
```

→ `200`

```json
{ "uploadUrl": "https://...", "key": "tenants/<tenantId>/branding/prefeitura-<uuid>" }
```

`uploadUrl` vale 15 minutos. `contentType` fora da lista → `400`. Município inexistente → `404`.

### 2. Enviar o arquivo direto ao R2

```ts
await fetch(uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type } })
```

Sem `Authorization` (a URL já é assinada). Use o mesmo `Content-Type` do passo 1.

### 3. Confirmar

`POST /admin/tenants/:tenantId/logos/:kind/confirm`

```json
{ "key": "<key do passo 1>" }
```

→ `204`. A logo passa a valer na hora e a anterior é apagada do bucket.

| Status | Quando                                                                  |
| ------ | ----------------------------------------------------------------------- |
| `400`  | `key` não é deste município/tipo, ou arquivo não é PNG/JPEG/WEBP ≤ 2 MB |
| `409`  | O arquivo não chegou ao R2 (o PUT falhou ou não foi feito)              |
| `403`  | Perfil `DEV`                                                            |

### Remover

`DELETE /admin/tenants/:tenantId/logos/:kind` → `204` (idempotente; sem logo também dá `204`).

### Pré-visualizar

O painel não tem rota própria para ler a logo: use `GET /auth/tenant` com `X-Tenant: <slug do município>`
(é público) e leia `logos`.

### Registro de ações

`GET /admin/audit-logs` passa a ter as ações `TENANT_LOGO_UPDATED` e `TENANT_LOGO_REMOVED`, com
`details: { name, kind }`. Sugestão de texto: "Logo da prefeitura atualizada" / "Logo da secretaria removida".

```ts
type AdminAction = /* ...existentes */ "TENANT_LOGO_UPDATED" | "TENANT_LOGO_REMOVED"
```
