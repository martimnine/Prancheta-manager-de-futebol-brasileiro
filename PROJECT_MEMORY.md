# PROJECT_MEMORY — Prancheta

**Projeto:** Prancheta — Manager de Futebol Brasileiro  
**Última atualização:** 2026-12-27  
**Documentos de alinhamento oficiais:**
- [DECISAO_PLATAFORMAS_PRANCHETA.md](DECISAO_PLATAFORMAS_PRANCHETA.md)
- [RELATORIO_AVALIACAO_PRANCHETA.md](RELATORIO_AVALIACAO_PRANCHETA.md)
- [RELATORIO_MANAGER_CENAS_IMERSIVAS.md](RELATORIO_MANAGER_CENAS_IMERSIVAS.md)

Este arquivo é a memória arquitetural oficial do repositório. Toda decisão estrutural de plataforma, domínio, simulação, persistência, camada de apresentação ou direção visual deve ser registrada aqui.

---

## 1. Destinos Oficiais e Regra Offline-First

1. **Plataformas finais oficiais:**
   - **Android** — distribuído como **APK** empacotado com **Capacitor**.
   - **PC Windows** — distribuído como programa desktop instalável empacotado com **Tauri** (sem Electron salvo necessidade concreta futura).
2. **Papel do navegador:** apenas ambiente auxiliar de desenvolvimento, prototipagem, testes visuais e debug. O navegador **não** é plataforma final do produto.
3. **Regra 100% Offline-First:** toda a carreira principal (iniciar carreira, avançar dia, simular partidas, tática, treino, mercado local, finanças, diretoria, histórico, cenas de apresentação e save/load/exportação) deve funcionar integralmente sem conexão com a internet.
4. **Fronteira estrita de camadas:**
   - **Núcleo de domínio e simulação (`src/game/`):** 100% TypeScript puro. **Proibido** importar React, DOM (`window`, `document`), Capacitor, Tauri ou APIs de renderização.
   - **Interface compartilhada (`src/components/`, `src/styles/`):** React + Vite + CSS responsivo adaptado para toque (Android) e mouse/teclado/telas grandes (Windows).
   - **Adaptadores de plataforma:** acesso a filesystem, áudio nativo, vibração, notificações e janelas isolado atrás de interfaces abstratas.
5. **Persistência e versionamento de saves:**
   - Direção definitiva: **SQLite local** atrás de repositórios independentes da UI, com migrations versionadas, backup antes de migração e exportação/importação de saves (`localStorage`/IndexedDB permanecem apenas como transição).
   - Metadados obrigatórios de save: `gameVersion`, `rulesVersion`, `simulationVersion`, `dataPackVersion`, `saveId`, `careerId`, `seed`, `createdAt`, `updatedAt`.
   - Base fictícia permanece como caminho principal; pacotes privados de dados são estritamente opcionais.

---

## 2. Modelo Comercial

- **Jogo Premium:** produto fechado e completo, **sem moedas virtuais**, **sem microtransações** e **sem Loja Pix**.
- Qualquer resquício legado de loja/pagamento não faz parte da visão oficial do produto e não deve receber expansão funcional.

---

## 3. Loop Principal Protegido e Plano de Desacoplamento

### 3.1 Loop Principal Protegido
Toda nova funcionalidade deve declarar em qual etapa do loop entra e qual problema de gestão futebolística resolve:

```text
Analisar o clube
  → Planejar treino e escalação
  → Preparar a partida
  → Acompanhar ou simular o jogo
  → Interpretar o relatório
  → Corrigir o planejamento
  → Lidar com consequências
  → Avançar a carreira
```

### 3.2 Regras de Determinismo no Domínio
- **Proibido `Date.now()` ou `Math.random()` para gerar IDs de domínio ou decidir resultados de simulação.**
- IDs de eventos e entidades de domínio devem ser derivados deterministicamente do relógio lógico do jogo (ex.: `careerId`, `season`, `day`, `clubId`, `playerId`, tipo do evento). Timestamps técnicos ficam restritos a metadados de persistência.

### 3.3 Desacoplamento Gradual de `App.tsx`
- Não adicionar novos sistemas diretamente em `App.tsx`.
- Extrair gradualmente hooks e módulos de comando dedicados:
  - `useCareerSession`
  - `useSaveSlots`
  - `useGameNavigation`
  - `useDataProfile`
  - `careerCommands`
  - `nationalTeamCommands`
  - `clubOperationsCommands`

### 3.4 Desacoplamento Gradual de `simulationLoop.ts`
- Manter `simulationLoop.ts` como orquestrador fino e extrair regras para submódulos coesos:
  - `simulation/dayAdvance.ts`
  - `simulation/matchdayAdvance.ts`
  - `simulation/seasonRollover.ts`
  - `simulation/boardEvaluation.ts`
  - `simulation/financeCycle.ts`
  - `simulation/playerDevelopment.ts`
  - `simulation/mediaCycle.ts`
  - `simulation/historyRecorder.ts`
  - `simulation/worldPulse.ts`

---

## 4. Camada de Apresentação Desacoplada (`PresentationEvent`)

As cenas imersivas são disparadas por eventos de domínio e nunca contêm regras de negócio.

- **Contrato oficial:** [`src/game/presentationEvents.ts`](src/game/presentationEvents.ts) (TypeScript puro, zero imports de React/DOM).
- **Tipos de evento suportados:**
  `TransferCompleted`, `BoardMeetingRequired`, `PlayerConversationCreated`, `DerbyStarted`, `SeasonWon`, `CoachHired`, `PlayerRetirement`, `PromotionConfirmed`, `RelegationConfirmed`, `ImportantSubstitution`, `HalfTimeDecisionRequired`.
- **Níveis de apresentação (`PresentationTier`):**
  1. `'basic'` (**básico**): interface contextual (cards, retratos, escudos, texto, som curto).
  2. `'animated'` (**animado**): cena leve 2D/CSS/SVG/Canvas com personagens ilustrados, parallax, iluminação e áudio ambiente.
  3. `'showcase'` (**destaque**): cena de alto impacto reservada para momentos marcantes da carreira (apresentação de contratação, final, título, premiação, despedida de ídolo).
