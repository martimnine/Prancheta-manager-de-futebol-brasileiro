import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDashboardHighlights,
  computePendingDecisions,
  evaluateBoardObjectives,
} from './careerGuidance';
import {
  acceptMidSeasonManagerJob,
  applyForManagerJob,
  completeManagerInterview,
  declineManagerJobOffer,
  refreshMidSeasonJobMarket,
} from './managerMarketEngine';
import {
  autoPickNationalTeamSquad,
  buildInitialNationalTeams,
  buildInternationalSchedule,
  simulateInternationalWindow,
  toggleNationalTeamCallUp,
} from './nationalTeamsEngine';
import {
  declineLoanBuyOption,
  evaluateLoanWithBuyOptionProposal,
  exerciseLoanBuyOption,
  listExpiredContractPlayers,
  releaseExpiredContracts,
  settleSeasonPreContracts,
  signBosmanPreContract,
  signLoanWithBuyOption,
} from './mercadoRaizEngine';
import { processLoanCycle } from './loanCycle';
import { rolloverCareerPlayers } from './playerRollover';
import {
  getUserClub,
  promoteYouthPlayer,
  renewPlayerContract,
  renewPlayerContractCustom,
  startNextSeason,
} from './simulationLoop';
import { createNewGameState } from './worldGenerator';
import { validateGameWorld } from './worldValidator';
import type { GameState } from './types';

