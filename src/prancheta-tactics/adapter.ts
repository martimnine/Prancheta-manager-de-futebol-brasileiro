/**
 * Adapter fino: conecta o estado real do Prancheta (Club/Player de
 * `src/game/types.ts`) aos tipos visuais da nova HUD tática.
 *
 * Não altera backend, store nem regras de negócio — apenas traduz
 * formação, elenco, condição, função/tarefa e coordenadas do campo.
 */
import type {
  Club,
  CustomTacticSlot,
  DefensiveLine,
  FieldWidth,
  FormationId,
  MatchTempo,
  Mentality,
  Player,
  PlayerDuty,
  PlayerPosition,
  Pressing,
  TacticalStyle,
} from '../game/types';
import { PLAYER_ROLES_BY_POSITION, getDefaultRoleForPosition } from '../game/cm16Systems';
import {
  buildPresetCustomSlots,
  getSimPositionGroup,
} from '../sim';
import type {
  CoachingReport,
  DutyCode,
  FormationDefinition,
  LineSector,
  PitchSlot,
  PranchetaPlayer,
  PranchetaPosition,
  SetPieceAssignments,
  TacticsSettings,
  ZoneHeatCell,
} from './types';

export type { AdvancedInstructionOption } from './advancedInstructions';
export { ADVANCED_INSTRUCTION_OPTIONS } from './advancedInstructions';

/* ------------------------------------------------------------------ */
/* Mapeamentos de enum real -> enum visual do pacote                   */
/* ------------------------------------------------------------------ */

const STYLE_TO_PKG: Record<TacticalStyle, TacticsSettings['style']> = {
  equilibrado: 'Equilíbrio',
  posse: 'Posse de Bola',
  'contra-ataque': 'Contra-Ataque',
  pressao_alta: 'Pressão Alta',
  bloco_baixo: 'Equilíbrio',
  pelas_laterais: 'Equilíbrio',
  jogo_direto: 'Equilíbrio',
};

const STYLE_FROM_PKG: Record<TacticsSettings['style'], TacticalStyle> = {
  Equilíbrio: 'equilibrado',
  'Posse de Bola': 'posse',
  'Contra-Ataque': 'contra-ataque',
  'Pressão Alta': 'pressao_alta',
};

const MENTALITY_TO_PKG: Record<Mentality, TacticsSettings['mentality']> = {
  defensiva: 'Defensiva',
  equilibrada: 'Equilibrada',
  ofensiva: 'Ofensiva',
};

const MENTALITY_FROM_PKG: Record<TacticsSettings['mentality'], Mentality> = {
  Defensiva: 'defensiva',
  Equilibrada: 'equilibrada',
  Ofensiva: 'ofensiva',
};

const TEMPO_TO_PKG: Record<MatchTempo, TacticsSettings['tempo']> = {
  lento: 'Lento',
  medio: 'Médio',
  rapido: 'Rápido',
};

const TEMPO_FROM_PKG: Record<TacticsSettings['tempo'], MatchTempo> = {
  Lento: 'lento',
  Médio: 'medio',
  Rápido: 'rapido',
};

const PRESSING_TO_PKG: Record<Pressing, TacticsSettings['pressing']> = {
  baixo: 'Baixa',
  medio: 'Média',
  alto: 'Alta',
};

const PRESSING_FROM_PKG: Record<TacticsSettings['pressing'], Pressing> = {
  Baixa: 'baixo',
  Média: 'medio',
  Alta: 'alto',
};

const WIDTH_TO_PKG: Record<FieldWidth, TacticsSettings['width']> = {
  fechada: 'Fechada',
  normal: 'Normal',
  aberta: 'Aberta',
};

const WIDTH_FROM_PKG: Record<TacticsSettings['width'], FieldWidth> = {
  Fechada: 'fechada',
  Normal: 'normal',
  Aberta: 'aberta',
};

