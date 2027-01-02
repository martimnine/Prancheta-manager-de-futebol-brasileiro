export type PlayerPosition =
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

import type { PendingPresentationEvent } from './presentationQueue';
import type { CareerEventLogState } from './careerEventLog';
import type { SaveEnvelopeMetadata } from './saveMetadata';
import type { MatchEnvironment } from '../sim/match/environment';
import type {
  ClubPriorityCompetition,
  ClubProfileArchetype,
  SimAiCoachDetails,
  SimClubProfile,
} from '../sim';

export type { ClubPriorityCompetition, ClubProfileArchetype, SimAiCoachDetails, SimClubProfile };

export type DataProfileId = 'fictional' | 'private-real';

// Backward-compatible coarse group helper
export type PositionGroup = 'GK' | 'DEF' | 'MID' | 'FWD';

export type FormationId =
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

export interface CustomTacticSlot {
  x: number; // horizontal SVG coordinate (50..710)
  y: number; // vertical SVG coordinate (40..420)
  role: PlayerPosition;
}
export type Mentality = 'defensiva' | 'equilibrada' | 'ofensiva';
export type Pressing = 'baixo' | 'medio' | 'alto';
export type TacticalStyle =
  | 'equilibrado'
  | 'posse'
  | 'contra-ataque'
  | 'pressao_alta'
  | 'bloco_baixo'
  | 'pelas_laterais'
  | 'jogo_direto';
export type DefensiveLine = 'baixa' | 'media' | 'alta';
export type MatchTempo = 'lento' | 'medio' | 'rapido';
export type FieldWidth = 'fechada' | 'normal' | 'aberta';
export type OpponentCoachProfile = 'ofensivo' | 'equilibrado' | 'reativo' | 'formador';
export type TrainingFocus =
  | 'fisico'
  | 'tecnico'
  | 'tatico'
  | 'finalizacao'
  | 'descanso'
  | 'base'
  | 'defensivo'
  | 'construcao'
  | 'bolas_paradas'
  | 'transicao'
  | 'pressao'
  | 'posse';

export type PlayerDuty = 'defender' | 'apoiar' | 'atacar';

export interface SlotRoleAssignment {
  roleId: string;
  duty: PlayerDuty;
}

export interface Cm16TeamInstructions {
  passingStyle: 'curto' | 'misto' | 'direto';
  tackling: 'leve' | 'normal' | 'duro';
  attackFocus: 'centro' | 'misto' | 'pontas';
  marking: 'zona' | 'individual';
  offsideTrap: boolean;
  counterPress: boolean;
}

export type IndividualTrainingFocus =
  | 'equilibrado'
  | 'finalizacao'
  | 'passe_visao'
  | 'drible_velocidade'
  | 'defesa_marcacao'
  | 'fisico_folego'
  | 'goleiro';

export type ScoutingAssignmentId =
  | 'promessas_sub21'
  | 'titulares_prontos'
  | 'fim_contrato'
  | 'artilheiros'
  | 'defensores'
  | 'meias_criativos';

export type ScoutingRegionId =
  | 'sudeste_metropolitano'
  | 'sul_celeiro'
  | 'nordeste_litoral'
  | 'centro_oeste_fronteira'
  | 'norte_amazonia'
  | 'cone_sul_mercosul';

export interface ScoutingRegion {
  id: ScoutingRegionId;
  name: string;
  country: string;
  focusPositions: PlayerPosition[];
  durationDays: number;
  costBRL: number;
  description: string;
}

export type YouthScoutAssignmentStatus = 'active' | 'completed' | 'cancelled';

export interface YouthScoutAssignment {
  id: string;
  regionId: ScoutingRegionId;
  scoutStaffId: string | null;
  scoutName: string;
  scoutRating: number;
  startedDay: number;
  lastProcessedDay: number;
  progressDays: number;
  durationDays: number;
  costBRL: number;
  status: YouthScoutAssignmentStatus;
  reportIds: string[];
}

export interface YouthScoutReport {
  id: string;
  assignmentId: string;
  regionId: ScoutingRegionId;
  playerId: string;
  playerName: string;
  position: PlayerPosition;
  age: number;
  nationality: string;
  sourceClubId: string | null;
  sourceClubName: string;
  discoveredDay: number;
  confidencePct: number;
  estimatedOverallRange: [number, number];
  estimatedPotentialRange: [number, number];
  headline: string;
}

export type TouchlineShoutId =
  | 'pressionar'
  | 'posse'
  | 'contra_ataque'
  | 'pelas_pontas'
  | 'retrancar'
  | 'tudo_ou_nada';

export type MatchPresentationMode =
  | 'manual'
  | 'accelerated'
  | 'key_highlights'
  | 'summary'
  | 'instant';

export type MatchSpeedMultiplier = 1 | 2 | 4 | 8;

export interface PlayerPersonality {
  leadership: number;         // 1-100
  ambition: number;           // 1-100
  professionalism: number;    // 1-100
  ego: number;                // 1-100
  loyalty: number;            // 1-100
  discipline: number;         // 1-100
  benchTolerance: number;     // 1-100
  pressureResistance: number; // 1-100
  patience?: number;          // 1-100
  adaptation?: number;        // 1-100
  coachRelation?: number;     // 1-100
  teammateChemistry?: number; // 1-100
  minutesExpectation?: number;// 1-100
  wageExpectation?: number;   // 1-100
}

export type CareerMode = 'club' | 'national' | 'dual' | 'challenge' | 'free';
export type RegionId = 'brasil' | 'america_sul' | 'europa' | 'mundo';

export interface RatingSourceValue {
  sourceId: string;
  sourceName: string;
  rawRating: number;
  weight: number;
  updatedAt: string;
  license: 'open-cc0' | 'authorized-api' | 'private-user-file' | 'derived-model';
}