- **Garantias obrigatórias em todas as cenas:**
  - 100% **offline** (zero dependência de rede ou vídeos externos);
  - Sempre **pulável** (`skip`) retornando ao estado íntegro do manager;
  - Compatível com **modo econômico** (`economyMode`) e **redução de movimento** (`reduceMotion`): `resolveEffectivePresentationTier(event, settings)` rebaixa automaticamente para `'basic'`;
  - Save persistido/íntegro antes e depois de cenas de alto impacto.
- **PoC nº 1 Oficial — Apresentação de Contratação:**
  - Entrada: `PresentationEvent<TransferPresentationPayload>` gerado por `buildTransferPresentationEvent(...)` com ID determinístico `evt-transfer-${season}-${day}-${clubId}-${playerId}`.
  - Saída: `PresentationCompleted`.
- **Critério de engine externa (ex.: Godot):** não migrar o manager; avaliar engine especializada apenas após PoC isolada comprovar ganho visual real, tamanho de APK controlado, bom desempenho em Android intermediário e estabilidade no Windows.

---

## 5. Direção Visual v2

1. **Navegação superior:** barra superior horizontal em pílula (*pill top bar*) unificando navegação e contexto da carreira.
2. **Estética base:** **Glass Verde-Estádio** (inspiração *Empire Eleven 2026*) — superfícies translúcidas em vidro escuro com acentos de gramado e tipografia limpa para leitura rápida em Android e PC.
3. **Dia de Jogo (Matchday):** direção **CM16 / SM27** — simulação interativa minuto a minuto, campo 2D/visualização tática leve, momentum explicável, substituições, instruções de beira de campo e 4 ritmos (`instantâneo`, `resumo`, `destaques`, `ao vivo`).
4. **Cenas Imersivas:** direção **PES 2021** — momentos pontuais de alta atmosfera (apresentação de contratação, vestiário, coletiva, clássico, comemoração de título) acionados por `PresentationEvent`.

---

## 6. Protocolo de Validação e Registro

- Toda alteração estrutural no núcleo de domínio ou contratos compartilhados deve passar por `npx.cmd tsc --noEmit` com zero erros.
- Decisões futuras de persistência (SQLite), empacotamento (Capacitor/Tauri), refatoração de `simulationLoop.ts`/`App.tsx` e novas PoCs de cenas devem ser anexadas a este documento.

---

## 7. Marco de integração — Fila de apresentações

Em 2026-12-27 foi criada a camada pura `src/game/presentationQueue.ts` para conectar eventos do domínio à apresentação visual sem colocar regras de negócio em React.

### Decisões registradas

- `GameState` agora aceita `pendingPresentationEvents` e `completedPresentationEventIds` como campos opcionais.
- `migration.ts` normaliza a fila para preservar compatibilidade com saves antigos.
- A fila deduplica por ID determinístico, ordena por prioridade e permite concluir, pular ou adiar eventos.
- Contratações reais de agente livre, compra de jogador e promoção da base agora geram `TransferCompleted` por meio do contrato `presentationEvents.ts`.
- `InteractiveSceneStage.tsx`, `GameShell.tsx` e estilos visuais não foram alterados nesta frente.
- O `App.tsx` ainda precisa montar o host visual que consome o primeiro evento da fila e chama `completePresentationEvent` ou `deferPresentationEvent`.
- Até existir um campo próprio de carreira, `state.saveId` é usado como `careerId` provisório na criação do evento.

### Documento de integração

O detalhamento técnico está em [`INTEGRACAO_EVENTOS_APRESENTACAO.md`](INTEGRACAO_EVENTOS_APRESENTACAO.md).

### Validação

`npx.cmd tsc --noEmit` foi executado após a integração e terminou sem erros.

---

## 8. Marco de apresentação animada — Contratações

Em 2026-12-27, a fila de `TransferCompleted` passou a ter um consumidor visual real, sem alterar o núcleo de simulação nem os componentes visuais em desenvolvimento pelo Antigravity.

### Implementação

- Criado `src/components/game/TransferPresentationOverlay.tsx` como host React independente.
- Criado `src/components/game/TransferPresentationOverlay.css` com transições isoladas de entrada e saída, brilho ambiental, microflutuação e layout responsivo.
- `App.tsx` agora consulta `peekPresentationEvent(gameState)` e conecta:
  - `Continuar carreira` → `completePresentationEvent`;
  - `Ver depois` → `deferPresentationEvent`.
- O evento só é removido após a transição de saída, preservando a integridade do save.

### Política de movimento

- `basic`, `animated` e `showcase` continuam sendo resolvidos pelo contrato do domínio.
- `economyMode` e `reduceMotion` rebaixam a apresentação para `basic` e encurtam a transição.
- `prefers-reduced-motion` desativa os keyframes CSS.
- O visual é offline-first: não depende de vídeo, imagem externa ou rede.

### Limites desta milestone

- O host atual cobre apenas `TransferCompleted`.
- `InteractiveSceneStage.tsx`, `GameShell.tsx`, `components.css` e `tokens.css` permaneceram intocados.
- Os próximos eventos devem receber hosts próprios ou um adaptador de apresentação por tipo.


## 9. Marco visual — Apresentação configurável da partida ao vivo

Em 2026-12-27 foi adicionada uma camada de apresentação ao campo 2D existente. Ela lê snapshots, eventos, ritmo, stamina, posse, momentum e instruções já disponíveis. Após revisão independente, foram removidas as âncoras arbitrárias de passe e gol e completada a política de movimento reduzido. A camada não altera resultados, regras, tática, stamina nem estado da simulação.

### Decisões e contrato

- A política visual pura fica em `src/game/matchPresentation/`; não importa React, DOM ou APIs do navegador.
- `MatchdayView` mantém a escolha do perfil em estado local, com `broadcast` como padrão. A preferência não é gravada no save.
- Os perfis `compact`, `broadcast`, `cinematic` e `tactical` variam somente elementos de renderização.
- `economyMode` força o perfil efetivo `compact`. `reduceMotion` local e `prefers-reduced-motion` do sistema desligam trilha, pressão, atmosfera, ênfase de câmera, impacto de gol e movimento dos jogadores; a política CSS no wrapper cancela animações e transições também em estilos inline e na barra de zonas. Etiquetas informativas estáticas permanecem.
- `visualEventResolver` usa somente o `MatchEvent` do minuto atual e não estima a posição do evento. A linha de passe com offset inventado e o ripple de gol centrado no campo foram removidos; não serão substituídos até haver coordenadas reais no snapshot/evento.
- O campo SVG usa o snapshot atual; as transições de jogador dependem apenas do perfil, velocidade visual e stamina exibida. O subsistema de áudio existente foi preservado.
- Nenhuma dependência, imagem, fonte, áudio ou chamada de rede foi adicionada.

