# Mapa de Canvas no Prancheta

Base: commit `497d694`. Fontes consultadas: código, `DECISOES.md`, `INTEGRACAO_APRESENTACAO_FISICA_PARTIDA.md` e os levantamentos `/tmp/incompletos.md`, `/tmp/yt/plano.md` e `/tmp/lacunas-conteudo.md`. Este mapa vem da leitura do código; nenhum desempenho foi medido.

`ui/` = `src/components/game/`, `game/` = `src/game/`.

## Resumo

- Todo canvas do projeto hoje serve ao 3D. São seis cenas Three.js (WebGL) e texturas geradas em canvas 2D fora da tela. Não existe nenhum `<canvas>` declarado em JSX nem uma tela desenhada diretamente em canvas 2D.
- O melhor candidato é o campo ao vivo de `ui/LiveMatchPitch.tsx`, hoje em SVG com transições CSS. A recomendação é **canvas 2D, sem biblioteca nova**.
- O primeiro lote cabe inteiro dentro de `LiveMatchPitch`, em módulos novos e num registro opcional em `game/matchEngine.ts`. **`ui/MatchdayView.tsx` não precisa de nenhuma edição.**
- O maior limite é o relógio: em 1x o jogo avança 2 minutos a cada 220 ms, e o snapshot guarda só o lance do último minuto.

## 1. Onde o canvas já é usado

### WebGL (Three.js)

| Arquivo | Cena | Quem abre |
|---|---|---|
| `ui/MatchHighlight3DStage.tsx` | Lance 3D de gol ou chance (2,8 s por padrão) | `ui/MatchdayView.tsx`, sobre o campo |
| `ui/PressConference3DStage.tsx` | `PressConference3DStage` (coletiva) e `Negotiation3DStage` (negociação) | `ui/InteractiveSceneStage.tsx` e `ui/NegotiationModal.tsx` |
| `ui/Ceremony3DStage.tsx` | Cerimônia de premiação | `EndOfSeasonModal`, `AwardsRankingsView`, `LeaguesTrophiesView` |
| `ui/Player3DPreview.tsx` | Atleta em 360° | `ui/SquadView.tsx` |
| `ui/Coach3DPreview.tsx` | Técnico | `ui/NewGameWizard.tsx` |

As cenas são carregadas sob demanda e recorrem a uma apresentação 2D quando o WebGL falha. A detecção está duplicada em `isWebGLAvailable` (`ui/stageAppearance.ts`, com cache) e `isWebGLAvailableSafe` (`game/ceremonyHelpers.ts`).

### Canvas 2D fora da tela (só texturas)

- `ui/MatchHighlight3DStage.tsx`: gramado (`createPitchTexture`), rede, bola e placa de substituição.
- `ui/PressConference3DStage.tsx`: painel de patrocinadores e madeiras das mesas de coletiva e negociação.
- `ui/tattooTexture.ts`: tatuagens, com cache (`getOrCreateTattooTexture`).
- `ui/Player3DPreview.tsx` e `ui/Coach3DPreview.tsx`: sombra de contato.

## 2. Como o campo ao vivo funciona hoje

### `ui/LiveMatchPitch.tsx`

- Um `<svg viewBox="0 0 760 440">` com o gramado útil em `x 24..736`, `y 24..416`. O mandante sempre ataca para a direita.
- Cada atleta é um disco de cerca de dez nós SVG (sombra, camisa, brilho, número, barra de fôlego, cartão, nome). O bloco está duplicado para casa e visitante.
- `computeLivePos` parte de `FORMATION_PITCH_COORDS` e desloca o bloco por mentalidade, posse e posição da bola. O motor não simula a posição individual dos atletas.
- O movimento é uma transição CSS de `transform`. A bola vai da posição anterior ao destino, enquanto o rastro parte de `ballOriginX/Y`. Em chutes e escanteios esses dois pontos divergem, e a bola não acompanha o rastro.
- A chuva são 12 ou 28 linhas paradas que só mudam de lugar a cada minuto.
- Clicar num atleta chama `onSelectPlayerToken`; só o lado do usuário reage, abrindo a aba de substituições.
- Os percentuais das Zonas de Ação e o público do rodapé são estimativas do próprio componente.

