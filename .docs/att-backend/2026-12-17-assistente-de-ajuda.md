# Assistente de ajuda (Dona Cogu): FAQ pronto e chat

- **Branch da API:** `feat/vacinacao-acesso-dev` (mudança ainda não commitada)
- **Migration:** nenhuma.
- **Compatibilidade:** aditivo. Duas rotas novas; nada existente muda.
- **Variável nova no Render:** `OPENAI_API_KEY` (e, opcionalmente, `OPENAI_MODEL`). Sem a chave o chat responde `503` e o FAQ continua funcionando.
- **Contrato completo da API:** `api/docs/CONTRATO_ASSISTENTE.md`.

## O que é

Assistente que tira dúvidas sobre **como usar o ICOS** (telas, regras e cargos). Ele **não acessa dado nem endpoint nenhum**:
só conhece o texto de `contexto-rag-icos.md`. Não consegue dizer "sua APAC está pendente"; diz **onde** olhar na tela.

Há **dois caminhos**, e o front deve **oferecer o primeiro primeiro**:

1. **FAQ pronto** (`GET /assistant/faq`): 100 perguntas e respostas fixas, sem LLM, sem custo, sem risco de privacidade.
2. **Chat em texto livre** (`POST /assistant/chat`): vai a um LLM externo (OpenAI). É o caminho secundário.

Os dois exigem login e aceitam **todos os cargos**. O header `X-Tenant` é opcional, como nas demais rotas autenticadas.

## `GET /assistant/faq`

```json
{
  "data": [
    {
      "id": 1,
      "category": "Acesso e conta",
      "question": "Como entro no sistema?",
      "variations": ["como faço login", "onde digito meu CPF"],
      "answer": "Abra o endereço da sua prefeitura (`<municipio>.<uf>.icosaude.com.br`), digite o **CPF** ..."
    }
  ]
}
```

- `answer` é **Markdown simples**: negrito, listas numeradas e com marcadores, `código`. O front precisa renderizar (sem HTML cru).
- A resposta é igual para todos os cargos; o texto já diz quem vê o quê. Cabe cachear no front (pouco mais de 20 KB).
- `category` serve para agrupar os botões. `variations` serve para uma busca local por texto no front, sem chamar a API.
- `503` se o servidor não conseguir ler o arquivo do FAQ.

## `POST /assistant/chat`

```json
{
  "messages": [
    { "role": "user", "content": "Por que não vejo o Almoxarifado?" },
    { "role": "assistant", "content": "...resposta anterior..." },
    { "role": "user", "content": "E como peço acesso?" }
  ]
}
```

Resposta `200`:

```json
{ "answer": "Você não vê o Almoxarifado porque o cargo Recepcionista ..." }
```

`answer` também é Markdown simples.

- **A API não guarda a conversa.** O front reenvia o histórico a cada pergunta. Só as **6 últimas** mensagens valem, e a última precisa ser do `user`.
- O cargo vem do token/banco. **Não mande cargo, nome nem município no corpo** (o campo é rejeitado: o schema não aceita propriedades extras).
- Cada mensagem do usuário tem **no máximo 300 caracteres**. As do `assistant` que o front reenviar são cortadas em 1500.
- Tempo típico: **3 a 6 segundos**.

### Erros

| Status | Quando                                                                                      | O que o front faz                                                          |
| ------ | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `400`  | `code: "PERSONAL_DATA"`: o filtro de dados pessoais bloqueou                                | Mostrar a `message`, **manter o texto na caixa** para o usuário reescrever |
| `400`  | Corpo inválido, mensagem vazia, acima de 300 caracteres ou última mensagem não é do usuário | Mostrar a `message`                                                        |
| `401`  | Sessão expirada                                                                             | Fluxo normal de login                                                      |
| `429`  | Limite por usuário (15 a cada 10 min) ou por município (500 por dia). Header `Retry-After`  | Avisar e desabilitar o envio até passar o tempo; sugerir o FAQ             |
| `503`  | Assistente indisponível (sem chave, timeout ou erro da OpenAI)                              | "Indisponível no momento"; levar o usuário ao FAQ                          |

Formato do erro: `{ "statusCode": 400, "error": "Bad Request", "message": "..." }`, mais `"code": "PERSONAL_DATA"` no bloqueio.

## Precauções obrigatórias do front

O texto digitado no chat **sai do nosso sistema** e vai para um provedor externo **sem contrato** com ele. Por isso a proteção de
dados pessoais é responsabilidade das duas pontas. O backend filtra, mas o filtro é melhor esforço: **a tela é a primeira barreira**.

1. **FAQ primeiro.** Abrir o assistente mostrando os botões do FAQ (por categoria) e uma busca local. A caixa de texto livre deve ser o caminho secundário ("Não achou? Pergunte com suas palavras").
2. **Aviso fixo e visível** junto da caixa de texto, **sempre** (não só no primeiro uso, nem escondido em tooltip):
   > Não digite nome, CPF, CNS, telefone, data de nascimento ou dados de pacientes. Este assistente só explica como usar o sistema.
