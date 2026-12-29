# Unidades de saúde (PSF) no ACS e na APAC

Branch `feat/unidades-saude`. **Aditivo**. Migration `20261229120000_unidades_de_saude`.

## Situação

- **Banco de produção pronto:** migration aplicada, os 18 ACS com unidade e as 510 APACs preenchidas.
- **API ainda não publicada:** `GET /health-units`, o campo `unit` e as rotas de ACS só respondem depois do merge e do deploy.

| `code`    | `name`              | ACS |
| --------- | ------------------- | --- |
| `PSF_I`   | PSF I (Zona Urbana) | 4   |
| `PSF_II`  | PSF II (Zona Rural) | 10  |
| `PSF_III` | PSF III             | 4   |

Não fixe essa lista no front: leia de `GET /health-units`.

## O que mudou

- Cadastro de unidades por município. O ACS pertence a uma; a APAC grava a sua.
- `GET /health-units` (todos os cargos; `?search`, `?active`): `[{ id, code, name, active, created_at, updated_at }]`.
- `GET /health-agents` passa a trazer `unit` (o `code` da unidade, ou `null`).
- `GET /apacs` e as respostas de APAC trazem `unit` (`code`; ausente se o ACS não tem unidade).
- `POST /apacs` e `PATCH /apacs/:id` aceitam `unit` opcional. Sem ele, vale a do ACS. No `PATCH`, trocar só o ACS traz a
  unidade do novo (se o ACS for antigo e não tiver
  unidade, a APAC fica sem). Valor vazio sozinho não apaga. Unidade inexistente ou desativada: `400`.

```json
{ "acs": "MARLON", "unit": "PSF_II" }
```

## O que o front faz

- No formulário de APAC, ao escolher o ACS, preencher a unidade com `acs.unit` (lista em `GET /health-units`; só ativas em
  APAC nova). Na edição, ao trocar o ACS, atualizar o campo e enviá-lo.
- Mostrar o nome da unidade no detalhe e na tabela de APACs.

## Painel admin

- `GET`/`POST /admin/tenants/:tenantId/health-units` e `PATCH .../health-units/:unitId` (`name`, `active`). Escrita só
  `ADMIN`. Sem exclusão: desative.
- No ACS, `unit` (`code` da unidade) é **obrigatória** no `POST` e, no `PATCH`, só pode ser trocada. **Quebra:** o painel
  precisa enviar `unit` para criar ACS, e o município precisa ter unidades cadastradas antes.

## Cadastro de ACS pelo município

Para os cargos do dashboard (`DEV`, `DIRETOR`, `SECRETARIO`, `COORDENADOR`, `REGULADOR`, `SETOR_ADMINISTRATIVO`, `TESTER`).

| Rota                        | Corpo                                                       | Resposta        |
| --------------------------- | ----------------------------------------------------------- | --------------- |
| `POST /health-agents`       | `{ "name", "unit", "code"? }`                               | `201` com o ACS |
| `PATCH /health-agents/:id`  | `{ "name"?, "active"?, "unit"? }` (`unit` não aceita vazio) | o ACS           |
| `DELETE /health-agents/:id` | —                                                           | `204`           |

O `id` é o de `GET /health-agents`. `apacs` (quantas APACs usam o ACS) vem **só** nas respostas de `POST` e `PATCH`;
`GET /health-agents` **não** traz o campo, então a tela não deve depender dele. Sem `code`, ele é gerado do nome e não muda depois. Erros: `400` (nome, código ou unidade inválidos), `403`, `404`, `409` (código repetido, ou excluir
ACS com APAC: desative com `active: false`).

No front: tela de ACS visível só para esses cargos, com criar, editar, desativar e excluir.
