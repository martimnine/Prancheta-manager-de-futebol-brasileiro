import type {
  Club,
  CornerAttackRoutine,
  FreeKickAttackRoutine,
  SetPieceDefenseMarking,
  SetPieceTactics,
} from './types';

export const DEFAULT_SET_PIECE_TACTICS: SetPieceTactics = {
  cornerAttack: 'area',
  freeKickAttack: 'cruzamento',
  defensiveMarking: 'mista',
};

export const CORNER_ATTACK_OPTIONS: ReadonlyArray<{
  id: CornerAttackRoutine;
  label: string;
  desc: string;
}> = [
  {
    id: 'primeiro_pau',
    label: '1º Pau (Desvio)',
    desc: 'Bola fechada buscando desvio rápido no primeiro poste (+ameaça aérea).',
  },
  {
    id: 'segundo_pau',
    label: '2º Pau (Sobreposição)',
    desc: 'Cruzamento aberto para infiltração dos zagueiros e meias no lado oposto.',
  },
  {
    id: 'curto',
    label: 'Escanteio Curto',
    desc: 'Mantém posse, reduz contra-ataques rivais e busca triangulação na quina.',
  },
  {
    id: 'area',
    label: 'Miolo da Área',
    desc: 'Cobrança clássica na marca do pênalti buscando o melhor cabeceador.',
  },
];

export const FREE_KICK_ATTACK_OPTIONS: ReadonlyArray<{
  id: FreeKickAttackRoutine;
  label: string;
  desc: string;
}> = [
  {
    id: 'direto',
    label: 'Chute Direto',
    desc: 'Prioriza finalização direta do batedor oficial quando próximo à área.',
  },
  {
    id: 'cruzamento',
    label: 'Bola na Área',
    desc: 'Alça a bola para os jogadores de força física e estatura decidirem.',
  },
  {
    id: 'ensaiada',
    label: 'Jogada Ensaiada',
    desc: 'Passe vertical curto para surpreender a barreira (+precisão se entrosamento alto).',
  },
];

export const SET_PIECE_DEFENSE_OPTIONS: ReadonlyArray<{
  id: SetPieceDefenseMarking;
  label: string;
  desc: string;
}> = [
  {
    id: 'zona',
    label: 'Marcação por Zona',
    desc: 'Protege a pequena área contra desvios no 1º pau e escanteios fechados.',
  },
  {
    id: 'individual',
    label: 'Marcação Individual',
    desc: 'Cola nos cabeceadores rivais, eficaz contra bolas alçadas no miolo.',
  },
  {
    id: 'mista',
    label: 'Marcação Mista',
    desc: 'Combina proteção da pequena área com encaixe nos principais rivais.',
  },
];

export function resolveClubSetPieceTactics(club?: Pick<Club, 'setPieceTactics'> | null): SetPieceTactics {
  return {
    cornerAttack: club?.setPieceTactics?.cornerAttack ?? DEFAULT_SET_PIECE_TACTICS.cornerAttack,
    freeKickAttack: club?.setPieceTactics?.freeKickAttack ?? DEFAULT_SET_PIECE_TACTICS.freeKickAttack,
    defensiveMarking: club?.setPieceTactics?.defensiveMarking ?? DEFAULT_SET_PIECE_TACTICS.defensiveMarking,
  };
}

export interface SetPieceSimModifiers {
  /** Multiplier applied to set-piece / corner attack threat (0.94..1.12). */
  attackMultiplier: number;
  /** Multiplier applied to opponent set-piece threat (0.90..1.05, lower = better defense). */
  defenseThreatMultiplier: number;
  /** Human-readable attack bonus percentage (-6..+12) for Tactics HUD. */
  attackBonus: number;
  /** Human-readable defense solidity bonus percentage (-5..+10) for Tactics HUD. */
  defenseBonus: number;
  /** Slight possession shift for short corners (-0.01..+0.025). */
  possessionBonus: number;
  /** Human-readable tactical summary for pre-match & tactics screen. */
  summary: string;
}

/**
 * Pure deterministic calculation of how a club's set-piece routines interact with its squad attributes
 * (shooting, passing, physicality, defending) and the opponent's defensive marking.
 */
export function computeSetPieceModifiers(
  club: Pick<Club, 'players' | 'startingIds' | 'cornerTakerId' | 'freeKickTakerId' | 'setPieceTactics' | 'cohesion'>,
  opponent?: Pick<Club, 'setPieceTactics'> | null
): SetPieceSimModifiers {
  const tactics = resolveClubSetPieceTactics(club);
  const oppTactics = resolveClubSetPieceTactics(opponent);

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

  // Corner attack interaction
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
    // 'area'
    attackDelta += (avgPhy - 68) * 0.0025 + (cornerQuality - 0.66) * 0.06;
    if (oppTactics.defensiveMarking === 'individual') attackDelta -= 0.012;
  }

  // Free-kick attack interaction
  if (tactics.freeKickAttack === 'direto') {
    attackDelta += (fkQuality - 0.70) * 0.14;
  } else if (tactics.freeKickAttack === 'ensaiada') {
    attackDelta += (chemistryFactor - 0.68) * 0.10 + (avgPas - 70) * 0.0015;
  } else {
    // 'cruzamento'
    attackDelta += (avgPhy - 68) * 0.0018 + (cornerQuality - 0.68) * 0.05;
  }

  // Defensive set-piece solidity
  let defenseDelta = 0;
  if (tactics.defensiveMarking === 'zona') {
    defenseDelta -= (chemistryFactor - 0.65) * 0.08 + (avgDef - 68) * 0.0015;
  } else if (tactics.defensiveMarking === 'individual') {
    defenseDelta -= (avgPhy - 68) * 0.002 + (avgDef - 68) * 0.0018;
  } else {
    // 'mista'
    defenseDelta -= (avgDef - 68) * 0.0016 + (chemistryFactor - 0.65) * 0.04;
  }

  const attackMultiplier = Number(Math.max(0.94, Math.min(1.12, 1 + attackDelta)).toFixed(3));
  const defenseThreatMultiplier = Number(Math.max(0.90, Math.min(1.05, 1 + defenseDelta)).toFixed(3));
  const attackBonus = Number(((attackMultiplier - 1) * 100).toFixed(1));
  const defenseBonus = Number(((1 - defenseThreatMultiplier) * 100).toFixed(1));

  const cornerLabel =
    CORNER_ATTACK_OPTIONS.find((o) => o.id === tactics.cornerAttack)?.label ?? 'Miolo da Área';
  const fkLabel =
    FREE_KICK_ATTACK_OPTIONS.find((o) => o.id === tactics.freeKickAttack)?.label ?? 'Bola na Área';
  const defLabel =
    SET_PIECE_DEFENSE_OPTIONS.find((o) => o.id === tactics.defensiveMarking)?.label ?? 'Mista';

  return {
    attackMultiplier,
    defenseThreatMultiplier,
    attackBonus,
    defenseBonus,
    possessionBonus,
    summary: `Escanteio: ${cornerLabel} · Falta: ${fkLabel} · Defesa: ${defLabel}`,
  };
}
