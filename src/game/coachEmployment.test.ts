import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng } from '../sim';
import {
  dismissCoach,
  evaluateCareerBoardConfidence,
  getDismissalOffers,
  getEndOfSeasonJobOffers,
  isCoachDismissed,
} from './coachEmployment';
import { acceptDismissalOffer, acceptMidSeasonManagerJob, refreshMidSeasonJobMarket } from './managerMarketEngine';
import { simulateMatch } from './matchEngine';
import { migrateGameState } from './migration';
import {
  advanceDay,
  advanceToMatchdaySmart,
  advanceToNextEventSmart,
  commitLiveUserMatchResult,
  getNextUserFixture,
  getUserClub,
  sellPlayerFromClub,
  simulateCurrentRound,
  simulateCurrentRoundAsync,
  startNextSeason,
} from './simulationLoop';
import { exportSaveJson, importSaveJson } from './storage';
import type { GameState } from './types';
import { createNewGameState } from './worldGenerator';
import { validateGameWorld } from './worldValidator';

const base = createNewGameState({
  userClubId: 'clb-rubro',
  leagueId: 'br-serie-a-2026',
  coach: { name: 'Técnico Teste', nationality: 'Brasil', philosophy: 'equilibrado' },
  seed: 4242,
});

function loseLastChance(): GameState {
  const state: GameState = { ...base, boardConfidence: 12, ultimatumRemaining: 1, boardAlertActive: true };
  const fixture = getNextUserFixture(state)!;
  const home = state.clubs.find((c) => c.id === fixture.homeClubId)!;
  const away = state.clubs.find((c) => c.id === fixture.awayClubId)!;
  const rng = createSeededRng(7);
  const result = simulateMatch(fixture, home, away, () => rng.next(), state.userClubId);
  const isHome = home.id === state.userClubId;
  return commitLiveUserMatchResult(
    state,
    { ...result, fixture: { ...result.fixture, homeGoals: isHome ? 0 : 3, awayGoals: isHome ? 3 : 0 } },
    11,
  );
}

const dismissed = loseLastChance();

test('ultimato perdido demite o técnico com motivo e registra uma única vez', () => {
  assert.equal(isCoachDismissed(dismissed), true);
  assert.equal(dismissed.coachFired, true);
  assert.equal(dismissed.coachDismissal!.clubId, base.userClubId);
  assert.match(dismissed.coachDismissal!.reason, /ultimato/i);
  assert.equal(dismissed.coachHistory!.dismissals, 1);
  assert.ok(dismissed.pendingPresentationEvents!.some((e) => e.type === 'CoachDismissed'));
  assert.equal(dismissCoach(dismissed, { leaguePosition: 1, targetRankMax: 4 }), dismissed);
});

test('demissão bloqueia o avanço e sobrevive a salvar e recarregar', async () => {
  const loaded = importSaveJson(exportSaveJson(dismissed)).state!;
  assert.deepEqual(loaded.coachDismissal, dismissed.coachDismissal);
  assert.equal(loaded.coachHistory!.dismissals, 1);

  assert.equal(advanceDay(loaded), loaded);
  assert.equal(simulateCurrentRound(loaded), loaded);
  assert.equal(await simulateCurrentRoundAsync(loaded), loaded);
  assert.equal(startNextSeason(loaded), loaded);
  assert.equal(startNextSeason(loaded, loaded.userClubId), loaded);
  for (const res of [advanceToMatchdaySmart(loaded), advanceToNextEventSmart(loaded, { stopOnTriggers: ['jogo'] })]) {
    assert.equal(res.daysAdvanced, 0);
    assert.equal(res.trigger, 'decisao_diretoria');
  }
  assert.ok(sellPlayerFromClub(loaded, getUserClub(loaded).players[0].id).error);
});

test('ofertas pós-demissão são compatíveis e sempre existe ao menos uma', () => {
  const offers = getDismissalOffers(dismissed);
  assert.ok(offers.length >= 3 && offers.length <= 5);
  assert.ok(offers.every((o) => o.clubId !== base.userClubId && o.applicationStatus === 'offered'));
  const rep = getUserClub(base).reputation;
  assert.ok(offers.every((o) => Math.abs(o.reputation - rep) <= 12));
  assert.deepEqual(refreshMidSeasonJobMarket(dismissed, { forceEmergency: true }), offers);

  const weakest = [...base.clubs].sort((a, b) => a.reputation - b.reputation)[0];
  const tiny: GameState = { ...base, clubs: [getUserClub(base), weakest], fixtures: [] };
  const only = getDismissalOffers(dismissCoach(tiny, { leaguePosition: 2, targetRankMax: 1 }));
  assert.deepEqual(only.map((o) => o.clubId), [weakest.id]);
});

test('aceitar oferta aplica liga, metas e finanças do novo clube', () => {
  const offer = getDismissalOffers(dismissed)[0];
  const target = dismissed.clubs.find((c) => c.id === offer.clubId)!;
  const hired = acceptDismissalOffer(dismissed, offer.clubId);
  assert.equal(hired.error, undefined);
  const next = hired.state;
  assert.equal(isCoachDismissed(next), false);
  assert.equal(next.coachFired, false);
  assert.equal(next.coachHistory!.dismissals, 1);
  assert.equal(next.leagueId, target.leagueId);
  assert.equal(next.leagueName, next.competitions!.find((c) => c.id === target.leagueId)!.name);
  assert.ok(next.objectives.every((o) => o.id.includes(target.id)));
  assert.equal(next.objectives[0].title, offer.targetObjective);
  assert.equal(next.coachContract!.objective, offer.targetObjective);
  assert.equal(next.coachContract!.monthlySalary, offer.monthlySalary);
  assert.equal(next.finances.length, 1);
  assert.equal(next.finances[0].clubId, target.id);
  assert.equal(next.finances[0].balanceAfter, target.budget);
  assert.equal(getUserClub(next).managerName, base.coach.name);
  assert.equal(advanceDay(next).currentDay, next.currentDay + 1);
  assert.equal(validateGameWorld(next).valid, true);
});

