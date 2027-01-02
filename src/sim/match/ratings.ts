import type {
  MatchImportance,
  SimClub,
  SimCustomTacticSlot,
  SimDuty,
  SimFormationId,
  SimPlayer,
  SimPosition,
  SimPositionGroup,
  SimTactics,
  SimTeamSectorRatings,
} from '../types';
import {
  computePitchZoneOccupancy,
  computePitchZoneRatingModifiers,
} from './pitchZones';

export const SIM_FORMATION_SLOTS: Record<SimFormationId, SimPosition[]> = {
  '4-3-3': ['GK', 'LB', 'CB', 'CB', 'RB', 'DM', 'CM', 'CM', 'LW', 'ST', 'RW'],
  '4-4-2': ['GK', 'LB', 'CB', 'CB', 'RB', 'LW', 'CM', 'CM', 'RW', 'ST', 'ST'],
  '3-5-2': ['GK', 'CB', 'CB', 'CB', 'LB', 'DM', 'CM', 'AM', 'RB', 'ST', 'ST'],
  '4-2-3-1': ['GK', 'LB', 'CB', 'CB', 'RB', 'DM', 'DM', 'LW', 'AM', 'RW', 'ST'],
  '5-4-1': ['GK', 'LB', 'CB', 'CB', 'CB', 'RB', 'LW', 'CM', 'CM', 'RW', 'ST'],
  '4-1-4-1': ['GK', 'LB', 'CB', 'CB', 'RB', 'DM', 'LW', 'CM', 'CM', 'RW', 'ST'],
  '3-4-3': ['GK', 'CB', 'CB', 'CB', 'LB', 'CM', 'CM', 'RB', 'LW', 'ST', 'RW'],
  '3-2-4-1': ['GK', 'CB', 'CB', 'CB', 'DM', 'DM', 'LW', 'CM', 'AM', 'RW', 'ST'],
  '4-2-2-2': ['GK', 'LB', 'CB', 'CB', 'RB', 'DM', 'DM', 'AM', 'AM', 'ST', 'ST'],
  '4-3-2-1': ['GK', 'LB', 'CB', 'CB', 'RB', 'DM', 'CM', 'CM', 'AM', 'AM', 'ST'],
};

