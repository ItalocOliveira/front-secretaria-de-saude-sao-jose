# Quem pode criar ficha do laboratório

Branch `feat/liberar-prontuario-e-permissoes`. **Muda permissão** (sem migration, sem mudança de formato).

`POST /laboratory/orders` passa a aceitar todos os cargos **menos `DIRETOR`, `SECRETARIO` e `BIOMEDICO`** (antes eles criavam; agora recebem `403`).

| Cargo                                | Criar ficha | Lista, detalhe, agendamento, edição |
| ------------------------------------ | ----------- | ----------------------------------- |
| `DIRETOR`, `SECRETARIO`, `BIOMEDICO` | não (`403`) | como antes                          |
| `MEDICO`, `ENFERMEIRO`, `DENTISTA`   | sim (novo)  | não (`403`)                         |
| Demais cargos                        | sim         | como antes                          |

## O que o front faz

- Esconder "Nova ficha de exames" para `DIRETOR`, `SECRETARIO` e `BIOMEDICO`.
- Mostrar a criação de ficha para `MEDICO`, `ENFERMEIRO` e `DENTISTA`, sem abrir a lista nem a ficha depois de salvar:
  mostre a confirmação com o `code` devolvido (`{ id, number, code }`).
- O formulário desses cargos usa `GET /laboratory/doctors`, `/exams`, `/slots` e `POST /patients/search`.
