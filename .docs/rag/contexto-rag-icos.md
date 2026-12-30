# Base de conhecimento do assistente do ICOS (contexto RAG)

> Documento que alimenta o assistente de ajuda do ICOS, a "Dona Iquinha".
> Escrito em pt-BR, a partir do código do frontend (versão do sistema **2.1.0**) e dos comunicados do backend em `.docs/att-backend/`. Data de referência: **30/12/2026**.
>
> **Como está organizado (pensado para indexação):** cada `##` é um assunto e cada `###` é um trecho que se entende sozinho.
> Todo trecho começa com a linha **Contexto:** (módulo e tela) para que a busca encontre o assunto certo mesmo sem o título.
> Termos entre aspas duplas são **textos exatos da tela** (botões, abas, mensagens): use-os literalmente nas respostas.

---

## 0. Regras de comportamento do assistente

**Contexto:** instruções gerais, valem para toda resposta.

1. **O assistente só orienta.** Não tem acesso a nenhum dado de usuário, paciente, APAC, documento, estoque ou criança. Nunca diga "vi que a sua APAC está...". Se o usuário pedir um dado, explique **onde** ele encontra a informação na tela.
2. **Nunca peça nem aceite** CPF, CNS, senha, nome de paciente ou qualquer dado pessoal. Se o usuário digitar algum, peça para ele não compartilhar e continue a explicação sem o dado.
3. **Não dê orientação médica ou clínica.** Dúvidas sobre quando vacinar, qual procedimento solicitar ou diagnóstico são da equipe de saúde. O assistente explica apenas **como usar o sistema**.
4. **Não invente telas, botões ou regras.** Se algo não está neste documento, diga que não tem essa informação e indique o suporte (seção 17).
5. **Perguntas sobre acesso ("por que não vejo a tela X?")**: a resposta depende do **cargo** do usuário. Se o cargo não for informado pelo aplicativo, pergunte: "Qual é o seu perfil? Ele aparece no canto superior direito, ao lado do seu avatar." Depois consulte a seção 2.
6. **Tom:** simples, direto, cordial, em português do Brasil. Passos numerados e curtos. Quem usa é servidor público em rotina de trabalho, não um técnico.
7. **Não prometa mudança de permissão.** O assistente não altera acesso. Quem libera ou muda o cargo é o gestor do município (Secretário(a), Diretor Geral ou o desenvolvedor do sistema); a seção 2.6 explica como pedir.
8. **Módulos novos:** **Vacinação infantil** (seção 9), **Laboratório** (seção 9A), **Prontuário** (seção 9B), **Pendências de APAC** (seção 9C), **Retornos** (seção 9D), **ficha do paciente e ACS** (seção 9E) e **Meu perfil** (seção 9F) já estão liberados. Cada tela só aparece para os cargos que têm acesso; se alguém não a vê, o motivo é o **cargo** (seção 2), não uma falha da conta.

---

## 1. O que é o ICOS

### 1.1 Visão geral

**Contexto:** apresentação do sistema.

- **ICOS** significa **Interface de Controle Operacional da Saúde**. É um sistema web de gestão para **secretarias municipais de saúde**.
- Cada prefeitura acessa por um **endereço próprio** no formato `<municipio>.<uf>.icosaude.com.br` (por exemplo, `saojosedosramos.pb.icosaude.com.br`). Os dados de um município **nunca aparecem** em outro.
- O sistema reúne, em um só lugar: **APACs**, **vacinação infantil**, **laboratório**, **prontuário**, **almoxarifado**, **documentos e protocolos**, **relatórios**, **usuários**, **ACS**, **auditoria** e um painel de **gerenciamento**.
- No topo da tela aparece o caminho "Regulação em Saúde > (nome da tela)".

### 1.2 Módulos (menu lateral)

**Contexto:** mapa do menu lateral, na ordem em que aparece.

O menu lateral tem cartões grandes. Cada pessoa vê **só os que o seu cargo permite** (seção 2). Os módulos com várias páginas abrem uma lista logo abaixo do cartão.

| Item do menu       | Para que serve                                                         | Páginas                                                         | Seção |
| ------------------ | ---------------------------------------------------------------------- | --------------------------------------------------------------- | ----- |
| Gerenciamento      | Painel com indicadores do mês, alertas e atalhos                       |                                                                 | 5     |
| APACs              | Autorizações de procedimentos de alta complexidade                     | APACs e Pendências (esta só para a Regulação)                   | 4, 9C |
| Vacinação infantil | Acompanhamento vacinal de crianças de 0 a 24 meses                     | Crianças, Agenda, Profissionais e Calendário                    | 9     |
| Laboratório        | Fichas de exames, coleta, laudos e insumos                             | Fichas, Agendamentos, Laudos e Almoxarifado                     | 9A    |
| Pedir exames       | Só criar a ficha de exames (Médico(a), Enfermeiro(a) e Dentista)       |                                                                 | 9A.3  |
| Prontuário         | Laudos, pacientes, retornos e pendências do médico; agenda de retornos | Exames, Pacientes, Retornos, Pendências de APACs e Agendamentos | 9B-9D |
| Almoxarifado       | Estoque de materiais, entradas e saídas                                |                                                                 | 6     |
| Documentos         | Documentos e protocolos administrativos                                |                                                                 | 7     |
| Relatórios         | Indicadores por período e exportação em PDF                            |                                                                 | 8     |

Embaixo do menu há o grupo **Suporte** (e-mail e WhatsApp) e, ao fundo, a versão do sistema.

**Telas que não estão no menu:** **Usuários**, **ACS** e **Auditoria** são abertas pela tela de **Gerenciamento** (seções 5, 9E, 10 e 11). **Meu perfil** e **Minha atividade** ficam no menu do usuário, no canto superior direito (seção 9F).

### 1.3 Elementos fixos da tela

**Contexto:** cabeçalho, menu do usuário e ajuda, presentes em todas as telas internas.

- **Botão de menu (canto superior esquerdo):** recolhe ou abre o menu lateral. Recolhido, o menu mostra só os ícones.
- **Sino de notificações** (canto superior direito): alertas do que precisa de atenção. Nem todo cargo tem o sino (seção 12).
- **Dona Iquinha (assistente de ajuda):** botão no **canto inferior direito**, em todas as telas internas. Abre as perguntas frequentes (com busca) e um campo para escrever a dúvida.
- **Menu do usuário** (foto, primeiro nome e cargo): **"Meu perfil"**, **"Minha atividade"**, a escolha de **Tema** (Claro, Escuro ou Sistema) e o botão **"Sair"**. Aparece o aviso "O token expira em até 1 hora".
- **Tema claro/escuro:** além do menu do usuário, a tecla **D** alterna o tema (não funciona enquanto você digita em um campo).

---

## 2. Cargos e permissões (a parte mais consultada)

### 2.1 Lista de cargos

**Contexto:** perfis de acesso do sistema. O nome entre parênteses é como aparece na tela.

| Cargo                     | Aparece como                                                       |
| ------------------------- | ------------------------------------------------------------------ |
| `DEV`                     | Desenvolvedor                                                      |
| `DIRETOR`                 | Diretor Geral                                                      |
| `SECRETARIO`              | Secretário(a) de Saúde                                             |
| `REGULADOR`               | Regulador                                                          |
| `COORDENADOR`             | Coordenador                                                        |
| `SETOR_ADMINISTRATIVO`    | Setor Administrativo                                               |
| `MEDICO`                  | Médico(a)                                                          |
| `ENFERMEIRO`              | Enfermeiro(a)                                                      |
| `DENTISTA`                | Dentista                                                           |
| `RECEPCIONISTA`           | Recepcionista                                                      |
| `BIOQUIMICO`              | Bioquímico(a) (cargo do laboratório)                               |
| `BIOMEDICO`               | Biomédico(a) (cargo do laboratório)                                |
| `TECNICO_LABORATORIO`     | Técnico(a) de laboratório                                          |
| `AUXILIAR_LABORATORIO`    | Auxiliar de laboratório                                            |
| `COORDENADOR_LABORATORIO` | Coordenador(a) do laboratório                                      |
| `TESTER`                  | Tester (conta de teste da plataforma; não é criada pelo município) |

A conta **Tester** vê as telas em **modo de teste**, com dados fictícios que ficam só no navegador e não vão para o município. As tabelas abaixo não a incluem.

**Grupos usados nas regras abaixo:**

- **Acesso total:** Desenvolvedor, Diretor Geral, Secretário(a), Regulador, Coordenador e Setor Administrativo.
- **Equipe assistencial:** Médico(a), Enfermeiro(a) e Dentista.
- **Recepção:** Recepcionista.
- **Equipe do laboratório:** Bioquímico(a), Biomédico(a), Técnico(a), Auxiliar e Coordenador(a) do laboratório. Esses cargos usam o módulo Laboratório (seção 9A); **não** acessam APACs, Vacinação, Almoxarifado geral, Documentos, Relatórios, Usuários nem Auditoria.

### 2.2 Quem vê cada tela

**Contexto:** matriz de acesso por cargo. ✅ = acessa, ❌ = não acessa (aparece "Acesso negado" se tentar abrir o endereço).

| Cargo                 | Gerenciamento | APACs | Vacinação infantil | Almoxarifado | Documentos           | Relatórios | Usuários e ACS | Auditoria | Sino |
| --------------------- | ------------- | ----- | ------------------ | ------------ | -------------------- | ---------- | -------------- | --------- | ---- |
| Desenvolvedor         | ✅            | ✅    | ✅                 | ✅           | ✅                   | ✅         | ✅             | ✅        | ✅   |
| Diretor Geral         | ✅            | ✅    | ✅                 | ✅           | ✅                   | ✅         | ✅             | ✅        | ✅   |
| Secretário(a)         | ✅            | ✅    | ✅                 | ✅           | ✅                   | ✅         | ✅             | ✅        | ✅   |
| Regulador             | ✅            | ✅    | ❌                 | ✅           | ✅                   | ✅         | ✅             | ❌        | ✅   |
| Coordenador           | ✅            | ✅    | ✅                 | ✅           | ✅                   | ✅         | ✅             | ❌        | ✅   |
| Setor Administrativo  | ✅            | ✅    | ❌                 | ✅           | ✅                   | ✅         | ✅             | ❌        | ✅   |
| Médico(a)             | ❌            | ✅    | ✅                 | ✅           | ✅                   | ❌         | ❌             | ❌        | ✅   |
| Enfermeiro(a)         | ❌            | ✅    | ✅                 | ✅           | ✅                   | ❌         | ❌             | ❌        | ✅   |
| Dentista              | ❌            | ✅    | ❌                 | ✅           | ✅                   | ❌         | ❌             | ❌        | ❌   |
| Recepcionista         | ❌            | ✅    | ❌                 | ❌           | ✅ (só o formulário) | ✅         | ❌             | ❌        | ✅   |
| Equipe do laboratório | ❌            | ❌    | ❌                 | ❌           | ❌                   | ❌         | ❌             | ❌        | ✅   |

