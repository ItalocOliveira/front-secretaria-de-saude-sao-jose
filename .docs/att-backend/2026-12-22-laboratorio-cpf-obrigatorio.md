# Laboratório: CPF obrigatório no cadastro do paciente

Branch `feat/prontuario-retornos`.

## O que mudou: CPF obrigatório no cadastro do paciente

Vale depois do deploy da migration `20261222220000_patient_cpf_obrigatorio_telefone`. **Quebra** em `POST /orders`:

- Paciente **novo** precisa de CPF em `document`. Só com CNS → `400 "Informe o CPF para cadastrar o paciente."`.
- Campo novo e opcional `cns` (15 dígitos ou `null`), para mandar o CNS junto do CPF.
- `document` com CNS continua valendo para um paciente **já cadastrado** com aquele CNS.
- `cns` de outro paciente do município → `409 "CNS já cadastrado para outro paciente."`.
- `phone`, que já era opcional, agora também fica na ficha do paciente.

No formulário: CPF obrigatório, CNS e telefone opcionais.

## Atualização: CPF ou CNS na APAC

O CPF segue obrigatório **só no laboratório** (a APAC aceita CPF ou CNS). Para um paciente cadastrado só com CNS, mande o CPF em `document` e o CNS em `cns`; só com o CNS a API responde `400 "Informe o CPF do paciente."`.