export interface RatingProvenance {
  sources: RatingSourceValue[];
  weights: {
    sourceAWeight: number;
    sourceBWeight: number;
    performanceWeight: number;
  };
  adjustments: {
    performance: number;
    age: number;
    position: number;
    consistency: number;
    leagueContext: number;
  };
  finalRating: number;
  calculatedAt: string;
  formulaVersion: string;
  confidence: number;
  origin: 'private-local' | 'public-openfootball' | 'generated-fictional';
}

export type ScreenId =
  | 'dashboard'
  | 'squad'
  | 'tactics'
  | 'matchday'
  | 'standings'
  | 'club_ops'
  | 'leagues'
  | 'national_team'
  | 'awards'
  | 'club'
  | 'press'
  | 'world';

export type AppPhase =
  | 'title'
  | 'new_game_career_type'
  | 'new_game_country'
  | 'new_game_league'
  | 'new_game_club'
  | 'new_game_coach'
  | 'new_game_summary'
  | 'playing';

export type PlayerStatus =
  | 'active'
  | 'injured'
  | 'suspended'
  | 'transfer_listed'
  | 'free_agent';

export interface PlayerAttributes {
  // Core 10 (compatible with existing saves & engine)
  pac: number; // Velocidade
  sho: number; // Finalização
  pas: number; // Passe
  dri: number; // Drible
  def: number; // Desarme
  phy: number; // Força
  vis: number; // Criatividade / Visão
  dec: number; // Posicionamento / Decisão
  ldr: number; // Liderança
  gk: number;  // Defesa / Reflexos de Goleiro
  // Extended Estádio attributes (optional for legacy save compatibility)
  crossing?: number;    // Cruzamento
  longShot?: number;    // Chute de longe
  firstTouch?: number;  // Domínio
  movement?: number;    // Movimentação
  staminaAttr?: number; // Fôlego
  heading?: number;     // Cabeceio
  marking?: number;     // Marcação
}

export type PlayerImportance = 'Pilar' | 'Titular' | 'Rodízio' | 'Promessa' | 'Fora dos planos';

export interface SellOnRight {
  beneficiaryClubId: string;
  /** Valor pago na aquisição; a taxa incide somente sobre a mais-valia. */
  baseAmount: number;
  rateBps: number;
  trigger: 'permanent_transfer';
  status: 'pending' | 'settled';
  settledTransferId?: string;
}

export interface PlayerContractClauses {
  version: 1;
  /** Valor em BRL que permite a outro clube concluir uma transferência permanente. */
  releaseClauseAmount?: number;
  sellOn?: SellOnRight;
}

export interface Player {
  id: string;
  name: string;
  shortName: string;
  age: number;
  nationality: string;
  position: PlayerPosition;
  secondaryPositions: PlayerPosition[];
  preferredFoot: 'left' | 'right' | 'both';
  overall: number;
  potential: number;
  stamina: number; // 0-100
  morale: number; // 0-100
  form: number; // 0-100
  goals: number;
  assists: number;
  appearances: number;
  averageRating: number;
  yellowCards: number;
  redCards: number;
  injuredDays: number;
  injuryType?: string;
  injurySeverity?: 'leve' | 'media' | 'grave';
  injuryHistoryCount?: number;
  suspensionMatches: number;
  contractYears: number;
  weeklyWage: number;
  marketValue: number;
  squadRole: 'Titular' | 'Rodízio' | 'Jovem' | 'Reserva';
  importance?: PlayerImportance;
  status: PlayerStatus;
  transferListed: boolean;
  loanListed?: boolean;
  isYouthProspect?: boolean;
  moralLowDays?: number;
  loanedOut?: boolean;
  personality?: PlayerPersonality;
  /** Ausente em saves antigos: não há cláusulas nem direitos retroativos. */
  contractClauses?: PlayerContractClauses;
  shirtNumber?: number;
  heightCm?: number;
  minutesPlayed?: number;
  xg?: number;
  xa?: number;
  shots?: number;
  keyPasses?: number;
  tackles?: number;
  interceptions?: number;
  saves?: number;
  cleanSheets?: number;
  bigMatchAppearances?: number;
  bigMatchAvgRating?: number;
  internationalCaps?: number;
  internationalGoals?: number;
  ratingProvenance?: RatingProvenance;
  individualTraining?: IndividualTrainingFocus;
  positionRetraining?: { targetPosition: PlayerPosition; progress: number } | null;
  medicalRiskMode?: 'poupar' | 'intensivo' | 'sacrificio' | null;
  playingOnInjection?: boolean;
  consecutiveUnusedMatches?: number;
  lastPublicFeedbackDay?: number;
  appearance?: Partial<import('./playerAppearance').Player3DAppearance>;
  agent?: PlayerAgentProfile;
  attributes: PlayerAttributes;
}

export type BadgePattern =
  | 'solid'
  | 'vertical'
  | 'diagonal'
  | 'halves'
  | 'hoop'
  | 'bottom_stripe';
export type BadgeShape = 'cut_corner' | 'circle' | 'hexagon';
export type ClubTier = 'grande' | 'medio' | 'pequeno';

