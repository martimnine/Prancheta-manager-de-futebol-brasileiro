export type FormationCode = '4-3-3' | '4-2-3-1' | '3-5-2' | '4-4-2';

export type TacticalStyle =
  | 'Equilíbrio'
  | 'Posse de Bola'
  | 'Contra-Ataque'
  | 'Pressão Alta';

export type Mentality = 'Defensiva' | 'Equilibrada' | 'Ofensiva';
export type TempoLevel = 'Lento' | 'Médio' | 'Rápido';
export type PressingLevel = 'Baixa' | 'Média' | 'Alta';
export type WidthLevel = 'Fechada' | 'Normal' | 'Aberta';
export type DefensiveLineLevel = 'Baixa' | 'Média' | 'Alta';

export type DutyCode = 'DEF' | 'APO' | 'ATQ';

export type PranchetaPosition =
  | 'GOL'
  | 'LE'
  | 'ZAG'
  | 'LD'
  | 'VOL'
  | 'MEI'
  | 'PE'
  | 'PD'
  | 'ATA';

export type LineSector = 'GK' | 'DEF' | 'MEI' | 'ATQ';

export interface PranchetaPlayer {
  id: string;
  number: number;
  name: string;
  position: PranchetaPosition;
  sector: LineSector;
  ovr: number;
  familiarity: number;
  condition: number;
  role: string;
  availableRoles: string[];
  duty: DutyCode;
  leadership: number;
  penaltyRating: number;
  freeKickRating: number;
  cornerRating: number;
  matchRating: number | null;
}

export interface PitchSlot {
  index: number;
  label: PranchetaPosition;
  sector: LineSector;
  /** Left-to-right % (0..100) on the hero pitch */
  x: number;
  /** Top-to-bottom % (0..100) on the hero pitch */
  y: number;
  corridor: 'E' | 'C' | 'D';
}

export interface FormationDefinition {
  code: FormationCode;
  label: string;
  structureLabel: string;
  slots: PitchSlot[];
}

export interface TacticsSettings {
  formation: FormationCode;
  style: TacticalStyle;
  mentality: Mentality;
  tempo: TempoLevel;
  pressing: PressingLevel;
  width: WidthLevel;
  defensiveLine: DefensiveLineLevel;
  advancedInstructions: string[];
}

export interface SetPieceAssignments {
  captainId: string;
  penaltyTakerId: string;
  freeKickTakerId: string;
  cornerTakerId: string;
}

export interface ZoneHeatCell {
  id: string;
  label: string;
  intensity: number; // 0..100
  status: 'dominant' | 'balanced' | 'vulnerable';
}

export interface SynergyLink {
  fromSlotIndex: number;
  toSlotIndex: number;
  strength: 'strong' | 'good';
}

export interface CoachingReport {
  structureTitle: string;
  structureSummary: string;
  familiarityAvg: number;
  chemistryScore: number;
  formationQuality: number;
  ratings: { atq: number; mei: number; def: number; ovr: number };
  sectorCounts: { def: number; mei: number; atq: number };
  corridors: { e: number; c: number; d: number };
  balanceScore: { defensive: number; midfield: number; offensive: number };
  setPieceBonus: number;
  synergyPairsCount: number;
  synergyLinks: SynergyLink[];
  zoneHeat: ZoneHeatCell[];
  strengths: { title: string; detail: string }[];
  weaknesses: { title: string; detail: string }[];
  opponentAlert: {
    club: string;
    formation: string;
    note: string;
  };
}