### Arquivos desta milestone

- Alterados: `src/components/game/LiveMatchPitch.tsx`, `src/components/game/MatchdayView.tsx`, `src/components/game/NewGameWizard.tsx`, `src/data/packs/types.ts`, `src/data/packs/validator.ts` e `package.json`.
- Criados: `src/components/game/LiveMatchPitchEffects.css`, `src/game/matchPresentation/matchVisualSettings.ts`, `motionProfiles.ts`, `visualEventResolver.ts`, `matchVisualSettings.test.ts` e `src/data/packs/validator.test.ts`.
- Criados para registrar o design e decisões adotados: `GDD.md` e `DECISOES.md`.
- `InteractiveSceneStage.tsx`, `GameShell.tsx`, `src/styles/components.css` e `src/styles/tokens.css` permaneceram intactos.

### Validação e limites

- `npx.cmd tsc --noEmit` passou.
- `npm.cmd test` passou com 61/61 testes, incluindo a camada `matchPresentation` e dois testes de regressão para DataPack sem nome válido.
- `npm.cmd run build` passou; Vite ainda avisa sobre `__dirname` na configuração e sobre um chunk maior que 500 kB.
- A revisão independente posterior não encontrou regressões nos três itens corrigidos; observou que o teste específico não entrava na suíte padrão, então `package.json` foi ajustado.
- Em origem temporária `http://127.0.0.1:3002`, o fluxo fictício percorreu o wizard móvel (590–600 px), criou carreira e abriu painel, preparação e campo SVG ao vivo em `broadcast`; o campo mostrou as duas equipes, placar/relógio e indicadores visuais, e a leitura do console retornou zero erros. Desktop não foi validado.
- Causa reproduzida do erro `Cannot read properties of undefined (reading 'trim')`: `validateDataPack` aceitava atleta sem `name`; o loader chegava a `makeShortName(seed.name)` em `src/data/packs/loader.ts`. O validador agora rejeita nome ausente, vazio ou composto só por espaços com `INVALID_PLAYER_NAME`, antes da criação do estado.
- `src/data/packs/validator.test.ts` cobre a entrada inválida e confirma que `createGameStateFromDataPack` retorna erro de validação, sem lançar a exceção. Esses testes foram incorporados ao `npm test` padrão.

---

## 10. Cabeçalho do assistente de novo jogo

Em 2026-12-27, a barra clara do topo do `NewGameWizard` foi alinhada à identidade escura verde-estádio já usada nas telas de partida. O título e o subtítulo agora têm contraste claro, os botões do cabeçalho usam superfície escura e têm altura mínima de 44 px. O botão de ação dourado, os rótulos, a ordem das etapas e a lógica de seleção/avanço foram preservados. A mudança está isolada no componente; estilos globais não foram alterados.

A revisão UX estática considerou o CTA claro e o visual coerente com o GDD, mas não validou o resultado em browser. Na ocasião, apontou que o botão “Gerenciar DataPacks”, no conteúdo desta tela, ainda não garantia altura mínima de 44 px; a observação foi resolvida nesta rodada com `min-h-11`, conforme atualização abaixo.

### Atualização de encerramento (2026-12-27)

A pendência do botão “Gerenciar DataPacks” foi resolvida com `min-h-11` (44 px), mantendo paleta, ação e posicionamento. O viewport móvel confirmou o cabeçalho escuro e a navegação do wizard; desktop continua sem captura nesta sessão.

---

## 11. Pirâmide Nacional em 4 Divisões (Série A, B, C e D)

Em 2026-12-27, o universo fictício padrão (`fictional`) foi expandido de 2 para **4 divisões nacionais** (`LeagueTier = 1 | 2 | 3 | 4`):
- **Série A (`br-serie-a-2026`, tier 1):** 20 clubes, 38 rodadas, 4 rebaixados.
- **Série B (`br-serie-b-2026`, tier 2):** 12 clubes, 22 rodadas, 4 promovidos / 4 rebaixados.
- **Série C (`br-serie-c-2026`, tier 3):** 12 clubes fictícios brasileiros inéditos, 22 rodadas, 4 promovidos / 4 rebaixados.
- **Série D (`br-serie-d-2026`, tier 4):** 12 clubes fictícios brasileiros inéditos, 22 rodadas, 4 promovidos.

### Decisões de arquitetura e retrocompatibilidade
- `createNewGameState` ativa a pirâmide completa de 56 clubes automaticamente quando a liga inicial tem `tier >= 3` ou quando `includeLowerDivisions: true` (passado pelo `NewGameWizard` em `App.tsx`), mantendo o comportamento clássico de 32 clubes (20 A + 12 B) para chamadas legadas diretas em Série A/B sem o flag, preservando 100% da suíte de testes anterior.
- `competitionsEngine.ts` introduz `getLeagueTierFromId`, divisão automática em chaves para Estaduais com mais de 8 clubes (garantindo zero conflito com `NATIONAL_FIRST_DAY = 28`) e `guaranteedCupClubId` para assegurar que o clube do jogador dispute a Copa do Brasil mesmo começando na Série C ou D.
- `simulationLoop.ts` generaliza `getLeaguePromotionRelegationSummary`, `computeSeasonAwardsSummary` e `startNextSeason` para operar em N divisões adjacentes (`D ↔ C ↔ B ↔ A`), com cotas de TV, premiações e ofertas de empréstimo escalonadas por divisão.
- Cobertura de testes dedicada adicionada em `src/game/lowerDivisions.test.ts`.


---

## 12. Direção Artística 3D Oficial — Low Poly Estilizado de Estúdio (2026-12-27)

