# Prompt para o Google AI Studio/Gemini
# Refatoração da interface do Gestor FC 26 com tabelas, filtros e dados

## Função da IA

Você está trabalhando sobre o ZIP real e atual do projeto **Gestor FC 26 / Prancheta**.

Não recrie o jogo do zero.
Não substitua a arquitetura existente por uma demonstração simplificada.
Não apague sistemas que já funcionam.
Não transforme o projeto em uma cópia visual ou funcional do FootSim.

Use o FootSim apenas como referência de produto para:

- velocidade de navegação;
- clareza das tabelas;
- filtros e ordenação;
- prévias rápidas de jogadores;
- comparação de dados;
- decisões com menos cliques;
- equilíbrio entre profundidade e ritmo.

O Gestor FC 26 deve manter sua própria identidade:

- manager brasileiro;
- prancheta tática livre;
- carreira de treinador;
- clubes e seleções;
- mundo vivo;
- imprensa, torcida e diretoria;
- partidas em diferentes velocidades;
- cenas contextuais;
- apresentação 3D opcional;
- modo econômico e fallback 2D;
- mobile em paisagem;
- perfil fictício distribuível;
- perfil `private-real` para validação privada.

## Estado técnico que deve ser preservado

O projeto já possui módulos de simulação, competições, histórico, seleções, mercado, contratos, scouting, DataPacks, apresentações 3D, áudio, PWA, Capacitor, Tauri e testes automatizados.

A versão atual já foi validada com:

- `npm run lint`;
- `npm run build`;
- `npm run test:property`;
- suíte completa com 103 testes aprovados;
- testes de competições simultâneas;
- Série A, B, C e D;
- Copa Nacional e estaduais;
- promoção e rebaixamento;
- carreira dupla clube + seleção;
- DataPack fictício;
- DataPack privado-real;
- mercado de treinadores;
- transferências e cláusulas;
- matchday e variação de velocidade;
- simulação de 10 temporadas;
- calibração de 10.000 partidas.

Preserve esses comportamentos.
Depois de cada alteração, execute os testes relacionados e registre qualquer regressão.

## Objetivo da refatoração

Melhorar as telas de gestão para que o jogador consiga:

1. encontrar informações rapidamente;
2. comparar jogadores e clubes;
3. filtrar grandes listas;
4. ordenar por diferentes critérios;
5. abrir uma prévia sem perder o contexto;
6. tomar decisões com menos cliques;
7. avançar uma rodada sem atravessar menus desnecessários;
8. entender o motivo de cada recomendação;
9. jogar bem no desktop, PWA, celular em paisagem e janela desktop;
10. usar profundidade quando quiser e modo resumido quando preferir.

A regra da interface deve ser:

> Tabela para comparar. Gráfico para perceber tendência. Prancheta para planejar. Cena 3D para marcar momentos importantes.

## Regra de implementação

Antes de editar, faça uma auditoria da interface atual e responda no relatório:

- quais telas já existem;
- quais telas já possuem dados suficientes;
- quais telas possuem dados, mas exibem apenas cards;
- quais telas têm informações incompletas;
- quais telas aparecem vazias no início;
- quais componentes podem ser reutilizados;
- quais tipos de domínio precisam ser ajustados;
- quais ações já existem no `simulationLoop`;
- quais ações ainda são apenas visuais;
- quais telas dependem do perfil fictício;
- quais telas dependem do perfil `private-real`.

Não invente dados silenciosamente para preencher a interface.
Quando um dado não existir, mostre `N/D`, `Não informado` ou a explicação adequada.
Não use dados reais no perfil fictício.
Não misture clubes, jogadores, seleções ou assets entre `fictional` e `private-real`.

## Prioridade 1: transformar a tela de elenco em uma central de dados

Refatore a tela de elenco para oferecer uma tabela configurável.

A tabela deve poder exibir, quando os campos existirem:

- jogador;
- avatar ou identificação visual;
- posição;
- idade;
- overall;
- potencial;
- forma recente;
- condição física;
- fadiga;
- moral;
- jogos;
- gols;
- assistências;
- xG;
- xA;
- nota média;
- salário;
- valor de mercado;
- anos de contrato;
- cláusula de liberação;
- foco de treinamento;
- status no elenco;
- familiaridade com a posição;
- compatibilidade com a tática atual.

Implementar:

- busca por nome;
- filtro por posição;
- filtro por idade;
- filtro por overall;
- filtro por potencial;
- filtro por condição;
- filtro por status;
- filtro por salário;
- filtro por contrato próximo do fim;
- ordenação por qualquer coluna;
- colunas configuráveis;
- seleção de jogador;
- seleção múltipla quando fizer sentido;
- painel lateral de prévia;
- abertura do perfil completo;
- ações de treinamento;
- ações de renovação;
- ações de empréstimo;
- ações de venda;
- ações de comparação.

