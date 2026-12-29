# Relatório de arquitetura — Manager com cenas imersivas

**Projeto:** Prancheta  
**Plataformas finais:** Android APK e programa para PC  
**Objetivo:** criar um manager de futebol profundo com apresentação visual imersiva em momentos importantes.  
**Status:** direção de produto e arquitetura para alinhamento com Antigravity e Manus.

## 1. Decisão de produto

A Prancheta será principalmente um manager de futebol. O jogador administrará carreira, clube, elenco, tática, treinamento, mercado, finanças, diretoria e partidas.

A inspiração em PES e FIFA será usada em momentos selecionados de apresentação, atmosfera e emoção. O projeto não tentará transformar todas as telas em um jogo de futebol 3D.

A direção aprovada é:

> **Manager completo, com decisões profundas e cenas especiais de alta imersão nos momentos que importam para a carreira.**

A interface de gestão deve ser rápida. As cenas especiais devem ser mais elaboradas e aparecer quando tiverem significado para o jogador.

## 2. O que o jogador deve sentir

O jogador deve sentir que está construindo uma carreira, e não apenas navegando em menus.

Uma decisão importante deve poder terminar em uma apresentação marcante:

- uma contratação sendo apresentada no estádio;
- uma coletiva após uma sequência ruim;
- uma conversa com um jogador insatisfeito;
- uma reunião difícil com a diretoria;
- um intervalo decisivo;
- uma comemoração de título;
- uma despedida de ídolo;
- uma crise no vestiário;
- uma premiação;
- a chegada a um novo clube.

As cenas devem ser consequência do estado real da carreira. Elas não devem parecer vídeos aleatórios que poderiam aparecer em qualquer save.

## 3. O que não será feito

A Prancheta não será um clone de PES ou FIFA e não terá como requisito inicial:

- controlar diretamente cada jogador em uma partida 3D;
- recriar um motor de futebol completo;
- criar estádios tridimensionais para todos os clubes;
- animar cada situação de uma temporada;
- trocar todo o manager atual por uma engine de jogo;
- fazer todas as telas funcionarem como cenas 3D.

A qualidade visual será concentrada onde ela aumenta a imersão e reforça uma decisão de gestão.

## 4. Arquitetura em camadas

```text
Núcleo do manager
├── carreira
├── clubes
├── jogadores
├── mercado
├── contratos
├── finanças
├── calendário
├── simulação
├── histórico
└── saves

Interface de gestão
├── dashboard
├── elenco
├── tática
├── partida
├── mercado
├── finanças
├── diretoria
├── notícias
└── configurações

Camada de apresentação
├── cenas narrativas
├── estádio
├── coletiva
├── vestiário
├── contratação
├── intervalo
├── premiação
└── comemoração

Adaptadores de plataforma
├── Android APK
└── PC Windows
```

O núcleo de regras não deve depender da forma como uma cena é desenhada. O mesmo evento deve poder aparecer como texto simples, cena animada ou cena 3D sem alterar a regra que gerou o evento.

## 5. Núcleo do manager

O núcleo continuará responsável por:

- estado da carreira;
- clube controlado;
- clubes da IA;
- jogadores;
- atributos;
- contratos;
- tática;
- treinamento;
- partidas;
- competições;
- calendário;
- finanças;
- confiança da diretoria;
- confiança da torcida;
- lesões;
- transferências;
- desenvolvimento;
- histórico;
- notícias;
- saves.

A implementação atual em TypeScript deve ser preservada enquanto ela continuar atendendo ao comportamento do manager. A existência de cenas imersivas não exige reescrever esse núcleo.

## 6. Sistema de eventos de apresentação

As cenas devem ser disparadas por eventos de domínio, e não diretamente por componentes visuais.

Exemplos de eventos:

```text
TransferCompleted
BoardMeetingRequired
PlayerConversationCreated
DerbyStarted
SeasonWon
CoachHired
PlayerRetirement
PromotionConfirmed
RelegationConfirmed
ImportantSubstitution
HalfTimeDecisionRequired
```

O evento deve conter apenas os dados necessários para a apresentação:

```text
presentationEvent:
  id
  type
  priority
  careerId
  season
  day
  clubId
  playerId?
  opponentClubId?
  title
  context
  payload
```

A camada de apresentação decide como exibir o evento. O núcleo não deve importar React, Godot, Tauri, Capacitor ou APIs de renderização.

## 7. Níveis de apresentação

### 7.1 Nível básico — interface contextual

Será usado para a maioria dos eventos.

Pode incluir:

- cards;
- painéis;
- retratos;
- escudos;
- texto contextual;
- transições;
- zoom;
- destaque de dados;
- som curto;
- vibração no Android quando fizer sentido.