const LINE_TO_PKG: Record<DefensiveLine, TacticsSettings['defensiveLine']> = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
};

const LINE_FROM_PKG: Record<TacticsSettings['defensiveLine'], DefensiveLine> = {
  Baixa: 'baixa',
  Média: 'media',
  Alta: 'alta',
};

const DUTY_TO_PKG: Record<PlayerDuty, DutyCode> = {
  defender: 'DEF',
  apoiar: 'APO',
  atacar: 'ATQ',
};

const DUTY_FROM_PKG: Record<DutyCode, PlayerDuty> = {
  DEF: 'defender',
  APO: 'apoiar',
  ATQ: 'atacar',
};

export function dutyToPkg(duty: PlayerDuty): DutyCode {
  return DUTY_TO_PKG[duty];
}

export function dutyFromPkg(duty: DutyCode): PlayerDuty {
  return DUTY_FROM_PKG[duty];
}

/* ------------------------------------------------------------------ */
/* Posições                                                            */
/* ------------------------------------------------------------------ */

const POS_TO_PKG: Record<PlayerPosition, PranchetaPosition> = {
  GK: 'GOL',
  CB: 'ZAG',
  LB: 'LE',
  RB: 'LD',
  DM: 'VOL',
  CM: 'MEI',
  AM: 'MEI',
  LW: 'PE',
  RW: 'PD',
  ST: 'ATA',
};

const POS_TO_SECTOR: Record<PlayerPosition, LineSector> = {
  GK: 'GK',
  CB: 'DEF',
  LB: 'DEF',
  RB: 'DEF',
  DM: 'MEI',
  CM: 'MEI',
  AM: 'MEI',
  LW: 'ATQ',
  RW: 'ATQ',
  ST: 'ATQ',
};

export function sectorOfPosition(pos: PlayerPosition): LineSector {
  return POS_TO_SECTOR[pos];
}

function corridorOfX(xPct: number): PitchSlot['corridor'] {
  return xPct < 36 ? 'E' : xPct > 64 ? 'D' : 'C';
}

/* ------------------------------------------------------------------ */
/* Conversão de coordenadas                                            */
/*                                                                     */
/* O motor real usa SVG horizontal 760x460: x = profundidade           */
/* (GK à esquerda -> ataque à direita), y = largura.                   */
/* A mesa nova é vertical: x% = largura, y% = profundidade             */
/* (0 = ataque no topo, 100 = GK na base).                             */
/* ------------------------------------------------------------------ */

export function svgToPitchPct(slot: CustomTacticSlot): { x: number; y: number } {
  return {
    x: Number(((slot.y / 460) * 100).toFixed(1)),
    y: Number((100 - (slot.x / 760) * 100).toFixed(1)),
  };
}

export function pitchPctToSvg(
  pct: { x: number; y: number },
  fallbackRole: PlayerPosition,
): CustomTacticSlot {
  return {
    x: Math.round(((100 - pct.y) / 100) * 760),
    y: Math.round((pct.x / 100) * 460),
    role: fallbackRole,
  };
}

/* ------------------------------------------------------------------ */
/* Jogador real -> jogador visual                                      */
/* ------------------------------------------------------------------ */

export interface PlayerVisualContext {
  slotIndex: number | null;
  slotPosition: PlayerPosition | null;
  isStarter: boolean;
  familiarity: number;
}