export const FORMATION_PITCH_COORDS: Record<SimFormationId, Array<{ x: number; y: number }>> = {
  '4-3-3': [
    { x: 76, y: 230 },
    { x: 205, y: 78 },
    { x: 190, y: 175 },
    { x: 190, y: 285 },
    { x: 205, y: 382 },
    { x: 350, y: 230 },
    { x: 445, y: 140 },
    { x: 445, y: 320 },
    { x: 615, y: 92 },
    { x: 685, y: 230 },
    { x: 615, y: 368 },
  ],
  '4-4-2': [
    { x: 76, y: 230 },
    { x: 205, y: 78 },
    { x: 190, y: 175 },
    { x: 190, y: 285 },
    { x: 205, y: 382 },
    { x: 430, y: 82 },
    { x: 400, y: 185 },
    { x: 400, y: 275 },
    { x: 430, y: 378 },
    { x: 660, y: 165 },
    { x: 660, y: 295 },
  ],
  '3-5-2': [
    { x: 76, y: 230 },
    { x: 195, y: 120 },
    { x: 185, y: 230 },
    { x: 195, y: 340 },
    { x: 365, y: 72 },
    { x: 350, y: 195 },
    { x: 445, y: 230 },
    { x: 540, y: 175 },
    { x: 365, y: 388 },
    { x: 665, y: 165 },
    { x: 665, y: 295 },
  ],
  '4-2-3-1': [
    { x: 76, y: 230 },
    { x: 205, y: 78 },
    { x: 190, y: 175 },
    { x: 190, y: 285 },
    { x: 205, y: 382 },
    { x: 355, y: 170 },
    { x: 355, y: 290 },
    { x: 545, y: 92 },
    { x: 535, y: 230 },
    { x: 545, y: 368 },
    { x: 685, y: 230 },
  ],
  '5-4-1': [
    { x: 76, y: 230 },
    { x: 235, y: 68 },
    { x: 188, y: 145 },
    { x: 178, y: 230 },
    { x: 188, y: 315 },
    { x: 235, y: 392 },
    { x: 455, y: 84 },
    { x: 395, y: 180 },
    { x: 395, y: 280 },
    { x: 455, y: 376 },
    { x: 665, y: 230 },
  ],
  '4-1-4-1': [
    { x: 76, y: 230 },
    { x: 205, y: 78 },
    { x: 190, y: 175 },
    { x: 190, y: 285 },
    { x: 205, y: 382 },
    { x: 330, y: 230 },
    { x: 485, y: 76 },
    { x: 455, y: 178 },
    { x: 455, y: 282 },
    { x: 485, y: 384 },
    { x: 680, y: 230 },
  ],
  '3-4-3': [
    { x: 76, y: 230 },
    { x: 195, y: 120 },
    { x: 182, y: 230 },
    { x: 195, y: 340 },
    { x: 385, y: 74 },
    { x: 390, y: 185 },
    { x: 390, y: 275 },
    { x: 385, y: 386 },
    { x: 615, y: 92 },
    { x: 680, y: 230 },
    { x: 615, y: 368 },
  ],
  '3-2-4-1': [
    { x: 76, y: 230 },
    { x: 195, y: 120 },
    { x: 182, y: 230 },
    { x: 195, y: 340 },
    { x: 340, y: 170 },
    { x: 340, y: 290 },
    { x: 505, y: 76 },
    { x: 485, y: 178 },
    { x: 525, y: 282 },
    { x: 505, y: 384 },
    { x: 682, y: 230 },
  ],
  '4-2-2-2': [
    { x: 76, y: 230 },
    { x: 205, y: 78 },
    { x: 190, y: 175 },
    { x: 190, y: 285 },
    { x: 205, y: 382 },
    { x: 350, y: 170 },
    { x: 350, y: 290 },
    { x: 525, y: 148 },
    { x: 525, y: 312 },
    { x: 668, y: 168 },
    { x: 668, y: 292 },
  ],
  '4-3-2-1': [
    { x: 76, y: 230 },
    { x: 205, y: 78 },
    { x: 190, y: 175 },
    { x: 190, y: 285 },
    { x: 205, y: 382 },
    { x: 345, y: 230 },
    { x: 425, y: 138 },
    { x: 425, y: 322 },
    { x: 555, y: 160 },
    { x: 555, y: 300 },
    { x: 682, y: 230 },
  ],
};

export function buildPresetCustomSlots(formation: SimFormationId): SimCustomTacticSlot[] {
  const roles = SIM_FORMATION_SLOTS[formation];
  const coords = FORMATION_PITCH_COORDS[formation];
  return roles.map((role, idx) => ({
    x: coords[idx]?.x ?? 380,
    y: coords[idx]?.y ?? 230,
    role,
  }));
}

export function inferRoleFromPitchCoords(
  x: number,
  y: number,
  slotIndex?: number
): SimPosition {
  // Strictly 1 Goalkeeper slot in football: slot 0 is ALWAYS GK (any player, including an
  // emergency outfielder, can occupy slot 0), while slots 1..10 can NEVER become GK.
  if (slotIndex === 0) return 'GK';
  if (x < 285) {
    if (y < 128) return 'LB';
    if (y > 332) return 'RB';
    return 'CB';
  }
  if (x < 405) {
    if (y < 102) return 'LB';
    if (y > 358) return 'RB';
    return 'DM';
  }
  if (x < 510) {
    if (y < 112) return 'LW';
    if (y > 348) return 'RW';
    return 'CM';
  }
  if (x < 605) {
    if (y < 130) return 'LW';
    if (y > 330) return 'RW';
    return 'AM';
  }
  if (y < 136) return 'LW';
  if (y > 324) return 'RW';
  return 'ST';
}

