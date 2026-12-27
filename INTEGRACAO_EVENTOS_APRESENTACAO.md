# Integração de eventos de apresentação — Prancheta

**Data:** 2026-12-27  
**Objetivo:** complementar a PoC visual do Antigravity com uma fila de eventos gerada pelo núcleo do manager.  
**Escopo desta frente:** domínio, persistência compatível, integração das operações reais de contratação e host visual animado.  
**Arquivos visuais do Antigravity não alterados:** `InteractiveSceneStage.tsx`, `GameShell.tsx`, `components.css` e `tokens.css`.

---

## 1. O que foi implementado

### 1.1 Fila pura de apresentações

Foi criado:

```text
src/game/presentationQueue.ts
```

O módulo é TypeScript puro e não importa React, DOM, Capacitor, Tauri ou APIs de armazenamento.

Responsabilidades:

- adicionar eventos sem duplicidade;
- ordenar por prioridade (`historic`, `high`, `medium`, `low`);
- consultar o próximo evento;
- concluir ou pular um evento;
- adiar um evento sem perdê-lo;
- impedir que um evento já concluído volte após save/load;
- normalizar dados antigos ou incompletos.

Funções públicas:

```ts
enqueuePresentationEvent(state, event)
peekPresentationEvent(state)
completePresentationEvent(state, eventId)
deferPresentationEvent(state, eventId)
normalizePresentationQueue(state)
```

### 1.2 Campos adicionados ao `GameState`

Foram adicionados campos opcionais para manter compatibilidade com saves antigos:

```ts
pendingPresentationEvents?: PendingPresentationEvent[];
completedPresentationEventIds?: string[];
```

Os campos são opcionais de propósito. Saves antigos continuam válidos e recebem uma fila vazia durante a migração.

### 1.3 Migração de saves

`src/game/migration.ts` agora normaliza a fila durante o carregamento.

A migração:

- remove eventos duplicados;
- ignora eventos já concluídos;
- ordena eventos pendentes;
- preserva saves sem os novos campos;
- limita o histórico de eventos concluídos a 200 IDs.

### 1.4 Contratações que agora geram eventos

`src/game/simulationLoop.ts` agora gera `PresentationEvent<TransferPresentationPayload>` depois de operações concluídas:

- contratação de agente livre;
- compra de jogador de outro clube;
- promoção de jogador da base.

As operações recusadas ou inválidas não geram eventos.

A fila usa o contrato já criado em:

```text
src/game/presentationEvents.ts
```

O ID permanece determinístico:

```text
evt-transfer-${season}-${day}-${clubId}-${playerId}
```

O `careerId` usa temporariamente `state.saveId`, pois o `GameState` ainda não possui um campo separado de `careerId`. Essa decisão deve ser revisada quando o modelo definitivo de carreira for introduzido.

---

## 2. Host visual e transições

Foi criado um host independente em:

```text
src/components/game/TransferPresentationOverlay.tsx
src/components/game/TransferPresentationOverlay.css
```

O `App.tsx` agora consulta `peekPresentationEvent(gameState)` e monta o host sem mover regras de negócio para React.

O próximo fluxo recomendado é:

```text
const nextPresentation = peekPresentationEvent(gameState);

if (nextPresentation?.type === 'TransferCompleted') {
  renderizar TransferPresentationOverlay;
}
```

A interface deve:

1. obter o primeiro evento da fila;
2. respeitar `settings.economyMode` e `settings.reduceMotion`;
3. converter o payload para `TransferPresentationOverlay`;
4. chamar `completePresentationEvent` em `Continuar`;
5. chamar `deferPresentationEvent` em `Ver depois`;
6. salvar o estado após a conclusão;
7. não abrir outra apresentação enquanto uma estiver ativa.

O host possui este contrato:

```ts
TransferPresentationOverlayProps {
  event: PendingPresentationEvent | null;
  settings: GameSettings;
  onComplete: (eventId: string) => void;
  onDefer: (eventId: string) => void;
}
```

### Comportamento visual

- `basic`: cartão compacto, sem animações de destaque;
- `animated`: entrada com escala/opacidade, brilho de ambiente e microflutuação;
- `showcase`: mesma base com atmosfera reforçada para contratações históricas;
- saída animada antes de concluir ou adiar;
- modo econômico e `reduceMotion` rebaixam o tier e encurtam a transição;
- `prefers-reduced-motion` desativa keyframes;
- layout responsivo para Android e Windows;
- nenhuma imagem, vídeo ou rede externa é necessária.

---

## 3. Regras de prioridade

A fila ordena os eventos assim:

```text
historic
high
medium
low
```

Dentro da mesma prioridade:

1. evento com dia mais antigo;
2. em empate, ID determinístico em ordem alfabética.

Uma contratação importante pode, portanto, aparecer antes de um evento comum de menor impacto.

---

## 4. Exemplo de funcionamento

Ao concluir uma compra:

```text
buyPlayerFromClub()
  → altera clubes
  → registra finanças
  → registra notícia
  → registra histórico do jogador
  → cria TransferCompleted
  → adiciona o evento à fila
  → retorna novo GameState
```

Ao concluir uma promoção da base:

```text
promoteYouthPlayer()
  → move atleta da base para o elenco
  → atualiza objetivo de jovens
  → registra notícia
  → registra histórico
  → cria TransferCompleted com transferType = base
  → adiciona o evento à fila
```

---

## 5. Limitações conhecidas

- A fila ainda não possui uma UI própria para listar eventos adiados.
- A estrutura ainda usa `state.saveId` como `careerId` provisório.
- A persistência definitiva continua sendo a camada atual de localStorage/IndexedDB; SQLite permanece como direção futura.
- O overlay atual cobre eventos `TransferCompleted`; os demais tipos aguardam hosts específicos.
- A fila foi criada para ser integrada progressivamente, sem obrigar uma migração visual imediata.

---

## 6. Próximo passo recomendado para o Antigravity

Evoluir o host atual ou extrair a seleção de hosts para um adaptador separado, preferencialmente:

```text
src/components/game/PresentationEventHost.tsx
```

Esse adaptador deve:

- receber `GameState` e `GameSettings`;
- consultar a fila;
- escolher o overlay pelo tipo do evento;
- executar `completePresentationEvent` ou `deferPresentationEvent`;
- retornar o estado ao callback do app;
- manter a regra de negócio fora do React.

Depois da integração animada da contratação, a mesma fila pode receber:

- `BoardMeetingRequired`;
- `PlayerConversationCreated`;
- `DerbyStarted`;
- `SeasonWon`;
- `PlayerRetirement`;
- `PromotionConfirmed`;
- `RelegationConfirmed`;
- `ImportantSubstitution`;
- `HalfTimeDecisionRequired`.

---

## 7. Critério de aceitação desta frente

A integração será considerada concluída quando:

- uma contratação real criar um evento;
- o evento sobreviver ao save/load;
- a apresentação aparecer uma única vez;
- `Continuar` remover o evento da fila após a transição de saída;
- `Adiar` mantiver o evento disponível;
- o modo econômico usar a apresentação compacta e sem destaque;
- entrada e saída respeitarem `reduceMotion` e `prefers-reduced-motion`;
- nenhuma regra de negócio ficar dentro do componente visual;
- Android e PC consumirem o mesmo evento;
- uma contratação recusada não criar apresentação;
- saves antigos continuarem carregando.