function makeAuditState(seed = 202602, challengeId?: string): GameState {
  return createNewGameState({
    userClubId: 'clb-rubro',
    leagueId: 'br-serie-a-2026',
    challengeId,
    coach: { name: 'Auditor Prancheta', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed,
  });
}

// ============================================================================
// 2.1 METAS E DESAFIOS
// ============================================================================
test('2.1 Metas e Desafios: progresso parcial, conclusão, falha/expiração e registro no histórico ao encerrar temporada', () => {
  let state = makeAuditState(2101, 'chg-youth');
  const userClub = getUserClub(state);

  // 1) Progresso inicial observável (0/2 jovens promovidos)
  const initialEval = evaluateBoardObjectives(state);
  const youthInit = initialEval.find((o) => o.promoteYouthCount !== undefined);
  assert.ok(youthInit, 'Desafio da base deve incluir meta de promoção de jovens');
  assert.equal(youthInit.status, 'em_andamento');
  assert.equal(youthInit.progressPct, 0);
  assert.match(youthInit.progressLabel ?? '', /0\/2/);
  assert.equal(youthInit.deadlineSeasonYear, state.seasonYear);

  // 2) Cumprimento parcial (1/2 promovidos) -> 50%, ainda em_andamento no início da temporada
  const firstYouth = userClub.youthAcademy[0];
  assert.ok(firstYouth, 'Clube precisa ter jovens na base');
  const promoted1 = promoteYouthPlayer(state, firstYouth.id);
  assert.equal(promoted1.error, undefined);
  state = promoted1.state;

  const partialYouth = state.objectives.find((o) => o.promoteYouthCount !== undefined)!;
  assert.equal(partialYouth.status, 'em_andamento');
  assert.equal(partialYouth.progressPct, 50);
  assert.match(partialYouth.progressLabel ?? '', /1\/2/);

  // 3) Conclusão total (2/2 promovidos) -> cumprido (100%)
  const secondYouth = getUserClub(state).youthAcademy[0];
  assert.ok(secondYouth);
  const promoted2 = promoteYouthPlayer(state, secondYouth.id);
  assert.equal(promoted2.error, undefined);
  const completedYouth = promoted2.state.objectives.find((o) => o.promoteYouthCount !== undefined)!;
  assert.equal(completedYouth.status, 'cumprido');
  assert.equal(completedYouth.progressPct, 100);
  assert.match(completedYouth.progressLabel ?? '', /2\/2/);

  // 4) Falha / expiração ao encerrar a temporada (caixa negativo, 1/2 jovens e ranking fora da meta)
  // Monta cenário de fim de temporada onde o usuário perde todas e termina em último com caixa negativo
  const closingFixtures = state.fixtures.map((f) => {
    const userHome = f.homeClubId === state.userClubId;
    const userAway = f.awayClubId === state.userClubId;
    return {
      ...f,
      played: true,
      homeGoals: userHome ? 0 : userAway ? 3 : 1,
      awayGoals: userHome ? 3 : userAway ? 0 : 1,
    };
  });
  const failingEndState: GameState = {
    ...state,
    seasonFinished: true,
    fixtures: closingFixtures,
    clubs: state.clubs.map((c) =>
      c.id === state.userClubId ? { ...c, budget: -2_500_000 } : c
    ),
  };

  const endObjectives = evaluateBoardObjectives(failingEndState, { isSeasonEnd: true });
  const endRank = endObjectives.find((o) => o.targetRankMax !== undefined)!;
  const endFin = endObjectives.find((o) => o.keepPositiveBalance)!;
  const endYouth = endObjectives.find((o) => o.promoteYouthCount !== undefined)!;

  assert.equal(endRank.status, 'falhou', 'Meta esportiva não atingida no fim da temporada deve falhar');
  assert.equal(endFin.status, 'falhou', 'Meta financeira negativa no fim da temporada deve falhar');
  assert.equal(endYouth.status, 'falhou', 'Meta de base parcial (1/2) no fim da temporada deve falhar');
  assert.equal(endRank.resolvedSeasonYear, state.seasonYear);
  assert.equal(endYouth.progressPct, 50);

  const highlights = computeDashboardHighlights({ ...failingEndState, objectives: endObjectives });
  assert.equal(highlights.mainObjectiveStatus, 'Falhou');

  // 5) Registro no histórico ao encerrar temporada (startNextSeason)
  const nextSeason = startNextSeason(failingEndState);
  const seasonRec = nextSeason.coachHistory?.seasons.find(
    (s) => s.season === state.seasonYear && s.clubId === state.userClubId
  );
  assert.ok(seasonRec, 'Histórico do técnico deve registrar a temporada encerrada');
  assert.ok(seasonRec.objectivesSummary && seasonRec.objectivesSummary.length === 3);
  assert.ok(seasonRec.objectivesSummary.every((o) => o.status === 'falhou'));
  assert.ok(
    (nextSeason.coachHistory?.decisionsLog ?? []).some((d) =>
      d.summary.includes(`Metas ${state.seasonYear}`)
    ),
    'Log de decisões do técnico deve registrar o resultado das metas'
  );
  assert.ok(
    (nextSeason.worldMemory ?? []).some(
      (m) => m.id === `mem-obj-${state.seasonYear}-${state.userClubId}`
    ),
    'worldMemory deve registrar o desfecho das metas da temporada'
  );
  assert.equal(validateGameWorld(nextSeason).valid, true);
});

// ============================================================================
// 2.2 PROPOSTAS DE OUTROS CLUBES
// ============================================================================
test('2.2 Propostas de Clubes: aceite aplica contrato/metas/histórico/clube anterior; recusa e expiração preservam integridade', () => {
  const base = makeAuditState(2202);
  const oldClubId = base.userClubId;
  const oldClub = getUserClub(base);
  const otherClub = base.clubs.find((c) => c.id !== oldClubId && c.leagueId !== base.leagueId)
    ?? base.clubs.find((c) => c.id !== oldClubId)!;

  const clubIndex = new Map(base.clubs.map((c, idx) => [c.id, idx]));
  const midSeasonBase: GameState = {
    ...base,
    currentDay: 15,
    currentRound: 6,
    fixtures: base.fixtures.map((f) => {
      if (f.round > 5) return f;
      const homeStronger = (clubIndex.get(f.homeClubId) ?? 0) < (clubIndex.get(f.awayClubId) ?? 1);
      return { ...f, played: true, homeGoals: homeStronger ? 2 : 0, awayGoals: homeStronger ? 0 : 2 };
    }),
  };
  const openings = refreshMidSeasonJobMarket(midSeasonBase);
  assert.ok(openings.length >= 1);

  const customOpening = {
    ...openings[0],
    id: 'job-audit-offer-1',
    clubId: otherClub.id,
    clubName: otherClub.name,
    shortName: otherClub.shortName,
    kind: 'vaga_aberta' as const,
    minReputation: 50,
    createdDay: 15,
    expiresDay: 25,
    monthlySalary: 245_000,
    durationMonths: 36,
    targetObjective: 'Brigar pelo título e vaga continental',
    applicationStatus: 'none' as const,
  };

  let state: GameState = {
    ...base,
    currentDay: 15,
    clubs: base.clubs.map((c) =>
      c.id === oldClubId ? { ...c, managerName: base.coach.name } : c
    ),
    managerJobOpenings: [customOpening],
    coachHistory: {
      coachName: base.coach.name,
      reputation: 78,
      clubsManaged: [oldClub.name],
      titles: 1,
      promotions: 0,
      dismissals: 0,
      formationsUsed: {},
      decisionsLog: [],
      seasons: [],
    },
  };

  // A) Proposta EXPIRADA deve ser rejeitada em apply, interview e accept sem mutar estado
  const expiredState: GameState = { ...state, currentDay: 26 };
  const expApply = applyForManagerJob(expiredState, customOpening.id);
  assert.ok(expApply.error, 'Candidatura em vaga expirada deve retornar erro');
  assert.equal(expApply.state, expiredState);

  const expInterview = completeManagerInterview(expiredState, customOpening.id, ['ph-match', 'bg-aligned', 'pr-leader']);
  assert.ok(expInterview.error, 'Entrevista em vaga expirada deve retornar erro');
  assert.equal(expInterview.accepted, false);
  assert.equal(expInterview.state, expiredState);

  const expAccept = acceptMidSeasonManagerJob(
    {
      ...expiredState,
      managerJobOpenings: [{ ...customOpening, applicationStatus: 'offered' }],
    },
    customOpening.id
  );
  assert.ok(expAccept.error, 'Aceitar proposta expirada deve falhar');
  assert.equal(expAccept.state.userClubId, oldClubId);

  // refreshMidSeasonJobMarket remove vagas expiradas sem tocar no clube atual
  const refreshedAfterExpiry = refreshMidSeasonJobMarket(expiredState);
  assert.equal(
    refreshedAfterExpiry.some((o) => o.id === customOpening.id),
    false,
    'Vagas expiradas devem ser purgadas no refresh'
  );

  // B) RECUSAR proposta mantém 100% da integridade do estado atual
  const offeredState: GameState = {
    ...state,
    managerJobOpenings: [{ ...customOpening, applicationStatus: 'offered' }],
  };
  const declined = declineManagerJobOffer(offeredState, customOpening.id);
  assert.equal(declined.error, undefined);
  assert.equal(declined.state.userClubId, oldClubId);
  assert.equal(declined.state.leagueId, offeredState.leagueId);
  assert.equal(declined.state.leagueName, offeredState.leagueName);
  assert.deepEqual(declined.state.objectives, offeredState.objectives);
  assert.equal(declined.state.boardConfidence, offeredState.boardConfidence);
  assert.equal(declined.state.coachContract, offeredState.coachContract);
  assert.equal(
    (declined.state.managerJobOpenings ?? []).some((o) => o.id === customOpening.id),
    false,
    'Proposta recusada deve sair da lista'
  );
  assert.equal(validateGameWorld(declined.state).valid, true);

  // C) Fluxo completo de ACEITE: apply -> interview (aprovada) -> accept
  const applied = applyForManagerJob(state, customOpening.id);
  assert.equal(applied.error, undefined);
  assert.equal(applied.questions?.length, 3);
  const bestAnswers = applied.questions!.map((q) => q.options[0].id);
  const interviewed = completeManagerInterview(applied.state, customOpening.id, bestAnswers);
  assert.equal(interviewed.error, undefined);
  assert.equal(interviewed.accepted, true);

  const accepted = acceptMidSeasonManagerJob(interviewed.state, customOpening.id);
  assert.equal(accepted.error, undefined);
  const next = accepted.state;

  // Confirma troca de clube, liga, salário, duração e novas metas
  assert.equal(next.userClubId, otherClub.id);
  assert.equal(next.leagueId, otherClub.leagueId);
  assert.ok(next.coachContract, 'Contrato do técnico deve ser aplicado');
  assert.equal(next.coachContract!.clubId, otherClub.id);
  assert.equal(next.coachContract!.monthlySalary, 245_000);
  assert.equal(next.coachContract!.durationMonths, 36);
  assert.equal(next.coachContract!.targetObjective, 'Brigar pelo título e vaga continental');
  assert.ok(
    next.objectives.some((o) => o.title.includes('Brigar pelo título e vaga continental')),
    'Metas do novo clube devem refletir a proposta aceita'
  );

  // Confirma encerramento da passagem anterior no histórico e atualização do clube anterior
  const prevClubAfter = next.clubs.find((c) => c.id === oldClubId)!;
  const newClubAfter = next.clubs.find((c) => c.id === otherClub.id)!;
  assert.equal(newClubAfter.managerName, base.coach.name);
  assert.ok(prevClubAfter.managerName && prevClubAfter.managerName !== base.coach.name, 'Clube anterior precisa receber novo técnico IA');
  assert.equal(prevClubAfter.startingIds.length, 11);
  assert.ok(
    next.coachHistory?.seasons.some((s) => s.clubId === oldClubId && s.midSeasonExit === true),
    'Passagem anterior precisa ser encerrada e registrada em coachHistory.seasons'
  );
  assert.ok(
    next.coachHistory?.clubsManaged.includes(oldClub.name) &&
      next.coachHistory?.clubsManaged.includes(otherClub.name)
  );
  assert.ok(
    (next.coachHistory?.decisionsLog ?? []).some((d) => d.summary.includes(`Encerrou passagem no ${oldClub.name}`))
  );
  assert.equal(validateGameWorld(next).valid, true);
});

// ============================================================================
// 2.3 SELEÇÃO NACIONAL E COPA DO MUNDO
// ============================================================================
test('2.3 Seleção Nacional e Copa do Mundo: zero duplicidade, elegibilidade estrita, 3 rodadas + mata-mata completo e entrega de título', () => {
  const state = createNewGameState({
    userClubId: 'clb-rubro',
    leagueId: 'br-serie-a-2026',
    careerMode: 'dual',
    userNationalTeamId: 'nt-fic-aurora',
    coach: { name: 'Treinador Seleção', nationality: 'Brasil', philosophy: 'ofensivo' },
    seed: 2303,
  });

  const teams = state.nationalTeams ?? [];
  assert.ok(teams.length >= 8);

  // 1) ZERO jogador duplicado entre seleções diferentes na inicialização
  const assertNoDuplicatePlayersAcrossTeams = (ntList: typeof teams) => {
    const owner = new Map<string, string>();
    for (const nt of ntList) {
      const ownSet = new Set<string>();
      for (const pid of nt.calledUpPlayerIds) {
        assert.equal(ownSet.has(pid), false, `Jogador ${pid} duplicado dentro da seleção ${nt.id}`);
        ownSet.add(pid);
        assert.equal(
          owner.has(pid),
          false,
          `Jogador ${pid} convocado em duas seleções: ${owner.get(pid)} e ${nt.id}`
        );
        owner.set(pid, nt.id);
      }
    }
  };
  assertNoDuplicatePlayersAcrossTeams(teams);

  // 2) autoPickNationalTeamSquad preserva zero duplicidade
  let pickedState = state;
  for (const nt of teams) {
    pickedState = autoPickNationalTeamSquad(pickedState, nt.id);
  }
  assertNoDuplicatePlayersAcrossTeams(pickedState.nationalTeams ?? []);

  // 3) toggleNationalTeamCallUp bloqueia jogador sem elegibilidade e jogador já convocado por outra seleção
  const aurora = pickedState.nationalTeams!.find((t) => t.id === 'nt-fic-aurora')!;
  const prata = pickedState.nationalTeams!.find((t) => t.id === 'nt-fic-prata')!;

  // Corta 1 de Aurora para abrir vaga (22/23)
  const cutRes = toggleNationalTeamCallUp(pickedState, aurora.id, aurora.calledUpPlayerIds[0]);
  assert.equal(cutRes.error, undefined);

  // Tenta convocar jogador que já está na seleção Prata -> deve bloquear
  const dupAttempt = toggleNationalTeamCallUp(cutRes.state, aurora.id, prata.calledUpPlayerIds[0]);
  assert.ok(dupAttempt.error, 'Não pode convocar atleta já convocado por outra seleção');

  // Injeta atleta estrangeiro (Japão) em clube brasileiro com regra padrão -> deve bloquear convocação sem elegibilidade
  const foreignPlayerId = 'foreign-ineligible-jp';
  const samplePlayer = cutRes.state.clubs[0].players[0];
  const stateWithForeign: GameState = {
    ...cutRes.state,
    clubs: cutRes.state.clubs.map((c, idx) =>
      idx === 0
        ? {
            ...c,
            players: [
              ...c.players,
              {
                ...samplePlayer,
                id: foreignPlayerId,
                name: 'Kenji Sato',
                shortName: 'K. Sato',
                nationality: 'Japão',
                age: 20,
              },
            ],
          }
        : c
    ),
  };
  const ineligibleAttempt = toggleNationalTeamCallUp(stateWithForeign, aurora.id, foreignPlayerId);
  assert.ok(ineligibleAttempt.error, 'Não pode convocar atleta sem elegibilidade');

  // 4) Calendário da Copa do Mundo 2026: 3 rodadas de grupos com adversários distintos (NÃO apenas 2 jogos)
  const wcSchedule = buildInternationalSchedule(pickedState.nationalTeams!, 2026);
  const wcGroupMatches = wcSchedule.filter((f) => f.competitionType === 'world_cup');
  const wcGroupRounds = new Set(wcGroupMatches.map((f) => f.stageLabel));
  assert.equal(wcGroupRounds.size, 3, 'Copa do Mundo deve ter 3 rodadas na Fase de Grupos');

  // Cada seleção enfrenta adversários distintos nas 3 rodadas
  const oppByTeam = new Map<string, Set<string>>();
  for (const m of wcGroupMatches) {
    const sh = oppByTeam.get(m.homeTeamId) ?? new Set<string>();
    const sa = oppByTeam.get(m.awayTeamId) ?? new Set<string>();
    assert.equal(sh.has(m.awayTeamId), false, `Confronto repetido na Fase de Grupos: ${m.homeTeamId} vs ${m.awayTeamId}`);
    sh.add(m.awayTeamId);
    sa.add(m.homeTeamId);
    oppByTeam.set(m.homeTeamId, sh);
    oppByTeam.set(m.awayTeamId, sa);
  }
  for (const nt of pickedState.nationalTeams!) {
    assert.equal(oppByTeam.get(nt.id)?.size, 3, `${nt.shortName} deve disputar 3 jogos na Fase de Grupos`);
  }

  // 5) Simulação determinística até o fim da Copa do Mundo (dia 185): Semifinais -> 3º Lugar -> Final -> Título entregue
  const simRun1 = simulateInternationalWindow(
    { ...pickedState, internationalFixtures: wcSchedule },
    185
  );
  const simRun2 = simulateInternationalWindow(
    { ...pickedState, internationalFixtures: wcSchedule },
    185
  );

  const wcAll = (simRun1.state.internationalFixtures ?? []).filter(
    (f) => f.competitionType === 'world_cup'
  );
  const semis = wcAll.filter((f) => f.stageLabel.startsWith('Semifinal'));
  const thirdPlace = wcAll.filter((f) => f.stageLabel === 'Disputa de 3º Lugar');
  const finals = wcAll.filter((f) => f.stageLabel === 'Final');

  assert.equal(semis.length, 2, 'Copa do Mundo deve gerar 2 semifinais');
  assert.equal(thirdPlace.length, 1, 'Copa do Mundo deve gerar disputa de 3º lugar');
  assert.equal(finals.length, 1, 'Copa do Mundo deve gerar 1 Final');
  assert.ok(wcAll.every((f) => f.played), 'Todas as partidas da Copa devem ser concluídas');
  assert.ok(
    semis.every((f) => Boolean(f.winnerTeamId)),
    'Cada semifinal precisa ter vencedor definido (inclusive nos pênaltis se empatar)'
  );
  assert.ok(finals[0].winnerTeamId, 'Final precisa ter campeão definido');

  // Título entregue ao campeão + registrado no histórico + determinismo idêntico entre execuções
  const championId = finals[0].winnerTeamId!;
  const championTeam = simRun1.state.nationalTeams!.find((t) => t.id === championId)!;
  assert.ok(
    championTeam.titles.includes('Copa do Mundo 2026'),
    'Campeão da Copa do Mundo deve receber o título em nationalTeam.titles'
  );
  assert.ok(
    (simRun1.state.historicalRecords ?? []).some(
      (r) => r.competitionName === 'Copa do Mundo 2026' && r.winnerClubId === championId
    ),
    'Campeão da Copa do Mundo deve constar em historicalRecords'
  );
  assert.equal(
    simRun2.state.internationalFixtures?.find((f) => f.stageLabel === 'Final')?.winnerTeamId,
    championId,
    'Simulação da Copa deve ser 100% determinística'
  );

  // Se o usuário treina a seleção campeã, o troféu também entra em state.trophies
  const asUserChamp = simulateInternationalWindow(
    {
      ...pickedState,
      userNationalTeamId: championId,
      internationalFixtures: wcSchedule,
    },
    185
  );
  assert.ok(
    (asUserChamp.state.trophies ?? []).some((t) => t.competition === 'Copa do Mundo 2026'),
    'Técnico campeão da Copa do Mundo deve receber troféu em state.trophies'
  );
  assert.equal(validateGameWorld(simRun1.state).valid, true);

  // 6) Ano continental (2028) também completa mata-mata e entrega Copa América e Eurocopa
  const continentalTeams = buildInitialNationalTeams({
    clubs: state.clubs,
    freeAgents: state.freeAgents,
    profile: 'fictional',
  });
  const contSchedule = buildInternationalSchedule(continentalTeams, 2028);
  const contSim = simulateInternationalWindow(
    {
      ...pickedState,
      seasonYear: 2028,
      nationalTeams: continentalTeams,
      internationalFixtures: contSchedule,
    },
    185
  );
  assert.ok(
    contSim.state.nationalTeams!.some((t) => t.titles.includes('Copa América 2028')),
    'Copa América 2028 deve coroar campeão'
  );
  assert.ok(
    contSim.state.nationalTeams!.some((t) => t.titles.includes('Eurocopa 2028')),
    'Eurocopa 2028 deve coroar campeão'
  );
});

// ============================================================================
// 2.4 EMPRÉSTIMO COM OPÇÃO DE COMPRA
// ============================================================================
test('2.4 Empréstimo com Opção de Compra: avaliação/recusa do detentor, aceite com prazo claro, exercício definitivo, recusa e expiração', () => {
  let state = makeAuditState(2404);
  const userClub = getUserClub(state);
  state = {
    ...state,
    clubs: state.clubs.map((c) =>
      c.id === userClub.id ? { ...c, budget: 80_000_000 } : c
    ),
  };

  const rivalClub = state.clubs.find((c) => c.id !== userClub.id && c.players.length >= 18)!;
  const starStarter =
    rivalClub.players
      .filter((p) => rivalClub.startingIds.includes(p.id))
      .sort((a, b) => b.overall - a.overall)[0] ?? rivalClub.players[0];

  // 1) Clube detentor RECUSA proposta baixa (sem transferir jogador nem cobrar caixa)
  const budgetBeforeReject = getUserClub(state).budget;
  const lowballEval = evaluateLoanWithBuyOptionProposal(rivalClub, starStarter, {
    loanFee: 50_000,
    buyOptionFee: 100_000,
    weeks: 20,
  });
  assert.equal(lowballEval.accepted, false);

  const rejectedLoan = signLoanWithBuyOption(state, rivalClub.id, starStarter.id, {
    loanFee: 50_000,
    buyOptionFee: 100_000,
    weeks: 20,
  });
  assert.ok(rejectedLoan.error, 'Clube detentor deve recusar taxa/opção irrisória');
  assert.equal(getUserClub(rejectedLoan.state).budget, budgetBeforeReject);
  assert.equal(
    getUserClub(rejectedLoan.state).players.some((p) => p.id === starStarter.id),
    false,
    'Atleta não pode ser transferido sem consentimento/regra'
  );

  // 2) Clube detentor ACEITA proposta dentro da avaliação com valor e prazo claros
  const reserveTarget = [...rivalClub.players]
    .filter((p) => p.id !== starStarter.id)
    .sort((a, b) => a.marketValue - b.marketValue)[2];
  const fairLoanFee = Math.max(250_000, Math.round((reserveTarget.marketValue * 0.16) / 25_000) * 25_000);
  const fairBuyFee = Math.max(1_000_000, Math.round((reserveTarget.marketValue * 1.2) / 50_000) * 50_000);

  const acceptedLoan = signLoanWithBuyOption(state, rivalClub.id, reserveTarget.id, {
    loanFee: fairLoanFee,
    buyOptionFee: fairBuyFee,
    weeks: 12,
  });
  assert.equal(acceptedLoan.error, undefined);
  const loanRec = (acceptedLoan.state.loans ?? []).find((l) => l.playerId === reserveTarget.id)!;
  assert.ok(loanRec);
  assert.equal(loanRec.buyOptionFee, fairBuyFee);
  assert.equal(loanRec.buyOptionStatus, 'available');
  assert.equal(loanRec.buyOptionDeadlineDay, state.currentDay + 12 * 7);
  assert.equal(
    acceptedLoan.state.clubs.find((c) => c.id === rivalClub.id)!.startingIds.length,
    11,
    'Clube cedente deve manter 11 titulares válidos'
  );

  // 3) Exercício da opção DENTRO do prazo transfere direitos definitivamente e registra no histórico
  const rivalBudgetBeforeBuy = acceptedLoan.state.clubs.find((c) => c.id === rivalClub.id)!.budget;
  const userBudgetBeforeBuy = getUserClub(acceptedLoan.state).budget;
  const bought = exerciseLoanBuyOption(acceptedLoan.state, loanRec.id);
  assert.equal(bought.error, undefined);
  assert.equal(
    (bought.state.loans ?? []).some((l) => l.id === loanRec.id),
    false,
    'Empréstimo deve encerrar após compra definitiva'
  );
  assert.equal(getUserClub(bought.state).budget, userBudgetBeforeBuy - fairBuyFee);
  assert.equal(
    bought.state.clubs.find((c) => c.id === rivalClub.id)!.budget,
    rivalBudgetBeforeBuy + fairBuyFee
  );
  const permPlayer = getUserClub(bought.state).players.find((p) => p.id === reserveTarget.id)!;
  assert.equal(permPlayer.contractYears, 4);
  assert.ok(
    bought.state.playerHistory?.[reserveTarget.id]?.transfers.some(
      (t) => t.kind === 'transfer' && t.fee === fairBuyFee
    ),
    'Compra definitiva deve ser registrada em playerHistory'
  );
  assert.ok(
    (bought.state.worldMemory ?? []).some((m) => m.id === `mem-loan-buy-${loanRec.id}`),
    'Compra definitiva deve ser registrada em worldMemory'
  );
  assert.equal(validateGameWorld(bought.state).valid, true);

  // 4) Opção EXPIRADA (dia > buyOptionDeadlineDay) deve bloquear compra
  const expiredDeadlineState: GameState = {
    ...acceptedLoan.state,
    currentDay: (loanRec.buyOptionDeadlineDay ?? 100) + 1,
  };
  const expiredTry = exerciseLoanBuyOption(expiredDeadlineState, loanRec.id);
  assert.ok(expiredTry.error, 'Não pode exercer opção de compra após vencimento do prazo');

  // 5) RECUSA da opção + término do empréstimo devolve atleta ao detentor e repara startingIds do usuário
  const declinedOpt = declineLoanBuyOption(acceptedLoan.state, loanRec.id);
  assert.equal(declinedOpt.error, undefined);
  assert.equal(
    declinedOpt.state.loans?.find((l) => l.id === loanRec.id)?.buyOptionStatus,
    'declined'
  );
  const afterDeclineBuyTry = exerciseLoanBuyOption(declinedOpt.state, loanRec.id);
  assert.ok(afterDeclineBuyTry.error, 'Opção recusada não pode mais ser exercida');

  // Coloca emprestado no time titular do usuário e avança semanas até vencer
  let withLoaneeStarter: GameState = {
    ...declinedOpt.state,
    clubs: declinedOpt.state.clubs.map((c) =>
      c.id === userClub.id
        ? { ...c, startingIds: [reserveTarget.id, ...c.startingIds.slice(1)] }
        : c
    ),
  };
  let lastExpired: ReturnType<typeof processLoanCycle>['expired'] = [];
  for (let w = 0; w < 12; w += 1) {
    const cycle = processLoanCycle(withLoaneeStarter, true);
    withLoaneeStarter = { ...withLoaneeStarter, clubs: cycle.clubs, loans: cycle.loans };
    if (cycle.expired.length > 0) lastExpired = cycle.expired;
  }

  assert.equal(lastExpired.length, 1);
  assert.equal(lastExpired[0].buyOptionExpired, true);
  assert.equal(
    getUserClub(withLoaneeStarter).players.some((p) => p.id === reserveTarget.id),
    false,
    'Emprestado não pode ficar no clube destino após fim do contrato'
  );
  assert.equal(
    getUserClub(withLoaneeStarter).startingIds.includes(reserveTarget.id),
    false,
    'processLoanCycle precisa remover emprestado expirado dos titulares'
  );
  assert.equal(
    withLoaneeStarter.clubs
      .find((c) => c.id === rivalClub.id)!
      .players.some((p) => p.id === reserveTarget.id),
    true,
    'Emprestado deve retornar ao clube de origem'
  );
  assert.equal(validateGameWorld(withLoaneeStarter).valid, true);
});

// ============================================================================
// 2.5 FIM DE CONTRATO E PRÉ-CONTRATO
// ============================================================================
test('2.5 Fim de Contrato e Pré-Contrato: detecção em 0, renovação, Bosman e liberação livre sem retenção indevida', () => {
  let state = makeAuditState(2505);
  const userClub = getUserClub(state);
  const rivalClub = state.clubs.find((c) => c.id !== userClub.id && c.players.length >= 18)!;

  // Seleciona 3 atletas jovens (< 30 anos para não aposentar) no clube do usuário e 1 no rival
  const youngUserPlayers = userClub.players.filter((p) => p.age <= 29);
  const toRenew = youngUserPlayers[0];
  const toLeaveFreeRollover = youngUserPlayers[1];
  const toReleaseNow = youngUserPlayers[2];
  const rivalBosmanTarget = rivalClub.players.find((p) => p.age >= 22 && p.age <= 29)!;

  // Ajusta contratos: 3 atletas do usuário com contractYears === 0; alvo rival com contractYears === 0 (ou 1)
  state = {
    ...state,
    clubs: state.clubs.map((c) => {
      if (c.id === userClub.id) {
        return {
          ...c,
          players: c.players.map((p) =>
            p.id === toRenew.id || p.id === toLeaveFreeRollover.id || p.id === toReleaseNow.id
              ? { ...p, contractYears: 0 }
              : { ...p, contractYears: Math.max(2, p.contractYears) }
          ),
        };
      }
      if (c.id === rivalClub.id) {
        return {
          ...c,
          players: c.players.map((p) =>
            p.id === rivalBosmanTarget.id
              ? { ...p, contractYears: 0, status: 'active' as const }
              : { ...p, contractYears: Math.max(2, p.contractYears) }
          ),
        };
      }
      return c;
    }),
  };

  // 1) Detecção de expiração (contractYears === 0)
  const expiredDetected = listExpiredContractPlayers(state);
  assert.equal(expiredDetected.length, 3);
  const decisions = computePendingDecisions(state);
  const contractDecision = decisions.find((d) => d.category === 'contratos');
  assert.ok(contractDecision, 'Central de Decisões deve alertar contratos vencidos');
  assert.equal(contractDecision.priority, 'important');
  assert.match(contractDecision.title, /vencido/i);

  // 2) Renovação impede saída livre
  const renewed = renewPlayerContractCustom(state, toRenew.id, 3);
  assert.equal(renewed.error, undefined);
  state = renewed.state;
  assert.equal(
    getUserClub(state).players.find((p) => p.id === toRenew.id)!.contractYears,
    3
  );

  // 3) Liberação livre direta (releaseExpiredContracts) libera toReleaseNow sem retenção
  const releaseSingle = releaseExpiredContracts(
    {
      ...state,
      clubs: state.clubs.map((c) =>
        c.id === userClub.id
          ? {
              ...c,
              players: c.players.map((p) =>
                p.id === toLeaveFreeRollover.id ? { ...p, contractYears: 1 } : p
              ),
            }
          : c
      ),
    },
    { clubId: userClub.id }
  );
  assert.equal(releaseSingle.released.length, 1);
  assert.equal(releaseSingle.released[0].playerId, toReleaseNow.id);
  assert.equal(
    getUserClub(releaseSingle.state).players.some((p) => p.id === toReleaseNow.id),
    false,
    'Jogador liberado livre não pode permanecer no elenco'
  );
  assert.equal(
    releaseSingle.state.freeAgents.some(
      (fa) => fa.id === toReleaseNow.id && fa.status === 'free_agent'
    ),
    true,
    'Jogador liberado livre deve ir para freeAgents'
  );
  assert.equal(validateGameWorld(releaseSingle.state).valid, true);

  // Restaura toLeaveFreeRollover como contractYears: 0 para testar saída livre no rollover de temporada
  state = {
    ...releaseSingle.state,
    clubs: releaseSingle.state.clubs.map((c) =>
      c.id === userClub.id
        ? {
            ...c,
            players: c.players.map((p) =>
              p.id === toLeaveFreeRollover.id ? { ...p, contractYears: 0 } : p
            ),
          }
        : c
    ),
  };

  // 4) Pré-contrato Bosman em jogador rival com contractYears === 0
  const bosmanSign = signBosmanPreContract(state, rivalClub.id, rivalBosmanTarget.id);
  assert.equal(bosmanSign.error, undefined);
  state = bosmanSign.state;

  // Bloqueio de renovação caso outro clube já tenha pré-contrato assinado com atleta do usuário
  const fakeRivalBosmanState: GameState = {
    ...state,
    pendingPreContracts: [
      {
        id: `bosman-rival-lock-${toRenew.id}`,
        playerId: toRenew.id,
        playerName: toRenew.shortName,
        position: toRenew.position,
        overall: toRenew.overall,
        fromClubId: userClub.id,
        fromClubName: userClub.shortName,
        toClubId: rivalClub.id,
        agreedWeeklyWage: toRenew.weeklyWage,
        signedDay: state.currentDay,
        arrivalSeasonYear: state.seasonYear + 1,
        settled: false,
      },
      ...(state.pendingPreContracts ?? []),
    ],
  };
  const blockedRenew = renewPlayerContract(fakeRivalBosmanState, toRenew.id, 2);
  assert.ok(blockedRenew.error, 'Não pode renovar atleta já vinculado por pré-contrato Bosman a outro clube');

  // 5) Rollover de temporada:
  //    - toRenew (renovado com 3 anos) PERMANECE no elenco (com 2 anos)
  //    - toLeaveFreeRollover (contractYears === 0, sem renovação/Bosman) SAI LIVRE para freeAgents
  //    - rivalBosmanTarget (contractYears === 0, com Bosman assinado) CHEGA ao clube do usuário com 3 anos
  const closingState: GameState = {
    ...state,
    seasonFinished: true,
    fixtures: state.fixtures.map((f) => ({ ...f, played: true, homeGoals: 1, awayGoals: 1 })),
  };
  const nextSeason = startNextSeason(closingState);
  const userAfter = getUserClub(nextSeason);
  const rivalAfter = nextSeason.clubs.find((c) => c.id === rivalClub.id)!;

  assert.equal(
    userAfter.players.some((p) => p.id === toRenew.id),
    true,
    'Jogador renovado deve permanecer no elenco'
  );
  assert.equal(
    userAfter.players.find((p) => p.id === toRenew.id)!.contractYears,
    2
  );
  assert.equal(
    userAfter.players.some((p) => p.id === toLeaveFreeRollover.id),
    false,
    'Jogador com contrato vencido (0) sem renovação não pode ser retido no elenco após rollover'
  );
  assert.equal(
    nextSeason.freeAgents.some(
      (fa) => fa.id === toLeaveFreeRollover.id && fa.status === 'free_agent'
    ),
    true,
    'Jogador dispensado por fim de contrato deve aparecer em freeAgents'
  );
  assert.equal(
    userAfter.players.some((p) => p.id === rivalBosmanTarget.id),
    true,
    'Reforço Bosman deve se apresentar ao clube destino na virada da temporada'
  );
  assert.equal(
    userAfter.players.find((p) => p.id === rivalBosmanTarget.id)!.contractYears,
    3
  );
  assert.equal(
    rivalAfter.players.some((p) => p.id === rivalBosmanTarget.id),
    false,
    'Reforço Bosman não pode permanecer duplicado no clube anterior'
  );
  assert.equal(rivalAfter.startingIds.length, 11, 'Clube anterior do Bosman mantém 11 titulares válidos');
  assert.equal(validateGameWorld(nextSeason).valid, true);

  // Confirma também diretamente rolloverCareerPlayers + settleSeasonPreContracts
  const directRoll = rolloverCareerPlayers({
    clubs: state.clubs,
    freeAgents: state.freeAgents,
    nextYear: state.seasonYear + 1,
    seed: 9999,
  });
  assert.ok(directRoll.expiredContractPlayerIds.includes(toLeaveFreeRollover.id));
  const settledEvenFromFree = settleSeasonPreContracts({
    ...state,
    seasonYear: state.seasonYear + 1,
    clubs: directRoll.clubs,
    freeAgents: directRoll.freeAgents,
  });
  assert.ok(
    getUserClub(settledEvenFromFree).players.some((p) => p.id === rivalBosmanTarget.id),
    'settleSeasonPreContracts deve resolver Bosman mesmo se o atleta já foi movido para freeAgents'
  );
});
