import type {
  DecisionResult,
  OpponentCoachProfile,
  SimClub,
  SimPlayer,
  SimPosition,
  SimTactics,
} from '../types';
import {
  computePlayerEffective,
  getSimPositionGroup,
  isPlayerAvailableForMatch,
  resolveTacticalSlots,
} from '../match/ratings';

export interface LiveMatchSideState {
  club: SimClub;
  profile: OpponentCoachProfile;
  tactics: SimTactics;
  onPitchIds: string[]; // current slots (length <= 11; injured/red slots handled cleanly)
  benchIds: string[];
  staminaById: Record<string, number>;
  yellowCardedIds: Set<string>;
  redCardedIds: Set<string>;
  subsUsed: number;
  subStopsUsed: number;
  maxSubs: number;
  maxSubStops: number;
}

export interface PlannedSubstitution {
  outPlayerId: string;
  inPlayerId: string;
  slotIndex: number;
  reason: string;
}

export interface LiveCoachAdjustment {
  nextTactics: Partial<SimTactics>;
  substitutions: PlannedSubstitution[];
  reasons: string[];
}

function findBestReplacement(
  side: LiveMatchSideState,
  desiredGroups: Array<'GK' | 'DEF' | 'MID' | 'FWD'>,
  excludeBenchIds: Set<string>
): SimPlayer | null {
  const playerMap = new Map(side.club.players.map((p) => [p.id, p]));
  const candidates = side.benchIds
    .filter((id) => !excludeBenchIds.has(id))
    .map((id) => playerMap.get(id))
    .filter((p): p is SimPlayer => p !== undefined)
    .filter((p) => isPlayerAvailableForMatch(p));

  if (candidates.length === 0) return null;

  const preferred = candidates.filter((p) =>
    desiredGroups.includes(getSimPositionGroup(p.position))
  );
  const pool = preferred.length > 0 ? preferred : candidates;
  // Never replace outfield into GK unless desired is GK
  const safePool = desiredGroups.includes('GK')
    ? pool
    : pool.filter((p) => p.position !== 'GK');
  const finalPool = safePool.length > 0 ? safePool : pool;

  return finalPool.sort((a, b) => {
    const effA = computePlayerEffective(a, a.position, side.staminaById[a.id] ?? a.stamina).effective;
    const effB = computePlayerEffective(b, b.position, side.staminaById[b.id] ?? b.stamina).effective;
    return effB - effA;
  })[0] ?? null;
}

/**
 * Evaluates in-match substitutions & tactical shifts every 5 minutes or on goal / red card:
 * - Losing after 60': raise mentality, bring on attacker
 * - Winning after 75': drop mentality, reinforce midfield/defense
 * - Down to 10 men: sacrifice attacker, close lines
 * - Stamina < 55 or injured: forced/fitness sub
 * - Yellow-carded player with high pressing: evaluate cautionary sub
 * Respects competition sub limit (5 subs in 3 stops).
 */