export interface ClubColors {
  primary: string;
  secondary: string;
  accent: string;
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  city: string;
  state: string;
  country: string;
  leagueId: string;
  stadium: string;
  stadiumCapacity: number;
  colors: ClubColors;
  badgePattern?: BadgePattern;
  badgeShape?: BadgeShape;
  tier?: ClubTier;
  cohesion?: number; // 0-100 entrosamento
  budget: number;
  weeklyWageBudget: number;
  reputation: number; // 1-100
  fanBase: number; // 1-100
  ticketPrice?: number;
  debt?: number;
  formation: FormationId;
  customSlots?: CustomTacticSlot[] | null;
  mentality: Mentality;
  pressing: Pressing;
  tacticalStyle: TacticalStyle;
  defensiveLine: DefensiveLine;
  tempo: MatchTempo;
  width?: FieldWidth;
  coachProfile?: OpponentCoachProfile;
  aiCoachDetails?: SimAiCoachDetails;
  clubProfile?: SimClubProfile;
  managerName?: string;
  rivalries?: string[];
  consecutiveWins?: number;
  consecutiveLosses?: number;
  captainId: string | null;
  penaltyTakerId: string | null;
  freeKickTakerId?: string | null;
  cornerTakerId?: string | null;
  setPieceTactics?: SetPieceTactics;
  slotRoles?: Record<number, SlotRoleAssignment>;
  teamInstructions?: Cm16TeamInstructions;
  playerPartnerships?: Record<string, number>;
  mentoringPairs?: MentoringPair[];
  startingIds: string[]; // 11 player IDs in formation order (GK first)
  players: Player[];
  youthAcademy: Player[];
  staff?: StaffMember[];
  facilities?: FacilityLevels;
  stadiumWork?: StadiumWorkProject | null;
  sponsor?: SponsorContract;
  socioCount?: number;
  continent?: 'América do Sul' | 'Europa' | 'Mundo';
  boardProject?: string;
  pressForecast?: string;
  difficultyLabel?: 'Fácil' | 'Médio' | 'Difícil' | 'Extremo';
  youthStrength?: number;
  inCrisis?: boolean;
  newlyPromoted?: boolean;
  titlesCount?: number;
  lastDebtServiceDay?: number;
  stadiumNamingRights?: StadiumNamingRightsContract | null;
  lastExpiredNamingRights?: StadiumNamingRightsContract | null;
  squadDepthTargets?: Partial<SquadDepthTarget>;
  legendBusts?: StadiumLegendBust[];
  squadPairRelations?: SquadPairRelation[];
  lastSquadRelationUpdateDay?: number;
  coachMethodLegacy?: CoachLegacySnapshot | null;
  inheritedMethodBonusPct?: number;
  ambassadors?: ClubAmbassador[];
}

export interface MatchEvent {
  minute: number;
  type: 'goal' | 'yellow' | 'red' | 'injury' | 'chance' | 'sub' | 'penalty';
  clubId: string;
  playerName: string;
  assistName?: string;
  text: string;
}

export interface MatchStats {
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
  homeXG?: number;
  awayXG?: number;
  homeSubstitutions?: number;
  awaySubstitutions?: number;
  manOfTheMatch: string;
  tacticalSummary: string;
  reasons?: string[];
}

export interface MatchFixture {
  id: string;
  competitionId?: string;
  stageLabel?: string;
  round: number;
  day: number;
  homeClubId: string;
  awayClubId: string;
  environment?: MatchEnvironment;
  played: boolean;
  homeGoals: number | null;
  awayGoals: number | null;
  extraTime?: boolean;
  decidedByPenalties?: boolean;
  penaltyHome?: number | null;
  penaltyAway?: number | null;
  events: MatchEvent[];
  stats: MatchStats | null;
  playerRatings?: Record<string, number>;
  shotMap?: MatchShotPoint[];
}

export type CompetitionType = 'league' | 'cup' | 'state' | 'continental' | 'national' | 'friendly';

export interface CompetitionRules {
  rounds?: number;
  homeAndAway?: boolean;
  tiebreakers?: string[];
  promotedCount?: number;
  relegatedCount?: number;
  extraTimeOnDraw?: boolean;
  penaltiesOnDraw?: boolean;
}

export interface CompetitionState {
  id: string;
  name: string;
  shortName?: string;
  type: CompetitionType;
  tier?: number;
  stateCode?: string;
  season: number;
  clubIds: string[];
  fixtures: MatchFixture[];
  rules: CompetitionRules;
  prizeTable: Record<string, number>;
  status: 'upcoming' | 'active' | 'finished';
  championClubId?: string | null;
  runnerUpClubId?: string | null;
  currentPhase?: string;
}

export type FormResult = 'V' | 'E' | 'D';

export interface StandingRow {
  clubId: string;
  clubName: string;
  shortName: string;
  colors: ClubColors;
  badgePattern?: BadgePattern;
  tier?: ClubTier;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  recentForm: FormResult[];
}

export interface BoardObjective {
  id: string;
  title: string;
  category?: 'esportiva' | 'financeira' | 'base';
  targetRankMax?: number;
  keepPositiveBalance?: boolean;
  promoteYouthCount?: number;
  status: 'em_andamento' | 'cumprido' | 'em_risco' | 'falhou';
  progressPct?: number;
  progressLabel?: string;
  deadlineSeasonYear?: number;
  resolvedSeasonYear?: number;
}

export interface FinanceEntry {
  id: string;
  day: number;
  label: string;
  amount: number;
  clubId?: string;
  balanceAfter?: number;
  sourceRef?: string;
  category:
    | 'bilheteria'
    | 'salarios'
    | 'transferencia'
    | 'patrocinio'
    | 'base'
    | 'obra'
    | 'premiacao'
    | 'transmissao'
    | 'operacional'
    | 'divida';
}

export interface StadiumWorkProject {
  startedSeason: number;
  startedDay: number;
  remainingDays: number;
  durationDays: number;
  cost: number;
}

export type NewsCategory =
  | 'clube'
  | 'transferencias'
  | 'lesoes'
  | 'diretoria'
  | 'torcida'
  | 'imprensa'
  | 'competicoes'
  | 'selecao';

export interface NewsItem {
  id: string;
  day: number;
  category: NewsCategory;
  title: string;
  body: string;
  read: boolean;
}

export interface PressPrompt {
  id: string;
  day: number;
  question: string;
  options: Array<{
    id: string;
    label: string;
    moraleDelta: number;
    boardDelta: number;
    supporterDelta: number;
    headline: string;
  }>;
}

