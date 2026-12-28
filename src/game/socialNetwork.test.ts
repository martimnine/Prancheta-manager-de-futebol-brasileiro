import test from 'node:test';
import assert from 'node:assert/strict';
import { CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../data/seed/clubs';
import { catalogNameKey } from './nameGenerator';
import { listAllPrivateRealCatalogFullNames } from '../data/packs/privateRealCatalog';
import { createNewGameState } from './worldGenerator';
import { migrateGameState } from './migration';
import {
  advanceToMatchdaySmart,
  getUserClub,
  simulateCurrentRound,
} from './simulationLoop';
import {
  buildFanIdentity,
  ensureCareerSocialFeed,
  formatScorerList,
  interactSocialPost,
} from './socialNetwork';
import type { GameState, SocialPost } from './types';

const coach = {
  name: 'Rafael Mendes',
  nationality: 'Brasil',
  philosophy: 'equilibrado' as const,
};

const STOCK_HANDLES = [
  '@arquibancadaraiz',
  '@camisa12dep',
  '@pranchetaesporte',
  '@centralmercadobr',
];

function makeCareer(seed = 2026): GameState {
  return createNewGameState({
    userClubId: CLUB_TEMPLATES[0].id,
    leagueId: LEAGUE_TEMPLATES[0].id,
    coach,
    seed,
  });
}

function catalogKeys(): Set<string> {
  return new Set(listAllPrivateRealCatalogFullNames().map((name) => catalogNameKey(name)));
}

function assertFeedGrounded(state: GameState, feed: SocialPost[]) {
  const club = getUserClub(state);
  const catalog = catalogKeys();
  const playerNames = new Set(club.players.map((p) => p.name));
  assert.ok(feed.length >= 4, 'a carreira precisa nascer com feed jogável');
  assert.ok(
    feed.some((post) => post.text.includes(club.name) || post.text.includes(club.shortName)),
    'o feed precisa citar o clube real',
  );
  assert.ok(
    feed.some((post) => post.authorType === 'jogador' && playerNames.has(post.authorName)),
    'jogador do elenco precisa aparecer no feed',
  );
  for (const post of feed) {
    assert.equal(STOCK_HANDLES.includes(post.handle), false, `handle de estoque: ${post.handle}`);
    assert.equal(
      ['PranchetaTV', 'Futebol ao Vivo', 'Central da Bola'].includes(post.mediaCard?.channel ?? ''),
      false,
      `canal de estoque: ${post.mediaCard?.channel}`,
    );
    if (post.authorType === 'torcedor') {
      assert.equal(
        catalog.has(catalogNameKey(post.authorName)),
        false,
        `torcedor colide com o catálogo real: ${post.authorName}`,
      );
      assert.ok(post.authorName.trim().split(/\s+/).length >= 2, 'torcedor precisa de nome completo');
    }
  }
}

test('new career social feed is populated from club, squad, reputation and next opponent', () => {
  const state = makeCareer();
  const club = getUserClub(state);
  const feed = state.socialFeed ?? [];
  assertFeedGrounded(state, feed);

  const captain = club.players.find((p) => p.id === club.captainId);
  assert.ok(captain);
  assert.ok(feed.some((post) => post.authorPlayerId === captain!.id && post.text.includes('Capitão')));
  assert.ok(feed.some((post) => post.text.includes(club.city)));
  assert.ok(feed.some((post) => post.text.includes(club.stadium)));
  assert.ok(feed.some((post) => post.contextLine?.includes(`Reputação ${club.reputation}`)));

  const next = state.fixtures.find(
    (f) => !f.played && (f.homeClubId === club.id || f.awayClubId === club.id),
  );
  assert.ok(next);
  const oppId = next!.homeClubId === club.id ? next!.awayClubId : next!.homeClubId;
  const opp = state.clubs.find((c) => c.id === oppId)!;
  assert.ok(feed.some((post) => post.text.includes(opp.shortName) || post.text.includes(opp.name)));
  assert.equal(
    feed.some((post) => post.text.includes(`${opp.city} chega com reputação`)),
    false,
    'a prévia não pode tratar a cidade como se fosse o adversário',
  );
  assert.ok(feed.some((post) => post.mediaCard?.homeClubId === club.id && post.mediaCard?.awayClubId === opp.id));
});

test('fan identities stay unique against the private real catalog', () => {
  const state = makeCareer(99);
  const catalog = catalogKeys();
  const names = new Set<string>();
  for (let i = 0; i < 24; i++) {
    const fan = buildFanIdentity(state, `probe-${i}`);
    assert.equal(catalog.has(catalogNameKey(fan.name)), false, fan.name);
    names.add(fan.name);
  }
  assert.ok(names.size >= 12);
});

test('legacy empty or stock feeds are rebuilt from current career state', () => {
  const state = makeCareer(7);
  const emptied = { ...state, socialFeed: [] };
  const rebuilt = migrateGameState(emptied);
  assertFeedGrounded(rebuilt, rebuilt.socialFeed ?? []);

  const stocked = {
    ...state,
    socialFeed: [
      {
        id: 'legacy-stock',
        day: 1,
        authorName: 'Arquibancada Raiz',
        handle: '@arquibancadaraiz',
        authorType: 'torcedor' as const,
        text: 'placeholder',
        likes: 10,
        replies: 1,
        sentiment: 'neutro' as const,
      },
    ],
  };
  const cleaned = ensureCareerSocialFeed(stocked);
  assert.equal(cleaned.some((post) => post.handle === '@arquibancadaraiz'), false);
  assertFeedGrounded(state, cleaned);
});

test('liking a player post raises morale and replying to fans moves supporter confidence', () => {
  const state = makeCareer(11);
  const playerPost = (state.socialFeed ?? []).find((post) => post.authorType === 'jogador' && post.authorPlayerId);
  const fanPost = (state.socialFeed ?? []).find((post) => post.authorType === 'torcedor');
  assert.ok(playerPost);
  assert.ok(fanPost);

  const beforeMorale = getUserClub(state).players.find((p) => p.id === playerPost!.authorPlayerId)!.morale;
  const liked = interactSocialPost(state, playerPost!.id, 'like');
  const afterMorale = getUserClub(liked).players.find((p) => p.id === playerPost!.authorPlayerId)!.morale;
  assert.equal(afterMorale, Math.min(100, beforeMorale + 2));

  const beforeConf = liked.supporterConfidence;
  const replied = interactSocialPost(
    liked,
    fanPost!.id,
    'reply',
    'Obrigado pelo apoio da torcida. Seguimos juntos no trabalho.',
  );
  assert.ok(replied.supporterConfidence > beforeConf);
  assert.equal(replied.socialFeed?.find((p) => p.id === fanPost!.id)?.userReply?.includes('Obrigado'), true);
});

test('match posts use the real score, stadium and scorers after a simulated round', () => {
  const base = makeCareer(99);
  const atMatchday = advanceToMatchdaySmart(base).state;
  const played = simulateCurrentRound(atMatchday);
  const club = getUserClub(played);
  const last = played.fixtures.find((f) => f.id === played.lastMatchId);
  assert.ok(last);
  const isHome = last!.homeClubId === club.id;
  const userGoals = (isHome ? last!.homeGoals : last!.awayGoals) ?? 0;
  const oppGoals = (isHome ? last!.awayGoals : last!.homeGoals) ?? 0;
  const score = `${userGoals}x${oppGoals}`;
  const feed = played.socialFeed ?? [];
  const matchPosts = feed.filter((post) => post.id.startsWith(`soc-match-${last!.id}`));
  assert.ok(matchPosts.length >= 2, 'a rodada precisa gerar posts de partida');
  assert.ok(matchPosts.some((post) => post.text.includes(score) || post.mediaCard?.score === score));
  const competition = played.competitions?.find((c) => c.id === (last!.competitionId ?? played.leagueId));
  const isLeague = !competition || competition.type === 'league' || (last!.competitionId ?? played.leagueId) === played.leagueId;
  if (!isLeague) {
    assert.equal(
      matchPosts.some(
        (post) =>
          /\d+º na /.test(post.text) ||
          /\d+º na /.test(post.mediaCard?.subline ?? '') ||
          /\d+º na tabela/.test(post.contextLine ?? ''),
      ),
      false,
      'jogo fora da liga não pode citar posição da tabela nacional',
    );
  }
  const cardScorers = matchPosts.find((post) => post.mediaCard?.kind === 'match')?.mediaCard?.scorers ?? [];
  const rawScorers = last!.events
    .filter((e) => e.type === 'goal' && e.clubId === club.id)
    .map((e) => e.playerName);
  for (const name of new Set(rawScorers)) {
    const count = rawScorers.filter((item) => item === name).length;
    const label = count > 1 ? `${name} (${count})` : name;
    assert.ok(cardScorers.includes(label), `card sem o artilheiro real: ${label}`);
  }
  if (rawScorers.length === 0) {
    assert.equal(cardScorers.length, 0, 'sem gols do usuário o card não pode inventar artilheiros');
  }
  assert.ok(
    matchPosts.some(
      (post) => post.text.includes(club.stadium) || post.mediaCard?.venue === club.stadium || post.text.includes(club.city),
    ) || matchPosts.some((post) => Boolean(post.mediaCard?.venue)),
  );
  const card = matchPosts.find((post) => post.mediaCard?.kind === 'match')?.mediaCard;
  assert.ok(card);
  assert.equal(card!.score, score);
  assert.ok(card!.homeClubId);
  assert.ok(card!.awayClubId);
  assert.ok(card!.venue);
  assert.ok(card!.motmName, 'o card da partida precisa citar o destaque real');
  assert.ok(
    club.players.some((player) => player.name === card!.motmName || player.shortName === card!.motmName),
    'o destaque da partida precisa ser um jogador do elenco, sem sufixo de posição',
  );
  assert.equal(
    /destaque/i.test(card!.factLine ?? ''),
    false,
    'a linha de fatos não pode repetir o destaque que já aparece no card',
  );
  if (rawScorers.length > 0 && userGoals > oppGoals) {
    const topCount = Math.max(...[...new Set(rawScorers)].map((name) => rawScorers.filter((item) => item === name).length));
    const topScorers = new Set(
      [...new Set(rawScorers)].filter((name) => rawScorers.filter((item) => item === name).length === topCount),
    );
    const featured = matchPosts.find((post) => post.authorType === 'jogador' && topScorers.has(post.authorName));
    assert.ok(featured, 'o artilheiro da partida precisa aparecer no post de destaque');
    assert.match(
      featured!.text,
      /Gol/,
      'o post do artilheiro precisa reconhecer o gol, não tratar a partida como se ele não tivesse marcado',
    );
    assert.match(
      featured!.mediaCard?.headline ?? '',
      /^GOL DE /,
      'o card do artilheiro precisa anunciar o gol',
    );
  }
  if (userGoals >= oppGoals) {
    assert.ok(matchPosts.some((post) => post.authorType === 'jogador' && post.authorPlayerId));
  }
  for (const post of matchPosts) {
    if (post.authorType === 'jogador') {
      assert.ok(club.players.some((p) => p.id === post.authorPlayerId));
      assert.ok(post.mediaCard?.playerId);
    }
  }
});

test('grouped scorer labels stay unique when the same player scores more than once', () => {
  assert.deepEqual(formatScorerList(['Ana Silva', 'Ana Silva', 'Bruno Costa']), [
    'Ana Silva (2)',
    'Bruno Costa',
  ]);
});