Preserve a visualização 3D do jogador como recurso opcional do painel lateral ou do perfil completo.
Não carregue o modelo 3D para cada linha da tabela.

## Prioridade 2: transformar o mercado em uma central de comparação

Refatore o mercado de transferências para que o jogador consiga avaliar oportunidades sem abrir dezenas de modais.

Adicionar colunas para:

- jogador;
- posição;
- idade;
- clube atual;
- overall;
- potencial;
- valor estimado;
- salário esperado;
- contrato restante;
- disponibilidade;
- interesse no clube;
- adaptação estimada;
- encaixe tático;
- nota do scout;
- risco de lesão;
- situação da negociação;
- cláusula de liberação;
- modalidade: compra, livre, empréstimo ou pré-contrato.

Adicionar filtros para:

- posição;
- idade;
- overall mínimo;
- potencial mínimo;
- valor máximo;
- salário máximo;
- contrato expirando;
- agente livre;
- empréstimo;
- pré-contrato;
- nacionalidade;
- liga;
- estilo de jogo;
- compatibilidade com a formação.

Criar uma coluna calculada chamada `Compatibilidade com o projeto`.

Ela deve usar apenas dados existentes e registrar a explicação do cálculo, considerando, quando aplicável:

- posição;
- função;
- formação;
- estilo tático;
- idade;
- personalidade;
- salário;
- orçamento;
- minutos esperados;
- reputação;
- adaptação.

Exibir a explicação ao passar o cursor ou abrir a prévia.
Não apresentar uma porcentagem sem explicar os fatores.

## Prioridade 3: criar uma central de contratos e pendências do elenco

Criar ou reorganizar uma visão para mostrar:

- jogadores com contrato terminando;
- jogadores com salário incompatível;
- jogadores insatisfeitos;
- promessas sem minutos;
- titulares que podem sair;
- cláusulas perigosamente baixas;
- jogadores elegíveis para pré-contrato;
- negociações em andamento;
- empréstimos próximos do vencimento.

Cada linha deve mostrar:

- urgência;
- jogador;
- problema;
- prazo;
- impacto esportivo;
- impacto financeiro;
- ação recomendada.

A ação recomendada deve abrir o fluxo correto já existente.
Não criar botões que não executam nada.

## Prioridade 4: melhorar o scouting

Refatore o scouting para separar claramente:

- atleta descoberto;
- atleta em observação;
- relatório parcial;
- relatório completo;
- confiança da informação;
- potencial estimado;
- dados desconhecidos;
- recomendação do scout.

A tabela deve mostrar:

- prospecto;
- região;
- idade;
- posição;
- overall atual;
- potencial estimado;
- confiança;
- custo estimado;
- adequação tática;
- personalidade;
- dias restantes;
- status da missão;
- recomendação.

O scouting não pode revelar automaticamente o potencial exato quando a confiança do relatório for baixa.
O sistema deve continuar determinístico por seed e por dia.
Não duplicar jogadores nem criar entidades fora do DataPack.

## Prioridade 5: melhorar o relatório do adversário

Criar uma comparação objetiva entre os dois clubes.

Mostrar, quando os dados existirem:

- formação mais usada;
- onze provável;
- banco provável;
- posse média;
- xG criado;
- xG cedido;
- finalizações;
- gols por período;
- gols sofridos por período;
- pressão;
- linha defensiva;
- bola parada;
- força por setor;
- substituições mais frequentes;
- resposta depois de sofrer gol;
- jogador mais perigoso;
- jogador vulnerável.

Adicionar comparação direta:

| Indicador | Meu clube | Adversário |
|---|---:|---:|
| Posse média | dado | dado |
| xG por jogo | dado | dado |
| Finalizações | dado | dado |
| Gols no primeiro tempo | dado | dado |
| Gols sofridos após 75 minutos | dado | dado |

Criar recomendações de instruções apenas quando houver evidência nos dados.
Mostrar o motivo da recomendação.
Permitir aplicar a recomendação na tática, mas pedir confirmação antes de alterar o plano.

## Prioridade 6: manter a prancheta visual e adicionar dados laterais

Não transformar a prancheta em uma tabela.

Preservar:

- campo;
- arrastar e soltar;
- toque em celular;
- formações livres;
- funções;
- instruções;
- mudanças rápidas durante a partida.

Adicionar uma tabela lateral compacta com:

- jogador;
- posição;
- função;
- nota na função;
- condição;
- familiaridade;
- risco de fadiga;
- cobertura defensiva;
- contribuição ofensiva;
- química;
- impacto no setor.

Ao arrastar um jogador, atualizar a tabela e a projeção da equipe.
Mostrar a diferença entre:

- posição natural;
- posição treinada;
- improvisação;
- incompatibilidade grave.

## Prioridade 7: melhorar treinamento e condição física

Organizar o treino semanal em tabela.

Exibir por jogador:

- foco;
- intensidade;
- carga;
- fadiga;
- risco de lesão;
- evolução recente;
- satisfação;
- minutos esperados;
- recomendação da comissão.

Exibir por foco:

- ganho esperado;
- custo físico;
- risco;
- benefício tático;
- efeito na moral;
- efeito na preparação para o próximo jogo.

A interface deve explicar o impacto sem prometer ganhos que o motor não calcula.

## Prioridade 8: melhorar finanças

Criar uma tela financeira clara, com tabela e gráficos leves.

Mostrar:

- caixa atual;
- receitas;
- despesas;
- folha salarial;
- bilheteria;
- patrocínio;
- premiações;
- transferências;
- obras;
- projeção de caixa;
- dívida ou compromissos futuros.

Criar comparação mensal:

| Categoria | Mês atual | Mês anterior | Variação |
|---|---:|---:|---:|
| Salários | dado | dado | dado |
| Bilheteria | dado | dado | dado |
| Patrocínio | dado | dado | dado |
| Transferências | dado | dado | dado |

Usar o ledger e as regras financeiras existentes.
Não calcular valores apenas na interface.
Não permitir que uma ação visual altere dinheiro sem passar pelas funções de domínio.

## Prioridade 9: melhorar classificação, calendário e competições

Preservar a tabela de classificação e adicionar:

- forma dos últimos cinco jogos;
- gols marcados;
- gols sofridos;
- saldo;
- xG;
- xG cedido;
- valor do elenco;
- posição esperada;
- zona de promoção;
- zona de rebaixamento;
- dificuldade dos próximos jogos;
- calendário restante.

Criar uma visão de calendário com:

- data;
- competição;
- adversário;
- casa ou fora;
- dias de descanso;
- dificuldade;
- conflito de calendário;
- necessidade de rodízio.

Não quebrar as regras já testadas de Série A, B, C, D, Copa, estaduais e competições continentais.

## Prioridade 10: criar um dashboard de decisões

O dashboard deve responder rapidamente:

- qual é o próximo jogo;
- qual é a posição na tabela;
- qual é o principal problema do clube;
- qual decisão está pendente;
- como está a moral;
- como estão as finanças;
- qual é o objetivo atual;
- quais contratos exigem atenção;
- quais jogadores estão indisponíveis;
- qual é a recomendação da comissão.

Criar um centro compacto de decisões:

| Prioridade | Pendência | Impacto | Prazo | Ação |
|---|---|---|---|---|
| Alta | exemplo | alto | data | abrir |
| Média | exemplo | médio | data | abrir |

Cada ação deve navegar para uma tela ou fluxo funcional.
Não criar cards decorativos sem comportamento.

## Histórico, rankings e seleção

Aplicar a mesma lógica de tabelas em:

- artilharia;
- assistências;
- xG;
- xA;
- melhores por liga;
- prêmios;
- melhor do mundo;
- rankings históricos;
- recordes do clube;
- histórico de jogadores;
- histórico de treinadores;
- histórico de competições;
- convocação da seleção;
- pré-lista da seleção;
- jogadores lesionados ou inelegíveis.

Manter os rankings e premiações baseados em múltiplos fatores.
Não usar apenas overall.

## Mercado de treinadores

Organizar as propostas em tabela com:

- clube;
- país;
- divisão;
- reputação;
- salário;
- duração;
- orçamento;
- objetivo;
- pressão;
- risco de demissão;
- compatibilidade com o perfil do treinador;
- situação da proposta.

Preservar o fluxo de aceitar, recusar, negociar ou permanecer no clube.

## Regras de design

Adotar uma interface inspirada em managers modernos e em tabelas de dados, sem copiar identidade visual, nomes, assets ou layout proprietário de outro jogo.

Usar:

- tabelas legíveis;
- filtros compactos;
- busca rápida;
- ordenação;
- agrupamento;
- cabeçalho fixo quando adequado;
- painel lateral de prévia;
- estados vazios informativos;
- mensagens de erro úteis;
- responsividade em paisagem;
- modo econômico;
- redução de movimento;
- contraste adequado;
- tipografia legível;
- ações importantes sempre visíveis.

Evitar:

- excesso de cards;
- texto escondido em muitos modais;
- tabelas ilegíveis no celular;
- blur sobre números importantes;
- efeitos 3D em cada linha;
- carregar modelos GLB repetidamente;
- gráficos sem escala ou legenda;
- dados fictícios aparecendo no perfil real;
- números que não vêm do motor de jogo.

