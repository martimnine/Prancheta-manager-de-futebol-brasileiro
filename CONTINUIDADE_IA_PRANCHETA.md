# Continuidade de desenvolvimento — Prancheta

## Regra principal de destino

Trabalhe exclusivamente nesta pasta:

```text
D:\Prancheta\Pranche Antigravity
```

Não use, não copie arquivos e não faça alterações no clone abaixo:

```text
D:\Prancheta\Prancheta Google Studio\Prancheta-manager-de-futebol-brasileiro-main
```

Se o ambiente apontar para outro diretório, confirme o caminho antes de editar. Todas as implementações, testes, diagnósticos e builds devem ocorrer em `D:\Prancheta\Pranche Antigravity`.

## Objetivo do projeto

Finalizar uma Beta jogável, estável e preparada para receber atualizações futuras. O jogo é um manager de futebol brasileiro offline-first, com React, TypeScript, Vite, PWA, Capacitor Android e Tauri 2.

O núcleo existente deve ser preservado. Evite reescritas amplas, motores paralelos e alterações sem regressão determinística.

## Estado validado atual

A base já passou pelas seguintes validações no destino correto:

- lint TypeScript;
- suíte geral de testes;
- `npm.cmd run validate:world`;
- `npm.cmd run simulate:seasons`;
- `npm.cmd run build`;
- simulação longa com 10 temporadas válidas;
- integridade global do mundo;
- paridade entre motor direto e motor ao vivo.

O teste de paridade usa a seed `424242` e compara motor direto com motor live. Ele exige igualdade de:

- gols;
- xG mandante;
- xG visitante;
- posse;
- resumo tático válido.

Não relaxe essas asserções para esconder divergências.

## Trabalho já realizado

### Motor de partida

Arquivos principais:

- `src/sim/match/engine.ts`
- `src/game/matchEngine.ts`
- `src/sim/__tests__/prompt4.test.ts`

O pipeline lógico de minuto foi unificado:

- `createMatchMinuteRng(...)` padroniza a derivação determinística do RNG;
- `advanceMatchMinute(...)` é a entrada única para avançar um minuto lógico;
- `executeMatchMinuteStep(...)` concentra a transição da partida;
- motor direto e motor live usam `advanceMatchMinute(...)`;
- o live adiciona telemetria visual somente depois da transição lógica.

A divergência anterior de xG foi corrigida. A causa era uma combinação de ordem diferente do RNG, recuperação/drenagem divergente e bônus duplicado de pernas frescas após substituições da IA.

Não reabra esse código sem um teste específico que reproduza o problema.

### Economia e mercado

A economia já foi calibrada em `src/sim/club/finance.ts`:

- patrocínio limitado a 1,5 vezes a receita mensal de TV;
- crédito limitado a 2,5 meses de receita recorrente, descontando dívida;
- folha mensal usada para limitar novo crédito a 62% da receita recorrente;
- juros de overdraft em 2,2% ao mês.

O mercado vivo está em `src/game/marketDealsEngine.ts` e já possui:

- valuation realista;
- salários;
- pisos para craques;
- propostas rivais;
- negociações;
- empréstimos;
- proteção contra craques mundiais livres por valores baixos no Dia 1.

### Lesões

As lesões de partida foram calibradas em `src/sim/match/engine.ts`.

As lesões de treino foram calibradas em `src/game/clubLifeEngine.ts`.

Mantenha probabilidades sustentáveis. Não aumente risco sem simulação longa.

### UX mobile

Modais funcionais foram portalizados para `document.body`:

- `NegotiationModal.tsx`;
- `ClubEditorModal.tsx`;
- `DataPackModal.tsx`;
- `SaveLoadSlotsModal.tsx`;
- `DiagnosticsModal.tsx`.

O objetivo é impedir que uma tela funcional abra fora da posição atual de rolagem no mobile.

### Pipeline de calendário

Arquivo principal:

```text
src/sim/world/dayLoop.ts
```

A API canônica atual é:

```ts
advanceWorldDay(input, rng)
```

Ela executa as fases na ordem:

```text
recuperação
→ treino
→ lesões
→ mercado
→ mensagens
→ partidas
→ finanças
→ salvar
```

O motor de carreira em `src/game/simulationLoop.ts` já chama `advanceWorldDay(...)`.

`runDailySimulationCycle(...)` permanece como wrapper de compatibilidade e não deve receber lógica nova.

### Recuperação e treino já modularizados

No mesmo `src/sim/world/dayLoop.ts` existem:

```ts
recoverAndTrainPlayer(...)
runRecoveryAndTrainingPhase(...)
```

Essas funções processam:

- recuperação de stamina;
- forma;
- foco de treino;
- elenco principal;
- academia de jovens.

A fase não consome RNG e não processa lesões, desenvolvimento ou moral. Essas fases continuam depois, na ordem original.

Teste relacionado:

```text
src/sim/__tests__/dayLoop.test.ts
```

## Próximo trabalho recomendado

O próximo passo seguro é modularizar a fase de lesões no `dayLoop.ts`.

Objetivo sugerido:

```ts
resolveDailyPlayerInjury(player, focus, rng)
resolveSquadDailyInjuries(club, players, focus, rng, context)
```

A extração deve preservar:

- cura diária de jogadores lesionados;
- risco de nova lesão;
- eventos de lesão;
- motivos exibidos ao usuário;
- uso da mesma instância de RNG e a mesma ordem de consumo;
- diferença entre clube do usuário e clubes da IA;
- processamento da academia;
- status `active`, `injured`, `suspended` e `transfer_listed`.

Não misture a extração de lesões com mercado, finanças, desenvolvimento ou moral na mesma alteração.

## Como implementar qualquer próxima alteração

1. Confirme que o diretório é `D:\Prancheta\Pranche Antigravity`.
2. Leia o arquivo antes de editar.
3. Identifique consumidores e testes existentes.
4. Faça a menor refatoração possível.
5. Preserve contratos públicos e aliases de compatibilidade.
6. Adicione regressão determinística.
7. Rode, no mínimo:

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run validate:world
npm.cmd run simulate:seasons
npm.cmd run build
```

8. Relate arquivos modificados, causa, correção e resultado dos testes.

## Regras de segurança do código

- Não usar `Math.random()` em lógica de simulação.
- Não usar `Date.now()` para decisões determinísticas do mundo.
- Não mascarar divergências arredondando ou relaxando asserções.
- Não duplicar lógica entre motor direto, live, worker e simulação de temporadas.
- Não colocar regras de gameplay em componentes React.
- Não alterar economia, calendário e motor de partida em uma única refatoração sem necessidade.
- Não apagar código de compatibilidade sem migrar todos os consumidores.
- Não fazer mudanças no clone Google Studio.

## Critério de entrega

A tarefa só está concluída quando:

- a implementação está em `D:\Prancheta\Pranche Antigravity`;
- o comportamento anterior foi preservado, salvo mudança explicitamente solicitada;
- existe teste de regressão para a nova lógica;
- lint passa;
- suíte geral passa;
- validação do mundo passa;
- simulação de 10 temporadas passa;
- build passa;
- o relatório final informa qualquer falha remanescente.