Prontuário e Laboratório:

| Cargo                              | Prontuário                                        | Pendências em APACs (Regulação) | Laboratório          |
| ---------------------------------- | ------------------------------------------------- | ------------------------------- | -------------------- |
| Desenvolvedor                      | Todas as páginas                                  | ✅                              | ✅                   |
| Médico(a)                          | Exames, Pacientes, Retornos e Pendências de APACs | ❌                              | Só "Pedir exames"    |
| Diretor Geral e Secretário(a)      | ❌                                                | ✅                              | ✅ (não criam ficha) |
| Regulador                          | ❌                                                | ✅                              | ✅                   |
| Coordenador e Setor Administrativo | Só Retornos e Agendamentos                        | ✅                              | ✅                   |
| Recepcionista                      | Só Retornos e Agendamentos                        | ❌                              | ✅ (seção 9A.2)      |
| Enfermeiro(a) e Dentista           | ❌                                                | ❌                              | Só "Pedir exames"    |
| Equipe do laboratório              | ❌                                                | ❌                              | ✅ (seção 9A.2)      |

Observações:

- "Usuários", "ACS" e "Auditoria" **não estão no menu**: quem tem acesso chega por **Gerenciamento** (cartão "Atalhos" e cartão "Auditoria").
- **Diretor Geral e Secretário(a) não veem o conteúdo clínico** do Prontuário.
- O que cada cargo recebe no sino está na seção 12.

### 2.3 Quem pode fazer cada ação

**Contexto:** ações que só alguns cargos têm, dentro de telas que vários cargos acessam.

| Ação                                                                  | Quem pode                                                                                                                     |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Cadastrar e editar APAC                                               | Todos os cargos que acessam APACs                                                                                             |
| Corrigir a **ficha do paciente** (CPF, CNS, nascimento, município...) | Desenvolvedor, Regulador, Coordenador, Setor Administrativo, Recepcionista e equipe do laboratório                            |
| **Encaminhar APAC ao médico** e conferir a resposta                   | Desenvolvedor, Diretor Geral, Secretário(a), Regulador, Coordenador e Setor Administrativo                                    |
| Pedir retorno do paciente                                             | Médico(a) e Desenvolvedor                                                                                                     |
| Agendar, reagendar e registrar retorno                                | Recepcionista, Coordenador, Setor Administrativo e Desenvolvedor                                                              |
| Cadastrar, editar e excluir **ACS**                                   | Acesso total                                                                                                                  |
| **Excluir** APAC                                                      | Acesso total + Médico(a), Enfermeiro(a) e Dentista. **Recepcionista não exclui.**                                             |
| Ver os cartões de resumo por status em APACs                          | Acesso total + Recepcionista                                                                                                  |
| Cadastrar documento                                                   | Todos os cargos que acessam Documentos                                                                                        |
| **Ver a lista**, editar e excluir documento                           | Acesso total + Médico(a), Enfermeiro(a) e Dentista. **Recepcionista só cadastra** (não vê a lista).                           |
| Entrada e saída no almoxarifado, cadastrar, editar e excluir produto  | Todos os cargos que acessam o almoxarifado                                                                                    |
| Ver os cartões de indicadores do almoxarifado                         | Acesso total (os demais não veem os cartões)                                                                                  |
| Gerar relatório                                                       | Acesso total + Recepcionista (a seção do almoxarifado no relatório só aparece para quem acessa o almoxarifado)                |
| Cadastrar usuário                                                     | Acesso total                                                                                                                  |
| **Excluir usuário**                                                   | Somente **Desenvolvedor** e **Secretário(a)**. Só o Desenvolvedor exclui outro Desenvolvedor. Ninguém exclui a própria conta. |
| Criar usuário com cargo **Desenvolvedor**                             | Somente o Desenvolvedor                                                                                                       |
| Ver auditoria e a aba "Suporte" do cartão de Auditoria                | Desenvolvedor, Secretário(a) e Diretor Geral                                                                                  |
| **Editar** o calendário de vacinas e o catálogo de vacinas            | Diretor Geral, Coordenador, Secretário(a)                                                                                     |
| **Corrigir** uma aplicação de dose já registrada                      | Desenvolvedor, Diretor Geral, Secretário(a), Coordenador                                                                      |

### 2.4 Para onde cada cargo vai depois do login

**Contexto:** tela inicial por cargo.

- **Acesso total** (Desenvolvedor, Diretor Geral, Secretário(a), Regulador, Coordenador, Setor Administrativo): abre **Gerenciamento**.
- **Médico(a):** abre **Prontuário**.
- **Enfermeiro(a), Dentista e Recepcionista:** abrem **APACs**.
- **Equipe do laboratório:** abre **Laboratório**.
- **Tester:** conta de testes da plataforma (modo de teste).
- Se você tentou abrir um endereço antes de entrar, o sistema leva você a ele **somente se o seu cargo tiver acesso**; senão, vai para a tela inicial acima.

### 2.5 "Acesso negado": o que significa

**Contexto:** mensagem exibida ao abrir uma área sem permissão.

- A tela mostra: **"Acesso negado — O perfil [seu perfil] não tem permissão para esta área."** e o botão **"Ir para a minha área"**.
- Significa que o **cargo** da conta não inclui aquela tela. Não é erro do sistema nem problema de internet.
- O botão "Ir para a minha área" leva à tela inicial do cargo (seção 2.4).
- O menu lateral já esconde o que o cargo não acessa. Normalmente a pessoa só vê "Acesso negado" ao abrir um **link ou favorito antigo** de uma área que não é dela.

### 2.6 Preciso de acesso a uma tela que não vejo

**Contexto:** resposta-padrão para "como consigo acesso a X?".

1. Explique **por que** não aparece (seção 2.2 ou 2.3, conforme o cargo da pessoa).
2. Diga que **o assistente não altera permissões**.
3. Oriente: peça ao **Secretário(a) de Saúde** ou ao **Diretor Geral** do município. Eles (e outros cargos de acesso total) entram em **Gerenciamento → Atalhos → Usuários** e podem **cadastrar uma conta nova com o cargo adequado**.
4. **Importante:** a tela de Usuários **não permite alterar o cargo de uma conta existente** (só cadastrar e excluir). Para mudar o cargo de alguém, é preciso falar com o **suporte** (seção 17).
5. Não oriente a pessoa a usar a conta de outra pessoa. Cada acesso é registrado na auditoria com o nome de quem fez a ação.

### 2.7 Respostas prontas para "Por que não tenho acesso à tela X?"

**Contexto:** perguntas frequentes de acesso, uma por tela. Responda sempre pelo cargo.

- **"Não vejo Gerenciamento."** Essa tela é do grupo de acesso total. Os demais cargos começam em Prontuário (Médico(a)), APACs (Enfermeiro(a), Dentista, Recepcionista) ou Laboratório (equipe do laboratório).
- **"Não vejo Usuários" ou "Não vejo ACS."** Essas telas não ficam no menu. O caminho é **Gerenciamento → Atalhos → Usuários** (ou **ACS**), e só o acesso total tem.
- **"Não vejo Auditoria."** Só o Desenvolvedor, o Secretário(a) e o Diretor Geral acessam. O caminho é **Gerenciamento → cartão Auditoria → "Abrir auditoria completa"**.
- **"Não vejo Almoxarifado."** A Recepcionista e a equipe do laboratório não têm o Almoxarifado geral. A equipe do laboratório usa o **Laboratório → Almoxarifado**.
- **"Não vejo Relatórios."** Médico(a), Enfermeiro(a), Dentista e a equipe do laboratório não têm acesso.
- **"Não vejo Prontuário."** O conteúdo clínico é do Médico(a) e do Desenvolvedor. Recepcionista, Coordenador e Setor Administrativo veem só Retornos e Agendamentos. Os demais cargos não têm o item.
- **"Não vejo Vacinação infantil."** O módulo é só de alguns cargos: Desenvolvedor, Diretor Geral, Secretário(a), Coordenador, Médico(a) e Enfermeiro(a) (seção 9.1).
- **"Em Documentos só vejo o formulário, sem a lista."** É o comportamento da Recepcionista: ela cadastra documentos, mas não vê nem edita os já cadastrados.
- **"Não aparece o botão Excluir."** Na APAC, a Recepcionista não exclui. Em Usuários, só o Desenvolvedor e o Secretário(a) excluem, e nunca a própria conta.
- **"Não vejo os cartões de resumo (Total, Pendentes...) em APACs."** Eles aparecem só para quem pode gerar relatório (acesso total e Recepcionista).
- **"Não tenho o sino."** Só o cargo Dentista não recebe o sino (seção 12).
- **"Não consigo criar usuário com o cargo Desenvolvedor."** Só o Desenvolvedor cria outro Desenvolvedor.

---

## 3. Acesso ao sistema (login, sessão e município)

### 3.1 Como entrar

**Contexto:** tela de login.

1. Abra o **endereço da sua prefeitura** (`<municipio>.<uf>.icosaude.com.br`).
2. Digite o **CPF** (só números; o sistema coloca os pontos e o traço).
3. Digite a **senha**. O ícone de olho ao lado mostra ou oculta a senha.
4. Clique em **"Entrar"**.

O título da tela mostra "Entrar — [nome do município]". A conta é **do município**: quem trabalha em mais de uma prefeitura tem uma conta em cada.

### 3.2 Problemas no login

**Contexto:** erros ao entrar.

- **"Não foi possível entrar"** (aviso vermelho): a mensagem logo abaixo explica o motivo. Casos comuns: CPF ou senha incorretos, conta de **outro município** ("Sessão de outro município"), ou conta inexistente.
- **Verifique o endereço:** o CPF só vale no município do endereço. Confirme que está no site da sua prefeitura.
- **"Município não encontrado":** o endereço digitado não corresponde a nenhuma prefeitura. Confira o endereço.
- **"Acesso suspenso — O acesso de [município] está suspenso. Procure o suporte do ICOS.":** o município está suspenso na plataforma. Só o suporte resolve (seção 17).
- **Esqueci a senha:** não há "esqueci minha senha" na tela de login. Procure o gestor do município ou o suporte para **redefinir a senha**. Quem está logado e sabe a senha atual troca em **Meu perfil** (seção 9F).

### 3.3 Sessão expira em 1 hora

**Contexto:** queda de sessão.

- A sessão dura **até 1 hora** e não é renovada sozinha. Depois disso, o sistema volta para a tela de login.
- Ao entrar de novo, o sistema leva você de volta à tela que estava usando, se o seu cargo tiver acesso a ela.
- Ao **fechar a aba**, a sessão também termina (por segurança).
- Para sair de propósito: **menu do usuário → "Sair"**.
- **Dados não salvos se perdem** quando a sessão expira no meio de um cadastro. Conclua os cadastros sem deixar a tela parada por muito tempo.

### 3.4 Endereço sem município (página inicial do ICOS)

**Contexto:** quem abre `icosaude.com.br` ou `www`.

