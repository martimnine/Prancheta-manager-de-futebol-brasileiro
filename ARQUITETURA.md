# Arquitetura — frentes de simulação, base e UI

**Status:** clima/física e cláusulas de transferência implementados/testados; rede de olheiros permanece proposta; auditoria visual segue em andamento.

## Camadas encontradas

- `src/sim/`: simulação de partidas e mundo em TypeScript; a partida completa usa `runMatchSimulation` → `evaluateMatchMinute` com RNG seeded quando recebido. O worker e o caminho local precisam conservar a mesma entrada determinística.
- `src/game/`: estado de carreira, coordenação, migração e persistência local; saves são JSON em localStorage/IndexedDB, com `migrateGameState` e `CURRENT_SAVE_VERSION = '2.0'`.
- `src/components/game/`: telas React que leem/enviam ações. A partida ao vivo tem caminho próprio em `src/game/matchEngine.ts`; é necessário manter compatibilidade funcional entre partida rápida/worker e partida interativa.
- Apresentação de partida: `MatchdayView`/`LiveMatchPitch` consomem eventos e coordenadas abstratas; animação/perfil visual não deve alimentar os resultados.

## Contratos implementados para clima e física

1. `src/sim/match/environment.ts` define `MatchEnvironment`, cinco perfis e um resolver puro por `fixture.id` + `day`; snapshots opcionais são validados. Não consulta API, relógio, `Math.random` ou rede. Briefing, simulação completa, worker e partida ao vivo usam esse contrato.
2. `src/sim/match/ballPhysics.ts` implementa integração determinística com passo fixo de 20 ms, unidades SI, vento relativo, gravidade, arrasto e resistência ao rolamento. Temperatura, umidade superficial e precipitação alteram a densidade/arrasto; superfície e precipitação também influenciam a resistência do gramado. Entradas e multiplicadores são limitados.
3. `evaluateShotWeatherImpact` compara a trajetória climática com a referência neutra e limita o ajuste a `[0.85, 1.15]`. `evaluateMatchMinute` aplica o fator à probabilidade de gol e de chute no alvo; xG e geração da chance não mudam, pênaltis ficam fora e nenhum draw adicional é consumido do RNG de gameplay.
4. O mesmo ambiente é passado ao motor completo, worker e motor ao vivo. Ambiente neutro preserva o resultado anterior. Fixtures novas podem persistir `environment` opcional; fixtures antigas sem snapshot derivam o mesmo perfil por id/dia. `CURRENT_SAVE_VERSION` permanece `2.0`; a deduplicação/migração de fixtures preserva campos opcionais.
5. Limite explícito: o motor ao vivo ainda usa coordenadas abstratas para desenhar a bola; a integração física altera a resolução probabilística do chute, não a animação nem um vetor salvo. Testes cobrem determinismo, clima neutro, chuva/vento/temperatura e contratos entre motores. A suíte atual de 71 testes, typecheck e build passaram; o build ainda emite avisos de `__dirname` no Vite e chunk JS grande.

## Contrato proposto para a rede de olheiros

- Separar `ScoutingRegion`, atribuição temporal e relatório em tipos de domínio; catálogo de regiões e atletas exclusivamente fictício/offline.
- Uma atribuição deve referenciar região, scout, dia inicial/último processado, progresso, status e chave determinística. O avanço é idempotente por dia e cobra somente em transição explicitamente definida.
- Relatórios referenciam `playerId`/prospecto já persistido; observar não cria `Player`, não altera potencial e deduplica alvos cobertos por mais de uma região.
- Acrescentar estado como campos opcionais com defaults inertes para saves 2.0; migrar sem iniciar missão, cobrar ou duplicar atleta. Não reutilizar o gerador de peneira baseado em `Date.now()`.

## Contrato implementado para cláusulas de transferência

