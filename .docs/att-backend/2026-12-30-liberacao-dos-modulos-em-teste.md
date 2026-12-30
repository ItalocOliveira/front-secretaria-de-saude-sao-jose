# Módulos que saíram da fase de teste

Branch `feat/liberar-prontuario-e-permissoes`. **Muda permissão** (sem migration, sem mudança de formato). Substitui todo aviso de
"só `TESTER`" nos contratos anteriores. `DEV` entra em todas as linhas. `TESTER` saiu das listas: só mantém o que o
acesso total já dá (Regulação das pendências, laboratório e relatórios).

| Módulo                                       | Rotas                                      | Cargos (além de `DEV`)                                                                               |
| -------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| Laudos do médico                             | `/prontuario/lab-reports/*`                | `MEDICO`                                                                                             |
| Esclarecimento, lado médico                  | `/prontuario/lab-reports/*`                | `MEDICO`                                                                                             |
| Esclarecimento, lado laboratório             | `/laboratory/reports/*` (mensagens)        | `COORDENADOR_LABORATORIO`, `BIOQUIMICO`, `BIOMEDICO`, `TECNICO_LABORATORIO`                          |
| Evolução clínica                             | evoluções do prontuário                    | `MEDICO`                                                                                             |
| Pacientes, linha do tempo, PDF               | `/prontuario/patients/*`                   | `MEDICO`                                                                                             |
| Retornos: pedir                              | `/prontuario/returns`                      | `MEDICO`                                                                                             |
| Retornos: agendar                            | `/returns`                                 | `RECEPCIONISTA`, `COORDENADOR`, `SETOR_ADMINISTRATIVO`                                               |
| Pendências de APAC: Regulação                | `/apacs/:id/reviews`, `/apac-reviews`      | `DIRETOR`, `SECRETARIO`, `COORDENADOR`, `REGULADOR`, `SETOR_ADMINISTRATIVO`                          |
| Pendências de APAC: responder                | `/prontuario/apac-reviews`                 | `MEDICO` (só `MEDICO` pode ser designado)                                                            |
| Corrigir ficha e histórico                   | `PATCH /patients/:id`, `/history`          | `RECEPCIONISTA`, `REGULADOR`, `COORDENADOR`, `SETOR_ADMINISTRATIVO` e os cinco cargos do laboratório |
| Estoque do laboratório: editar e excluir     | `/laboratory/{stock,assets}/{edit,delete}` | `COORDENADOR_LABORATORIO`, `COORDENADOR`                                                             |
| Estoque do laboratório: alerta `labLowStock` | `GET /notifications`                       | `COORDENADOR`, e os cinco cargos do laboratório                                                      |
| Estoque do laboratório: `labInventory`       | `POST /reports/apacs`                      | `COORDENADOR` (os do laboratório não acessam relatórios)                                             |

## O que o front faz

- Trocar as condições de "só `TESTER`" (menus, botões, rotas) pela tabela acima.
- `RECEPCIONISTA` e `AUXILIAR_LABORATORIO` passam a poder chamar `GET /notifications`: mostrar o sino.
- `MEDICO` passa a ver o Prontuário; `DIRETOR` e `SECRETARIO` **não**.