3. **Limite de 300 caracteres** na caixa (`maxLength`), com contador. Isso dificulta colar trecho de ofício, APAC ou planilha.
4. **Bloquear o colar de textos longos?** Não é obrigatório, mas se o usuário colar mais de 300 caracteres, **não truncar em silêncio**: mostrar que passou do limite.
5. **Não persistir a conversa:** nada de `localStorage`, `sessionStorage`, cookie, analytics, Sentry ou log do que o usuário digita ou do que o assistente responde. Manter só em estado de memória do componente, descartado ao fechar o painel ou ao sair do sistema.
6. **Ao receber `PERSONAL_DATA`:** exibir a `message` da API **e não reenviar** aquela mensagem. Manter o texto na caixa para edição, e **remover do histórico** que o front guarda em memória a mensagem bloqueada (ela não chegou ao modelo e não deve ser reenviada).
7. **Mandar só o necessário:** o corpo é `{ messages: [{ role, content }] }`. Nada de id, nome, município ou cargo. Reenviar no máximo as 6 últimas mensagens.
8. **Não incluir contexto automático da tela** (nome do paciente aberto, filtros, linha selecionada) na pergunta. O assistente não precisa disso e seria dado pessoal saindo sem o usuário digitar.
9. **Renderizar o Markdown com segurança** (sem `dangerouslySetInnerHTML` sobre texto bruto; use um renderizador que escape HTML). A resposta vem de um LLM e deve ser tratada como texto não confiável.
10. **Links e e-mails da resposta:** não abrir automaticamente. O suporte aparece como texto (e-mail e WhatsApp), igual ao menu lateral.
11. **Rate limit:** desabilitar o botão enquanto uma pergunta está em andamento (uma por vez), e respeitar o `Retry-After` no `429`.
12. **Texto de apoio sugerido** (política de privacidade ou "Sobre o assistente"): "As perguntas digitadas são processadas por um provedor externo de IA para gerar a resposta. Elas não são gravadas pelo ICOS. Não informe dados pessoais."

### O que o filtro do backend bloqueia (para o front não se surpreender)

- 7 ou mais dígitos, mesmo separados por espaço, ponto, hífen, barra ou parênteses (CPF, CNS, RG, telefone, CEP e **número de protocolo**). Uma pergunta do tipo "o protocolo 02202700001 não aparece" será bloqueada: é de propósito.
- E-mail; data completa (`05/03/1990`, `1990-03-05`, `5 de março de 1990`). Datas sem ano (`01/12 a 10/12`) passam.
- Nome de pessoa e endereço por heurística (palavra desconhecida depois de "paciente", "criança", "mãe", "rua", "bairro"..., ou duas palavras com inicial maiúscula fora do vocabulário do sistema).

Pode haver **falso positivo** (a pergunta é legítima e foi bloqueada). Isso é aceito: o usuário reescreve. A `message` já diz o que fazer.

### O que o filtro NÃO garante

Nome em minúsculas sem pista, nome solto e condição de saúde em texto livre podem passar. Por isso o aviso na tela e o FAQ como caminho principal são necessários.

## Registro de atividade

Mensagem bloqueada grava `ASSISTANT_MESSAGE_BLOCKED` no registro de atividade do município, com **só as categorias** em
`details.reasons` (`NUMERO`, `EMAIL`, `DATA`, `NOME`, `ENDERECO`). O texto nunca é gravado.

Se a tela de Auditoria tem um filtro de ações com rótulos fixos, **inclua essa ação** (sugestão de rótulo: "Mensagem bloqueada no assistente", na área "Assistente"). Perguntas feitas com sucesso **não** geram registro.

## Roteiro de teste manual

1. Abrir o FAQ: lista agrupada por categoria; abrir uma resposta com lista numerada (ex.: id 25, "Como cadastro uma APAC?") e conferir a renderização.
2. Pergunta normal: "Por que não vejo o Almoxarifado?" com cargo Recepcionista: a resposta cita o cargo sem perguntar qual é.
3. Enviar "cpf 123.456.789-09": `400` com `PERSONAL_DATA`, texto mantido na caixa, nada novo no histórico.
4. Enviar "A paciente Maria Souza sumiu": bloqueado. Enviar "O nome do paciente aparece na tabela?": passa.
5. Fora do assunto ("receita de bolo"): o assistente recusa e volta ao ICOS.
6. Mais de 300 caracteres: a caixa impede ou mostra o erro.
7. Mais de 15 perguntas em 10 minutos: `429` com mensagem amigável.
8. Sem `OPENAI_API_KEY` no ambiente: `503`; o FAQ continua abrindo.
