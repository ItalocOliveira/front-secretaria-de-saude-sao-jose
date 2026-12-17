# Perguntas frequentes do ICOS (respostas fixas)

> Derivado de [contexto-rag-icos.md](contexto-rag-icos.md). Respostas curtas e prontas para o assistente (Dona Iquinha) usar quase literalmente.
> Cada item tem: **Pergunta**, **Variações** (outras formas de perguntar, úteis para a busca) e **Resposta**.
> Regra geral: o assistente só orienta; nunca pede nem recebe CPF, CNS, senha ou nome de paciente. Quando a resposta depende do cargo, ele pergunta: "Qual é o seu perfil? Ele aparece no canto superior direito, ao lado do seu avatar."
> Itens marcados com ⚠️ dependem de decisão ainda aberta (seção 18 do contexto).

---

## A. Acesso e conta

### 1. Como entro no sistema?

**Variações:** como faço login; onde digito meu CPF; qual o endereço do sistema.
**Resposta:** Abra o endereço da sua prefeitura (`<municipio>.<uf>.icosaude.com.br`), digite o **CPF** (só números) e a **senha**, e clique em **"Entrar"**. O ícone de olho mostra ou oculta a senha. A conta vale só para o município do endereço.

### 2. Aparece "Não foi possível entrar". O que faço?

**Variações:** login não funciona; senha errada; CPF não reconhecido.
**Resposta:** Confira o CPF e a senha, e se você está no endereço da **sua** prefeitura (a conta é de um município só). A mensagem logo abaixo do aviso explica o motivo. Se continuar, procure o gestor do município ou o suporte.

### 3. Esqueci minha senha.

**Variações:** como recuperar a senha; trocar a senha.
**Resposta:** Não existe "esqueci minha senha" na tela. A redefinição é feita pelo **suporte** (e-mail italo.oliveira@wirgo.com.br ou WhatsApp +55 (83) 9379-4071). Informe município, cargo e que precisa redefinir a senha. Não envie a senha antiga.

### 4. O sistema me desconectou sozinho.

**Variações:** voltou para o login; sessão expirou; perdi o que digitei.
**Resposta:** A sessão dura **1 hora** e termina também ao fechar a aba. Entre de novo: o sistema leva você de volta à tela em que estava. Dados de um cadastro não concluído se perdem, então finalize os cadastros sem deixar a tela parada.

### 5. Aparece "Município não encontrado".

**Resposta:** O endereço digitado não corresponde a nenhuma prefeitura cadastrada. Confira o endereço (`<municipio>.<uf>.icosaude.com.br`).

### 6. Aparece "Acesso suspenso".

**Resposta:** O acesso do município está suspenso na plataforma. Só o **suporte do ICOS** resolve.

### 7. Abri o site e só vejo uma página com a logo, sem login.

**Resposta:** Você está no endereço geral do ICOS. Acesse pelo endereço da sua prefeitura: `<municipio>.<uf>.icosaude.com.br`.

### 8. Como saio do sistema?

**Resposta:** Menu do usuário (canto superior direito) → **"Sair"**. Em computador compartilhado, sempre use "Sair".

### 9. Como mudo para o tema escuro?

**Resposta:** Menu do usuário → **Tema** → Claro, Escuro ou Sistema. Atalho: tecla **D** (não funciona enquanto você digita em um campo).

### 10. Como recolho o menu lateral?

**Resposta:** Pelo botão de menu no canto superior esquerdo. Recolhido, ele mostra só os ícones.

---

## B. Permissões ("por que não tenho acesso?")

### 11. Aparece "Acesso negado". O que significa?

**Resposta:** O cargo da sua conta não inclui aquela tela. Não é erro do sistema nem de internet. Clique em **"Ir para a minha área"**. Isso costuma acontecer ao abrir um link ou favorito antigo de uma área que não é do seu cargo.

### 12. Por que não vejo a tela de Gerenciamento?

