# Integração — apresentação visual da partida ao vivo

**Data:** 2026-12-27  
**Status:** correções aplicadas; typecheck, 61 testes e build aprovados. Wizard e partida ao vivo foram inspecionados no navegador móvel isolado; desktop e validação visual dos outros perfis permanecem pendentes.

## Objetivo e fronteira

A camada acrescenta apresentação ao campo SVG já existente. A engine continua autoritativa para placar, eventos, posse, momentum, stamina e posições expostas nos snapshots. O perfil escolhido altera apenas renderização. A seleção do perfil fica em estado React local e não é gravada no save.

Não foram adicionados assets externos, áudio, dependências ou chamadas de rede. O áudio existente permanece intacto. `src/game/matchPresentation/` usa TypeScript puro, sem React ou DOM.

## Arquivos e responsabilidades

| Arquivo | Estado | Responsabilidade |
|---|---|---|
| `src/components/game/LiveMatchPitch.tsx` | Alterado | Renderiza efeitos sobre o campo SVG, recebe perfil/velocidade/preferências e publica o estado reduzido no wrapper. |
| `src/components/game/MatchdayView.tsx` | Alterado na implementação original | Mantém perfil local, observa `prefers-reduced-motion` e conecta as opções existentes. |
| `src/components/game/LiveMatchPitchEffects.css` | Novo | Define animações de trilha, atmosfera e feedback contextual; desativa animações e transições locais e do sistema em toda a árvore do campo. |
| `src/game/matchPresentation/matchVisualSettings.ts` | Novo | Define os perfis e resolve restrições de economia e movimento reduzido. |
| `src/game/matchPresentation/motionProfiles.ts` | Novo | Calcula durações de renderização a partir de perfil, velocidade visual e stamina apresentada. |
| `src/game/matchPresentation/visualEventResolver.ts` | Novo | Converte somente o evento fornecido do minuto atual em um cue textual. |
| `src/game/matchPresentation/matchVisualSettings.test.ts` | Novo | Testa perfis, economia, redução de movimento, determinismo e cues. |
| `src/components/game/NewGameWizard.tsx` | Alterado nesta rodada | Alinha o cabeçalho ao tema escuro do jogo e garante alvo de toque de 44 px no botão “Gerenciar DataPacks”; preserva o fluxo. |
| `src/data/packs/validator.ts` | Alterado nesta rodada | Rejeita `player.name` ausente, vazio ou composto só por espaços antes da criação de carreira. |
| `src/data/packs/validator.test.ts` | Novo | Reproduz e cobre a exceção `trim` no carregamento de DataPacks. |
| `package.json` | Alterado nesta rodada | Inclui testes de `matchPresentation` e `data/packs` no script padrão `npm test`. |
| `PROJECT_MEMORY.md` | Atualizado | Registra fronteiras, decisões, validação e limites visuais. |
| `GDD.md`, `DECISOES.md` | Novos | Registram a visão do jogo e as decisões aplicadas. |

Os arquivos protegidos `src/components/game/InteractiveSceneStage.tsx`, `src/components/game/GameShell.tsx`, `src/styles/components.css` e `src/styles/tokens.css` não foram editados.

## Perfis e restrições

| Perfil | Apresentação configurada |
|---|---|
| `compact` | Sem trilha, pressão, atmosfera, ênfase de câmera ou impacto de gol; mantém etiquetas e o movimento normal de jogadores. |
| `broadcast` | Perfil padrão; habilita trilha baseada em posições de bola observadas, pressão, atmosfera e feedback de gol. |
| `cinematic` | Como broadcast, com ênfase visual centrada na posição atual da bola. |
| `tactical` | Mantém pressão e feedback de gol; desliga atmosfera e trilha. |

Não há linha de passe configurável enquanto snapshots/eventos não fornecerem coordenadas próprias. `economyMode` resolve o perfil efetivo para `compact`.

Com `reduceMotion` local ou `prefers-reduced-motion` do sistema, a configuração desativa trilha, pressão, atmosfera, ênfase de câmera, impacto de gol e movimento de jogadores. As durações ficam em zero. O wrapper do componente ativa CSS que cancela `animation` e `transition` em todos os descendentes, inclusive transições inline da bola/jogadores e a barra de zonas. Etiquetas e feedback textual estáticos permanecem visíveis.

