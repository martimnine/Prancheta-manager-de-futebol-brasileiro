// Pure deterministic domain projections for data tables across Prancheta.
// Strictly uses existing GameState / Club / Player / Ledger fields; never invents missing stats (returns null -> N/D).

import { INDIVIDUAL_TRAINING_LABELS, computePlayerStars } from './cm16Systems';
import {
  TRAINING_INTENSITY_EFFECTS,
  TRAINING_MICROCYCLE_CATALOG,
  computePlayerPersonality,
} from './deepSystems';
import { evaluateCareerClubFinances } from './clubFinanceCycle';
import { computeStandings } from './matchEngine';
import { computeClubPitchPartnerships } from './pranchetaProEngine';
import type {
  Club,
  FinanceEntry,
  GameState,
  IndividualTrainingFocus,
  ManagerJobOpening,
  MatchFixture,
  Player,
  PlayerImportance,
  PlayerPosition,
  StandingRow,
  TrainingFocus,
} from './types';
import {
  FORMATION_SLOTS,
  POSITION_LABEL_PT,
  formatCareerDate,
  getPlayerImportance,
  getPositionFitScore,
  getPositionGroup,
} from './worldGenerator';
import {
  YOUTH_SCOUTING_REGIONS,
  academyRangeForReport,
  formatAcademyPotentialObservation,
} from './youthScoutingNetwork';

// ============================================================================
// 1. SQUAD DATA TABLE PROJECTION (Prioridade 1)
// ============================================================================

export type SquadStatusLabel =
  | 'Titular'
  | 'Banco'
  | 'Lesionado'
  | 'Suspenso'
  | 'List. Venda'
  | 'List. Empréstimo'
  | 'Emprestado'
  | 'Base';

export interface SquadTableRow {
  id: string;
  player: Player;
  name: string;
  shortName: string;
  position: PlayerPosition;
  positionLabel: string;
  positionGroup: 'GK' | 'DEF' | 'MID' | 'FWD';
  age: number;
  nationality: string;
  overall: number;
  potential: number;
  stars: number;
  form: number;
  stamina: number;
  fatigue: number; // 100 - stamina
  morale: number;
  appearances: number;
  goals: number;
  assists: number;
  xg: number | null;
  xa: number | null;
  averageRating: number | null;
  weeklyWage: number;
  marketValue: number;
  contractYears: number;
  releaseClauseAmount: number | null;
  individualTraining: IndividualTrainingFocus;
  individualTrainingLabel: string;
  squadStatus: SquadStatusLabel;
  importance: PlayerImportance;
  isStarter: boolean;
  isAvailable: boolean;
  positionFamiliarityPct: number;
  positionFamiliarityKind: 'Natural' | 'Treinada' | 'Improvisação' | 'Incompatível';
  tacticCompatibilityPct: number;
  isExpiring: boolean;
}

export function classifyPositionFamiliarity(
  player: Player,
  slotPos: PlayerPosition
): { pct: number; kind: 'Natural' | 'Treinada' | 'Improvisação' | 'Incompatível' } {
  if (player.position === slotPos) return { pct: 100, kind: 'Natural' };
  if (player.secondaryPositions.includes(slotPos)) return { pct: 90, kind: 'Treinada' };
  if (player.position === 'GK' || slotPos === 'GK') return { pct: 35, kind: 'Incompatível' };
  if (getPositionGroup(player.position) === getPositionGroup(slotPos)) {
    return { pct: 74, kind: 'Improvisação' };
  }
  return { pct: 48, kind: 'Incompatível' };
}

export function computePlayerTacticCompatibility(player: Player, club: Club): number {
  const slots = FORMATION_SLOTS[club.formation] ?? FORMATION_SLOTS['4-3-3'];
  const bestFit = slots.reduce((best, pos) => Math.max(best, getPositionFitScore(player, pos)), 0.5);
  const a = player.attributes;

  let styleBonus = 0;
  if (club.tacticalStyle === 'posse') {
    styleBonus = ((a.pas + a.vis + a.dec) / 3 - 68) * 0.45;
  } else if (club.tacticalStyle === 'contra-ataque' || club.tacticalStyle === 'jogo_direto') {
    styleBonus = ((a.pac + a.dri + a.sho) / 3 - 68) * 0.45;
  } else if (club.tacticalStyle === 'pressao_alta') {
    styleBonus = ((a.phy + a.pac + a.def) / 3 - 68) * 0.45;
  } else if (club.tacticalStyle === 'bloco_baixo') {
    styleBonus = ((a.def + a.dec + a.phy) / 3 - 68) * 0.45;
  } else if (club.tacticalStyle === 'pelas_laterais') {
    styleBonus = ((a.pac + (a.crossing ?? a.pas) + a.dri) / 3 - 68) * 0.45;
  } else {
    styleBonus = ((a.pas + a.dec + a.phy) / 3 - 68) * 0.3;
  }

  return Math.max(35, Math.min(99, Math.round(bestFit * 88 + styleBonus)));
}

export function projectSquadRows(club: Club): SquadTableRow[] {
  const starterIndexMap = new Map<string, number>();
  club.startingIds.forEach((id, idx) => starterIndexMap.set(id, idx));
  const formationSlots = FORMATION_SLOTS[club.formation] ?? FORMATION_SLOTS['4-3-3'];
  const clubAvgOverall =
    club.players.reduce((sum, pl) => sum + pl.overall, 0) / Math.max(1, club.players.length);

  return club.players.map((p) => {
    const starterIdx = starterIndexMap.get(p.id);
    const isStarter = starterIdx !== undefined;
    const assignedSlotPos =
      isStarter && formationSlots[starterIdx] ? formationSlots[starterIdx] : p.position;
    const fam = classifyPositionFamiliarity(p, assignedSlotPos);
    const trainingKey: IndividualTrainingFocus = p.individualTraining ?? 'equilibrado';
    const squadStatus: SquadStatusLabel =
      p.injuredDays > 0
        ? 'Lesionado'
        : p.suspensionMatches > 0
          ? 'Suspenso'
          : p.loanedOut
            ? 'Emprestado'
            : p.transferListed
              ? 'List. Venda'
              : p.loanListed
                ? 'List. Empréstimo'
                : isStarter
                  ? 'Titular'
                  : p.isYouthProspect
                    ? 'Base'
                    : 'Banco';

    return {
      id: p.id,
      player: p,
      name: p.name,
      shortName: p.shortName,
      position: p.position,
      positionLabel: POSITION_LABEL_PT[p.position],
      positionGroup: getPositionGroup(p.position),
      age: p.age,
      nationality: p.nationality,
      overall: p.overall,
      potential: p.potential,
      stars: computePlayerStars(p.overall, p.potential, clubAvgOverall).currentStars,
      form: p.form,
      stamina: Math.round(p.stamina),
      fatigue: Math.max(0, Math.min(100, Math.round(100 - p.stamina))),
      morale: Math.round(p.morale),
      appearances: p.appearances,
      goals: p.goals,
      assists: p.assists,
      xg: typeof p.xg === 'number' ? Number(p.xg.toFixed(2)) : null,
      xa: typeof p.xa === 'number' ? Number(p.xa.toFixed(2)) : null,
      averageRating:
        p.appearances > 0 && p.averageRating > 0 ? Number(p.averageRating.toFixed(2)) : null,
      weeklyWage: p.weeklyWage,
      marketValue: p.marketValue,
      contractYears: p.contractYears,
      releaseClauseAmount: p.contractClauses?.releaseClauseAmount ?? null,
      individualTraining: trainingKey,
      individualTrainingLabel: INDIVIDUAL_TRAINING_LABELS[trainingKey]?.label ?? 'Equilibrado',
      squadStatus,
      importance: getPlayerImportance(p, club),
      isStarter,
      isAvailable: p.injuredDays <= 0 && p.suspensionMatches <= 0 && !p.loanedOut,
      positionFamiliarityPct: fam.pct,
      positionFamiliarityKind: fam.kind,
      tacticCompatibilityPct: computePlayerTacticCompatibility(p, club),
      isExpiring: p.contractYears <= 1,
    };
  });
}

// ============================================================================
// 2. MARKET COMPARISON & PROJECT COMPATIBILITY (Prioridade 2)
// ============================================================================

export type MarketModality = 'compra' | 'livre' | 'emprestimo' | 'pre_contrato';