**Resposta:** O Gerenciamento é de quem tem acesso total (Desenvolvedor, Diretor Geral, Secretário(a), Regulador, Coordenador e Setor Administrativo). Médico(a), Enfermeiro(a), Dentista e Recepcionista começam em **APACs**.

### 13. Onde fica a tela de Usuários? Não está no menu.

**Resposta:** Ela não fica no menu lateral. O caminho é **Gerenciamento → cartão "Atalhos" → "Usuários"**. Só aparece para quem tem acesso total.

### 14. Onde fica a Auditoria? Não está no menu.

**Resposta:** O caminho é **Gerenciamento → cartão "Auditoria" → "Abrir auditoria completa"**. Só Desenvolvedor, Secretário(a) e Diretor Geral acessam.

### 15. Por que não vejo o Almoxarifado?

**Resposta:** A Recepcionista não tem acesso ao Almoxarifado. Os demais cargos têm.

### 16. Por que não vejo Relatórios?

**Resposta:** Médico(a), Enfermeiro(a) e Dentista não têm acesso a Relatórios. Os demais cargos têm.

### 17. Por que não vejo Vacinação infantil? ⚠️

**Resposta:** O módulo está **em fase de teste** e hoje só os perfis Desenvolvedor e Tester o acessam. Os outros cargos vão receber o acesso no lançamento. Não é falha da sua conta.

### 18. Em Documentos só vejo o formulário, sem a lista.

**Resposta:** É o comportamento da **Recepcionista**: ela cadastra documentos, mas não vê, edita nem exclui os já cadastrados.

### 19. Por que não aparece o botão de excluir?

**Resposta:** Em **APACs**, a Recepcionista não exclui. Em **Usuários**, só Desenvolvedor e Secretário(a) excluem, e nunca a própria conta. Em **Documentos**, quem só cadastra (Recepcionista) não tem a lista.

### 20. Não vejo os cartões de resumo (Total, Pendentes...) em APACs.

**Resposta:** Eles aparecem só para quem pode gerar relatório (acesso total e Recepcionista). Médico(a), Enfermeiro(a) e Dentista não os veem.

### 21. Por que não tenho o sino de notificações?

**Resposta:** O sino é para quem tem acesso total. Médico(a), Enfermeiro(a), Dentista e Recepcionista não o recebem.

### 22. Por que não consigo criar um usuário com o cargo Desenvolvedor?

**Resposta:** Só o Desenvolvedor cria outro Desenvolvedor.

### 23. Como consigo acesso a uma tela que não vejo?

**Resposta:** O assistente não altera permissões. Peça ao **Secretário(a) de Saúde** ou ao **Diretor Geral**: eles podem **cadastrar uma conta nova** com o cargo adequado (Gerenciamento → Atalhos → Usuários). Mudar o cargo de uma conta que já existe só o **suporte** faz.

### 24. Posso usar o login de outra pessoa para acessar?

**Resposta:** Não. Cada ação é registrada na auditoria com o nome de quem a fez. Peça acesso próprio (pergunta 23).

---

## C. APACs

### 25. Como cadastro uma APAC?

**Resposta:** **APACs → "Nova APAC"**, em 3 etapas:

1. **Paciente:** nome completo, **CNS ou CPF** (pelo menos um), data de nascimento e município.
2. **Solicitação:** tipo de procedimento, ACS responsável e prioridade (Urgente ou Eletivo); observação é opcional.
3. **Revisão:** confira, anexe o PDF (opcional) e clique em **"Cadastrar APAC"**.
   Os dados só são salvos no final. O status inicial é sempre **Pendente**.

### 26. Preciso informar CPF e CNS?

**Resposta:** Basta **um dos dois**. CNS tem 15 números; CPF tem 11 e precisa ser válido. Só números.

### 27. Aparece "Informe o CNS ou o CPF".

**Resposta:** Preencha pelo menos um dos dois campos na etapa Paciente.

### 28. Aparece "Campos obrigatórios".

**Resposta:** Há campos destacados sem preencher. Preencha os destacados para continuar.

