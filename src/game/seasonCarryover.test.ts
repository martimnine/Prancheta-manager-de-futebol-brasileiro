import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng } from '../sim';
import { holdTeamMeeting, praisePlayerPublicly, registerPlayerPromise } from './clubLifeEngine';
import { dismissCoach, evaluateCareerBoardConfidence, getEndOfSeasonJobOffers } from './coachEmployment';
import { getLeagueMovement, getLeaguePromotionRelegationSummary } from './leagueMovement';
import { acceptDismissalOffer, refreshMidSeasonJobMarket } from './managerMarketEngine';
import { buildAppearanceBonusRecord, settlePendingMarketCommitments } from './marketDealsEngine';
import { simulateMatch } from './matchEngine';
import { migrateGameState } from './migration';
import { getAppearanceBonusProgress } from './seasonCarryover';
import { commitLiveUserMatchResult, getNextUserFixture, getUserClub, startNextSeason } from './simulationLoop';
import type { GameState } from './types';
import { createNewGameState } from './worldGenerator';

const base = createNewGameState({
  userClubId: 'clb-rubro',
  leagueId: 'br-serie-a-2026',
  coach: { name: 'Técnico Virada', nationality: 'Brasil', philosophy: 'equilibrado' },
  seed: 616,
});
const order = new Map(base.clubs.map((c, i) => [c.id, i]));
const score = (h: string, a: string) => (order.get(h)! < order.get(a)! ? { homeGoals: 2, awayGoals: 0 } : { homeGoals: 0, awayGoals: 2 });
const closed: GameState = {
  ...base,
  currentDay: 200,
  seasonFinished: true,
  fixtures: base.fixtures.map((f) => ({ ...f, played: true, ...score(f.homeClubId, f.awayClubId) })),
  clubs: base.clubs.map((c) => ({ ...c, players: c.players.map((p) => ({ ...p, age: 26, contractYears: 4 })) })),
};
const me = getUserClub(closed);
const rival = closed.clubs.find((c) => c.id !== me.id)!;
const player = me.players[5];

test('bônus por jogos acumula entre temporadas', () => {
  const bonus = buildAppearanceBonusRecord({ transferId: 't1', player: { ...player, appearances: 15 }, payerClubId: me.id, receiverClubId: rival.id, amount: 500_000, targetMatches: 20 })!;
  const withApps = (s: GameState, n: number): GameState => ({
    ...s,
    clubs: s.clubs.map((c) => ({ ...c, players: c.players.map((p) => (p.id === player.id ? { ...p, appearances: n } : p)) })),
  });
  const next = migrateGameState(startNextSeason({ ...withApps(closed, 27), appearanceBonuses: [bonus] }));
  assert.equal(getAppearanceBonusProgress(next, next.appearanceBonuses![0]).played, 12);

  const again = startNextSeason({ ...withApps(next, 5), seasonFinished: true, fixtures: next.fixtures.map((f) => ({ ...f, played: true, homeGoals: 1, awayGoals: 0 })) });
  assert.equal(getAppearanceBonusProgress(again, again.appearanceBonuses![0]).played, 17);

  const reached = withApps(again, 3);
  const settled = settlePendingMarketCommitments({ ...reached, currentDay: 40 });
  assert.equal(settled.appearanceBonuses.length, 0);
  assert.ok(settled.finances.some((f) => f.amount === -500_000));

  const legacy = migrateGameState({ ...withApps(closed, 4), appearanceBonuses: [bonus] });
  assert.equal(getAppearanceBonusProgress(legacy, legacy.appearanceBonuses![0]).played, 4);
});

test('prazos em dias mantêm o intervalo restante após a virada', () => {
  let state = holdTeamMeeting({ ...closed, currentDay: 190 }, 'apoiar').state;
  state = { ...state, currentDay: 197 };
  state = praisePlayerPublicly(state, player.id).state;
  state = registerPlayerPromise(state, player.id, 'minutos').state;
  const team = base.nationalTeams![0];
  const invite = { id: 'i1', nationalTeamId: team.id, teamName: team.name, shortName: team.shortName, tier: 'elite' as const, reason: 'x', day: 195, expiresDay: 216 };
  const oldJob = { ...refreshMidSeasonJobMarket(closed)[0], id: 'old-job' };
  state = { ...state, currentDay: 200, nationalTeamInvites: [invite, { ...invite, id: 'i0', day: 150, expiresDay: 171 }], managerJobOpenings: [oldJob] };

  const next = migrateGameState(startNextSeason(state));
  assert.equal(next.lastTeamMeetingDay, -9);
  assert.ok(holdTeamMeeting(next, 'apoiar').error);
  assert.equal(holdTeamMeeting({ ...next, currentDay: 12 }, 'apoiar').error, undefined);
  assert.match(praisePlayerPublicly(next, player.id).error!, /4 dia/);
  assert.equal(praisePlayerPublicly({ ...next, currentDay: 5 }, player.id).error, undefined);
  assert.equal(next.activePromises![0].deadlineDay, 28);
  assert.deepEqual(next.nationalTeamInvites!.map((i) => [i.id, i.expiresDay]), [['i1', 17]]);
  assert.ok(!next.managerJobOpenings!.some((o) => o.id === 'old-job'));
  assert.ok(next.managerJobOpenings!.every((o) => o.createdDay === 1));

  const legacy = migrateGameState({ ...next, lastTeamMeetingDay: 190, nationalTeamInvites: [invite], managerJobOpenings: [oldJob], activePromises: state.activePromises });
  assert.equal(legacy.lastTeamMeetingDay, null);
  assert.equal(legacy.nationalTeamInvites!.length, 0);
  assert.equal(legacy.managerJobOpenings!.length, 0);
  assert.equal(legacy.activePromises![0].deadlineDay, 31);
});

