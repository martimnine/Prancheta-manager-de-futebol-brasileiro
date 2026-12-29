import type { SimCustomTacticSlot, SimFormationId, SimPosition } from '../types';

export type PitchThird = 'defesa' | 'meio' | 'ataque';
export type PitchLane = 'esquerda' | 'centro' | 'direita';
export type PitchZoneId =
  | 'gol'
  | 'defesa_esquerda'
  | 'defesa_centro'
  | 'defesa_direita'
  | 'meio_esquerda'
  | 'meio_centro'
  | 'meio_direita'
  | 'ataque_esquerda'
  | 'ataque_centro'
  | 'ataque_direita';

export interface PitchZoneDefinition {
  id: PitchZoneId;
  label: string;
  shortLabel: string;
  third: PitchThird | 'gol';
  lane: PitchLane | 'gol';
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PitchSlotGeometry {
  x: number;
  y: number;
  role: SimPosition;
}

export interface PitchZoneOccupant {
  slotIndex: number;
  playerId: string | null;
  role: SimPosition;
  x: number;
  y: number;
}

export interface PitchZoneCell {
  id: PitchZoneId;
  label: string;
  shortLabel: string;
  occupants: PitchZoneOccupant[];
}

export interface PitchZoneOccupancy {
  formation: SimFormationId;
  cells: PitchZoneCell[];
  byZone: Record<PitchZoneId, PitchZoneOccupant[]>;
  thirdCounts: Record<PitchThird, number>;
  laneCounts: Record<PitchLane, number>;
  attackLaneCoverage: number;
  midLaneCoverage: number;
  defenseLaneCoverage: number;
  stackedZones: PitchZoneId[];
  emptyCriticalZones: PitchZoneId[];
  summary: string;
  notes: string[];
}

export interface PitchZoneRatingModifiers {
  attack: number;
  midfield: number;
  defense: number;
  reasons: string[];
}

const THIRD_X = {
  defesaMax: 285,
  meioMax: 510,
} as const;

const LANE_Y = {
  esquerdaMax: 154,
  centroMax: 306,
} as const;

const ZONE_ORDER: PitchZoneId[] = [
  'gol',
  'defesa_esquerda',
  'defesa_centro',
  'defesa_direita',
  'meio_esquerda',
  'meio_centro',
  'meio_direita',
  'ataque_esquerda',
  'ataque_centro',
  'ataque_direita',
];

export const PITCH_ZONE_DEFINITIONS: PitchZoneDefinition[] = [
  {
    id: 'gol',
    label: 'Área do goleiro',
    shortLabel: 'GOL',
    third: 'gol',
    lane: 'gol',
    x: 20,
    y: 130,
    width: 108,
    height: 200,
  },
  {
    id: 'defesa_esquerda',
    label: 'Defesa esquerda',
    shortLabel: 'DE',
    third: 'defesa',
    lane: 'esquerda',
    x: 20,
    y: 20,
    width: 265,
    height: 134,
  },
  {
    id: 'defesa_centro',
    label: 'Defesa central',
    shortLabel: 'DC',
    third: 'defesa',
    lane: 'centro',
    x: 20,
    y: 154,
    width: 265,
    height: 152,
  },
  {
    id: 'defesa_direita',
    label: 'Defesa direita',
    shortLabel: 'DD',
    third: 'defesa',
    lane: 'direita',
    x: 20,
    y: 306,
    width: 265,
    height: 134,
  },
  {
    id: 'meio_esquerda',
    label: 'Meio esquerda',
    shortLabel: 'ME',
    third: 'meio',
    lane: 'esquerda',
    x: 285,
    y: 20,
    width: 225,
    height: 134,
  },
  {
    id: 'meio_centro',
    label: 'Meio central',
    shortLabel: 'MC',
    third: 'meio',
    lane: 'centro',
    x: 285,
    y: 154,
    width: 225,
    height: 152,
  },
  {
    id: 'meio_direita',
    label: 'Meio direita',
    shortLabel: 'MD',
    third: 'meio',
    lane: 'direita',
    x: 285,
    y: 306,
    width: 225,
    height: 134,
  },
  {
    id: 'ataque_esquerda',
    label: 'Ataque esquerda',
    shortLabel: 'AE',
    third: 'ataque',
    lane: 'esquerda',
    x: 510,
    y: 20,
    width: 230,
    height: 134,
  },
  {
    id: 'ataque_centro',
    label: 'Ataque central',
    shortLabel: 'AC',
    third: 'ataque',
    lane: 'centro',
    x: 510,
    y: 154,
    width: 230,
    height: 152,
  },
  {
    id: 'ataque_direita',
    label: 'Ataque direita',
    shortLabel: 'AD',
    third: 'ataque',
    lane: 'direita',
    x: 510,
    y: 306,
    width: 230,
    height: 134,
  },
];

const ZONE_LABEL: Record<PitchZoneId, string> = Object.fromEntries(
  PITCH_ZONE_DEFINITIONS.map((zone) => [zone.id, zone.label])
) as Record<PitchZoneId, string>;

const ZONE_SHORT: Record<PitchZoneId, string> = Object.fromEntries(
  PITCH_ZONE_DEFINITIONS.map((zone) => [zone.id, zone.shortLabel])
) as Record<PitchZoneId, string>;

function clampMultiplier(value: number): number {
  return Math.max(0.94, Math.min(1.06, value));
}

export function resolvePitchZone(
  x: number,
  y: number,
  role?: SimPosition,
  slotIndex?: number
): PitchZoneId {
  if (role === 'GK' || slotIndex === 0) {
    return 'gol';
  }

  const third: PitchThird = x < THIRD_X.defesaMax ? 'defesa' : x < THIRD_X.meioMax ? 'meio' : 'ataque';
  const lane: PitchLane = y < LANE_Y.esquerdaMax ? 'esquerda' : y < LANE_Y.centroMax ? 'centro' : 'direita';
  return `${third}_${lane}`;
}

function emptyByZone(): Record<PitchZoneId, PitchZoneOccupant[]> {
  return {
    gol: [],
    defesa_esquerda: [],
    defesa_centro: [],
    defesa_direita: [],
    meio_esquerda: [],
    meio_centro: [],
    meio_direita: [],
    ataque_esquerda: [],
    ataque_centro: [],
    ataque_direita: [],
  };
}

function laneCoverage(byZone: Record<PitchZoneId, PitchZoneOccupant[]>, third: PitchThird): number {
  return (['esquerda', 'centro', 'direita'] as PitchLane[]).filter(
    (lane) => byZone[`${third}_${lane}`].length > 0
  ).length;
}

export function computePitchZoneOccupancy(
  formation: SimFormationId,
  slots: readonly PitchSlotGeometry[] | SimCustomTacticSlot[],
  playerIds: readonly string[]
): PitchZoneOccupancy {
  const geometry = slots.slice(0, 11);
  const byZone = emptyByZone();

  geometry.forEach((slot, slotIndex) => {
    if (playerIds.length > 0 && playerIds.length < 11 && slotIndex >= playerIds.length) {
      return;
    }
    const zoneId = resolvePitchZone(slot.x, slot.y, slot.role, slotIndex);
    byZone[zoneId].push({
      slotIndex,
      playerId: playerIds[slotIndex] ?? null,
      role: slot.role,
      x: slot.x,
      y: slot.y,
    });
  });

  const thirdCounts: Record<PitchThird, number> = { defesa: 0, meio: 0, ataque: 0 };
  const laneCounts: Record<PitchLane, number> = { esquerda: 0, centro: 0, direita: 0 };

  for (const zoneId of ZONE_ORDER) {
    if (zoneId === 'gol') continue;
    const [third, lane] = zoneId.split('_') as [PitchThird, PitchLane];
    const count = byZone[zoneId].length;
    thirdCounts[third] += count;
    laneCounts[lane] += count;
  }

  const stackedZones = ZONE_ORDER.filter((zoneId) => byZone[zoneId].length >= 3);
  const emptyCriticalZones = (
    ['defesa_centro', 'meio_centro', 'ataque_centro', 'ataque_esquerda', 'ataque_direita'] as PitchZoneId[]
  ).filter((zoneId) => byZone[zoneId].length === 0);

  const attackLaneCoverage = laneCoverage(byZone, 'ataque');
  const midLaneCoverage = laneCoverage(byZone, 'meio');
  const defenseLaneCoverage = laneCoverage(byZone, 'defesa');

  const notes: string[] = [];
  if (thirdCounts.defesa >= 5) {
    notes.push('Bloco defensivo denso: o terço de defesa concentra cinco ou mais atletas.');
  }
  if (thirdCounts.ataque <= 1) {
    notes.push('Ataque isolado: só um atleta ocupa o terço ofensivo.');
  } else if (attackLaneCoverage === 3) {
    notes.push('Ataque aberto: os três corredores ofensivos estão ocupados.');
  } else if (byZone.ataque_centro.length >= 2 && attackLaneCoverage <= 2) {
    notes.push('Ataque centralizado: a referência ofensiva se acumula no corredor do meio.');
  }
  if (midLaneCoverage === 3) {
    notes.push('Meio-campo cobre os três corredores.');
  } else if (byZone.meio_esquerda.length === 0 || byZone.meio_direita.length === 0) {
    notes.push('Há corredor de meio-campo vazio, o que reduz a circulação pelas laterais.');
  }
  if (byZone.defesa_centro.length === 0) {
    notes.push('A defesa central está descoberta.');
  }
  if (stackedZones.length > 0) {
    notes.push(
      `Zona congestionada: ${stackedZones.map((zoneId) => ZONE_LABEL[zoneId].toLowerCase()).join(', ')}.`
    );
  }

  const summary = `Defesa ${thirdCounts.defesa} · Meio ${thirdCounts.meio} · Ataque ${thirdCounts.ataque} · Corredores E${laneCounts.esquerda} C${laneCounts.centro} D${laneCounts.direita}`;

  return {
    formation,
    cells: ZONE_ORDER.map((id) => ({
      id,
      label: ZONE_LABEL[id],
      shortLabel: ZONE_SHORT[id],
      occupants: byZone[id],
    })),
    byZone,
    thirdCounts,
    laneCounts,
    attackLaneCoverage,
    midLaneCoverage,
    defenseLaneCoverage,
    stackedZones,
    emptyCriticalZones,
    summary,
    notes,
  };
}

export function formatPitchSectorHeader(occupancy: PitchZoneOccupancy): string {
  return `${occupancy.thirdCounts.defesa} DEF · ${occupancy.thirdCounts.meio} MEI · ${occupancy.thirdCounts.ataque} ATA`;
}

export function computePitchZoneRatingModifiers(
  occupancy: PitchZoneOccupancy,
  clubShortName: string
): PitchZoneRatingModifiers {
  let attack = 1;
  let midfield = 1;
  let defense = 1;
  const reasons: string[] = [];

  if (occupancy.thirdCounts.defesa >= 5) {
    defense *= 1.03;
    attack *= 0.98;
    reasons.push(
      `${clubShortName}: zonas defensivas densas fecham o terço próprio (+3% DEF, -2% ATQ).`
    );
  } else if (occupancy.thirdCounts.defesa <= 3) {
    defense *= 0.985;
  }

  if (occupancy.thirdCounts.ataque >= 3 && occupancy.attackLaneCoverage === 3) {
    // 4-3-3 cobre os três corredores: permanece a referência neutra.
  } else if (occupancy.thirdCounts.ataque <= 1) {
    attack *= 0.975;
    defense *= 1.012;
    reasons.push(`${clubShortName}: ataque isolado reduz volume ofensivo (-2,5% ATQ).`);
  } else if (occupancy.byZone.ataque_centro.length >= 2 && occupancy.attackLaneCoverage <= 2) {
    attack *= 1.008;
    midfield *= 0.992;
    reasons.push(`${clubShortName}: ataque concentrado no corredor central.`);
  } else if (occupancy.attackLaneCoverage <= 1) {
    attack *= 0.988;
    reasons.push(`${clubShortName}: ataque sem amplitude nos corredores (-1% ATQ).`);
  }

  if (occupancy.midLaneCoverage < 3) {
    if (occupancy.byZone.meio_esquerda.length === 0 || occupancy.byZone.meio_direita.length === 0) {
      midfield *= 0.985;
      reasons.push(`${clubShortName}: corredor de meio vazio reduz o controle da bola (-1,5% MEI).`);
    }
  }

  if (occupancy.byZone.defesa_centro.length === 0) {
    defense *= 0.97;
    reasons.push(`${clubShortName}: zona central da defesa descoberta (-3% DEF).`);
  }

  if (occupancy.stackedZones.some((zoneId) => zoneId.startsWith('meio_'))) {
    midfield *= 0.99;
  }

  return {
    attack: clampMultiplier(attack),
    midfield: clampMultiplier(midfield),
    defense: clampMultiplier(defense),
    reasons,
  };
}

export function findPrimaryOccupantForZone(
  occupancy: PitchZoneOccupancy,
  zoneId: PitchZoneId
): PitchZoneOccupant | null {
  return occupancy.byZone[zoneId][0] ?? null;
}
