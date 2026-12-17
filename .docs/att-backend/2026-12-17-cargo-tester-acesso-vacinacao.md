# Cargo `TESTER` e acesso restrito ao módulo de Vacinação

- **Branch da API:** `feat/vacinacao-fase1-schema`
- **Migration:** `20261217120000_cargo_tester` (aditiva: só acrescenta um valor ao enum `Roles`). **Aplicada só no banco de testes.** Em produção ela vai antes do merge.
- **Compatibilidade:** aditivo para o cargo novo. **Quebra de acesso temporária** para quem hoje usaria o módulo de vacinação (veja "Decisão").
- **Relacionado:** `2026-12-16-modulo-vacinacao-infantil.md` (contrato do módulo).

## Decisão

**Enquanto o módulo de Vacinação não for lançado, só os cargos `TESTER` e `DEV` acessam.** Os outros cargos que o desenho final
prevê (`DIRETOR`, `SECRETARIO`, `COORDENADOR`, `MEDICO`, `ENFERMEIRO`) **perdem o acesso por enquanto** e **voltam a ter no
lançamento**. É uma trava de teste: nada do módulo muda, só quem pode entrar.

> **Atualização:** o `DEV` foi liberado depois da primeira versão desta decisão. Ele acessa o módulo inteiro (crianças, doses,
> agenda, profissionais), **corrige aplicações** e **só lê** o calendário (não edita calendário nem vacinas: isso segue só do
> `TESTER`, e depois dos `DIRETOR`, `COORDENADOR` e `SECRETARIO`).

A API foi feita para voltar sem mexer em contrato: no lançamento só a lista de cargos muda, as rotas e os campos ficam iguais.
Por isso o front deve **tratar o acesso como uma regra de cargo que muda**, e não apagar as telas dos outros cargos.

## O cargo `TESTER`

Novo valor do campo `role`, junto dos que já existem: `DEV`, `SECRETARIO`, `DIRETOR`, `RECEPCIONISTA`, `REGULADOR`, `COORDENADOR`,
`SETOR_ADMINISTRATIVO`, `MEDICO`, `ENFERMEIRO`, `DENTISTA` e **`TESTER`**.

Ele aparece em `GET /auth/me` (`role`), em `GET /users` e no filtro `?status=TESTER`.

**O que o `TESTER` pode:**

| Área                                                                                 | `TESTER`                                                              |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| APACs, ofícios, almoxarifado, relatório, dashboard (`GET /notifications`), catálogos | Tudo, como os cargos de acesso total (`DEV`, `SECRETARIO`, etc.)      |
| **Módulo de Vacinação** (todas as rotas de `/vaccination/*`)                         | **Tudo**: ler, cadastrar, aplicar, corrigir e **editar o calendário** |
| Criar e excluir usuários (`POST /users`, `DELETE /users/:id`)                        | **Não** (`403`)                                                       |
| Auditoria do município (`GET /activity-logs`)                                        | **Não** (`403`)                                                       |
| Notificação de suporte (`support`)                                                   | Recebe `null`                                                         |

## O que muda para os outros cargos

| Cargo                                  | `/vaccination/*`                              | `GET /notifications`                              |
| -------------------------------------- | --------------------------------------------- | ------------------------------------------------- |
| `TESTER`                               | Acesso total                                  | Tudo, com o grupo `vaccination`                   |
| `DEV`                                  | Tudo, menos editar calendário/vacinas (`403`) | Tudo, com o grupo `vaccination`                   |
| `DIRETOR`, `SECRETARIO`, `COORDENADOR` | **`403`**                                     | Como antes, mas `vaccination: null`               |
| `MEDICO`, `ENFERMEIRO`                 | **`403`**                                     | **`403`** (só entravam nesta rota pela vacinação) |
| Demais cargos                          | `403`                                         | Como antes                                        |

**O que o front precisa fazer:**

1. **Menu e rotas de Vacinação:** mostrar só para `role === "TESTER"`. Centralize a regra numa lista de cargos
   (`VACCINATION_ROLES`) para, no lançamento, bastar incluir os outros cargos nela.
2. **Sino (`GET /notifications`):** tratar `vaccination: null` (não desenhar a seção). `lowStock`, `urgentApacs` e
   `support` já podiam vir `null`.
3. **`MEDICO` e `ENFERMEIRO`:** o sino deles volta a responder `403`, como antes do módulo. Não chame
   `GET /notifications` para esses cargos (ou trate o `403` sem mostrar erro).
4. **Erro `403` em `/vaccination/*`:** se aparecer, é cargo sem acesso. Mostre "Seu perfil não tem acesso a este módulo",
   sem expor detalhe técnico.
5. **Seleção de cargo ao criar usuário (`POST /users`):** `TESTER` é um valor aceito (qualquer cargo de acesso total, menos
   `DEV`, cria `TESTER`). Decisão do front se aparece na lista dos municípios. A recomendação é **não mostrar**: o `TESTER`
   é de quem a plataforma escolhe, e o painel admin cria e exclui (abaixo).

## Painel admin: criar e excluir testers

Só o perfil `ADMIN` da plataforma (`DEV` recebe `403`). O cargo é sempre `TESTER`.

### `POST /admin/tenants/:tenantId/testers` → `201 TenantUser`

```json
{ "name": "Maria Tester", "cpf": "11144477735", "password": "senhaForte1" }
```

- Um `role` no corpo é **ignorado** (não dá para criar outro cargo por aqui).
- CPF validado pelos dígitos; senha de 8 a 128 caracteres.
- `409 "Já existe um usuário com este CPF neste município."`, `404 "Município não encontrado."`.

### `DELETE /admin/tenants/:tenantId/testers/:userId` → `204` (sem corpo)

```json
{ "reason": "Fim do período de testes" }
```

- O corpo é **opcional**. Sem `reason` (ou sem corpo), o registro leva "Remoção de usuário tester.". Com `reason`, de 5 a 500 caracteres.
- `409 "Este usuário não é um tester."` (para outro cargo, use `DELETE /admin/tenants/:tenantId/users/:userId`).
- `404 "Usuário não encontrado neste município."`.
- O tester perde o acesso na próxima requisição (`401`).

Para listar os testers de um município: `GET /admin/tenants/:tenantId/users?status=TESTER`.

Os dois registram a ação no log do painel e no do município. Detalhes em `api/docs/CONTRATO_PAINEL_ADMIN.md`.

## Checklist do front

- [ ] Adicionar `TESTER` ao tipo `Role`.
- [ ] Mostrar o menu/rotas de Vacinação só para `TESTER`, com a regra numa lista única de cargos.
- [ ] Tratar `vaccination: null` no sino e não chamar `GET /notifications` para `MEDICO` e `ENFERMEIRO`.
- [ ] Tratar `403` em `/vaccination/*` com mensagem amigável.
- [ ] Decidir se `TESTER` aparece na criação de usuário do município (recomendado: não).
- [ ] Painel admin: telas de criar e excluir tester (ver as duas rotas acima).
- [ ] No lançamento: incluir os outros cargos na lista de Vacinação (a API avisa neste mesmo diretório quando liberar).
