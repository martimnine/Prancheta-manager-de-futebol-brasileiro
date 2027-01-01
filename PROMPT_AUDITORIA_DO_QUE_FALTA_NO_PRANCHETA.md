# Prompt — Auditoria do que ainda falta no Prancheta

Atue como auditor independente de produto, gameplay, engenharia e prontidão de lançamento. Analise o projeto existente **Prancheta — Manager de Futebol Brasileiro** para identificar o que ainda precisa ser feito para o jogo ficar redondo, justificável para venda e preparado para receber atualizações.

O projeto React, TypeScript e Vite fica em `D:\Prancheta\Pranche Antigravity`. Se você não tiver acesso direto a essa pasta, peça o repositório, um ZIP ou os arquivos necessários. Não invente conclusões com base apenas nesta descrição.

## O que eu preciso descobrir

Quero uma avaliação prática para decidir:

1. O que impede uma primeira venda segura e profissional.
2. O que ainda está raso, inconsistente, confuso ou incompleto dentro do jogo.
3. O que deve ser corrigido antes da venda e o que pode entrar em atualizações posteriores.
4. Se a estrutura atual permite atualizar o jogo e instalar bases adicionais sem quebrar saves ou misturar conteúdos.

Não proponha novas funcionalidades só para aumentar a lista de recursos. Priorize terminar, testar e explicar bem o que já existe.

## Contexto do produto

- O jogo está em beta e já tem sistemas de carreira, simulação, calendário, partidas, elenco, tática, mercado, finanças, diretoria, torcida e narrativa. Confirme cada sistema no código antes de tratá-lo como concluído.
- O lançamento inicial está planejado para **Windows, com instalador**, e **Android**.
- A venda está planejada pela Hotmart.
- O jogo-base vendido deve usar universo genérico/fictício.
- Bases adicionais do usuário devem ser distribuídas separadamente como add-ons pela Hotmart e precisam seguir o formato de importação já usado pelo jogo.
- Se houver uma versão para Steam no futuro, ela deverá conter somente o jogo genérico, sem os add-ons privados.
- O usuário quer que atualizações de conteúdo sejam compatíveis com o próprio jogo, sem sobrescrever carreiras nem misturar edições ou bases.
- A base privada real tem restrições de uso e redistribuição. Não copie nomes, jogadores, clubes ou outros dados dela para o jogo genérico ou para um relatório público. Audite apenas a separação entre os produtos e os riscos de distribuição.
- O HUD principal da topbar será alterado manualmente pelo usuário. Não o edite. Só registre um problema funcional grave se houver evidência clara.

## Regras obrigatórias

Faça uma auditoria **somente de leitura**.

- Não edite, crie, apague ou formate arquivos do projeto.
- Não faça commit, branch, pull request, release, publicação ou upload.
- Não altere configurações, saves, bases, instaladores, workflows ou secrets.
- Não mostre valores de chaves, tokens, senhas, keystores ou outros segredos. Se verificar um segredo, informe apenas se ele está presente, exposto ou protegido.
- Não copie nem inclua dados privados no relatório.
- Não trate uma tela bonita, uma função existente ou um teste isolado como prova de que o sistema está pronto.
- Não declare algo como resolvido sem localizar evidência atual no código, em configuração, em CI ou em teste reproduzível.
- Separe fatos confirmados, riscos prováveis e itens que ainda dependem de validação externa ou em aparelho real.
- Ao citar um problema, mostre caminho do arquivo e linha, comando ou evidência observável. Se não houver evidência suficiente, marque como “não confirmado”.
- Não faça pesquisa externa nem envie dados do projeto para serviços externos sem autorização.

## Áreas para auditar

### 1. Jornada real do jogador

Percorra, pelo código e por testes seguros, o fluxo de uma carreira: iniciar, escolher clube/base, entender o primeiro objetivo, avançar dias, preparar e jogar partidas, consultar resultados, navegar pelos sistemas, salvar, fechar e retomar. Identifique telas sem saída, ações sem efeito, instruções confusas, estados vazios mal tratados e pontos em que o jogador pode ficar preso.

### 2. Profundidade e consistência do jogo

Verifique se os sistemas atuais funcionam juntos e se suas consequências ficam claras para o jogador:

