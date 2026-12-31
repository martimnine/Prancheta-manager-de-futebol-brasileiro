export type SimPosition =
  | 'GK'
  | 'CB'
  | 'LB'
  | 'RB'
  | 'DM'
  | 'CM'
  | 'AM'
  | 'LW'
  | 'RW'
  | 'ST';

export type SimPositionGroup = 'GK' | 'DEF' | 'MID' | 'FWD';
import type { MatchEnvironment } from './match/environment';
export type SimFormationId =
  | '4-3-3'
  | '4-4-2'
  | '3-5-2'
  | '4-2-3-1'
  | '5-4-1'
  | '4-1-4-1'
  | '3-4-3'
  | '3-2-4-1'
  | '4-2-2-2'
  | '4-3-2-1';

export interface SimCustomTacticSlot {
  x: number;
  y: number;
  role: SimPosition;
}
export type SimMentality = 'defensiva' | 'equilibrada' | 'ofensiva';
export type SimPressing = 'baixo' | 'medio' | 'alto';
export type SimDefensiveLine = 'baixa' | 'media' | 'alta';
export type SimMatchTempo = 'lento' | 'medio' | 'rapido';
export type SimFieldWidth = 'fechada' | 'normal' | 'aberta';
export type SimTacticalStyle =
  | 'equilibrado'
  | 'posse'
  | 'contra-ataque'
  | 'pressao_alta'
  | 'bloco_baixo'
  | 'pelas_laterais'
  | 'jogo_direto';
export type SimTrainingFocus =
  | 'fisico'
  | 'tecnico'
  | 'tatico'
  | 'finalizacao'
  | 'descanso'
  | 'base';

export type OpponentCoachProfile =
  | 'ofensivo'
  | 'equilibrado'
  | 'reativo'
  | 'formador';

export type SimDuty = 'defender' | 'apoiar' | 'atacar';

export interface SimSlotRoleAssignment {
  roleId: string;
  duty: SimDuty;
}

export type MatchImportance = 'amistoso' | 'normal' | 'classico' | 'decisivo' | 'mata_mata';

export type ClubProfileArchetype =
  | 'comprador'
  | 'vendedor'
  | 'formador'
  | 'endividado'
  | 'rico'
  | 'pequeno_sustentavel'
  | 'dependente_base'
  | 'dependente_premiacoes'
  | 'torcida_grande'
  | 'troca_muito_treinador'
  | 'protege_treinador';

export type ClubPriorityCompetition = 'liga' | 'copa' | 'continental';

export interface SimClubProfile {
  archetypes: ClubProfileArchetype[];
  priorityCompetition: ClubPriorityCompetition;
  youthQuotaBias?: number;
  wageDiscipline?: number;
}

export interface HeadToHeadCoachRecord {
  matches: number;
  wins: number;
  draws: number;
  losses: number;
  lastGoalsFor: number;
  lastGoalsAgainst: number;
  lastOpponentStyle?: SimTacticalStyle;
}

export interface SimAiCoachDetails {
  philosophy: OpponentCoachProfile;
  preferredFormations: SimFormationId[];
  intensity: number; // 0..100
  youthPreference: number; // 0..100
  riskTolerance: number; // 0..100
  possessionVsTransition: number; // 0 (transition) .. 100 (possession)
  whenWinning: 'retrancar' | 'controlar' | 'contra_atacar';
  whenLosing: 'abafar' | 'pressionar' | 'manter_estrutura';
  subPattern: 'cedo' | 'padrao' | 'tardio';
  redCardResponse: 'fechar_linhas' | 'contra_ataque' | 'arriscar';
  opponentPrepByStyle?: Partial<
    Record<
      SimTacticalStyle,
      {
        mentality?: SimMentality;
        pressing?: SimPressing;
        defensiveLine?: SimDefensiveLine;
        tempo?: SimMatchTempo;
        width?: SimFieldWidth;
      }
    >
  >;
  headToHeadMemory?: Record<string, HeadToHeadCoachRecord>;
}

export type InjurySeverity = 'leve' | 'media' | 'grave';

export interface DecisionResult<T> {
  value: T;
  reasons: string[];
}

