# Prontuário: evolução clínica do médico

- **Estado:** implementado na API (migration `20261221160000_clinical_evolutions`, **aditiva**: só tabela nova; aplique em
  produção **antes** do deploy). Issue #98.
- **Compatibilidade:** aditivo. Rotas novas em `/prontuario/evolutions`; a fila de laudos (`GET /prontuario/lab-reports`) ganha
  `patient.id` em cada linha, para o médico abrir a evolução do paciente.
- **Quem acessa:** **em fase de teste, só `TESTER`** (`PRONTUARIO_EVOLUTION_ROLES`); os demais recebem `403`. Na liberação entram
  `MEDICO` e `DEV`. O autor vem **sempre do token** e **cada usuário só enxerga as próprias evoluções**. Chaves extras no corpo
  (`author_id`, `concluded_at`, `retention_until`...) são descartadas.
- **Regra de acesso provisória (confirmação externa pendente):** para criar ou listar as evoluções de um paciente, o médico
  precisa ter **pedido exame dele** (existe pedido do laboratório com ele como solicitante). Sem isso, `404 "Paciente não
encontrado."` (igual ao paciente inexistente, para não revelar quem existe). É a regra mais restrita possível e **não** é a
  regra de vínculo assistencial definitiva, que a Secretaria ainda vai definir (`docs/PENDENCIAS.md`); quando vier, só muda a
  checagem de acesso, não as rotas. Não existe ainda "Meus pacientes" nem busca de paciente.
- **Erros:** `{ statusCode, error, message }`; mostre a `message`. Evolução de outro médico ou inexistente → `404`.

## Resumo

| Rota                                       | O que faz                                                 |
| ------------------------------------------ | --------------------------------------------------------- |
| `POST /prontuario/evolutions`              | Cria a evolução como **rascunho**                         |
| `GET /prontuario/evolutions`               | Linha do tempo do paciente (só metadados, sem texto)      |
| `GET /prontuario/evolutions/:id`           | Abre a evolução com o texto (grava registro de atividade) |
| `POST /prontuario/evolutions/:id/draft`    | Edita o rascunho                                          |
| `POST /prontuario/evolutions/:id/conclude` | Conclui (depois disso não muda mais)                      |
| `POST /prontuario/evolutions/:id/rectify`  | Retifica: cria a **versão seguinte** em rascunho          |

**Não existe `DELETE`**: evolução nunca é apagada. Erro se corrige por retificação.

## Campos

Todos opcionais (`null` ou em branco limpa o campo no rascunho; o que **não** vier no corpo é mantido). Texto até 4000
caracteres (`cid` até 200). Vão cifrados no banco.

| Campo        | O que é                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------- |
| `reason`     | Motivo da consulta / queixa                                                              |
| `assessment` | Hipótese diagnóstica / avaliação                                                         |
| `plan`       | Conduta                                                                                  |
| `cid`        | CID(s) em texto livre. **Ainda sem validação**: o catálogo CID oficial não foi carregado |
| `occurredAt` | Dia do atendimento, `YYYY-MM-DD` (padrão: agora). Não pode ser futuro                    |

Para **concluir** é preciso ao menos um dos quatro campos de texto preenchido.

## Criar: `POST /prontuario/evolutions`

```json
{
  "patientId": "uuid-do-paciente",
  "reason": "Dor torácica.",
  "assessment": "Angina estável.",
  "occurredAt": "2026-12-21"
}
```

Resposta (o texto volta, o autor é só quem criou):

```json
{
  "id": "uuid",
  "patientId": "uuid-do-paciente",
  "version": 1,
  "replacesId": null,
  "status": "RASCUNHO",
  "occurredAt": "2026-12-21T03:00:00.000Z",
  "authorName": "Nome do médico na hora da criação",
  "createdAt": "...",
  "updatedAt": "...",
  "concludedAt": null,
  "supersededAt": null,
  "retentionUntil": "2046-12-21T...",
  "hasContent": true,
  "reason": "Dor torácica.",
  "assessment": "Angina estável.",
  "plan": null,
  "cid": null,
  "correctionReason": null
}
```

