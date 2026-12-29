# 2026-12-29 — Auditoria por módulo: `area` em `GET /activity-logs`

**Aditivo** (nada quebra). Branch `feat/unidades-saude` da API. Sem migration. Só funciona depois do deploy da API
(antes dele o `area` é ignorado e vêm todas as ações).

```
GET /activity-logs?page=1&pageSize=50&area=LABORATORIO&userId=<id>
```

- `area` é opcional; sem ele vem a auditoria geral. Valor fora da lista → `400`.
- Combina com `action` e `userId` (todos ao mesmo tempo). `action` de outro módulo → lista vazia: ao trocar de módulo,
  limpe a ação escolhida.
- A resposta não muda. Vale também em `GET /admin/tenants/:tenantId/activity-logs` (painel admin). Não vale em
  `GET /profile/activity`.

```ts
type ActivityArea =
  | "ACESSO"
  | "USUARIOS"
  | "PERFIL"
  | "CADASTROS"
  | "APACS"
  | "OFICIOS"
  | "ALMOXARIFADO"
  | "VACINACAO"
  | "LABORATORIO"
  | "PRONTUARIO"
  | "ASSISTENTE"
  | "SUPORTE"
```

| `area`         | Rótulo sugerido       | Ações                                                          |
| -------------- | --------------------- | -------------------------------------------------------------- |
| `ACESSO`       | Acesso                | `LOGIN`, `LOGIN_FAILED`                                        |
| `USUARIOS`     | Usuários              | `USER_*`                                                       |
| `PERFIL`       | Perfil                | `PROFILE_*`                                                    |
| `CADASTROS`    | Pacientes e ACS       | `PATIENT_*`, `HEALTH_AGENT_*`                                  |
| `APACS`        | APACs                 | `APAC_*`, inclusive as pendências (`APAC_REVIEW_*`)            |
| `OFICIOS`      | Documentos            | `DOCUMENT_*`                                                   |
| `ALMOXARIFADO` | Almoxarifado          | `ITEM_*` (o estoque do laboratório fica em `LABORATORIO`)      |
| `VACINACAO`    | Vacinação infantil    | `VACCINATION_*`                                                |
| `LABORATORIO`  | Laboratório           | `LAB_*`                                                        |
| `PRONTUARIO`   | Prontuário            | `PRONTUARIO_*`                                                 |
| `ASSISTENTE`   | Assistente            | `ASSISTANT_*`                                                  |
| `SUPORTE`      | Suporte da plataforma | `PLATFORM_*`, inclusive ACS e unidades cadastrados pelo painel |

## O que o front faz

Em `src/lib/activity.ts` os módulos são os mesmos que o front já usa, em maiúsculas. O único novo é `cadastros`.

1. Seletor ou abas por módulo, enviando `area`. A API decide quais ações entram em cada um.
2. Dar rótulo e frase às ações abaixo.

### 52 ações sem rótulo no front (aparecem como código)

