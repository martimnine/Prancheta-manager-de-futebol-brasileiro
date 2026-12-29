# Relatório de avaliação da Prancheta

**Projeto:** Prancheta — manager de futebol brasileiro para navegador e celular  
**Finalidade:** alinhar produto, arquitetura e prioridades entre o desenvolvimento no Antigravity e no Manus.  
**Base da avaliação:** leitura da estrutura, da interface, dos tipos de domínio, da simulação e dos testes existentes.  
**Status:** relatório de produto; nenhum código foi alterado para produzi-lo.

## 1. Resumo executivo

A Prancheta tem uma proposta promissora: combinar a profundidade de um jogo de gestão de futebol com o ritmo de jogos mais simples e a apresentação visual de simuladores esportivos modernos.

A mistura entre Championship Manager 16, Brasfoot, PES 21 e FIFA faz sentido porque cada referência contribui para uma parte diferente da experiência:

- **Championship Manager 16:** profundidade de carreira e administração.
- **Brasfoot:** acessibilidade, rapidez e foco no resultado.
- **PES 21:** leitura de partida, escalação e decisões táticas.
- **FIFA:** apresentação visual, menus, atmosfera e sensação de produto completo.

O projeto já ultrapassou a fase de protótipo simples. Existem sistemas de carreira, mercado, treinamento, partidas, torcida, diretoria, staff, finanças, seleções, rankings, premiações, histórico e suporte mobile.

O maior desafio agora não é adicionar mais conteúdo. É organizar tudo em torno de uma identidade clara e evitar que o jogo se torne uma coleção de sistemas desconectados.

A melhor posição para o produto é:

> **Um manager de futebol brasileiro com carreira profunda, partidas acompanháveis e ritmo adequado para navegador e celular.**

## 2. Avaliação geral

| Área | Avaliação | Comentário |
|---|---:|---|
| Conceito | Muito bom | A combinação de referências é coerente e tem espaço para identidade própria. |
| Potencial de diferenciação | Alto | O foco brasileiro, a prancheta e o equilíbrio entre profundidade e velocidade são bons diferenciais. |
| Escopo atual | Muito amplo | Já existem muitos sistemas e o risco de dispersão aumentou. |
| Base técnica | Boa | Há separação entre interface, regras de jogo e simulação. |
| Simulação | Promissora | O motor possui partida minuto a minuto, seed, IA tática e explicações. |
| Experiência mobile | Bem direcionada | O projeto já considera PWA, orientação, modo de uma mão e escala de texto. |
| Clareza de produto | Precisa ser reforçada | O jogo necessita de um loop central e prioridades mais explícitas. |
| Sustentabilidade | Viável com disciplina | O projeto precisa reduzir acoplamento e controlar novas funcionalidades. |

## 3. Por que a mistura de referências funciona

### 3.1 Championship Manager 16: profundidade de carreira

A influência do Championship Manager aparece na ideia de administrar uma carreira que continua por várias temporadas. O jogador não toma apenas decisões isoladas. Ele constrói um clube, desenvolve jogadores, enfrenta a diretoria e lida com as consequências de escolhas anteriores.

A Prancheta já possui elementos importantes dessa camada:

- histórico de clubes;
- histórico de jogadores;
- progressão de treinador;
- objetivos da diretoria;
- confiança da torcida;
- contratos;
- transferências;
- evolução de atletas;
- mudanças de temporada;
- premiações e rankings.

Essa é a parte que dá longevidade ao jogo.

### 3.2 Brasfoot: ritmo acessível

O Brasfoot representa o ritmo acessível. Um jogo de manager precisa permitir que o jogador avance rapidamente quando não há uma decisão importante.

A Prancheta pode aproveitar isso por meio de:

- avanço diário;
- avanço inteligente até a rodada;
- partidas rápidas;
- simulação instantânea;
- relatórios resumidos;
- atalhos para decisões recorrentes.

Essa camada é importante para o celular. Sem ela, a profundidade pode se transformar em trabalho administrativo repetitivo.