- **Decisão oficial do usuário:** Adotar **Low Poly Estilizado de Estúdio** (malha geométrica facetada limpa com *flat shading* / chanfros intencionais, proporções atléticas estilizadas e iluminação dramática de estúdio, na linha de *Synty / Art of Rally / Football Tactics*) como estilo 3D padrão para **todos os personagens do Prancheta** (Técnico, Presidente, Repórter, Jogadores e Comissão).
- **Por quê:** Elimina o vale da estranheza (*uncanny valley*), garante identidade artística autoral competitiva na Steam, permite customização modular 100% fiel em tempo real (`Hair_*`, `Beard_*`, `Outfit_*`, `Skin_*`, `Iris_*`) e mantém cada `.glb` ultra-leve (~150–400 KB, ~2k–4k triângulos) rodando a 60 FPS tanto em PC quanto em Android APK.

---

## 13. Aparência Determinística Low Poly, Prestígio Internacional no Mercado e Expansão da Base Privada (2026-12-27)

- **Gerador Determinístico de Aparência Low Poly (`src/game/playerAppearance.ts`):**
  - Módulo 100% TypeScript puro exportando `Player3DAppearance` e `resolvePlayer3DAppearance(player)`.
  - Usa hash FNV-1a + PRNG determinístico sobre `id + name` com perfis regionais coerentes (Brasil, Cone Sul, Andino/Caribe, Mediterrâneo, Norte da Europa, França, África Subsaariana, Norte da África/Oriente, Leste Asiático), coerência etária (barba/grisalho/calvície) e biométrica por posição/altura (`shoulderWidth` ampliado em GK/CB, `isGoalkeeper: position === 'GK'`), além de presets opcionais para nomes conhecidos da base privada.
- **IA de Prestígio Global & Realismo de Mercado (`src/game/simulationLoop.ts`):**
  - Exporta `evaluateClubPrestigeForSigning(state, targetPlayer, sellerClub?)` calculando o Prestígio Global (`0–100`) a partir de reputação base, divisão/tier, títulos na carreira (Nacional, Copa, Continental/Libertadores, Mundial de Clubes), estrutura (Estádio + CT), receita comercial/sócios e posição atual.
  - Clubes sul-americanos precisam atingir patamar global realista (`OVR 84–86 >= 82`, `87–89 >= 88`, `90+ >= 94`) para contratar estrelas de elite europeia/mundial (`age <= 31`), com descontos realistas para veteranos (`age >= 33`) e atletas sul-americanos. Integrado em `negotiateTransferOffer`, `buyPlayerFromClub` e `signFreeAgent`.
- **Expansão de Ligas na Base Privada (`src/data/packs/privateRealCatalog.ts`):**
  - Adicionadas **Série C** (`real-br-serie-c-2026`, 12 clubes) e **Série D** (`real-br-serie-d-2026`, 12 clubes), completando a pirâmide brasileira privada com 56 clubes.
  - Organizadas e expandidas as grandes ligas mundiais com 6 clubes cada: **Premier League** (`real-eng-premier-2026`), **La Liga** (`real-esp-laliga-2026`), **Serie A Italiana** (`real-ita-seriea-2026`), **Bundesliga** (`real-ger-bundesliga-2026`), **Ligue 1** (`real-fra-ligue1-2026`), **Liga Profesional Argentina** (`real-arg-primera-2026`) e **Liga Sul-Americana CONMEBOL** (`real-conmebol-superliga-2026`) — totalizando **11 ligas e 98 clubes** no pacote `mundo`.
- **Validação:** `npx.cmd tsc --noEmit` sem erros e `npm.cmd test` com **80/80 testes passando** (incluindo `src/game/marketPrestigeAndAppearance.test.ts`).

---

## 14. Empacotamento Multiplataforma, Code-Splitting, Limpeza de Assets e Flag Jurídica de Loja (2026-12-27)

- **Code-Splitting em `vite.config.ts` (Vite 8 / Rolldown):**
  - Configurado `build.rollupOptions.output.manualChunks` para separar `vendor-three` (`three`, ~660 kB), `data-packs` (`src/data/packs/`, ~290 kB), `vendor-react` (`react` + `react-dom` + `scheduler`, ~217 kB) e `vendor-sql` (`sql.js`, ~56 kB).
  - O bundle principal (`dist/assets/index-*.js`) foi reduzido de **2,37 MB** para **1,16 MB** (`310,84 kB` gzip) — corte de ~51% no chunk inicial.
  - Substituído `__dirname` por `fileURLToPath(import.meta.url)` e adicionada exclusão de `**/*.glb` e `**/*.map` no `workbox.globIgnores` do `vite-plugin-pwa`.
- **Limpeza de Assets Mortos em `public/assets/aistudio/`:**
  - Removidos **45 arquivos mortos** (31 protótipos `.html` + 14 rascunhos `.md`) não referenciados em runtime, economizando **5,27 MB** (`5.525.475` bytes) no repositório, no `dist/` e no precache PWA.
  - Preservados exclusivamente os **7 arquivos `.jpeg`** (`7,49 MB`) utilizados em runtime (`TitleScreen`, `StadiumBackdrop`, `MatchdayView`, `InteractiveSceneStage` e `AssetLibraryModal`).
- **Scaffold Nativo Oficial (Capacitor Android APK + Tauri v2 PC Windows/Steam):**
  - Criado `capacitor.config.ts` (`appId: 'com.prancheta.manager'`, `appName: 'Prancheta'`, `webDir: 'dist'`, `android.backgroundColor: '#060D1A'`, 100% offline-first).
  - Criado scaffold completo **Tauri v2** em `src-tauri/` (`tauri.conf.json` 1280×720, título `"Prancheta — Manager de Futebol"`, `frontendDist: "../dist"`, `devUrl: "http://localhost:3000"`, `backgroundColor: "#060D1A"`, `capabilities/default.json` apenas com `core:default`, `Cargo.toml`, `build.rs`, `src/main.rs` e `src/lib.rs`).
  - Adicionados scripts em `package.json`: `"build:store"`, `"cap:sync"`, `"tauri:dev"` e `"tauri:build"`.