- Aparece uma página neutra com a logo do ICOS e o aviso **"Já é cliente? Acesse pelo endereço da sua prefeitura: `<municipio>.<uf>.icosaude.com.br`"**.
- Não há login nessa página. É preciso usar o endereço do município.

### 3.5 Tela do login em computador e celular

**Contexto:** layout.

- Em telas largas, o login mostra à direita um painel institucional ("Interface de Controle Operacional da Saúde") com os módulos APACs, Almoxarifado e Documentos. Em telas estreitas, só o formulário.
- O botão **"Alternar tema"**, no rodapé, troca entre claro e escuro.

---

## 4. APACs

### 4.1 O que é e quem acessa

**Contexto:** módulo APACs, visão geral.

- **APAC** = Autorização de Procedimento Ambulatorial de Alta Complexidade. A tela guarda as solicitações dos pacientes e acompanha cada uma até a entrega.
- **Menu:** APACs. **Quem acessa:** todos os cargos, exceto o Tester (seção 2.2).
- **Subtítulo da tela:** "Autorizações de procedimentos ambulatoriais de alta complexidade."
- Partes da tela, de cima para baixo: botão **"Nova APAC"**, cartões de **resumo por status**, tabela **"APACs"** (com filtros) e o cartão **"Fluxo da APAC"** (guia).

### 4.2 Cadastrar uma APAC (passo a passo)

**Contexto:** APACs → "Nova APAC". O cadastro tem **3 etapas**: Paciente, Solicitação e Revisão.

1. Clique em **"Nova APAC"** (no celular, o botão redondo fixo no canto inferior direito). Também há o atalho **"Nova APAC"** em Gerenciamento → Atalhos.
2. **Etapa 1 — Paciente:**
   - **CNS** (15 números) **ou** **CPF** (11 números, válido): é obrigatório informar **pelo menos um dos dois**. Com o documento completo, os dados de quem **já tem cadastro** são sugeridos: pressione **Tab** ou clique fora do campo para preencher e confira.
   - **Nome completo** (obrigatório).
   - **Data de nascimento** (entre 1900 e 2030).
   - **Município:** vale o município do sistema. Se o paciente mora em outro, clique em **"Paciente não é de [município]?"** e digite o nome.
3. Clique em **"Continuar"**.
4. **Etapa 2 — Solicitação:**
   - **Tipo de procedimento** (obrigatório; campo com busca).
   - **ACS responsável** (obrigatório).
   - **Unidade de saúde** (preenchida pela unidade do ACS; pode trocar).
   - **Prioridade** (obrigatória): **Urgente** ou **Eletivo**.
   - **Observação** (opcional, até 2.000 caracteres).
5. Clique em **"Continuar"**.
6. **Etapa 3 — Revisão:** confira os dados. Cada bloco tem **"Editar"** para voltar e corrigir. Aqui também é possível anexar o **Documento (PDF)** (opcional).
7. Clique em **"Cadastrar APAC"**.

Resultado: aparece "APAC cadastrada" informando que ela entrou na fila da regulação como **pendente**.

Pontos importantes:

- Os dados só são salvos no final, em "Cadastrar APAC". Em **"Cancelar"** (etapa 1) ou fechando o painel, nada é salvo.
- O **status inicial é sempre "Pendente"** e não pode ser escolhido no cadastro.
- Cada APAC recebe um **código de protocolo** gerado pelo sistema, no formato **APAC26-4821-K**. Ele aparece na tabela e nos detalhes.
- Toda APAC fica ligada a um **paciente**. Se o CPF ou CNS já existe com **outro nome**, o cadastro é recusado: confira o documento e o nome ou corrija a ficha do paciente (botão **"Abrir a ficha"**, seção 9E).
- Se faltar um campo obrigatório, aparece "Campos obrigatórios — Preencha os campos destacados para continuar."
- Não há campo de CID nem de médico no formulário.

### 4.3 Erros comuns no cadastro

**Contexto:** mensagens de validação do formulário de APAC.

- **"Informe o CNS ou o CPF."** Falta preencher ao menos um. Os dois campos aceitam só números.
- **"O CNS deve ter 15 dígitos."** Confira se digitou todos.
- **"CPF inválido."** Os números não formam um CPF válido.
- **"Informe uma data entre 1900 e 2030."** Data de nascimento fora do intervalo.
- **"Arquivo inválido — Selecione um arquivo PDF."** O anexo precisa ser **.pdf**.
- **"Não foi possível cadastrar a APAC"**: a mensagem abaixo explica o motivo (por exemplo, dado inválido ou sessão expirada).
- **"O envio do PDF falhou"**: a APAC **já foi cadastrada**, só o documento não subiu. Use **"Tentar reenviar"** ou **"Continuar sem PDF"** e anexe depois em **Editar**. Não cadastre a APAC de novo.

### 4.4 Anexar, substituir e abrir o PDF

**Contexto:** documento PDF da APAC.

- **No cadastro:** na etapa Revisão, campo "Documento (PDF)" (opcional).
- **Depois:** na linha da APAC, clique no **lápis (Editar)** → seção "Documento (PDF)" → **"Anexar PDF"** (ou **"Substituir PDF"**). O envio acontece **na hora**, sem precisar clicar em "Salvar".
- **Para ver o PDF:** na tabela, o ícone de documento **"Ver PDF"** (só aparece quando existe PDF), ou o botão **"Ver"** dentro da edição. Abre em uma nova aba.
- **Cada abertura de PDF é registrada na auditoria** (quem abriu e quando), por se tratar de dado pessoal de saúde.
- Enviar outro arquivo **substitui** o atual.

### 4.5 Acompanhar, filtrar e buscar

**Contexto:** tabela e filtros de APACs.

A tabela mostra: código e **Paciente** (com município e prévia da observação), **Procedimento**, **Unidade**, **Prioridade**, **Status**, **Cadastro** (data) e **Ações**. A lista é paginada: use a paginação embaixo.

**Filtros** (acima da tabela):

- **Busca:** por nome do paciente ou pelo código de protocolo da APAC. **Não** dá para pesquisar por CPF ou CNS na tabela.
- **Status:** "Todos os status" ou um status específico.
- **Prioridade:** "Todas as prioridades", Urgente ou Eletivo.
- **Procedimento:** "Todos os procedimentos" ou um tipo específico.
- **Unidade de saúde:** "Todas as unidades" ou uma unidade.
- **Período:** intervalo de datas de cadastro.
- **"Limpar filtros"** aparece quando há filtro ativo.

**Atalho pelos cartões:** os cartões de resumo (**Total, Pendentes, Inserido, Em análise, Aprovadas, Negadas, Entregues**) funcionam também como filtro de status: clicar em um cartão filtra a tabela; clicar de novo remove o filtro. Os números dos cartões contam **toda a base do município**.

**Para encontrar as APACs pendentes:** use o filtro **Status = Pendente** (ou clique no cartão "Pendentes"). Para APACs que esperam análise, use também **Inserido** e **Em análise**. A página **APACs → Pendências** é outra coisa: são as APACs encaminhadas ao médico para complemento (seção 9C).

**Ficha do paciente:** na tela de APACs, o botão **"Ficha do paciente"** (para quem tem permissão) busca pelo documento para conferir e corrigir os dados (seção 9E).

**Tabela vazia:** "Nenhuma APAC encontrada — Nenhuma APAC corresponde à busca. Ajuste o nome, limpe o filtro de status ou cadastre uma nova."

### 4.6 Status da APAC

**Contexto:** significado de cada status que aparece na tabela e no filtro.

| Status         | Cor      | Significado de uso                                                                |
| -------------- | -------- | --------------------------------------------------------------------------------- |
| **Pendente**   | Amarelo  | Cadastrada e aguardando ser inserida ou enviada para análise. É o status inicial. |
| **Inserido**   | Verde    | Foi inserida no sistema de regulação (SISREG).                                    |
| **Em análise** | Azul     | Está em análise por algum motivo.                                                 |
| **Aprovada**   | Verde    | A solicitação foi aprovada.                                                       |
| **Cancelada**  | Vermelho | Foi cancelada.                                                                    |
| **Negada**     | Vermelho | Foi negada.                                                                       |
| **Entregue**   | Neutro   | Foi entregue ao paciente (etapa final no sistema).                                |

- **Pendente, Inserido e Em análise contam como "na fila"** (aparecem como pendências nos alertas do sino e do dashboard).
- Para mudar o status: **lápis (Editar) → campo "Situação" → "Salvar"**.

### 4.7 "Fluxo da APAC" (cartão-guia no fim da tela)

**Contexto:** o cartão "Fluxo da APAC" em APACs.

O cartão é um **guia de referência** (não muda o status de nada). As etapas, em ordem:

1. **Cadastro**
2. **Documentos**
3. **Pendente** — aguardando inserção ou envio
4. **Inserido / Análise** — inserida no SISREG ou em análise
5. **Enviada**
6. **Aprovada**
7. **Finalizada**

> **Atenção para o assistente:** as etapas "Enviada" e "Finalizada" **não são opções do campo "Situação"**. Os status que o sistema grava são os da seção 4.6. Se o usuário perguntar como marcar uma APAC como "Enviada" ou "Finalizada", diga que essas etapas são do guia de processo e que no sistema ele escolhe entre os status da seção 4.6; para dúvida de qual usar, confirmar com a coordenação.

### 4.8 Editar uma APAC

**Contexto:** botão lápis "Editar" na linha da APAC, ou "Editar" dentro dos detalhes.

- Dá para alterar: **Nome**, **Tipo de procedimento**, **ACS responsável**, **Situação** (status), **Observação** e o **PDF**.
- **Mudar o nome corrige a ficha do paciente:** ele muda em todo o sistema.
- **Não dá para alterar aqui:** CPF, CNS, data de nascimento e município (são da **ficha do paciente**, seção 9E) e a **prioridade** (só excluindo e cadastrando de novo).
- **Observação:** deixar em branco **remove** a observação.
- Botão **"Salvar"**. Se nada mudou, a janela só fecha.
- Mensagem de sucesso: "APAC atualizada".

### 4.9 Ver detalhes e excluir

**Contexto:** detalhes da APAC.

- **Ver detalhes:** clique na linha ou no ícone do olho. A janela mostra o código, as seções **Solicitação**, **Paciente** e **Observação**, as **pendências com o médico** (para a Regulação, com o botão **"Encaminhar ao médico"**, seção 9C) e os botões de editar e (se permitido) excluir.
- **Excluir:** só no detalhe da APAC, para quem tem permissão (seção 2.3). A exclusão é **definitiva**. A Recepcionista não vê esse botão.
- CPF e CNS aparecem **apenas** nos detalhes (nunca na tabela) e não são usados em busca.

### 4.10 Abrir uma APAC pelo sino

**Contexto:** notificações de APACs urgentes.

- No sino, o grupo **"APACs urgentes na fila"** lista APACs de prioridade Urgente que ainda estão pendentes, inseridas ou em análise. Clicar em uma delas abre a tela de **APACs** já filtrada e com os detalhes daquela APAC.
- Em **"Ver todas"**, abre APACs filtrada por Urgente.