### 29. Como anexo o PDF da APAC?

**Resposta:** No cadastro: etapa **Revisão → Documento (PDF)**. Depois do cadastro: na linha da APAC, **lápis (Editar) → "Documento (PDF)" → "Anexar PDF"** (ou "Substituir PDF"). O envio acontece na hora, sem precisar de "Salvar". Só aceita arquivo **.pdf**.

### 30. Aparece "O envio do PDF falhou". Cadastro de novo?

**Resposta:** **Não.** A APAC já foi cadastrada, só o arquivo não subiu. Use **"Tentar reenviar"**, ou **"Continuar sem PDF"** e anexe depois pelo lápis (Editar).

### 31. Como vejo o PDF de uma APAC?

**Resposta:** Na tabela, clique no ícone **"Ver PDF"** (só aparece quando há PDF). Abre em uma nova aba. Cada abertura fica registrada na auditoria.

### 32. Como acho as APACs pendentes? Sumiu a tela "Pendências".

**Resposta:** A tela foi removida. Em **APACs**, use o filtro **Status = Pendente** ou clique no cartão **"Pendentes"**. Para a fila de análise, use também **Inserido** e **Em análise**.

### 33. Como busco uma APAC pelo CPF ou CNS?

**Resposta:** Não é possível. A busca é **só pelo nome do paciente**, por segurança dos dados. Combine com os filtros de status, prioridade, município e período.

### 34. Como mudo o status de uma APAC?

**Resposta:** Na linha da APAC, **lápis (Editar) → campo "Situação" → "Salvar"**.

### 35. O que significa cada status?

**Resposta:**

- **Pendente:** cadastrada, aguardando ser inserida ou enviada para análise (status inicial).
- **Inserido:** inserida no sistema de regulação (SISREG).
- **Em análise:** em análise por algum motivo.
- **Aprovada:** solicitação aprovada.
- **Negada** e **Cancelada:** não seguiu adiante.
- **Entregue:** entregue ao paciente (etapa final no sistema).
  Pendente, Inserido e Em análise contam como "na fila".

### 36. Como marco uma APAC como "Enviada" ou "Finalizada"? ⚠️

**Resposta:** "Enviada" e "Finalizada" são etapas do cartão-guia **"Fluxo da APAC"**, que serve só de referência. No campo "Situação" você escolhe entre os status da pergunta 35. Em caso de dúvida sobre qual usar, confirme com a coordenação.

### 37. Cadastrei com CPF, CNS, data de nascimento ou prioridade errados. Dá para corrigir?

**Resposta:** Esses campos **não são editáveis**. Quem pode excluir a APAC (nos detalhes) pode excluir e cadastrar de novo. Os demais devem falar com a coordenação ou o suporte.

### 38. O que dá para editar em uma APAC?

**Resposta:** Nome, tipo de procedimento, ACS, município, situação, observação e PDF. Observação em branco remove a observação.

### 39. Como excluo uma APAC?

**Resposta:** Abra os **detalhes** da APAC e use o botão de excluir (só para quem tem permissão; a Recepcionista não tem). A exclusão é **definitiva**.

### 40. O que quer dizer prioridade Urgente e Eletivo?

**Resposta:** É a prioridade informada no cadastro. **Urgente** aparece nos alertas do sino e do Gerenciamento enquanto a APAC estiver na fila. Não é possível mudar a prioridade depois.

### 41. Como filtro por município, período ou prioridade?

**Resposta:** Na linha de filtros acima da tabela: **Status**, **Prioridade**, **Município** (inclui "Sem município") e **Período**. Use **"Limpar filtros"** para voltar ao normal.

---

## D. Gerenciamento e notificações

### 42. O que é a tela de Gerenciamento?

**Resposta:** É o painel do mês atual para quem tem acesso total: indicadores, gráficos de APACs, urgentes na fila, estoque abaixo do mínimo, almoxarifado, atalhos e auditoria.

### 43. Como faço para ver só as APACs de um status no gráfico?