export function toPranchetaPlayer(
  player: Player,
  ctx: PlayerVisualContext,
  club: Club,
): PranchetaPlayer {
  const slotPos = ctx.slotPosition ?? player.position;
  const assignment =
    ctx.slotIndex !== null
      ? (club.slotRoles?.[ctx.slotIndex] ?? getDefaultRoleForPosition(slotPos))
      : getDefaultRoleForPosition(player.position);
  const roleDef =
    PLAYER_ROLES_BY_POSITION[slotPos]?.find((r) => r.id === assignment.roleId) ??
    PLAYER_ROLES_BY_POSITION[slotPos]?.[0];

  const attrs = player.attributes as unknown as Record<string, number> | undefined;
  const num = (key: string, fallback: number) => {
    const v = attrs?.[key];
    return typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : fallback;
  };

  return {
    id: player.id,
    number: player.shirtNumber ?? 10,
    name: player.shortName || player.name,
    position: POS_TO_PKG[slotPos],
    sector: POS_TO_SECTOR[slotPos],
    ovr: Math.round(player.overall),
    familiarity: Math.round(ctx.familiarity),
    condition: Math.round(player.stamina),
    role: roleDef?.label ?? player.position,
    availableRoles: (PLAYER_ROLES_BY_POSITION[slotPos] ?? []).map((r) => r.label),
    duty: DUTY_TO_PKG[assignment.duty],
    leadership: num('ldr', 70),
    penaltyRating: num('dec', Math.round(player.overall)),
    freeKickRating: num('pas', Math.round(player.overall)),
    cornerRating: num('crossing', num('pas', Math.round(player.overall))),
    matchRating: player.averageRating > 0 ? Number(player.averageRating.toFixed(1)) : null,
  };
}

/* ------------------------------------------------------------------ */
/* Formação real -> definição visual                                   */
/* ------------------------------------------------------------------ */

export function toFormationDefinition(
  formation: FormationId,
  slots: CustomTacticSlot[],
): FormationDefinition {
  const pitchSlots: PitchSlot[] = slots.map((slot, index) => {
    const pct = svgToPitchPct(slot);
    return {
      index,
      label: POS_TO_PKG[slot.role],
      sector: POS_TO_SECTOR[slot.role],
      x: pct.x,
      y: pct.y,
      corridor: corridorOfX(pct.x),
    };
  });

  let def = 0;
  let mei = 0;
  let atq = 0;
  slots.forEach((s) => {
    const grp = getSimPositionGroup(s.role);
    if (grp === 'DEF') def++;
    else if (grp === 'MID') mei++;
    else if (grp === 'FWD') atq++;
  });

  return {
    code: formation as FormationDefinition['code'],
    label: formation,
    structureLabel: `${def} DEF · ${mei} MEI · ${atq} ATA`,
    slots: pitchSlots,
  };
}

export function buildAllFormationDefinitions(
  activeFormation: FormationId,
  activeSlots: CustomTacticSlot[],
): FormationDefinition[] {
  const ALL: FormationId[] = [
    '4-3-3',
    '4-4-2',
    '3-5-2',
    '4-2-3-1',
    '5-4-1',
    '4-1-4-1',
    '3-4-3',
    '3-2-4-1',
    '4-2-2-2',
    '4-3-2-1',
  ];
  return ALL.map((f) =>
    f === activeFormation
      ? toFormationDefinition(f, activeSlots)
      : toFormationDefinition(f, buildPresetCustomSlots(f)),
  );
}

/* ------------------------------------------------------------------ */
/* Settings / bolas paradas reais <-> visuais                          */
/* ------------------------------------------------------------------ */

export function clubToSettings(
  club: Club,
  advancedInstructions: string[],
): TacticsSettings {
  return {
    formation: club.formation as TacticsSettings['formation'],
    style: STYLE_TO_PKG[club.tacticalStyle],
    mentality: MENTALITY_TO_PKG[club.mentality],
    tempo: TEMPO_TO_PKG[club.tempo],
    pressing: PRESSING_TO_PKG[club.pressing],
    width: WIDTH_TO_PKG[club.width ?? 'normal'],
    defensiveLine: LINE_TO_PKG[club.defensiveLine],
    advancedInstructions,
  };
}