### `ui/MatchdayView.tsx`

- É o único consumidor de `<LiveMatchPitch>` (linha 1747). Passa `snapshot`, `minute`, `latestEvent`, perfil, velocidade, preferências e o callback de seleção. Não passa o estado de pausa.
- Um `setTimeout` chama `advanceLiveMatchMinutes` conforme `resolveMatchPlaybackConfig` (`game/deepSystems.ts`):

| Velocidade | Intervalo | Minutos por passo | 90 minutos sem pausas |
|---|---|---|---|
| 1x | 220 ms | 2 | cerca de 10 s |
| 2x | 130 ms | 3 | cerca de 4 s |
| 4x | 68 ms | 4 | cerca de 1,6 s |
| 8x | 36 ms | 6 | menos de 1 s |
| highlights | 90 ms | 5 | cerca de 1,6 s |
| summary | 55 ms | 8 | menos de 1 s |

- A pausa em lances decisivos vem ligada e para o relógio no mesmo passo do gol.
- O lance 3D vem ligado fora do modo econômico e cobre o campo em todo gol e em parte das chances. Por isso o gol em 2D só aparece por inteiro com o 3D desligado.
- Os outros dois SVGs da tela são o anel de estatística e o ícone do auxiliar.

### `game/matchPresentation/`

Módulos puros, sem React nem DOM, testados por `npm test`.

| Módulo | Papel | Uso no canvas |
|---|---|---|
| `matchVisualSettings.ts` | Quatro perfis e restrições de economia e movimento reduzido | Reusar sem mudanças |
| `motionProfiles.ts` | Durações de jogador (70 a 520 ms) e bola | Usar como teto relativo; hoje passam do intervalo do relógio |
| `visualEventResolver.ts` | Rótulo do evento, só se `event.minute === currentMinute` | Manter para os rótulos em DOM |
| `pitchWeatherVisuals.ts` | Cores do gramado, desgaste, brilho e chuva em coordenadas 760×440 | Reusar direto |

### O que o motor entrega

`stepLiveMinutes` (`game/matchEngine.ts`) recebe de `executeMatchMinuteStep` um `MinuteChanceEvaluation` completo e grava no snapshot apenas `momentum`, `ballX/Y`, `ballOriginX/Y`, `lastPlayType` (`pass`, `shot`, `goal`, `corner`, `save`, `foul`) e `ballOwnerClubId`.

- **Fatos do motor:** lado que ataca, se houve chute, chute no alvo, gol, escanteio, falta, pênalti, contra-ataque, perda de bola, xG do lance, finalizador, assistente e goleiro.
- **Coordenadas abstratas:** origem e destino da bola saem de um RNG visual isolado (`vis-${minute}`), orientado pelo lado que ataca e pelo desfecho.
- **Descartados a cada minuto:** `shooter`, `assister`, `goalkeeper`, `xG`, `isPenalty`, `isCounterAttack`, `isTurnover` e `foulSide`. O snapshot também sobrescreve os lances intermediários de cada passo. Um gol no primeiro minuto de um passo de dois some de `lastPlayType`.
- `MatchEvent` traz só nomes. Chutes fora do alvo não geram evento, e defesas só geram às vezes (`xG >= 0.16` e sorteio de 45%). O gol de pênalti sai como `type: 'goal'`. Vários avisos táticos usam `type: 'chance'`.
- `simulateBallTrajectory` (`src/sim/match/ballPhysics.ts`) ajusta a chance de gol pelo clima e devolve só o estado final. A trajetória não é guardada.
- Não existe registro de passes individuais.

## 3. Onde migrar ou melhorar com canvas