## Integridade dos dados visuais

Os cues só representam o `MatchEvent` fornecido para o minuto atual. Não são criados gols, chutes, passes, cartões ou lesões. A linha de passe que avançava um offset fixo em relação à bola e o ripple de gol centrado no campo foram removidos. O único rastro restante liga a posição anterior observada da bola à posição atual, ambas derivadas dos snapshots; não representa uma trajetória de passe ou chute.

## Revisão independente

A revisão inicial reprovou a implementação por âncoras fixas e supressão incompleta de movimento reduzido. Após as correções, uma revisão independente somente de leitura confirmou que os efeitos de passe/gol com posições presumidas foram removidos, que as preferências local e do sistema desativam o movimento decorativo e que os estilos cobrem transições inline e a barra de zonas. Não encontrou regressões nos itens examinados.

A revisão identificou uma pendência de integração: o teste focal não era incluído pelo glob do script padrão. `package.json` foi ajustado para incluir `src/game/matchPresentation/*.test.ts`; a nova execução padrão passou a incluir os cinco testes focais. A revisão independente não fez inspeção visual em browser.

## Validação executada nesta rodada

- `npx.cmd tsc --noEmit` — passou.
- `npm.cmd test` — passou, **61/61 testes**, incluindo 5 testes de apresentação e 2 de regressão de DataPack.
- `npm.cmd run build` — passou. Permanecem avisos do Vite sobre `__dirname` em `vite.config.ts` e sobre um chunk maior que 500 kB; não impediram a geração do build/PWA.
- Busca textual no código por `passingLines`, `channelEndX`, marcador de seta e ripple removidos — nenhuma referência remanescente.
- No navegador isolado `http://127.0.0.1:3002`, viewport de 590–600 px: wizard fictício percorreu as seis etapas; resumo, criação de carreira, painel e preparação da partida abriram sem exceção. O botão “Gerenciar DataPacks” tem alvo de 44 px.
- A partida de teste foi aberta em `broadcast`. O campo SVG apareceu com as marcações das duas equipes, placar/relógio, controles de perfil, status de jogo e indicadores visuais. A leitura do console retornou zero erros. A captura foi em viewport móvel; não houve viewport desktop disponível.
- Uma tentativa posterior de alternar perfil encontrou referência de acessibilidade desatualizada (`STALE_REF`); nenhum perfil foi alterado por essa tentativa. Enquanto a partida descartável estava aberta, a simulação avançou automaticamente até o intervalo. Não foi acionada instrução tática ou substituição e nenhuma regra/código de simulação foi alterado.

### Causa e correção do erro `trim`

A causa foi reproduzida em `createGameStateFromDataPack`: um DataPack privado com atleta sem `name` passava por `validateDataPack` e chegava a `makeShortName(seed.name)` em `src/data/packs/loader.ts`, onde `undefined.trim()` lançava a exceção. O validador agora emite `INVALID_PLAYER_NAME` para nome ausente, vazio ou só com espaços; o loader devolve uma mensagem de validação antes de criar estado. `src/data/packs/validator.test.ts` confirma o caso ausente e também os nomes em branco.

### Parecer UX estático do cabeçalho

A revisão independente considerou o próximo passo claro (8/10) e a coerência/funcionalidade visual adequada (8/10), mas não pôde avaliar rapidez até a primeira partida nem tutorial pulável sem ver o fluxo completo. O botão “Gerenciar DataPacks”, fora do cabeçalho, recebeu `min-h-11` (44 px), mantendo a paleta e o fluxo atuais.

## Limites e próximos passos

A criação fictícia no assistente e a abertura do campo em `broadcast` foram validadas em viewport móvel. A suíte unitária cobre os quatro perfis, economia e redução de movimento, mas ainda não houve verificação visual no navegador dessas opções, nem dos controles de campo. O viewport desktop não foi testado porque a sessão não ofereceu redimensionamento. O save utilizado é apenas de teste na origem temporária 3002; nenhum save da origem principal foi carregado ou alterado. O teste foi deixado na tela de intervalo, sem confirmar palestra, substituição ou continuação. O anexo original da especificação foi apontado em um caminho Linux inacessível nesta sessão Windows; esta integração segue o resumo detalhado de requisitos preservado na tarefa. Não foi feito commit nesta rodada.