- **Flag Jurídica de Loja (`VITE_STORE_PUBLIC_BUILD=true`):**
  - Criado `.env.store` (`VITE_STORE_PUBLIC_BUILD=true`) acionado por `npm.cmd run build:store` (`vite build --mode store`).
  - Adicionada função `isStorePublicBuild()` em `src/data/packs/storage.ts` e integrada em `src/App.tsx`: quando ativa, trava o perfil em `'fictional'`, bloqueia a carga automática da base real privada (`privateRealCatalog.ts`) e oculta o modal de DataPacks privados, operando 100% no universo fictício oficial.
  - Cobertura de teste adicionada em `src/data/packs/validator.test.ts`.




---

## 15. Prompt 9 — eventos factuais, fallback 2D e áudio configurável (2026-12-28)

- `src/game/presentationEvents.ts` agora inclui tipos para estreia, gol decisivo, convocação, recorde, crise financeira, proposta de outro clube, demissão, troca de patrocinador, reforma, conflito de vestiário e reunião pré-jogo. `buildCareerFactPresentationEvent` exige uma chave estável e evidência não vazia e gera IDs determinísticos; o texto registra consequências já aplicadas pelo domínio e não altera o estado do jogo.
- `src/components/game/FactualPresentationOverlay.tsx` fornece fallback 2D factual com ações de continuar ou adiar. `App.tsx` usa esse host para tipos sem overlay próprio, evitando que a cabeça da fila permaneça invisível. Eventos específicos de contratação, despedida e marcos existentes mantêm seus hosts atuais.
- `simulationLoop.ts` enfileira `DecisiveGoal` somente quando o placar real termina em vitória do clube do jogador e um gol registrado desse clube transforma empate em vantagem. A apresentação é posterior ao resultado e não participa da simulação.
- `Ceremony3DStage.tsx` mantém o palco e os GLBs sob demanda, usando apresentação 2D quando WebGL falha, o modo econômico está ativo ou a configuração/sistema pede movimento reduzido.
- `MatchdayView.tsx` passa o volume persistido da torcida ao motor de áudio e reduz efeitos e ambiência no modo econômico ou com movimento reduzido. `soundEngine.ts` oferece cues sintetizados opcionais para menu, substituição, conquista e notificação, sem adicionar amostras de terceiros. Trilha musical não foi incluída: não há asset licenciado nem preferência/canal musical implementado neste pacote.
- Cobertura nova em `src/game/presentationEvents.test.ts` verifica os tipos factuais, IDs determinísticos, validação de evidência, fila, deduplicação, adiamento e conclusão; `liveMatchImmersion.test.ts` cobre o cue de substituição.
- **Escopo ainda progressivo:** a factory e o host habilitam e exibem esses tipos quando os produtores de domínio os enfileirarem, mas nem todos os gatilhos do Prompt 9 foram conectados nesta rodada. Produtores pendentes incluem estreia, convocação, recorde, crise financeira, oferta de outro clube, demissão, patrocinador, reforma, conflito e reunião pré-jogo; aposentadoria também segue sem fluxo de domínio confirmado. Não criar esses eventos apenas por narrativa: cada produtor deve usar uma mudança/fato real e determinístico.
- **Validação desta cópia do ZIP:** `npx.cmd tsc --noEmit` passou; `npm.cmd test` passou com 122/122 testes; `npm.cmd run build` passou. O build informa um chunk 3D acima de 900 kB. Nenhuma validação visual em execução foi feita nesta rodada.


---

## 16. Prompt 10 — testes, balanceamento, performance e beta (2026-12-28)

- `src/game/worldValidator.ts` agora rejeita `NaN` e `Infinity` em dias de lesão, jogos de suspensão, gols e assistências; as mensagens descrevem valores não finitos. `src/game/auditAndStress.test.ts` injeta essas corrupções e verifica os códigos do relatório.
- `tsconfig.json` exclui o diretório inteiro `Pranche Antigravity`, uma cópia espelhada com fontes e artefatos que referenciam dependências não instaladas no workspace ativo. O typecheck e o lint passam após a exclusão.
- Nenhuma fórmula de futebol/economia foi alterada; não houve incremento de versão de regra ou simulação nesta rodada.
- Evidência executada: `npm.cmd test` 123/123; `test:property` 5/5; `test:long` 3/3; `validate:world` com zero erros em todas as severidades; `simulate:seasons` 10/10 temporadas válidas; build padrão e build público fictício passaram.
- Calibração com 10.000 partidas: 2,514 gols por jogo; 49,05% de vitórias em casa; zero clubes falidos; elencos de 22 jogadores; overall médio 72,02 → 72,56; zero titulares lesionados/suspensos e zero anomalias.
- O chunk `3d-stages` mede 902,24 kB sem compressão (240,71 kB gzip) e supera o aviso de 900 kB. Precarga PWA tem 56 arquivos e cerca de 8,61 MiB. Boot real, memória em aparelho e carregamento de cena não foram medidos.
- APK Android, pacote Tauri, validação visual de mobile paisagem, offline real, migração de saves e matrizes independentes de 1/5 temporadas permanecem pendentes para aprovação de beta público.
- Documentação da rodada: `CHECKLIST_BETA_PROMPT10.md` e `RELATORIO_TESTES_BALANCEAMENTO_PERFORMANCE_BETA.md`.


---

## 17. Auditoria multiagente e estabilização do núcleo (2026-12-28)

- Lesão em partida agora remove o atleta de `onPitchIds` imediatamente; stamina usa a posição real (`GK`) e não o índice da escalação.
- `runDailySimulationCycle` não reaplica recuperação, treino, lesões, mercado ou finanças quando o save já está parado no dia de um fixture pendente.
- `simulateCurrentRound` deixou de usar `Math.random` e passou a derivar seed por fixture (`deriveFixtureMatchSeed`) como o worker assíncrono.
- Nova Carreira inicia em `new_game_career_type` (Tipo de Carreira, etapa 1 de 6). A etapa `new_game_profile` foi removida: nos builds pessoais a base se escolhe no botão Base de Dados da tela inicial; no APK e no build de loja o jogo usa só o universo fictício.
- Autosaves no IndexedDB são serializados por slot; gravações mais antigas não sobrescrevem as mais novas; o boot recupera o autosave do IndexedDB quando ele é mais recente.
- Migração normaliza escalações com 11 atletas disponíveis e goleiro elegível quando existir.
- Validação: `tsc --noEmit`, 123/123 testes e build Vite/PWA passaram. Relatório: `AUDITORIA_MULTIAGENTES_FIX_GAME.md`.