## Mobile em paisagem

Criar uma versão mobile verdadeira, mantendo a prioridade dos dados.

No celular em paisagem:

- permitir rolagem horizontal controlada nas tabelas;
- fixar a primeira coluna quando adequado;
- oferecer modo de colunas essenciais;
- permitir tocar em uma linha para abrir prévia;
- substituir hover por toque prolongado ou botão de detalhes;
- manter ações importantes na parte inferior;
- evitar tabelas com fonte ilegível;
- oferecer alternância entre `Essencial` e `Completo`;
- respeitar modo econômico;
- respeitar redução de movimento;
- não bloquear a partida por causa de WebGL.

No desktop:

- aproveitar telas largas;
- permitir painel lateral;
- permitir múltiplas colunas;
- preservar atalhos de teclado quando possível.

## Performance

O build atual possui chunks grandes, principalmente por causa do Three.js e da aplicação principal.

Melhorar sem quebrar a funcionalidade:

- usar `import()` para cenas 3D pesadas;
- não carregar todos os modelos no boot;
- carregar modelos apenas quando a tela for aberta;
- evitar montar uma cena WebGL por linha de tabela;
- manter fallback 2D;
- reduzir custo no modo econômico;
- preservar cache offline do PWA;
- avaliar a divisão do DataPack em chunks;
- medir o impacto antes e depois.

Não remover o 3D.
Não tornar o 3D obrigatório para jogar.

## Arquitetura

Não aumentar ainda mais a concentração no `App.tsx`.

Sempre que uma tela for refatorada, extrair componentes, hooks ou funções quando isso reduzir acoplamento.

Preferir uma organização próxima de:

```text
src/components/data/
  DataTable.tsx
  TableToolbar.tsx
  TableColumnPicker.tsx
  TablePreviewDock.tsx
  EmptyDataState.tsx
  FilterChip.tsx

src/hooks/
  useTablePreferences.ts
  useTableSorting.ts
  useTableFiltering.ts
  useResponsiveTable.ts

src/game/
  tableProjections.ts
  decisionCenter.ts
```

As projeções para tabela podem ser novas funções, mas as regras de domínio devem continuar no motor.
A interface não deve duplicar regras financeiras, de transferência, de contrato ou de simulação.

## Critérios de aceitação

Considere esta etapa concluída somente quando:

- elenco possui tabela configurável;
- mercado possui filtros e comparação;
- contratos possuem central de pendências;
- scouting mostra confiança e status;
- relatório de adversário compara os clubes;
- prancheta continua funcionando com arrastar e toque;
- treino mostra carga e risco;
- finanças usa o ledger real;
- classificação e calendário continuam consistentes;
- dashboard mostra decisões acionáveis;
- perfil fictício não recebe dados reais;
- perfil `private-real` continua carregando dados nomeados;
- mobile em paisagem permanece legível;
- modo econômico continua funcional;
- 3D continua opcional;
- cenas contextuais continuam funcionando;
- os testes atuais continuam passando;
- novos testes cobrem filtros, ordenação, colunas e projeções;
- `npm run lint` passa;
- `npm run build` passa;
- `npm test` passa;
- `npm run test:property` passa.

## Processo obrigatório de trabalho

Execute em fases pequenas.

### Fase 1

Audite as telas e produza um inventário antes de editar.

### Fase 2

Crie componentes reutilizáveis de tabela, filtro, ordenação, seleção e painel lateral.

### Fase 3

Refatore elenco, mercado, contratos e dashboard.

### Fase 4

Refatore scouting, adversário, treino e finanças.

### Fase 5

Refatore classificação, calendário, histórico, rankings e seleção.

### Fase 6

Ajuste mobile, performance, lazy loading e modo econômico.

### Fase 7

Execute testes, build e verificação visual.

Não faça uma alteração gigante em todos os módulos de uma vez.
Não apague telas para simplificar.
Não substitua sistemas funcionais por mockups.

## Relatório final obrigatório

Ao terminar, responda em português brasileiro com uma tabela contendo:

| Área | Implementado | Parcial | Pendente | Arquivos alterados | Testes |
|---|---|---|---|---|---|

Também informe:

- quais telas receberam tabela;
- quais filtros foram criados;
- quais ações são realmente funcionais;
- quais dados ainda não existem no domínio;
- quais dados são fictícios;
- quais dados vêm do perfil `private-real`;
- quais partes usam fallback;
- quais telas continuam em cards;
- quais problemas de performance permanecem;
- quais testes foram executados;
- quais testes falharam;
- quais avisos do build permanecem;
- quais tarefas devem ser feitas depois.

Não declare a etapa concluída se apenas a aparência mudou.
A interface precisa estar conectada aos dados e às ações reais do jogo.
