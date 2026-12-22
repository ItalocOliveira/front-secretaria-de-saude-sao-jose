# O que mudar no front: códigos de APAC e de ficha, e esclarecimento do laudo

Resumo das mudanças da API já mergeadas (PRs 104, 105 e 106). Os detalhes estão nos três contratos desta pasta:
`2026-12-22-codigo-protocolo-apac.md`, `2026-12-22-codigo-da-ficha-do-laboratorio.md` e
`2026-12-22-prontuario-esclarecimento-do-laudo.md`. Nada foi removido nem mudou de tipo nas respostas: o front atual
continua funcionando, só não mostra os códigos.

## Situação em produção

- APACs: as 490 existentes já têm `protocol_code` (`APAC26-4821-K`); as novas nascem com ele.
- Fichas: não havia nenhuma cadastrada; as novas nascem com `code` (`LAB26-4821-K`).

## Regra de exibição

Mostrar o código; só se vier vazio (`null`/ausente), o número antigo. Sem "nº" ou "#" antes do código.

## Onde mexer (linhas aproximadas)

| Arquivo                                                                                                               | Mudança                                                                                               |
| --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `src/api/apacs.ts` (`ApacDto`)                                                                                        | `protocol_code?: string`; levar até a lista e o detalhe das APACs, que hoje não mostram número nenhum |
| `src/api/notifications.ts`, `components/layout/notifications-menu.tsx:165`                                            | `protocol_code: string \| null`; hoje mostra `#{protocol_number}`                                     |
| `src/api/prontuario.ts:169`, `pages/apac-reviews-page.tsx:42`, `components/prontuario/doctor-reviews-tab.tsx:190,222` | `protocolCode: string \| null`; hoje mostra `protocol`                                                |
| `src/api/laboratory.ts:70,116,222`                                                                                    | `code: string \| null` nas listas; `code` na resposta de criar ficha                                  |
| `components/laboratory/orders-tab.tsx:355`, `agenda-tab.tsx:378`, `order-details-dialog.tsx:329`                      | mostrar `code`                                                                                        |
| `src/api/prontuario.ts:38`, `components/prontuario/exams-tab.tsx:155`, `report-dialog.tsx:177`                        | `orderCode: string \| null`                                                                           |
| `src/api/report-messages.ts:40`, `components/laboratory/report-questions-card.tsx:55,88`                              | `orderCode: string \| null`                                                                           |

Também atualizar os sandboxes (`src/lib/*-sandbox.ts`) e a ficha impressa, se houver.

## Buscas e filtros

- `components/prontuario/exams-tab.tsx` (campo "Número da ficha"): aceitar texto (código ou número antigo); rótulo
  "Ficha (código ou número)". O parâmetro continua sendo `order`. Texto fora desses dois formatos responde `400`:
  só envie quando for um número ou um código completo.
- Filtro `protocol` das pendências da Regulação: mesma regra.
- `components/laboratory/orders-tab.tsx:216`: placeholder "Nome do paciente ou código da ficha". A busca já aceita.
- Lista de APACs: o campo de busca atual já encontra pelo código (com ou sem hífen) e pelo número antigo.

## Esclarecimento do laudo

Siga o contrato próprio. A fila do médico traz `unreadMessages`. Só o `TESTER` acessa por enquanto.