export interface ProjectFitFactor {
  label: string;
  delta: number; // contribution to score
  detail: string;
}

export interface MarketTableRow {
  id: string;
  player: Player;
  clubId: string | null;
  clubName: string;
  clubShortName: string;
  leagueId: string | null;
  leagueName: string;
  nationality: string;
  position: PlayerPosition;
  positionLabel: string;
  age: number;
  overall: number;
  potential: number;
  estimatedPrice: number;
  expectedWeeklyWage: number;
  contractYears: number | null;
  availabilityLabel: string;
  interestInClubPct: number;
  estimatedAdaptationPct: number;
  tacticalFitPct: number;
  scoutRating: number | null;
  injuryRiskLabel: 'Baixo' | 'Médio' | 'Alto';
  negotiationStatus: string;
  releaseClauseAmount: number | null;
  modality: MarketModality;
  modalityLabel: string;
  projectFitPct: number;
  projectFitFactors: ProjectFitFactor[];
  isShortlisted: boolean;
  canBosman: boolean;
  canLoan: boolean;
}

export function evaluateProjectCompatibility(
  player: Player,
  userClub: Club,
  modality: MarketModality,
  estimatedPrice: number,
  expectedWeeklyWage: number
): { score: number; factors: ProjectFitFactor[]; adaptationPct: number; interestPct: number } {
  const factors: ProjectFitFactor[] = [];
  let score = 52;

  // 1) Formation & positional fit
  const slots = FORMATION_SLOTS[userClub.formation] ?? FORMATION_SLOTS['4-3-3'];
  const bestPosFit = slots.reduce((b, pos) => Math.max(b, getPositionFitScore(player, pos)), 0.5);
  const posDelta = bestPosFit >= 1 ? 12 : bestPosFit >= 0.9 ? 7 : bestPosFit >= 0.85 ? 2 : -10;
  score += posDelta;
  factors.push({
    label: `Posição no ${userClub.formation}`,
    delta: posDelta,
    detail:
      bestPosFit >= 1
        ? `${POSITION_LABEL_PT[player.position]} encaixa naturalmente na formação atual.`
        : bestPosFit >= 0.9
          ? `Atua por posição secundária no ${userClub.formation}.`
          : `Exige adaptação fora da posição ideal no ${userClub.formation}.`,
  });

  // 2) Tactical style fit
  const tacticFit = computePlayerTacticCompatibility(player, userClub);
  const styleDelta = Math.round((tacticFit - 72) * 0.4);
  score += styleDelta;
  factors.push({
    label: `Estilo (${userClub.tacticalStyle.replace('_', ' ')})`,
    delta: styleDelta,
    detail: `Aderência técnica/física de ${tacticFit}% ao modelo de jogo.`,
  });

  // 3) Squad depth & expected minutes
  const samePosPeers = userClub.players
    .filter((p) => p.position === player.position)
    .sort((a, b) => b.overall - a.overall);
  const bestPeerOvr = samePosPeers[0]?.overall ?? 62;
  const ovrGap = player.overall - bestPeerOvr;
  const minDelta = ovrGap >= 2 ? 12 : ovrGap >= -1 ? 6 : samePosPeers.length < 2 ? 4 : -6;
  score += minDelta;
  factors.push({
    label: 'Minutos esperados',
    delta: minDelta,
    detail:
      ovrGap >= 2
        ? `Chega como titular imediato (+${ovrGap} OVR sobre melhor peça atual).`
        : ovrGap >= -1
          ? 'Disputa vaga direta na rotação principal.'
          : 'Teria menos minutos frente aos titulares atuais.',
  });

  // 4) Age & development curve
  const ageDelta = player.age <= 24 && player.potential >= player.overall + 4 ? 8 : player.age <= 29 ? 4 : -4;
  score += ageDelta;
  factors.push({
    label: 'Idade e potencial',
    delta: ageDelta,
    detail:
      player.age <= 24
        ? `${player.age} anos com teto ${player.potential} OVR (ativo de revenda).`
        : player.age <= 29
          ? `${player.age} anos em maturidade competitiva.`
          : `${player.age} anos: retorno imediato, menor revenda.`,
  });

  // 5) Budget & wage sustainability
  const cashCost = modality === 'livre' || modality === 'pre_contrato' ? 0 : estimatedPrice;
  const affordableCash = cashCost <= userClub.budget;
  const currentPayroll = userClub.players.reduce((s, p) => s + p.weeklyWage, 0);
  const wageHeadroom = userClub.weeklyWageBudget - currentPayroll;
  const financeDelta =
    affordableCash && expectedWeeklyWage <= Math.max(wageHeadroom, userClub.weeklyWageBudget * 0.12)
      ? 8
      : affordableCash
        ? 0
        : -14;
  score += financeDelta;
  factors.push({
    label: 'Orçamento e folha',
    delta: financeDelta,
    detail: !affordableCash
      ? 'Custo supera o saldo atual disponível em caixa.'
      : financeDelta > 0
        ? 'Cabe no caixa e na folha semanal sem pressionar o clube.'
        : 'Cabe no caixa, mas aperta a margem da folha semanal.',
  });

  // 6) Personality & club reputation / adaptation
  const personality = computePlayerPersonality(player);
  const persDelta = personality.professionalism >= 72 ? 4 : personality.ego >= 80 ? -3 : 1;
  score += persDelta;
  factors.push({
    label: 'Personalidade',
    delta: persDelta,
    detail: `Profissionalismo ${personality.professionalism} · Ego ${personality.ego} · Pressão ${personality.pressureResistance}.`,
  });

  const repDiff = userClub.reputation - (player.overall - 2);
  const interestPct = Math.max(
    18,
    Math.min(
      98,
      Math.round(
        64 +
          repDiff * 1.4 +
          (modality === 'livre' ? 14 : modality === 'pre_contrato' ? 8 : 0) +
          (ovrGap >= 0 ? 8 : -8)
      )
    )
  );
  const adaptationPct = Math.max(
    45,
    Math.min(
      98,
      Math.round(
        (player.nationality === 'Brasil' ? 86 : 70) +
          (personality.professionalism - 65) * 0.25 -
          (player.age >= 32 ? 4 : 0)
      )
    )
  );
  const repDelta = interestPct >= 70 ? 5 : interestPct < 45 ? -6 : 0;
  score += repDelta;
  factors.push({
    label: 'Reputação e adaptação',
    delta: repDelta,
    detail: `Interesse estimado ${interestPct}% · Adaptação ${adaptationPct}% (${player.nationality}).`,
  });

  return {
    score: Math.max(15, Math.min(99, Math.round(score))),
    factors,
    adaptationPct,
    interestPct,
  };
}

