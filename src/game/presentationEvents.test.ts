import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCareerFactPresentationEvent,
  buildPlayerFarewellEvent,
  buildTransferPresentationEvent,
  resolveEffectivePresentationTier,
  resolveValidShirtNumber,
} from './presentationEvents';
import {
  completePresentationEvent,
  deferPresentationEvent,
  enqueuePresentationEvent,
  normalizePresentationQueue,
  peekPresentationEvent,
} from './presentationQueue';

test('resolveValidShirtNumber never returns 0 and derives a positional default', () => {
  assert.equal(resolveValidShirtNumber(0, 'GK'), 1);
  assert.equal(resolveValidShirtNumber(-3, 'ST'), 9);
  assert.equal(resolveValidShirtNumber(10, 'AM'), 10);
  assert.equal(resolveValidShirtNumber(null, 'Zagueiro'), 4);
});

test('transfer presentation events use deterministic IDs and valid shirt numbers', () => {
  const event = buildTransferPresentationEvent({
    careerId: 'save-42',
    season: 2026,
    day: 12,
    clubId: 'clb-alviverde',
    playerId: 'p-9',
    payload: {
      playerName: 'Rafael Costa',
      playerPosition: 'ST',
      shirtNumber: 0,
      overall: 83,
      clubName: 'Alviverde',
      clubShortName: 'ALV',
      clubColors: { primary: '#0E3422', secondary: '#FFFFFF' },
      transferType: 'compra',
      transferFee: 12_000_000,
      contractYears: 3,
      coachName: 'Tite',
      presentationText: 'Reforço confirmado.',
    },
  });

  assert.equal(event.id, 'evt-transfer-2026-12-clb-alviverde-p-9');
  assert.equal(event.type, 'TransferCompleted');
  assert.equal(event.payload.shirtNumber, 9);
  assert.equal(event.priority, 'historic');
});

test('career fact events reject empty evidence and keep deterministic IDs', () => {
  assert.throws(() =>
    buildCareerFactPresentationEvent({
      type: 'PlayerDebut',
      factId: 'debut-1',
      careerId: 'save-42',
      season: 2026,
      day: 4,
      clubId: 'clb-alviverde',
      title: 'Estreia',
      context: 'Primeiro jogo',
      payload: { headline: 'Estreia', evidence: ['  '], consequence: 'Moral +1' },
    })
  );

  const event = buildCareerFactPresentationEvent({
    type: 'DecisiveGoal',
    factId: ' gol-88 ',
    careerId: 'save-42',
    season: 2026,
    day: 18,
    clubId: 'clb-alviverde',
    title: 'Gol decisivo',
    context: 'Clássico',
    payload: {
      headline: 'Gol no fim',
      evidence: ['  88º minuto  ', ''],
      consequence: 'Vitória por 1 a 0',
    },
  });

  assert.equal(event.id, 'evt-fact-DecisiveGoal-2026-18-clb-alviverde-gol-88');
  assert.deepEqual(event.payload.evidence, ['88º minuto']);
});

test('farewell events fill quote and clamp shirt numbers', () => {
  const event = buildPlayerFarewellEvent({
    careerId: 'save-42',
    season: 2026,
    day: 40,
    clubId: 'clb-alviverde',
    playerId: 'p-4',
    payload: {
      playerName: 'Bruno Lima',
      playerPosition: 'CB',
      shirtNumber: 0,
      overall: 78,
      clubName: 'Alviverde',
      clubShortName: 'ALV',
      clubColors: { primary: '#0E3422', secondary: '#FFFFFF' },
      loyalty: 88,
      identificationTier: 'idolo',
      appearances: 120,
      goals: 8,
      assists: 3,
      isYouthProspect: false,
      destinationClubName: 'Celeste',
      transferFee: 4_000_000,
      coachName: 'Tite',
    },
  });

  assert.equal(event.id, 'evt-farewell-2026-40-clb-alviverde-p-4');
  assert.equal(event.payload.shirtNumber, 4);
  assert.ok(event.payload.farewellQuote.length > 20);
  assert.equal(event.priority, 'historic');
});

test('presentation queue deduplicates, orders by priority, defers and completes', () => {
  const low = buildCareerFactPresentationEvent({
    type: 'RecordBroken',
    factId: 'rec-1',
    careerId: 'save-42',
    season: 2026,
    day: 9,
    clubId: 'clb-alviverde',
    title: 'Recorde',
    context: 'Temporada',
    priority: 'low',
    payload: { headline: 'Recorde', evidence: ['12 gols'], consequence: 'Histórico atualizado' },
  });
  const historic = buildTransferPresentationEvent({
    careerId: 'save-42',
    season: 2026,
    day: 10,
    clubId: 'clb-alviverde',
    playerId: 'star-1',
    payload: {
      playerName: 'Estrela',
      playerPosition: 'AM',
      shirtNumber: 10,
      overall: 86,
      clubName: 'Alviverde',
      clubShortName: 'ALV',
      clubColors: { primary: '#0E3422', secondary: '#FFFFFF' },
      transferType: 'compra',
      transferFee: 30_000_000,
      contractYears: 4,
      coachName: 'Tite',
      presentationText: 'Contratação histórica.',
    },
  });

  let state = enqueuePresentationEvent({}, low);
  state = enqueuePresentationEvent(state, historic);
  state = enqueuePresentationEvent(state, historic);
  assert.equal(state.pendingPresentationEvents?.length, 2);
  assert.equal(peekPresentationEvent(state)?.id, historic.id);

  state = deferPresentationEvent(state, historic.id);
  assert.equal(peekPresentationEvent(state)?.id, low.id);

  state = completePresentationEvent(state, low.id);
  assert.equal(peekPresentationEvent(state)?.id, historic.id);
  state = completePresentationEvent(state, historic.id);
  assert.equal(peekPresentationEvent(state), null);

  const replay = enqueuePresentationEvent(state, historic);
  assert.equal(replay.pendingPresentationEvents?.length ?? 0, 0);

  const normalized = normalizePresentationQueue({
    pendingPresentationEvents: [low, low, historic],
    completedPresentationEventIds: [low.id],
  });
  assert.equal(normalized.pendingPresentationEvents?.length, 1);
  assert.equal(normalized.pendingPresentationEvents?.[0]?.id, historic.id);
});

test('economy mode and reduceMotion force the basic presentation tier', () => {
  assert.equal(resolveEffectivePresentationTier({ tier: 'showcase' }, { economyMode: true }), 'basic');
  assert.equal(resolveEffectivePresentationTier({ tier: 'animated' }, { reduceMotion: true }), 'basic');
  assert.equal(resolveEffectivePresentationTier({ tier: 'showcase' }, {}), 'showcase');
});