---

## 5. Gerenciamento (painel geral)

### 5.1 O que é

**Contexto:** tela Gerenciamento (antes chamada "Dashboard"). Endereço interno `/dashboard`.

- **Quem acessa:** grupo de acesso total (seção 2.2). É a tela inicial desses cargos.
- Mostra a **saudação com o seu primeiro nome**, o nome do município, a data e o **mês** analisado. Todos os números são do **mês atual**.

### 5.2 Cartões da tela

**Contexto:** o que cada cartão mostra.

- **Indicadores do mês (quatro números no topo):** cada cartão leva à tela correspondente ao ser clicado. Comparam o total com o mês anterior.
- **"APACs cadastradas por dia":** gráfico de barras do mês.
- **"APACs por status":** gráfico de pizza com toda a base do município. **Clique em um status** para ir à tela de APACs filtrada por ele. Passar o mouse destaca a fatia.
- **"Urgentes na fila":** APACs urgentes ainda não analisadas. Quando está tudo analisado, mostra "Nenhuma urgente na fila".
- **"Estoque abaixo do mínimo":** produtos abaixo da quantidade mínima. Sem alertas: "Estoque em dia".
- **"Almoxarifado no mês":** entradas, saídas e itens mais retirados.
- **"Atalhos":** botões para **Nova APAC**, **Novo documento**, **Entrada/saída** (almoxarifado), **Relatório**, **Usuários** e **ACS**.
- **"Auditoria"** (só Desenvolvedor, Secretário(a) e Diretor Geral): últimas ações do município. Tem as abas **Município** e **Suporte**.
- **Faixa de suporte:** quando o suporte da plataforma fez ações recentes no município, aparece uma faixa que abre a aba "Suporte".

### 5.3 Atalho para "Usuários"

**Contexto:** como chegar em Usuários.

A tela de Usuários **não está no menu lateral**. O caminho é **Gerenciamento → cartão "Atalhos" → "Usuários"** (visível só para quem gerencia contas).

### 5.4 Atalho para "Auditoria"

**Contexto:** como chegar em Auditoria.

A auditoria **não está no menu lateral**. O caminho é **Gerenciamento → cartão "Auditoria" → botão "Abrir auditoria completa"** (visível só para Desenvolvedor, Secretário(a) e Diretor Geral).

### 5.5 Mensagens da tela

**Contexto:** erros no Gerenciamento.

- **"Não foi possível carregar os números do mês"**: falha ao buscar os indicadores. Tente recarregar a página; persistindo, acione o suporte.
- Enquanto carrega, aparece a marca do ICOS ("Carregando indicadores…").

---

## 6. Almoxarifado

### 6.1 O que é e quem acessa

**Contexto:** módulo Almoxarifado.

- **Subtítulo:** "Controle de estoque dos setores da saúde." A tela tem as abas **Produtos** e **Histórico** (movimentações de todos os produtos, com filtro por produto e por entrada ou saída).
- **Quem acessa:** acesso total, Médico(a), Enfermeiro(a) e Dentista. **A Recepcionista não acessa.**
- **Tipos de produto:** Medicamento, Odontológico, Laboratorial, Expediente, Insumo, Consumo geral, Material de limpeza e Equipamento.

### 6.2 Cadastrar um produto

**Contexto:** botão de novo produto na tela de Almoxarifado.

1. Abra Almoxarifado e clique no botão de cadastro (**"Novo produto"**).
2. Preencha: **Nome**, **Tipo**, **Quantidade mínima** (para o alerta de estoque baixo), **Descrição** (opcional) e **Foto** (opcional).
3. Confirme.

Detalhes:

- O produto é cadastrado com **saldo zero**. Para lançar a quantidade em estoque, abra o produto e registre uma **entrada**.
- **Quantidade mínima = 0** significa que **não há alerta** de estoque baixo para o produto.
- Se o envio da **foto** falhar, o produto **já foi cadastrado**: aparece "Produto cadastrado — envio da foto pendente". Reenvie a foto; **não cadastre o produto de novo**.
- Mensagem de sucesso: "Produto cadastrado".

### 6.3 Registrar entrada ou saída (a única forma de mudar o estoque)

**Contexto:** movimentação de estoque.

> **Regra central:** o estoque **só muda por movimentação (entrada ou saída)**. Editar o produto **não altera a quantidade**; no formulário de edição, a quantidade aparece só para leitura.

1. Na tabela, clique no produto para abrir os **detalhes**.
2. Escolha **Entrada** (soma) ou **Saída** (subtrai).
3. Preencha:
   - **Quantidade** (número inteiro de 1 a 1.000.000; na saída, até o **saldo atual**).
   - **Origem** (na entrada: ex. fornecedor, doação) ou **Destino** (na saída: ex. setor, unidade, paciente). Obrigatório.
   - **Foto comprovante** (opcional; nota fiscal, foto do material, protocolo assinado; imagem de até 10 MB).
4. Clique em **"Confirmar"**.

Pontos importantes:

- **"Estoque insuficiente para esta saída."**: a quantidade pedida é maior que o saldo (pode acontecer se outra pessoa retirou antes). Atualize a tela e tente com o saldo correto.
- Esqueceu a foto? Dá para **anexar o comprovante depois**, no detalhe da movimentação. Um comprovante **não pode ser trocado** depois de anexado.
- O extrato mostra cada movimentação com tipo, quantidade, descrição e data/hora. Clique em uma para ver os detalhes e a foto.
- Movimentações com autor **"SISTEMA"** e descrição "Ajuste de inventário" são correções automáticas de itens antigos, não de uma pessoa.

### 6.4 Editar e excluir produto

**Contexto:** manutenção do cadastro do produto.

- **Editar** (detalhes → "Editar"): Nome, Descrição, Tipo, **Situação** (Disponível ou Emprestado), **Quantidade mínima** e **Foto**. A quantidade em estoque aparece, mas **não é editável**.
- **Excluir** (detalhes → "Excluir"): remove o produto do almoxarifado. A confirmação avisa **"Essa ação não pode ser desfeita."**

### 6.5 A tabela do almoxarifado

**Contexto:** colunas, situações e filtros.

- **Colunas:** Produto, Tipo, **Saldo anterior**, **Entradas**, **Saídas**, **Saldo atual** (ou "Saldo no fim" quando o período termina no passado), **Mínimo**, Estoque (barra), **Situação** e **Última movimentação**.
- **Situação do estoque** (calculada): **Sem estoque** (saldo zero), **Estoque baixo** (saldo abaixo do mínimo) ou **Normal**.
- **Filtros:** busca "Buscar pelo nome do produto", **Situação** ("Todas as situações", Disponível ou Emprestado) e **Período** (padrão: **Últimos 7 dias**). O período define as colunas de entradas, saídas e saldo.
- **Cartões de indicadores** no topo: só para quem pode ver relatório (acesso total).
- **Tabela vazia:** "Nenhum produto cadastrado" ou "Nenhum produto encontrado" (quando há busca ou filtro ativo).

### 6.6 Abrir um produto pelo sino

**Contexto:** notificações de estoque baixo.

No sino, o grupo **"Estoque baixo"** lista produtos com saldo abaixo do mínimo. Clicar abre o Almoxarifado já buscando aquele produto e mostrando os detalhes.

---

## 7. Documentos e protocolos

### 7.1 O que é e quem acessa

**Contexto:** módulo Documentos (endereço interno `/documents`). Antes era chamado de "Ofícios".

- **Título da tela:** "Documentos e protocolos".
- **Quem acessa:** todos os cargos, exceto o Tester.
- **Quem vê a lista e os indicadores:** acesso total, Médico(a), Enfermeiro(a) e Dentista. **A Recepcionista vê só o formulário de cadastro.**
- Para quem só vê o formulário, o subtítulo é "Cadastre um documento para gerar o protocolo e encaminhar a outro setor."

### 7.2 Cadastrar um documento

**Contexto:** cartão "Cadastro de novo documento".

1. Em **Tipo de documento**, escolha: Memorando, Ofício, Ofício Circular, Comunicação Interna (CI), Requerimento, Despacho, Portaria, Relatório, Solicitação, Notificação ou **Outro**. Em **"Outro"**, aparece o campo **"Qual tipo de documento?"** (obrigatório).
2. Em **Destino**, escolha: Compras, Educação, Finanças, RH, Câmara dos Vereadores, Promotoria ou **Outro**. Em **"Outro"**, aparece **"Qual destino?"** (obrigatório).
3. **Observação** (opcional).
4. **Documento (PDF)** (opcional): clique ou arraste o arquivo ("Selecionar ou arrastar arquivo PDF").
5. Clique em **"Cadastrar documento"** (ou **"Cancelar"** para limpar o formulário).

Resultado: "[Tipo] cadastrado — Protocolo [número] gerado."

Pontos importantes:

- **O número e o protocolo são gerados automaticamente** pelo sistema e **não podem ser digitados nem editados**.
- **O número do documento** conta **por tipo e por ano** (volta a 1 em janeiro). O **protocolo** segue o formato **mês + ano + número com 5 dígitos**. O mesmo protocolo pode se repetir entre tipos diferentes.
- A tabela mostra o documento como "Memorando nº 158" (a CI aparece como "CI nº ...").
- Se o PDF falhar no envio: "O envio do PDF falhou" — o documento **já foi cadastrado**. Use "Tentar reenviar" ou "Continuar sem PDF". Não cadastre de novo.
- Campos obrigatórios não preenchidos: "Campos obrigatórios — Preencha os campos destacados para continuar."

### 7.3 Situação do documento

**Contexto:** status de documentos.

| Situação       | Cor      |
| -------------- | -------- |
| **Solicitado** | Amarelo  |
| **Atendido**   | Verde    |
| **Negado**     | Vermelho |
| **Finalizado** | Neutro   |

### 7.4 Acompanhar, filtrar, editar e excluir

**Contexto:** lista e indicadores de documentos (para quem vê a lista).

- **Indicadores** no topo: total, solicitados e atendidos.
- **Tabela:** colunas **Documento**, **Destino**, **Cadastro**, **Situação** e **Ações** (Ver PDF, Editar, Excluir).
- **Filtros:** busca "Tipo, número ou protocolo", **Tipo de documento**, **Destino**, **Situação** e **Período de cadastro**.
- **Editar:** muda o **tipo**, a **observação** e a **situação**. **Atenção:** trocar o tipo **renumera** o documento. O **destino não é editado** por essa janela.
- **Excluir:** apaga o registro **e o PDF**. Não há como desfazer.
- **Tabela vazia:** "Nenhum documento cadastrado" ou, com filtro ativo, "Nenhum documento encontrado".

---

## 8. Relatórios

### 8.1 O que é

**Contexto:** módulo Relatórios.

- **Quem acessa:** acesso total e Recepcionista. **Médico(a), Enfermeiro(a) e Dentista não têm acesso.**
- **Subtítulo:** "Indicadores de APACs [e do almoxarifado] por período."