/**
 * Enforces the universal football rule of strictly 1 Goalkeeper (slot 0) and 10 outfield
 * slots (slots 1..10), clamping outfield coordinates outside the goalkeeper box so legacy
 * or dragged custom tactics can never produce 2+ goalkeepers.
 */
export function sanitizeCustomTacticSlots(
  customSlots: SimCustomTacticSlot[] | null | undefined,
  formation: SimFormationId = '4-3-3'
): SimCustomTacticSlot[] | null {
  if (!Array.isArray(customSlots) || customSlots.length !== 11) return null;
  const fallback = buildPresetCustomSlots(formation);
  return customSlots.map((slot, idx) => {
    const rawX = Number.isFinite(slot?.x) ? slot.x : fallback[idx].x;
    const rawY = Number.isFinite(slot?.y) ? slot.y : fallback[idx].y;
    if (idx === 0) {
      return {
        x: Math.max(44, Math.min(130, rawX)),
        y: Math.max(150, Math.min(310, rawY)),
        role: 'GK',
      };
    }
    const clampedX = Math.max(134, Math.min(720, rawX));
    const clampedY = Math.max(36, Math.min(424, rawY));
    const safeRole: SimPosition =
      slot?.role && slot.role !== 'GK'
        ? slot.role
        : inferRoleFromPitchCoords(clampedX, clampedY, idx);
    return {
      x: clampedX,
      y: clampedY,
      role: safeRole,
    };
  });
}

export function resolveFormationPitchCoords(
  formation: SimFormationId,
  customSlots?: SimCustomTacticSlot[] | null
): Array<{ x: number; y: number }> {
  const sanitized = sanitizeCustomTacticSlots(customSlots, formation);
  if (sanitized) {
    return sanitized.map((s) => ({ x: s.x, y: s.y }));
  }
  return FORMATION_PITCH_COORDS[formation] ?? FORMATION_PITCH_COORDS['4-3-3'];
}

export function resolveTacticalSlots(
  formation: SimFormationId,
  customSlots?: SimCustomTacticSlot[] | null
): SimPosition[] {
  const sanitized = sanitizeCustomTacticSlots(customSlots, formation);
  if (sanitized) {
    return sanitized.map((s) => s.role);
  }
  return SIM_FORMATION_SLOTS[formation] ?? SIM_FORMATION_SLOTS['4-3-3'];
}

export function getSimPositionGroup(pos: SimPosition): SimPositionGroup {
  if (pos === 'GK') return 'GK';
  if (pos === 'CB' || pos === 'LB' || pos === 'RB') return 'DEF';
  if (pos === 'DM' || pos === 'CM' || pos === 'AM') return 'MID';
  return 'FWD';
}

/**
 * Position suitability multiplier from IA_DO_GAME.md:
 * exact 1.00; similar 0.92; improvised 0.80; GK on outfield / outfield in GK 0.50.
 */
export function getSimPositionFit(player: SimPlayer, slotPos: SimPosition): number {
  if (player.position === slotPos) return 1.0;
  if (player.position === 'GK' || slotPos === 'GK') return 0.5;
  if (player.secondaryPositions.includes(slotPos)) return 0.92;
  if (getSimPositionGroup(player.position) === getSimPositionGroup(slotPos)) return 0.92;
  return 0.8;
}

export function isPlayerAvailableForMatch(player: SimPlayer): boolean {
  return player.injuredDays <= 0 && player.suspensionMatches <= 0 && !player.loanedOut;
}

/**
 * efetivo = geral * posicao * condicao * moral * forma
 * - condicao: 0.70 + 0.30 * (stamina / 100)
 * - moral: 0.95 a 1.05
 * - forma: 0.95 a 1.05
 */
