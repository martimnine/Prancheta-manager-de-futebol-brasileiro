# Prompt para o Cursor — melhorias in-game do Prancheta

Você está trabalhando no projeto existente **Prancheta — Manager de Futebol Brasileiro**, em `D:\Prancheta\Pranche Antigravity`.

Seu objetivo é melhorar a experiência dentro do jogo usando os sistemas que já existem. Não faça uma reformulação ampla nem acrescente funcionalidades apenas para aumentar a lista de recursos. Primeiro encontre problemas reproduzíveis e priorize correções que deixem a carreira mais clara, consistente e prazerosa.

## Escopo desta rodada

Trabalhe somente na experiência jogável da carreira:

- início e continuidade de uma carreira;
- Hub/Home e navegação entre telas existentes;
- preparação, escalação, tática, calendário, partida e resultado;
- mercado, negociações, contratos e finanças;
- diretoria, torcida, imprensa e narrativa;
- salvamento e retomada da carreira, quando afetarem o fluxo do jogador.

Não trabalhe nesta rodada em:

- seleções, convocações ou nacionalidades, inclusive nas 37 propostas e nos casos de revisão manual da pasta `D:\Prancheta\Random\Seleções`;
- instaladores, lojas, Hotmart, CI, assinatura, publicação ou estratégia comercial;
- criação de novas ligas, clubes, jogadores ou dados fictícios para preencher lacunas;
- redesign ou alinhamento do HUD principal/topbar. O usuário vai cuidar dessa parte.

## Regras que não podem ser quebradas

1. Antes de alterar qualquer coisa, inspecione a tela ou fluxo, os componentes usados, as ações disponíveis e o estado real da carreira. Localize também os testes relacionados.
2. Preserve os contratos existentes entre interface, estado da carreira, navegação, calendário, simulação, mercado, finanças, narrativa e persistência.
3. Não substitua dados reais por mocks nem invente jogadores, clubes, resultados, estatísticas ou notícias. A tela deve usar os dados da carreira ativa.
4. Mantenha separados os perfis privado e genérico. Não copie dados, nomes ou identificadores da base privada para a base genérica.
5. Não altere fontes, tokens globais, sistema de rotas ou regras centrais de simulação sem uma justificativa baseada em defeito reproduzível. Se uma correção exigir mudança estrutural, descreva o problema e proponha o menor plano possível antes de executá-la.
6. Não edite a topbar/HUD global. Ajustes locais de espaçamento no conteúdo da tela só são permitidos quando não mudarem a topbar nem seus contratos.
7. Não faça commit, push, publicação, alteração de secrets ou operação destrutiva em saves.

## Fluxo de trabalho

### 1. Diagnóstico curto antes das alterações

Percorra uma carreira existente ou use testes seguros para verificar o fluxo de abrir/iniciar carreira, chegar ao Hub, consultar o próximo compromisso, navegar para preparação e tática, avançar o calendário, jogar ou simular uma partida, entender o resultado, salvar e retomar.

Para cada problema confirmado, registre:

- comportamento atual e passos para reproduzi-lo;
- arquivo e componente envolvidos;
- impacto para o jogador;
- se é bug, regressão, problema de clareza visual ou falta de conteúdo;
- mudança mínima recomendada e teste que deve protegê-la.

Não classifique uma tela como incompleta só por ser simples. Confirme se a ação não existe, não funciona ou apenas está apresentada de forma pouco clara.

### 2. Priorize e corrija com escopo controlado

Escolha primeiro os problemas confirmados que bloqueiam ou confundem um fluxo importante da carreira. Corrija um por vez, sem reescrever sistemas que já funcionam.

Pode implementar correções locais e reversíveis quando os contratos estiverem claros. Se a solução exigir mudança no motor de simulação, nas regras econômicas, no calendário, no formato dos saves ou em dados de jogadores, pare antes dessa mudança e entregue a análise com a proposta mínima.

### 3. Valide cada correção

Crie ou ajuste testes próximos ao comportamento alterado. Execute os testes relevantes, além de lint e build se forem seguros e disponíveis. Informe os comandos executados e seus resultados. Não declare algo corrigido se não tiver evidência reproduzível.

## Relatos anteriores para verificar — não presuma que ainda estão pendentes

- O usuário relatou que conseguiu contratar Neymar com facilidade no perfil genérico e que a negociação não exigiu a camisa 10. Confira o comportamento atual **nos perfis genérico e privado**, compare a lógica com o histórico ou testes existentes e identifique se houve regressão. Não torne todas as contratações mais difíceis por causa de um único caso. Não invente uma exigência de camisa 10 se não houver uma regra existente para número, papel ou status do jogador.
- O usuário pediu que o conteúdo antigo do Gabinete/Home desse lugar ao Hub da Temporada. Verifique se o Hub atual mostra informações úteis da carreira e se os botões levam às telas existentes. O conteúdo antigo que o usuário pediu para retirar não deve reaparecer como painel duplicado.
- O usuário apontou problemas de encaixe na topbar, mas decidiu ajustá-la pessoalmente. Não altere essa área nem tente “corrigi-la de passagem”.
- O usuário adiou a análise e integração das propostas de nacionalidade e seleção. Não leia esses arquivos para implementar mudanças nesta rodada.

## Critérios de sucesso

A experiência melhorada deve permitir que o jogador entenda, usando dados reais da carreira:

- em qual clube e temporada está;
- qual é o próximo passo da carreira e como chegar até ele;
- o que mudou depois de avançar o calendário ou jogar uma partida;
- por que uma decisão importante de mercado ou gestão foi aceita, recusada ou teve consequências;
- como retomar uma carreira sem perder nem misturar dados.

A interface deve permanecer coerente com o Design System e os componentes existentes. Não crie telas novas quando uma ação puder apontar para uma tela já disponível.

## Entrega final do Cursor

Ao terminar, apresente:

1. Os problemas reproduzidos, separados dos que já estavam resolvidos ou não foram confirmados.
2. As alterações efetivamente feitas, com arquivos e resumo do comportamento antes/depois.
3. Os testes e comandos executados, com resultados.
4. Os pontos que ficaram pendentes e por que não foram alterados.
5. Uma lista curta de próximos itens in-game, priorizada como P1/P2 e sem misturar tarefas comerciais ou as seleções adiadas.