| Ação                                | Rótulo (filtro)                      | Frase (lista)                                     |
| ----------------------------------- | ------------------------------------ | ------------------------------------------------- |
| `LAB_ORDER_NOTE_UPDATED`            | Alterou a anotação da ficha          | alterou a anotação interna de uma ficha           |
| `LAB_ORDER_EXAMS_REVISED`           | Revisou os exames da ficha           | revisou os exames de uma ficha                    |
| `LAB_ORDER_STATUS_CHANGED`          | Mudou a situação da ficha            | mudou a situação de uma ficha                     |
| `LAB_ORDER_SCHEDULED`               | Agendou coleta                       | agendou uma coleta                                |
| `LAB_ORDER_OVERBOOKED`              | Autorizou encaixe                    | autorizou um encaixe na agenda                    |
| `LAB_SLOT_CREATED`                  | Criou horário de coleta              | criou um horário de coleta                        |
| `LAB_SLOTS_CREATED`                 | Criou horários de coleta             | criou horários de coleta                          |
| `LAB_SLOT_BLOCKED`                  | Alterou o bloqueio de horário        | alterou o bloqueio de um horário de coleta        |
| `LAB_EXAM_CREATED`                  | Cadastrou exame                      | cadastrou um exame no catálogo                    |
| `LAB_EXAM_TOGGLED`                  | Ativou ou desativou exame            | ativou ou desativou um exame                      |
| `LAB_REPORT_UPLOADED`               | Iniciou o envio de laudo             | iniciou o envio de um laudo                       |
| `LAB_REPORT_CONFIRMED`              | Anexou laudo                         | anexou o PDF de um laudo                          |
| `LAB_REPORT_REJECTED`               | Devolveu laudo                       | devolveu um laudo para correção                   |
| `LAB_REPORT_CORRECTION_STARTED`     | Iniciou retificação de laudo         | iniciou a retificação de um laudo                 |
| `LAB_STOCK_CREATED`                 | Cadastrou insumo do laboratório      | cadastrou um insumo do laboratório                |
| `LAB_ASSET_CREATED`                 | Cadastrou equipamento do laboratório | cadastrou um equipamento do laboratório           |
| `LAB_ASSET_SUPPLY_LINKED`           | Vinculou insumo a equipamento        | alterou o vínculo de um insumo com um equipamento |
| `LAB_ASSET_MAINTENANCE_STARTED`     | Iniciou manutenção                   | iniciou a manutenção de um equipamento            |
| `LAB_ASSET_MAINTENANCE_FINISHED`    | Concluiu manutenção                  | concluiu a manutenção de um equipamento           |
| `PRONTUARIO_LAB_REPORT_OPENED`      | Abriu laudo no prontuário            | abriu o PDF de um laudo no prontuário             |
| `PRONTUARIO_LAB_REPORT_READ`        | Visualizou laudo                     | visualizou um laudo                               |
| `PRONTUARIO_LAB_ANALYSIS_SAVED`     | Salvou rascunho de análise           | salvou o rascunho da análise de um laudo          |
| `PRONTUARIO_LAB_ANALYSIS_CONCLUDED` | Concluiu análise de laudo            | marcou um laudo como analisado                    |
| `PRONTUARIO_LAB_MESSAGE_SENT`       | Enviou mensagem sobre laudo          | enviou uma mensagem sobre um laudo                |
| `PRONTUARIO_LAB_MESSAGES_VIEWED`    | Abriu mensagens do laudo             | abriu as mensagens de um laudo                    |
| `PRONTUARIO_EVOLUTION_CREATED`      | Criou evolução clínica               | criou uma evolução clínica                        |
| `PRONTUARIO_EVOLUTION_SAVED`        | Salvou evolução clínica              | salvou o rascunho de uma evolução clínica         |
| `PRONTUARIO_EVOLUTION_CONCLUDED`    | Concluiu evolução clínica            | concluiu uma evolução clínica                     |
| `PRONTUARIO_EVOLUTION_RECTIFIED`    | Retificou evolução clínica           | iniciou a retificação de uma evolução clínica     |
| `PRONTUARIO_EVOLUTION_VIEWED`       | Abriu evolução clínica               | abriu uma evolução clínica                        |
| `PRONTUARIO_RETURN_REQUESTED`       | Pediu retorno                        | pediu o retorno de um paciente                    |
| `PRONTUARIO_RETURN_SCHEDULED`       | Agendou retorno                      | agendou um retorno                                |
| `PRONTUARIO_RETURN_RESCHEDULED`     | Reagendou retorno                    | reagendou um retorno                              |
| `PRONTUARIO_RETURN_CANCELLED`       | Cancelou retorno                     | cancelou um retorno                               |
| `PRONTUARIO_RETURN_ATTENDANCE`      | Registrou comparecimento             | registrou o comparecimento em um retorno          |
| `PRONTUARIO_RETURN_VIEWED`          | Abriu retorno                        | abriu um retorno                                  |
| `PATIENT_VIEWED`                    | Abriu a ficha do paciente            | abriu a ficha de um paciente                      |
| `PATIENT_UPDATED`                   | Editou paciente                      | editou o cadastro de um paciente                  |
| `APAC_REVIEW_FORWARDED`             | Devolveu APAC com pendência          | enviou uma pendência de APAC ao médico            |
| `APAC_REVIEW_REQUESTED_MORE`        | Pediu complemento da pendência       | pediu complemento de uma pendência de APAC        |
| `APAC_REVIEW_CONCLUDED`             | Conferiu pendência de APAC           | conferiu a resposta de uma pendência de APAC      |
| `APAC_REVIEW_VIEWED`                | Abriu pendência de APAC              | abriu uma pendência de APAC                       |
| `APAC_REVIEW_READ`                  | Leu pendência de APAC                | leu uma pendência de APAC                         |
| `APAC_REVIEW_DRAFT_SAVED`           | Salvou rascunho de resposta          | salvou o rascunho da resposta a uma pendência     |
| `APAC_REVIEW_RESPONDED`             | Respondeu pendência de APAC          | respondeu uma pendência de APAC                   |
| `APAC_REVIEW_ATTACHMENT_CONFIRMED`  | Anexou arquivo à pendência           | anexou um arquivo a uma pendência de APAC         |
| `APAC_REVIEW_ATTACHMENT_OPENED`     | Abriu anexo de pendência             | abriu um anexo de pendência de APAC               |
| `HEALTH_AGENT_CREATED`              | Cadastrou ACS                        | cadastrou o ACS <details.name>                    |
| `HEALTH_AGENT_UPDATED`              | Alterou ACS                          | alterou o ACS <details.name>                      |
| `HEALTH_AGENT_DELETED`              | Excluiu ACS                          | excluiu o ACS <details.name>                      |
| `PLATFORM_HEALTH_UNIT_CREATED`      | Cadastrou unidade de saúde           | cadastrou uma unidade de saúde                    |
| `PLATFORM_HEALTH_UNIT_UPDATED`      | Alterou unidade de saúde             | alterou uma unidade de saúde                      |

### 11 ações com rótulo, mas sem frase (o filtro mostra o nome; a lista mostra o código)

Falta o `case` em `describeActivity`.

| Ação                                | Frase (lista)                         |
| ----------------------------------- | ------------------------------------- |
| `LAB_ORDER_CREATED`                 | cadastrou uma ficha de exames         |
| `LAB_ORDER_VIEWED`                  | abriu uma ficha de exames             |
| `LAB_ORDER_ADDRESS_UPDATED`         | alterou o endereço de uma ficha       |
| `LAB_REPORT_VIEWED`                 | abriu o PDF de um laudo               |
| `LAB_REPORT_RELEASED`               | liberou um laudo                      |
| `LAB_STOCK_UPDATED`                 | editou um insumo do laboratório       |
| `LAB_STOCK_MOVEMENT`                | movimentou o estoque do laboratório   |
| `LAB_STOCK_DELETED`                 | excluiu um insumo do laboratório      |
| `LAB_ASSET_UPDATED`                 | editou um equipamento do laboratório  |
| `LAB_ASSET_DELETED`                 | excluiu um equipamento do laboratório |
| `PRONTUARIO_RETURN_ADDRESS_UPDATED` | alterou o local de um retorno         |
