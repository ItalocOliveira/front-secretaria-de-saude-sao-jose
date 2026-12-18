# Números sequenciais por município (protocolo da APAC e do item, ficha e insumo do laboratório)

- **Branch da API:** `codex/novos-modulos-icos`
- **Migration:** `20261217150000_contadores_por_municipio` (**não aditiva**: renumera os registros existentes e remove o `DEFAULT` das colunas; vai para produção imediatamente antes do deploy da API).
- **Compatibilidade:** o **formato** das respostas não muda (mesmos campos, mesmos tipos). Muda o **valor**: a numeração agora é por município.

## O que mudou

Antes, o número vinha de uma sequência única do banco, compartilhada por todos os municípios. Quem tinha poucos registros via saltos grandes na numeração e dava para estimar o volume dos outros municípios. Agora cada município tem a sua contagem, começando no 1:

| Campo                                      | Onde aparece                                   |
| ------------------------------------------ | ---------------------------------------------- |
| `protocol_number` da APAC                  | APACs (`/apacs`) e sino de notificações        |
| `protocol_number` do item                  | Almoxarifado (`/itens`) e sino de notificações |
| `number` da ficha do laboratório           | `/laboratory/*` (ficha, busca, lista)          |
| `protocol_number` do insumo do laboratório | `/laboratory/stock`                            |

O protocolo dos documentos já era por município, tipo e ano e **não muda**.

## Renumeração dos registros existentes

Na migration, os registros que já existem foram **renumerados de 1 a N em cada município**, mantendo a ordem relativa. Consequências:

- Números de APAC, item ou ficha que alguém tenha anotado **fora do sistema** (papel, planilha, mensagem) podem ter mudado, porque as falhas da sequência antiga (registros excluídos) foram compactadas e os registros de outros municípios deixaram de ocupar números.
- O `id` (UUID) **não muda**: qualquer link ou referência por `id` continua valendo.

## O que o front precisa fazer

Nada no código: os campos e tipos são os mesmos. Evite cachear ou guardar o número como identificador (ele é único **só dentro do município**; use o `id` para identificar). Se houver tela que exiba o número, ele passa a ser pequeno e sequencial.