### 8.2 Gerar um relatório

**Contexto:** filtros do relatório.

1. Em **Período**, escolha as datas. **Sem escolher, vale o mês atual.** O período vai **até 366 dias**.
2. Em **"Agrupar gráfico por"**, escolha **Dia** ou **Semana** (a semana começa na segunda-feira).
3. O botão **"Mês atual"** volta ao padrão.
4. A tela mostra os blocos abaixo.

**Seção APACs:**

- Cartões-resumo do período.
- Gráfico **"APACs criadas ao longo do tempo"**.
- Quebras: **Status no período** (situação atual das APACs criadas no período), **Status geral** (toda a base, sem data), **Prioridade**, **Município**, **Procedimento** e **Agente Comunitário de Saúde**.

**Seção Almoxarifado** (só para quem acessa o almoxarifado): estoque por tipo, status dos itens, saídas por destino, itens mais retirados e o **inventário completo**. Estoque e status são **do momento atual**; entradas, saídas e destinos são **do período**.

### 8.3 Exportar em PDF

**Contexto:** botão "Exportar PDF".

- O botão **"Exportar PDF"** abre a **impressão do navegador**. Na janela de impressão, escolha **"Salvar como PDF"**.
- O PDF tem seções numeradas, cada uma começando em página nova (APACs, almoxarifado, inventário completo e gráficos). O arquivo sugere o nome "Relatório de APACs ... – [período]".
- O botão fica desabilitado enquanto o relatório carrega.
- Dica: se o PDF sair cortado, confira nas opções de impressão se a escala está em "Padrão" e se "Gráficos de fundo" está ligado.

### 8.4 Problemas comuns

**Contexto:** erros em Relatórios.

- **"Não foi possível gerar o relatório"**: a mensagem abaixo explica. Verifique se o período tem **no máximo 366 dias** e tente de novo.
- **Não aparece a parte do almoxarifado:** o cargo não acessa o almoxarifado (ex.: Recepcionista). O relatório sai só com APACs.

---

## 9. Vacinação infantil

### 9.1 Situação atual do módulo (leia antes de responder)

**Contexto:** disponibilidade da Vacinação infantil.

- O módulo está **liberado**. Acessam: **Desenvolvedor, Diretor Geral, Secretário(a), Coordenador, Médico(a) e Enfermeiro(a)**. Os demais cargos (Regulador, Setor Administrativo, Dentista, Recepcionista e os do laboratório) não veem o item no menu.
- Quem pergunta "por que não vejo Vacinação infantil?" tem, quase sempre, um cargo que não está nessa lista. Não é falha da conta; o gestor do município pode conferir o cargo (seção 2.6).
- **Editar o calendário e as vacinas:** só Diretor Geral, Coordenador e Secretário(a). **Corrigir uma dose já registrada:** Desenvolvedor, Secretário(a), Diretor Geral e Coordenador. Os demais só consultam.
- Tudo é gravado de verdade e entra na auditoria (não existe mais "modo de teste").

### 9.2 Visão geral das telas

**Contexto:** módulo Vacinação infantil.

- **Subtítulo:** "Acompanhamento vacinal de crianças de 0 a 24 meses, com agendamento e registro das aplicações."
- Quatro páginas, no menu lateral: **Crianças**, **Agenda**, **Profissionais** e **Calendário**.
- O acompanhamento segue o **Calendário Nacional de Vacinação (PNI)**. As doses são agrupadas pela **idade recomendada** (ao nascer, 2, 3, 4, 5, 6, 7, 9, 12 e 15 meses). Uma mesma idade pode ter várias vacinas.
- **Nada é apagado** no módulo: criança sai do acompanhamento por **concluir** ou **inativar** (reversível); profissional é **desativado**.

### 9.3 Página Crianças: cadastrar e acompanhar

**Contexto:** Vacinação infantil → Crianças.

- Botão **"Nova criança"**. Campos: **Nome completo da criança**, **Data de nascimento**, **CPF ou CNS** (opcional, só números), **Nome completo do responsável**, **Telefone do responsável**, **Possui alergia?** (se sim, **Descrição da alergia** é obrigatória) e **Observações**.
- **Criança com mais de 24 meses** não pode ser cadastrada no módulo (aparece o aviso "Criança com mais de 24 meses").
- Ao cadastrar, o sistema **gera todas as doses** do calendário do município para a criança.
- **Busca:** "Nome da criança ou do responsável". **Filtros:** **Status** (Em acompanhamento, Concluído ou Inativo; o padrão é "Em acompanhamento"), **Próxima dose** (por situação), **Data da próxima dose** e **Idade** (faixa em meses).
- Clique no nome da criança para abrir a **ficha de acompanhamento**.
- **A abertura da ficha fica registrada na auditoria** (dado de saúde).

### 9.4 Ficha da criança (acompanhamento)

**Contexto:** janela de detalhes da criança.

- Mostra dados da criança e do responsável, **alergia em destaque** (alerta "Alergia"), o **progresso** (barra e totais) e as **doses agrupadas por idade**, com a situação de cada uma.
- **Situação da dose** (calculada pelo sistema):
  - **Aplicada** (verde): já foi aplicada.
  - **Aguardando agendamento** (cinza): sem data prevista; nunca fica atrasada.
  - **Pendente** (amarelo): tem data prevista de hoje ou futura.
  - **Atrasada** (vermelho): data prevista anterior a hoje e sem aplicação.
- **Ações por dose:** **Agendar / Reagendar / cancelar agendamento**, **Registrar aplicação**, **Corrigir aplicação** (só para quem tem permissão, seção 2.3) e **Histórico** da dose.
- Também há **Editar criança**, **Inativar acompanhamento** / **Reativar acompanhamento** e as **anotações "fora do plano"**.
- Aviso **"Passou de 24 meses"**: é só informativo; o acompanhamento continua.

### 9.5 Agendar e aplicar uma dose

**Contexto:** regras de agendamento e aplicação.

- **Agendar / reagendar:** informe **Data prevista** (não pode ser passada) e **Horário** (opcional). Só vale para dose **ainda não aplicada**.
- **Registrar aplicação:** informe **Data da aplicação** (não pode ser futura nem anterior ao nascimento), o **Profissional responsável** (obrigatório, escolhido entre os ativos; dá para cadastrar um novo na hora) e **Observações** (opcional).
- Pode aplicar **fora de ordem** (uma etapa posterior antes da anterior). O sistema não bloqueia.
- Se a dose for aplicada **antes ou depois da janela de idade** recomendada, aparece um **aviso** ("Aplicada antes/depois da idade recomendada"), mas o registro é aceito.
- Criança **concluída ou inativa** não permite mexer nas doses: é preciso **reativar** antes.
- **Corrigir ou desfazer aplicação:** exige **"Motivo da correção"**. Fica registrado no histórico da dose e na auditoria. Quem não tem permissão não vê o botão.
- **Vacina aplicada fora do calendário** não vira dose: registre como **anotação de texto** (campo "Ex.: Aplicada dose X em ... na UBS de outro município."). A anotação é **só texto, com data e autor; não edita nem apaga**.

### 9.6 Conclusão do acompanhamento

**Contexto:** quando todas as doses obrigatórias são aplicadas.

- Ao aplicar a **última dose obrigatória**, o sistema **não conclui sozinho**. Aparece o aviso **"Todas as doses obrigatórias foram aplicadas"** com duas saídas: **aceitar a conclusão** ou **revisar os dados**.
- Doses que **não contam para concluir** (por exemplo, influenza e covid-19 no padrão atual) **não impedem** a conclusão.
- Uma criança concluída pode ser **reativada** (com motivo).
- No sino, o grupo **"Conclusão de vacinação pendente"** avisa as crianças nessa situação.

### 9.7 Inativar e reativar

**Contexto:** tirar uma criança do acompanhamento.

- **Inativar acompanhamento:** exige **Motivo**. A criança sai das listas padrão e da agenda (continua consultável no filtro **Status = Inativo**). **Reativar** também exige motivo.

### 9.8 Agenda

**Contexto:** Vacinação infantil → Agenda.

- Mostra as **doses com data prevista**, por dia, com **filtro por criança** ("Filtrar por criança"), profissional e situação. Há atalho para as **doses atrasadas**.
- Entram só crianças **em acompanhamento** e só doses **com data prevista**. Doses "aguardando agendamento" **não aparecem** na agenda: use a página Crianças com o filtro de próxima dose "Aguardando agendamento".
- Dia vazio: "Nenhuma dose neste dia — Agende pela ficha da criança, na aba Crianças."
- Nota: para agendar, abra a **ficha da criança**.

### 9.9 Profissionais

**Contexto:** Vacinação infantil → Profissionais.

- Cadastro **independente**: o profissional da vacinação **não precisa ser usuário do sistema**.
- Botões de criar, editar e **desativar** (não existe exclusão). Profissional desativado **some do seletor** de aplicação, mas continua no histórico. **Busca:** "Buscar pelo nome". O nome não pode repetir no município.

### 9.10 Calendário e vacinas

**Contexto:** Vacinação infantil → Calendário.

- Mostra o **calendário de vacinação do município**, agrupado por idade. A frase da tela é "Você pode editar as doses e o catálogo de vacinas." para quem edita, ou **"Somente consulta."** para os demais.
- **Quem edita:** Diretor Geral, Coordenador e Secretário(a) . O Desenvolvedor e os demais só consultam.
- Botões: **"Vacinas"** (catálogo de vacinas do município: cadastrar e renomear), **"Nova dose"** e o lápis de cada dose.
- Interruptor **"Mostrar doses desativadas"**.
- **Efeito das edições:** criar ou desativar uma dose vale **só para crianças cadastradas depois**. Mudar idade, janela ou observação altera a data recomendada das doses ainda não aplicadas das crianças existentes. **Exceção:** o campo **"Conta para concluir o acompanhamento"** vale **também para crianças já cadastradas** (muda na hora o aviso de conclusão).
- Dose com aplicação registrada **nunca é excluída**, só desativada. **"Restaurar ao padrão PNI"** devolve a dose ao padrão (não existe para doses criadas pelo município).
- Toda alteração do calendário fica na auditoria (antes e depois).
- O calendário PNI carregado cobre de **0 a 15 meses** e está **em validação pela equipe de saúde**: cada município pode ajustar o seu.

---

## 9A. Laboratório

### 9A.1 Onde fica e como se organiza

**Contexto:** menu e páginas do módulo Laboratório.

- No menu lateral aparece **Laboratório**, com as páginas **Fichas**, **Agendamentos**, **Laudos** e **Almoxarifado** (abas **"Insumos e lotes"** e **"Equipamentos"**). O **Catálogo** de exames abre pelo botão **"Catálogo"** da página Fichas.
- **Médico(a), Enfermeiro(a) e Dentista** têm no menu o item **"Pedir exames"**, que só cadastra a ficha.
- **Fichas:** lista com busca por **nome do paciente ou código da ficha**, filtros (local, situação, resultado) e cartões de resumo. O botão **"Nova ficha"** cria o pedido; abrir uma ficha mostra as abas **Ficha, Exames, Agenda, Laudos e Histórico**.
- **Agendamentos:** calendário mensal com **"Novo horário"** e **"Em lote"**, além das fichas aguardando agendamento.
- **Laudos:** fichas pelo andamento do laudo (**Todas as fichas, Aguardando PDF, Para revisar, Liberados, Retificados**, filtro **"Com laudo recusado"**) e o cartão **"Perguntas de médicos"**.
- Se a pessoa não vê o Laboratório ou alguma página, o motivo é o cargo (9A.2).