export interface CareerScene {
  id: string;
  day: number;
  trigger: 'presentation' | 'derby' | 'crisis' | 'star_bid' | 'season_end';
  speakerName: string;
  speakerRole: string;
  portraitSeed: number;
  title: string;
  dialogue: string;
  choices: Array<{
    id: string;
    label: string;
    effectHint: string;
    moraleDelta: number;
    boardDelta: number;
    supporterDelta: number;
    cohesionDelta?: number;
    headline: string;
  }>;
}

export interface PlayerConversation {
  id: string;
  day: number;
  seasonYear?: number;
  playerId: string;
  playerName: string;
  topic: 'minutos' | 'renovacao' | 'saida';
  message: string;
  promiseMade?: string;
  resolved: boolean;
}

export type LeagueTier = 1 | 2 | 3 | 4;

export interface TrophyRecord {
  id: string;
  title: string;
  competition: string;
  year: number;
  clubName: string;
  tier: LeagueTier;
}

export interface CoachAppearance {
  skinTone: number;
  faceShape: 'oval' | 'quadrado' | 'afilado';
  hairStyle: 'curto' | 'moicano' | 'calvo' | 'ondulado' | 'preso';
  hairColor: string;
  beardStyle: 'nenhuma' | 'curta' | 'cheia' | 'cavanhaque';
  eyeStyle: 'normal' | 'focado' | 'largo';
  eyeColor: string;
  mouthStyle: 'serio' | 'confiante' | 'sorriso';
  bodyType: 'atletico' | 'medio' | 'forte';
  outfit: 'agasalho' | 'terno' | 'polo';
  faceWidth?: number;
  headHeight?: number;
  shoulderWidth?: number;
  glasses?: 'nenhum' | 'executivo' | 'esportivo';
  tattooStyle?: 'nenhuma' | 'antebraco_dir' | 'manga_esq' | 'manga_dir' | 'duas_mangas' | 'mangas_e_pescoco';
  outfitColor?: string;
  accentColor?: string;
}

export interface CoachProfile {
  name: string;
  nationality: string;
  philosophy: 'ofensivo' | 'equilibrado' | 'contra-ataque';
  outfit?: 'agasalho' | 'terno' | 'moderno';
  appearance?: CoachAppearance;
  favoriteClubId?: string;
  avatarSeed?: number;
  avatarAssetId?: string;
  avatarUrl?: string;
  portraitAssetId?: string;
  portraitUrl?: string;
  presentationAssetId?: string;
  assetOrigin?: 'workspace-local' | 'google-drive' | 'generated-fallback';
}

export type ThemeMode = 'stadium' | 'light' | 'dark' | 'system';
export type TextScale = 'normal' | 'large' | 'xlarge';
export type AiDifficulty = 'equilibrada' | 'desafiadora' | 'lendaria';
export type LayoutMode = 'auto' | 'desktop' | 'mobile';
export type SlotKey = 'auto' | 'slot-1' | 'slot-2' | 'slot-3' | 'slot-4';

export type StaffRole = 'auxiliar' | 'preparador' | 'goleiros' | 'olheiro' | 'base';

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  rating: number; // 55-95
  salaryMonthly: number;
  contractMonths: number;
  specialty: string;
}

export interface FacilityLevels {
  stadiumLevel: number; // 1-5
  ctLevel: number;      // 1-5
  medicalLevel: number; // 1-5
  youthLevel: number;   // 1-5
}

export interface SponsorContract {
  name: string;
  monthlyIncome: number;
  remainingMonths: number;
}

export interface LoanAgreement {
  id: string;
  playerId: string;
  playerName: string;
  fromClubId: string;
  toClubId: string;
  toClubShort: string;
  weeksRemaining: number;
  feeReceived: number;
  buyOptionFee?: number;
  buyOptionExercised?: boolean;
  startDay?: number;
  buyOptionDeadlineDay?: number;
  buyOptionStatus?: 'available' | 'exercised' | 'declined' | 'expired';
}

export interface LoanOffer {
  id: string;
  playerId: string;
  playerName: string;
  fromClubName: string;
  fromClubShort: string;
  country: string;
  tierLabel: string;
  wageSharePct: number;
  loanFee: number;
  weeks: number;
  expiresDay: number;
}

export interface SocialMediaCard {
  kind: 'match' | 'signing' | 'milestone';
  channel: string;
  headline: string;
  subline: string;
  primaryColor: string;
  secondaryColor?: string;
  badgeLeft?: string;
  badgeRight?: string;
  score?: string;
  playerId?: string;
  playerName?: string;
  homeClubId?: string;
  awayClubId?: string;
  scorers?: string[];
  motmName?: string;
  venue?: string;
  factLine?: string;
}

export interface SocialPost {
  id: string;
  day: number;
  authorName: string;
  handle: string;
  authorType: 'torcedor' | 'jogador' | 'midia' | 'clube';
  verified?: boolean;
  text: string;
  likes: number;
  replies: number;
  sentiment: 'positivo' | 'neutro' | 'critico';
  tag?: string;
  likedByUser?: boolean;
  savedByUser?: boolean;
  repostedByUser?: boolean;
  userReply?: string;
  userReplyHandle?: string;
  mediaCard?: SocialMediaCard;
  authorPlayerId?: string;
  authorClubId?: string;
  authorSeed?: string;
  relatedPlayerIds?: string[];
  contextLine?: string;
  careerEffectApplied?: boolean;
}

export interface NationalTeamInvite {
  id: string;
  nationalTeamId: string;
  teamName: string;
  shortName: string;
  tier: 'emergente' | 'intermediaria' | 'elite';
  reason: string;
  day: number;
  expiresDay: number;
}

