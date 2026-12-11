# Chamado: "Algo deu errado" ao cadastrar/excluir APAC (Google Tradutor do Chrome)

- **Aberto em:** 2026-11-24
- **Aberto por:** São José dos Ramos (usuários da secretaria)
- **Severidade:** alta, porque a ação é gravada mas a tela quebra. No cadastro com anexo, o PDF se perde.
- **Ambiente:** produção, `https://saojosedosramos.pb.icosaude.com.br`, Chrome no Windows do cliente
- **Lado:** só frontend, sem mudança na API

## Sintoma

- Ao cadastrar uma APAC, com ou sem PDF, aparece a tela "Algo deu errado" (`RouteErrorBoundary`). A APAC
  não aparece na hora, mas está lá depois do F5. Quando havia PDF anexado, a APAC fica **sem o PDF**.
- Excluir APAC também mostra o erro, mas a exclusão acontece.
- Na máquina do time não reproduzia.

Console do cliente:

```
NotFoundError: Failed to execute 'insertBefore' on 'Node': The node before which the new node is to be
inserted is not a child of this node.
React Router caught the following error during render NotFoundError: ...
```

A aba Rede mostrava várias requisições `translateHtml` (iniciador `VM…`): era o **Google Tradutor do
Chrome** traduzindo a página.

## Causa

O `index.html` declarava `<html lang="en">`. O Chrome do cliente tomava a página por inglês e a traduzia
(automaticamente) para português. O Tradutor substitui os nós de texto do DOM por `<font>`. Quando o React vai
inserir ou remover elementos (fechar o painel, mostrar o toast, atualizar a tabela depois da mutação), o nó de
referência já não é filho do pai esperado, e `insertBefore`/`removeChild` lançam `NotFoundError`. É um problema
conhecido do React com tradutores e extensões que mexem no DOM.

A requisição já tinha ido para a API, por isso a APAC era criada ou excluída mesmo assim. O PDF se perdia porque
o envio (`PUT` no R2 + `confirm`) fica no callback do `mutate` em `ApacFormSheet`: com a rota trocada pela tela de
erro, o componente desmonta e o TanStack Query não chama esses callbacks.

Na máquina do time não acontecia porque o tradutor não estava ativo para a página.

## Correção

`index.html`: `<html lang="pt-BR" translate="no" class="notranslate">` + `<meta name="google" content="notranslate">`.
Com isso o Chrome deixa de oferecer ou aplicar a tradução. O `ThemeProvider` só mexe em `classList` (`light`/`dark`),
então a classe `notranslate` se mantém.

## Para o cliente

Depois do deploy, **recarregar a página** (Ctrl+F5). Se a tradução continuar ativa na aba, clicar no ícone de
tradução na barra de endereço → "Mostrar original" e "Nunca traduzir este site".

## Prevenção

- Não remover `lang="pt-BR"`/`translate="no"`/`notranslate` do `index.html`.
- Sintoma típico para reconhecer da próxima vez: `NotFoundError` em `insertBefore`/`removeChild` só na máquina
  de um usuário. Antes de qualquer coisa, procure `translateHtml` na aba Rede ou uma extensão que altere a página.
