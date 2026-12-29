import assert from 'node:assert/strict';
import test from 'node:test';
import { createPerformanceMonitor } from '../../canvas';
import { CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../../data/seed/clubs';
import { FORMATION_PITCH_COORDS, buildPresetCustomSlots } from '../../sim/match/ratings';
import { resolveMatchPlaybackConfig } from '../deepSystems';
import {
  advanceLiveMatchMinutes,
  applyLiveSubstitution,
  createLiveMatchState,
  simulateFirstHalf,
  simulateSecondHalf,
  type LiveHalftimeSnapshot,
} from '../matchEngine';
import type { GameSettings, MatchEvent, MatchFixture } from '../types';
import { createNewGameState } from '../worldGenerator';
import {
  DURACAO_GOL_MS,
  MONITOR_DO_CAMPO,
  amostrarQuadro,
  calcularEnquadramento,
  calcularPosicaoAoVivo,
  corDoFolego,
  criarReproducao,
  distanciaDeCor,
  encontrarAtletaNoPonto,
  espessuraDoRastro,
  faixaDeDesgaste,
  guardarEstado,
  montarCenaDoCampo,
  montarRoteiro,
  projetarNoCampo,
  resolverPosicoesBase,
  resolverRitmo,
  resolverUniformes,
  telaParaCampo,
  type AtletaEmCampo,
  type CenaDoCampo,
  type Ponto,
} from './cenaDoCampo';
import {
  alinharEventoAoLance,
  atualizarPassoDoCampo,
  escolherLanceDoPasso,
  identificarPasso,
  registrarLanceDoCampo,
  resolverAvisoDoPasso,
  type DesfechoDoMinuto,
  type LanceDoCampo,
  type LanceExibido,
  type TipoLanceDoCampo,
} from './lancesDoCampo';
import { resolveMatchVisualSettings } from './matchVisualSettings';

const estado = createNewGameState({
  userClubId: CLUB_TEMPLATES[0].id,
  leagueId: LEAGUE_TEMPLATES[0].id,
  seed: 202612,
  coach: { name: 'Teste Técnico', nationality: 'Brasil', philosophy: 'equilibrado', outfit: 'agasalho' },
});
const casa = estado.clubs.find((c) => c.id === estado.userClubId)!;
const fora = estado.clubs.find((c) => c.id !== estado.userClubId)!;
const jogo: MatchFixture = {
  id: 'teste-campo',
  round: 1,
  day: 12,
  homeClubId: casa.id,
  awayClubId: fora.id,
  played: false,
  homeGoals: null,
  awayGoals: null,
  events: [],
  stats: null,
};

const visual = resolveMatchVisualSettings('broadcast');
const reduzido = resolveMatchVisualSettings('broadcast', { reduceMotion: true });

const lance = (minute: number, tipo: TipoLanceDoCampo, extra: Partial<LanceDoCampo> = {}): LanceDoCampo => ({
  minute,
  tipo,
  clubId: 'h',
  origem: { x: 70, y: 40 },
  destino: { x: 97, y: 50 },
  ...extra,
});

const fonte = (lancesDoCampo: LanceDoCampo[] | undefined, events: MatchEvent[] = []) => ({
  fixture: { id: 'f1' },
  seed: 7,
  homeClub: { id: 'h' },
  awayClub: { id: 'a' },
  lancesDoCampo,
  events,
  ballX: 60,
  ballY: 50,
  ballOriginX: 40,
  ballOriginY: 50,
  lastPlayType: 'pass' as const,
  ballOwnerClubId: 'h',
});

const semRegistro = (s: LiveHalftimeSnapshot) => {
  const { lancesDoCampo: _ignorado, ...resto } = s;
  return resto;
};

test('o registro acompanha chutes, gols e coordenadas do motor', () => {
  let gols = 0;
  for (let seed = 100; seed < 106; seed++) {
    let s = createLiveMatchState(jogo, casa, fora, casa.id, seed);
    assert.deepEqual(s.lancesDoCampo, []);
    for (let m = 2; m <= 90; m += 2) {
      const anterior = s;
      s = advanceLiveMatchMinutes(s, m);
      assert.equal(anterior.lancesDoCampo!.length, m - 2, 'o clone não altera o snapshot anterior');
      const ultimo = s.lancesDoCampo![m - 1];
      assert.equal(ultimo.tipo, s.lastPlayType);
      assert.equal(ultimo.clubId, s.ballOwnerClubId);
      assert.deepEqual(ultimo.origem, { x: s.ballOriginX, y: s.ballOriginY });
      assert.deepEqual(ultimo.destino, { x: s.ballX, y: s.ballY });
    }
    const lances = s.lancesDoCampo!;
    assert.equal(lances.length, 90);
    assert.equal(lances.filter((l) => l.finalizadorId).length, s.homeShots + s.awayShots);
    assert.equal(lances.filter((l) => l.xg !== undefined).length, s.homeShots + s.awayShots);
    const marcados = (id: string) => lances.filter((l) => l.tipo === 'goal' && l.clubId === id);
    assert.equal(marcados(casa.id).length, s.homeGoals);
    assert.equal(marcados(fora.id).length, s.awayGoals);
    assert.deepEqual(marcados(casa.id).map((l) => l.finalizadorId), s.homeGoalScorers);
    assert.equal(lances.filter((l) => l.faltaClubId).length, s.homeFouls + s.awayFouls);
    gols += s.homeGoals + s.awayGoals;
  }
  assert.ok(gols > 0);
});

test('o registro não altera o resultado da simulação', () => {
  const meio = advanceLiveMatchMinutes(createLiveMatchState(jogo, casa, fora, casa.id, 321), 40);
  const com = advanceLiveMatchMinutes(meio, 90);
  const sem = advanceLiveMatchMinutes(semRegistro(meio), 90);
  assert.deepEqual(semRegistro(com), semRegistro(sem));
  assert.deepEqual(sem.lancesDoCampo, com.lancesDoCampo!.slice(40));

  const intervalo = simulateFirstHalf(jogo, casa, fora, casa.id, 55);
  assert.equal(intervalo.lancesDoCampo!.length, 45);
  assert.deepEqual(simulateSecondHalf(intervalo, {}), simulateSecondHalf(semRegistro(simulateFirstHalf(jogo, casa, fora, casa.id, 55)), {}));
  assert.equal(intervalo.lancesDoCampo!.length, 45);
});

test('participantes do chute só entram quando o motor conta o chute', () => {
  const base: DesfechoDoMinuto = {
    attackingSide: 'away', isCounterAttack: true, isTurnover: true, hasShot: false, xG: 0.3,
    isPenalty: false, foulSide: 'home', shooter: { id: 'faltoso' }, assister: { id: 'x' }, goalkeeper: { id: 'g' },
  };
  const bola = { tipo: 'foul' as const, origemX: 1, origemY: 2, destinoX: 3, destinoY: 4 };
  assert.deepEqual(registrarLanceDoCampo(5, base, bola, 'h', 'a'), {
    minute: 5, tipo: 'foul', clubId: 'a', origem: { x: 1, y: 2 }, destino: { x: 3, y: 4 },
    contraAtaque: true, perdaDeBola: true, faltaClubId: 'h',
  });
  const chute = registrarLanceDoCampo(6, { ...base, hasShot: true, isPenalty: true }, bola, 'h', 'a');
  assert.deepEqual([chute.finalizadorId, chute.assistenteId, chute.goleiroId, chute.xg, chute.penalti], ['faltoso', 'x', 'g', 0.3, true]);
});

test('escolha do lance segue a prioridade e desempata pelo mais recente', () => {
  assert.equal(escolherLanceDoPasso(fonte([lance(1, 'goal'), lance(2, 'pass')]), 0, 2)?.minute, 1);
  const ordem: TipoLanceDoCampo[] = ['goal', 'save', 'shot', 'corner', 'foul', 'pass'];
  for (let i = 0; i < ordem.length - 1; i++) {
    const f = fonte([lance(1, ordem[i]), lance(2, ordem[i + 1])]);
    assert.equal(escolherLanceDoPasso(f, 0, 2)?.tipo, ordem[i]);
  }
  assert.equal(escolherLanceDoPasso(fonte([lance(1, 'shot'), lance(2, 'shot')]), 0, 2)?.minute, 2);
  assert.equal(escolherLanceDoPasso(fonte([lance(1, 'goal'), lance(2, 'pass')]), 1, 2)?.tipo, 'pass');
});

test('sem registro, o lance vem dos campos antigos do snapshot', () => {
  const l = escolherLanceDoPasso(fonte(undefined), 9, 10)!;
  assert.deepEqual([l.minute, l.tipo, l.origem, l.destino], [10, 'pass', { x: 40, y: 50 }, { x: 60, y: 50 }]);
  assert.equal(escolherLanceDoPasso({ ...fonte(undefined), ballOriginX: undefined }, 9, 10)?.origem, undefined);
  assert.equal(escolherLanceDoPasso({ ...fonte(undefined), ballX: undefined }, 9, 10), null);
  assert.equal(escolherLanceDoPasso(fonte([]), -1, 0), null);
});

test('o passo é estável no mesmo minuto e muda com partida, semente ou minuto', () => {
  const f = fonte([lance(1, 'goal'), lance(2, 'pass')]);
  const p0 = atualizarPassoDoCampo(null, fonte([]), 0);
  assert.equal(p0.avancou, false);
  const p1 = atualizarPassoDoCampo(p0, f, 2);
  assert.equal(p1.avancou, true);
  assert.equal(p1.lance?.tipo, 'goal');
  assert.equal(atualizarPassoDoCampo(p1, { ...f }, 2), p1);
  assert.equal(atualizarPassoDoCampo(p1, { ...f, seed: 8 }, 4).avancou, false);
  assert.notEqual(identificarPasso(f, 2), identificarPasso({ ...f, fixture: { id: 'f2' } }, 2));
});

test('rótulo e faixa de gol acompanham um gol no primeiro minuto do passo', () => {
  const gol: MatchEvent = { minute: 11, type: 'goal', clubId: 'h', playerName: 'A', text: 'Gol' };
  const cartao: MatchEvent = { minute: 12, type: 'yellow', clubId: 'a', playerName: 'B', text: 'Amarelo' };
  const lances = [lance(11, 'goal'), lance(12, 'foul')];
  const p0 = atualizarPassoDoCampo(null, fonte([]), 10);

  for (const eventos of [[gol], [gol, cartao]]) {
    const passo = atualizarPassoDoCampo(p0, fonte(lances, eventos), 12);
    const evento = alinharEventoAoLance(passo, eventos, eventos[eventos.length - 1]);
    assert.equal(evento, gol);
    assert.equal(resolverAvisoDoPasso(evento, passo)?.kind, 'goal');
  }

  const passo = atualizarPassoDoCampo(p0, fonte(lances, [gol]), 12);
  const grito: MatchEvent = { minute: 12, type: 'chance', clubId: 'h', playerName: 'Instrução: Pressão', text: 'Pressão' };
  const depois = alinharEventoAoLance(passo, [gol, grito], grito);
  assert.equal(depois, grito);
  assert.equal(resolverAvisoDoPasso(depois, passo)?.kind, 'shout');

  const antigo: MatchEvent = { ...gol, minute: 5 };
  const seguinte = atualizarPassoDoCampo(p0, fonte([lance(11, 'pass'), lance(12, 'pass')], [antigo]), 12);
  assert.equal(resolverAvisoDoPasso(alinharEventoAoLance(seguinte, [antigo], antigo), seguinte), null);
});

test('projeção e enquadramento preservam a proporção e centralizam', () => {
  assert.deepEqual(projetarNoCampo({ x: 0, y: 0 }), { x: 24, y: 24 });
  assert.deepEqual(projetarNoCampo({ x: 100, y: 100 }), { x: 736, y: 416 });
  const e = calcularEnquadramento(1000, 220);
  assert.deepEqual(e, { escala: 0.5, deslocX: 310, deslocY: 0 });
  assert.deepEqual(telaParaCampo({ x: 500, y: 110 }, e), { x: 380, y: 220 });
  assert.equal(faixaDeDesgaste(29), 20);
  assert.equal(faixaDeDesgaste(30), 30);
  assert.deepEqual([70, 69, 52, 51].map(corDoFolego), ['#4ADE80', '#FFC53D', '#FFC53D', '#EF4444']);
});

test('posições respeitam customSlots, largura e linha defensiva', () => {
  const custom = buildPresetCustomSlots('4-3-3').map((s) => ({ ...s, x: s.x + 20 }));
  const clube = { formation: '4-3-3' as const, customSlots: custom };
  assert.equal(resolverPosicoesBase({ formation: '4-3-3' }, clube), custom);
  assert.equal(resolverPosicoesBase({ formation: '4-4-2' }, clube), FORMATION_PITCH_COORDS['4-4-2']);
  assert.equal(resolverPosicoesBase({ formation: '4-3-3', customSlots: null }, clube), FORMATION_PITCH_COORDS['4-3-3']);
  assert.equal(resolverPosicoesBase({ formation: '4-4-2', customSlots: custom }, clube), custom);
  assert.equal(resolverPosicoesBase({ customSlots: custom.slice(0, 5) }, clube), FORMATION_PITCH_COORDS['4-3-3']);

  const c = { indice: 3, mandante: true, comBola: true, bola: { x: 50, y: 50 }, minuto: 10 };
  const base = { x: 300, y: 120 };
  const normal = calcularPosicaoAoVivo(base, c);
  assert.ok(calcularPosicaoAoVivo(base, { ...c, linhaDefensiva: 'alta' }).x > normal.x);
  assert.ok(calcularPosicaoAoVivo(base, { ...c, linhaDefensiva: 'baixa' }).x < normal.x);
  assert.ok(calcularPosicaoAoVivo(base, { ...c, largura: 'aberta' }).y < normal.y);
  assert.ok(calcularPosicaoAoVivo(base, { ...c, largura: 'fechada' }).y > normal.y);
  assert.ok(Math.abs(calcularPosicaoAoVivo(base, { ...c, mandante: false }).x - (760 - normal.x)) <= 26);
});

test('a cena omite expulsos e preserva número, fôlego e cartão', () => {
  const s = createLiveMatchState(jogo, casa, fora, casa.id, 9);
  const [gk, expulso, amarelado] = s.homeSide.onPitchIds;
  s.homeSide.redCardedIds.add(expulso);
  s.homeSide.yellowCardedIds.add(amarelado);
  s.homeSide.staminaById[amarelado] = 60.4;
  const cena = montarCenaDoCampo(s, 0, null);
  assert.equal(cena.atletas.length, 21);
  assert.ok(!cena.atletas.some((a) => a.id === expulso));
  assert.equal(cena.atletas.find((a) => a.id === gk)?.goleiro, true);
  const a = cena.atletas.find((x) => x.id === amarelado)!;
  assert.deepEqual([a.amarelo, a.folego, a.doUsuario], [true, 60, true]);
  assert.equal(a.numero, casa.players.find((p) => p.id === amarelado)!.shirtNumber ?? 3);
});

test('uma substituição no mesmo minuto não repete o passo', () => {
  const s = advanceLiveMatchMinutes(createLiveMatchState(jogo, casa, fora, casa.id, 9), 10);
  const passo = atualizarPassoDoCampo(null, s, 10);
  const { snapshot, error } = applyLiveSubstitution(s, s.homeSide.onPitchIds[5], s.homeSide.benchIds[2]);
  assert.equal(error, undefined);
  assert.notEqual(snapshot, s);
  assert.equal(atualizarPassoDoCampo(passo, snapshot, 10), passo);
});

const atleta = (id: string, mandante: boolean, x: number, y: number, indice = 5): AtletaEmCampo => ({
  id, indice, clubId: mandante ? 'h' : 'a', mandante, doUsuario: mandante, goleiro: indice === 0,
  numero: indice + 1, nome: id, folego: 90, amarelo: false, posicao: { x, y },
});

const elenco = [
  atleta('gkH', true, 60, 220, 0),
  atleta('h1', true, 500, 180),
  atleta('h2', true, 560, 230),
  atleta('h3', true, 300, 300),
  atleta('gkA', false, 700, 220, 0),
  atleta('a1', false, 520, 200),
];

function preparar(l: LanceExibido, velocidade: GameSettings['matchSpeed'] = '1x', v = visual, bola: Ponto = { x: 300, y: 200 }) {
  const cena: CenaDoCampo = { lance: l, atletas: elenco, bola: projetarNoCampo(l.destino), clubComBola: l.clubId };
  const anterior = { bola, posicoes: new Map(elenco.map((a) => [a.id, { x: a.posicao.x - 20, y: a.posicao.y }])) };
  const roteiro = montarRoteiro(cena, anterior, resolverRitmo(l.tipo, velocidade, v), v, velocidade);
  const final = amostrarQuadro(roteiro, roteiro.duracaoMs);
  const pos = (id: string) => guardarEstado(final).posicoes.get(id)!;
  return { roteiro, final, pos, cena };
}

const dist = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y);
const foraDoSegmento = (p: Ponto, a: Ponto, b: Ponto) =>
  Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / dist(a, b);