- calendário, competições, partidas e resultados;
- escalação, lesões, suspensões, moral, treino e tática;
- mercado, negociações, contratos, salários e orçamento;
- diretoria, metas, torcida, imprensa e eventos narrativos;
- seleções, convocação e nacionalidades, quando existirem na edição analisada;
- evolução de carreira, troca de clube, demissão e encerramento de temporada;
- coerência dos dados genéricos e compatibilidade entre bases.

Aponte sistemas que estejam apenas superficiais, repetitivos ou sem retorno perceptível. Diferencie falta de conteúdo de defeito técnico.

### 3. Confiabilidade técnica e saves

Inspecione os contratos entre interface, estado da carreira, motor de simulação, navegação e persistência. Procure regressões, incompatibilidade de saves antigos, duplicação ou perda de dados, determinismo quebrado, erros de recuperação, vazamentos entre carreiras e problemas de desempenho. Não altere a simulação durante a auditoria.

Verifique os testes existentes e diga o que eles cobrem e o que deixam de fora. Se executar comandos, use apenas verificações seguras e não destrutivas. Registre comando, resultado e limitações. A última validação conhecida deste projeto informou lint e build aprovados e 324 testes aprovados; confirme o estado atual antes de reutilizar essa informação. O build já apresentou um aviso de pacote de dados grande; avalie o impacto real sem tratá-lo automaticamente como bloqueador.

### 4. Bases, add-ons e atualizações

Confirme se o importador valida formato e versão, detecta erros com mensagens úteis, evita mistura de jogadores/clubes e protege saves. Avalie como uma futura atualização de base pode ser aplicada, removida ou revertida sem corromper uma carreira. Verifique se a base genérica e os add-ons privados são separados no código, nos builds e na distribuição. Não proponha copiar dados proprietários para resolver lacunas.

### 5. Instalação e prontidão de venda

Verifique o estado atual, sem presumir que itens antigos continuam pendentes ou já foram resolvidos:

- build de loja e separação entre conteúdo genérico e privado;
- instalador Windows, identidade visual, desinstalação, atualização e assinatura Authenticode;
- build Android, versão mínima, assinatura com keystore persistente e versionCode maior já distribuído;
- CI e runner Android com a combinação configurada de AGP, Gradle e SDK;
- proteção do branch padrão, regras para tags e secrets do GitHub, sem revelar valores;
- inventário de licenças de código, imagens, ícones, fontes, áudio, modelos 3D e dados;
- canal e contrato de atualização do app, se fizer parte do lançamento;
- teste em aparelho real de instalação limpa, atualização e reabertura de carreira no Windows e Android;
- compatibilidade de add-ons Hotmart com o jogo-base;
- escopo explícito de Steam/Linux/Steam Deck para o primeiro lançamento.

Classifique cada item como **confirmado**, **pendente**, **bloqueador** ou **não aplicável**, sempre com evidência. Não conclua que uma licença está liberada apenas porque o arquivo está no repositório.

## Como organizar o resultado

Comece com um diagnóstico executivo curto que responda: **o jogo já pode ser vendido? Se não, quais condições concretas faltam?** Não dê uma nota geral sem explicar a evidência.

Depois entregue:

1. **Bloqueadores de venda:** somente riscos que realmente impedem lançar com segurança ou cumprir o produto prometido.
2. **Problemas importantes do jogo:** defeitos, fluxos incompletos e sistemas rasos com impacto direto no jogador.
3. **Próximas melhorias:** itens úteis que não impedem a primeira venda.
4. **Atualizações e add-ons:** lacunas de compatibilidade, instalação, remoção, versionamento e documentação.
5. **Matriz de achados:** prioridade P0/P1/P2, evidência, impacto para o jogador ou comprador, correção recomendada, esforço aproximado e dependências.
6. **Checklist de liberação:** cada requisito com estado, evidência e teste necessário para fechá-lo.
7. **Plano enxuto de execução:** sequência recomendada para fechar primeiro os riscos mais importantes, sem acrescentar novas funcionalidades antes de resolver os bloqueadores.

Prioridades:

- **P0:** impede venda, instalação, abertura de carreira ou preservação dos dados.
- **P1:** quebra uma parte importante da experiência ou gera risco alto de suporte e reembolso.
- **P2:** melhoria de qualidade que pode ser planejada para uma atualização.

Termine com uma lista curta de até cinco decisões ou evidências que dependem do usuário. Não transforme incertezas em recomendações categóricas e não altere o projeto durante o trabalho.