export function projectMarketRows(state: GameState, userClub: Club): MarketTableRow[] {
  const shortlist = new Set(state.shortlistPlayerIds ?? []);
  const preContractIds = new Set(
    (state.pendingPreContracts ?? []).filter((pc) => !pc.settled).map((pc) => pc.playerId)
  );
  const scoutByPlayer = new Map<string, number>();
  for (const rep of state.youthScoutReports ?? []) {
    scoutByPlayer.set(rep.playerId, rep.confidencePct);
  }
  const compNameMap = new Map<string, string>();
  for (const c of state.competitions ?? []) {
    compNameMap.set(c.id, c.shortName ?? c.name);
  }

  const rows: MarketTableRow[] = [];

  // Free agents
  for (const p of state.freeAgents) {
    const signingFee = Math.round(p.weeklyWage * 4);
    const evalFit = evaluateProjectCompatibility(p, userClub, 'livre', signingFee, p.weeklyWage);
    const injCount = p.injuryHistoryCount ?? 0;
    const injuryRiskLabel: 'Baixo' | 'Médio' | 'Alto' =
      p.injuredDays > 0 || injCount >= 3 ? 'Alto' : injCount >= 1 || p.age >= 32 ? 'Médio' : 'Baixo';

    rows.push({
      id: p.id,
      player: p,
      clubId: null,
      clubName: 'Sem clube',
      clubShortName: 'LIVRE',
      leagueId: null,
      leagueName: 'Livre no mercado',
      nationality: p.nationality,
      position: p.position,
      positionLabel: POSITION_LABEL_PT[p.position],
      age: p.age,
      overall: p.overall,
      potential: p.potential,
      estimatedPrice: signingFee,
      expectedWeeklyWage: p.weeklyWage,
      contractYears: 0,
      availabilityLabel: 'Livre imediato',
      interestInClubPct: evalFit.interestPct,
      estimatedAdaptationPct: evalFit.adaptationPct,
      tacticalFitPct: computePlayerTacticCompatibility(p, userClub),
      scoutRating: scoutByPlayer.get(p.id) ?? null,
      injuryRiskLabel,
      negotiationStatus: 'Sem vínculo',
      releaseClauseAmount: null,
      modality: 'livre',
      modalityLabel: 'Livre',
      projectFitPct: evalFit.score,
      projectFitFactors: evalFit.factors,
      isShortlisted: shortlist.has(p.id),
      canBosman: false,
      canLoan: false,
    });
  }

  // Contracted players at rival clubs
  for (const club of state.clubs) {
    if (club.id === userClub.id) continue;
    const leagueName = compNameMap.get(club.leagueId) ?? club.leagueId;
    for (const p of club.players) {
      const canBosman = p.contractYears <= 1 && !preContractIds.has(p.id);
      const canLoan = Boolean(p.loanListed) || (!p.loanedOut && p.age <= 24);
      const modality: MarketModality = p.loanListed
        ? 'emprestimo'
        : canBosman
          ? 'pre_contrato'
          : 'compra';
      const estimatedPrice = p.transferListed
        ? Math.round(p.marketValue * 0.85)
        : Math.round(p.marketValue * 1.12);
      const expectedWeeklyWage = Math.round(p.weeklyWage * (canBosman ? 1.1 : 1.05));
      const evalFit = evaluateProjectCompatibility(
        p,
        userClub,
        modality,
        estimatedPrice,
        expectedWeeklyWage
      );
      const injCount = p.injuryHistoryCount ?? 0;
      const injuryRiskLabel: 'Baixo' | 'Médio' | 'Alto' =
        p.injuredDays > 0 || injCount >= 3 ? 'Alto' : injCount >= 1 || p.age >= 32 ? 'Médio' : 'Baixo';

      rows.push({
        id: p.id,
        player: p,
        clubId: club.id,
        clubName: club.name,
        clubShortName: club.shortName,
        leagueId: club.leagueId,
        leagueName,
        nationality: p.nationality,
        position: p.position,
        positionLabel: POSITION_LABEL_PT[p.position],
        age: p.age,
        overall: p.overall,
        potential: p.potential,
        estimatedPrice,
        expectedWeeklyWage,
        contractYears: p.contractYears,
        availabilityLabel: p.transferListed
          ? 'Transferível'
          : p.loanListed
            ? 'Emprestável'
            : canBosman
              ? 'Último ano (Bosman)'
              : 'Sob contrato',
        interestInClubPct: evalFit.interestPct,
        estimatedAdaptationPct: evalFit.adaptationPct,
        tacticalFitPct: computePlayerTacticCompatibility(p, userClub),
        scoutRating: scoutByPlayer.get(p.id) ?? null,
        injuryRiskLabel,
        negotiationStatus: preContractIds.has(p.id)
          ? 'Pré-contrato fechado'
          : p.transferListed
            ? 'Aberto a proposta'
            : 'Requer negociação',
        releaseClauseAmount: p.contractClauses?.releaseClauseAmount ?? null,
        modality,
        modalityLabel:
          modality === 'emprestimo'
            ? 'Empréstimo'
            : modality === 'pre_contrato'
              ? 'Pré-contrato'
              : 'Compra',
        projectFitPct: evalFit.score,
        projectFitFactors: evalFit.factors,
        isShortlisted: shortlist.has(p.id),
        canBosman,
        canLoan,
      });
    }
  }

  return rows;
}

// ============================================================================
// 3. CONTRACT & SQUAD PENDENCIES CENTER (Prioridade 3)
// ============================================================================

export type ContractPendencyActionKind =
  | 'renew'
  | 'conversation'
  | 'loan_list'
  | 'exercise_loan_option'
  | 'open_negotiations'
  | 'open_promises';

export interface ContractPendencyRow {
  id: string;
  urgency: 'Alta' | 'Média' | 'Baixa';
  urgencyWeight: number;
  playerId: string;
  playerName: string;
  positionLabel: string;
  problem: string;
  deadline: string;
  sportingImpact: string;
  financialImpact: string;
  recommendedAction: string;
  actionKind: ContractPendencyActionKind;
  loanId?: string;
}

export function projectContractPendencies(state: GameState, userClub: Club): ContractPendencyRow[] {
  const rows: ContractPendencyRow[] = [];
  const starterSet = new Set(userClub.startingIds);
  const avgWage =
    userClub.players.reduce((s, p) => s + p.weeklyWage, 0) / Math.max(1, userClub.players.length);

  for (const p of userClub.players) {
    const isStarter = starterSet.has(p.id);
    const posPt = POSITION_LABEL_PT[p.position];

    // 1) Expiring contract / Bosman risk
    if (p.contractYears <= 1) {
      rows.push({
        id: `exp-${p.id}`,
        urgency: isStarter || p.overall >= 72 ? 'Alta' : 'Média',
        urgencyWeight: isStarter || p.overall >= 72 ? 3 : 2,
        playerId: p.id,
        playerName: p.name,
        positionLabel: posPt,
        problem: isStarter
          ? 'Titular em último ano (risco de pré-contrato grátis)'
          : 'Contrato no último ano (elegível à Lei Bosman)',
        deadline: `Fim de ${state.seasonYear}`,
        sportingImpact: isStarter ? 'Alto — perda de titular sem reposição' : 'Médio — profundidade do elenco',
        financialImpact: `Risco de perder R$ ${(p.marketValue / 1_000_000).toFixed(1)}M de passe`,
        recommendedAction: 'Renovar agora',
        actionKind: 'renew',
      });
    }

    // 2) Dangerously low release clause
    const clause = p.contractClauses?.releaseClauseAmount;
    if (typeof clause === 'number' && clause > 0 && clause < p.marketValue * 0.9) {
      rows.push({
        id: `clause-${p.id}`,
        urgency: isStarter ? 'Alta' : 'Média',
        urgencyWeight: isStarter ? 3 : 2,
        playerId: p.id,
        playerName: p.name,
        positionLabel: posPt,
        problem: 'Multa rescisória abaixo do valor de mercado',
        deadline: 'Janela aberta',
        sportingImpact: isStarter ? 'Alto — rival pode ativar multa sem negociar' : 'Médio',
        financialImpact: `Multa R$ ${(clause / 1_000_000).toFixed(1)}M vs valor R$ ${(p.marketValue / 1_000_000).toFixed(1)}M`,
        recommendedAction: 'Renovar e subir multa',
        actionKind: 'renew',
      });
    }

    // 3) Unhappy player
    if (p.morale < 52) {
      rows.push({
        id: `morale-${p.id}`,
        urgency: p.morale < 40 ? 'Alta' : 'Média',
        urgencyWeight: p.morale < 40 ? 3 : 2,
        playerId: p.id,
        playerName: p.name,
        positionLabel: posPt,
        problem: `Insatisfeito no vestiário (moral ${Math.round(p.morale)}/100)`,
        deadline: 'Imediato',
        sportingImpact: 'Queda de entrosamento e rendimento em campo',
        financialImpact: 'Pode pedir transferência abaixo do valor',
        recommendedAction: 'Conversar com atleta',
        actionKind: 'conversation',
      });
    }

    // 4) U21 high-potential prospect with low minutes
    if (p.age <= 21 && p.potential >= 76 && !isStarter && p.appearances <= 1 && !p.loanedOut && !p.loanListed) {
      rows.push({
        id: `prospect-${p.id}`,
        urgency: 'Baixa',
        urgencyWeight: 1,
        playerId: p.id,
        playerName: p.name,
        positionLabel: posPt,
        problem: `Promessa Sub-21 sem minutos (${p.appearances} jogo · POT ${p.potential})`,
        deadline: 'Próxima janela',
        sportingImpact: 'Evolução desacelerada sem sequência de jogos',
        financialImpact: 'Subaproveitamento de ativo de base',
        recommendedAction: 'Listar p/ empréstimo',
        actionKind: 'loan_list',
      });
    }

    // 5) Incompatible high wage for reserve
    if (!isStarter && p.weeklyWage > avgWage * 1.45 && p.overall < 74) {
      rows.push({
        id: `wage-${p.id}`,
        urgency: 'Média',
        urgencyWeight: 2,
        playerId: p.id,
        playerName: p.name,
        positionLabel: posPt,
        problem: 'Salário incompatível com papel de reserva',
        deadline: 'Contínuo',
        sportingImpact: 'Baixo — peça de rotação',
        financialImpact: `Custa R$ ${Math.round(p.weeklyWage / 1000)}k/sem (+${Math.round(((p.weeklyWage / Math.max(1, avgWage)) - 1) * 100)}% acima da média)`,
        recommendedAction: 'Listar p/ empréstimo',
        actionKind: 'loan_list',
      });
    }
  }

  // 6) Expiring loans or loans with buy option
  for (const loan of state.loans ?? []) {
    if (loan.toClubId !== userClub.id && loan.fromClubId !== userClub.id) continue;
    const isIncoming = loan.toClubId === userClub.id;
    const hasBuyOpt = isIncoming && (loan.buyOptionFee ?? 0) > 0 && !loan.buyOptionExercised;
    if (loan.weeksRemaining <= 8 || hasBuyOpt) {
      rows.push({
        id: `loan-${loan.id}`,
        urgency: loan.weeksRemaining <= 4 ? 'Alta' : 'Média',
        urgencyWeight: loan.weeksRemaining <= 4 ? 3 : 2,
        playerId: loan.playerId,
        playerName: loan.playerName,
        positionLabel: 'EMP',
        problem: hasBuyOpt
          ? `Empréstimo com opção fixada (${loan.weeksRemaining} sem. restantes)`
          : isIncoming
            ? `Empréstimo chegando ao fim (${loan.weeksRemaining} sem.)`
            : `Atleta emprestado retorna em ${loan.weeksRemaining} sem.`,
        deadline: `${loan.weeksRemaining} semana(s)`,
        sportingImpact: isIncoming ? 'Saída de opção do elenco se não renovar/comprar' : 'Retorno ao grupo',
        financialImpact: hasBuyOpt
          ? `Opção fixada em R$ ${((loan.buyOptionFee ?? 0) / 1_000_000).toFixed(2)}M`
          : 'Reajuste de folha salarial no retorno',
        recommendedAction: hasBuyOpt ? 'Exercer opção' : 'Ver mercado',
        actionKind: hasBuyOpt ? 'exercise_loan_option' : 'open_negotiations',
        loanId: loan.id,
      });
    }
  }

  // 7) Active dressing room promises nearing deadline
  for (const pr of state.activePromises ?? []) {
    if (pr.status !== 'ativa') continue;
    const daysLeft = Math.max(0, pr.deadlineDay - state.currentDay);
    rows.push({
      id: `promise-${pr.id}`,
      urgency: daysLeft <= 7 ? 'Alta' : 'Média',
      urgencyWeight: daysLeft <= 7 ? 3 : 2,
      playerId: pr.playerId,
      playerName: pr.playerName,
      positionLabel: 'VEST',
      problem: `Promessa ativa: ${pr.label} (${pr.matchesFulfilled}/${pr.targetMatches})`,
      deadline: `Em ${daysLeft} dia(s)`,
      sportingImpact: 'Quebra reduz moral e confiança do grupo',
      financialImpact: 'Indireto (risco de pedido de saída)',
      recommendedAction: 'Ver vestiário',
      actionKind: 'open_promises',
    });
  }

  return rows.sort((a, b) => b.urgencyWeight - a.urgencyWeight || a.playerName.localeCompare(b.playerName, 'pt-BR'));
}