| Prioridade | Local | Proposta | Condição |
|---|---|---|---|
| 1 | Campo de `ui/LiveMatchPitch.tsx` | Canvas 2D com gramado em cache, sprites e bola animada | Primeiro lote, seção 5 |
| 2 | Clima e atmosfera do mesmo campo | Chuva contínua e torcida animada na mesma camada | Depois de medir o custo; exige laço contínuo |
| 3 | Repetição de lances em 2D | Reproduzir o registro de lances e, no futuro, alimentar o 3D com coordenadas e xG | O replay de `cursor/frontend-ca54` (`game/matchPresentation/matchReplay.ts`) usa só eventos |
| 4 | Mapa de chutes de `ui/MatchPrepAndXRayPanels.tsx` | Camada de calor em canvas sob os pontos SVG | Só depois de gravar chutes reais. Hoje `buildShotMapFromFixture` gera as posições após o jogo |
| 5 | Comemorações em `ui/MilestonePresentationOverlay.tsx` e cenas de `ui/InteractiveSceneStage.tsx` | Partículas leves e opcionais em canvas 2D | Baixa prioridade; essas telas estão em outras frentes |

O replay 3D deve continuar em WebGL. A melhoria ali é de dados: `MatchHighlight3DData` recebe apenas nomes, cores e texto.

## 4. Onde DOM e SVG devem continuar

- **Sobre o campo:** placar, formações, leituras de ímpeto e evento, narração, faixa de gol e botão de zonas. São texto e controles, e precisam de acessibilidade e foco.
- **Abaixo do campo:** barra de zonas, rodapé e gráfico de ímpeto. São no máximo 90 barras, uma vez por passo.
- **Modo Zonas:** manter o SVG atual, que também serve de reserva se o contexto 2D falhar.
- **`ui/TacticsView.tsx` e `ui/TacticalZoneBoard.tsx`:** campo de edição com arrasto, alvos de toque (`tactics-touch-target`) e zonas. Onze peças paradas não justificam refazer a interação.
- **Pontos clicáveis do mapa de chutes** em `ui/MatchPrepAndXRayPanels.tsx` e mapa posicional de `ui/SquadView.tsx`.
- **Ícones e ilustrações:** `PranchetaIcons`, `ClubCrest`, `PortraitAvatar`, troféus, estrela da tabela, anéis de `MatchdayView` e fundos SVG das cenas. SVG escala bem e funciona em listas longas.
- **Fundos fotográficos** de `StadiumBackdrop` e `TitleScreen`, em `<img>` com CSS.
- **Toda a interface de gestão:** tabelas (`src/components/data/`), formulários, menus, calendário e barras de progresso.

## 5. Primeiro lote recomendado

### Regras

Seguir `DECISOES.md`, "Apresentação da partida e movimento reduzido":

- O motor manda. Nada visual volta para a simulação nem consome RNG de jogo.
- Linhas de passe e chute ligam apenas a origem e o destino que o motor gravou. Sem coordenadas, omitir a linha.
- Aproximar um atleta de uma dessas pontas é encenação. Não criar texto, estatística ou crédito de passe que o motor não registrou.
- Com movimento reduzido, desenhar um único quadro estático. O CSS que zera animações não alcança o canvas, então o código precisa checar `visualSettings.reducedMotion`.

### Arquivos

| Arquivo | Ação | Conteúdo |
|---|---|---|
| `game/matchPresentation/lancesDoCampo.ts` | Novo | Tipo `LanceDoCampo` e escolha do lance a exibir |
| `game/matchPresentation/cenaDoCampo.ts` | Novo | Projeção 0..100 para 760×440, posição dos atletas, roteiro da animação e teste de clique |
| `game/matchPresentation/cenaDoCampo.test.ts` | Novo | Testes puros, já cobertos pelo glob de `npm test` |
| `ui/campoCanvas/CampoCanvas.tsx` | Novo | `<canvas>`, redimensionamento, laço de quadros e clique |
| `ui/campoCanvas/desenharCampo.ts` | Novo | Gramado em cache e desenho de cada quadro |
| `ui/campoCanvas/spritesJogadores.ts` | Novo | Sprites procedurais em cache |
| `ui/LiveMatchPitch.tsx` | Alterar | Trocar só o `<svg>` do modo campo pelo `CampoCanvas` |
| `game/matchEngine.ts` | Alterar pouco | Gravar `lancesDoCampo?` no snapshot |
| `ui/MatchdayView.tsx` | Não tocar | Manter as props atuais de `LiveMatchPitch` |