- `Player.contractClauses` é opcional e versionado (`version: 1`); `releaseClauseAmount` é um valor BRL inteiro seguro que permite concluir transferência permanente, não rescisão trabalhista. Saves continuam em `CURRENT_SAVE_VERSION = '2.0'` e migram sem conceder termos a jogadores antigos.
- `sellOn` registra clube beneficiário, base da aquisição, taxa em basis points, gatilho de transferência permanente e estado `pending/settled`. O repasse é `floor(max(0, preço de revenda - baseAmount) × rateBps / 10.000)`.
- `settleSellOnTransfer` atualiza budgets e adiciona débito/crédito pareados no `FinanceEntry`, com `sourceRef` determinístico. O cálculo é inteiro e usa basis points: `floor(max(0, preço de revenda - baseAmount) × rateBps / 10.000)`. O estado liquidado e a chave da transferência impedem repetição; pagamento zero consome o gatilho sem criar lançamentos; empréstimos não liquidam o direito.
- Negociação aceita persiste os termos. Venda/compra direta, negociação aceita e pulso de mercado IA–IA usam o mesmo liquidante; o loop diário transporta o ledger de/para `runLivingWorldPulse`. Se o clube beneficiário não estiver disponível no estado, o sell-on permanece pendente.
- `TransferClauseConfig` centraliza cláusulas habilitadas, taxas permitidas em bps, base `profit_only`, multiplicadores de liberação, gatilho `permanent_transfer`, acionamento pela IA e textos em português. `validateTransferClauseConfig` rejeita parcelas e bônus por aparições enquanto não houver ciclo financeiro completo; a UI só oferece termos à vista.
- O pulso AI–AI registra também o principal em débito/crédito pareados com `sourceRef` determinístico, separado dos dois lançamentos de sell-on. O ciclo de empréstimo decrementa semanas em limites semanais, remove o atleta do destino e o restaura na origem; destinos externos usam snapshot opcional para não perder o jogador.
- Pagamento parcelado e bônus por jogos foram retirados do fluxo de negociação por não terem contrato completo de criação, persistência, vencimento, settlement, ledger e migração nesta etapa. A suíte final tem 77 testes verdes; typecheck/lint e build passam. O build ainda emite avisos não bloqueantes do Vite sobre `__dirname`, chunk JavaScript grande e timing do plugin PWA.

## Interface e arte

- Aplicar glassmorphism escuro discreto apenas em superfícies de controle/diálogo. Preservar hierarquia de placar/prancheta, tabelas e áreas funcionais; não desfocar campo, grama, números críticos ou texto denso.
- Referências oficiais: CM16/SM27, PES 2021, Empire Eleven 2026. Paleta de até cinco cores e duas fontes já definidas no GDD; não trazer novos assets sem registro de licença.
- Auditoria agrupa telas pela família real de componentes. Refinamento deve ser serializado por arquivo para evitar agentes concorrendo em `App.tsx`/estilos globais.
- Arquivos protegidos: `src/components/game/InteractiveSceneStage.tsx`, `src/components/game/GameShell.tsx`, `src/styles/components.css`, `src/styles/tokens.css` — somente leitura nesta frente.

## Imersão e Blender

- Coletivas determinísticas já alteram moral/confiança em fluxos separados; IA rival possui regras heurísticas; áudio Web Audio sintetiza alguns eventos. Próximo passo é consolidar eventos e validar fluxos existentes, sem LLM para decidir placar.
- Não há carregador GLB/GLTF ativo nem modelo 3D na aplicação. `three` aparece em `bun.lock`, mas não no manifesto npm; Blender ainda precisa ser verificado no ambiente do usuário. Tratar Blender como ferramenta de autoria/exportação, nunca como dependência do runtime.
- Priorizar a versão 2D e medir; 3D só após loader real, licença comercial, cache offline, fallback e orçamento mobile/desktop estabelecidos.

## Riscos principais

- Alterar probabilidades fora de ambiente físico pode desestabilizar placares/calibração atual.
- Mudança na ordem de consumo de RNG pode quebrar replay; o caminho ao vivo usa esquema de seed distinto do motor completo.
- `GameState` tem muitos campos opcionais e saves antigos não têm snapshots live; não persistir estruturas parciais sem migração/idempotência.
- Pesquisa/relatório de olheiro pode duplicar entidades ou revelar potencial exato se virar cópia de `Player`.
- A rede de olheiros ainda precisa de estado opcional/migração idempotente; novas rotas de transferência devem reutilizar o liquidante de cláusulas e seus testes.
- Vidro excessivo torna a UI artificial e prejudica leitura; não aplicar blur ao campo/placar.
- 3D/voz podem aumentar tamanho, memória, bateria e risco de licença; não estão prontos para produção.