---

## 18. Fase 1 — Contratos Centrais de Núcleo, Auditoria, Sub-Seeds e Invariantes (2026-12-29)

- **Log Central Auditável (`src/game/careerEventLog.ts`):**
  - Define `CareerEventLogEntry` (`id` determinístico via FNV-1a sem `Date.now()`/`Math.random()`, `day` lógico, `season`, `type`, `entityId`, `origin`, `consequence`, `ruleVersion`, `seed?`, `sourceCommand`), `CareerEventSeasonSummary` e `CareerEventLogState`.
  - Política de retenção ativa via `appendCareerEventLog`: mantém até 300 eventos detalhados por padrão e compacta excedentes e temporadas antigas em `archivedSummaries[]`, impedindo crescimento ilimitado do save em carreiras longas.
  - Exporta `createCareerEventLogEntry`, `appendCareerEventLog`, `queryCareerEventLog`, `createEmptyCareerEventLog` e `normalizeCareerEventLog`.
- **Versionamento de Save & Sub-Seeds Nomeadas (`src/game/saveMetadata.ts` + `src/game/migration.ts`):**
  - Define `SaveEnvelopeMetadata` (`saveFormatVersion`, `ruleVersion`, `dataPackVersion`, `careerId`, `globalSeed`, `createdDay`, `updatedDay`, `migrationHistory`).
  - Exporta `deriveSubsystemSeed(globalSeed, subsystem, discriminator)` com hash FNV-1a 32-bit + finalizador de avalanche e domínio separado por subsistema (`clubs`, `players`, `stadiums`, `competitions`, `draws`, `matches`, `events`), garantindo zero colisão entre subsistemas.
  - `migration.ts` preserva 100% da retrocompatibilidade com saves legados registrando transições em `saveMetadata.migrationHistory` e no `careerEventLog`, e rejeita explicitamente dados corrompidos impossíveis (`SaveMigrationError` / `tryMigrateGameState`) sem apagar silenciosamente.
- **Contrato Único de Comandos (`src/game/careerCommandBus.ts`):**
  - Exporta `CareerCommand` (união discriminada extensível via `ext:*` + `customHandlers`), `CareerCommandResult` e `executeCareerCommand(state, command, options?)`.
  - Valida pré-condições antes de mutar, delega deterministicamente para as funções puras do núcleo, registra eventos no `careerEventLog` e suporta verificação opcional de invariantes (`validateInvariants: true`).
- **Fortalecimento de Invariantes (`src/game/worldValidator.ts`):**
  - Reforça validação para duplicidade global (incluindo `youthAcademy`), integridade de empréstimos e detentor dos direitos (`LOAN_*`), titulares pertencentes ao elenco e escalação completa (`LINEUP_*`), saldo negativo sem dívida autorizada (`CLUB_UNAUTHORIZED_NEGATIVE_BUDGET`), fixtures/competições válidas (`FIXTURE_UNKNOWN_COMPETITION`, `COMPETITION_*`), classificação sem duplicidade (`STANDINGS_DUPLICATE_CLUB`) e temporadas válidas em títulos, prêmios e histórico (`TROPHY_INVALID_SEASON`, `AWARD_INVALID_SEASON`, `HISTORY_RECORD_INVALID_SEASON`).
- **Cobertura (`src/game/phase1CoreContracts.test.ts`):**
  - Cobre comandos, log + compactação/retenção, sub-seeds determinísticas, `migrationHistory` + rejeição de corrupção, todos os 7 invariantes fortalecidos e guarda estática confirmando que `src/game/` não importa React, DOM, Capacitor ou Tauri.


---

## 19. Fase 2 — Auditoria e Correção dos 5 Fluxos Críticos de Regras de Domínio (2026-12-29)

- **2.1 Metas e Desafios (`src/game/careerGuidance.ts`, `src/game/historyEngine.ts`, `src/game/simulationLoop.ts`, `src/game/types.ts`):**
  - `BoardObjective` passou a suportar status terminal `'falhou'` e telemetria observável opcional (`progressPct`, `progressLabel`, `deadlineSeasonYear`, `resolvedSeasonYear`).
  - Criado avaliador puro `evaluateBoardObjectives(state, options?)` usado no painel (`computeDashboardHighlights`), em `applySimulatedRoundResults`, `advanceDay`, `promoteYouthPlayer` e no fechamento de temporada (`startNextSeason`).
  - `snapshotSeasonHistoryBeforeRollover` registra o desfecho final (`objectivesSummary`) em `coachHistory.seasons`, `coachHistory.decisionsLog` e `worldMemory`.
- **2.2 Propostas de Outros Clubes (`src/game/managerMarketEngine.ts`):**
  - Bloqueio explícito de vagas/propostas expiradas (`expiresDay < currentDay`) em `applyForManagerJob`, `completeManagerInterview` e `acceptMidSeasonManagerJob` sem mutação de estado.
  - Exportado `declineManagerJobOffer(state, openingId)` preservando 100% do estado do clube atual.
  - `acceptMidSeasonManagerJob` agora aplica contrato (`coachContract` com `monthlySalary`, `durationMonths`, `targetObjective`), atualiza `leagueId`/`leagueName`/`totalRounds`, reconstrói `objectives` do novo clube, encerra a passagem anterior em `coachHistory.seasons` (`midSeasonExit: true`) + `decisionsLog` + `worldMemory`, e nomeia técnico IA substituto com escalação válida no clube anterior.
- **2.3 Seleção Nacional e Copa do Mundo (`src/game/nationalTeamsEngine.ts`):**
  - `buildInitialNationalTeams` usa alocação determinística em 2 passes (nacionais estritos primeiro; complemento sem duplicidade) garantindo **zero jogador duplicado** entre seleções diferentes.
  - `toggleNationalTeamCallUp` exige elegibilidade real (`includeFallbackPool: false`) e rejeita atletas já convocados por outra seleção; `autoPickNationalTeamSquad` respeita exclusividade entre seleções.
  - `buildInternationalSchedule` usa método circular de round-robin (eliminando confrontos repetidos e o bug de Copa com apenas 2 jogos), agendando 3 rodadas de Fase de Grupos para Copa do Mundo / Copa América / Eurocopa / Torneio Intercontinental.
  - `simulateInternationalWindow` executa progressão determinística completa de mata-mata (Grupos → Semifinais → 3º Lugar & Final com pênaltis em empate) e entrega oficial do título (`nationalTeam.titles`, `historicalRecords`, `worldMemory`, `news` e `trophies` + `coachHistory` se controlada pelo usuário).
