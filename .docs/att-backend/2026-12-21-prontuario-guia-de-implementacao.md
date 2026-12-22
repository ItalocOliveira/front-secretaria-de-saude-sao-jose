# Prontuário: guia de implementação no front (comece por aqui)

Reúne o que a API ganhou na branch `feat/prontuario-medico` (issue #98). Os detalhes de rotas, erros e tipos TS estão nos três
contratos desta pasta:

1. `2026-12-21-prontuario-laudos-do-medico.md` — fila de laudos, primeira leitura e análise
2. `2026-12-21-prontuario-evolucao-clinica.md` — evolução clínica
3. `2026-12-21-prontuario-pendencias-apac.md` — pendências de APAC entre Regulação e médico

## Regra principal: só o `TESTER` vê

Por enquanto **todas** as telas, menus, botões e avatares novos aparecem **só quando `role === "TESTER"`** (de `GET /auth/me`).
Qualquer outro cargo, inclusive `DEV` e `MEDICO`, recebe `403` nas rotas novas. Não deixe item de menu escondido só por CSS nem
faça chamada às rotas novas para outros cargos. Vale dos dois lados: médico **e** Regulação.

Sugestão: uma única função no front (ex.: `canUseProntuario(role)`), para a liberação ser uma troca em um lugar só.

## Telas, na ordem sugerida

| #   | Tela                                                        | Rotas principais                                               | Contrato |
| --- | ----------------------------------------------------------- | -------------------------------------------------------------- | -------- |
| 1   | Prontuário → Exames: fila, filtros e contadores             | `GET /prontuario/lab-reports`                                  | 1        |
| 2   | Visualizar laudo (abrir → prévia → registrar leitura)       | `POST .../open`, `POST .../loaded`                             | 1        |
| 3   | Avaliação do laudo: rascunho e "Marcar como analisado"      | `GET .../:id/analysis`, `POST .../analysis/draft` e `conclude` | 1        |
| 4   | Laboratório: avatar do médico (visualizado / analisado)     | `POST /laboratory/reports/list` (campos novos)                 | 1        |
| 5   | Evolução clínica: criar, concluir, retificar, histórico     | `/prontuario/evolutions`                                       | 2        |
| 6   | APAC: "Encaminhar ao médico", fila de pendências, histórico | `/apacs/:id/reviews`, `/apac-reviews`                          | 3        |
| 7   | Prontuário → Pendências de APACs: responder e reenviar      | `/prontuario/apac-reviews`                                     | 3        |

## Mudanças em rotas que já existem

- **`GET /laboratory/doctors`** (lista do "médico solicitante"): quando quem chama é `TESTER`, a lista traz também os usuários
  `TESTER`; para os demais cargos nada muda. O `POST /laboratory/orders` segue a mesma regra (`409 "Solicitante indisponível
neste município."` se não for permitido). **O front não precisa mudar nada** aqui.
- **`POST /laboratory/reports/list`**: cada laudo ganha `requester_read_at`, `requester_read_name` e `requester_analyzed_at`.
  **Mostre o avatar só para `TESTER`**: como os médicos ainda não têm acesso, para os outros cargos pareceria que ninguém leu.

## Como testar (o `TESTER` faz o papel do médico)

O `TESTER` é criado pelo painel admin ou pelo cadastro de usuários. Um mesmo tester pode fazer os dois lados.

**Laudos e evolução**

1. Logado como `TESTER`, crie a ficha no laboratório escolhendo um **tester** como médico solicitante.
2. Envie e confirme o PDF do laudo.
3. **A liberação precisa de um `BIOQUIMICO`, `BIOMEDICO` ou `COORDENADOR_LABORATORIO`**: o `TESTER` não libera laudo.
4. De volta ao tester solicitante: o laudo aparece em Prontuário → Exames; abra, analise e crie a evolução do paciente
   (`patient.id` vem na fila).

Sem uma ficha em que ele seja o solicitante, o tester vê fila vazia e `404 "Paciente não encontrado."` na evolução. É o esperado.

**Pendências de APAC**

1. Numa APAC, "Encaminhar ao médico". O `doctorId` precisa ser de um **tester**: nesta fase, um `MEDICO` responde
   `404 "Médico não encontrado."`. Monte o seletor com `GET /laboratory/doctors` e mostre como opção válida os testers.
2. O `GET /laboratory/doctors` não informa o cargo, e um tester recebe médicos e testers juntos. Para testar, escolha a conta
   de teste pelo nome.
3. Logado como o tester designado: Prontuário → Pendências de APACs → exibir → `read` → rascunho → reenviar.
4. De volta à Regulação (mesmo ou outro tester): conferir ou pedir novo complemento.

## Cuidados

- Chame `loaded` (laudo) e `read` (pendência) **só depois de o conteúdo aparecer na tela**.
- Análise concluída, evolução concluída e resposta reenviada são **somente leitura**. Nenhuma tela tem "excluir".
- Trate `404` como "não encontrado ou sem acesso" e mostre a `message` nos `4xx`.
- Não guarde texto clínico em `localStorage`, URL ou log do navegador.

## Fora desta entrega

Esclarecimento do laudo com o laboratório, "Meus pacientes" e busca de paciente, linha do tempo unificada, retornos, vacinas,
documentos e assinatura, catálogo CID (o campo é texto livre) e edição de campos da APAC pelo médico.

## Disponibilidade

As rotas só funcionam depois do deploy da API **e** das cinco migrations em produção (`20261221120000`, `140000`, `150000`,
`160000`, `170000`). Até lá, teste contra a API local apontando para o banco de desenvolvimento.