// ============================================================================
// 4. SCOUTING TABLE PROJECTION WITH CONFIDENCE MASKING (Prioridade 4)
// ============================================================================

export type ScoutStage = 'descoberto' | 'em_observacao' | 'parcial' | 'completo';

export interface ScoutingTableRow {
  id: string;
  playerId: string;
  playerName: string;
  regionName: string;
  age: number;
  position: PlayerPosition;
  positionLabel: string;
  overallDisplay: string;
  overallSort: number;
  potentialDisplay: string; // masked when confidencePct < 70
  potentialSort: number;
  confidencePct: number;
  stage: ScoutStage;
  stageLabel: string;
  estimatedCost: number | null;
  tacticalFitPct: number | null;
  personalitySummary: string; // 'Desconhecida' when confidence < 65
  daysRemaining: number | null;
  missionStatus: string;
  recommendation: string;
  sourceClubId: string | null;
  sourceClubName: string;
}

export function projectScoutingRows(state: GameState, userClub: Club): ScoutingTableRow[] {
  const regionMap = new Map(YOUTH_SCOUTING_REGIONS.map((r) => [r.id, r]));
  const assignMap = new Map((state.youthScoutAssignments ?? []).map((a) => [a.id, a]));
  const playerLookup = new Map<string, { player: Player; clubId: string | null }>();
  for (const fa of state.freeAgents) playerLookup.set(fa.id, { player: fa, clubId: null });
  for (const c of state.clubs) {
    for (const p of c.players) playerLookup.set(p.id, { player: p, clubId: c.id });
    for (const y of c.youthAcademy) playerLookup.set(y.id, { player: y, clubId: c.id });
  }

  const rows: ScoutingTableRow[] = [];

  for (const rep of state.youthScoutReports ?? []) {
    const reg = regionMap.get(rep.regionId);
    const assign = assignMap.get(rep.assignmentId);
    const live = playerLookup.get(rep.playerId);
    const conf = rep.confidencePct;

    const stage: ScoutStage =
      conf >= 82
        ? 'completo'
        : conf >= 62
          ? 'parcial'
          : assign?.status === 'active'
            ? 'em_observacao'
            : 'descoberto';
    const stageLabel =
      stage === 'completo'
        ? 'Relatório completo'
        : stage === 'parcial'
          ? 'Relatório parcial'
          : stage === 'em_observacao'
            ? 'Em observação'
            : 'Descoberto';

    const [ovrLo, ovrHi] = rep.estimatedOverallRange;
    const academyRange = academyRangeForReport(state, rep);
    const [potLo, potHi] = academyRange ?? rep.estimatedPotentialRange;
    const overallDisplay = conf >= 82 && live ? `${live.player.overall}` : `${ovrLo}–${ovrHi}`;
    // Strictly hide exact potential when confidence is low (< 70%)
    const potentialDisplay = academyRange
      ? formatAcademyPotentialObservation(academyRange)
      : conf >= 82 && live
        ? `${live.player.potential}`
        : conf >= 60
          ? `${potLo}–${potHi}`
          : `${Math.max(55, potLo - 4)}–${Math.min(95, potHi + 4)} (?)`;

    const personalitySummary =
      conf >= 65 && live
        ? (() => {
            const pers = computePlayerPersonality(live.player);
            return pers.professionalism >= 75
              ? 'Profissional'
              : pers.ambition >= 78
                ? 'Ambicioso'
                : pers.loyalty >= 75
                  ? 'Leal'
                  : 'Equilibrado';
          })()
        : 'Desconhecida';

    const tacticalFitPct = live ? computePlayerTacticCompatibility(live.player, userClub) : null;
    const daysRemaining = assign
      ? Math.max(0, assign.durationDays - assign.progressDays)
      : null;

    const recommendation =
      conf < 60
        ? 'Manter em observação'
        : potHi >= 82
          ? 'Prioridade de contratação'
          : potHi >= 76
            ? 'Acompanhar evolução'
            : 'Monitoramento secundário';

    rows.push({
      id: rep.id,
      playerId: rep.playerId,
      playerName: rep.playerName,
      regionName: reg?.name ?? rep.regionId,
      age: rep.age,
      position: rep.position,
      positionLabel: POSITION_LABEL_PT[rep.position],
      overallDisplay,
      overallSort: Math.round((ovrLo + ovrHi) / 2),
      potentialDisplay,
      potentialSort: Math.round((potLo + potHi) / 2),
      confidencePct: conf,
      stage,
      stageLabel,
      estimatedCost: live ? live.player.marketValue : null,
      tacticalFitPct,
      personalitySummary,
      daysRemaining,
      missionStatus:
        assign?.status === 'active'
          ? 'Ativa'
          : assign?.status === 'completed'
            ? 'Concluída'
            : assign?.status === 'cancelled'
              ? 'Cancelada'
              : 'Concluída',
      recommendation,
      sourceClubId: rep.sourceClubId,
      sourceClubName: rep.sourceClubName,
    });
  }

  return rows.sort((a, b) => b.confidencePct - a.confidencePct || b.potentialSort - a.potentialSort);
}

