import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewGameState } from './worldGenerator';
import {
  acceptIncomingTransferOffer,
  counterIncomingTransferOffer,
  expireStaleIncomingOffers,
  formatCareerIsoDate,
  generateIncomingTransferOffers,
  getCurrentCareerIsoDate,
  rejectIncomingTransferOffer,
} from './marketDealsEngine';
import type { GameState, IncomingTransferOffer } from './types';

const TEST_COACH = {
  name: 'Treinador Mercado Vivo',
  nationality: 'Brasil',
  philosophy: 'equilibrado' as const,
};

function createOpenWindowState(day = 10): GameState {
  const base = createNewGameState({
    userClubId: 'clb-rubro',
    leagueId: 'br-serie-a-2026',
    coach: TEST_COACH,
    seed: 202677,
  });

  // Garante compradores da IA com caixa saudável para testar múltiplos cenários deterministicamente
  const boostedClubs = base.clubs.map((club) =>
    club.id === base.userClubId
      ? club
      : {
          ...club,
          budget: Math.max(club.budget, 45_000_000),
        }
  );

  return {
    ...base,
    currentDay: day,
    clubs: boostedClubs,
    incomingTransferOffers: [],
  };
}

function makeManualOffer(
  state: GameState,
  overrides: Partial<IncomingTransferOffer> = {}
): IncomingTransferOffer {
  const userClub = state.clubs.find((c) => c.id === state.userClubId)!;
  const buyerClub = state.clubs.find((c) => c.id !== state.userClubId)!;
  const player =
    userClub.players.find((p) => p.position !== 'GK' && userClub.startingIds.includes(p.id)) ??
    userClub.players.find((p) => p.position !== 'GK')!;

  const createdDate = getCurrentCareerIsoDate(state);
  const expiresDate = formatCareerIsoDate(state.currentDay + 6, state.seasonYear);
  const marketValuation = Math.max(2_000_000, player.marketValue);

  return {
    id: `offer-manual-${player.id}-${buyerClub.id}`,
    playerId: player.id,
    playerName: player.name,
    playerPosition: player.position,
    playerOverall: player.overall,
    playerAge: player.age,
    buyerClubId: buyerClub.id,
    buyerClubName: buyerClub.name,
    buyerClubShortName: buyerClub.shortName,
    buyerClubCountry: buyerClub.country,
    buyerReputation: buyerClub.reputation,
    feeOffer: marketValuation,
    marketValuation,
    maxBuyerBudget: Math.round(marketValuation * 1.3),
    createdDate,
    expiresDate,
    status: 'pending',
    urgency: 'normal',
    reason: 'Clube interessado busca reforço imediato para o setor e formalizou proposta oficial.',
    counterRounds: 0,
    isArchRival: false,
    ...overrides,
  };
}

