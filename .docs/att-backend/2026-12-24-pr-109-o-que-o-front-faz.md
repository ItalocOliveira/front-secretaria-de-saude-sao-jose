# PR 109 da API aberto: o que o front precisa fazer

Backend → front · 24/12/2026 · <https://github.com/ItalocOliveira/secretaria-de-saude-sao-jose/pull/109>
(branch `feat/endereco-ficha-e-retorno` → `main`). **Ainda não publicado.**

## O que vem no PR

| Assunto                                  | Aviso com o contrato                              |
| ---------------------------------------- | ------------------------------------------------- |
| Endereço na ficha e no retorno (+edição) | `2026-12-24-endereco-ficha-e-retorno-resposta.md` |
| Nomes sem acento                         | `2026-12-23-nomes-sem-acento.md`                  |
| APAC: filtro por procedimento            | `2026-12-23-apac-filtro-por-procedimento.md`      |
| Vacinação: filtro por idade              | `2026-12-23-vacinacao-filtro-por-idade.md`        |

Onde os avisos citam outra branch, vale este PR.

## Endereço: pendências no front

- [ ] `RETURN_MAX_ADDRESS` é 120 para todos os campos. Use os limites da ficha: rua 130, número 20, bairro 80, cidade 80,
      referência 150. Hoje um número com mais de 20 caracteres ou um bairro com mais de 80 receberia `400`.
- [ ] Formulário de edição do endereço: `PATCH /laboratory/orders/:id/address`, `PATCH /prontuario/returns/:id/address` e
      `PATCH /returns/:id/address` (no retorno, envie a `version`).
- [ ] Rótulos: `LOCAL_ALTERADO` (histórico do retorno), `ENDERECO_ALTERADO` (histórico da ficha),
      `LAB_ORDER_ADDRESS_UPDATED` e `PRONTUARIO_RETURN_ADDRESS_UPDATED` (registro de atividade).
- [ ] Modo de teste, se continuar: cobrir as rotas novas.

## Publicação

O `GET /apacs` deixa de filtrar por município (o parâmetro é ignorado, sem erro): publique o front sem o seletor antigo
junto com a API.
