# Resumo das alterações de 30/12 para o front

Branch da API: `feat/liberar-prontuario-e-permissoes`. Sem migration e sem mudança de formato: muda **quem pode o quê**, mais um filtro
novo. A API ainda não foi commitada nem publicada; publique junto com o front.

`DEV` entra em todas as linhas abaixo. `TESTER` saiu das listas dos módulos novos: só mantém o que o acesso total já dá. Trate `403` mesmo escondendo o botão.

## 1. Criar ficha do laboratório

Detalhes em `2026-12-30-quem-cria-ficha.md`.

- Esconder "Nova ficha de exames" para `DIRETOR`, `SECRETARIO` e `BIOMEDICO` (passam a receber `403`). Ver e editar seguem iguais.
- Mostrar a criação para `MEDICO`, `ENFERMEIRO` e `DENTISTA`. Eles **não** listam nem abrem fichas: ao salvar, mostre o `code`
  devolvido e não navegue para a ficha.

## 2. Preencher o paciente pelo CPF ou CNS

Detalhes em `2026-12-30-preenchimento-do-paciente.md`.

- Todos os cargos podem chamar `POST /patients/search` com o CPF (11 dígitos) ou o CNS (15) completo.
- `200` preenche o formulário; `404` é paciente novo, sem mensagem de erro.

## 3. Corrigir a ficha do paciente

`PATCH /patients/:id` e `GET /patients/:id/history`: `RECEPCIONISTA`, `REGULADOR`, `COORDENADOR`, `SETOR_ADMINISTRATIVO`,
`COORDENADOR_LABORATORIO`, `BIOQUIMICO`, `BIOMEDICO`, `TECNICO_LABORATORIO`, `AUXILIAR_LABORATORIO`.

## 4. Módulos que saíram da fase de teste

| Tela                                     | Rotas                                                        | Cargos                                                                      |
| ---------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Laudos do médico e análise               | `/prontuario/lab-reports/*`                                  | `MEDICO`                                                                    |
| Evolução clínica                         | `/prontuario/evolutions/*`                                   | `MEDICO`                                                                    |
| Pacientes, linha do tempo e PDF          | `/prontuario/patients/*`                                     | `MEDICO`                                                                    |
| Retornos: pedir                          | `/prontuario/returns/*`                                      | `MEDICO`                                                                    |
| Retornos: agendar                        | `/returns/*`                                                 | `RECEPCIONISTA`, `COORDENADOR`, `SETOR_ADMINISTRATIVO`                      |
| Pendências de APAC: Regulação            | `/apacs/:id/reviews`, `/apac-reviews/*`                      | `DIRETOR`, `SECRETARIO`, `COORDENADOR`, `REGULADOR`, `SETOR_ADMINISTRATIVO` |
| Pendências de APAC: responder            | `/prontuario/apac-reviews/*`                                 | `MEDICO`                                                                    |
| Esclarecimento: lado médico              | `/prontuario/lab-reports/:id/...`                            | `MEDICO`                                                                    |
| Esclarecimento: lado laboratório         | `/laboratory/reports/:id/...`, `/laboratory/report-messages` | `COORDENADOR_LABORATORIO`, `BIOQUIMICO`, `BIOMEDICO`, `TECNICO_LABORATORIO` |
| Estoque do laboratório: editar e excluir | `POST /laboratory/{stock,assets}/{edit,delete}`              | `COORDENADOR_LABORATORIO`, `COORDENADOR`                                    |

- `DIRETOR` e `SECRETARIO` **não** veem o conteúdo clínico (laudos do médico, evolução, prontuário).
- Ao encaminhar uma pendência de APAC, o `doctorId` precisa ser de um `MEDICO`: conta `DEV` não é aceita.

## 5. Sino (`GET /notifications`)

- `RECEPCIONISTA` e `AUXILIAR_LABORATORIO` passam a poder chamar: mostrar o sino.
- Cada grupo vem `null` para quem não o enxerga.

| Campo                 | Quem recebe                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `returnsToContact`    | `RECEPCIONISTA`, `COORDENADOR`, `SETOR_ADMINISTRATIVO`                                                             |
| `apacReviewsToAnswer` | `MEDICO`                                                                                                           |
| `apacReviewsToCheck`  | `DIRETOR`, `SECRETARIO`, `COORDENADOR`, `REGULADOR`, `SETOR_ADMINISTRATIVO`                                        |
| `labLowStock`         | `COORDENADOR`, `COORDENADOR_LABORATORIO`, `BIOQUIMICO`, `BIOMEDICO`, `TECNICO_LABORATORIO`, `AUXILIAR_LABORATORIO` |

A seção `labInventory` de `POST /reports/apacs` passa a vir para o `COORDENADOR`; os cargos do laboratório não acessam relatórios.

## 6. Filtro de APACs por unidade

Detalhes em `2026-12-30-filtro-unidade-apac.md`: `GET /apacs?unit=<code>`, com as opções de `GET /health-units`.

## 7. Auditoria

Ação nova: `PRONTUARIO_LAB_MESSAGES_READ` ("Leu mensagens do laudo" / "leu as mensagens de um laudo"). Falta o rótulo e a
frase em `src/lib/activity.ts`.

## Conferência rápida

- [ ] Botão "Nova ficha" por cargo (item 1)
- [ ] Preenchimento automático do paciente (item 2)
- [ ] Botão de corrigir ficha e histórico (item 3)
- [ ] Menus e rotas do Prontuário, retornos, pendências e esclarecimento (item 4)
- [ ] Sino para recepcionista e auxiliar, com os grupos novos (item 5)
- [ ] Seletor de unidade na lista de APACs (item 6)
- [ ] Rótulo da ação nova de auditoria (item 7)