**Resposta:** No gráfico **"APACs por status"**, clique na fatia desejada. Você vai para APACs já filtrada por aquele status.

### 44. Como marco uma notificação como lida?

**Resposta:** Não existe "marcar como lida". O alerta **some sozinho** quando o problema é resolvido (estoque reposto, APAC fora da fila, dose aplicada).

### 45. O que aparece no sino?

**Resposta:** **Estoque baixo**, **APACs urgentes na fila** e, para quem acessa a Vacinação, **Vacinas atrasadas**, **Vacinas para hoje** e **Conclusão de vacinação pendente**. Clicar em um alerta abre a tela já filtrada. O sino atualiza a cada 1 minuto.

---

## E. Almoxarifado

### 46. Como cadastro um produto?

**Resposta:** **Almoxarifado → "Novo produto"**. Preencha nome, tipo, quantidade inicial, quantidade mínima, descrição (opcional) e foto (opcional). Com quantidade inicial maior que zero, o sistema registra uma entrada "Estoque inicial" automaticamente.

### 47. Como dou entrada ou saída de material?

**Resposta:** Abra o produto (clique na linha) → **Entrada** ou **Saída** → quantidade (número inteiro) e **origem/destino** (obrigatório) → **"Confirmar"**. Atalho: Gerenciamento → Atalhos → "Entrada/saída". A foto comprovante é opcional.

### 48. Por que não consigo editar a quantidade em estoque?

**Resposta:** O estoque só muda por **entrada ou saída**, para manter o histórico correto. No "Editar produto" a quantidade aparece só para leitura.

### 49. Aparece "Estoque insuficiente para esta saída".

**Resposta:** A quantidade pedida é maior que o saldo atual (alguém pode ter retirado antes). Atualize a tela e informe uma quantidade até o saldo.

### 50. Esqueci de anexar a foto comprovante. Posso anexar depois?

**Resposta:** Pode. Abra os detalhes da movimentação e anexe o comprovante. **Depois de anexado, não dá para trocar.**

### 51. Errei ao cadastrar o produto e a foto não subiu.

**Resposta:** O produto **já foi cadastrado**. Reenvie a foto pelo produto (Detalhes ou Editar). Não cadastre de novo.

### 52. O que é "quantidade mínima"?

**Resposta:** É o limite que dispara o alerta de **Estoque baixo** quando o saldo fica abaixo dele. **0** significa que não há alerta para o produto. Pode ser alterada em **Editar produto**.

### 53. O que significam "Sem estoque", "Estoque baixo" e "Normal"?

**Resposta:** **Sem estoque:** saldo zero. **Estoque baixo:** saldo abaixo do mínimo. **Normal:** saldo no mínimo ou acima.

### 54. Por que as colunas da tabela mudam quando escolho outro período?

**Resposta:** O filtro **Período** (padrão: últimos 7 dias) define Saldo anterior, Entradas, Saídas e Saldo do intervalo.

### 55. Como excluo um produto?

**Resposta:** Detalhes do produto → **"Excluir"**. A confirmação avisa que a ação **não pode ser desfeita**.

---

## F. Documentos e protocolos

### 56. Como cadastro um documento e pego o protocolo?

**Resposta:** **Documentos → "Cadastro de novo documento"**: escolha **Tipo** e **Destino** (em "Outro", informe qual), preencha observação e PDF se quiser, e clique em **"Cadastrar documento"**. O protocolo é gerado pelo sistema e aparece na mensagem de confirmação.

### 57. Posso digitar ou editar o número e o protocolo?

**Resposta:** Não. O número (por tipo e por ano) e o protocolo (mês + ano + 5 dígitos) são gerados automaticamente. O mesmo protocolo pode se repetir entre tipos diferentes.

### 58. Troquei o tipo do documento e o número mudou.

**Resposta:** É esperado: trocar o tipo **renumera** o documento. O destino não é editado por essa janela.

### 59. Quais são as situações de um documento?

**Resposta:** **Solicitado**, **Atendido**, **Negado** e **Finalizado**.