- **2.4 Empréstimo com Opção de Compra (`src/game/mercadoRaizEngine.ts`, `src/game/loanCycle.ts`):**
  - Adicionado `evaluateLoanWithBuyOptionProposal` para avaliação determinística do clube detentor (proteção de titular-chave/pilar, taxa mínima, valor mínimo da opção e prazo válido) antes de aceitar empréstimo; registra prazo claro (`startDay`, `buyOptionDeadlineDay`, `buyOptionStatus`) e repara `startingIds` do clube cedente.
  - Adicionado `declineLoanBuyOption`; `exerciseLoanBuyOption` valida prazo/status/presença do atleta, transfere direitos definitivamente e registra em `playerHistory`, `worldMemory`, `finances` e `news`.
  - `processLoanCycle` remove emprestados expirados também de `destination.startingIds` e batedores, reparando o 11 inicial e evitando `LINEUP_FOREIGN_PLAYER`.
- **2.5 Fim de Contrato e Pré-Contrato (`src/game/mercadoRaizEngine.ts`, `src/game/playerRollover.ts`, `src/game/simulationLoop.ts`):**
  - `rolloverCareerPlayers` libera para `freeAgents` (`status: 'free_agent'`, `contractYears: 0`) atletas cujo contrato já atingiu `0` sem renovação nem pré-contrato Bosman, retornando `expiredContractPlayerIds` e `expiredDepartures` (mantendo o decremento `1 → 0` no primeiro rollover).
  - Exportados `listExpiredContractPlayers` e `releaseExpiredContracts`; `settleSeasonPreContracts` resolve Bosman inclusive a partir de `freeAgents`, repara `startingIds` do clube cedente e registra histórico; `renewPlayerContract`/`renewPlayerContractCustom` bloqueiam renovação de atleta já vinculado por pré-contrato Bosman a outro clube.
- **Validação:** `npx.cmd tsc --noEmit` (0 erros) e `npm.cmd test` (**225/225 testes passando**, incluindo os 5 cenários completos de `src/game/phase2RulesAudit.test.ts`).

---

## 20. Correções de Domínio ao Vivo — Mercado de Técnicos Realista, Proteção de Pedidos à Diretoria e Desbloqueio de `sackedAlert` (2026-12-29)

- **Mercado de Treinadores Realista (`src/game/managerMarketEngine.ts`):**
  - `refreshMidSeasonJobMarket` agora avalia o número real de rodadas disputadas (`played` nas classificações de liga). Antes da Rodada 4 (`maxRoundsPlayed < 4`) e sem `forceEmergency`, retorna `[]` (zero vagas artificiais no Dia 1 do save).
  - Após a Rodada 4+, abre vagas somente para clubes realmente pressionados na tabela (Série A: reputação >= 76 fora do G8 / parte de baixo, Z4, crise ou aproveitamento < 35%; Série B/C/D: candidato ao acesso fora do G4, Z4, crise ou sequência negativa), gravando `reason` com a posição, divisão e rodadas reais do save.
  - Quando `forceEmergency: true` (demissão/crise extrema), garante sempre 2–3 clubes viáveis para recolocação imediata sem travar a carreira.
- **Pedidos à Diretoria & `sackedAlert` (`src/game/simulationLoop.ts`, `src/game/types.ts`):**
  - Adicionado `lastBoardRequestDay?: number | null` em `GameState` com cooldown determinístico de 14 dias em `requestBoardFavor` (impedindo spam no mesmo dia sem descontar confiança).
  - Recusas de pedido à diretoria nunca derrubam `boardConfidence` abaixo de `35%` (e não elevam artificialmente se o clube já estiver abaixo de `35%` por resultados em campo); pedidos aprovados respeitam piso de `45%` (`budget` desconta no máximo `-5`).
  - `advanceDay`, `advanceToNextEventSmart` e `advanceToMatchdaySmart` agora explicam claramente o próximo passo quando `sackedAlert` está ativo (`"Acesse Mercado > Técnicos para aceitar uma proposta e continuar a carreira."`) e garantem vagas emergenciais disponíveis.
  - Exportado helper `requestBoardUltimatum(state)` para desbloqueio explícito via ultimato de 3 jogos em saves com `sackedAlert` ativo (além do desbloqueio padrão por `acceptMidSeasonManagerJob`).
- **Higiene textual (`src/game/youthScoutingNetwork.ts`):**
  - Removidos os 2 últimos `'&'` em nomes de regiões de observação (`'Centro-Oeste e Interior'` e `'Norte e Amazônia'`).
- **Cobertura (`src/game/liveDomainBugfixes.test.ts`):**
  - Testes determinísticos cobrindo Dia 1 sem vagas artificiais, vagas reais após Rodada 5+, cooldown/piso de 35%/45% em `requestBoardFavor`, mensagem/desbloqueio de `sackedAlert` e ausência de `'&'` nas regiões de olheiros.


---

## 21. Fases 5 e 6 — Profundidade de Competições, Torcida Causal, Conselhos da Diretoria e Auditoria de Ciclos (2026-12-29)