test('toda animação termina no destino e o rastro fica sobre o segmento gravado', () => {
  for (const tipo of ['pass', 'shot', 'goal', 'corner', 'save', 'foul'] as const) {
    for (const vel of ['1x', '2x', '4x', '8x'] as const) {
      const l = lance(3, tipo, { finalizadorId: 'h3', assistenteId: 'h2', goleiroId: 'gkA', xg: 0.2 });
      const { roteiro, final, cena } = preparar(l, vel);
      assert.deepEqual(final.bola, cena.bola);
      assert.equal(final.terminou, true);
      const o = projetarNoCampo(l.origem);
      for (let i = 0; i <= 40; i++) {
        const q = amostrarQuadro(roteiro, (roteiro.duracaoMs * i) / 40);
        for (const r of q.rastros) {
          assert.ok(foraDoSegmento(r.de, o, cena.bola) < 1e-6);
          assert.ok(foraDoSegmento(r.para, o, cena.bola) < 1e-6);
        }
        if (q.rastros.length && !q.terminou && q.rastros[0].opacidade === 0.8) {
          assert.ok(dist(q.rastros[q.rastros.length - 1].para, q.bola) < 1e-6, 'o rastro acompanha a bola');
        }
      }
      if (roteiro.duracaoMs > 0) assert.equal(amostrarQuadro(roteiro, roteiro.duracaoMs * 0.1).rastros.length, 0);
    }
  }
});