### 60. O envio do PDF do documento falhou.

**Resposta:** O documento **já foi cadastrado**. Use **"Tentar reenviar"** ou **"Continuar sem PDF"**. Não cadastre de novo.

### 61. Como excluo um documento?

**Resposta:** Na lista (para quem a vê), use o botão de excluir da linha. Apaga o registro **e o PDF** e não tem como desfazer. A Recepcionista não tem lista nem exclusão.

---

## G. Relatórios

### 62. Como gero um relatório em PDF?

**Resposta:** **Relatórios** → escolha o **Período** (sem escolher, vale o mês atual; máximo de **366 dias**) → **"Exportar PDF"** → na janela de impressão, escolha **"Salvar como PDF"**.

### 63. O PDF saiu cortado ou sem os gráficos.

**Resposta:** Na janela de impressão, deixe a escala em "Padrão" e ligue **"Gráficos de fundo"**.

### 64. Não aparece a parte do almoxarifado no relatório.

**Resposta:** Essa seção só aparece para quem acessa o almoxarifado. A Recepcionista recebe só a parte de APACs.

### 65. Aparece "Não foi possível gerar o relatório".

**Resposta:** Confira se o período tem **no máximo 366 dias** e tente de novo. Se persistir, acione o suporte.

### 66. Qual a diferença entre "Status no período" e "Status geral"?

**Resposta:** **Status no período** mostra a situação atual das APACs criadas no período escolhido. **Status geral** mostra toda a base do município, sem data.

---

## H. Usuários

### 67. Como crio o acesso de um novo funcionário?

**Resposta:** Quem tem acesso total: **Gerenciamento → Atalhos → Usuários → "Novo usuário"**. Informe nome completo, CPF (é o login e é único), perfil de acesso, senha e confirmação, e clique em **"Criar conta"**.

### 68. Aparece "As senhas não conferem".

**Resposta:** Digite exatamente a mesma senha nos campos "Senha" e "Confirmar senha".

### 69. O CPF já está cadastrado.

**Resposta:** Um CPF só pode ter uma conta por município. Se a pessoa já tem conta, use a existente; se precisar de outro cargo ou de redefinir a senha, fale com o suporte.

### 70. Posso mudar o cargo ou a senha de uma conta existente?

**Resposta:** Não pela tela de Usuários, que só cadastra e exclui. Para isso, acione o **suporte**.

### 71. Quem pode excluir um usuário?

**Resposta:** Só **Desenvolvedor** e **Secretário(a)**. Nunca a própria conta, e só o Desenvolvedor exclui outro Desenvolvedor. A exclusão fica registrada na auditoria.

---

## I. Auditoria

### 72. O que a auditoria mostra?

**Resposta:** Quem fez o quê no município: acessos, usuários, APACs (inclusive abertura de PDF), documentos, almoxarifado, vacinação e ações do suporte, dos mais recentes para os mais antigos. Não mostra IP nem nome de pacientes.

### 73. Como filtro por pessoa ou por tipo de ação?

**Resposta:** Use o filtro **"Ação"** (agrupado por área) ou **clique no nome** de quem fez a ação. Use **"Limpar filtros"** para voltar.

---

## J. Vacinação infantil (módulo em teste) ⚠️

### 74. Para que serve o módulo de Vacinação infantil?

**Resposta:** Para acompanhar a vacinação de crianças de **0 a 24 meses**, com agendamento e registro das aplicações, seguindo o calendário nacional (PNI) do município. Hoje está em teste (pergunta 17).

### 75. Como cadastro uma criança?

**Resposta:** **Vacinação infantil → aba Crianças → "Nova criança"**. Informe nome, nascimento, CPF ou CNS (opcional), responsável, telefone, alergia (se houver, descreva) e observações. Criança com mais de 24 meses não pode ser cadastrada. O sistema gera as doses do calendário automaticamente.

### 76. Como agendo uma dose?

