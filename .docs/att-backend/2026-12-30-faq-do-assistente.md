# FAQ do assistente: 19 perguntas novas e respostas revisadas

- **Data:** 30/12/2026
- **API:** branch `docs/assistente-faq-30-12` (`GET /assistant/faq` e base do chat)
- **Compatibilidade:** só conteúdo. Rota, formato da resposta, cargos e erros não mudaram.

## O que o front precisa fazer

**Nada é obrigatório.** A tela da Dona Iquinha monta as categorias com o que a API devolve, então as perguntas novas aparecem sozinhas depois do
deploy da API. Quem estiver com o ICOS aberto precisa recarregar a página, porque o FAQ fica em cache (`staleTime: Infinity`).

Vale conferir na tela, depois do deploy:

- [ ] A lista mostra 17 categorias, com as cinco novas no fim.
- [ ] As respostas novas renderizam bem (negrito e listas numeradas).
- [ ] A busca acha as novas, por exemplo "senha", "retorno" e "pendência". Ela mostra no máximo 20 resultados (`SEARCH_RESULT_LIMIT`).

O FAQ do modo de teste (`SANDBOX_FAQ`) é próprio do front e não muda.

## Formato (o mesmo de antes)

```json
{
  "data": [
    {
      "id": 101,
      "category": "Meu perfil",
      "question": "Como troco a minha senha?",
      "variations": ["mudar senha", "alterar minha senha"],
      "answer": "**Menu do usuário → \"Meu perfil\"**: informe a senha atual e a nova (mínimo 8 caracteres) e clique em **\"Trocar senha\"**. Os outros dispositivos conectados são desconectados. Se esqueceu a atual, fale com o suporte."
    }
  ]
}
```

```ts
type FaqItem = {
  id: number
  category: string
  question: string
  variations: string[]
  answer: string
}
```

## Perguntas novas (101 a 119)

| Categoria          | id        | Perguntas                                                                               |
| ------------------ | --------- | --------------------------------------------------------------------------------------- |
| Meu perfil         | 101 a 104 | senha, foto, nome, minha atividade                                                      |
| Prontuário         | 105 a 111 | laudos do médico, análise, evolução e correção, PDF, dúvida ao laboratório, quem acessa |
| Pendências de APAC | 112 a 114 | devolver ao médico, responder, ver a resposta                                           |
| Retornos           | 115 e 116 | pedir e agendar                                                                         |
| Paciente e ACS     | 117 a 119 | corrigir dados, cadastrar ACS, nome sem acento                                          |

O total passou de 100 para **119**. Os ids de 1 a 100 não mudaram e nenhuma pergunta foi removida.

## Perguntas renomeadas

| id  | Agora                                |
| --- | ------------------------------------ |
| 17  | Por que não vejo Vacinação infantil? |
| 32  | Como acho as APACs pendentes?        |
| 92  | Quem pode usar o Laboratório?        |

## Respostas revisadas

Ids 3, 12, 15, 16, 21, 25, 32, 33, 37, 38, 41, 45, 70, 72, 73, 75, 76, 84, 91, 92, 93, 94, 95, 98 e 99.

As que corrigem informação errada:

- CPF, CNS e data de nascimento podem ser corrigidos pela ficha do paciente.
- O CPF é obrigatório no laboratório.
- Cada usuário troca a própria senha em "Meu perfil".

## Se uma tela mudar

A base descreve as telas do front `main` de 30/12/2026. Mudou nome de menu, botão ou fluxo, avise para revisar `api/docs/faq-icos.md` e
`api/docs/contexto-rag-icos.md`. A cópia em `front/.docs/rag/` ficou antiga: a API lê só os arquivos de `api/docs/`.