export type BoardFavorKind =
  | 'budget'
  | 'medical'
  | 'scout'
  | 'verba'
  | 'dm'
  | 'olheiros'
  | 'folha'
  | 'base'
  | 'estadio'
  | 'comissao'
  | 'paciencia';

export interface NegotiationSession {
  clubId: string;
  playerId: string;
  round: number;
  offerAmount: number;
  /** Campos opcionais mantidos apenas para carregar sessões antigas em andamento. */
  paymentMode?: 'avista' | '2x';
  sellOnPct?: 0 | 10 | 15;
  sellOnRateBps?: number;
  appearanceBonus?: number;
  releaseClauseAmount?: number;
  patience: number; // 0-100
  counterOffer: number | null;
  lastReasons: string[];
  status: 'open' | 'accepted' | 'rejected';
}

export interface SeasonAwardsSummary {
  topScorerName: string;
  topScorerGoals: number;
  topAssistName: string;
  topAssistCount: number;
  revelationName: string;
  revelationClub: string;
  prizeMoney: number;
  userFinalRank: number;
  statusBanner: string;
  championClubName?: string;
  promotedClubNames?: string[];
  relegatedClubNames?: string[];
  userPromoted?: boolean;
  userRelegated?: boolean;
}

export interface GameSettings {
  soundEnabled: boolean;
  matchSpeed: '1x' | '2x' | '4x' | '8x' | 'highlights' | 'summary' | 'instant';
  matchPaceScale?: number; // 0.25 (ultra cadenciado) .. 2.0 (acelerado), default 0.75
  matchPresentationMode?: MatchPresentationMode;
  theme: ThemeMode;
  textSize: TextScale;
  layoutMode?: LayoutMode;
  reduceMotion: boolean;
  economyMode?: boolean;
  videosEnabled?: boolean;
  match3DEnabled?: boolean;
  narrationEnabled?: boolean;
  oneHandMode?: boolean;
  aiDifficulty?: AiDifficulty;
  masterVolume?: number;
  uiVolume?: number;
  sfxVolume?: number;
  crowdVolume?: number;
  narrationVolume?: number;
}

export interface ChallengeScenario {
  id: string;
  title: string;
  description: string;
  clubId: string;
  leagueId: string;
  difficulty: 'Médio' | 'Difícil' | 'Extremo';
  budgetOverride?: number;
  goalText: string;
  targetRankMax: number;
}

export interface ClubExtended {
  staff?: StaffMember[];
  facilities?: FacilityLevels;
  sponsor?: SponsorContract;
  socioCount?: number;
}

export interface ClubHistorySeason {
  season: number;
  competitionId: string;
  competitionName: string;
  tier: number;
  position: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  champion: boolean;
  runnerUp: boolean;
  promoted: boolean;
  relegated: boolean;
  topScorerName?: string;
  topScorerGoals?: number;
  topAssistName?: string;
  topAssistCount?: number;
  coachName?: string;
  finalBudget: number;
  avgAttendance?: number;
}

export interface ClubHistoryRecord {
  clubId: string;
  clubName: string;
  titles: number;
  runnerUps: number;
  promotions: number;
  relegations: number;
  finalsPlayed: number;
  bestWin?: { label: string; margin: number; season: number } | null;
  worstLoss?: { label: string; margin: number; season: number } | null;
  pointsRecord?: { points: number; season: number; competitionName: string } | null;
  bestWinStreak?: number;
  seasons: ClubHistorySeason[];
}

export interface PlayerSeasonHistoryEntry {
  season: number;
  clubId: string;
  clubName: string;
  appearances: number;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  averageRating: number;
  overall: number;
  marketValue: number;
  weeklyWage: number;
}

export interface PlayerHistoryRecord {
  playerId: string;
  playerName: string;
  previousClubs: string[];
  titles: string[];
  injuries: Array<{ season: number; day: number; type: string; days: number }>;
  transfers: Array<{ season: number; day: number; fromClub: string; toClub: string; fee: number; kind: 'transfer' | 'loan' | 'free' | 'academy' }>;
  overallProgression: Array<{ season: number; overall: number }>;
  seasons: PlayerSeasonHistoryEntry[];
}

export interface CoachSeasonRecord {
  season: number;
  clubId: string;
  clubName: string;
  competitionName: string;
  position: number;
  points: number;
  won: number;
  drawn: number;
  lost: number;
  promoted: boolean;
  relegated: boolean;
  titles: string[];
  formationUsed: string;
  midSeasonExit?: boolean;
  objectivesSummary?: Array<{
    id: string;
    title: string;
    status: BoardObjective['status'];
    progressLabel?: string;
  }>;
}

export interface CoachHistoryRecord {
  coachName: string;
  reputation: number;
  clubsManaged: string[];
  titles: number;
  promotions: number;
  dismissals: number;
  formationsUsed: Record<string, number>;
  decisionsLog: Array<{ day: number; season: number; summary: string }>;
  seasons: CoachSeasonRecord[];
}

export interface WorldHistoricalRecord {
  id: string;
  season: number;
  competitionId?: string;
  competitionName: string;
  winnerClubId?: string;
  winnerClubName: string;
  runnerUpClubId?: string;
  runnerUpClubName?: string;
  topScorerName?: string;
  topScorerGoals?: number;
  notes?: string;
}