test('sem origem gravada não há linha nem clarão', () => {
  const { origem: _o, ...semOrigem } = lance(3, 'goal');
  const { roteiro, final, cena } = preparar(semOrigem);
  for (let i = 0; i < 20; i++) {
    const q = amostrarQuadro(roteiro, (roteiro.duracaoMs * i) / 20);
    assert.equal(q.rastros.length, 0);
    assert.equal(q.clarao, 0);
  }
  assert.deepEqual(final.bola, cena.bola);
});

test('encenação de cada tipo de lance', () => {
  const o = projetarNoCampo({ x: 70, y: 40 });
  const d = projetarNoCampo({ x: 97, y: 50 });

  const passe = preparar(lance(3, 'pass', { perdaDeBola: true }));
  assert.ok(dist(passe.pos('h1'), o) < 20);
  assert.ok(dist(passe.pos('h2'), d) < 20);
  assert.ok(passe.pos('a1').x > o.x + 30, 'adversário recua da origem');
  assert.equal(amostrarQuadro(passe.roteiro, passe.roteiro.duracaoMs / 2).altura, 0);

  const gol = preparar(lance(3, 'goal', { finalizadorId: 'h3', assistenteId: 'h2' }));
  assert.ok(dist(gol.pos('h2'), o) < 20);
  assert.ok(dist(gol.pos('h3'), o) > 20 && dist(gol.pos('h3'), o) < 60);
  assert.deepEqual(gol.roteiro.trechos.filter((t) => t.rastro).map((t) => t.rastro), ['pass', 'goal']);
  assert.ok(amostrarQuadro(gol.roteiro, gol.roteiro.duracaoMs * 0.8).clarao > 0);

  const penalti = preparar(lance(3, 'goal', { finalizadorId: 'h3', assistenteId: 'h2', penalti: true }));
  assert.ok(dist(penalti.pos('h3'), o) < 20);
  assert.deepEqual(penalti.pos('h2'), elenco[2].posicao);

  const defesa = preparar(lance(3, 'save', { finalizadorId: 'h3', goleiroId: 'gkA' }));
  assert.ok(dist(defesa.pos('h3'), o) < 20);
  assert.ok(dist(defesa.pos('gkA'), d) < 20);

  const chute = preparar(lance(3, 'shot', { finalizadorId: 'h3' }));
  const meio = amostrarQuadro(chute.roteiro, chute.roteiro.duracaoMs * 0.6);
  const escanteio = preparar(lance(3, 'corner'));
  assert.ok(meio.altura > 0);
  assert.ok(amostrarQuadro(escanteio.roteiro, escanteio.roteiro.duracaoMs * 0.6).altura > meio.altura);
  assert.equal(amostrarQuadro(chute.roteiro, chute.roteiro.duracaoMs * 0.3).atletas.find((a) => a.atleta.id === 'h3')?.pose, 'chute');
  assert.deepEqual(meio.atletas.map((a) => a.y), meio.atletas.map((a) => a.y).sort((a, b) => a - b));

  const falta = preparar(lance(3, 'foul'));
  assert.deepEqual(amostrarQuadro(falta.roteiro, falta.roteiro.duracaoMs * 0.7).bola, d);
  assert.ok(espessuraDoRastro('shot', 0.5) > espessuraDoRastro('shot', 0.05));
});