Não usar os nomes `matchReplay` nem `MatchReplayModal`, que já existem em `cursor/frontend-ca54`. Não editar `package.json`, `game/types.ts`, `game/deepSystems.ts` nem estilos globais.

### 5.1 Dados: registro de lances por minuto

Acrescentar `lancesDoCampo?: LanceDoCampo[]` a `LiveHalftimeSnapshot` e, no fim de cada iteração de `stepLiveMinutes`, anexar um registro. O snapshot vive só em memória, então o save não muda.

```ts
interface LanceDoCampo {
  minute: number;
  tipo: 'pass' | 'shot' | 'goal' | 'corner' | 'save' | 'foul';
  clubId: string;            // quem ataca
  origem: { x: number; y: number };  // ballOriginX/Y
  destino: { x: number; y: number }; // ballX/Y
  finalizadorId?: string;
  assistenteId?: string;
  goleiroId?: string;
  xg?: number;
  penalti?: boolean;
  contraAtaque?: boolean;
  perdaDeBola?: boolean;
  faltaClubId?: string;
}
```

- Copiar os valores já calculados. Não chamar `visualRng` nem `minuteRng` e não mudar as coordenadas existentes.
- Preencher finalizador, assistente, goleiro e xG só quando `outcome.hasShot && outcome.shooter`, a mesma condição em que o motor conta o chute.
- Copiar o array em `cloneLiveSnapshot` e iniciar vazio onde `momentum` é zerado.
- Se o campo faltar, montar um lance a partir de `lastPlayType` e das coordenadas atuais.

### 5.2 Campo

- Manter o espaço lógico 760×440 e a mesma geometria das linhas, com o mandante atacando para a direita.
- Desenhar gramado, faixas, desgaste, efeitos de clima, linhas, gols e vinheta num canvas auxiliar. Refazer só quando mudarem tamanho, clima ou faixa de desgaste (a cada 10 minutos).
- Por quadro: fundo em cache, tom do lado atacante, campo de pressão, ênfase, atletas ordenados por `y`, rastro, bola, chuva e clarão de gol, respeitando as flags do perfil.
- Ajustar com `ResizeObserver` e limitar `devicePixelRatio` a 2 (1 no modo econômico). Preservar a proporção e o teto `min(46vh, 420px)`, centralizando como o SVG faz.
- Manter `role="img"` e o mesmo `aria-label`.

### 5.3 Sprites dos jogadores

- Boneco simples visto de cima em leve ângulo: sombra, pernas, tronco, braços e cabeça. Sem arquivos de imagem.
- Camisa com `colors.primary` e detalhe com `colors.secondary`. Se as cores dos dois times forem próximas, o visitante usa a secundária ou uma cor de contraste.
- Goleiro (índice 0) com `resolveGoalkeeperKitColors` de `ui/stageAppearance.ts`.
- Pele e cabelo de `resolvePlayer3DAppearance` (`game/playerAppearance.ts`). `skinTone` é um índice; converter com a mesma paleta de seis tons de `SKIN_TONES` em `stageAppearance.ts`, que hoje é privada.
- Poses: parado, dois quadros de corrida e chute. Guardar em cache por atleta, uniforme e pose.
- Preservar número (`shirtNumber ?? idx + 1`), nome curto, barra de fôlego com as mesmas faixas (70 e 52), cartão amarelo e contorno mais forte no time do usuário. Omitir expulsos.
- Posição base: portar `computeLivePos`. Usar `customSlots` com a mesma regra de `src/sim/match/ratings.ts` (linhas 306 a 311) quando houver 11 posições. Aplicar deslocamentos pequenos por `width` e `defensiveLine`, que o motor considera. Ignorar funções e instruções individuais sem efeito no motor.
- Clique: escolher o atleta mais próximo dentro de um raio mínimo de 22 px de tela e chamar `onSelectPlayerToken(id, isUserSide)`.