test('troca entre divisões atualiza a liga e libera o clube antigo', () => {
  const lower = base.clubs.find((c) => c.leagueId !== base.leagueId)!;
  const offer = { ...getEndOfSeasonJobOffers(base)[0], clubId: lower.id };
  const state: GameState = {
    ...base,
    managerJobOpenings: [offer],
    clubs: base.clubs.map((c) => (c.id === base.userClubId ? { ...c, managerName: base.coach.name } : c)),
  };
  const next = acceptMidSeasonManagerJob(state, offer.id).state;
  const comp = base.competitions!.find((c) => c.id === lower.leagueId)!;
  assert.equal(next.leagueName, comp.name);
  assert.notEqual(next.totalRounds, base.totalRounds);
  assert.notEqual(next.clubs.find((c) => c.id === base.userClubId)!.managerName, base.coach.name);
});

test('ofertas de fim de temporada vêm dos clubes de patamar mais próximo', () => {
  const offers = getEndOfSeasonJobOffers(base);
  assert.equal(offers.length, 3);
  const rep = getUserClub(base).reputation;
  const gaps = base.clubs.filter((c) => c.id !== base.userClubId).map((c) => Math.abs(c.reputation - rep)).sort((a, b) => a - b);
  const median = gaps[Math.floor(gaps.length / 2)];
  assert.ok(offers.every((o) => Math.abs(o.reputation - rep) < median));
  assert.ok(offers[0].reputation >= offers[2].reputation - 3);

  const closed: GameState = {
    ...base,
    fixtures: base.fixtures.map((f) => ({ ...f, played: true, homeGoals: 1, awayGoals: 0 })),
    seasonFinished: true,
  };
  const next = startNextSeason(closed, offers[0].clubId);
  assert.equal(next.userClubId, offers[0].clubId);
  assert.equal(next.coachContract!.clubId, offers[0].clubId);
  assert.equal(next.finances.find((f) => f.category === 'premiacao')!.clubId, offers[0].clubId);
});

test('save antigo com coachFired sem registro não fica bloqueado', () => {
  const legacy: GameState = { ...base, coachFired: true, ultimatumRemaining: 0 };
  delete legacy.coachDismissal;
  delete legacy.coachContract;
  const migrated = migrateGameState(legacy);
  assert.equal(migrated.coachDismissal, null);
  assert.equal(migrated.coachFired, false);
  assert.equal(migrated.coachContract, null);
});

function seasonsEndingInDismissal(winRate: number, drawRate: number, rankOffset: number): number {
  const club = [...base.clubs].filter((c) => c.leagueId === base.leagueId).sort((a, b) => b.reputation - a.reputation)[9];
  const peers = base.clubs.filter((c) => c.leagueId === club.leagueId && c.id !== club.id);
  let fired = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const rng = createSeededRng(seed * 31);
    let state: GameState = { ...base, userClubId: club.id, boardConfidence: 76, ultimatumRemaining: null };
    for (let i = 0; i < 38; i++) {
      const roll = rng.next();
      const [gf, ga] = roll < winRate ? [2, 0] : roll < winRate + drawRate ? [1, 1] : [0, 2];
      const res = evaluateCareerBoardConfidence({
        state,
        clubs: base.clubs,
        club,
        opponent: peers[i % peers.length],
        fixture: { ...base.fixtures[0], competitionId: base.leagueId },
        isHome: i % 2 === 0,
        goalsFor: gf,
        goalsAgainst: ga,
        currentRank: 10 + rankOffset,
        leagueMatchesPlayed: i + 1,
        targetRankMax: 8,
      }).value;
      state = { ...state, boardConfidence: res.confidence, ultimatumRemaining: res.ultimatumRemaining };
      if (res.fired) {
        fired++;
        break;
      }
    }
  }
  return fired;
}

test('campanha mediana raramente termina em demissão; campanha desastrosa termina', () => {
  assert.ok(seasonsEndingInDismissal(0.37, 0.28, 1) <= 4);
  assert.ok(seasonsEndingInDismissal(0.08, 0.15, 8) >= 36);
});

test('demissão no fim da temporada só permite virar o ano com um dos clubes ofertados', () => {
  const closed: GameState = {
    ...dismissed,
    fixtures: dismissed.fixtures.map((f) => (f.played ? f : { ...f, played: true, homeGoals: 1, awayGoals: 0 })),
    seasonFinished: true,
  };
  const offers = getEndOfSeasonJobOffers(closed);
  assert.deepEqual(offers, getDismissalOffers(closed));
  const next = startNextSeason(closed, offers[0].clubId);
  assert.equal(next.userClubId, offers[0].clubId);
  assert.equal(isCoachDismissed(next), false);
  assert.equal(next.coachHistory!.dismissals, 1);
});
