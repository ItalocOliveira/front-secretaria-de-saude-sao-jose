# Ficha do paciente: consultar e corrigir

Branch `feat/prontuario-retornos`. Aditivo, com a migration `20261222230000_patient_changes`. **A busca (`POST /patients/search`) é liberada para quem cria APAC ou ficha.** Corrigir (`PATCH`) e ver o histórico seguem
**em fase de teste: só o cargo `TESTER`** (os demais recebem `403`; esconda o botão de corrigir para eles).

Serve para destravar o `409 "Já existe um paciente com esse CPF, mas com outro nome."` quando o nome errado é o da ficha.

## Preencher o formulário pelo CPF ou CNS

Vale para a criação de APAC, a ficha do laboratório e qualquer tela que peça o paciente. Cargos: `DEV`, `DIRETOR`,
`SECRETARIO`, `COORDENADOR`, `REGULADOR`, `SETOR_ADMINISTRATIVO`, `TESTER`, `MEDICO`, `ENFERMEIRO`, `DENTISTA`,
`RECEPCIONISTA`, `COORDENADOR_LABORATORIO`, `BIOQUIMICO`, `BIOMEDICO`, `TECNICO_LABORATORIO`, `AUXILIAR_LABORATORIO`.

1. Quando o CPF tiver 11 dígitos (ou o CNS 15), chame `POST /patients/search` (só dígitos).
2. `200`: preencha nome, CPF, CNS, telefone, nascimento e município (campo `null` fica como está).
3. `404`: paciente novo; siga sem mostrar erro. `400` (CPF inválido): mostre no próprio campo.
4. Se o documento mudar, limpe o que foi preenchido automaticamente.

Não há busca por telefone nem por nome, nem por documento incompleto. Cada paciente encontrado fica no registro de atividade,
então chame só com o documento completo, uma vez por valor.

## Fluxo para corrigir o nome

1. A criação da APAC (ou da ficha) devolve o `409`.
2. O usuário abre a ficha pelo CPF que digitou (`POST /patients/search`).
3. Ele corrige o nome (`PATCH /patients/:id`).
4. Reenvia o formulário, que continuou preenchido.

## Rotas

```http
POST /patients/search
{ "cpf": "52998224725" }
```

Ou `{ "cns": "898001234567890" }`: mande **um dos dois**, o que o usuário tiver.

```json
{
  "id": "uuid",
  "name": "Maria Souza",
  "cpf": "52998224725",
  "cns": null,
  "phone": "83999990000",
  "birthDate": "1980-05-10",
  "municipality": "São José dos Ramos"
}
```

```http
PATCH /patients/{id}
{ "name": "Lúcia Ferreira", "cpf": "52998224725", "cns": "898001234567890", "phone": null }
```

Envie só o que mudar (pelo menos um campo). Em `cns` e `phone`, `null` ou `""` apaga. A resposta é a ficha atualizada.

```ts
interface Patient {
  id: string
  name: string
  cpf: string | null
  cns: string | null
  phone: string | null
  birthDate: string | null // YYYY-MM-DD
  municipality: string | null // onde o paciente mora
}
type PatientUpdate = Partial<Pick<Patient, "name" | "cpf" | "cns" | "phone" | "birthDate" | "municipality">>
```

```http
GET /patients/{id}/history
```

```json
[
  {
    "field": "name",
    "from": "Maria Souza",
    "to": "Lúcia Ferreira",
    "actorName": "Ana Lima",
    "createdAt": "2026-12-22T14:00:00.000Z"
  }
]
```

Do mais recente ao mais antigo. `field`: `"name" | "cpf" | "cns" | "phone" | "birthDate" | "municipality"`; `from`/`to` são `null` quando o campo estava vazio
ou foi apagado.

## Erros

| Status | Quando                                                          |
| ------ | --------------------------------------------------------------- |
| `400`  | CPF inválido, nome vazio, CNS sem 15 dígitos ou corpo sem campo |
| `403`  | Cargo sem acesso                                                |
| `404`  | Não há ficha com esse CPF, CNS ou id no município               |
| `409`  | CNS já cadastrado para outro paciente                           |

## Regras

- `birthDate` e `municipality` aceitam `null`; data inválida ou futura → `400`.
- **O CPF se edita** (regra provisória): 11 dígitos válidos, sem `null`; o paciente nunca fica sem CPF e sem CNS (`400`); de outro paciente → `409`. Fica no histórico.
- **A ficha é a fonte do nome, CPF e CNS.** Corrigir aqui vale para as APACs, pendências, fichas do laboratório e retornos
  do paciente, antigos ou novos, desde que ligados à ficha.
- Cada correção guarda no histórico da ficha o campo, o valor antigo e o novo (cifrados no banco), o autor e o horário.
  O registro de atividade geral leva só os nomes dos campos.
