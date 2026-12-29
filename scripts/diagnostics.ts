import { CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../src/data/seed/clubs';
import { createSeededRng } from '../src/sim';
import {
  advanceToMatchdaySmart,
  simulateCurrentRound,
  startNextSeason,
} from '../src/game/simulationLoop';
import { getDismissalOffers, isCoachDismissed } from '../src/game/coachEmployment';
import { acceptDismissalOffer } from '../src/game/managerMarketEngine';
import { createNewGameState } from '../src/game/worldGenerator';
import { validateGameWorld } from '../src/game/worldValidator';

const mode = process.argv[2] ?? 'validate';
const seasonsArg = Number(process.argv[3] ?? 10);

function runValidateWorld() {
  const state = createNewGameState({
    userClubId: CLUB_TEMPLATES[0].id,
    leagueId: LEAGUE_TEMPLATES[0].id,
    coach: { name: 'Auditor Técnico', nationality: 'Brasil', philosophy: 'equilibrado' },
  });
  const report = validateGameWorld(state);
  console.log(
    `[validate:world] valid=${report.valid} critical=${report.counts.critical} high=${report.counts.high} medium=${report.counts.medium} low=${report.counts.low}`
  );
  if (!report.valid) {
    console.error(JSON.stringify(report.errors, null, 2));
    process.exit(1);
  }
}

function runSimulateSeasons(seasonCount: number) {
  let state = createNewGameState({
    userClubId: CLUB_TEMPLATES[0].id,
    leagueId: LEAGUE_TEMPLATES[0].id,
    coach: { name: 'Simulador Stress', nationality: 'Brasil', philosophy: 'equilibrado' },
  });

  for (let s = 1; s <= seasonCount; s++) {
    let guard = 0;
    while (!state.seasonFinished && guard < 120) {
      guard++;
      const adv = advanceToMatchdaySmart(state);
      state = adv.state;
      if (state.seasonFinished) break;
      const rng = createSeededRng(s * 10000 + guard * 37);
      state = simulateCurrentRound(state, () => rng.next());
      if (isCoachDismissed(state)) {
        const offer = getDismissalOffers(state)[0];
        const hired = offer ? acceptDismissalOffer(state, offer.id) : { state, error: 'Sem ofertas após demissão.' };
        if (hired.error) {
          console.error(hired.error);
          process.exit(1);
        }
        console.log(`[simulate:seasons] Técnico demitido; assumiu ${offer.clubName}.`);
        state = hired.state;
      }
    }

    const report = validateGameWorld(state);
    console.log(
      `[simulate:seasons] Temporada ${s}/${seasonCount} (Ano ${state.seasonYear}): finished=${state.seasonFinished} rounds=${state.currentRound}/${state.totalRounds} valid=${report.valid} critical=${report.counts.critical} high=${report.counts.high}`
    );
    if (!report.valid) {
      console.error(JSON.stringify(report.errors.slice(0, 10), null, 2));
      process.exit(1);
    }

    if (s < seasonCount) {
      state = startNextSeason(state);
      const postRollover = validateGameWorld(state);
      if (!postRollover.valid) {
        console.error(`Falha pós-virada para temporada ${s + 1}:`, postRollover.errors.slice(0, 10));
        process.exit(1);
      }
    }
  }
  console.log(`[simulate:seasons] OK — ${seasonCount} temporadas consecutivas íntegras.`);
}

if (mode === 'simulate') {
  runSimulateSeasons(Number.isFinite(seasonsArg) && seasonsArg > 0 ? seasonsArg : 10);
} else {
  runValidateWorld();
}
