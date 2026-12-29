import type {
  BadgePattern,
  BadgeShape,
  ClubColors,
  ClubTier,
  CoachProfile,
  CompetitionRules,
  CompetitionType,
  FormationId,
  OpponentCoachProfile,
  PlayerAttributes,
  PlayerPosition,
  RatingProvenance,
  RegionId,
  StaffRole,
  TacticalStyle,
} from '../../game/types';

export type DataProfileId = 'fictional' | 'private-real';

export interface HistoricalRecord {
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

export interface ClubSeed {
  id: string;
  name: string;
  shortName: string;
  city: string;
  state: string;
  country: string;
  stadium: string;
  stadiumCapacity: number;
  colors: ClubColors;
  badgePattern?: BadgePattern;
  badgeShape?: BadgeShape;
  tier?: ClubTier;
  reputation: number;
  fanBase: number;
  budget: number;
  weeklyWageBudget?: number;
  competitionId: string;
  leagueId?: string;
  rivalries?: string[];
  coachName?: string;
  coachProfile?: OpponentCoachProfile;
  preferredFormation?: FormationId;
  tacticalStyle?: TacticalStyle;
  continent?: 'América do Sul' | 'Europa' | 'Mundo';
  boardProject?: string;
  pressForecast?: string;
  difficultyLabel?: 'Fácil' | 'Médio' | 'Difícil' | 'Extremo';
  youthStrength?: number;
  inCrisis?: boolean;
  newlyPromoted?: boolean;
  titlesCount?: number;
  history?: HistoricalRecord[];
}

export interface PlayerSeasonSeedRecord {
  season: number;
  clubId?: string;
  clubName: string;
  appearances: number;
  goals: number;
  assists: number;
  averageRating?: number;
}

export interface PlayerInjurySeedRecord {
  season: number;
  day?: number;
  type: string;
  days: number;
}

export interface PlayerTransferSeedRecord {
  season: number;
  day?: number;
  fromClubName: string;
  toClubName: string;
  fee: number;
  type: 'transfer' | 'loan' | 'free' | 'academy';
}

export interface PlayerSeed {
  id: string;
  name: string;
  shortName?: string;
  age: number;
  nationality: string;
  position: PlayerPosition;
  secondaryPositions?: PlayerPosition[];
  preferredFoot?: 'left' | 'right' | 'both';
  overall: number;
  potential?: number;
  attributes?: Partial<PlayerAttributes>;
  weeklyWage?: number;
  marketValue?: number;
  contractYears?: number;
  clubId: string | null; // null = free agent
  status?: 'active' | 'injured' | 'suspended' | 'transfer_listed' | 'free_agent';
  isYouthProspect?: boolean;
  shirtNumber?: number;
  heightCm?: number;
  ratingProvenance?: RatingProvenance;
  seasonHistory?: PlayerSeasonSeedRecord[];
  injuryHistory?: PlayerInjurySeedRecord[];
  transferHistory?: PlayerTransferSeedRecord[];
}

export interface StaffSeed {
  id: string;
  name: string;
  role: StaffRole;
  rating: number;
  salaryMonthly?: number;
  contractMonths?: number;
  specialty?: string;
  clubId?: string | null; // null/undefined = staff market
}

export interface CompetitionSeed {
  id: string;
  name: string;
  shortName?: string;
  type: CompetitionType;
  tier?: number;
  stateCode?: string;
  season: number;
  clubIds?: string[];
  rules?: CompetitionRules;
  prizeTable?: Record<string, number>;
}

export interface NationalTeamSeed {
  id: string;
  name: string;
  shortName: string;
  country: string;
  confederation: 'CONMEBOL' | 'UEFA' | 'CONCACAF' | 'CAF' | 'AFC';
  colors: ClubColors;
  rankingPoints: number;
  reputation: number;
  coachName: string;
  tacticalStyle?: TacticalStyle;
  formation?: FormationId;
  titlesCount?: number;
  objectives?: string[];
}

export interface DataPack {
  id: string;
  name: string;
  profile: DataProfileId;
  season: number;
  region?: RegionId;
  source?: string;
  licenseNote?: string;
  version?: string;
  defaultCoach?: Partial<CoachProfile>;
  clubs: ClubSeed[];
  players: PlayerSeed[];
  staff: StaffSeed[];
  competitions: CompetitionSeed[];
  nationalTeams?: NationalTeamSeed[];
  historicalRecords?: HistoricalRecord[];
}

export interface DataPackValidationIssue {
  level: 'error' | 'warning';
  code:
    | 'INVALID_JSON'
    | 'INVALID_PROFILE'
    | 'DUPLICATE_CLUB_ID'
    | 'DUPLICATE_PLAYER_ID'
    | 'INVALID_PLAYER_NAME'
    | 'DUPLICATE_STAFF_ID'
    | 'DUPLICATE_COMPETITION_ID'
    | 'MISSING_CLUB_REF'
    | 'INVALID_POSITION'
    | 'ORPHAN_PLAYER_NO_CLUB'
    | 'INCOMPLETE_SQUAD'
    | 'MISSING_GOALKEEPERS'
    | 'OVERSIZED_SQUAD'
    | 'NO_CLUBS'
    | 'NO_COMPETITIONS';
  message: string;
  entityId?: string;
}

export interface DataPackValidationResult {
  valid: boolean;
  errors: DataPackValidationIssue[];
  warnings: DataPackValidationIssue[];
  summary: {
    profile: DataProfileId | 'unknown';
    clubCount: number;
    namedPlayerCount: number;
    freeAgentCount: number;
    staffCount: number;
    competitionCount: number;
    clubsNeedingFallback: string[];
  };
}