// ============================================================================
// 5. OPPONENT HEAD-TO-HEAD COMPARISON (Prioridade 5)
// ============================================================================

export interface OpponentMetricComparisonRow {
  id: string;
  indicator: string;
  userValue: string;
  opponentValue: string;
  advantage: 'user' | 'opponent' | 'even' | 'nd';
}

export interface OpponentComparisonSummary {
  userMatchesSample: number;
  opponentMatchesSample: number;
  rows: OpponentMetricComparisonRow[];
  vulnerableOpponentPlayer: { id: string; name: string; position: PlayerPosition; reason: string } | null;
  probableOpponentXI: Array<{ id: string; name: string; position: PlayerPosition; overall: number }>;
  probableOpponentBench: Array<{ id: string; name: string; position: PlayerPosition; overall: number }>;
  evidenceRecommendation: {
    hasEvidence: boolean;
    reason: string;
    label: string;
  };
}

function summarizeClubFixtures(clubId: string, fixtures: MatchFixture[]) {
  const played = fixtures.filter(
    (f) => f.played && (f.homeClubId === clubId || f.awayClubId === clubId)
  );
  if (played.length === 0) {
    return {
      count: 0,
      avgPossession: null as number | null,
      avgXG: null as number | null,
      avgXGA: null as number | null,
      avgShots: null as number | null,
      firstHalfGoals: null as number | null,
      concededAfter75: null as number | null,
    };
  }
  let possSum = 0;
  let possN = 0;
  let xgSum = 0;
  let xgaSum = 0;
  let xgN = 0;
  let shotsSum = 0;
  let shotsN = 0;
  let firstHalfGoals = 0;
  let concededAfter75 = 0;

  for (const f of played) {
    const isHome = f.homeClubId === clubId;
    if (f.stats) {
      possSum += isHome ? f.stats.homePossession : f.stats.awayPossession;
      possN += 1;
      shotsSum += isHome ? f.stats.homeShots : f.stats.awayShots;
      shotsN += 1;
      if (typeof f.stats.homeXG === 'number' && typeof f.stats.awayXG === 'number') {
        xgSum += isHome ? f.stats.homeXG : f.stats.awayXG;
        xgaSum += isHome ? f.stats.awayXG : f.stats.homeXG;
        xgN += 1;
      }
    }
    for (const ev of f.events ?? []) {
      if (ev.type === 'goal' || ev.type === 'penalty') {
        if (ev.clubId === clubId && ev.minute <= 45) firstHalfGoals += 1;
        if (ev.clubId !== clubId && ev.minute >= 75) concededAfter75 += 1;
      }
    }
  }

  return {
    count: played.length,
    avgPossession: possN > 0 ? Math.round(possSum / possN) : null,
    avgXG: xgN > 0 ? Number((xgSum / xgN).toFixed(2)) : null,
    avgXGA: xgN > 0 ? Number((xgaSum / xgN).toFixed(2)) : null,
    avgShots: shotsN > 0 ? Number((shotsSum / shotsN).toFixed(1)) : null,
    firstHalfGoals,
    concededAfter75,
  };
}

export function projectOpponentComparison(
  userClub: Club,
  opponent: Club,
  allFixtures: MatchFixture[]
): OpponentComparisonSummary {
  const u = summarizeClubFixtures(userClub.id, allFixtures);
  const o = summarizeClubFixtures(opponent.id, allFixtures);

  const cmp = (
    a: number | null,
    b: number | null,
    lowerIsBetter = false
  ): 'user' | 'opponent' | 'even' | 'nd' => {
    if (a === null || b === null) return 'nd';
    if (Math.abs(a - b) < 0.05) return 'even';
    const userBetter = lowerIsBetter ? a < b : a > b;
    return userBetter ? 'user' : 'opponent';
  };

  const rows: OpponentMetricComparisonRow[] = [
    {
      id: 'poss',
      indicator: 'Posse média',
      userValue: u.avgPossession !== null ? `${u.avgPossession}%` : 'N/D',
      opponentValue: o.avgPossession !== null ? `${o.avgPossession}%` : 'N/D',
      advantage: cmp(u.avgPossession, o.avgPossession),
    },
    {
      id: 'xg',
      indicator: 'xG criado por jogo',
      userValue: u.avgXG !== null ? u.avgXG.toFixed(2) : 'N/D',
      opponentValue: o.avgXG !== null ? o.avgXG.toFixed(2) : 'N/D',
      advantage: cmp(u.avgXG, o.avgXG),
    },
    {
      id: 'xga',
      indicator: 'xG cedido por jogo',
      userValue: u.avgXGA !== null ? u.avgXGA.toFixed(2) : 'N/D',
      opponentValue: o.avgXGA !== null ? o.avgXGA.toFixed(2) : 'N/D',
      advantage: cmp(u.avgXGA, o.avgXGA, true),
    },
    {
      id: 'shots',
      indicator: 'Finalizações por jogo',
      userValue: u.avgShots !== null ? u.avgShots.toFixed(1) : 'N/D',
      opponentValue: o.avgShots !== null ? o.avgShots.toFixed(1) : 'N/D',
      advantage: cmp(u.avgShots, o.avgShots),
    },
    {
      id: 'g1t',
      indicator: 'Gols no 1º tempo',
      userValue: u.firstHalfGoals !== null ? String(u.firstHalfGoals) : 'N/D',
      opponentValue: o.firstHalfGoals !== null ? String(o.firstHalfGoals) : 'N/D',
      advantage: cmp(u.firstHalfGoals, o.firstHalfGoals),
    },
    {
      id: 'gc75',
      indicator: 'Gols sofridos após 75 min',
      userValue: u.concededAfter75 !== null ? String(u.concededAfter75) : 'N/D',
      opponentValue: o.concededAfter75 !== null ? String(o.concededAfter75) : 'N/D',
      advantage: cmp(u.concededAfter75, o.concededAfter75, true),
    },
    {
      id: 'setup',
      indicator: 'Pressão · Linha defensiva',
      userValue: `${userClub.pressing} · ${userClub.defensiveLine}`,
      opponentValue: `${opponent.pressing} · ${opponent.defensiveLine}`,
      advantage: 'even',
    },
  ];

  const oppStarters = opponent.startingIds
    .map((id) => opponent.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));
  const starterIdSet = new Set(oppStarters.map((p) => p.id));
  const oppBench = opponent.players
    .filter((p) => !starterIdSet.has(p.id) && p.injuredDays <= 0 && p.suspensionMatches <= 0)
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 7);

  const vulnerable = [...oppStarters]
    .filter((p) => p.position !== 'GK')
    .sort((a, b) => (a.stamina * 0.4 + a.overall * 0.6) - (b.stamina * 0.4 + b.overall * 0.6))[0];

  const hasEvidence = o.count >= 1;
  const reason = !hasEvidence
    ? `Amostra de jogos insuficiente (${opponent.shortName} ainda sem partidas concluídas) — recomendação baseada no esquema ${opponent.formation} e força de elenco.`
    : (o.avgPossession ?? 50) >= 54
      ? `${opponent.shortName} registra ${o.avgPossession}% de posse média em ${o.count} jogo(s) — compactar linhas e explorar transição.`
      : (o.concededAfter75 ?? 0) >= 2
        ? `${opponent.shortName} sofreu ${o.concededAfter75} gol(s) após 75' — manter ritmo alto e renovar fôlego no 2º tempo.`
        : `${opponent.shortName} gera ${(o.avgXG ?? 0).toFixed(2)} xG/jogo em ${o.count} partida(s) — travar referência ofensiva e explorar brecha setorial.`;

  return {
    userMatchesSample: u.count,
    opponentMatchesSample: o.count,
    rows,
    vulnerableOpponentPlayer: vulnerable
      ? {
          id: vulnerable.id,
          name: vulnerable.shortName,
          position: vulnerable.position,
          reason:
            vulnerable.stamina < 75
              ? `Fôlego baixo (${Math.round(vulnerable.stamina)}%) · OVR ${vulnerable.overall}`
              : `Menor nota defensiva/OVR (${vulnerable.overall}) entre os titulares`,
        }
      : null,
    probableOpponentXI: oppStarters.map((p) => ({
      id: p.id,
      name: p.shortName,
      position: p.position,
      overall: p.overall,
    })),
    probableOpponentBench: oppBench.map((p) => ({
      id: p.id,
      name: p.shortName,
      position: p.position,
      overall: p.overall,
    })),
    evidenceRecommendation: {
      hasEvidence,
      reason,
      label: hasEvidence ? 'Recomendação com evidência de jogos' : 'Leitura pré-temporada (sem amostra de jogos)',
    },
  };
}