export interface GameState {
  version?: string;
  slotKey?: SlotKey;
  saveId: string;
  saveMetadata?: SaveEnvelopeMetadata;
  careerEventLog?: CareerEventLogState;
  createdAt: string;
  updatedAt: string;
  dataProfile?: DataProfileId;
  dataPackId?: string;
  dataPackName?: string;
  country: string;
  leagueId: string;
  leagueName: string;
  seasonYear: number;
  currentDay: number;
  currentRound: number;
  totalRounds: number;
  userClubId: string;
  coach: CoachProfile;
  coachContract?: CoachContract | null;
  boardConfidence: number; // 0-100
  supporterConfidence: number; // 0-100
  boardAlertActive?: boolean;
  ultimatumRemaining?: number | null;
  coachFired?: boolean;
  trainingFocus: TrainingFocus;
  trainingIntensity?: 'leve' | 'media' | 'alta';
  promotedYouthCount: number;
  challengeId?: string;
  clubs: Array<Club & ClubExtended>;
  fixtures: MatchFixture[];
  competitions?: CompetitionState[];
  freeAgents: Player[];
  staffMarket?: StaffMember[];
  loans?: LoanAgreement[];
  loanOffers?: LoanOffer[];
  incomingTransferOffers?: IncomingTransferOffer[];
  objectives: BoardObjective[];
  finances: FinanceEntry[];
  news: NewsItem[];
  socialFeed?: SocialPost[];
  pendingPress: PressPrompt | null;
  pendingScene?: CareerScene | null;
  /** Eventos visuais gerados pelo domínio e aguardando consumo da apresentação. */
  pendingPresentationEvents?: PendingPresentationEvent[];
  /** IDs já exibidos ou pulados, para impedir repetição após save/load. */
  completedPresentationEventIds?: string[];
  pendingCutscene?: {
    id: string;
    kind:
      | 'career_start'
      | 'title'
      | 'signing'
      | 'promotion'
      | 'relegation'
      | 'derby'
      | 'call_up'
      | 'awards'
      | 'board_meeting';
    title: string;
    subtitle: string;
    badgeText?: string;
  } | null;
  careerMode?: CareerMode;
  regionId?: RegionId;
  userNationalTeamId?: string | null;
  nationalTeams?: NationalTeam[];
  nationalTeamInvites?: NationalTeamInvite[];
  internationalFixtures?: InternationalFixture[];
  awardsHistory?: SeasonAwardsReport[];
  worldRankings?: WorldRankingsSnapshot;
  worldMemory?: Array<{
    id: string;
    day: number;
    season: number;
    kind: WorldMemoryCategory;
    clubId?: string;
    playerId?: string;
    summary: string;
    meta?: Record<string, string | number>;
  }>;
  aiTransferLedger?: AiTransferDecisionEntry[];
  conversations?: PlayerConversation[];
  trophies?: TrophyRecord[];
  historicalRecords?: WorldHistoricalRecord[];
  clubHistory?: Record<string, ClubHistoryRecord>;
  playerHistory?: Record<string, PlayerHistoryRecord>;
  coachHistory?: CoachHistoryRecord;
  recentMediaHistory?: Array<{ key: string; day: number }>;
  lastAiReasons?: string[];
  transferNegotiation?: {
    clubId: string;
    playerId: string;
    round: number;
    counterOffer: number | null;
    lastReasons: string[];
  } | null;
  transferSession?: NegotiationSession | null;
  seasonAwards?: SeasonAwardsSummary | null;
  shortlistPlayerIds?: string[];
  activeScoutingAssignment?: ScoutingAssignmentId;
  youthScoutAssignments?: YouthScoutAssignment[];
  youthScoutReports?: YouthScoutReport[];
  pendingInstallments?: TransferInstallment[];
  appearanceBonuses?: TransferAppearanceBonus[];
  managerJobOpenings?: ManagerJobOpening[];
  sackedAlert?: SackedAlert | null;
  opponentInstruction?: OpponentMatchInstruction | null;
  activePromises?: PlayerPromise[];
  lastTeamMeetingDay?: number | null;
  lastBoardRequestDay?: number | null;
  pendingPreContracts?: PreContractDeal[];
  pendingBudgetBargain?: MidSeasonBudgetBargain | null;
  budgetBargainHistory?: MidSeasonBudgetBargain[];
  coachLegacySnapshots?: CoachLegacySnapshot[];
  onboardingProgress?: OnboardingProgressState;
  humanManagers?: HumanManagerSlot[];
  activeHumanManagerIndex?: number;
  hotSeatTurnHandoffPending?: boolean;
  lastMatchId: string | null;
  seasonFinished: boolean;
}

export interface CoachContract {
  clubId: string;
  clubName: string;
  monthlySalary: number;
  durationMonths: number;
  signedDay: number;
  signedSeasonYear: number;
  targetObjective: string;
}

export interface SackedAlert {
  clubName: string;
  reason: string;
  day: number;
}

export interface HumanManagerSlot {
  id: string;
  name: string;
  nationality: string;
  clubId: string;
  clubName: string;
  clubShortName: string;
  clubPrimary: string;
  appearance?: CoachAppearance;
  philosophy: CoachProfile['philosophy'];
  boardConfidence: number;
  supporterConfidence: number;
  objectives: BoardObjective[];
  coachContract?: CoachContract | null;
  sackedAlert?: SackedAlert | null;
  pendingPress?: PressPrompt | null;
  readyForRound: boolean;
  trophiesCount?: number;
}

export interface OnboardingProgressState {
  dismissed?: boolean;
  mastered?: boolean;
  tacticsReviewed?: boolean;
  trainingPlanned?: boolean;
  opponentReportOpened?: boolean;
  liveOrHighlightsWatched?: boolean;
  postMatchReportViewed?: boolean;
  postMatchAdjustmentApplied?: boolean;
  marketNeedIdentified?: boolean;
  marketSearched?: boolean;
  costAnalyzed?: boolean;
  proposalOrLoanSent?: boolean;
  contractsOrRotationReviewed?: boolean;
  calendarAdvancedAfterPlan?: boolean;
}

export type CornerAttackRoutine = 'primeiro_pau' | 'segundo_pau' | 'curto' | 'area';
export type FreeKickAttackRoutine = 'direto' | 'cruzamento' | 'ensaiada';
export type SetPieceDefenseMarking = 'zona' | 'individual' | 'mista';