### 3.3 PES 21: leitura de partida

A influência do PES 21 funciona melhor na apresentação das partidas e nas decisões táticas. A Prancheta não precisa controlar cada jogador em tempo real para oferecer uma experiência de jogo envolvente.

O motor já possui:

- simulação minuto a minuto;
- eventos de gol;
- cartões;
- lesões;
- substituições;
- alterações táticas;
- pressão;
- posse;
- chutes;
- xG;
- avaliação dos jogadores;
- resumo tático;
- explicações dos fatores do resultado.

Essa abordagem mantém o jogador no papel de treinador. Ele decide o plano, reage ao jogo e interpreta o resultado.

### 3.4 FIFA: apresentação e atmosfera

O FIFA contribui principalmente com apresentação e sensação de produto acabado:

- menus visualmente organizados;
- cenas;
- premiações;
- notícias;
- perfis de jogador;
- identidade dos clubes;
- navegação visual;
- feedback audiovisual.

A Prancheta já explora essa camada com cenas de carreira, cutscenes, assets visuais, estádios, personagens, troféus e telas de apresentação.

A apresentação deve reforçar sistemas que funcionam. Ela não deve consumir mais energia do que a simulação e o loop de gestão.

## 4. A identidade recomendada

A Prancheta não deve se posicionar como um FIFA com menus nem como um Championship Manager menor.

A identidade recomendada é:

> **Uma carreira de treinador em que o jogador monta um projeto de futebol, acompanha a partida e constrói uma história ao longo das temporadas.**

### 4.1 Pilares da identidade

1. **Decisão:** o jogador sempre tem uma escolha relevante.
2. **Partida:** as escolhas aparecem em campo.
3. **Consequência:** resultados alteram o mundo.
4. **Carreira:** as consequências acumulam-se.
5. **Contexto brasileiro:** clubes, calendários e problemas têm personalidade local.
6. **Acessibilidade:** profundidade opcional, ritmo rápido e boa experiência mobile.

### 4.2 Diferenciais possíveis

A Prancheta pode se diferenciar por combinar:

- futebol brasileiro e contexto regional;
- carreira longa;
- interface de prancheta;
- partida visual sem exigir controle direto;
- decisões narrativas ligadas ao estado real do clube;
- dados compreensíveis;
- bom ritmo no celular;
- base fictícia ou dados privados opcionais.

O nome e o conceito da Prancheta conectam formação, planejamento, análise, treino e tomada de decisão. Essa identidade pode aparecer na interface, na linguagem dos menus, nos relatórios e na apresentação das partidas.

## 5. Estado atual observado

### 5.1 Interface e produto

A aplicação possui:

- tela inicial;
- continuação de carreira;
- criação de novo jogo;
- seleção de perfil de dados;
- seleção de modo de carreira;
- escolha de país, liga e clube;
- criação do treinador;
- dashboard;
- elenco;
- tática;
- dia de jogo;
- classificação;
- seleção nacional;
- rankings;
- premiações;
- ligas;
- operações do clube;
- biblioteca de assets;
- configurações;
- diagnóstico;
- loja Pix;
- ferramenta legada.

### 5.2 Sistemas de gestão

Também existem sistemas para:

- contratos;
- venda de jogadores;
- empréstimos;
- agentes livres;
- negociações;
- scouting;
- lista de observação;
- treinamento individual;
- treino coletivo;
- intensidade;
- staff;
- instalações;
- base;
- preço de ingresso;
- favores da diretoria;
- objetivos;
- finanças;
- patrocinadores;
- bilheteria;
- salários.

### 5.3 Sistemas de simulação

O núcleo de simulação possui:

- RNG com seed;
- partidas de 90 minutos;
- xG;
- posse;
- finalizações;
- escanteios;
- faltas;
- cartões;
- lesões;
- substituições;
- limite de substituições;
- alterações de mentalidade;
- ajustes da IA;
- fadiga;
- stamina;
- coesão;
- escalação adversária;
- resumos táticos;
- razões de decisão.

