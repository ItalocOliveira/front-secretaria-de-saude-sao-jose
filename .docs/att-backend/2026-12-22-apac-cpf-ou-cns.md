# APAC: CPF ou CNS e vínculo com o paciente

Branch `feat/prontuario-retornos`. A obrigação de informar **CPF ou CNS** continua como antes. Sem migration própria.

## O que mudou

| Antes                                         | Agora                                           |
| --------------------------------------------- | ----------------------------------------------- |
| APAC sem ficha de paciente ficava sem vínculo | A API cria o paciente junto com a APAC          |
| Nome não era conferido                        | Documento de paciente com outro nome é recusado |

## Requisição

```json
{
  "name": "Lúcia Ferreira",
  "cpf": "52998224725",
  "cns": "898001234567890",
  "procedure": "RAIO_X",
  "acs": "MARLON",
  "priority": "ELETIVO"
}
```

`cpf` e `cns` só com números. Mande **pelo menos um**; o outro pode ser omitido, `null` ou `""`. A resposta não mudou.

```ts
interface ApacCreateBody {
  name: string
  cpf?: string | null
  cns?: string | null
  procedure: string
  acs: string
  priority: string
  birth_date?: string | null
  municipality?: string
  note?: string | null
}
```

## Erros

| Status | Corpo (`error`)                                           | Quando                                          |
| ------ | --------------------------------------------------------- | ----------------------------------------------- |
| `400`  | `Informe o CPF ou o CNS.`                                 | Os dois ausentes ou em branco                   |
| `409`  | `Já existe um paciente com esse CPF, mas com outro nome.` | O nome difere do paciente desse CPF             |
| `409`  | `Já existe um paciente com esse CNS, mas com outro nome.` | Sem paciente com o CPF, o nome difere do do CNS |
| `409`  | `CNS já cadastrado para outro paciente.`                  | O CNS é de outro paciente                       |

Em qualquer um deles nada é gravado e não vem `uploadUrl`.

O nome é comparado sem diferenciar maiúsculas nem espaços repetidos. **Acento conta:** `LUCIA` e `LÚCIA` são nomes
diferentes.

## O que o front faz

- Bloquear o envio sem CPF e sem CNS (a API também recusa).
- Mostrar a mensagem do `409` e manter o formulário preenchido para o usuário corrigir o nome.
- Mostrar `cpf` e `cns` como campos que podem não vir na resposta.
- Paciente cadastrado só com CNS recebe o CPF automaticamente quando ele chegar numa APAC ou ficha com o mesmo CNS e nome.

## Os dados do paciente vêm da ficha

`GET`, `PATCH` e a criação devolvem `name`, `cpf` e `cns` **da ficha do paciente**, e um campo novo `patientId`. Nas APACs
antigas sem vínculo, vêm da própria APAC e `patientId` não vem. O nome pode vir com minúsculas (ficha criada pelo
laboratório).

- `PATCH /apacs/:id` com `name` diferente **corrige a ficha**, o que muda o nome em todo o sistema. Avise isso na tela.
- Diferença só de maiúsculas ou espaços não altera nada.
- Para CPF, CNS e telefone, use `PATCH /patients/:id` (`docs/CONTRATO_PACIENTE.md`, só `TESTER`).

## Data de nascimento e município

Os dois são do **paciente** (migration `20261222240000_patient_nascimento_municipio`).

- `POST /apacs`: **envie `municipality`** (onde o paciente mora). Vale para paciente novo ou ainda sem município; sem o
  campo, o novo nasce com o município do sistema. Quem **já tem** município mantém o registrado, sem erro: a resposta traz o
  do cadastro. Nesse caso **não corrija automaticamente**; mostre o aviso e deixe o usuário decidir.
- `birth_date` continua sendo enviado e é gravado no paciente.
- `409 "Já existe um paciente com esse documento, mas com outra data de nascimento."` quando a data difere da registrada.
- `PATCH /apacs/:id`: `municipality` é ignorado. **Retire o seletor da edição.**
- A resposta, o filtro e o relatório continuam com `municipality`, agora o de residência do paciente.