export function computePlayerEffective(
  player: SimPlayer,
  slotPos: SimPosition,
  currentStaminaOverride?: number
): {
  effective: number;
  positionFactor: number;
  conditionFactor: number;
  moraleFactor: number;
  formFactor: number;
} {
  const stamina = Math.max(0, Math.min(100, currentStaminaOverride ?? player.stamina));
  const positionFactor = isPlayerAvailableForMatch(player)
    ? getSimPositionFit(player, slotPos)
    : 0;
  const conditionFactor = 0.7 + 0.3 * (stamina / 100);
  const moraleFactor = 0.95 + (Math.max(0, Math.min(100, player.morale)) / 100) * 0.1;
  const formFactor = 0.95 + (Math.max(0, Math.min(100, player.form)) / 100) * 0.1;

  const effective = Number(
    (player.overall * positionFactor * conditionFactor * moraleFactor * formFactor).toFixed(2)
  );

  return {
    effective,
    positionFactor,
    conditionFactor,
    moraleFactor,
    formFactor,
  };
}

export function resolveMatchImportance(fixture?: {
  matchImportance?: MatchImportance;
  stageLabel?: string;
  isDerby?: boolean;
  competitionId?: string;
}): MatchImportance {
  if (fixture?.matchImportance) return fixture.matchImportance;
  if (fixture?.competitionId === 'amistoso') return 'amistoso';
  if (fixture?.stageLabel && /final|semi|quartas|oitavas|mata/i.test(fixture.stageLabel)) {
    return 'mata_mata';
  }
  if (fixture?.isDerby) return 'classico';
  return 'normal';
}