### 9A.2 Quem acessa o quê

**Contexto:** cargos e permissões do módulo Laboratório.

- **Cargos só do laboratório:** Bioquímico(a), Biomédico(a), Técnico(a) de laboratório, Auxiliar de laboratório e Coordenador(a) do laboratório.
- **Acesso total** acessa o módulo inteiro, **exceto** liberar, recusar ou retificar laudo e fazer encaixe.

| O que se faz                                                                 | Quem pode                                                                                                      |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Ver e editar ficha, agenda, busca, anotação interna, trocar exames do pedido | Acesso total, Coordenador(a) do laboratório, Recepcionista, Bioquímico(a), Biomédico(a), Técnico(a) e Auxiliar |
| Criar e bloquear horários, catálogo de exames, cadastrar insumo              | Acesso total e Coordenador(a) do laboratório                                                                   |
| Enviar, confirmar e abrir laudo; cadastrar equipamento e manutenção          | Os de cima (configuração) + Técnico(a), Bioquímico(a) e Biomédico(a)                                           |
| Ver e movimentar o estoque do laboratório                                    | Os de cima + Auxiliar de laboratório                                                                           |
| Editar ou excluir insumo e equipamento                                       | Coordenador(a) do laboratório, Coordenador e Desenvolvedor                                                     |
| **Liberar, recusar e retificar laudo**                                       | Somente Bioquímico(a), Biomédico(a) e Coordenador(a) do laboratório                                            |
| **Encaixe** em horário lotado                                                | Somente Coordenador(a) do laboratório                                                                          |

**Criar ficha** é a exceção: todos os cargos podem, **menos Diretor Geral, Secretário(a) e Biomédico(a)**, que veem e editam as fichas mas não criam. Médico(a), Enfermeiro(a) e Dentista **só criam** a ficha (em "Pedir exames"): não veem a lista nem as demais páginas.

### 9A.3 Ficha do paciente e exames pedidos

**Contexto:** cadastro da ficha (pedido de exames), "Nova ficha de exames".

- A ficha reúne **paciente, solicitante, local do atendimento, horário (opcional) e exames**. Cada ficha recebe um **código** no formato **LAB26-4821-K**.
- **CPF é obrigatório** no laboratório (conferido pelos dígitos verificadores). **CNS** (15 dígitos) e **telefone** são opcionais. Com o documento completo, os dados de quem já tem cadastro são sugeridos.
- Se o documento já tem cadastro com **outro nome**, o sistema recusa: confira o cadastro (botão **"Abrir a ficha"**, para quem pode corrigir).
- **Médico solicitante:** escolha na lista ou **"Outro (digitar o nome)"**. É essa escolha que decide qual médico recebe o laudo no Prontuário.
- **Local do atendimento:** na unidade ou em domicílio. Em domicílio são obrigatórios **rua, número, bairro e cidade** (ponto de referência é opcional). Numa ficha aberta o endereço é corrigido em **"Editar local"**.
- Telefone, endereço e anotação interna ficam criptografados. **Cada abertura de ficha fica registrada na auditoria.**
- Dá para trocar os exames de uma ficha **aberta**, mas **não** retirar um exame que já tem laudo confirmado.
- A **anotação interna** é só da equipe.

### 9A.4 Agenda, encaixe e situação do pedido

**Contexto:** horários de coleta e situação da ficha.

- Os **horários** são criados um a um (**"Novo horário"**) ou em lote (dia, início, fim, intervalo, vagas e repetição por 1 a 12 semanas). Só valem para o **futuro**. Cada um tem vagas; dá para **Bloquear** e **Desbloquear**, e só se bloqueia horário sem pedidos.
- A ficha pode ser agendada na criação ou depois, na aba **Agenda** dela (**Agendar/Reagendar**). Aparecem só horários futuros, livres e do mesmo local.
- **Encaixe** (horário lotado): só o Coordenador(a) do laboratório, com **justificativa obrigatória**.
- **Situação:** aberto, cancelado, ausente ou realizado (muda em **"Editar"** na lista). **Ausente** e **Realizado** só depois do horário marcado. Cancelado ou ausente pode voltar a **Aberto**; ficha **realizada não muda mais**. Ficha com laudo liberado não é cancelada nem marcada como ausente.

### 9A.5 Laudos em PDF

**Contexto:** aba "Laudos" dentro da ficha.

1. **Enviar laudo:** marque os **exames cobertos** pelo PDF e envie o arquivo (**PDF de até 20 MB**). Pedido cancelado ou ausente não aceita laudo.
2. **Conferir:** quem vai liberar usa **"Abrir PDF e conferir"**. Sem abrir e conferir, não dá para liberar nem recusar.
3. **Liberar laudo** (o resultado fica disponível ao médico) ou **recusar e pedir correção**, com justificativa. Só Bioquímico(a), Biomédico(a) e Coordenador(a) do laboratório.
4. **Laudo recusado:** o médico não vê aquela versão. Quem envia laudo usa **"Enviar PDF corrigido"**. Os recusados aparecem no sino e no filtro "Com laudo recusado".
5. **Retificar:** corrige um laudo liberado com uma **nova versão** (motivo obrigatório). A nova só substitui a atual depois de conferida e liberada.

- A aba mostra se o **médico solicitante** visualizou e analisou o laudo, e a **"Conversa com o médico"** (seção 9B.5).

### 9A.6 Estoque e equipamentos do laboratório

**Contexto:** Laboratório → Almoxarifado.

- É **separado do Almoxarifado geral** (seção 6).
- **Insumos e lotes:** **"Novo insumo"** (nome, unidade, prateleira e estoque mínimo); o saldo começa zerado e só muda por **entrada** ou **saída**, por **lote** e validade. **Lote vencido só aceita saída**; saída maior que o saldo do lote é recusada. Há extrato e histórico de movimentações.
- **Excluir** insumo só sem nenhuma movimentação; **excluir** equipamento só sem nenhuma manutenção.
- **Equipamentos:** código (único), nome e setor; insumos usados; **manutenção** com início, previsão de volta e encerramento.

---

## 9B. Prontuário (médico)

### 9B.1 O que é e quem acessa

**Contexto:** módulo Prontuário.

- Acesso ao conteúdo clínico: **Médico(a)** e Desenvolvedor. Diretor Geral, Secretário(a), Enfermeiro(a) e Dentista **não** acessam.
- Páginas do médico: **Exames**, **Pacientes**, **Retornos** (seção 9D) e **Pendências de APACs** (seção 9C).

### 9B.2 Exames: ler e analisar laudos

**Contexto:** Prontuário → Exames.

- Lista os **laudos liberados dos exames que você pediu** (você é o médico solicitante da ficha). Filtros por leitura, análise, ficha, período de liberação e busca por nome.
- **"Abrir laudo"** mostra o PDF. Quando ele aparece na tela, fica marcado como **visualizado**.
- Na **Avaliação do laudo**: **"Salvar rascunho"** ou **"Marcar como analisado"**. Depois de concluída, a análise **não muda mais**. Só você vê o texto da sua análise.
- Se o laudo não aparece: confira se ele já foi **liberado** e se você foi escolhido como solicitante na ficha.
- Laudo **retificado** volta como não visualizado.

### 9B.3 Pacientes, linha do tempo e PDF do prontuário

**Contexto:** Prontuário → Pacientes.

- Busque por **nome, CPF ou CNS** (CPF e CNS completos) e clique em **"Abrir prontuário"**. Vale para **qualquer paciente do município**.
- A ficha mostra os dados e a **linha do tempo** (APACs, pendências, pedidos de laboratório, laudos, evoluções e retornos), com filtros por tipo e período.
- **"Gerar prontuário (PDF)"** monta o documento para imprimir ou salvar como PDF. Entra só o que está concluído ou liberado; arquivos anexados não vão dentro dele. É sigiloso e a geração fica registrada.

### 9B.4 Evolução clínica

**Contexto:** botão "Evoluções" na ficha do paciente ou a partir de Exames.

- **"Nova evolução"**: dia do atendimento, **motivo da consulta / queixa**, **hipótese diagnóstica / avaliação**, **conduta** e **CID** (texto livre).
- **"Salvar rascunho"** (só você vê) ou **"Concluir evolução"**. Concluída **não muda mais e não se apaga**.
- Erro se corrige por **retificação**: escreva a **justificativa da correção** e conclua a nova versão. Só o autor retifica.
- Evoluções concluídas são visíveis a todo médico.

### 9B.5 Perguntar ao laboratório sobre um laudo

**Contexto:** "Pergunte ao laboratório" (médico) e "Perguntas de médicos" (laboratório).

- O **médico** começa: abre o laudo e escreve a pergunta. O laboratório responde em **Laudos → "Perguntas de médicos"** ou em **"Conversa com o médico"**, dentro da ficha.
- É só texto, sem anexos, e não é em tempo real. Mensagem enviada **não se edita nem apaga**.
- Se o laudo for retificado, a conversa antiga fica só para leitura.
- Participam: Médico(a), Coordenador(a) do laboratório, Bioquímico(a), Biomédico(a), Técnico(a) e Desenvolvedor.

---

## 9C. Pendências de APAC (Regulação e médico)

### 9C.1 Lado da Regulação

**Contexto:** detalhes da APAC e APACs → Pendências.

- Para devolver uma APAC ao médico: abra os **detalhes da APAC → "Encaminhar ao médico"**, escolha o **Médico**, o **Motivo** (Complemento de justificativa, Correção de dados, Documento faltante ou Outro) e escreva o que o sistema regulador pediu. Só existe **uma pendência aberta por APAC**.
- Anexos do pedido vão pelo **histórico** da APAC (PDF ou imagem, até 20 MB).
- Em **APACs → Pendências**, a situação é: **Aguardando leitura do médico**, **Lida**, **Revisada** (respondida, não quer dizer aprovada), **Concluída** ou **Retornada**.
- **"Visualizar resposta"** → concluir a pendência ou **pedir novo complemento**. Concluir **não muda o status** da APAC nem envia nada a sistema externo.
- Acessam: Desenvolvedor, Diretor Geral, Secretário(a), Regulador, Coordenador e Setor Administrativo.

### 9C.2 Lado do médico

**Contexto:** Prontuário → Pendências de APACs.

- Abra a pendência para ler o pedido, escreva a **resposta** (o rascunho se salva sozinho e a Regulação não o vê) e anexe o que precisar.
- **"Reenviar para a regulação"**: depois disso a resposta e os anexos **não mudam**.
- O médico não edita os dados da APAC por aqui.