// ============================================================================
// 6. TACTICAL BOARD SIDE TABLE PROJECTION (Prioridade 6)
// ============================================================================

export interface TacticalPitchRow {
  slotIndex: number;
  playerId: string;
  playerName: string;
  slotPosition: PlayerPosition;
  slotPositionLabel: string;
  naturalPositionLabel: string;
  roleLabel: string;
  roleRating: number;
  stamina: number;
  familiarityPct: number;
  familiarityKind: 'Natural' | 'Treinada' | 'Improvisação' | 'Incompatível';
  fatigueRisk: 'Baixo' | 'Moderado' | 'Alto';
  defensiveCoverage: number;
  offensiveContribution: number;
  chemistryScore: number;
  sectorImpact: string;
}

export function projectTacticalPitchRows(club: Club): TacticalPitchRow[] {
  const slots = FORMATION_SLOTS[club.formation] ?? FORMATION_SLOTS['4-3-3'];
  const pMap = new Map(club.players.map((p) => [p.id, p]));
  const partnerships = computeClubPitchPartnerships(club);
  const partnerSumByPlayer = new Map<string, number>();
  for (const link of partnerships.links) {
    const bonus = link.level === 'forte' ? 12 : 6;
    partnerSumByPlayer.set(link.playerAId, (partnerSumByPlayer.get(link.playerAId) ?? 0) + bonus);
    partnerSumByPlayer.set(link.playerBId, (partnerSumByPlayer.get(link.playerBId) ?? 0) + bonus);
  }

  return club.startingIds.slice(0, 11).map((pid, idx) => {
    const p = pMap.get(pid);
    const slotPos = club.customSlots?.[idx]?.role ?? slots[idx] ?? 'CM';
    if (!p) {
      return {
        slotIndex: idx,
        playerId: pid,
        playerName: 'Vaga aberta',
        slotPosition: slotPos,
        slotPositionLabel: POSITION_LABEL_PT[slotPos],
        naturalPositionLabel: 'N/D',
        roleLabel: 'N/D',
        roleRating: 0,
        stamina: 0,
        familiarityPct: 0,
        familiarityKind: 'Incompatível',
        fatigueRisk: 'Alto',
        defensiveCoverage: 0,
        offensiveContribution: 0,
        chemistryScore: 0,
        sectorImpact: 'N/D',
      };
    }

    const fam = classifyPositionFamiliarity(p, slotPos);
    const fitMult = getPositionFitScore(p, slotPos);
    const roleAssignment = club.slotRoles?.[idx];
    const roleLabel = roleAssignment
      ? `${roleAssignment.roleId.replace(/_/g, ' ')} (${roleAssignment.duty})`
      : 'Padrão';
    const roleRating = Math.round(p.overall * fitMult);
    const a = p.attributes;
    const defensiveCoverage = Math.round(
      (slotPos === 'GK' ? a.gk : (a.def * 0.55 + (a.marking ?? a.def) * 0.25 + a.dec * 0.2)) * fitMult
    );
    const offensiveContribution = Math.round(
      (slotPos === 'GK' ? a.pas * 0.6 : (a.sho * 0.35 + a.pas * 0.35 + a.dri * 0.3)) * fitMult
    );
    const fatigueRisk: 'Baixo' | 'Moderado' | 'Alto' =
      p.stamina < 65 ? 'Alto' : p.stamina < 80 ? 'Moderado' : 'Baixo';
    const chemRaw = partnerSumByPlayer.get(p.id) ?? 0;
    const chemistryScore = Math.min(100, Math.round((club.cohesion ?? 75) * 0.7 + Math.min(30, chemRaw * 0.25)));
    const group = getPositionGroup(slotPos);
    const sectorImpact =
      fam.kind === 'Incompatível'
        ? `Queda no ${group} (-${Math.round((1 - fitMult) * 100)}%)`
        : fam.kind === 'Improvisação'
          ? `Ajuste no ${group}`
          : roleRating >= 76
            ? `Pilar do ${group}`
            : `Estável no ${group}`;

    return {
      slotIndex: idx,
      playerId: p.id,
      playerName: p.shortName,
      slotPosition: slotPos,
      slotPositionLabel: POSITION_LABEL_PT[slotPos],
      naturalPositionLabel: POSITION_LABEL_PT[p.position],
      roleLabel,
      roleRating,
      stamina: Math.round(p.stamina),
      familiarityPct: fam.pct,
      familiarityKind: fam.kind,
      fatigueRisk,
      defensiveCoverage,
      offensiveContribution,
      chemistryScore,
      sectorImpact,
    };
  });
}

// ============================================================================
// 7. TRAINING & FITNESS TABLE PROJECTION (Prioridade 7)
// ============================================================================

export interface TrainingSquadRow {
  playerId: string;
  playerName: string;
  positionLabel: string;
  age: number;
  overall: number;
  individualFocus: IndividualTrainingFocus;
  individualFocusLabel: string;
  intensityLabel: string;
  loadScore: number; // 0-100 derived from intensity + focus + stamina deficit
  fatigue: number;
  injuryRiskLabel: 'Baixo' | 'Moderado' | 'Alto';
  recentProgression: string; // from playerHistory or N/D
  satisfaction: number;
  expectedMinutes: 'Titular' | 'Rodízio' | 'Reserva';
  staffRecommendation: string;
}

export interface TrainingFocusMatrixRow {
  id: TrainingFocus;
  label: string;
  expectedGain: string;
  physicalCost: string;
  injuryRisk: string;
  tacticalBenefit: string;
  moraleEffect: string;
  nextMatchPrep: string;
}

export function projectTrainingFocusMatrix(): TrainingFocusMatrixRow[] {
  return TRAINING_MICROCYCLE_CATALOG.map((def) => ({
    id: def.id,
    label: def.label,
    expectedGain: def.targetAttribute,
    physicalCost: def.staminaDelta >= 0 ? `+${def.staminaDelta} fôlego/dia` : `${def.staminaDelta} fôlego/dia`,
    injuryRisk:
      def.injuryRiskMult <= 0.75
        ? 'Reduzido'
        : def.injuryRiskMult <= 1.0
          ? 'Normal'
          : `Elevado (${Math.round((def.injuryRiskMult - 1) * 100)}%+)`,
    tacticalBenefit:
      def.cohesionDelta > 0 ? `+${def.cohesionDelta} entrosamento` : 'Foco físico/individual',
    moraleEffect: def.moraleDelta > 0 ? `+${def.moraleDelta} moral` : def.moraleDelta < 0 ? `${def.moraleDelta} moral` : 'Neutro',
    nextMatchPrep: def.desc,
  }));
}

