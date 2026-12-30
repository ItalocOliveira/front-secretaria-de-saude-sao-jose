# Pedido ao backend: revisar o FAQ e o contexto do assistente

- **Data:** 30/12/2026
- **Motivo:** o comunicado [2026-12-30-faq-do-assistente](att-backend/2026-12-30-faq-do-assistente.md) pede aviso quando uma tela mudar.
- **Arquivos:** `api/docs/faq-icos.md` e `api/docs/contexto-rag-icos.md`. Publicar depois do front.

## Trechos que ficam errados

| Onde                                                  | Hoje                                | Sugestão                                                                                                         |
| ----------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| FAQ, id 118 (cadastrar ACS)                           | "Unidade nova é pedida ao suporte." | "Unidade nova se cadastra em **Gerenciamento → Atalhos → \"Unidades de saúde\" → \"Nova unidade\"**."            |
| Contexto, ficha do laboratório ("Médico solicitante") | **"Outro (digitar o nome)"**        | **"Outro (escolher na lista)"**: o **Nome do solicitante** é uma lista com quem pode criar ficha; não se digita. |

## Telas novas sem pergunta no FAQ

- **Cadastrar unidade de saúde:** Gerenciamento → Atalhos → "Unidades de saúde" → "Nova unidade". Para quem tem acesso total. Não há exclusão: desative pelo lápis, desmarcando "Ativa".
- **Cadastrar paciente:** "Novo paciente" (atalho no Gerenciamento; na recepção e no laboratório, item do menu lateral). Pede CPF ou CNS e o nome completo; telefone, nascimento e município são opcionais. Documento que já tem ficha é recusado: corrija pela "Ficha do paciente".
