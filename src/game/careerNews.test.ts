import test from 'node:test';
import assert from 'node:assert/strict';
import { CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../data/seed/clubs';
import { createNewGameState } from './worldGenerator';
import {
  advanceDay,
  advanceToMatchdaySmart,
  buyPlayerFromClub,
  getUserClub,
  repayClubDebt,
  sellPlayerFromClub,
  setUserTicketPrice,
  simulateCurrentRound,
  takeClubCredit,
} from './simulationLoop';
import { evaluateCareerClubFinances } from './clubFinanceCycle';
import { buildMonthlyFinanceNews, buildUserMatchNews, isPlaceholderNewsHeadline } from './careerNews';
import { migrateGameState } from './migration';
import { normalizeLoadedSave } from './storage';
import type { GameState, MatchFixture } from './types';

const coach = {
  name: 'Rafael Mendes',
  nationality: 'Brasil',
  philosophy: 'equilibrado' as const,
};

function makeCareer(clubId = CLUB_TEMPLATES[0].id, leagueId = LEAGUE_TEMPLATES[0].id, seed = 2026): GameState {
  return createNewGameState({
    userClubId: clubId,
    leagueId,
    coach,
    seed,
  });
}

function newsText(state: GameState): string {
  return state.news.map((item) => `${item.title}\n${item.body}`).join('\n');
}

function assertNoPlaceholderNews(state: GameState) {
  for (const item of state.news) {
    assert.equal(
      isPlaceholderNewsHeadline(item.title, item.body),
      false,
      `manchete de estoque: ${item.title}`,
    );
    assert.ok(item.title.trim().length > 8, `título curto demais: ${item.title}`);
  }
}

test('opening news cites the real club, cash, debt, academy and next opponent', () => {
  const state = makeCareer();
  const club = getUserClub(state);
  const books = evaluateCareerClubFinances(club);
  const text = newsText(state);

  assert.ok(state.news.length >= 3);
  assert.ok(text.includes(club.name));
  assert.ok(text.includes(coach.name));
  assert.ok(text.includes(books.cash.toLocaleString('pt-BR')));
  assert.ok(text.includes(books.situationLabel));
  assert.ok(text.includes(club.stadium));
  for (const youth of club.youthAcademy) {
    assert.ok(text.includes(youth.name), `base ausente nas notícias: ${youth.name}`);
  }
  const next = [...state.fixtures]
    .filter((fixture) => !fixture.played && (fixture.homeClubId === club.id || fixture.awayClubId === club.id))
    .sort((a, b) => a.day - b.day)[0];
  assert.ok(next);
  const opponentId = next.homeClubId === club.id ? next.awayClubId : next.homeClubId;
  const opponent = state.clubs.find((item) => item.id === opponentId);
  assert.ok(opponent);
  assert.ok(text.includes(opponent!.shortName) || text.includes(opponent!.name));
  assertNoPlaceholderNews(state);
});

test('a indebted opening club reports its real debt in the inbox', () => {
  const state = makeCareer('clb-d-portuguesa', 'br-serie-d-2026', 20261228);
  const club = getUserClub(state);
  const books = evaluateCareerClubFinances(club);
  assert.ok(books.debt > 0);
  const text = newsText(state);
  assert.ok(text.includes(books.debt.toLocaleString('pt-BR')));
  assert.ok(text.includes(club.shortName));
  assertNoPlaceholderNews(state);
});

test('away match news cites the stadium of the fixture, not the user club', () => {
  const state = makeCareer('clb-alviverde', 'br-serie-a-2026', 2026);
  const userClub = getUserClub(state);
  const awayFix = state.fixtures.find((fixture) => fixture.awayClubId === userClub.id);
  assert.ok(awayFix, 'a carreira precisa ter um jogo fora');
  const home = state.clubs.find((club) => club.id === awayFix!.homeClubId);
  assert.ok(home);
  assert.notEqual(home!.stadium, userClub.stadium);

  const fixture: MatchFixture = {
    ...awayFix!,
    played: true,
    homeGoals: 2,
    awayGoals: 1,
    events: [],
    stats: null,
  };
  const [news] = buildUserMatchNews({
    fixture,
    home: home!,
    away: userClub,
    userClub,
    opponent: home!,
    isUserHome: false,
    rank: 8,
    competitionLabel: 'Série A',
    stageLabel: 'Rodada 2',
    day: fixture.day,
    isLeague: true,
    injuries: [],
  });
  assert.ok(news.body.includes(`Estádio: ${home!.stadium}`), news.body);
  assert.equal(news.body.includes(userClub.stadium), false, news.body);
});

test('penalty news tells the shootout result instead of treating 1 a 1 as the final score', () => {
  const state = makeCareer('clb-alviverde', 'br-serie-a-2026', 2026);
  const userClub = getUserClub(state);
  const awayFix = state.fixtures.find((fixture) => fixture.awayClubId === userClub.id);
  assert.ok(awayFix);
  const home = state.clubs.find((club) => club.id === awayFix!.homeClubId)!;
  const fixture: MatchFixture = {
    ...awayFix!,
    played: true,
    homeGoals: 1,
    awayGoals: 1,
    extraTime: true,
    decidedByPenalties: true,
    penaltyHome: 6,
    penaltyAway: 7,
    events: [],
    stats: null,
  };
  const newsParams = {
    fixture,
    home,
    away: userClub,
    userClub,
    opponent: home,
    isUserHome: false,
    rank: 4,
    competitionLabel: 'Copa Nacional',
    stageLabel: 'Oitavas de Final',
    day: fixture.day,
    isLeague: false,
    injuries: [],
  };
  const [news] = buildUserMatchNews(newsParams);
  assert.ok(news.title.includes('6x7 pên.'), news.title);
  assert.match(news.body, /vence fora .* nos pênaltis por 7 a 6, após 1 a 1 na prorrogação/);
  assert.equal(/tempo regulamentar/.test(news.body), false, news.body);
  assert.equal(/vence .* por 1 a 1/.test(news.body), false, news.body);

  const [regulationNews] = buildUserMatchNews({
    ...newsParams,
    fixture: { ...fixture, extraTime: false },
  });
  assert.match(regulationNews.body, /após 1 a 1 no tempo regulamentar/);
});

test('match news uses the real score, scorers and keeps the social feed', () => {
  const atMatchday = advanceToMatchdaySmart(makeCareer(CLUB_TEMPLATES[0].id, LEAGUE_TEMPLATES[0].id, 99)).state;
  const played = simulateCurrentRound(atMatchday);
  const club = getUserClub(played);
  const last = played.fixtures.find((fixture) => fixture.id === played.lastMatchId);
  assert.ok(last);
  const matchNews = played.news.find((item) => item.id === `news-${last!.id}`);
  assert.ok(matchNews, 'a rodada precisa gerar notícia da partida do usuário');
  const score = `${last!.homeGoals} x ${last!.awayGoals}`;
  assert.ok(matchNews!.title.includes(score), `título sem o placar real: ${matchNews!.title}`);
  const scorers = last!.events.filter((event) => event.type === 'goal').map((event) => event.playerName);
  for (const name of new Set(scorers)) {
    assert.ok(
      `${matchNews!.title} ${matchNews!.body}`.includes(name),
      `notícia sem o artilheiro real: ${name}`,
    );
  }
  assert.equal(/Bilheteria em casa:\s*Bilheteria/i.test(matchNews!.body), false);
  const feed = played.socialFeed ?? [];
  assert.ok(feed.some((post) => post.id.startsWith(`soc-match-${last!.id}`)), 'o feed social da partida precisa continuar');
  assert.ok(feed.some((post) => post.authorClubId === club.id || post.text.includes(club.shortName)));
  assertNoPlaceholderNews(played);
});

test('match injuries already recorded in the fixture become news', () => {
  let found = false;
  for (let seed = 1; seed <= 80 && !found; seed++) {
    const atMatchday = advanceToMatchdaySmart(
      makeCareer(CLUB_TEMPLATES[0].id, LEAGUE_TEMPLATES[0].id, seed),
    ).state;
    const played = simulateCurrentRound(atMatchday);
    const club = getUserClub(played);
    const last = played.fixtures.find((fixture) => fixture.id === played.lastMatchId);
    if (!last) continue;
    const injuries = last.events.filter((event) => event.type === 'injury' && event.clubId === club.id);
    const squadInjured = club.players.filter((player) => player.injuredDays > 0);
    if (injuries.length === 0 && squadInjured.length === 0) continue;
    const names = [
      ...injuries.map((event) => event.playerName),
      ...squadInjured.map((player) => player.name),
    ];
    const injuryNews = played.news.filter((item) => item.category === 'lesoes');
    if (injuryNews.length === 0) continue;
    assert.ok(
      names.some((name) => injuryNews.some((item) => `${item.title} ${item.body}`.includes(name))),
      'a lesão da partida precisa citar o jogador real',
    );
    found = true;
  }
  assert.equal(found, true, 'em 80 seeds alguma lesão de partida deveria virar notícia');
});

test('ticket, credit and debt repayment produce news from the finance books', () => {
  let state = makeCareer('clb-rubro', 'br-serie-a-2026', 20261228);
  const beforeTicket = getUserClub(state).ticketPrice ?? 55;
  state = setUserTicketPrice(state, beforeTicket + 15);
  const ticketNews = state.news.find((item) => item.id.startsWith('news-ticket-'));
  assert.ok(ticketNews);
  assert.ok(ticketNews!.title.includes(String(beforeTicket + 15)) || ticketNews!.title.includes((beforeTicket + 15).toLocaleString('pt-BR')));
  assert.ok(ticketNews!.body.includes(getUserClub(state).stadium));

  const books = evaluateCareerClubFinances(getUserClub(state));
  const creditAmount = Math.min(books.creditLimit, 4_000_000);
  const credited = takeClubCredit(state, creditAmount);
  assert.equal(credited.error, undefined);
  state = credited.state;
  const creditNews = state.news.find((item) => item.id.startsWith('news-credit-'));
  assert.ok(creditNews);
  assert.ok(creditNews!.title.includes(creditAmount.toLocaleString('pt-BR')));
  assert.ok(creditNews!.body.includes(evaluateCareerClubFinances(getUserClub(state)).debt.toLocaleString('pt-BR')));

  state = {
    ...state,
    clubs: state.clubs.map((club) =>
      club.id === state.userClubId ? { ...club, debt: Math.max(club.debt ?? 0, 800_000), budget: Math.max(club.budget, 1_200_000) } : club,
    ),
  };
  const repaid = repayClubDebt(state, 300_000);
  assert.equal(repaid.error, undefined);
  const repayNews = repaid.state.news.find((item) => item.id.startsWith('news-debt-pay-'));
  assert.ok(repayNews);
  assert.ok(repayNews!.title.includes((300_000).toLocaleString('pt-BR')));
  assertNoPlaceholderNews(repaid.state);
});

test('cash crisis and monthly debt produce news from the closed books', () => {
  let state = makeCareer('clb-rubro', 'br-serie-a-2026', 20261228);
  const bloatedPlayers = getUserClub(state).players.map((player) => ({
    ...player,
    weeklyWage: player.weeklyWage * 6,
  }));
  state = {
    ...state,
    clubs: state.clubs.map((club) =>
      club.id === state.userClubId ? { ...club, players: bloatedPlayers, budget: 400_000, debt: 12_000_000 } : club,
    ),
  };
  for (let i = 0; i < 30; i++) {
    state = advanceDay(state);
  }
  const books = evaluateCareerClubFinances(getUserClub(state));
  const financeNews = state.news.filter(
    (item) =>
      item.id.startsWith('news-month-fin-') ||
      item.id.startsWith('news-wage-delay-') ||
      /crise de caixa|situação de crise|dívida do|contas apertadas|atraso salarial/i.test(item.title),
  );
  assert.ok(financeNews.length > 0, 'crise ou dívida precisa aparecer nas notícias');
  const text = financeNews.map((item) => `${item.title} ${item.body}`).join('\n');
  assert.ok(
    text.includes(books.cash.toLocaleString('pt-BR')) ||
      text.includes(books.debt.toLocaleString('pt-BR')) ||
      text.includes(books.situationLabel) ||
      /caixa/i.test(text),
  );
  assertNoPlaceholderNews(state);
});

test('big user transfers write news with player, fee and remaining cash', () => {
  let state = makeCareer('clb-rubro', 'br-serie-a-2026', 20261228);
  const seller = state.clubs.find((club) => club.id !== state.userClubId && club.players.length > 0);
  assert.ok(seller);
  const target = [...seller!.players].sort((a, b) => b.marketValue - a.marketValue)[0];
  const bought = buyPlayerFromClub(state, seller!.id, target.id, Math.max(target.marketValue, 6_000_000));
  if (!bought.error) {
    state = bought.state;
    const buyNews = state.news.find((item) => item.id.startsWith('news-buy-') && item.title.includes(target.name));
    assert.ok(buyNews, 'compra grande precisa virar notícia');
    assert.ok(buyNews!.body.includes(getUserClub(state).budget.toLocaleString('pt-BR')) || /caixa/i.test(buyNews!.body));
  }

  const saleTarget = [...getUserClub(state).players].sort((a, b) => b.overall - a.overall)[0];
  const sold = sellPlayerFromClub(state, saleTarget.id);
  assert.equal(sold.error, undefined);
  const saleNews = sold.state.news.find((item) => item.id.startsWith('news-sale-'));
  assert.ok(saleNews);
  assert.ok(saleNews!.title.includes(saleTarget.name) || saleNews!.body.includes(saleTarget.name));
  assert.ok(sold.buyerClubName);
  assert.ok(saleNews!.title.includes(sold.buyerClubName!) || saleNews!.body.includes(sold.buyerClubName!));
  assert.ok(/caixa/i.test(saleNews!.body));
  assert.ok((sold.state.socialFeed ?? []).length > 0, 'a rede social precisa continuar após a venda');
  assertNoPlaceholderNews(sold.state);
});

test('migrating a main save rewrites stock academy and training headlines from the real squad', () => {
  const fresh = makeCareer('clb-rubro', 'br-serie-a-2026', 2026);
  const club = getUserClub(fresh);
  const mainSave: GameState = {
    ...fresh,
    news: [
      {
        id: 'news-welcome',
        day: 1,
        category: 'clube',
        title: `${coach.name} assume o comando do ${club.name}`,
        body: `A diretoria apresentou oficialmente o técnico ${coach.name} para a temporada ${fresh.seasonYear}.`,
        read: false,
      },
      {
        id: 'news-academy',
        day: 1,
        category: 'diretoria',
        title: 'Relatório inicial das categorias de base disponível',
        body: 'Cinco jovens promessas do Sub-20 estão disponíveis para avaliação e promoção no painel do clube.',
        read: false,
      },
      {
        id: 'news-dev-12-0',
        day: 12,
        category: 'clube',
        title: 'Evolução nos treinos',
        body: `${club.players[0].shortName} (${club.players[0].age}a) evoluiu +1 OVR (${club.players[0].overall}/${club.players[0].potential}).`,
        read: true,
      },
    ],
  };

  const migrated = migrateGameState(mainSave);
  const loaded = normalizeLoadedSave(mainSave);
  for (const state of [migrated, loaded]) {
    const text = newsText(state);
    assert.equal(text.includes('Relatório inicial das categorias de base disponível'), false);
    assert.equal(text.includes('Cinco jovens promessas'), false);
    assert.equal(text.includes('Evolução nos treinos'), false);
    for (const youth of club.youthAcademy) {
      assert.ok(text.includes(youth.name), `migração sem o jovem real: ${youth.name}`);
    }
    const development = state.news.find((item) => item.id === 'news-dev-12-0');
    assert.ok(development);
    assert.ok(development!.title.includes(club.players[0].shortName));
    assert.equal(development!.read, true);
    assertNoPlaceholderNews(state);
    assert.ok((state.socialFeed ?? []).length > 0, 'a migração precisa manter a rede social');
  }

  const alreadyCurrent = migrateGameState(fresh);
  const academy = alreadyCurrent.news.find((item) => item.id === 'news-academy');
  assert.ok(academy);
  assert.equal(academy!.title, fresh.news.find((item) => item.id === 'news-academy')?.title);
  assert.equal(academy!.body, fresh.news.find((item) => item.id === 'news-academy')?.body);
});

test('monthly crisis news does not call a positive cash balance a cash crisis', () => {
  const state = makeCareer('clb-rubro', 'br-serie-a-2026', 20261228);
  const club = {
    ...getUserClub(state),
    budget: 2_002_654,
    debt: 37_000_000,
    players: getUserClub(state).players.map((player) => ({ ...player, weeklyWage: player.weeklyWage * 6 })),
  };
  const books = evaluateCareerClubFinances(club);
  assert.ok(books.cash > 0);
  const news = buildMonthlyFinanceNews({
    day: 30,
    club,
    previousCash: club.budget,
    previousDebt: club.debt ?? 0,
  });
  if (books.situation === 'crise') {
    assert.ok(news);
    assert.equal(/crise de caixa/i.test(news!.title), false);
    assert.ok(news!.title.includes(books.cash.toLocaleString('pt-BR')));
  }
});

test('post-match news reacts to goleada, derby, upset, streaks, board pressure and hero without English or "&"', () => {
  const state = makeCareer('clb-alviverde', 'br-serie-a-2026', 2026);
  const baseUser = getUserClub(state);
  const baseOpp = state.clubs.find((c) => c.id !== baseUser.id)!;
  const hero = baseUser.players.find((p) => p.position === 'ST') ?? baseUser.players[0];
  const baseFixture = state.fixtures.find(
    (f) => f.homeClubId === baseUser.id || f.awayClubId === baseUser.id,
  )!;

  // 1. Goleada a favor (4x0) com herói marcando 3 gols
  const goleadaFixture: MatchFixture = {
    ...baseFixture,
    id: 'fix-goleada-1',
    round: 5,
    day: 22,
    homeClubId: baseUser.id,
    awayClubId: baseOpp.id,
    played: true,
    homeGoals: 4,
    awayGoals: 0,
    events: [
      { minute: 12, type: 'goal', clubId: baseUser.id, playerName: hero.name, text: 'Gol' },
      { minute: 38, type: 'goal', clubId: baseUser.id, playerName: hero.name, text: 'Gol' },
      { minute: 67, type: 'goal', clubId: baseUser.id, playerName: hero.name, text: 'Gol' },
      { minute: 84, type: 'goal', clubId: baseUser.id, playerName: baseUser.players[1].name, text: 'Gol' },
    ],
    stats: {
      homePossession: 62,
      awayPossession: 38,
      homeShots: 19,
      awayShots: 5,
      homeShotsOnTarget: 9,
      awayShotsOnTarget: 1,
      homeCorners: 7,
      awayCorners: 2,
      homeFouls: 9,
      awayFouls: 15,
      manOfTheMatch: hero.name,
      tacticalSummary: 'Domínio amplo.',
    },
  };
  const goleadaNews = buildUserMatchNews({
    fixture: goleadaFixture,
    home: baseUser,
    away: baseOpp,
    userClub: { ...baseUser, consecutiveWins: 3 },
    opponent: baseOpp,
    isUserHome: true,
    rank: 2,
    competitionLabel: 'Série A',
    stageLabel: 'Rodada 5',
    day: 22,
    isLeague: true,
    injuries: [],
  });
  assert.equal(goleadaNews[0].id, 'news-fix-goleada-1');
  assert.ok(goleadaNews.length >= 2, 'goleada deve gerar também nota de repercussão na imprensa/torcida');
  assert.match(goleadaNews[0].title, /4 x 0/);
  assert.match(`${goleadaNews[0].title} ${goleadaNews[0].body}`, /goleada|atropelo|show|três gols/i);
  assert.ok(goleadaNews[0].body.includes(hero.name));
  assert.equal(/hat-trick/i.test(`${goleadaNews[0].title} ${goleadaNews[0].body}`), false);

  // 2. Clássico vencido
  const derbyUser = { ...baseUser, rivalries: [...(baseUser.rivalries ?? []), baseOpp.id] };
  const derbyFixture: MatchFixture = {
    ...goleadaFixture,
    id: 'fix-derby-1',
    round: 8,
    day: 35,
    homeGoals: 2,
    awayGoals: 1,
    events: [
      { minute: 20, type: 'goal', clubId: baseUser.id, playerName: hero.name, text: 'Gol' },
      { minute: 77, type: 'goal', clubId: baseUser.id, playerName: hero.name, text: 'Gol' },
    ],
  };
  const derbyNews = buildUserMatchNews({
    fixture: derbyFixture,
    home: derbyUser,
    away: baseOpp,
    userClub: derbyUser,
    opponent: baseOpp,
    isUserHome: true,
    rank: 3,
    competitionLabel: 'Série A',
    stageLabel: 'Rodada 8',
    day: 35,
    isLeague: true,
    injuries: [],
  });
  assert.match(`${derbyNews[0].title} ${derbyNews[0].body}`, /clássico/i);
  assert.ok(derbyNews.some((item) => item.id === 'news-press-pulse-fix-derby-1'));

  // 3. Zebra positiva fora de casa (vencer favorito bem acima)
  const giantOpp = { ...baseOpp, reputation: Math.min(98, baseUser.reputation + 14) };
  const upsetFixture: MatchFixture = {
    ...goleadaFixture,
    id: 'fix-zebra-1',
    round: 11,
    day: 48,
    homeClubId: giantOpp.id,
    awayClubId: baseUser.id,
    homeGoals: 0,
    awayGoals: 1,
    events: [
      { minute: 81, type: 'goal', clubId: baseUser.id, playerName: hero.name, text: 'Gol' },
    ],
  };
  const upsetNews = buildUserMatchNews({
    fixture: upsetFixture,
    home: giantOpp,
    away: baseUser,
    userClub: baseUser,
    opponent: giantOpp,
    isUserHome: false,
    rank: 7,
    competitionLabel: 'Série A',
    stageLabel: 'Rodada 11',
    day: 48,
    isLeague: true,
    injuries: [],
  });
  assert.match(`${upsetNews[0].title} ${upsetNews[0].body}`, /zebra|favorito|surpresa|gigante/i);

  // 4. Crise sob ultimato + sequência de derrotas
  const crisisFixture: MatchFixture = {
    ...goleadaFixture,
    id: 'fix-crise-1',
    round: 14,
    day: 60,
    homeClubId: baseUser.id,
    awayClubId: baseOpp.id,
    homeGoals: 0,
    awayGoals: 2,
    events: [],
  };
  const crisisNews = buildUserMatchNews({
    fixture: crisisFixture,
    home: baseUser,
    away: baseOpp,
    userClub: { ...baseUser, consecutiveLosses: 4, inCrisis: true },
    opponent: { ...baseOpp, reputation: baseUser.reputation },
    isUserHome: true,
    rank: 18,
    competitionLabel: 'Série A',
    stageLabel: 'Rodada 14',
    day: 60,
    isLeague: true,
    injuries: [],
    boardConfidence: 28,
    supporterConfidence: 26,
    ultimatumRemaining: 2,
  });
  assert.match(`${crisisNews[0].title} ${crisisNews[0].body}`, /crise|derrota|ultimato|pressão/i);

  // 5. Determinismo e sanitização total (zero "&" e zero inglês proibido)
  const crisisNewsRepeat = buildUserMatchNews({
    fixture: crisisFixture,
    home: baseUser,
    away: baseOpp,
    userClub: { ...baseUser, consecutiveLosses: 4, inCrisis: true },
    opponent: { ...baseOpp, reputation: baseUser.reputation },
    isUserHome: true,
    rank: 18,
    competitionLabel: 'Série A',
    stageLabel: 'Rodada 14',
    day: 60,
    isLeague: true,
    injuries: [],
    boardConfidence: 28,
    supporterConfidence: 26,
    ultimatumRemaining: 2,
  });
  assert.deepEqual(crisisNews, crisisNewsRepeat);

  const allItems = [...goleadaNews, ...derbyNews, ...upsetNews, ...crisisNews];
  for (const item of allItems) {
    assert.equal(`${item.title} ${item.body}`.includes('&'), false, `Caractere & em ${item.title}`);
    assert.equal(
      /\b(scouting|shortlist|hat-trick|matchday)\b/i.test(`${item.title} ${item.body}`),
      false,
      `Inglês indevido em ${item.title}`,
    );
  }
});