### 5.4 Testes

Existem testes cobrindo:

- partidas ao vivo;
- classificação dinâmica;
- funções táticas;
- deveres dos jogadores;
- treinamento individual;
- busca de mercado;
- scouting;
- relatório de adversário;
- simulação;
- stress;
- auditoria;
- fases do projeto;
- assets;
- armazenamento.

Isso indica preocupação com regressão e consistência.

## 6. Pontos fortes

### 6.1 O jogo já tem um mundo

A Prancheta já possui entidades que se relacionam:

- jogadores;
- clubes;
- competições;
- contratos;
- finanças;
- partidas;
- histórico;
- torcida;
- diretoria;
- seleções.

Essa base permite criar histórias emergentes em cada save.

### 6.2 A partida possui leitura tática

A simulação não parece ser apenas uma rolagem de força geral. Ela considera formação, mentalidade, pressão, estilo, linha defensiva, ritmo, largura, fadiga, substituições e contexto do adversário.

### 6.3 Há esforço de explicabilidade

Os motivos da IA e os resumos táticos são importantes. O jogador precisa entender por que algo aconteceu.

Uma derrota pode ser frustrante, mas fica mais aceitável quando o jogo mostra fatores como:

- desvantagem no meio;
- queda física no segundo tempo;
- espaço entre setores;
- baixa coesão;
- superioridade do adversário nas laterais;
- baixa qualidade das chances criadas.

### 6.4 O mobile foi considerado cedo

O projeto já considera:

- PWA;
- banner de orientação;
- modo de uma mão;
- escala de texto;
- redução de movimento;
- modo econômico;
- layout responsivo;
- velocidade de partida;
- resumo instantâneo.

### 6.5 O sistema de dados é flexível

A existência de perfil fictício, base privada, proveniência dos ratings, licenças dos dados, validação, importação e fallback mostra preocupação com diferentes fontes de conteúdo.

A base fictícia deve continuar como caminho principal para que o jogo funcione sem depender de dados externos.

## 7. Principais riscos

### 7.1 Escopo excessivo

O projeto já possui muitos sistemas. O risco é adicionar mais rankings, cenas, telas, competições, premiações e assets sem melhorar o ciclo principal.

**Recomendação:** definir um vertical slice com um clube, uma competição, um elenco, treinamento, tática, partida, diretoria, finanças básicas, mercado limitado e uma temporada curta ou completa.

### 7.2 Concentração excessiva no App.tsx

O `App.tsx` concentra navegação, carregamento, saves, criação de carreira, dados, configurações, callbacks, seleção nacional, transferências, staff, cenas, premiações e telas.

Isso funciona no protótipo, mas ficará difícil de manter conforme os sistemas crescerem.

**Recomendação:** separar gradualmente hooks e comandos como:

- `useCareerSession`;
- `useSaveSlots`;
- `useGameNavigation`;
- `useDataProfile`;
- `careerCommands`;
- `nationalTeamCommands`;
- `clubOperationsCommands`.

A mudança não precisa acontecer de uma vez. O importante é impedir que novos sistemas sejam adicionados diretamente ao componente principal.

### 7.3 `simulationLoop.ts` muito grande

O `simulationLoop.ts` funciona como centro de regras de várias áreas: tática, treino, partidas, finanças, imprensa, diretoria, histórico, transferências e temporada.

**Recomendação:** manter o loop como orquestrador e extrair regras para módulos menores:

```text
simulation/
├── dayAdvance.ts
├── matchdayAdvance.ts
├── seasonRollover.ts
├── boardEvaluation.ts
├── financeCycle.ts
├── playerDevelopment.ts
├── mediaCycle.ts
├── historyRecorder.ts
└── worldPulse.ts
```

### 7.4 Mistura entre estado de domínio e apresentação

O `GameState` contém dados de jogo, histórico, textos, cutscenes, notícias e elementos de apresentação. Isso é prático no início, mas pode tornar o save grande e difícil de versionar.

**Recomendação:** distinguir aos poucos:

- estado essencial do mundo;
- histórico;
- projeções para a interface;
- eventos temporários;
- conteúdo narrativo;
- dados visuais.

### 7.5 Uso de datas técnicas na simulação

Há pontos que usam `Date.now()` para criar IDs ou atualizar estado. Isso pode dificultar replays e testes determinísticos.

**Recomendação:** preferir relógio lógico do jogo, contador de eventos e IDs derivados de carreira, temporada, dia e tipo de evento. Timestamps técnicos devem ficar em metadados.

### 7.6 Versionamento de regras

A simulação já possui seed, mas uma carreira longa também precisa saber qual versão das fórmulas foi usada.

Registrar no save:

```text
gameVersion
rulesVersion
dataPackVersion
simulationVersion
seed
```

### 7.7 Dados privados

A opção de usar dados reais privados é interessante, mas cria complexidade de validação, origem, compatibilidade, segurança, migração e tratamento de dados incompletos.

**Recomendação:** manter o pacote fictício como caminho principal e tornar o pacote privado opcional. O jogo deve sempre funcionar sem importação de dados reais.

## 8. Loop principal recomendado

O ciclo principal deve ser simples de explicar:

```text
Analisar o clube
      ↓
Planejar treino e escalação
      ↓
Preparar a partida
      ↓
Acompanhar ou simular o jogo
      ↓
Interpretar o relatório
      ↓
Corrigir o planejamento
      ↓
Lidar com consequências
      ↓
Avançar a carreira
```

Cada sistema precisa se conectar a esse ciclo.

- **Treinamento:** melhora atributos, mas afeta fadiga.
- **Escalação:** melhora desempenho, mas pode diminuir moral de reservas.
- **Transferência:** resolve uma carência, mas compromete o orçamento.
- **Tática:** explora uma fraqueza, mas cria outra.
- **Imprensa:** aumenta confiança, mas pode gerar pressão.
- **Diretoria:** oferece recursos, mas impõe metas.
- **Base:** cria futuro, mas exige paciência.
- **Finanças:** limita decisões esportivas.
- **Partida:** revela se o planejamento funcionou.

## 9. Organização recomendada da experiência

### 9.1 Tela inicial

Deve responder rapidamente:

- qual é o próximo jogo;
- qual é a posição na tabela;
- qual é o principal problema do clube;
- qual decisão está pendente;
- como está a moral;
- como estão as finanças;
- qual é o objetivo atual.

### 9.2 Dashboard

O dashboard deve priorizar próximo compromisso, alertas, decisões, forma recente, confiança, situação financeira e resumo do elenco.

### 9.3 Centro de decisões

Uma seção pode reunir contratos pendentes, jogadores insatisfeitos, lesões, decisões da diretoria, coletivas, negociações e eventos da base.

Isso reduz a necessidade de visitar muitas telas para descobrir o que fazer.

### 9.4 Matchday

A partida pode oferecer quatro modos:

- **Instantâneo:** resultado e relatório.
- **Resumo:** principais momentos.
- **Destaques:** eventos importantes com intervenção ocasional.
- **Ao vivo:** minuto a minuto com mudanças táticas.

Essa divisão atende públicos diferentes sem criar quatro jogos separados.

### 9.5 Relatório pós-jogo

O relatório deve apresentar resultado, desempenho, chances, pontos fortes, problemas, jogador decisivo, impacto na tabela, impacto na diretoria, impacto na torcida e recomendação para o próximo treino.

## 10. Prioridades de desenvolvimento

### Prioridade 1 — Consolidar o ciclo principal

Garantir que o ciclo abaixo seja satisfatório:

- escolher escalação;
- definir treino;
- definir tática;
- jogar ou simular;
- receber relatório;
- observar impacto na tabela, moral e finanças;
- preparar a próxima rodada.

### Prioridade 2 — Melhorar consistência da simulação

Testar se:

- atributos importam;
- estilos diferentes produzem resultados diferentes;
- fadiga é relevante;
- substituições têm efeito;
- mando de campo não é exagerado;
- times fortes não vencem sempre;
- azar não domina a experiência;
- explicações correspondem ao resultado.

### Prioridade 3 — Melhorar onboarding

O jogador precisa aprender como montar uma escalação, interpretar condição física, definir treino, alterar a tática, simular uma rodada e ler o relatório.

O tutorial deve ensinar por meio de uma pequena carreira guiada, não apenas por textos longos.

### Prioridade 4 — Reduzir concentração arquitetural

Organizar gradualmente comandos, casos de uso, domínio, projeções, persistência e apresentação.

### Prioridade 5 — Controlar conteúdo

Definir quais telas são essenciais, quais são opcionais, quais sistemas estão em teste, quais estão prontos e quais são experimentais.

## 11. Roadmap recomendado

### Etapa 1 — Vertical slice

Criar uma experiência completa com uma liga, clubes fictícios, uma temporada, elenco, treinamento, tática, partida, diretoria, finanças, save/load e relatório.

O objetivo é avaliar diversão e coerência, não quantidade de sistemas.

### Etapa 2 — Carreira de longo prazo

Depois do vertical slice, consolidar evolução, contratos, mercado, base, staff, histórico, mudança de temporada e objetivos da diretoria.

### Etapa 3 — Mundo vivo

Depois da base estável, ampliar para várias divisões, mercado autônomo, treinadores adversários, seleções, rankings mundiais, premiações, mudanças de clube e carreiras mais longas.

### Etapa 4 — Apresentação e imersão

Depois da base estável, ampliar cenas, eventos especiais, cerimônias, imprensa, atmosfera, sons e assets adicionais.

A apresentação deve reforçar sistemas que já funcionam.

## 12. Critérios de sucesso

A Prancheta estará no caminho certo quando:

- o jogador souber qual decisão tomar em poucos segundos;
- uma derrota gerar vontade de tentar uma correção;
- uma vitória tiver uma explicação coerente;
- clubes pequenos forem divertidos de administrar;
- o jogador perceber diferenças entre estilos táticos;
- um jovem evoluir por causa de decisões identificáveis;
- o mercado criar dilemas financeiros;
- o calendário obrigar planejamento;
- a diretoria e torcida reagirem de forma compreensível;
- avançar uma rodada for rápido;
- uma temporada inteira produzir histórias;
- o jogo continuar legível em uma tela pequena.

A quantidade de telas não é um indicador suficiente. O principal indicador é a qualidade das decisões.

## 13. Veredito final

A Prancheta tem uma proposta forte e viável. A mistura entre Championship Manager, Brasfoot, PES e FIFA funciona porque cada referência está sendo usada para uma camada diferente do produto.

O projeto já tem uma base técnica e de sistemas considerável. O risco principal é crescer em largura antes de consolidar profundidade e conexão entre os sistemas.

As três prioridades que devem proteger o projeto são:

1. **O ciclo de decisão precisa ser divertido.**
2. **A partida precisa refletir as escolhas do jogador.**
3. **A carreira precisa lembrar e transformar o que aconteceu.**

Se essas três partes forem bem conectadas, a Prancheta não será apenas uma mistura de jogos conhecidos. Ela poderá ter uma identidade própria: um manager brasileiro visual, acessível, profundo e focado na experiência de construir uma carreira de treinador.

## 14. Regra de colaboração entre Manus e Antigravity

Este arquivo deve ser usado como documento de alinhamento de produto. Ele não substitui a documentação técnica do projeto nem autoriza alterações automáticas no código.

Antes de implementar uma nova funcionalidade, registrar:

- qual problema de gestão futebolística ela resolve;
- em qual parte do loop principal ela entra;
- quais sistemas existentes ela afeta;
- como será testada;
- qual é o critério para considerá-la concluída.

Alterações estruturais de arquitetura devem ser registradas no `PROJECT_MEMORY.md`. Este relatório deve receber atualizações quando a identidade do produto, as prioridades ou o escopo mudarem.