`status`: `RASCUNHO` (ainda não concluída) | `CONCLUIDA` (vigente) | `SUBSTITUIDA` (existe versão mais nova concluída).
`retentionUntil` é o fim do **prazo mínimo de guarda** (padrão provisório de 20 anos, configurável; o município ainda vai
confirmar). Nada é apagado automaticamente.

## Editar e concluir

- `POST /prontuario/evolutions/:id/draft` com qualquer subconjunto dos campos. Resposta **sem** o texto (`status`, datas,
  `hasContent`). Pode ser chamado quantas vezes quiser até concluir.
- `POST /prontuario/evolutions/:id/conclude` (sem corpo). Resposta no mesmo formato, `status: "CONCLUIDA"`.
- **Depois de concluída nunca mais muda**: editar ou concluir de novo → `409 "Esta evolução já foi concluída e não pode mais ser
alterada. Use a retificação."`. Duas conclusões ao mesmo tempo: uma vence, a outra recebe `409`.
- Concluir sem nenhum campo preenchido → `400`. Se o texto mudou entre ler e concluir → `409 "A evolução mudou. Reabra para
conferir."`.

## Retificar: `POST /prontuario/evolutions/:id/rectify`

Corpo: `{ "reason": "Justificativa da correção" }` (obrigatória, até 1000 caracteres). Cria a **versão seguinte em rascunho**
(`version + 1`, `replacesId` = a versão corrigida), **copiando o conteúdo** da versão atual, com a justificativa em
`correctionReason`. O médico edita o rascunho e conclui.

- A versão antiga **continua vigente até a nova ser concluída**; só então vira `SUBSTITUIDA`. O texto dela fica intacto.
- Só se retifica evolução **concluída e vigente**; uma retificação aberta por vez (`409` nos outros casos).
- Retificar não apaga nada: o histórico é a lista de versões.

## Linha do tempo: `GET /prontuario/evolutions`

Query: `patientId` (obrigatório), `history` (`true` inclui as versões `SUBSTITUIDA`; padrão `false`), `page` (1), `pageSize` (50,
máx. 100). Devolve `{ data, pagination }` com o mesmo objeto de cima **sem** os campos de texto (`reason`, `assessment`,
`plan`, `cid`, `correctionReason`) — use `hasContent` e abra a evolução para ler. Ordem: atendimento mais recente primeiro. O
próprio rascunho do médico aparece na lista. Listar não grava registro de atividade.

## Registro de atividade

`PRONTUARIO_EVOLUTION_CREATED | SAVED | CONCLUDED | RECTIFIED | VIEWED`. Abrir a evolução (`GET /:id`) é leitura de dado de saúde
e fica registrada. `details` leva **só a versão** (e a evolução substituída): nunca texto, paciente nem CID.

## Tipos TS

```ts
type EvolutionStatus = "RASCUNHO" | "CONCLUIDA" | "SUBSTITUIDA"
interface EvolutionSummary {
  id: string
  patientId: string
  version: number
  replacesId: string | null
  status: EvolutionStatus
  occurredAt: string
  authorName: string
  createdAt: string
  updatedAt: string
  concludedAt: string | null
  supersededAt: string | null
  retentionUntil: string
  hasContent: boolean
}
interface Evolution extends EvolutionSummary {
  reason: string | null
  assessment: string | null
  plan: string | null
  cid: string | null
  correctionReason: string | null
}
```

## O que o front faz

- Na tela do laudo (ou do paciente), "Nova evolução" → `POST /evolutions` com `patientId` (vem de `patient.id` da fila de laudos).
- Autosave opcional do rascunho em `.../draft`; botão "Concluir" só com algum campo preenchido; concluída vira só leitura.
- "Retificar" abre um diálogo de justificativa e leva ao rascunho da nova versão. Mostrar o histórico de versões com `history=true`.
- Tratar `404` como "paciente não encontrado ou sem acesso" (a regra de vínculo definitiva ainda não existe).