test('ritmo cabe no relógio, com exceção do gol', () => {
  for (const vel of ['1x', '2x', '4x', '8x', 'highlights', 'summary', 'instant'] as const) {
    const r = resolverRitmo('shot', vel, visual);
    assert.ok(r.duracaoMs <= resolveMatchPlaybackConfig(vel).tickDelayMs, vel);
    assert.equal(r.modo === 'completa', vel === '1x' || vel === '2x', vel);
  }
  assert.equal(resolverRitmo('goal', '1x', visual).duracaoMs, DURACAO_GOL_MS);
  assert.equal(resolverRitmo('goal', 'instant', visual).duracaoMs, 0);
});

test('movimento reduzido e modo econômico', () => {
  for (const v of [reduzido, resolveMatchVisualSettings('cinematic', { prefersReducedMotion: true })]) {
    const { roteiro, cena } = preparar(lance(3, 'goal'), '1x', v);
    assert.equal(roteiro.duracaoMs, 0);
    const q = amostrarQuadro(roteiro, 0);
    assert.equal(q.terminou, true);
    assert.deepEqual(q.bola, cena.bola);
    assert.ok(q.atletas.every((a) => a.pose === 'parado'));
  }
  const eco = resolveMatchVisualSettings('cinematic', { economyMode: true });
  assert.equal(eco.effectiveProfile, 'compact');
  const { roteiro } = preparar(lance(3, 'goal'), '1x', eco);
  assert.equal(roteiro.rastro, false);
  assert.equal(roteiro.clarao, false);
});