export function computeTeamSectorRatings(
  club: SimClub,
  options?: {
    isHome?: boolean;
    activePlayerIds?: string[];
    staminaById?: Record<string, number>;
    tacticsOverride?: Partial<SimTactics>;
    redCardedIds?: Set<string>;
    matchImportance?: MatchImportance;
    playerMap?: Map<string, SimPlayer>;
  }
): SimTeamSectorRatings {
  const isHome = options?.isHome ?? false;
  const matchImportance = options?.matchImportance ?? 'normal';
  const formation = options?.tacticsOverride?.formation ?? club.formation;
  const customSlots =
    options?.tacticsOverride?.customSlots !== undefined
      ? options.tacticsOverride.customSlots
      : options?.tacticsOverride?.formation && options.tacticsOverride.formation !== club.formation
        ? null
        : club.customSlots;
  const mentality = options?.tacticsOverride?.mentality ?? club.mentality;
  const pressing = options?.tacticsOverride?.pressing ?? club.pressing;
  const tacticalStyle = options?.tacticsOverride?.tacticalStyle ?? club.tacticalStyle;
  const defensiveLine = options?.tacticsOverride?.defensiveLine ?? club.defensiveLine;
  const tempo = options?.tacticsOverride?.tempo ?? club.tempo;
  const width = options?.tacticsOverride?.width ?? club.width ?? 'normal';

  const slots = resolveTacticalSlots(formation, customSlots);
  const pitchSlots =
    Array.isArray(customSlots) && customSlots.length === 11
      ? customSlots
      : buildPresetCustomSlots(formation);
  const candidateIds = options?.activePlayerIds ?? club.startingIds;
  const playerMap = options?.playerMap ?? new Map(club.players.map((p) => [p.id, p]));
  const onPitch = candidateIds
    .map((id) => playerMap.get(id))
    .filter((p): p is SimPlayer => p !== undefined && !options?.redCardedIds?.has(p.id));

  let gkSum = 0;
  let gkCount = 0;
  let defSum = 0;
  let defCount = 0;
  let midSum = 0;
  let midCount = 0;
  let fwdSum = 0;
  let fwdCount = 0;
  let fitSum = 0;
  let dutyAttackBias = 0;
  let dutyMidBias = 0;
  let dutyDefBias = 0;

  const effectiveByPlayerId: Record<string, number> = {};

  onPitch.forEach((player, idx) => {
    const slotPos = slots[idx] ?? player.position;
    const stamina = options?.staminaById?.[player.id] ?? player.stamina;
    const res = computePlayerEffective(player, slotPos, stamina);
    effectiveByPlayerId[player.id] = res.effective;
    fitSum += res.positionFactor;

    const assignedRole = club.slotRoles?.[idx];
    const duty: SimDuty | undefined =
      typeof assignedRole === 'string' ? assignedRole : assignedRole?.duty;
    if (idx > 0 && duty) {
      if (duty === 'atacar') {
        dutyAttackBias += 0.008;
        dutyDefBias -= 0.005;
      } else if (duty === 'defender') {
        dutyDefBias += 0.008;
        dutyAttackBias -= 0.005;
      } else {
        dutyMidBias += 0.005;
      }
    }

    const group = getSimPositionGroup(slotPos);
    if (group === 'GK') {
      gkSum += res.effective;
      gkCount++;
    } else if (group === 'DEF') {
      defSum += res.effective;
      defCount++;
    } else if (group === 'MID') {
      midSum += res.effective;
      midCount++;
    } else {
      fwdSum += res.effective;
      fwdCount++;
    }
  });

  // Penalty for playing with fewer than 11 (e.g. red card)
  const missingPlayers = Math.max(0, 11 - onPitch.length);
  const numericalPenalty = Math.max(0.7, 1 - missingPlayers * 0.08);

  // Formation structural density trade-offs (4-3-3 is baseline 4 DEF, 3 MID, 3 FWD)
  const defStructureMult = defCount >= 5 ? 1.04 : defCount <= 3 ? 0.96 : 1.0;
  const midStructureMult = midCount >= 5 ? 1.045 : midCount === 4 ? 1.02 : midCount <= 2 ? 0.955 : 1.0;
  const fwdStructureMult = fwdCount >= 3 ? 1.025 : fwdCount === 2 ? 1.0 : 0.97;

  let attack = (fwdCount > 0 ? fwdSum / fwdCount : 55) * numericalPenalty * fwdStructureMult;
  let midfield = (midCount > 0 ? midSum / midCount : 55) * numericalPenalty * midStructureMult;
  let defense = (defCount > 0 ? defSum / defCount : 55) * numericalPenalty * defStructureMult;
  const goalkeeper = gkCount > 0 ? gkSum / gkCount : 42;

  const avgFit = fitSum / Math.max(1, onPitch.length);
  const baseCohesion = club.cohesion ?? 78;
  const familiarity = club.tacticalFamiliarity ?? baseCohesion;
  const cohesion = Math.round(avgFit * 100 * 0.55 + baseCohesion * 0.45);
  const cohesionMult = 0.94 + (cohesion / 100) * 0.09;
  const familiarityMult = 0.96 + (Math.max(30, Math.min(100, familiarity)) / 100) * 0.05;
  attack *= cohesionMult * familiarityMult * Math.max(0.92, Math.min(1.08, 1 + dutyAttackBias));
  midfield *= cohesionMult * familiarityMult * Math.max(0.92, Math.min(1.08, 1 + dutyMidBias));
  defense *= cohesionMult * familiarityMult * Math.max(0.92, Math.min(1.08, 1 + dutyDefBias));

  const reasons: string[] = [];

  // Custom tactical board spatial height & sector distribution feedback
  if (Array.isArray(customSlots) && customSlots.length === 11) {
    const outfield = customSlots.filter((s) => s.role !== 'GK');
    const avgX =
      outfield.reduce((sum, s) => sum + s.x, 0) / Math.max(1, outfield.length);
    const ys = outfield.map((s) => s.y);
    const spreadY = ys.length > 1 ? Math.max(...ys) - Math.min(...ys) : 200;

    if (avgX >= 475) {
      attack *= 1.03;
      defense *= 0.97;
      reasons.push(`${club.shortName}: prancheta livre avançada empurra o bloco (+3% ATQ, -3% DEF).`);
    } else if (avgX <= 360) {
      defense *= 1.03;
      attack *= 0.97;
      reasons.push(`${club.shortName}: prancheta livre compactada atrás (+3% DEF, -3% ATQ).`);
    }
    if (spreadY >= 310) {
      attack *= 1.02;
      midfield *= 0.98;
    } else if (spreadY <= 195) {
      midfield *= 1.02;
      attack *= 0.98;
    }
  }

  const zoneOccupancy = computePitchZoneOccupancy(formation, pitchSlots, candidateIds);
  const zoneModifiers = computePitchZoneRatingModifiers(zoneOccupancy, club.shortName);
  attack *= zoneModifiers.attack;
  midfield *= zoneModifiers.midfield;
  defense *= zoneModifiers.defense;
  reasons.push(...zoneModifiers.reasons);

  // Mentality trade-offs
  if (mentality === 'ofensiva') {
    attack *= 1.07;
    defense *= 0.93;
    reasons.push(`${club.shortName}: mentalidade ofensiva amplia criação (+7% ATQ) mas expõe a zaga (-7% DEF).`);
  } else if (mentality === 'defensiva') {
    defense *= 1.08;
    attack *= 0.92;
    reasons.push(`${club.shortName}: postura defensiva fecha espaços (+8% DEF) com menos volume ofensivo (-8% ATQ).`);
  }

  // Pressing trade-offs
  if (pressing === 'alto') {
    midfield *= 1.05;
    reasons.push(`${club.shortName}: pressão alta disputa mais bolas no meio (+5% MEI), exigindo fôlego.`);
  } else if (pressing === 'baixo') {
    defense *= 1.02;
    midfield *= 0.97;
  }

  // Defensive line trade-offs
  if (defensiveLine === 'alta') {
    midfield *= 1.04;
    defense *= 0.97;
  } else if (defensiveLine === 'baixa') {
    defense *= 1.04;
    midfield *= 0.98;
  }

  // Tempo trade-offs
  if (tempo === 'rapido') {
    attack *= 1.015;
    midfield *= 0.99;
  } else if (tempo === 'lento') {
    midfield *= 1.02;
    attack *= 0.985;
  }

  // Width trade-offs: wide improves wing play/crosses, opens central midfield
  if (width === 'aberta') {
    attack *= 1.03;
    midfield *= 0.95;
  } else if (width === 'fechada') {
    midfield *= 1.04;
    attack *= 0.98;
  }

  // Tactical style nuances
  if (tacticalStyle === 'posse') {
    midfield *= 1.04;
  } else if (tacticalStyle === 'contra-ataque') {
    attack *= 1.03;
    defense *= 1.02;
    midfield *= 0.96;
  } else if (tacticalStyle === 'pressao_alta') {
    midfield *= 1.03;
    attack *= 1.02;
  } else if (tacticalStyle === 'bloco_baixo') {
    defense *= 1.05;
  } else if (tacticalStyle === 'pelas_laterais') {
    attack *= 1.03;
  } else if (tacticalStyle === 'jogo_direto') {
    attack *= 1.02;
    midfield *= 0.98;
  }

  // Home advantage & Match importance
  if (isHome) {
    const homeMult =
      matchImportance === 'classico' || matchImportance === 'mata_mata'
        ? 1.05
        : matchImportance === 'amistoso'
          ? 1.02
          : 1.04;
    midfield *= homeMult;
    attack *= homeMult;
    reasons.push(`${club.shortName}: fator casa concede +${Math.round((homeMult - 1) * 100)}% em meio-campo e ataque.`);
  } else if (matchImportance === 'decisivo' || matchImportance === 'mata_mata') {
    defense *= 1.01;
  }

  return {
    attack: Math.max(10, Math.min(100, Number(attack.toFixed(2)))),
    midfield: Math.max(10, Math.min(100, Number(midfield.toFixed(2)))),
    defense: Math.max(10, Math.min(100, Number(defense.toFixed(2)))),
    goalkeeper: Math.max(10, Math.min(100, Number(goalkeeper.toFixed(2)))),
    cohesion,
    effectiveByPlayerId,
    reasons,
  };
}