É adequado para notificações, pequenas decisões, lesões, alertas financeiros e conversas simples.

### 7.2 Nível intermediário — cena animada

Será usado para eventos que merecem mais atenção, mas não precisam de uma engine 3D.

Pode incluir:

- personagens ilustrados;
- parallax;
- iluminação animada;
- partículas;
- sons ambientes;
- movimentos de câmera;
- animação de entrada e saída;
- elementos do estádio ou vestiário;
- variações de clima e horário.

É adequado para coletivas, reuniões, conversas importantes e preparação de clássicos.

### 7.3 Nível avançado — cena renderizada ou 3D

Será reservado para momentos de grande impacto:

- apresentação de contratação;
- final de campeonato;
- comemoração de título;
- cerimônia de premiação;
- chegada a um clube grande;
- despedida de ídolo;
- anúncio de aposentadoria;
- decisão de carreira muito relevante.

Essa camada pode usar uma solução especializada, como Godot, somente quando o ganho visual justificar a complexidade e quando houver uma forma estável de empacotar a experiência no APK e no PC.

## 8. Recomendação de tecnologia

### 8.1 Manager e interface

Manter TypeScript, React e a estrutura atual enquanto a experiência de gestão continuar evoluindo bem.

Essas tecnologias atendem a:

- menus;
- dashboard;
- tabelas;
- formulários;
- relatórios;
- simulação;
- carreira;
- saves;
- interação com toque, mouse e teclado.

### 8.2 Cenas simples

Usar componentes da própria interface, CSS, SVG, Canvas, sprites, áudio e animações leves.

Essa solução reduz o custo de integração e funciona nos dois destinos do produto.

### 8.3 Cenas 3D ou muito visuais

Antes de decidir por uma migração completa, criar uma prova de conceito isolada. Godot pode ser avaliado para essa camada, mas não deve ser adicionado ao projeto inteiro sem validar:

- integração com o núcleo de dados;
- empacotamento para Android;
- empacotamento para Windows;
- troca de eventos entre sistemas;
- desempenho em aparelhos modestos;
- tamanho final do aplicativo;
- carregamento e descarregamento de cenas.

## 9. Prova de conceito recomendada

A primeira cena avançada deve ser uma **apresentação de contratação**.

### Entrada da cena

```text
playerName
playerPosition
shirtNumber
clubName
clubColors
clubCrest
transferType
transferFee
contractYears
coachName
presentationText
```

### Saída da cena

```text
PresentationCompleted
```

A cena deve:

1. receber os dados da transferência concluída;
2. mostrar o jogador com identidade do clube;
3. apresentar a contratação;
4. permitir pular a cena;
5. funcionar em Android e PC;
6. retornar ao manager sem perder estado;
7. não depender de internet;
8. funcionar em modo econômico com apresentação simplificada.

O resultado dessa prova deve orientar a decisão sobre novas cenas, não o contrário.

## 10. Partidas e apresentação

A partida continuará sendo uma simulação de manager, e não um jogo de controle direto.

A experiência pode oferecer:

- modo instantâneo;
- modo resumo;
- modo destaques;
- modo ao vivo;
- campo 2D;
- timeline;
- eventos de gol;
- substituições;
- ajustes táticos;
- instruções de beira de campo;
- momentum explicável;
- relatório pós-jogo.

Cenas de maior impacto podem aparecer antes, durante ou depois da partida:

- entrada em campo;
- clássico;
- intervalo;
- gol decisivo;
- expulsão;
- substituição importante;
- final;
- comemoração;
- entrevista pós-jogo.

Essas cenas devem ser acionadas pela importância do evento e pela configuração do jogador. Deve existir opção para pular ou reduzir a apresentação.

## 11. Imersão sem tornar o jogo lento

A imersão deve ser seletiva.

Uma cena longa em toda contratação tornaria o mercado cansativo. A solução é separar eventos comuns e eventos especiais.

### Eventos comuns

- card rápido;
- texto contextual;
- som curto;
- animação breve.

### Eventos importantes

- cena de duração média;
- personagem ou ambiente;
- decisão do jogador;
- consequência visível.

### Eventos históricos

- apresentação longa;
- câmera especial;
- trilha sonora;
- reação da torcida;
- registro permanente no histórico da carreira.

## 12. Adaptação para Android e PC

### Android

A apresentação deve priorizar toque, leitura rápida, modo retrato quando possível, modo paisagem para tática e partida, baixo consumo de memória, carregamento sob demanda e opção de reduzir animações.

### PC