export function projectTrainingSquadRows(state: GameState, club: Club): TrainingSquadRow[] {
  const intensity = state.trainingIntensity ?? 'media';
  const intensityDef = TRAINING_INTENSITY_EFFECTS[intensity];
  const focusDef =
    TRAINING_MICROCYCLE_CATALOG.find((c) => c.id === state.trainingFocus) ??
    TRAINING_MICROCYCLE_CATALOG[0];
  const starterSet = new Set(club.startingIds);

  return club.players.map((p) => {
    const fatigue = Math.max(0, Math.min(100, Math.round(100 - p.stamina)));
    const baseLoad = intensity === 'alta' ? 78 : intensity === 'leve' ? 38 : 58;
    const focusAdj = focusDef.staminaDelta < 0 ? 12 : focusDef.staminaDelta >= 12 ? -18 : 0;
    const loadScore = Math.max(10, Math.min(100, Math.round(baseLoad + focusAdj + fatigue * 0.25)));
    const combinedRisk = intensityDef.injuryRiskMult * focusDef.injuryRiskMult * (1 + fatigue / 100);
    const injuryRiskLabel: 'Baixo' | 'Moderado' | 'Alto' =
      p.injuredDays > 0 || combinedRisk >= 1.55
        ? 'Alto'
        : combinedRisk >= 1.15
          ? 'Moderado'
          : 'Baixo';

    const hist = state.playerHistory?.[p.id]?.overallProgression;
    const recentProgression =
      hist && hist.length >= 2
        ? (() => {
            const diff = hist[hist.length - 1].overall - hist[hist.length - 2].overall;
            return diff > 0 ? `+${diff} OVR` : diff < 0 ? `${diff} OVR` : 'Estável (0)';
          })()
        : 'N/D';

    const indFocus: IndividualTrainingFocus = p.individualTraining ?? 'equilibrado';
    const expectedMinutes: 'Titular' | 'Rodízio' | 'Reserva' = starterSet.has(p.id)
      ? 'Titular'
      : p.squadRole === 'Rodízio'
        ? 'Rodízio'
        : 'Reserva';

    const staffRecommendation =
      p.injuredDays > 0
        ? `No DM (${p.injuredDays}d)`
        : fatigue >= 35
          ? 'Reduzir carga / descanso'
          : p.age <= 22 && p.potential > p.overall
            ? 'Priorizar evolução técnica'
            : expectedMinutes === 'Titular'
              ? 'Manter carga equilibrada'
              : 'Carga para ritmo de jogo';

    return {
      playerId: p.id,
      playerName: p.name,
      positionLabel: POSITION_LABEL_PT[p.position],
      age: p.age,
      overall: p.overall,
      individualFocus: indFocus,
      individualFocusLabel: INDIVIDUAL_TRAINING_LABELS[indFocus]?.label ?? 'Equilibrado',
      intensityLabel: intensityDef.label,
      loadScore,
      fatigue,
      injuryRiskLabel,
      recentProgression,
      satisfaction: Math.round(p.morale),
      expectedMinutes,
      staffRecommendation,
    };
  });
}

// ============================================================================
// 8. FINANCE LEDGER MONTHLY COMPARISON (Prioridade 8)
// ============================================================================

export interface FinanceMonthlyComparisonRow {
  id: string;
  categoryLabel: string;
  currentMonth: number;
  previousMonth: number;
  variation: number;
}

export interface FinanceProjectionSummary {
  currentCash: number;
  debt: number;
  situationLabel: string;
  monthlyRevenue: number;
  monthlyCosts: number;
  operatingResult: number;
  totalIncome: number;
  totalExpenses: number;
  weeklyPayroll: number;
  monthlyPayrollEstimate: number;
  sponsorMonthlyIncome: number;
  projectedCash30d: number;
  futureCommitments: number; // pending installments / pre-contract annual wages estimate
  monthlyComparison: FinanceMonthlyComparisonRow[];
  recentEntries: FinanceEntry[];
}

export function projectFinanceSummary(state: GameState, club: Club): FinanceProjectionSummary {
  const entries = (state.finances ?? []).filter((e) => !e.clubId || e.clubId === club.id);
  const currentMonthStart = Math.max(1, state.currentDay - 29);
  const prevMonthStart = Math.max(1, currentMonthStart - 30);

  let totalIncome = 0;
  let totalExpenses = 0;
  for (const e of entries) {
    if (e.amount >= 0) totalIncome += e.amount;
    else totalExpenses += Math.abs(e.amount);
  }

  const buckets: Array<{ id: string; label: string; cats: FinanceEntry['category'][] }> = [
    { id: 'salarios', label: 'Salários', cats: ['salarios'] },
    { id: 'bilheteria', label: 'Bilheteria', cats: ['bilheteria'] },
    { id: 'patrocinio', label: 'Patrocínio e TV', cats: ['patrocinio', 'transmissao'] },
    { id: 'transferencia', label: 'Transferências', cats: ['transferencia'] },
    { id: 'premiacao', label: 'Premiações', cats: ['premiacao'] },
    { id: 'operacional', label: 'Obras, Base e Operacional', cats: ['operacional', 'base', 'obra'] },
  ];

  const monthlyComparison: FinanceMonthlyComparisonRow[] = buckets.map((b) => {
    const catSet = new Set(b.cats);
    let currentMonth = 0;
    let previousMonth = 0;
    for (const e of entries) {
      if (!catSet.has(e.category)) continue;
      if (e.day >= currentMonthStart && e.day <= state.currentDay) {
        currentMonth += e.amount;
      } else if (e.day >= prevMonthStart && e.day < currentMonthStart) {
        previousMonth += e.amount;
      }
    }
    return {
      id: b.id,
      categoryLabel: b.label,
      currentMonth,
      previousMonth,
      variation: currentMonth - previousMonth,
    };
  });

  const books = evaluateCareerClubFinances(club);
  const weeklyPayroll = books.weeklyWageBill;
  const monthlyPayrollEstimate = books.monthlyWageBill + books.staffMonthly;
  const sponsorMonthlyIncome = books.sponsorMonthly;
  const pendingInstallments = (state.pendingInstallments ?? [])
    .filter((o) => !o.paid && o.payerClubId === club.id)
    .reduce((s, o) => s + o.amount, 0);
  const pendingBonuses = (state.appearanceBonuses ?? [])
    .filter((b) => !b.settled && b.payerClubId === club.id)
    .reduce((s, b) => s + b.amount, 0);
  const projectedCash30d = books.cash + books.operatingResult - pendingInstallments;

  return {
    currentCash: books.cash,
    debt: books.debt,
    situationLabel: books.situationLabel,
    monthlyRevenue: books.monthlyRevenue,
    monthlyCosts: books.monthlyCosts,
    operatingResult: books.operatingResult,
    totalIncome,
    totalExpenses,
    weeklyPayroll,
    monthlyPayrollEstimate,
    sponsorMonthlyIncome,
    projectedCash30d,
    futureCommitments: pendingInstallments + pendingBonuses,
    monthlyComparison,
    recentEntries: [...entries].sort((a, b) => b.day - a.day),
  };
}

// ============================================================================
// 9. STANDINGS ANALYTICS & CALENDAR CONGESTION (Prioridade 9)
// ============================================================================

export interface EnrichedStandingRow extends StandingRow {
  rank: number;
  xgFor: number | null;
  xgAgainst: number | null;
  squadValue: number;
  expectedRank: number;
  zoneLabel: string;
  nextThreeDifficulty: 'Fácil' | 'Médio' | 'Difícil' | 'N/D';
  remainingGames: number;
}

export function projectStandingsAnalytics(
  state: GameState,
  competitionId: string
): EnrichedStandingRow[] {
  const baseRows = computeStandings(state.clubs, state.fixtures, competitionId, state.competitions);
  const clubMap = new Map(state.clubs.map((c) => [c.id, c]));
  const comp = state.competitions?.find((c) => c.id === competitionId);
  const fixtures = comp?.fixtures ?? state.fixtures.filter((f) => (f.competitionId ?? state.leagueId) === competitionId);

  const squadValues = baseRows.map((r) => {
    const c = clubMap.get(r.clubId);
    const val = c ? c.players.reduce((s, p) => s + p.marketValue, 0) : 0;
    return { clubId: r.clubId, val };
  });
  const expectedRankMap = new Map<string, number>();
  [...squadValues]
    .sort((a, b) => b.val - a.val)
    .forEach((item, idx) => expectedRankMap.set(item.clubId, idx + 1));

  const promotedCount = comp?.rules?.promotedCount ?? 0;
  const relegatedCount = comp?.rules?.relegatedCount ?? 4;
  const totalTeams = baseRows.length;

  return baseRows.map((row, idx) => {
    const rank = idx + 1;
    let xgF = 0;
    let xgA = 0;
    let xgSamples = 0;
    let remainingGames = 0;
    const upcomingOppReps: number[] = [];

    for (const f of fixtures) {
      const isHome = f.homeClubId === row.clubId;
      const isAway = f.awayClubId === row.clubId;
      if (!isHome && !isAway) continue;
      if (f.played) {
        if (f.stats && typeof f.stats.homeXG === 'number' && typeof f.stats.awayXG === 'number') {
          xgF += isHome ? f.stats.homeXG : f.stats.awayXG;
          xgA += isHome ? f.stats.awayXG : f.stats.homeXG;
          xgSamples += 1;
        }
      } else {
        remainingGames += 1;
        if (upcomingOppReps.length < 3) {
          const opp = clubMap.get(isHome ? f.awayClubId : f.homeClubId);
          if (opp) upcomingOppReps.push(opp.reputation);
        }
      }
    }

    const avgOppRep =
      upcomingOppReps.length > 0
        ? upcomingOppReps.reduce((a, b) => a + b, 0) / upcomingOppReps.length
        : null;
    const nextThreeDifficulty: 'Fácil' | 'Médio' | 'Difícil' | 'N/D' =
      avgOppRep === null
        ? 'N/D'
        : avgOppRep >= 77
          ? 'Difícil'
          : avgOppRep >= 70
            ? 'Médio'
            : 'Fácil';

    const zoneLabel =
      rank === 1
        ? 'Líder'
        : promotedCount > 0 && rank <= promotedCount
          ? 'Acesso'
          : comp?.tier === 1 && rank <= 4
            ? 'G-4 Continental'
            : relegatedCount > 0 && rank > totalTeams - relegatedCount
              ? 'Z-4 Rebaixamento'
              : 'Meio de tabela';

    const c = clubMap.get(row.clubId);
    const squadValue = c ? c.players.reduce((s, p) => s + p.marketValue, 0) : 0;

    return {
      ...row,
      rank,
      xgFor: xgSamples > 0 ? Number(xgF.toFixed(1)) : null,
      xgAgainst: xgSamples > 0 ? Number(xgA.toFixed(1)) : null,
      squadValue,
      expectedRank: expectedRankMap.get(row.clubId) ?? rank,
      zoneLabel,
      nextThreeDifficulty,
      remainingGames,
    };
  });
}