test('clique usa raio mínimo de 22 px e prioriza o time do usuário', () => {
  const itens = [atleta('rival', false, 200, 200), atleta('meu', true, 230, 200)].map((a) => ({
    atleta: a, x: a.posicao.x, y: a.posicao.y, pose: 'parado' as const, sentido: 1 as const,
  }));
  assert.equal(encontrarAtletaNoPonto(itens, { x: 200, y: 200 }, 0.45)?.id, 'meu');
  assert.equal(encontrarAtletaNoPonto(itens, { x: 200, y: 200 }, 1)?.id, 'rival');
  assert.equal(encontrarAtletaNoPonto(itens, { x: 251, y: 200 }, 1)?.id, 'meu');
  assert.equal(encontrarAtletaNoPonto(itens, { x: 253, y: 200 }, 1), null);
  assert.equal(encontrarAtletaNoPonto(itens, { x: 230, y: 240 }, 0.5)?.id, 'meu');
});

test('visitante troca de uniforme quando as cores se confundem', () => {
  const distintos = resolverUniformes({ primary: '#DC2626', secondary: '#FFFFFF' }, { primary: '#1D4ED8', secondary: '#FFFFFF' });
  assert.equal(distintos.fora.camisa, '#1D4ED8');
  assert.equal(distintos.casa.detalhe, '#FFFFFF');
  const iguais = resolverUniformes({ primary: '#DC2626', secondary: '#FFFFFF' }, { primary: '#D02020', secondary: '#FACC15' });
  assert.equal(iguais.casa.camisa, '#DC2626');
  assert.equal(iguais.fora.camisa, '#FACC15');
  const tudoIgual = resolverUniformes({ primary: '#000000', secondary: '#FFFFFF' }, { primary: '#000000', secondary: '#050505' });
  assert.ok(distanciaDeCor(tudoIgual.casa.camisa, tudoIgual.fora.camisa) > 300);
});