test('promessa de renovação só rende uma vez por temporada', () => {
  const state: GameState = { ...closed, clubs: closed.clubs.map((c) => ({ ...c, players: c.players.map((p) => ({ ...p, contractYears: 1 })) })) };
  const first = registerPlayerPromise(state, player.id, 'renovacao');
  assert.equal(first.error, undefined);
  assert.ok(registerPlayerPromise({ ...first.state, activePromises: [] }, player.id, 'renovacao').error);
});

test('ofertas de fim de temporada anunciam a divisão e a meta seguintes', () => {
  const offers = getEndOfSeasonJobOffers(closed, closed.clubs.length);
  const moved = offers.filter((o) => o.leagueMovement);
  assert.ok(moved.length >= 2);
  for (const offer of [moved.find((o) => o.leagueMovement === 'acesso')!, moved.find((o) => o.leagueMovement === 'rebaixamento')!]) {
    assert.equal(offer.leagueMovement, getLeagueMovement(closed, offer.clubId));
    const next = startNextSeason(closed, offer.clubId);
    assert.equal(next.objectives[0].title, offer.targetObjective);
    assert.equal(next.competitions!.find((c) => c.id === next.leagueId)!.tier, offer.tier);
    assert.equal(getUserClub(next).reputation, offer.reputation);
  }
});

test('assumir clube sem jogos restantes encerra a temporada', () => {
  const fired = dismissCoach({ ...closed, seasonFinished: false }, { leaguePosition: 18, targetRankMax: 4 });
  const offer = fired.coachDismissal!.offers[0];
  const pending = fired.fixtures.find((f) => f.competitionId === fired.leagueId && f.homeClubId !== offer.clubId && f.awayClubId !== offer.clubId)!;
  const state = { ...fired, fixtures: fired.fixtures.map((f) => (f.id === pending.id ? { ...f, played: false } : f)) };
  assert.equal(acceptDismissalOffer(state, offer.id).state.seasonFinished, true);
});

test('campanha muito ruim em liga de 22 rodadas leva à demissão', () => {
  const lowerId = base.clubs.find((c) => c.leagueId !== base.leagueId)!.leagueId;
  const peers = base.clubs.filter((c) => c.leagueId === lowerId).sort((a, b) => b.reputation - a.reputation);
  const club = peers[5];
  const run = (bad: boolean) => {
    let fired = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const rng = createSeededRng(seed * 17);
      let state: GameState = { ...base, leagueId: lowerId, userClubId: club.id, boardConfidence: 76, ultimatumRemaining: null };
      let points = 0;
      for (let i = 0; i < 22; i++) {
        const roll = rng.next();
        const [gf, ga] = roll < (bad ? 0.12 : 0.37) ? [2, 0] : roll < (bad ? 0.35 : 0.65) ? [1, 1] : [0, 2];
        points += gf > ga ? 3 : gf === ga ? 1 : 0;
        const v = evaluateCareerBoardConfidence({
          state, clubs: base.clubs, club, opponent: peers[(i % 11) + (i % 11 >= 5 ? 1 : 0)],
          fixture: { ...base.fixtures[0], competitionId: lowerId }, isHome: i % 2 === 0, goalsFor: gf, goalsAgainst: ga,
          currentRank: bad ? 11 : 6, leagueMatchesPlayed: i + 1, leaguePoints: points, targetRankMax: 6,
        }).value;
        state = { ...state, boardConfidence: v.confidence, ultimatumRemaining: v.ultimatumRemaining };
        if (v.fired) { fired++; break; }
      }
    }
    return fired;
  };
  assert.ok(run(true) >= 20);
  assert.ok(run(false) <= 3);
});

test('evento de rebaixamento segue a regra da liga de 12 clubes', () => {
  const lowerId = 'br-serie-b-2026';
  const probe = createNewGameState({ userClubId: 'clb-rubro', coach: base.coach, seed: 616, includeLowerDivisions: true });
  const last = probe.clubs.filter((c) => c.leagueId === lowerId).at(-1)!;
  const start = createNewGameState({ userClubId: last.id, leagueId: lowerId, coach: base.coach, seed: 616, includeLowerDivisions: true });
  const score = (h: string, _a: string) => (h === last.id ? { homeGoals: 0, awayGoals: 2 } : { homeGoals: 2, awayGoals: 0 });
  const final = start.fixtures.filter((f) => f.competitionId === lowerId && (f.homeClubId === last.id || f.awayClubId === last.id)).at(-1)!;
  const state: GameState = {
    ...start,
    currentDay: final.day,
    fixtures: start.fixtures.map((f) => (f.id === final.id ? f : { ...f, played: true, ...score(f.homeClubId, f.awayClubId) })),
  };
  assert.equal(getNextUserFixture(state)!.id, final.id);
  assert.ok(getLeaguePromotionRelegationSummary(state).relegatedIds.has(last.id));
  const home = state.clubs.find((c) => c.id === final.homeClubId)!;
  const away = state.clubs.find((c) => c.id === final.awayClubId)!;
  const rng = createSeededRng(3);
  const result = simulateMatch(final, home, away, () => rng.next(), last.id);
  const done = commitLiveUserMatchResult(state, { ...result, fixture: { ...result.fixture, ...score(home.id, away.id) } }, 5);
  assert.ok(done.pendingPresentationEvents!.some((e) => e.type === 'RelegationConfirmed'));
});