export interface CalendarTableRow {
  fixtureId: string;
  day: number;
  dateLabel: string;
  competitionLabel: string;
  opponentName: string;
  opponentShort: string;
  venue: 'Casa' | 'Fora';
  restDays: number | null;
  difficulty: 'Fácil' | 'Médio' | 'Difícil';
  conflictLabel: string;
  rotationNeed: 'Baixa' | 'Moderada' | 'Alta';
  statusLabel: string;
  played: boolean;
}

export function projectCalendarRows(state: GameState, clubId: string): CalendarTableRow[] {
  const clubMap = new Map(state.clubs.map((c) => [c.id, c]));
  const compMap = new Map((state.competitions ?? []).map((c) => [c.id, c.shortName ?? c.name]));
  const userClub = clubMap.get(clubId);

  const allFixtures: MatchFixture[] = [];
  const seen = new Set<string>();
  const pushFix = (f: MatchFixture) => {
    if (seen.has(f.id)) return;
    if (f.homeClubId !== clubId && f.awayClubId !== clubId) return;
    seen.add(f.id);
    allFixtures.push(f);
  };
  for (const c of state.competitions ?? []) {
    for (const f of c.fixtures) pushFix(f);
  }
  for (const f of state.fixtures) pushFix(f);
  allFixtures.sort((a, b) => a.day - b.day);

  const dayCounts = new Map<number, number>();
  for (const f of allFixtures) {
    dayCounts.set(f.day, (dayCounts.get(f.day) ?? 0) + 1);
  }

  return allFixtures.map((f, idx) => {
    const isHome = f.homeClubId === clubId;
    const opp = clubMap.get(isHome ? f.awayClubId : f.homeClubId);
    const prev = idx > 0 ? allFixtures[idx - 1] : null;
    const restDays = prev ? Math.max(0, f.day - prev.day) : null;
    const repDiff = (opp?.reputation ?? 70) - (userClub?.reputation ?? 70);
    const difficulty: 'Fácil' | 'Médio' | 'Difícil' =
      repDiff >= 3 || (!isHome && repDiff >= -1)
        ? 'Difícil'
        : repDiff <= -5 && isHome
          ? 'Fácil'
          : 'Médio';
    const hasDoubleDay = (dayCounts.get(f.day) ?? 0) > 1;
    const isCongested = restDays !== null && restDays <= 3;
    const conflictLabel = hasDoubleDay
      ? 'Conflito no mesmo dia'
      : isCongested
        ? `Maratona (${restDays}d descanso)`
        : 'Normal';
    const rotationNeed: 'Baixa' | 'Moderada' | 'Alta' =
      hasDoubleDay || (restDays !== null && restDays <= 2)
        ? 'Alta'
        : isCongested
          ? 'Moderada'
          : 'Baixa';

    const statusLabel = f.played
      ? `${f.homeGoals ?? 0}–${f.awayGoals ?? 0}`
      : f.day === state.currentDay
        ? 'Hoje'
        : `Em ${Math.max(0, f.day - state.currentDay)}d`;

    return {
      fixtureId: f.id,
      day: f.day,
      dateLabel: formatCareerDate(f.day, state.seasonYear),
      competitionLabel: compMap.get(f.competitionId ?? state.leagueId) ?? 'Liga',
      opponentName: opp?.name ?? 'Adversário',
      opponentShort: opp?.shortName ?? 'ADV',
      venue: isHome ? 'Casa' : 'Fora',
      restDays,
      difficulty,
      conflictLabel,
      rotationNeed,
      statusLabel,
      played: f.played,
    };
  });
}

// ============================================================================
// 10. MANAGER MARKET TABLE PROJECTION
// ============================================================================

export interface ManagerMarketTableRow {
  id: string;
  offer: ManagerJobOpening;
  clubName: string;
  country: string;
  division: string;
  reputation: number;
  monthlySalary: number;
  durationMonths: number;
  budget: number;
  objective: string;
  pressureLabel: 'Baixa' | 'Média' | 'Alta';
  firingRiskLabel: 'Baixo' | 'Moderado' | 'Alto';
  coachFitPct: number;
  statusLabel: string;
  eligible: boolean;
}

export function projectManagerMarketRows(state: GameState): ManagerMarketTableRow[] {
  const clubMap = new Map(state.clubs.map((c) => [c.id, c]));
  const coachRep = state.coachHistory?.reputation ?? 65;

  return (state.managerJobOpenings ?? []).map((offer) => {
    const club = clubMap.get(offer.clubId);
    const eligible =
      offer.applicationStatus === 'offered' ||
      offer.kind !== 'vaga_aberta' ||
      coachRep + 8 >= offer.minReputation;
    const rep = club?.reputation ?? offer.reputation ?? offer.minReputation;
    const pressureLabel: 'Baixa' | 'Média' | 'Alta' =
      offer.pressureLevel ?? (rep >= 78 ? 'Alta' : rep >= 70 ? 'Média' : 'Baixa');
    const firingRiskLabel: 'Baixo' | 'Moderado' | 'Alto' =
      offer.firingRiskLevel ?? (rep >= 80 || club?.inCrisis ? 'Alto' : rep >= 72 ? 'Moderado' : 'Baixo');
    const styleMatch =
      club?.coachProfile === state.coach.philosophy ? 12 : 4;
    const coachFitPct = Math.max(
      35,
      Math.min(98, Math.round(68 + styleMatch + Math.max(-18, Math.min(18, coachRep - offer.minReputation))))
    );

    const statusLabel =
      offer.applicationStatus === 'offered'
        ? offer.kind === 'resgate'
          ? 'Proposta de resgate'
          : 'Proposta oficial'
        : offer.applicationStatus === 'applied'
          ? 'Entrevista pendente'
          : offer.applicationStatus === 'rejected'
            ? 'Recusado na entrevista'
            : eligible
              ? offer.kind === 'convite_direto'
                ? 'Convite direto'
                : offer.kind === 'resgate'
                  ? 'Proposta de resgate'
                  : 'Vaga aberta'
              : `Exige Rep. ${offer.minReputation}`;

    return {
      id: offer.id,
      offer,
      clubName: offer.clubName,
      country: club?.country ?? 'Brasil',
      division: offer.leagueName,
      reputation: rep,
      monthlySalary: offer.monthlySalary ?? Math.round(rep * 2_400),
      durationMonths: offer.durationMonths ?? 24,
      budget: offer.budget,
      objective: offer.targetObjective ?? offer.reason,
      pressureLabel,
      firingRiskLabel,
      coachFitPct,
      statusLabel,
      eligible,
    };
  });
}