**Resposta:** Abra a **ficha da criança** (clique no nome) e use **Agendar** na dose. Informe a data prevista (não pode ser passada) e o horário (opcional). A aba **Agenda** só mostra o que já foi agendado.

### 77. Como registro que a dose foi aplicada?

**Resposta:** Na ficha da criança, **Registrar aplicação**: informe a data (não futura), o **profissional responsável** (obrigatório) e observações (opcional). Pode aplicar fora de ordem. Se a idade estiver fora da janela recomendada, aparece só um aviso.

### 78. Registrei uma aplicação errada. Como corrijo?

**Resposta:** Use **Corrigir aplicação** na dose, com o **motivo** obrigatório (dá para corrigir ou desfazer). Só Desenvolvedor, Diretor Geral, Secretário(a) e Coordenador veem esse botão. Fica registrado no histórico e na auditoria.

### 79. A criança tomou uma vacina fora do calendário ou em outro município.

**Resposta:** Registre como **anotação "fora do plano"** na ficha (só texto, com data e autor). Não vira dose e não pode ser editada nem apagada.

### 80. O que significa "Todas as doses obrigatórias foram aplicadas"?

**Resposta:** É o aviso de conclusão. O sistema **não conclui sozinho**: você escolhe **aceitar a conclusão** ou **revisar os dados**. Doses que não contam para concluir (como influenza e covid-19 no padrão atual) não impedem.

### 81. O que significam Aplicada, Aguardando agendamento, Pendente e Atrasada?

**Resposta:** **Aplicada:** já foi aplicada. **Aguardando agendamento:** sem data prevista (nunca fica atrasada). **Pendente:** com data de hoje ou futura. **Atrasada:** data anterior a hoje e sem aplicação.

### 82. Como tiro uma criança do acompanhamento?

**Resposta:** **Inativar acompanhamento** na ficha, com **motivo** obrigatório. Dá para **reativar** depois, também com motivo. Nada é apagado.

### 83. Quem pode editar o calendário de vacinas?

**Resposta:** Diretor Geral, Coordenador e Secretário(a) (e o Tester). Os demais só consultam ("Somente consulta."). Criar ou desativar dose vale só para crianças cadastradas depois; o campo "Conta para concluir o acompanhamento" vale também para as já cadastradas.

### 84. O que é o "Modo de teste"?

**Resposta:** Para o perfil Tester, tudo o que se faz na Vacinação fica **só naquela aba do navegador**: some ao sair ou fechar a aba, não vai ao banco e não entra na auditoria. O botão **"Restaurar dados de exemplo"** volta ao início.

---

## K. Problemas gerais e suporte

### 85. A tela ficou em branco ou aparece "Algo deu errado".

**Resposta:** Recarregue a página (F5). Se persistir, saia e entre de novo. Se ainda ocorrer, acione o suporte informando a **tela** e o que estava fazendo. Desligue a **tradução automática do navegador**, que pode quebrar a tela. Não envie dados de pacientes.

### 86. Aparece "Não foi possível carregar...".

**Resposta:** Houve falha ao buscar os dados. Use o botão **"Atualizar"** da tela ou recarregue a página. Se continuar, acione o suporte.

### 87. Como falo com o suporte?

**Resposta:** Pelo grupo **Suporte** no menu lateral: **e-mail** (italo.oliveira@wirgo.com.br) ou **WhatsApp** (+55 (83) 9379-4071). Informe município, **cargo**, **tela**, o que tentou fazer e a mensagem exibida. **Não envie CPF, CNS nem nome de pacientes.**

### 88. Posso mandar o CPF de um paciente para o assistente?

**Resposta:** Não. O assistente não acessa dados do sistema e não deve receber dados pessoais. Ele só explica como usar o ICOS.

### 89. O assistente consegue ver minha APAC ou meu estoque?

**Resposta:** Não. Ele não tem acesso a nenhum dado do sistema. Ele indica **onde** você encontra a informação na tela.

### 90. Qual a versão do sistema?

**Resposta:** Aparece no rodapé do menu lateral (hoje 2.1.0).
