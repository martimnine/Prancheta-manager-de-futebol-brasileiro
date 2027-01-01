# Prancheta Audio Addon — Guia Rápido de Ativação no Antigravity

Pacote gerado para **Campeonato Brasileiro — Série A** (`3.0.0-prancheta-universe`).

## O que vem pronto dentro deste Addon (Zero configuração inicial)
- **Narração Procedural Completa**: 22 eventos de partida, 5 vozes independentes (Narrador Principal, Comentarista Tático, Repórter de Campo, Repórter Torcida, Apresentador Pós-Jogo), fila estrita sem sobreposição, interrupção instantânea (barge-in) em gols/expulsões e motor anti-repetição.
- **Vozes Automáticas em pt-BR**: Funciona imediatamente no navegador via Web Speech pt-BR (zero API key) e faz upgrade automático para voz de locução de TV brasileira (`gemini-3.8-flash-tts`) quando você ativa a rota `server/pranchetaTtsRoute.ts`.
- **Som de Estádio + Gramado 100% Procedural (Web Audio API)**: 14 camas de estádio (hino, torcida cantando, bateria, palmas, vaias, silêncio após gol sofrido, explosão de gol, tensão de pênalti, chuva, vento) + 11 efeitos de jogo (chute, passe curto/longo, dividida, carrinho, cabeçada, defesa, rede, trave, apito, comunicação dos jogadores) + reações espontâneas da arquibancada e ducking automático (-7 dB) durante a fala.
- **Memória Persistente de Carreira**: Salva automaticamente confrontos, sequências, jejuns e clássicos em `localStorage` para narrar a história viva da temporada.

---

## Como ativar no Antigravity em 2 passos

1. **Extraia esta pasta `prancheta-audio-addon/`** dentro do diretório `src/` (ou raiz) do projeto do jogo *Prancheta*.
2. **Cole o prompt abaixo no Antigravity**:

```text
Ative o addon completo de áudio procedural "prancheta-audio-addon" neste projeto do jogo Prancheta para que TODAS as partidas tenham automaticamente narração em tempo real, comentários táticos, repórteres, efeitos de gramado, torcida reativa, hinos/cânticos, vozes espontâneas de arquibancada e memória de carreira.

ESTRUTURA JÁ PRESENTE NA PASTA `prancheta-audio-addon/`:
- `data/sound-universe.json` (4 clubes, 22 eventos, 5 vozes, 25 sons, 88 frases e 8 memórias)
- `runtime/index.ts` — ponto único de entrada (`createPranchetaAudioAddon`)
- `runtime/PranchetaCommentaryEngine.ts` — motor procedural + fila sem sobreposição + barge-in P0 + anti-repetição
- `runtime/PranchetaSoundMixer.ts` — mixer Web Audio 6 barramentos + 14 ambientes de estádio + 11 efeitos de gramado + ducking automático
- `runtime/PranchetaVoicePlayer.ts` — reprodução das 5 vozes (Gemini TTS com cache + fallback pt-BR zero-config)
- `runtime/PranchetaCrowdEngine.ts` — motor reativo de torcida + cânticos + reações de arquibancada
- `runtime/PranchetaCareerMemory.ts` — memória persistente da temporada/carreira em localStorage
- `server/pranchetaTtsRoute.ts` — rota Express opcional para voz de estúdio via `gemini-3.8-flash-tts`

TAREFAS PARA ATIVAR AUTOMATICAMENTE NO JOGO:
1. Importe `createPranchetaAudioAddon` de `./prancheta-audio-addon/runtime` e `soundUniverseData` de `./prancheta-audio-addon/data/sound-universe.json`.
2. Instancie o addon uma única vez no controlador de partidas e chame `addon.unlockAudio()` no primeiro clique do jogador (ex.: botão "Iniciar Partida" ou "Ligar Áudio").
3. Conecte os 4 pontos do motor de simulação ao vivo (veja `examples/match-integration.example.ts`):
   - Início do jogo: `addon.startMatch({ homeClubName, awayClubName, competition, importance, weather, attendancePct })`
   - A cada minuto/tick: `addon.updateTelemetry({ minute, scoreHome, scoreAway, momentum, homePerformance, seasonPhase })`
   - Em cada evento da partida: `addon.emitEvent({ type, minute, scoreHome, scoreAway, teamSide, playerName, ballX })`
   - Apito final: `addon.endMatch({ scoreHome, scoreAway, outcomeType })`
4. Adicione um botão simples de Ligar/Silenciar Áudio + controle de volume na tela da partida ligado a `addon.setMuted()` e `addon.setBusVolume()`.
5. (Opcional para voz de estúdio TV) Monte `registerPranchetaTtsRoute(app)` de `./prancheta-audio-addon/server/pranchetaTtsRoute` no backend Express e passe `ttsEndpoint: '/api/prancheta/tts'` ao criar o addon. Sem backend configurado, o addon já fala automaticamente em pt-BR e sintetiza todo o estádio e gramado via Web Audio.
```