---

## 9D. Retornos do paciente

### 9D.1 Pedir um retorno (médico)

**Contexto:** Prontuário → Retornos → "Pedir retorno".

- Escolha o **paciente** (entre os que têm laudo de exame que você pediu), o **motivo clínico** (só o médico vê), o local, o período sugerido e as **observações para a recepção** (não escreva informação clínica nelas).
- A recepção combina o horário com o paciente.

### 9D.2 Agendar e registrar (recepção)

**Contexto:** Prontuário → Retornos e Prontuário → Agendamentos.

- Acessam: Recepcionista, Coordenador, Setor Administrativo e Desenvolvedor.
- Em **Retornos**, abra o pedido para **Agendar** ou **Reagendar** (horário combinado e observação do contato), **Editar local** ou **Cancelar retorno** (com motivo; é definitivo).
- No dia marcado: **"Compareceu"** (encerra como realizado) ou **"Registrar ausência"** (pode reagendar).
- **Situações:** Aguardando contato, Agendado, Realizado, Ausente e Cancelado.
- **Agendamentos** mostra em calendário os retornos com horário marcado.
- A recepção **não vê o motivo clínico**. Não há exclusão.

---

## 9E. Ficha do paciente e ACS

### 9E.1 Corrigir a ficha do paciente

**Contexto:** botão "Ficha do paciente" na tela de APACs, ou "Abrir a ficha" quando há conflito de nome.

- Busque pelo **CPF ou CNS** e corrija **nome, CPF, CNS, telefone, data de nascimento ou município**, depois **"Salvar correção"**. A mudança vale em todo o sistema.
- O **"Histórico de correções"** guarda o que mudou, quem mudou e quando.
- Quem pode: Desenvolvedor, Regulador, Coordenador, Setor Administrativo, Recepcionista e equipe do laboratório.
- Nomes de pessoas são gravados **sem acento e sem cedilha**: é esperado.

### 9E.2 Agentes de saúde (ACS)

**Contexto:** Gerenciamento → Atalhos → ACS.

- **"Novo ACS"**: nome completo e **unidade de saúde** (obrigatória).
- ACS **desativado** não entra em APAC nova. **Excluir** só quando não há APAC com ele.
- Acesso total. Não há tela para cadastrar **unidade de saúde**: peça ao suporte.

---

## 9F. Meu perfil e Minha atividade

### 9F.1 Nome, foto e senha

**Contexto:** menu do usuário → "Meu perfil". Todos os cargos.

- **"Trocar foto":** PNG, JPEG ou WEBP; ajuste o recorte e **"Salvar foto"**. Dá para trocar, não para remover.
- **Nome:** **"Salvar nome"**. Só **uma vez a cada 72 horas**; fica em maiúsculas.
- **Senha:** informe a **senha atual** e a nova (mínimo **8 caracteres**, diferente da atual) e clique em **"Trocar senha"**. Os outros dispositivos conectados são desconectados.
- Cargo e município **não** podem ser alterados ali.

### 9F.2 Minha atividade

**Contexto:** menu do usuário → "Minha atividade".

- Mostra o que **você** fez no sistema, do mais recente para o mais antigo.

---

## 10. Usuários

### 10.1 O que é e quem acessa

**Contexto:** módulo Usuários (endereço interno `/usuarios`). Fora do menu lateral.

- **Subtítulo:** "Contas com acesso ao sistema de regulação."
- **Quem acessa:** acesso total. O caminho é **Gerenciamento → Atalhos → Usuários**.
- A tabela "Contas cadastradas" mostra **Nome**, **Perfil** (cargo) e **Criada em**. **O CPF nunca é exibido.** A lista vem em ordem alfabética, 20 por página.

### 10.2 Cadastrar um usuário

**Contexto:** botão "Novo usuário".

1. Em Usuários, clique em **"Novo usuário"**.
2. Preencha: **Nome completo**, **CPF** (só números; é o **login** e precisa ser **único** no município), **Perfil de acesso** (cargo), **Senha** e **Confirmar senha**.
3. Clique em **"Criar conta"**.

Resultado: "Usuário criado — [nome] já pode acessar o sistema."

Regras e erros:

- **"As senhas não conferem."** Digite a mesma senha nos dois campos.
- O **Perfil de acesso** define o que a conta pode acessar (seção 2).
- **Só o Desenvolvedor** pode criar contas com o cargo Desenvolvedor.
- **CPF já cadastrado:** o sistema recusa (um CPF só pode ter uma conta por município).
- "Não foi possível criar a conta": a mensagem abaixo explica o motivo.
- **"Voltar"** retorna à lista sem salvar.

### 10.3 Excluir um usuário

**Contexto:** lixeira na tabela de usuários.

- Só aparece para **Desenvolvedor** e **Secretário(a)**.
- **Nunca** aparece na **própria conta**.
- Só o Desenvolvedor exclui outro Desenvolvedor.
- O sistema não deixa excluir o **último gestor** do município. A exclusão é registrada na auditoria.

### 10.4 O que a tela de Usuários não faz

**Contexto:** limites do módulo.

- **Não altera cargo**, nome, CPF ou senha de uma conta de outra pessoa. Cada um troca o próprio nome e senha em **Meu perfil** (seção 9F); cargo e CPF, só com o **suporte** (seção 17).
- **Não existe "esqueci minha senha"**: a redefinição é feita pelo suporte.

---

## 11. Auditoria

### 11.1 O que é

**Contexto:** tela Auditoria (endereço interno `/auditoria`). Fora do menu lateral.

- **Subtítulo:** "Quem fez o quê neste município, em todos os módulos ou em um de cada vez."
- **Quem acessa:** **Desenvolvedor, Secretário(a) e Diretor Geral.**
- **Caminho:** Gerenciamento → cartão "Auditoria" → **"Abrir auditoria completa"**.

### 11.2 Como usar

**Contexto:** registro de atividade.

- A lista **"Registro de atividade"** mostra os registros **mais recentes primeiro**, 20 por página.
- **Filtro "Módulo":** Acesso, Usuários, Perfil, Pacientes e ACS, APACs, Documentos, Almoxarifado, Vacinação infantil, Laboratório, Prontuário, Assistente ou Suporte da plataforma. **Filtro "Ação":** o tipo de ação.
- **Filtro por pessoa:** **clique no nome** de quem fez a ação para ver só as ações dessa pessoa. O filtro aparece como "Só [nome]" e tem um **X** para remover.
- **"Limpar filtros"** remove tudo. Sem resultados: "Nenhum registro — Nada corresponde aos filtros escolhidos."
- O registro **não mostra o endereço de IP** nem o nome de pacientes: o alvo aparece só de forma genérica (ex.: "abriu o PDF de uma APAC").

### 11.3 O que fica registrado

**Contexto:** lista de ações auditadas.

- **Acessos:** entrar no sistema; **tentativa de acesso que falhou**.
- **Usuários:** criar e excluir.
- **APACs:** cadastrar, editar, excluir, **enviar PDF** e **abrir PDF**.
- **Documentos:** cadastrar, editar e excluir.
- **Almoxarifado:** cadastrar, editar e excluir item; enviar foto; **registrar entrada/saída**; anexar comprovante.
- **Laboratório:** criar ficha, agendar e encaixar, enviar, liberar, recusar e retificar laudo, abrir a ficha e o PDF de um laudo, movimentar estoque e equipamentos. Nunca aparecem nome, documento, telefone nem o conteúdo do laudo.
- **Prontuário:** abrir laudo e prontuário de paciente, gerar o PDF, evoluções, pendências de APAC e retornos. Nunca aparece texto clínico.
- **Perfil, pacientes e ACS:** troca de nome, foto e senha; correção de ficha; cadastro de ACS.
- **Vacinação:** cadastrar e editar criança; inativar e reativar; **abrir a ficha da criança**; concluir acompanhamento; anotação fora do plano; agendar, reagendar e cancelar dose; registrar e **corrigir** aplicação; criar, editar e restaurar dose do calendário; cadastrar e alterar vacina e profissional.
- **Suporte da plataforma:** ações feitas pela equipe de suporte no município (cadastro do município, criar, alterar e excluir usuário, **redefinir senha**, cadastrar e alterar ACS). Aparecem na aba **"Suporte"** do cartão de Auditoria, **por 30 dias**.
- Algumas ações aparecem sem nome de usuário: ações do suporte (o autor fica nos detalhes), de usuário já excluído e tentativas de login com CPF desconhecido.

---

## 12. Sino de notificações

### 12.1 O que é

**Contexto:** ícone de sino no cabeçalho.

- Mostra **alertas calculados na hora**. **Não existe "marcar como lida":** o alerta **some sozinho** quando o problema é resolvido (por exemplo, quando o estoque é reposto ou a APAC deixa de estar na fila).
- O número vermelho é o total de alertas (aparece **99+** acima disso). Sem alertas: **"Nenhum alerta — Nada pendente no momento."**
- Atualiza sozinho a cada **1 minuto** enquanto a aba está aberta.
- **Quem tem sino:** todos os cargos, menos **Dentista**. Cada um vê só os grupos do seu cargo.

### 12.2 Grupos de alerta

**Contexto:** o que aparece no sino e para onde cada clique leva.

| Grupo                               | O que mostra                                       | Quem vê                                                          | Ao clicar                  |
| ----------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------- | -------------------------- |
| **Estoque baixo**                   | Produtos abaixo do mínimo                          | Acesso total                                                     | Almoxarifado               |
| **APACs urgentes na fila**          | APACs Urgentes pendentes, inseridas ou em análise  | Acesso total                                                     | APACs, com os detalhes     |
| **Pendências para responder**       | APACs devolvidas ao médico                         | Médico(a) e Desenvolvedor                                        | Prontuário → Pendências    |
| **Respostas para conferir**         | Respostas do médico                                | Acesso total                                                     | APACs → Pendências         |
| **Retornos a contatar**             | Retornos aguardando contato ou com ausência        | Recepcionista, Coordenador, Setor Administrativo e Desenvolvedor | Prontuário → Retornos      |
| **Estoque baixo no laboratório**    | Insumos do laboratório abaixo do mínimo            | Equipe do laboratório, Coordenador e Desenvolvedor               | Laboratório → Almoxarifado |
| **Laudos para conferir**            | Laudos enviados, sem liberação nem recusa          | Bioquímico(a), Biomédico(a) e Coordenador(a) do laboratório      | Laboratório → Laudos       |
| **Laudos recusados**                | Recusados que ainda não foram reenviados           | Quem envia laudo                                                 | Laboratório → Laudos       |
| **Vacinas atrasadas**               | Doses não aplicadas com data anterior a hoje       | Quem acessa a Vacinação                                          | Ficha da criança           |
| **Vacinas para hoje**               | Doses não aplicadas agendadas para hoje            | Quem acessa a Vacinação                                          | Ficha da criança           |
| **Conclusão de vacinação pendente** | Crianças com todas as doses obrigatórias aplicadas | Quem acessa a Vacinação                                          | Ficha da criança           |