### 5.4 Passe e chute

Escolher **um** lance entre os minutos novos do passo, nesta ordem: gol, defesa, chute, escanteio, falta, passe. No empate, o mais recente.

| Lance | Encenação |
|---|---|
| `pass` | Bola rasteira da origem ao destino, desacelerando. O atleta do time com a bola mais próximo de cada ponta se aproxima dela. Em `perdaDeBola`, um adversário recua da origem. |
| `goal` | Com `assistenteId`, o assistente parte perto da origem e toca curto para o finalizador, que conclui até o destino. O trajeto todo fica sobre o segmento gravado. Sem assistente ou em pênalti, só o chute. |
| `save` | Finalizador na origem; o goleiro (`goleiroId`) vai ao destino. |
| `shot` | Finalizador na origem e bola rápida até o destino, com leve altura (sombra separada e escala maior). |
| `corner` | Bola alta da origem ao destino. |
| `foul` | Bola vai ao destino e para. |

- Se a bola estiver longe da origem do novo lance, levá-la até lá num trecho curto e sem rastro.
- O rastro acompanha a bola e só aparece com `ballTrail`. A espessura do chute pode variar com o xG.
- Identificar o lance por `fixture.id`, `seed` e minuto, para que substituições e ajustes no mesmo minuto não o repitam.

### 5.5 Ritmo sem mexer no relógio

- Com o jogo correndo, a animação dura no máximo o `tickDelayMs` de `resolveMatchPlaybackConfig(matchSpeed)`. Em 4x, 8x, `highlights` e `summary`, mostrar só o deslocamento simples ou o quadro final.
- **Exceção para o gol:** animar por cerca de 900 ms. A pausa automática, ligada por padrão, deixa esse tempo livre. Se chegar outro passo antes do fim, encerrar o gol e seguir.
- Adicionar dentro de `LiveMatchPitch` um botão DOM **"Rever lance"**, que repete em cerca de 1,4 s a última finalização registrada. Ele funciona com o jogo pausado e não depende de `MatchdayView`. Um novo passo do relógio interrompe a repetição.
- Não alterar `minutesPerTick`: `homeSubOutIds` e as notas por setor são refeitos a cada chamada, e mudar o tamanho do passo pode mudar o resultado. Alongar `tickDelayMs` em 1x fica para combinar com quem cuida da velocidade.
- Rodar `requestAnimationFrame` apenas enquanto houver animação e cancelar ao desmontar. Não guardar quadros em estado React.

### 5.6 Aceite

1. `git diff` sem mudanças em `ui/MatchdayView.tsx`.
2. Com a mesma semente, placar, eventos e estatísticas são idênticos antes e depois do registro. O número de lances com finalizador bate com `homeShots + awayShots`, e os gols batem com o placar.
3. Um gol no primeiro minuto de um passo de dois é o lance escolhido.
4. Toda animação termina no destino gravado; sem coordenadas não há linha.
5. Com movimento reduzido não há laço de animação. O modo econômico usa o perfil compacto.
6. Clicar num atleta do usuário abre substituições. O modo Zonas continua funcionando.
7. `npm run lint` e `npm test` passam. Conferir no navegador em desktop e em 360 px, com o 3D desligado para ver o gol em 2D.

### Fora do lote

Chuva contínua, trajetória física amostrada, prorrogação e disputa de pênaltis (a partida ao vivo termina aos 90), mudanças no 3D, no relógio e no mapa de chutes pós-jogo.