test('Gera propostas reais na janela aberta e bloqueia geração na janela fechada', () => {
  const openState = createOpenWindowState(12);
  const userClub = openState.clubs.find((c) => c.id === openState.userClubId)!;
  const listedPlayer = userClub.players.find((p) => p.position !== 'GK')!;

  const stateWithListed: GameState = {
    ...openState,
    clubs: openState.clubs.map((c) =>
      c.id === userClub.id
        ? {
            ...c,
            players: c.players.map((p) =>
              p.id === listedPlayer.id ? { ...p, transferListed: true, status: 'transfer_listed' } : p
            ),
          }
        : c
    ),
  };

  const afterOpen = generateIncomingTransferOffers(stateWithListed, () => 0.15);
  const offers = afterOpen.incomingTransferOffers ?? [];
  assert.equal(offers.length, 1, 'Deve gerar uma proposta oficial com a janela aberta');

  const offer = offers[0];
  assert.equal(offer.status, 'pending');
  assert.equal(offer.playerId, listedPlayer.id, 'Atleta listado para transferência deve ter prioridade');
  assert.ok(offer.feeOffer > 0);
  assert.ok(offer.maxBuyerBudget >= offer.feeOffer);
  assert.match(offer.createdDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(offer.expiresDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(offer.expiresDate >= offer.createdDate);
  assert.ok(!offer.reason.includes(' & '), 'Narrativa não pode conter " & "');
  assert.ok(!/\b(scouting|shortlist)\b/i.test(offer.reason), 'Narrativa não pode conter termos em inglês');

  const buyerClub = afterOpen.clubs.find((c) => c.id === offer.buyerClubId)!;
  assert.ok(
    offer.maxBuyerBudget <= buyerClub.budget,
    'Teto oculto do comprador nunca pode superar o caixa do clube comprador'
  );
  assert.ok(
    afterOpen.news.some((n) => n.id.includes(offer.id) && n.category === 'transferencias'),
    'Chegada de proposta oficial deve publicar notícia em state.news'
  );

  // Janela fechada (Dia 80, entre janela 1 [1..65] e janela 2 [110..145])
  const closedState = createOpenWindowState(80);
  const afterClosed = generateIncomingTransferOffers(closedState, () => 0.1);
  assert.equal(
    (afterClosed.incomingTransferOffers ?? []).length,
    0,
    'Janela fechada nunca deve gerar novas propostas'
  );
});

test('Respeita o teto máximo de 3 propostas pendentes simultâneas e evita duplicatas comprador+jogador', () => {
  let state = createOpenWindowState(15);
  let seq = 0;
  const steppingRng = () => {
    seq += 1;
    return ((seq * 17) % 50) / 100; // sempre entre 0.00 e 0.49
  };

  for (let i = 0; i < 8; i += 1) {
    state = generateIncomingTransferOffers(state, steppingRng);
  }

  const activeOffers = (state.incomingTransferOffers ?? []).filter(
    (o) => o.status === 'pending' || o.status === 'countered'
  );
  assert.equal(activeOffers.length, 3, 'Limite máximo simultâneo deve ser exatamente 3 propostas pendentes');

  const pairKeys = new Set(activeOffers.map((o) => `${o.buyerClubId}:${o.playerId}`));
  assert.equal(pairKeys.size, activeOffers.length, 'Nunca pode existir 2 ofertas do mesmo comprador pelo mesmo atleta');

  // Elenco com <= 18 jogadores não recebe novas propostas
  const userClub = state.clubs.find((c) => c.id === state.userClubId)!;
  const thinSquadState: GameState = {
    ...createOpenWindowState(15),
    clubs: state.clubs.map((c) =>
      c.id === userClub.id ? { ...c, players: c.players.slice(0, 18) } : c
    ),
  };
  const afterThin = generateIncomingTransferOffers(thinSquadState, () => 0.1);
  assert.equal(
    (afterThin.incomingTransferOffers ?? []).length,
    0,
    'Não deve gerar propostas quando o elenco do usuário tem <= 18 atletas'
  );
});

test('Aceitar proposta transfere atleta, repara escalação, credita caixa, registra livro razão e encerra ofertas concorrentes', () => {
  const base = createOpenWindowState(20);
  const userClub = base.clubs.find((c) => c.id === base.userClubId)!;
  const buyers = base.clubs.filter((c) => c.id !== base.userClubId);
  const buyerA = buyers[0];
  const buyerB = buyers[1];
  const starterPlayer = userClub.players.find(
    (p) => p.position !== 'GK' && userClub.startingIds.includes(p.id)
  )!;
  const otherPlayer = userClub.players.find(
    (p) => p.position !== 'GK' && p.id !== starterPlayer.id
  )!;

  const offerPrimary = makeManualOffer(base, {
    id: 'offer-accept-primary',
    playerId: starterPlayer.id,
    playerName: starterPlayer.name,
    playerPosition: starterPlayer.position,
    playerOverall: starterPlayer.overall,
    playerAge: starterPlayer.age,
    buyerClubId: buyerA.id,
    buyerClubName: buyerA.name,
    buyerClubShortName: buyerA.shortName,
    feeOffer: 12_500_000,
    marketValuation: 10_000_000,
    maxBuyerBudget: 14_000_000,
  });

  const offerCompeting = makeManualOffer(base, {
    id: 'offer-accept-competing',
    playerId: starterPlayer.id,
    playerName: starterPlayer.name,
    playerPosition: starterPlayer.position,
    playerOverall: starterPlayer.overall,
    playerAge: starterPlayer.age,
    buyerClubId: buyerB.id,
    buyerClubName: buyerB.name,
    buyerClubShortName: buyerB.shortName,
    feeOffer: 11_000_000,
    marketValuation: 10_000_000,
    maxBuyerBudget: 12_000_000,
  });

  const offerOtherPlayer = makeManualOffer(base, {
    id: 'offer-other-player',
    playerId: otherPlayer.id,
    playerName: otherPlayer.name,
    playerPosition: otherPlayer.position,
    playerOverall: otherPlayer.overall,
    playerAge: otherPlayer.age,
    buyerClubId: buyerB.id,
    buyerClubName: buyerB.name,
    buyerClubShortName: buyerB.shortName,
    feeOffer: 6_000_000,
    marketValuation: 5_500_000,
    maxBuyerBudget: 7_500_000,
  });

  const seeded: GameState = {
    ...base,
    incomingTransferOffers: [offerPrimary, offerCompeting, offerOtherPlayer],
  };

  const userCashBefore = userClub.budget;
  const buyerCashBefore = buyerA.budget;
  const res = acceptIncomingTransferOffer(seeded, offerPrimary.id);

  assert.equal(res.ok, true, res.message);

  const nextUserClub = res.state.clubs.find((c) => c.id === userClub.id)!;
  const nextBuyerClub = res.state.clubs.find((c) => c.id === buyerA.id)!;

  assert.equal(
    nextUserClub.players.some((p) => p.id === starterPlayer.id),
    false,
    'Atleta vendido deve sair do elenco do usuário'
  );
  assert.equal(
    nextBuyerClub.players.some((p) => p.id === starterPlayer.id),
    true,
    'Atleta vendido deve integrar o elenco do comprador'
  );
  assert.equal(
    nextUserClub.startingIds.includes(starterPlayer.id),
    false,
    'Atleta vendido deve ser removido dos titulares'
  );
  assert.equal(
    nextUserClub.startingIds.length,
    11,
    'Escalação titular deve permanecer completa com 11 atletas'
  );
  assert.equal(nextUserClub.budget, userCashBefore + 12_500_000, 'Caixa do usuário deve subir pelo valor da oferta');
  assert.equal(
    nextBuyerClub.budget,
    Math.max(0, buyerCashBefore - 12_500_000),
    'Caixa do comprador deve ser debitado com piso seguro'
  );

  const ledgerEntry = res.state.finances.find((f) => f.sourceRef === `incoming-offer:${offerPrimary.id}`);
  assert.ok(ledgerEntry, 'Livro razão financeiro deve registrar a entrada da venda');
  assert.equal(ledgerEntry.amount, 12_500_000);
  assert.equal(ledgerEntry.category, 'transferencia');
  assert.equal(ledgerEntry.clubId, userClub.id);

  const updatedPrimary = res.state.incomingTransferOffers?.find((o) => o.id === offerPrimary.id);
  const updatedCompeting = res.state.incomingTransferOffers?.find((o) => o.id === offerCompeting.id);
  const updatedOther = res.state.incomingTransferOffers?.find((o) => o.id === offerOtherPlayer.id);
  assert.equal(updatedPrimary?.status, 'accepted');
  assert.equal(updatedCompeting?.status, 'withdrawn', 'Outras ofertas pelo mesmo atleta devem ser encerradas');
  assert.equal(updatedOther?.status, 'pending', 'Oferta por outro atleta deve continuar pendente');

  assert.ok(
    res.state.news.some((n) => n.id === `news-incoming-accepted-${offerPrimary.id}`),
    'Venda aceita deve gerar notícia editorial'
  );

  // Proteção: impede venda do único goleiro
  const soleGk = nextUserClub.players.find((p) => p.position === 'GK')!;
  const oneGkState: GameState = {
    ...res.state,
    clubs: res.state.clubs.map((c) =>
      c.id === userClub.id
        ? { ...c, players: c.players.filter((p) => p.position !== 'GK' || p.id === soleGk.id) }
        : c
    ),
    incomingTransferOffers: [
      makeManualOffer(res.state, {
        id: 'offer-sole-gk',
        playerId: soleGk.id,
        playerName: soleGk.name,
        playerPosition: 'GK',
      }),
    ],
  };
  const blockedGk = acceptIncomingTransferOffer(oneGkState, 'offer-sole-gk');
  assert.equal(blockedGk.ok, false, 'Não pode permitir venda do único goleiro do elenco');
});

test('Recusar proposta aplica reação distinta para arquirrival/baixa versus oferta irrecusável de clube maior', () => {
  const base = createOpenWindowState(22);
  const userClub = base.clubs.find((c) => c.id === base.userClubId)!;
  const targetA = userClub.players.find((p) => p.position !== 'GK')!;
  const targetB = userClub.players.find((p) => p.position !== 'GK' && p.id !== targetA.id)!;

  // Normaliza moral inicial para 70 para medir deltas exatos
  const normalizedBase: GameState = {
    ...base,
    supporterConfidence: 60,
    boardConfidence: 65,
    clubs: base.clubs.map((c) =>
      c.id === userClub.id
        ? {
            ...c,
            players: c.players.map((p) =>
              p.id === targetA.id || p.id === targetB.id ? { ...p, morale: 70 } : p
            ),
          }
        : c
    ),
  };

  // Caso 1: Arquirrival / proposta baixa -> +2 moral e +2 torcida
  const rivalOffer = makeManualOffer(normalizedBase, {
    id: 'offer-reject-rival',
    playerId: targetA.id,
    playerName: targetA.name,
    feeOffer: 4_000_000,
    marketValuation: 6_000_000,
    buyerReputation: userClub.reputation,
    urgency: 'normal',
    isArchRival: true,
  });

  const rivalRes = rejectIncomingTransferOffer(
    { ...normalizedBase, incomingTransferOffers: [rivalOffer] },
    rivalOffer.id
  );
  assert.equal(rivalRes.ok, true);
  const afterRivalOffer = rivalRes.state.incomingTransferOffers?.find((o) => o.id === rivalOffer.id);
  assert.equal(afterRivalOffer?.status, 'rejected');
  const targetAAfter = rivalRes.state.clubs
    .find((c) => c.id === userClub.id)!
    .players.find((p) => p.id === targetA.id)!;
  assert.equal(targetAAfter.morale, 72, 'Recusar arquirrival/oferta baixa deve dar +2 de moral');
  assert.equal(rivalRes.state.supporterConfidence, 62, 'Recusar arquirrival deve elevar apoio da torcida (+2)');

  // Caso 2: Oferta irrecusável de clube bem maior -> queda de moral (-4 a -8) e nota narrativa
  const giantOffer = makeManualOffer(normalizedBase, {
    id: 'offer-reject-giant',
    playerId: targetB.id,
    playerName: targetB.name,
    feeOffer: 28_000_000,
    marketValuation: 18_000_000,
    buyerReputation: userClub.reputation + 14,
    urgency: 'irrefusable',
    isArchRival: false,
  });

  const giantRes = rejectIncomingTransferOffer(
    { ...normalizedBase, incomingTransferOffers: [giantOffer] },
    giantOffer.id
  );
  assert.equal(giantRes.ok, true);
  const afterGiantOffer = giantRes.state.incomingTransferOffers?.find((o) => o.id === giantOffer.id);
  assert.equal(afterGiantOffer?.status, 'rejected');
  assert.equal(
    afterGiantOffer?.buyerResponseNote,
    'Jogador lamentou a recusa, mas segue integrado ao grupo.'
  );
  const targetBAfter = giantRes.state.clubs
    .find((c) => c.id === userClub.id)!
    .players.find((p) => p.id === targetB.id)!;
  assert.ok(
    targetBAfter.morale <= 66 && targetBAfter.morale >= 62,
    `Moral deve cair entre 4 e 8 pontos, obtido ${targetBAfter.morale}`
  );
  assert.ok(
    giantRes.state.boardConfidence < normalizedBase.boardConfidence,
    'Recusar proposta irrecusável deve gerar leve pressão da diretoria'
  );
});

test('Contraproposta cobre os 3 desfechos (accepted_by_buyer, improved_offer e withdrawn) e limite de 2 rodadas', () => {
  const base = createOpenWindowState(25);
  const baseOffer = makeManualOffer(base, {
    id: 'offer-counter-test',
    feeOffer: 10_000_000,
    marketValuation: 10_000_000,
    maxBuyerBudget: 12_000_000,
    counterRounds: 0,
  });

  // Validação: pedida <= feeOffer falha
  const invalidCounter = counterIncomingTransferOffer(
    { ...base, incomingTransferOffers: [baseOffer] },
    baseOffer.id,
    10_000_000
  );
  assert.equal(invalidCounter.ok, false);

  // Cenário 1: requestedFee <= maxBuyerBudget -> accepted_by_buyer (fica pending para clique final)
  const acceptedCounter = counterIncomingTransferOffer(
    { ...base, incomingTransferOffers: [baseOffer] },
    baseOffer.id,
    11_500_000
  );
  assert.equal(acceptedCounter.ok, true);
  assert.equal(acceptedCounter.outcome, 'accepted_by_buyer');
  const offerAcceptedByBuyer = acceptedCounter.state.incomingTransferOffers![0];
  assert.equal(offerAcceptedByBuyer.feeOffer, 11_500_000);
  assert.equal(offerAcceptedByBuyer.status, 'pending', 'Não deve vender sem clique final do treinador');
  assert.equal(offerAcceptedByBuyer.urgency, 'urgent');
  assert.equal(offerAcceptedByBuyer.counterRounds, 1);
  assert.ok(offerAcceptedByBuyer.buyerResponseNote?.includes('Confirme'));

  // Cenário 2: maxBuyerBudget < requestedFee <= maxBuyerBudget * 1.15 -> improved_offer (meio do caminho)
  const improvedCounter = counterIncomingTransferOffer(
    { ...base, incomingTransferOffers: [baseOffer] },
    baseOffer.id,
    13_200_000 // <= 13_800_000 (12M * 1.15)
  );
  assert.equal(improvedCounter.ok, true);
  assert.equal(improvedCounter.outcome, 'improved_offer');
  const offerImproved = improvedCounter.state.incomingTransferOffers![0];
  assert.equal(offerImproved.feeOffer, 11_000_000, 'Comprador deve subir para o ponto médio (10M + 12M) / 2');
  assert.equal(offerImproved.status, 'countered');
  assert.equal(offerImproved.counterRounds, 1);

  // 2ª rodada ainda é permitida, mas a 3ª rodada deve ser bloqueada
  const round2 = counterIncomingTransferOffer(improvedCounter.state, baseOffer.id, 12_000_000);
  assert.equal(round2.ok, true);
  assert.equal(round2.outcome, 'accepted_by_buyer');
  assert.equal(round2.state.incomingTransferOffers![0].counterRounds, 2);

  const round3Blocked = counterIncomingTransferOffer(round2.state, baseOffer.id, 12_500_000);
  assert.equal(round3Blocked.ok, false, 'Não pode permitir mais de 2 rodadas de contraproposta');

  // Cenário 3: requestedFee > maxBuyerBudget * 1.15 -> withdrawn
  const withdrawnCounter = counterIncomingTransferOffer(
    { ...base, incomingTransferOffers: [baseOffer] },
    baseOffer.id,
    15_000_000 // > 13_800_000
  );
  assert.equal(withdrawnCounter.ok, true);
  assert.equal(withdrawnCounter.outcome, 'withdrawn');
  const offerWithdrawn = withdrawnCounter.state.incomingTransferOffers![0];
  assert.equal(offerWithdrawn.status, 'withdrawn');
  assert.equal(offerWithdrawn.counterRounds, 1);
  assert.ok(offerWithdrawn.buyerResponseNote?.includes('teto financeiro'));
  assert.ok(
    withdrawnCounter.state.news.some((n) => n.id.includes(`news-incoming-withdrawn-${baseOffer.id}`)),
    'Desistência do comprador deve registrar notícia editorial'
  );
});

test('expireStaleIncomingOffers expira automaticamente propostas vencidas por data, janela fechada ou saída do atleta', () => {
  const base = createOpenWindowState(20);
  const expiredByDateOffer = makeManualOffer(base, {
    id: 'offer-stale-date',
    createdDate: formatCareerIsoDate(12, base.seasonYear),
    expiresDate: formatCareerIsoDate(18, base.seasonYear),
    status: 'pending',
  });
  const activeOffer = makeManualOffer(base, {
    id: 'offer-still-valid',
    createdDate: formatCareerIsoDate(19, base.seasonYear),
    expiresDate: formatCareerIsoDate(25, base.seasonYear),
    status: 'countered',
  });
  const alreadyAccepted = makeManualOffer(base, {
    id: 'offer-already-accepted',
    createdDate: formatCareerIsoDate(10, base.seasonYear),
    expiresDate: formatCareerIsoDate(15, base.seasonYear),
    status: 'accepted',
  });

  const seeded: GameState = {
    ...base,
    incomingTransferOffers: [expiredByDateOffer, activeOffer, alreadyAccepted],
  };

  const afterDay20 = expireStaleIncomingOffers(seeded);
  assert.equal(
    afterDay20.incomingTransferOffers?.find((o) => o.id === 'offer-stale-date')?.status,
    'expired',
    'Oferta com expiresDate < data atual deve expirar'
  );
  assert.equal(
    afterDay20.incomingTransferOffers?.find((o) => o.id === 'offer-still-valid')?.status,
    'countered',
    'Oferta ainda dentro do prazo deve permanecer ativa'
  );
  assert.equal(
    afterDay20.incomingTransferOffers?.find((o) => o.id === 'offer-already-accepted')?.status,
    'accepted',
    'Oferta já aceita não deve mudar para expired'
  );

  // Avança para além do prazo da segunda oferta (Dia 26)
  const afterDay26 = expireStaleIncomingOffers({
    ...afterDay20,
    currentDay: 26,
  });
  assert.equal(
    afterDay26.incomingTransferOffers?.find((o) => o.id === 'offer-still-valid')?.status,
    'expired',
    'Oferta countered vencida por data também deve expirar'
  );

  // Se a janela fecha no Dia 70, qualquer oferta ainda aberta também expira
  const closedWindowExpiry = expireStaleIncomingOffers({
    ...seeded,
    currentDay: 70,
    incomingTransferOffers: [
      makeManualOffer({ ...seeded, currentDay: 70 }, {
        id: 'offer-window-closed',
        expiresDate: formatCareerIsoDate(75, seeded.seasonYear),
        status: 'pending',
      }),
    ],
  });
  assert.equal(
    closedWindowExpiry.incomingTransferOffers?.[0]?.status,
    'expired',
    'Fechamento da janela deve expirar propostas pendentes'
  );
});