export interface SetPieceTactics {
  cornerAttack: CornerAttackRoutine;
  freeKickAttack: FreeKickAttackRoutine;
  defensiveMarking: SetPieceDefenseMarking;
}

export interface TransferInstallment {
  id: string;
  transferId: string;
  playerName: string;
  payerClubId: string;
  receiverClubId: string;
  amount: number;
  dueDay: number;
  seasonYear: number;
  installmentIndex: number;
  totalInstallments: number;
  paid: boolean;
}

export interface TransferAppearanceBonus {
  id: string;
  transferId: string;
  playerId: string;
  playerName: string;
  payerClubId: string;
  receiverClubId: string;
  amount: number;
  targetMatches: number;
  startingMatchesCount: number;
  settled: boolean;
}

export type WorldMemoryCategory =
  | 'title'
  | 'promotion'
  | 'relegation'
  | 'rivalry'
  | 'big_sale'
  | 'record'
  | 'crisis'
  | 'manager_change'
  | 'key_decision'
  | 'academy_graduate'
  | 'standout_season'
  | 'derby'
  | 'transfer'
  | 'promise';

export interface AiTransferDecisionEntry {
  id: string;
  day: number;
  season: number;
  buyerClubId: string;
  buyerClubName: string;
  buyerShortName: string;
  sellerClubId: string;
  sellerClubName: string;
  sellerShortName: string;
  playerId: string;
  playerName: string;
  position: PlayerPosition;
  overall: number;
  fee: number;
  decision: 'accepted' | 'rejected' | 'loan';
  reasons: string[];
}

export interface ManagerInterviewOption {
  id: string;
  label: string;
  score: number;
}

export interface ManagerInterviewQuestion {
  id: string;
  prompt: string;
  options: ManagerInterviewOption[];
}

export interface ManagerJobOpening {
  id: string;
  clubId: string;
  clubName: string;
  shortName: string;
  leagueName: string;
  tier: LeagueTier;
  reputation: number;
  budget: number;
  currentPosition: number;
  reason: string;
  kind: 'vaga_aberta' | 'convite_direto' | 'resgate';
  minReputation: number;
  createdDay: number;
  expiresDay: number;
  monthlySalary?: number;
  durationMonths?: number;
  targetObjective?: string;
  pressureLevel?: 'Baixa' | 'Média' | 'Alta';
  firingRiskLevel?: 'Baixo' | 'Moderado' | 'Alto';
  applicationStatus?: 'none' | 'applied' | 'interviewed' | 'offered' | 'rejected';
  interviewScore?: number;
  interviewFeedback?: string;
  interviewQuestions?: ManagerInterviewQuestion[];
}

export interface NationalTeam {
  id: string;
  name: string;
  shortName: string;
  country: string;
  confederation: 'CONMEBOL' | 'UEFA' | 'CONCACAF' | 'CAF' | 'AFC';
  colors: [string, string];
  rankingPoints: number;
  fifaRank: number;
  previousRank?: number;
  reputation: number;
  federationPressure: number;
  fanConfidence: number;
  tacticalStyle: TacticalStyle;
  formation: FormationId;
  coachName: string;
  captainId: string | null;
  calledUpPlayerIds: string[];
  naturalizationRule: 'padrao' | 'flexivel';
  titles: string[];
}

export interface InternationalFixture {
  id: string;
  competitionName: string;
  competitionType: 'friendly' | 'qualifiers' | 'continental_cup' | 'world_cup';
  stageLabel: string;
  day: number;
  homeTeamId: string;
  awayTeamId: string;
  played: boolean;
  homeGoals: number | null;
  awayGoals: number | null;
  decidedByPenalties?: boolean;
  penaltyHome?: number | null;
  penaltyAway?: number | null;
  winnerTeamId?: string | null;
  scorers: Array<{ teamId: string; playerId: string; playerName: string; minute: number }>;
}

export interface AwardCandidate {
  entityId: string;
  name: string;
  clubName: string;
  nationality?: string;
  position?: PlayerPosition;
  score: number;
  statsSummary: string;
  voteShare?: number;
}

export interface AwardCategoryResult {
  id: string;
  title: string;
  subtitle: string;
  competitionName?: string;
  winner: AwardCandidate | null;
  candidates: AwardCandidate[];
}

export interface SeasonAwardsReport {
  seasonYear: number;
  generatedDay: number;
  bestInWorld: AwardCategoryResult;
  bestInLeague: AwardCategoryResult;
  bestYoungPlayer: AwardCategoryResult;
  bestGoalkeeper: AwardCategoryResult;
  bestDefender: AwardCategoryResult;
  bestMidfielder: AwardCategoryResult;
  bestForward: AwardCategoryResult;
  topScorer: AwardCategoryResult;
  topAssister: AwardCategoryResult;
  bestCoach: AwardCategoryResult;
  playerOfMonth: AwardCategoryResult;
  coachOfMonth: AwardCategoryResult;
  teamOfSeason: AwardCandidate[];
  worldXI: AwardCandidate[];
  goalOfTheYear?: {
    playerName: string;
    clubName: string;
    matchLabel: string;
    minute: number;
    description: string;
  };
}

export interface RankingEntry {
  id: string;
  name: string;
  subtitle: string;
  rank: number;
  previousRank: number;
  delta: number;
  bestRank: number;
  worstRank: number;
  score: number;
  trend: 'up' | 'down' | 'stable';
  reason: string;
}

export interface WorldRankingsSnapshot {
  seasonYear: number;
  updatedDay: number;
  clubs: RankingEntry[];
  nationalTeams: RankingEntry[];
  coaches: RankingEntry[];
  players: RankingEntry[];
  youngsters: RankingEntry[];
  topScorers: RankingEntry[];
  topAssisters: RankingEntry[];
  risingClubs: RankingEntry[];
  crisisClubs: RankingEntry[];
}

