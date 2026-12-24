# Nomes sem acento e sem cedilha

**Branch:** `feat/apac-ligar-pacientes`. **Mudança de valor:** a API passa a devolver os nomes sem acento. Nenhuma rota,
campo ou tipo muda.

## O que mudou

Nomes de pessoas são gravados sem acento e sem "ç" (vira "c"): pacientes (APAC, laboratório e ficha), solicitante do
pedido de laboratório, crianças e responsáveis da vacinação, profissionais da vacinação, usuários e administradores do
painel. Maiúsculas continuam como antes.

```json
{ "name": "João Gonçalves" }
```

é gravado e devolvido como (na APAC, em maiúsculas):

```json
{ "name": "JOAO GONCALVES" }
```

A busca por nome (`?search`, `q`) dessas pessoas ignora acentos e "ç" no texto digitado: `João`, `Joao` e `joão`
encontram o mesmo registro. A conferência de "nome diferente para o mesmo CPF/CNS" também ignora acentos.

Não mudam: itens, insumos, equipamentos, vacinas, ACS, procedimentos, documentos, observações e demais textos livres.

## O que o front faz

- Nada é obrigatório: pode enviar o nome como foi digitado.
- Depois de salvar, mostre o nome devolvido pela API, não o digitado.
- Se comparar ou filtrar nomes no próprio front, ignore os acentos:

```ts
const semAcento = (texto: string): string => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
```

## Registros antigos

Precisam de `npm run backfill-accents` (teste antes com `-- --dry-run`) logo depois do deploy; até lá a busca não os
acha. Não dá para desfazer: faça backup antes. Nomes copiados em históricos ficam como estavam.