export function evaluateLiveCoachAdjustment(
  side: LiveMatchSideState,
  minute: number,
  goalDiff: number, // selfGoals - oppGoals
  triggerReason: 'periodic' | 'goal' | 'red_card' | 'injury',
  injuredOnPitchId?: string
): DecisionResult<LiveCoachAdjustment> {
  const playerMap = new Map(side.club.players.map((p) => [p.id, p]));
  const slots = resolveTacticalSlots(side.tactics.formation, side.tactics.customSlots ?? side.club.customSlots);
  const reasons: string[] = [];
  const nextTactics: Partial<SimTactics> = {};
  const plannedSubs: PlannedSubstitution[] = [];
  const usedBenchThisStop = new Set<string>();

  const remainingSubs = Math.max(0, side.maxSubs - side.subsUsed);
  const canOpenStop = side.subStopsUsed < side.maxSubStops && remainingSubs > 0;
  let slotsLeftThisStop = canOpenStop ? Math.min(2, remainingSubs) : 0;

  const tryQueueSub = (
    outIdx: number,
    desiredGroups: Array<'GK' | 'DEF' | 'MID' | 'FWD'>,
    subReason: string
  ): boolean => {
    if (slotsLeftThisStop <= 0) return false;
    const outId = side.onPitchIds[outIdx];
    if (!outId || side.redCardedIds.has(outId)) return false;
    if (plannedSubs.some((s) => s.outPlayerId === outId)) return false;

    const replacement = findBestReplacement(side, desiredGroups, usedBenchThisStop);
    if (!replacement) return false;

    usedBenchThisStop.add(replacement.id);
    plannedSubs.push({
      outPlayerId: outId,
      inPlayerId: replacement.id,
      slotIndex: outIdx,
      reason: subReason,
    });
    slotsLeftThisStop--;
    reasons.push(subReason);
    return true;
  };

  // 1. Injured player immediately needs replacement
  if (injuredOnPitchId) {
    const injIdx = side.onPitchIds.indexOf(injuredOnPitchId);
    if (injIdx !== -1) {
      const slotPos: SimPosition = slots[injIdx] ?? 'CM';
      const grp = getSimPositionGroup(slotPos);
      tryQueueSub(
        injIdx,
        [grp],
        `Substituição forçada aos ${minute}': entrada por lesão.`
      );
    }
  }

  const coachDetails = side.club.aiCoachDetails;
  const reactionMinute =
    coachDetails?.subPattern === 'cedo' ? 50 : coachDetails?.subPattern === 'tardio' ? 70 : 60;
  const winHoldMinute =
    coachDetails?.subPattern === 'cedo' ? 70 : coachDetails?.subPattern === 'tardio' ? 80 : 75;

  // 2. Red card tactical reaction: sacrifice attacker, close lines (respecting redCardResponse)
  if (side.redCardedIds.size > 0 && (triggerReason === 'red_card' || side.tactics.mentality === 'ofensiva')) {
    const redPlan = coachDetails?.redCardResponse ?? 'fechar_linhas';
    if (side.tactics.mentality !== 'defensiva' && redPlan !== 'arriscar') {
      nextTactics.mentality = 'defensiva';
      nextTactics.defensiveLine = 'baixa';
      nextTactics.pressing = redPlan === 'contra_ataque' ? 'baixo' : 'medio';
      if (redPlan === 'contra_ataque') nextTactics.tacticalStyle = 'contra-ataque';
      reasons.push(`Com um a menos aos ${minute}', ${side.club.shortName} fecha as linhas e baixa a marcação.`);
    }
    if (slotsLeftThisStop > 0 && triggerReason === 'red_card' && redPlan !== 'arriscar') {
      const fwdIdx = side.onPitchIds.findIndex((id, i) => {
        if (side.redCardedIds.has(id)) return false;
        const p = playerMap.get(id);
        return p && (getSimPositionGroup(slots[i] ?? p.position) === 'FWD');
      });
      if (fwdIdx !== -1) {
        tryQueueSub(
          fwdIdx,
          ['DEF', 'MID'],
          `Após expulsão (${minute}'), sacrifica atacante para recompor setor defensivo.`
        );
      }
    }
  }

  // 3. Losing after reactionMinute: raise mentality & put on an attacker according to whenLosing
  if (goalDiff < 0 && minute >= reactionMinute && side.redCardedIds.size === 0) {
    const losingPlan = coachDetails?.whenLosing ?? 'pressionar';
    if (losingPlan !== 'manter_estrutura' && side.tactics.mentality !== 'ofensiva') {
      nextTactics.mentality = 'ofensiva';
      nextTactics.pressing = 'alto';
      nextTactics.tempo = losingPlan === 'abafar' ? 'rapido' : side.tactics.tempo;
      if (losingPlan === 'abafar') nextTactics.defensiveLine = 'alta';
      reasons.push(`Perdendo aos ${minute}', ${side.club.shortName} sobe a mentalidade e acelera o ritmo.`);
    }
    if (slotsLeftThisStop > 0) {
      // Find tired defender/midfielder to bring in attacker
      const replaceIdx = side.onPitchIds.findIndex((id, i) => {
        const p = playerMap.get(id);
        if (!p || side.redCardedIds.has(id)) return false;
        const g = getSimPositionGroup(slots[i] ?? p.position);
        const stam = side.staminaById[id] ?? p.stamina;
        return (g === 'MID' || g === 'DEF') && stam < 82;
      });
      if (replaceIdx !== -1) {
        tryQueueSub(
          replaceIdx,
          ['FWD', 'MID'],
          `Em desvantagem aos ${minute}', técnico lança atacante descansado.`
        );
      }
    }
  }

  // 4. Winning after winHoldMinute: pull back or control according to whenWinning
  if (goalDiff > 0 && minute >= winHoldMinute) {
    const winPlan = coachDetails?.whenWinning ?? 'retrancar';
    if (winPlan === 'retrancar' && side.tactics.mentality !== 'defensiva') {
      nextTactics.mentality = 'defensiva';
      nextTactics.defensiveLine = 'baixa';
      nextTactics.tempo = 'lento';
      reasons.push(`Vencendo aos ${minute}', ${side.club.shortName} segura o resultado e reforça o bloco.`);
    } else if (winPlan === 'controlar' && side.tactics.tempo !== 'lento') {
      nextTactics.mentality = 'equilibrada';
      nextTactics.tempo = 'lento';
      nextTactics.tacticalStyle = 'posse';
      reasons.push(`Vencendo aos ${minute}', ${side.club.shortName} cadencia o jogo com posse controlada.`);
    } else if (winPlan === 'contra_atacar' && side.tactics.tacticalStyle !== 'contra-ataque') {
      nextTactics.defensiveLine = 'baixa';
      nextTactics.tacticalStyle = 'contra-ataque';
      reasons.push(`Vencendo aos ${minute}', ${side.club.shortName} recua a linha para explorar contra-ataques.`);
    }
    if (slotsLeftThisStop > 0 && winPlan !== 'controlar') {
      const atkIdx = side.onPitchIds.findIndex((id, i) => {
        const p = playerMap.get(id);
        if (!p || side.redCardedIds.has(id)) return false;
        return getSimPositionGroup(slots[i] ?? p.position) === 'FWD';
      });
      if (atkIdx !== -1) {
        tryQueueSub(
          atkIdx,
          ['MID', 'DEF'],
          `Protegendo o placar (${minute}'), reforça o meio-campo no lugar de atacante.`
        );
      }
    }
  }

  // 5. Stamina < 55 -> substitute most fatigued player
  if (slotsLeftThisStop > 0 && minute >= 46) {
    let worstIdx = -1;
    let worstStamina = 55;
    side.onPitchIds.forEach((id, i) => {
      if (i === 0 || side.redCardedIds.has(id)) return; // keep GK unless injured
      const stam = side.staminaById[id] ?? playerMap.get(id)?.stamina ?? 100;
      if (stam < worstStamina) {
        worstStamina = stam;
        worstIdx = i;
      }
    });
    if (worstIdx !== -1) {
      const slotPos = slots[worstIdx] ?? 'CM';
      tryQueueSub(
        worstIdx,
        [getSimPositionGroup(slotPos)],
        `Troca física aos ${minute}': atleta com condição em ${Math.round(worstStamina)}%.`
      );
    }
  }

  // 6. Yellow-carded player + high pressing -> cautionary swap after 55'
  if (
    slotsLeftThisStop > 0 &&
    minute >= 55 &&
    (nextTactics.pressing ?? side.tactics.pressing) === 'alto'
  ) {
    const bookedIdx = side.onPitchIds.findIndex(
      (id, i) => i > 0 && side.yellowCardedIds.has(id) && !side.redCardedIds.has(id)
    );
    if (bookedIdx !== -1) {
      const slotPos = slots[bookedIdx] ?? 'CM';
      tryQueueSub(
        bookedIdx,
        [getSimPositionGroup(slotPos)],
        `Cautela com cartão amarelo sob pressão alta aos ${minute}'.`
      );
    }
  }

  return {
    value: {
      nextTactics,
      substitutions: plannedSubs,
      reasons,
    },
    reasons,
  };
}