export interface SaveSlotSummary {
  saveId: string;
  slotKey?: SlotKey;
  dataProfile?: DataProfileId;
  clubName: string;
  leagueName: string;
  coachName: string;
  round: number;
  totalRounds: number;
  currentDay: number;
  seasonYear?: number;
  updatedAt: string;
}

export interface OpponentMatchInstruction {
  targetFixtureId?: string | null;
  markTargetPlayerId: string | null;
  targetPressing: 'normal' | 'duro';
  blockFlank: 'nenhum' | 'esquerdo' | 'direito' | 'centro';
}

export interface MatchShotPoint {
  id: string;
  minute: number;
  side: 'home' | 'away';
  playerName: string;
  x: number; // 0..100 horizontal pitch percentage (home attacks right, away attacks left)
  y: number; // 0..100 vertical pitch percentage
  xg: number; // 0.03..0.85
  isGoal: boolean;
  onTarget: boolean;
}

export interface MentoringPair {
  id: string;
  mentorId: string;
  menteeId: string;
  startedDay: number;
  progress: number; // 0..100
}

export interface PlayerPromise {
  id: string;
  playerId: string;
  playerName: string;
  kind: 'titularidade' | 'minutos' | 'renovacao';
  label: string;
  targetMatches: number;
  matchesFulfilled: number;
  createdDay: number;
  deadlineDay: number;
  status: 'ativa' | 'cumprida' | 'quebrada';
}

export type TeamMeetingTone = 'cobrar' | 'apoiar' | 'unir_decisao';

export interface PreContractDeal {
  id: string;
  playerId: string;
  playerName: string;
  position: PlayerPosition;
  overall: number;
  fromClubId: string;
  fromClubName: string;
  toClubId: string;
  agreedWeeklyWage: number;
  signedDay: number;
  arrivalSeasonYear: number;
  settled?: boolean;
}

export interface BiddingWarState {
  rivalClubId: string;
  rivalClubName: string;
  rivalShortName: string;
  rivalBid: number;
  round: number;
  status: 'active' | 'won' | 'lost';
}

export interface StadiumNamingRightsContract {
  id: string;
  originalName: string;
  commercialName: string;
  sponsorName: string;
  monthlyValueBrl: number;
  startDay: number;
  endDay: number;
  renewalEligible: boolean;
  lastPaidDay?: number;
}

export type PlayerAgentPersonality = 'agressivo' | 'diplomatico' | 'ganancioso' | 'leal';

export interface PlayerAgentProfile {
  id: string;
  name: string;
  personality: PlayerAgentPersonality;
  commissionPct: number;
  relationWithClub: number; // 0-100
}

export interface MidSeasonBudgetBargain {
  id: string;
  seasonYear: number;
  day: number;
  clubId: string;
  trigger: 'acima_meta' | 'abaixo_meta';
  currentRank: number;
  currentTargetRankMax: number;
  proposedTargetRankMax: number;
  budgetDeltaBrl: number;
  boardConfidenceDeltaOnAccept: number;
  boardConfidenceDeltaOnReject: number;
  headline: string;
  rationale: string;
  status: 'pending' | 'accepted' | 'rejected';
  resolvedDay?: number;
}

export type SquadDepthSector = 'GOL' | 'LAT' | 'ZAG' | 'MEI' | 'PON' | 'ATA';

export interface SquadSectorTarget {
  minTotal: number;
  minStarters: number;
  minBackups: number;
  minYouth: number;
}

export type SquadDepthTarget = Record<SquadDepthSector, SquadSectorTarget>;

export interface StadiumLegendBust {
  id: string;
  playerId: string;
  playerName: string;
  clubId: string;
  stadiumName: string;
  inauguratedDay: number;
  inauguratedSeasonYear: number;
  seasonsAtClub: number;
  appearancesAtClub: number;
  titlesAtClub: number;
  youthMoraleBonusApplied: number;
  summary: string;
}

export interface SquadPairRelation {
  id: string;
  playerAId: string;
  playerBId: string;
  kind: 'amizade' | 'atrito';
  origin: string;
  intensity: number; // 1-100
  createdDay: number;
  expiresDay: number;
}

export interface CoachLegacySnapshot {
  id: string;
  coachName: string;
  trainingMethod: TrainingFocus;
  tacticalStyle: TacticalStyle;
  formation: FormationId;
  infrastructureBonusPct: number; // 0-12
  originClubId: string;
  originClubName: string;
  seasonYear: number;
  recordedDay: number;
}

export type ClubAmbassadorRole =
  | 'marca_global'
  | 'base_mentoria'
  | 'relacoes_institucionais';

export interface ClubAmbassador {
  id: string;
  playerId: string;
  playerName: string;
  clubId: string;
  role: ClubAmbassadorRole;
  activatedDay: number;
  expiresDay: number;
  commercialBonusPct: number;
  youthMoraleBonus: number;
  scoutingRepBonus: number;
  reason: string;
}

export type IncomingTransferOfferStatus =
  | 'pending'
  | 'countered'
  | 'accepted'
  | 'rejected'
  | 'expired'
  | 'withdrawn';

export interface IncomingTransferOffer {
  id: string;
  playerId: string;
  playerName: string;
  playerPosition: PlayerPosition;
  playerOverall: number;
  playerAge: number;
  buyerClubId: string;
  buyerClubName: string;
  buyerClubShortName: string;
  buyerClubCountry: string;
  buyerReputation: number;
  feeOffer: number;
  marketValuation: number;
  maxBuyerBudget: number;
  createdDate: string;
  expiresDate: string;
  status: IncomingTransferOfferStatus;
  urgency: 'normal' | 'urgent' | 'irrefusable';
  reason: string;
  counterAmount?: number;
  counterRounds: number;
  buyerResponseNote?: string;
  isArchRival: boolean;
}


