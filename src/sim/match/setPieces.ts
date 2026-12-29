import type { SimClub } from '../types';

export type SimCornerAttackRoutine = 'primeiro_pau' | 'segundo_pau' | 'curto' | 'area';
export type SimFreeKickAttackRoutine = 'direto' | 'cruzamento' | 'ensaiada';
export type SimSetPieceDefenseMarking = 'zona' | 'individual' | 'mista';

export interface SimSetPieceTactics {
  cornerAttack: SimCornerAttackRoutine;
  freeKickAttack: SimFreeKickAttackRoutine;
  defensiveMarking: SimSetPieceDefenseMarking;
}

export const DEFAULT_SIM_SET_PIECE_TACTICS: SimSetPieceTactics = {
  cornerAttack: 'area',
  freeKickAttack: 'cruzamento',
  defensiveMarking: 'mista',
};

export interface SimSetPieceSimModifiers {
  attackMultiplier: number;
  defenseThreatMultiplier: number;
  attackBonus: number;
  defenseBonus: number;
  possessionBonus: number;
  summary: string;
}

export interface SimSetPieceSectorAdjustment {
  attackBonus?: number;
  midfieldBonus?: number;
  defenseBonus?: number;
  cohesionBonus?: number;
  multiplier?: number;
}

export interface SimSetPieceMatchAdjustments {
  home?: SimSetPieceSectorAdjustment;
  away?: SimSetPieceSectorAdjustment;
}

type SetPieceClubLike = Pick<
  SimClub,
  'players' | 'startingIds' | 'cornerTakerId' | 'freeKickTakerId' | 'setPieceTactics' | 'cohesion'
>;

const CORNER_LABEL: Record<SimCornerAttackRoutine, string> = {
  primeiro_pau: '1º Pau (Desvio)',
  segundo_pau: '2º Pau (Sobreposição)',
  curto: 'Escanteio Curto',
  area: 'Miolo da Área',
};

const FK_LABEL: Record<SimFreeKickAttackRoutine, string> = {
  direto: 'Chute Direto',
  cruzamento: 'Bola na Área',
  ensaiada: 'Jogada Ensaiada',
};

const DEF_LABEL: Record<SimSetPieceDefenseMarking, string> = {
  zona: 'Marcação por Zona',
  individual: 'Marcação Individual',
  mista: 'Marcação Mista',
};

export function resolveSimClubSetPieceTactics(
  club?: Pick<SimClub, 'setPieceTactics'> | null
): SimSetPieceTactics {
  return {
    cornerAttack: club?.setPieceTactics?.cornerAttack ?? DEFAULT_SIM_SET_PIECE_TACTICS.cornerAttack,
    freeKickAttack: club?.setPieceTactics?.freeKickAttack ?? DEFAULT_SIM_SET_PIECE_TACTICS.freeKickAttack,
    defensiveMarking:
      club?.setPieceTactics?.defensiveMarking ?? DEFAULT_SIM_SET_PIECE_TACTICS.defensiveMarking,
  };
}

/**
 * Pure deterministic calculation of how a club's set-piece routines interact with its squad attributes
 * (shooting, passing, physicality, defending) and the opponent's defensive marking.
 */