export function settingsToPatch(
  next: TacticsSettings,
  prevFormation: FormationId,
): {
  formation?: FormationId;
  customSlots?: CustomTacticSlot[] | null;
  tacticalStyle: TacticalStyle;
  mentality: Mentality;
  tempo: MatchTempo;
  pressing: Pressing;
  width: FieldWidth;
  defensiveLine: DefensiveLine;
} {
  const formationChanged = next.formation !== prevFormation;
  return {
    ...(formationChanged
      ? { formation: next.formation as FormationId, customSlots: null }
      : {}),
    tacticalStyle: STYLE_FROM_PKG[next.style],
    mentality: MENTALITY_FROM_PKG[next.mentality],
    tempo: TEMPO_FROM_PKG[next.tempo],
    pressing: PRESSING_FROM_PKG[next.pressing],
    width: WIDTH_FROM_PKG[next.width],
    defensiveLine: LINE_FROM_PKG[next.defensiveLine],
  };
}

export function clubToSetPieces(club: Club, starters: Player[]): SetPieceAssignments {
  const firstId = starters[0]?.id ?? '';
  return {
    captainId: club.captainId ?? firstId,
    penaltyTakerId: club.penaltyTakerId ?? firstId,
    freeKickTakerId: club.freeKickTakerId ?? firstId,
    cornerTakerId: club.cornerTakerId ?? firstId,
  };
}

/* ------------------------------------------------------------------ */
/* Relatório visual a partir dos motores reais                         */
/* ------------------------------------------------------------------ */

export interface RealReportInputs {
  club: Club;
  starters: Player[];
  slots: CustomTacticSlot[];
  formation: FormationDefinition;
  cohesion: number;
  familiarityAvg: number;
  ratings: { atq: number; mei: number; def: number; ovr: number };
  zoneHeat: ZoneHeatCell[];
  synergyLinks: CoachingReport['synergyLinks'];
  strengths: CoachingReport['strengths'];
  opponentAlert: CoachingReport['opponentAlert'];
  setPieceBonus: number;
}

export function buildVisualReport(input: RealReportInputs): CoachingReport {
  const { def, mei, atq } = countSectors(input.slots);
  return {
    structureTitle: input.club.formation,
    structureSummary: input.formation.structureLabel,
    familiarityAvg: Math.round(input.familiarityAvg),
    chemistryScore: Math.round(input.club.cohesion ?? input.cohesion),
    formationQuality: Math.round(
      (input.ratings.atq + input.ratings.mei + input.ratings.def) / 3,
    ),
    ratings: {
      atq: Math.round(input.ratings.atq),
      mei: Math.round(input.ratings.mei),
      def: Math.round(input.ratings.def),
      ovr: Math.round(input.ratings.ovr),
    },
    sectorCounts: { def, mei, atq },
    corridors: corridorsOf(input.slots),
    balanceScore: {
      defensive: input.ratings.def,
      midfield: input.ratings.mei,
      offensive: input.ratings.atq,
    },
    setPieceBonus: Math.round(input.setPieceBonus),
    synergyPairsCount: input.synergyLinks.length,
    synergyLinks: input.synergyLinks,
    zoneHeat: input.zoneHeat,
    strengths: input.strengths,
    weaknesses: [],
    opponentAlert: input.opponentAlert,
  };
}

function countSectors(slots: CustomTacticSlot[]) {
  let def = 0;
  let mei = 0;
  let atq = 0;
  slots.forEach((s) => {
    const grp = getSimPositionGroup(s.role);
    if (grp === 'DEF') def++;
    else if (grp === 'MID') mei++;
    else if (grp === 'FWD') atq++;
  });
  return { def, mei, atq };
}

function corridorsOf(slots: CustomTacticSlot[]) {
  const c = { e: 0, c: 0, d: 0 };
  slots.forEach((s) => {
    const pct = svgToPitchPct(s);
    const corr = corridorOfX(pct.x);
    if (corr === 'E') c.e++;
    else if (corr === 'D') c.d++;
    else c.c++;
  });
  return c;
}