A apresentação pode usar tela maior, resolução superior, mouse, teclado, tela cheia, volume independente, atalhos e maior densidade de informação.

A lógica do evento deve ser a mesma. A composição visual pode mudar por plataforma.

## 13. Performance

O sistema deve seguir estas regras:

- não carregar todos os assets de cenas ao iniciar;
- carregar cada cena somente quando necessário;
- liberar recursos após fechar uma cena;
- permitir apresentação reduzida;
- evitar vídeos grandes para eventos frequentes;
- manter o núcleo da simulação separado da animação;
- usar worker ou processamento assíncrono para simulações maiores;
- salvar o estado antes de iniciar uma cena de alto impacto;
- permitir recuperação se o aplicativo for fechado durante a cena.

No Android, o modo econômico deve reduzir animações, áudio, partículas e resolução sem alterar a regra do jogo.

## 14. O que deve ser priorizado

### Prioridade 1 — Sistema de cenas

Criar um contrato único para eventos de apresentação, prioridades, modo de exibição, possibilidade de pular e conclusão.

### Prioridade 2 — Melhoria das cenas existentes

A Prancheta já possui elementos de cenas, cutscenes, personagens e ambientes. O próximo passo deve ser organizar esses recursos em um sistema reutilizável.

### Prioridade 3 — Cena de contratação

Criar uma cena forte que prove o valor da camada imersiva sem exigir uma migração completa.

### Prioridade 4 — Cena de partida decisiva

Criar uma experiência especial para clássico, final, promoção ou título.

### Prioridade 5 — Integração com histórico

Registrar cenas relevantes na memória da carreira para que elas tenham consequência e possam ser revisitadas.

## 15. O que não deve ser priorizado agora

- migração completa para Unity;
- migração completa para Godot sem prova de conceito;
- criação de estádio 3D para todos os clubes;
- animação 3D de todas as partidas;
- cutscenes para cada ação simples;
- vídeos pesados para eventos frequentes;
- substituição do núcleo de simulação atual;
- reconstrução completa da interface antes de validar as cenas.

## 16. Critérios de aceitação

A arquitetura de cenas será considerada bem direcionada quando:

- uma decisão do manager puder gerar uma apresentação contextual;
- o evento visual receber dados reais da carreira;
- a cena puder ser pulada;
- o jogador puder escolher apresentação reduzida;
- Android e PC exibirem o mesmo evento;
- o save permanecer íntegro antes e depois da cena;
- a ausência de internet não impedir a cena;
- o modo econômico continuar jogável;
- o sistema permitir adicionar novas cenas sem alterar o núcleo da simulação;
- uma cena importante parecer especial sem tornar todo o jogo lento.

## 17. Critério para adotar Godot ou outra engine

A adoção de uma engine especializada para cenas avançadas só deve ocorrer quando uma prova de conceito demonstrar que a solução atual não consegue entregar o resultado visual desejado.

A decisão deve considerar:

- ganho visual real;
- custo de reescrita;
- tamanho do APK;
- desempenho em Android intermediário;
- estabilidade no Windows;
- facilidade de integração;
- manutenção de assets;
- experiência de desenvolvimento;
- impacto no cronograma;
- possibilidade de reutilizar a cena em diferentes situações.

A engine não deve ser escolhida apenas porque é mais conhecida. Ela deve resolver uma limitação concreta da experiência.

## 18. Veredito

A melhor direção para a Prancheta é manter o manager em TypeScript e criar uma camada de apresentação imersiva em níveis.

Cenas comuns podem usar a interface atual com animação e áudio. Cenas especiais podem usar recursos visuais mais avançados. Godot ou outra engine pode ser avaliada em uma prova de conceito, sem obrigar o projeto inteiro a migrar.

Essa abordagem preserva o trabalho já feito, mantém o foco na carreira e abre espaço para momentos de apresentação próximos da sensação de PES e FIFA.

A meta não é fazer cada tela parecer uma partida 3D. A meta é fazer o jogador lembrar dos momentos importantes da carreira.

## 19. Instrução para o Antigravity

Trate este documento como direção oficial para a camada de apresentação.

Ao implementar uma nova cena:

1. Identifique qual evento de carreira a dispara.
2. Defina os dados que vêm do núcleo do manager.
3. Escolha o nível de apresentação adequado.
4. Permita pular ou reduzir a cena.
5. Garanta funcionamento offline.
6. Teste Android e PC.
7. Não coloque regras de negócio dentro da cena.
8. Registre decisões de engine no `PROJECT_MEMORY.md`.
9. Não migre o manager inteiro apenas para melhorar uma cena.
10. Priorize cenas que aumentem a importância de decisões reais do jogador.