test('a reprodução interrompe o gol com um novo passo e não repete o mesmo passo', () => {
  const rep = criarReproducao();
  const cenaDe = (l: LanceExibido | null): CenaDoCampo => ({
    lance: l, atletas: elenco, bola: projetarNoCampo(l?.destino ?? { x: 50, y: 50 }), clubComBola: 'h',
  });
  const entrada = (chave: string, cena: CenaDoCampo, avancou = true) => ({
    passo: { chave, partida: 'p', avancou }, cena, visual, velocidade: '1x' as const,
  });
  assert.equal(rep.atualizar(entrada('0', cenaDe(null), false), 0), false);
  const gol = entrada('2', cenaDe(lance(1, 'goal')));
  assert.equal(rep.atualizar(gol, 1000), true);
  const roteiroGol = rep.roteiro;
  assert.equal(rep.atualizar({ ...gol, cena: cenaDe(gol.cena.lance) }, 1100), true);
  assert.equal(rep.roteiro, roteiroGol);

  const meio = rep.quadroEm(1100)!.bola;
  const passe = entrada('4', cenaDe(lance(3, 'pass', { destino: { x: 50, y: 50 } })));
  assert.equal(rep.atualizar(passe, 1100), true);
  assert.equal(rep.roteiro?.lance?.tipo, 'pass');
  assert.deepEqual(rep.quadroEm(1100)!.bola, meio);
  assert.equal(rep.atualizar(passe, 5000), false);

  const ajustada = { ...passe, cena: { ...passe.cena, atletas: elenco.slice(1) } };
  assert.equal(rep.atualizar(ajustada, 5100), false);
  assert.equal(rep.quadroEm(5100)!.atletas.length, elenco.length - 1);
});

test('o monitor do campo tolera 30 fps e rebaixa até dom com lentidão real', () => {
  const estavel = createPerformanceMonitor(MONITOR_DO_CAMPO);
  for (let i = 0; i < 600; i++) estavel.sample(1000 / 30);
  assert.equal(estavel.getQuality().level, 'high');
  const lento = createPerformanceMonitor(MONITOR_DO_CAMPO);
  for (let i = 0; i < 400; i++) lento.sample(120);
  assert.equal(lento.getQuality().level, 'dom');
});