export interface SimPlayerAttributes {
  pac: number;
  sho: number;
  pas: number;
  dri: number;
  def: number;
  phy: number;
  vis: number;
  dec: number;
  ldr: number;
  gk: number;
  crossing?: number;
  longShot?: number;
  firstTouch?: number;
  movement?: number;
  staminaAttr?: number;
  heading?: number;
  marking?: number;
}

export interface SimPlayer {
  id: string;
  name: string;
  shortName: string;
  age: number;
  nationality?: string;
  position: SimPosition;
  secondaryPositions: SimPosition[];
  preferredFoot?: 'left' | 'right' | 'both';
  overall: number;
  potential: number;
  stamina: number;
  morale: number;
  form: number;
  goals: number;
  assists: number;
  appearances: number;
  averageRating: number;
  yellowCards: number;
  redCards: number;
  injuredDays: number;
  injuryType?: string;
  injurySeverity?: InjurySeverity;
  injuryHistoryCount?: number;
  suspensionMatches: number;
  contractYears: number;
  weeklyWage: number;
  marketValue: number;
  squadRole: 'Titular' | 'Rodízio' | 'Jovem' | 'Reserva';
  importance?: 'Pilar' | 'Titular' | 'Rodízio' | 'Promessa' | 'Fora dos planos';
  status: 'active' | 'injured' | 'suspended' | 'transfer_listed' | 'free_agent';
  transferListed: boolean;
  isYouthProspect?: boolean;
  moralLowDays?: number;
  loanedOut?: boolean;
  /** Histórico curto para leitura de evolução sem inflar saves ou simulações. */
  developmentHistory?: Array<{
    age: number;
    overall: number;
    potential: number;
    delta: number;
    reason: string;
  }>;
  attributes: SimPlayerAttributes;
}

export interface SimTactics {
  formation: SimFormationId;
  customSlots?: SimCustomTacticSlot[] | null;
  mentality: SimMentality;
  pressing: SimPressing;
  tacticalStyle: SimTacticalStyle;
  defensiveLine: SimDefensiveLine;
  tempo: SimMatchTempo;
  width: SimFieldWidth;
}

export interface SimClub {
  id: string;
  name: string;
  shortName: string;
  tier?: 'grande' | 'medio' | 'pequeno';
  cohesion?: number;
  tacticalFamiliarity?: number;
  budget: number;
  weeklyWageBudget: number;
  reputation: number;
  fanBase: number;
  stadiumCapacity: number;
  ticketPrice?: number;
  debt?: number;
  socioCount?: number;
  leagueId?: string;
  sponsor?: { name?: string; monthlyIncome: number };
  staff?: Array<{ salaryMonthly: number }>;
  facilities?: {
    stadiumLevel: number;
    ctLevel: number;
    medicalLevel: number;
    youthLevel: number;
  };
  inCrisis?: boolean;
  formation: SimFormationId;
  customSlots?: SimCustomTacticSlot[] | null;
  slotRoles?: Record<number, SimSlotRoleAssignment | SimDuty>;
  mentality: SimMentality;
  pressing: SimPressing;
  tacticalStyle: SimTacticalStyle;
  defensiveLine: SimDefensiveLine;
  tempo: SimMatchTempo;
  width?: SimFieldWidth;
  coachProfile?: OpponentCoachProfile;
  aiCoachDetails?: SimAiCoachDetails;
  clubProfile?: SimClubProfile;
  rivalries?: string[];
  captainId: string | null;
  penaltyTakerId: string | null;
  freeKickTakerId?: string | null;
  cornerTakerId?: string | null;
  setPieceTactics?: {
    cornerAttack: 'primeiro_pau' | 'segundo_pau' | 'curto' | 'area';
    freeKickAttack: 'direto' | 'cruzamento' | 'ensaiada';
    defensiveMarking: 'zona' | 'individual' | 'mista';
  };
  startingIds: string[];
  players: SimPlayer[];
  youthAcademy: SimPlayer[];
  consecutiveWins?: number;
  consecutiveLosses?: number;
}

export interface SimMatchEvent {
  minute: number;
  type: 'goal' | 'yellow' | 'red' | 'injury' | 'chance' | 'sub' | 'penalty';
  clubId: string;
  playerName: string;
  assistName?: string;
  text: string;
}

