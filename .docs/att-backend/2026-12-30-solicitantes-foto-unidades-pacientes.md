# Solicitantes, foto no laudo, cadastro de unidades e de pacientes

Resposta aos pedidos `pedido-backend-*` do front. Tudo **aditivo**, sem migration. Publique a API antes do front.

## Lista de solicitantes da ficha

`GET /laboratory/requesters` — mesmos cargos de `GET /laboratory/doctors`.

```json
[{ "id": "uuid", "name": "MARIA DA SILVA" }]
```

Usuários do município com cargo que cria ficha (todos menos `DIRETOR`, `SECRETARIO`, `BIOMEDICO`), sem `TESTER`,
ordenados por nome. Não há usuário "inativo" no sistema: quem foi excluído não aparece. O `POST /laboratory/orders`
não mudou (`requester` com o nome; `requesterId` só se a pessoa estiver em `/laboratory/doctors`).

## Foto de quem enviou o laudo

`POST /laboratory/reports/list` ganhou `author_avatar_url: string | null` (link assinado de 1 h; `null` sem foto ou usuário
excluído).

## Unidades de saúde pelo município

Cargos: os do cadastro de ACS, sem `TESTER` (`DIRETOR`, `SECRETARIO`, `COORDENADOR`, `REGULADOR`, `SETOR_ADMINISTRATIVO`, `DEV`).

- `POST /health-units` `{ "name", "code"? }` → `201` com a unidade. Código repetido → `409`; inválido → `400`.
- `PATCH /health-units/:id` `{ "name"?, "active"? }` → `200`. `code` não muda. Outro município ou inexistente → `404`.

```ts
type HealthUnit = { id: string; code: string; name: string; active: boolean; created_at: string; updated_at: string }
```

Não há exclusão: desative. Registro de atividade: `HEALTH_UNIT_CREATED`, `HEALTH_UNIT_UPDATED` (o front precisa dos rótulos).

## Cadastro de paciente

`POST /patients` — cargos: os mesmos da correção da ficha (`PATCH /patients/:id`): `RECEPCIONISTA`, `REGULADOR`,
`COORDENADOR`, `SETOR_ADMINISTRATIVO`, `COORDENADOR_LABORATORIO`, `BIOQUIMICO`, `BIOMEDICO`, `TECNICO_LABORATORIO`,
`AUXILIAR_LABORATORIO`, `DEV`.

```json
{
  "name": "Maria Souza",
  "cpf": "52998224725",
  "cns": null,
  "phone": null,
  "birthDate": "1990-05-02",
  "municipality": null
}
```

`201` com a ficha, no formato de `POST /patients/search`:
`{ id, name, cpf, cns, phone, birthDate, municipality }`.

- CPF ou CNS obrigatório (`400`); CPF validado; CNS com 15 dígitos. O nome é gravado sem acento.
- `municipality` vazio = nome do município.
- CPF ou CNS já cadastrado → `409` (não atualiza a ficha existente: busque e use `PATCH`).
- Registro de atividade: `PATIENT_CREATED`.

`/patients/search` e `PATCH /patients/:id` **não** são mais só do `TESTER`.