- **Fase 5 — Competições, Amistosos, Formatos e Diferenciação Série C/D (`src/game/competitionsDepth.ts`):**
  - **5.2 Amistosos Internacionais Opcionais:** `generateInternationalFriendlyInvite(state)` escolhe data livre sem conflito com o calendário oficial (`isFixtureConflictFreeOnDay`) e adversário internacional coerente com a divisão via `deriveSubsystemSeed`; `resolveInternationalFriendlyInvite(state, invite, accept)` aplica receita, prestígio e desgaste/risco determinísticos ao aceitar e mantém recusa 100% neutra sem punição invisível, com registro em `finances`, `news`, `worldMemory` e `careerEventLog`.
  - **5.3 Sorteio Determinístico de Formato de Copa:** `CupEditionFormat` (`'mata_mata_simples' | 'ida_e_volta' | 'grupos_e_mata_mata'`) e `drawCupEditionFormat(globalSeed, seasonYear, competitionId)` derivam formato por edição com regulamento legível em PT-BR e critérios explícitos de desempate (sem depender de acaso).
  - **5.5 Diferenciação Profunda de Série C e Série D:** `getDivisionEconomicProfile(tier)` define cota de TV, prêmio por vitória/empate, custo de obras, custo de peneira, teto salarial semanal, acesso à Copa Nacional, faixa de reputação, ingresso típico e pilares estratégicos distintos por divisão (`1..4`).
  - **5.6 Classificação Continental e Desempate:** `compareTieBreakCriteria` + `sortStandingsWithTieBreak` (pontos → vitórias → saldo → gols pró → confronto direto → seed determinístico) e `computeContinentalQualificationSlots(standings, tier)` (vagas diretas/preliminares continentais e Sul-Americana na Série A com efeito G7/G8 quando campeão de copa já está no topo; acesso/rebaixamento explícitos em Séries B, C e D).
- **Fase 6 — Torcida Causal & Conselhos da Diretoria (`src/game/fanAndBoardCausality.ts`):**
  - **6.1 Torcida Reativa Causal:** `evaluateFanReactionToTransfer(params)` calcula reação limitada por clamps testáveis (`[-14, +10]` confiança, `[-12, +8]%` público, `[-6, +5]` moral, `[-8, +6]` diretoria) com `factors: string[]` explicando importância/OVR, status de ídolo/lenda, divisão, preço vs valor de mercado, necessidade financeira, substituto no elenco, transferência para rival e sequência recente; `computeFanMoodSnapshot(state)` consolida o termômetro atual da arquibancada.
  - **6.2 Conselhos Personalizados da Diretoria:** `buildPersonalizedBoardAdvice(state)` lê exclusivamente dados reais do save (`coachHistory.decisionsLog`, contratações/vendas recentes, uso da base Sub-20, política de crédito/dívida e metas via `evaluateBoardObjectives`) e exige `observedEvidence` factual em todo conselho.
- **Auditoria Estática e Cobertura (`src/game/backendCycleAudit.test.ts`):**
  - 9/9 testes passando cobrindo Fases 5 e 6 e auditoria estática automática sobre os 8 novos módulos (`careerCommandBus`, `careerEventLog`, `saveMetadata`, `clubEconomyDepth`, `squadDepthAndLegacy`, `careerArchive`, `competitionsDepth`, `fanAndBoardCausality`) comprovando **0 `Math.random()`**, **0 `Date.now()`**, **0 `catch {}` silencioso** e **0 imports/acessos a React, DOM, Capacitor ou Tauri**.
- **Validação:** `npx.cmd tsc --noEmit` (0 erros) e `npx.cmd tsx --test src/game/backendCycleAudit.test.ts` (9/9 passando).

---

## 22. Modo Hot-Seat Multi-Técnicos (2 a 4 Jogadores) e Build Nativo Linux / Steam Deck (2026-12-29)

- **Contratos 100% Opcionais (`src/game/types.ts`):**
  - Definidos `CoachContract`, `SackedAlert` e `HumanManagerSlot` (`id`, `name`, `nationality`, `clubId`, `clubName`, `clubShortName`, `clubPrimary`, `appearance?`, `philosophy`, `boardConfidence`, `supporterConfidence`, `objectives`, `coachContract?`, `sackedAlert?`, `pendingPress?`, `readyForRound`, `trophiesCount?`).
  - Adicionados em `GameState` somente os campos opcionais `humanManagers?`, `activeHumanManagerIndex?` e `hotSeatTurnHandoffPending?`, preservando 100% da retrocompatibilidade com saves solo.
- **Engine Multi-Técnicos Pura (`src/game/hotSeatEngine.ts`):**
  - `initializeHotSeatCareer(baseState, managers)`: valida entre 2 e 4 técnicos humanos, nomes válidos e clubes existentes e distintos; gera IDs determinísticos sem `Date.now()`/`Math.random()`, preserva o universo completo e projeta o técnico 0 como ativo.
  - `isHotSeatCareer(state)` e `getActiveHumanManager(state)`: detectam carreiras Hot-Seat e retornam o técnico ativo sincronizado com o estado vivo.
  - `switchActiveHumanManager(state, targetIndexOrId)`: salva todos os campos vivos do técnico atual (`boardConfidence`, `supporterConfidence`, `objectives`, `sackedAlert`, `pendingPress`, `clubId`, `coach.name`, `coach.nationality`, `coach.philosophy`, `coach.appearance`, `coachContract`) em `humanManagers[activeIdx]` e projeta o técnico alvo (`userClubId`, `leagueId`, `leagueName`, `country`, `totalRounds`, `coach`, etc.) com isolamento completo.
  - `markActiveManagerReady(state)` + `acknowledgeHotSeatHandoff(state)` + `resetHotSeatRoundReadiness(state)`: controlam o ciclo de prontidão por rodada (`readyForRound`), passagem de turno (`hotSeatTurnHandoffPending`) e liberação conjunta da simulação quando `allReady === true`.
  - `isHumanVsHumanFixture(state, fixture)`, `getHumanManagersForFixture(state, fixture)` e `getHotSeatHumanClubIds(state)`: detectam Clássicos entre Amigos e protegem todos os clubes controlados por humanos contra ações automáticas da IA.
- **Build Nativo Linux & Steam Deck (`.github/workflows/release.yml`):**
  - Adicionado job `build-linux-tauri` em `ubuntu-latest` com dependências oficiais do Tauri v2 (`libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, `patchelf`, `libxdo-dev`, `libssl-dev`, `build-essential`, `xdg-utils`), executando `npm run build:store` e `npx tauri build --bundles appimage,deb` com `APPIMAGE_EXTRACT_AND_RUN=1`, gerando e publicando `.AppImage` e `.deb` junto à release.
- **Cobertura (`src/game/hotSeatEngine.test.ts`):**
  - Cobertura determinística para 2, 3 e 4 jogadores, rejeição de clubes duplicados/inválidos, isolamento total entre turnos, ciclo `markActiveManagerReady` → `allReady` → `resetHotSeatRoundReadiness`, Clássico Humano × Humano, retrocompatibilidade solo/migração e auditoria estática de pureza.