export interface SimMatchStats {
  homePossession: number;
  awayPossession: number;
  homeShots: number;
  awayShots: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
  homeCorners: number;
  awayCorners: number;
  homeFouls: number;
  awayFouls: number;
  homeXG: number;
  awayXG: number;
  homeSubstitutions: number;
  awaySubstitutions: number;
  manOfTheMatch: string;
  tacticalSummary: string;
  reasons: string[];
}

export interface SimMatchFixture {
  id: string;
  round: number;
  day: number;
  competitionId?: string;
  stageLabel?: string;
  isDerby?: boolean;
  matchImportance?: MatchImportance;
  homeClubId: string;
  awayClubId: string;
  environment?: MatchEnvironment;
  played: boolean;
  homeGoals: number | null;
  awayGoals: number | null;
  events: SimMatchEvent[];
  stats: SimMatchStats | null;
}

export interface SimTeamSectorRatings {
  attack: number;
  midfield: number;
  defense: number;
  goalkeeper: number;
  cohesion: number;
  effectiveByPlayerId: Record<string, number>;
  reasons: string[];
}

export interface SimMatchResult {
  fixture: SimMatchFixture;
  homeGoalScorers: string[];
  homeAssisters: string[];
  awayGoalScorers: string[];
  awayAssisters: string[];
  homeStarterIds: string[];
  awayStarterIds: string[];
  homeSubInIds: string[];
  awaySubInIds: string[];
  homeSubOutIds: string[];
  awaySubOutIds: string[];
  injuredPlayerIds: Array<{ playerId: string; severity: InjurySeverity; days: number; label: string }>;
  yellowCardPlayerIds: string[];
  redCardPlayerIds: string[];
  homeStaminaEnd: Record<string, number>;
  awayStaminaEnd: Record<string, number>;
  playerRatings: Record<string, number>;
  reasons: string[];
}

export interface SimPositionNeed {
  position: SimPosition;
  group: SimPositionGroup;
  urgency: number; // 0..100
  reasons: string[];
}

export interface SimTransferCandidate {
  sellerClubId: string | null; // null = free agent
  player: SimPlayer;
  askingPrice: number;
  score: number;
  reasons: string[];
}

export interface NegotiationEvaluation {
  outcome: 'accepted' | 'counter' | 'rejected';
  askingPrice: number;
  sellerMinPrice: number;
  counterOffer: number | null;
  playerAccepted: boolean;
  proposedWage: number;
  reasons: string[];
}

export interface BoardStatusUpdate {
  confidence: number;
  delta: number;
  alertActive: boolean;
  ultimatumRemaining: number | null;
  fired: boolean;
  reasons: string[];
}

export interface MediaStoryOutput {
  templateKey: string;
  category: 'clube' | 'transferencias' | 'lesoes' | 'diretoria' | 'torcida' | 'imprensa' | 'competicoes';
  title: string;
  body: string;
  pressPrompt?: {
    question: string;
    options: Array<{
      id: string;
      label: string;
      moraleDelta: number;
      boardDelta: number;
      supporterDelta: number;
      headline: string;
    }>;
  };
}

export type DayCyclePhase =
  | 'recuperacao'
  | 'treino'
  | 'lesoes'
  | 'mercado'
  | 'mensagens'
  | 'partidas'
  | 'financas'
  | 'salvar';

export interface CalibrationReport {
  matchesSimulated: number;
  avgGoalsPerMatch: number;
  homeWinRate: number;
  drawRate: number;
  awayWinRate: number;
  upsetRate: number;
  comebackRate: number;
  routRate: number;
  avgHomeShots: number;
  avgAwayShots: number;
  avgHomeXG: number;
  avgAwayXG: number;
  avgInjuriesPerMatch: number;
  avgYellowsPerMatch: number;
  avgRedsPerMatch: number;
  avgSubsPerMatch: number;
  bigClubDominancePct: number;
  leagueParityStdDev: number;
  seasonsSimulated: number;
  bankruptClubsCount: number;
  minSquadSizeObserved: number;
  maxSquadSizeObserved: number;
  initialAvgOverall: number;
  finalAvgOverall: number;
  injuredOrSuspendedStartersDetected: number;
  anomalies: string[];
}