export function computeSimSetPieceModifiers(
  club: SetPieceClubLike,
  opponent?: Pick<SimClub, 'setPieceTactics'> | null
): SimSetPieceSimModifiers {
  const tactics = resolveSimClubSetPieceTactics(club);
  const oppTactics = resolveSimClubSetPieceTactics(opponent);

  const starterSet = new Set(club.startingIds);
  const starters = club.players.filter((p) => starterSet.has(p.id));
  const pool = starters.length > 0 ? starters : club.players;

  const avgPhy =
    pool.length > 0 ? pool.reduce((sum, p) => sum + p.attributes.phy, 0) / pool.length : 70;
  const avgDef =
    pool.length > 0 ? pool.reduce((sum, p) => sum + p.attributes.def, 0) / pool.length : 70;
  const avgPas =
    pool.length > 0 ? pool.reduce((sum, p) => sum + p.attributes.pas, 0) / pool.length : 70;

  const fkTaker =
    club.players.find((p) => p.id === club.freeKickTakerId) ??
    pool.slice().sort((a, b) => b.attributes.sho - a.attributes.sho)[0];
  const cornerTaker =
    club.players.find((p) => p.id === club.cornerTakerId) ??
    pool.slice().sort((a, b) => b.attributes.pas - a.attributes.pas)[0];

  const fkQuality = fkTaker ? (fkTaker.attributes.sho * 0.65 + fkTaker.attributes.pas * 0.35) / 100 : 0.72;
  const cornerQuality = cornerTaker ? cornerTaker.attributes.pas / 100 : 0.72;
  const chemistryFactor = Math.max(0.5, Math.min(1, (club.cohesion ?? 72) / 100));

  let attackDelta = 0;
  let possessionBonus = 0;

  if (tactics.cornerAttack === 'primeiro_pau') {
    attackDelta += (avgPhy - 68) * 0.0022 + (cornerQuality - 0.68) * 0.08;
    if (oppTactics.defensiveMarking === 'individual') attackDelta += 0.025;
    if (oppTactics.defensiveMarking === 'zona') attackDelta -= 0.015;
  } else if (tactics.cornerAttack === 'segundo_pau') {
    attackDelta += (avgPhy - 67) * 0.002 + (cornerQuality - 0.65) * 0.07;
    if (oppTactics.defensiveMarking === 'zona') attackDelta += 0.022;
  } else if (tactics.cornerAttack === 'curto') {
    possessionBonus += 0.02;
    attackDelta += (avgPas - 70) * 0.002 + (chemistryFactor - 0.65) * 0.05;
  } else {
    attackDelta += (avgPhy - 68) * 0.0025 + (cornerQuality - 0.66) * 0.06;
    if (oppTactics.defensiveMarking === 'individual') attackDelta -= 0.012;
  }

  if (tactics.freeKickAttack === 'direto') {
    attackDelta += (fkQuality - 0.7) * 0.14;
  } else if (tactics.freeKickAttack === 'ensaiada') {
    attackDelta += (chemistryFactor - 0.68) * 0.1 + (avgPas - 70) * 0.0015;
  } else {
    attackDelta += (avgPhy - 68) * 0.0018 + (cornerQuality - 0.68) * 0.05;
  }

  let defenseDelta = 0;
  if (tactics.defensiveMarking === 'zona') {
    defenseDelta -= (chemistryFactor - 0.65) * 0.08 + (avgDef - 68) * 0.0015;
  } else if (tactics.defensiveMarking === 'individual') {
    defenseDelta -= (avgPhy - 68) * 0.002 + (avgDef - 68) * 0.0018;
  } else {
    defenseDelta -= (avgDef - 68) * 0.0016 + (chemistryFactor - 0.65) * 0.04;
  }

  const attackMultiplier = Number(Math.max(0.94, Math.min(1.12, 1 + attackDelta)).toFixed(3));
  const defenseThreatMultiplier = Number(Math.max(0.9, Math.min(1.05, 1 + defenseDelta)).toFixed(3));
  const attackBonus = Number(((attackMultiplier - 1) * 100).toFixed(1));
  const defenseBonus = Number(((1 - defenseThreatMultiplier) * 100).toFixed(1));

  return {
    attackMultiplier,
    defenseThreatMultiplier,
    attackBonus,
    defenseBonus,
    possessionBonus,
    summary: `Escanteio: ${CORNER_LABEL[tactics.cornerAttack]} · Falta: ${FK_LABEL[tactics.freeKickAttack]} · Defesa: ${DEF_LABEL[tactics.defensiveMarking]}`,
  };
}

function toSectorBonus(mods: SimSetPieceSimModifiers): SimSetPieceSectorAdjustment {
  return {
    attackBonus: Number(((mods.attackMultiplier - 1) * 50).toFixed(2)),
    defenseBonus: Number(((1 - mods.defenseThreatMultiplier) * 50).toFixed(2)),
    midfieldBonus: Number((mods.possessionBonus * 40).toFixed(2)),
  };
}

function addSector(
  base: SimSetPieceSectorAdjustment | undefined,
  extra: SimSetPieceSectorAdjustment
): SimSetPieceSectorAdjustment {
  return {
    attackBonus: (base?.attackBonus ?? 0) + (extra.attackBonus ?? 0),
    midfieldBonus: (base?.midfieldBonus ?? 0) + (extra.midfieldBonus ?? 0),
    defenseBonus: (base?.defenseBonus ?? 0) + (extra.defenseBonus ?? 0),
    cohesionBonus: base?.cohesionBonus,
    multiplier: base?.multiplier,
  };
}

/** Adds set-piece threat to existing sector adjustments without consuming extra RNG. */
export function mergeSetPieceSectorAdjustments(
  home: SetPieceClubLike,
  away: SetPieceClubLike,
  existing?: SimSetPieceMatchAdjustments
): SimSetPieceMatchAdjustments {
  const homeMods = computeSimSetPieceModifiers(home, away);
  const awayMods = computeSimSetPieceModifiers(away, home);
  return {
    home: addSector(existing?.home, toSectorBonus(homeMods)),
    away: addSector(existing?.away, toSectorBonus(awayMods)),
  };
}