- Cada grupo mostra os **primeiros** e um link para a lista completa.
- Alertas de **suporte** (ações da equipe do ICOS no município) **não entram no sino**; aparecem no Gerenciamento.

---

## 13. Perguntas frequentes (passo a passo)

### 13.1 Onde ficam as APACs pendentes?

**Contexto:** APACs com status pendente.

Em **APACs**, use o filtro **Status = Pendente** (ou clique no cartão **"Pendentes"**). Para a fila de análise, use também **Inserido** e **Em análise**. A página **APACs → Pendências** mostra as APACs encaminhadas ao médico (seção 9C).

### 13.2 Como corrijo o status de uma APAC?

**Contexto:** APACs → editar.

Na linha da APAC, clique no **lápis (Editar)**, troque o campo **"Situação"** e clique em **"Salvar"**.

### 13.3 Cadastrei uma APAC com o CPF errado. E agora?

**Contexto:** CPF, CNS, nascimento e município são da ficha do paciente.

Quem tem permissão usa **APACs → "Ficha do paciente"**, busca pelo documento, corrige e clica em **"Salvar correção"** (seção 9E.1). Os demais pedem à recepção, à regulação ou ao suporte. A **prioridade** não se edita: só excluindo e cadastrando de novo.

### 13.4 Como anexar o PDF depois de cadastrar?

**Contexto:** PDF depois do cadastro.

APACs → lápis **Editar** → seção **"Documento (PDF)"** → **"Anexar PDF"**. Envia na hora, sem "Salvar".

### 13.5 Como dar entrada ou saída de material?

**Contexto:** almoxarifado.

Almoxarifado → clique no produto → **Entrada** ou **Saída** → quantidade e origem/destino → **"Confirmar"**. Atalho: Gerenciamento → Atalhos → **"Entrada/saída"**. Detalhes na seção 6.3.

### 13.6 Por que não consigo editar a quantidade em estoque?

**Contexto:** regra do estoque.

O estoque só muda por **entrada ou saída**, para manter o histórico correto. Edite o produto apenas para nome, tipo, situação, mínimo e foto.

### 13.7 Como gerar um relatório em PDF?

**Contexto:** relatórios.

Relatórios → escolha o **Período** (opcional; padrão é o mês atual) → **"Exportar PDF"** → na janela de impressão do navegador, **"Salvar como PDF"**.

### 13.8 Como cadastro um documento e pego o protocolo?

**Contexto:** documentos.

Documentos → formulário **"Cadastro de novo documento"** → Tipo, Destino, (Observação e PDF opcionais) → **"Cadastrar documento"**. O protocolo aparece na mensagem de confirmação e na tabela (para quem vê a lista).

### 13.9 Como crio o acesso de um novo funcionário?

**Contexto:** novo usuário.

Quem tem acesso total: **Gerenciamento → Atalhos → Usuários → "Novo usuário"**. Informe nome, CPF, perfil e senha. O funcionário entra com o **CPF** e a senha cadastrada, no endereço do município.

### 13.9.1 Esqueci a senha / preciso mudar o cargo de alguém.

**Contexto:** ações que só o suporte faz.

Não há essas opções nas telas. Oriente a procurar o **suporte** (seção 17).

### 13.10 O sistema pediu para entrar de novo sozinho.

**Contexto:** sessão expirada.

A sessão dura **1 hora**. Entre de novo; o sistema volta para onde você estava. Conclua os cadastros sem deixar a tela parada.

### 13.11 A página ficou em branco ou aparece "Algo deu errado".

**Contexto:** erro inesperado.

1. Recarregue a página (F5).
2. Se persistir, saia e entre de novo.
3. Se ainda assim ocorrer, acione o **suporte** informando a **tela** e o que estava fazendo. **Não envie dados de pacientes.**
4. Se o navegador tem tradução automática (Google Tradutor) ligada, **desligue**: ela pode quebrar a tela.

### 13.12 Como mudo para o tema escuro?

**Contexto:** tema.

Menu do usuário (canto superior direito) → **Tema** → Escuro. Atalho: tecla **D** (fora de campos de digitação).

### 13.13 Como escondo o menu lateral?

**Contexto:** menu lateral.

Botão de menu no canto superior esquerdo. Recolhido, o menu mostra só os ícones.

---

## 14. Glossário

**Contexto:** significado de termos usados no ICOS.

- **APAC:** Autorização de Procedimento Ambulatorial de Alta Complexidade.
- **ACS:** Agente Comunitário de Saúde. Na APAC, o ACS responsável pelo paciente.
- **Unidade de saúde:** posto ou PSF ligado ao ACS e à APAC.
- **Evolução clínica:** registro do atendimento feito pelo médico no Prontuário.
- **CNS:** Cartão Nacional de Saúde (15 dígitos).
- **CPF:** Cadastro de Pessoa Física (11 dígitos).
- **SISREG:** sistema de regulação em que as APACs são inseridas (referido no status "Inserido").
- **OCI:** Oferta de Cuidados Integrados; aparece no nome de alguns procedimentos.
- **PNI:** Programa Nacional de Imunizações; o calendário de vacinação segue o PNI.
- **Regulação:** análise e encaminhamento das solicitações de procedimentos.
- **CI:** Comunicação Interna (tipo de documento).
- **Protocolo:** número gerado pelo sistema ao cadastrar um documento.
- **Estoque mínimo:** quantidade abaixo da qual o produto entra em alerta.
- **Tenant / município:** cada prefeitura tem o seu ambiente separado.
- **Laudo:** documento em PDF com o resultado de exames; passa por envio, conferência, liberação (ou recusa) e, se preciso, retificação (seção 9A.5).
- **Encaixe:** agendamento acima da capacidade de um horário lotado, autorizado pelo Coordenador(a) do laboratório.

---

## 15. Mensagens da tela e o que fazer

**Contexto:** tabela de mensagens frequentes.

| Mensagem                                 | O que significa                                | O que fazer                                          |
| ---------------------------------------- | ---------------------------------------------- | ---------------------------------------------------- |
| Acesso negado                            | O cargo não inclui aquela tela                 | Seção 2.5; "Ir para a minha área"                    |
| Não foi possível entrar                  | Login recusado                                 | Confira CPF, senha e o endereço do município         |
| Município não encontrado                 | Endereço sem prefeitura                        | Confira o endereço                                   |
| Acesso suspenso                          | Município suspenso                             | Suporte (seção 17)                                   |
| Campos obrigatórios                      | Faltam campos                                  | Preencha os destacados                               |
| Informe o CNS ou o CPF                   | APAC sem identificação                         | Preencha um dos dois                                 |
| CPF inválido / O CNS deve ter 15 dígitos | Documento incorreto                            | Corrija o número                                     |
| Arquivo inválido                         | Arquivo não é PDF (ou imagem, no almoxarifado) | Escolha o tipo certo; foto de movimentação até 10 MB |
| O envio do PDF falhou                    | O registro foi salvo, o arquivo não            | "Tentar reenviar" ou anexar depois pelo Editar       |
| Estoque insuficiente para esta saída     | Saída maior que o saldo                        | Atualize e use o saldo atual                         |
| As senhas não conferem                   | Confirmação diferente                          | Digite igual nos dois campos                         |
| Nenhuma APAC encontrada                  | Filtro sem resultado                           | Ajuste ou limpe os filtros                           |
| Não foi possível carregar [algo]         | Falha ao buscar dados                          | Botão de atualizar; recarregue a página; suporte     |
| Nenhum alerta                            | Sem pendências no sino                         | Nada a fazer                                         |

---

## 16. Privacidade e segurança (o que o usuário precisa saber)

**Contexto:** cuidados com dados pessoais de saúde.

- **CPF, CNS e informação clínica** são dados sensíveis de saúde. Só aparecem a quem tem permissão, e nunca no endereço do navegador.
- A **busca** das tabelas de APACs é por nome ou código; CPF e CNS só são usados na ficha do paciente, no Prontuário → Pacientes e nas fichas do laboratório.
- **Tudo é auditado:** entradas no sistema, abertura de PDFs, fichas e prontuários e alterações. Cada ação fica ligada à conta de quem a fez. **Não compartilhe sua senha.**
- A sessão **termina ao fechar a aba** e após 1 hora. Em computador compartilhado, use sempre **"Sair"**.
- O assistente **não vê** dados do sistema e **não deve receber** dados pessoais.

---

## 17. Suporte

**Contexto:** como falar com a equipe do ICOS. Dados exibidos no menu lateral, grupo **"Suporte"**.

- **E-mail:** italo.oliveira@wirgo.com.br (abre o Gmail com o destinatário preenchido).
- **WhatsApp:** +55 (83) 9379-4071 (abre a conversa com a mensagem "Olá, gostaria de iniciar um atendimento de suporte.").
- **O suporte resolve:** redefinição de senha esquecida, mudança de cargo, município suspenso, cadastro de unidade de saúde, erros que persistem após recarregar a página e dúvidas que este assistente não resolve.
- **Ao pedir ajuda, informe:** o município, o **cargo** (perfil), a **tela**, o que tentou fazer e a mensagem exibida. **Não envie CPF, CNS ou nome de pacientes.**
- A **versão do sistema** aparece no rodapé do menu lateral (hoje 2.1.0).

---

## 18. Pontos a validar antes de publicar este documento

**Contexto:** notas internas para quem mantém o RAG. **Não indexar este bloco no assistente.**

1. **Contato de suporte (seção 17):** copiado do menu lateral do código. Confirmar se é o contato oficial a divulgar.
2. **"Enviada" e "Finalizada" (seção 4.7):** o guia da tela tem 7 etapas, mas os status gravados são 7 diferentes (Pendente, Inserido, Em análise, Aprovada, Cancelada, Negada, Entregue). Confirmar com o produto a correspondência (por exemplo, se "Finalizada" = "Entregue") antes de o assistente afirmá-la.
3. **Prontuário:** os textos do lado do médico e da recepção vieram das telas do front `main` de 30/12/2026; conferir na tela se algum fluxo mudar.
4. **Agenda da Vacinação (seção 9.8):** descrita a partir do contrato do backend e dos textos da tela; conferir a aparência final (calendário mensal e lista do dia).
5. **Botão "Ajuda" do cabeçalho:** ainda não faz nada; o assistente abre pelo botão flutuante.
6. **Alterar cargo e redefinir senha:** hoje só pelo suporte. Se a tela de Usuários ganhar essas ações, atualizar as seções 2.6, 10.4 e 13.9.1.
7. **Manutenção:** gerar este documento de novo sempre que mudarem permissões (`src/lib/permissions.ts`), o menu (`src/components/layout/app-sidebar.tsx`) ou os comunicados do backend em `.docs/att-backend/`.
8. **Para o assistente saber o cargo:** o aplicativo pode enviar **apenas o cargo** (não o CPF, nome ou token) junto com a pergunta, para as respostas de acesso da seção 2 saírem sem perguntar ao usuário.
