import { INDIVIDUAL_TRAINING_LABELS } from '../../../game/cm16Systems';
import { computePlayerPersonality } from '../../../game/deepSystems';
import { projectPlayerAvailability } from '../../../game/playerAvailability';
import type {
  Club,
  GameState,
  IndividualTrainingFocus,
  Player,
  PlayerPosition,
  PositionGroup,
} from '../../../game/types';
import { POSITION_LABEL_PT, getPlayerImportance, getPositionGroup } from '../../../game/worldGenerator';

export type SquadHubTab = 'status' | 'stats' | 'attributes' | 'financial';

export type SquadHubFilterMode =
  | 'ALL'
  | 'STARTERS'
  | PositionGroup
  | 'AVAILABLE'
  | 'INJURED'
  | 'EXPIRING'
  | 'YOUTH'
  | 'NEGOTIABLE';

export type SquadHubSortKey =
  | 'number'
  | 'position'
  | 'name'
  | 'age'
  | 'overall'
  | 'role'
  | 'form'
  | 'morale'
  | 'stamina'
  | 'contributions'
  | 'contract';

export type SortDirection = 'asc' | 'desc';

export type FifaRolePt = 'Titular Absoluto' | 'Importante' | 'Rotação' | 'Promessa';
export type FormTrend = 'up' | 'flat' | 'down';
export type FormLabelPt = 'Boa' | 'Regular' | 'Baixa';
export type MoraleLevelPt = 'Feliz' | 'Satisfeito' | 'Preocupado';
export type SentimentLevel = 'positive' | 'neutral' | 'negative';

export interface FifaSixAttributes {
  ritmo: number;
  finalizacao: number;
  passe: number;
  drible: number;
  defesa: number;
  fisico: number;
}

export interface AttributeHighlight {
  label: string;
  value: number;
}

export interface DetailedAttrItem {
  key: string;
  label: string;
  value: number;
  boostedByTraining: boolean;
}

export interface DetailedAttrGroups {
  tecnicos: DetailedAttrItem[];
  mentais: DetailedAttrItem[];
  fisicos: DetailedAttrItem[];
}

export interface SquadHubClubSummary {
  clubName: string;
  clubShort: string;
  gkCount: number;
  defCount: number;
  midCount: number;
  fwdCount: number;
  totalCount: number;
  averageOvr: number;
  averageMorale: number;
  averageStamina: number;
}

export interface SquadHubPlayerRow {
  player: Player;
  shirtNumber: number;
  firstName: string;
  lastName: string;
  positionGroup: PositionGroup;
  positionLabel: string;
  isStarter: boolean;
  isCaptain: boolean;
  rolePt: FifaRolePt;
  formTrend: FormTrend;
  formLabelPt: FormLabelPt;
  moraleLevelPt: MoraleLevelPt;
  countryCode: string;
  preferredFootPt: string;
  heightWeightLabel: string;
  statusSummary: string;
  availabilityLabel: string;
  availabilityTone: 'positive' | 'warning' | 'danger';
  sharpnessValue: number;
  statusBadges: {
    desempenho: SentimentLevel;
    tempoDeJogo: SentimentLevel;
    equipe: SentimentLevel;
    contrato: SentimentLevel;
  };
  openConversationsCount: number;
  activePromisesCount: number;
  sixAttributes: FifaSixAttributes;
  attributeHighlights: AttributeHighlight[];
  estimatedStarts: number;
  estimatedMinutes: number;
  passAccuracyPct: number;
  tacklesWonPct: number;
  signingBonusEstimate: number;
  availability: ReturnType<typeof projectPlayerAvailability>;
}

const GROUP_ORDER: Record<PositionGroup, number> = {
  GK: 0,
  DEF: 1,
  MID: 2,
  FWD: 3,
};

const POS_SUB_ORDER: Record<PlayerPosition, number> = {
  GK: 0,
  RB: 1,
  CB: 2,
  LB: 3,
  DM: 4,
  CM: 5,
  AM: 6,
  RW: 7,
  LW: 8,
  ST: 9,
};

const ROLE_ORDER: Record<FifaRolePt, number> = {
  'Titular Absoluto': 0,
  Importante: 1,
  Rotação: 2,
  Promessa: 3,
};

const MORALE_ORDER: Record<MoraleLevelPt, number> = {
  Feliz: 0,
  Satisfeito: 1,
  Preocupado: 2,
};

const FORM_ORDER: Record<FormTrend, number> = {
  up: 0,
  flat: 1,
  down: 2,
};

export function sanitizeDisplayAmpersand(text: string): string {
  return text.replace(/\s*&\s*/g, ' e ');
}

export function normalizeSearchText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function splitPlayerName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return { firstName: '', lastName: fullName.trim() || 'Atleta' };
  }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
}

export function resolveCountryCode(nationality: string): string {
  const norm = normalizeSearchText(nationality.trim());
  if (!norm) return 'BRA';
  if (norm.includes('brasil') || norm.includes('brazil') || norm === 'bra') return 'BRA';
  if (norm.includes('argentin') || norm === 'arg') return 'ARG';
  if (norm.includes('urugu') || norm === 'uru') return 'URU';
  if (norm.includes('colomb') || norm === 'col') return 'COL';
  if (norm.includes('paragu') || norm === 'par') return 'PAR';
  if (norm.includes('chile') || norm === 'chi') return 'CHI';
  if (norm.includes('equad') || norm.includes('ecuad') || norm === 'ecu') return 'ECU';
  if (norm.includes('peru') || norm === 'per') return 'PER';
  if (norm.includes('venez') || norm === 'ven') return 'VEN';
  if (norm.includes('boliv') || norm === 'bol') return 'BOL';
  if (norm.includes('portug') || norm === 'por') return 'POR';
  if (norm.includes('espanh') || norm.includes('spain') || norm === 'esp') return 'ESP';
  if (norm.includes('franc') || norm === 'fra') return 'FRA';
  if (norm.includes('ital') || norm === 'ita') return 'ITA';
  if (norm.includes('alem') || norm.includes('german') || norm === 'ger' || norm === 'ale') return 'GER';
  if (norm.includes('inglat') || norm.includes('englan') || norm.includes('reino') || norm === 'eng') return 'ENG';
  if (norm.includes('holand') || norm.includes('paises baixos') || norm.includes('nether') || norm === 'ned') return 'NED';
  if (norm.includes('belg') || norm === 'bel') return 'BEL';
  if (norm.includes('mexic') || norm === 'mex') return 'MEX';
  if (norm.includes('estados unidos') || norm.includes('eua') || norm === 'usa') return 'USA';
  if (norm.includes('jap') || norm === 'jpn') return 'JPN';
  if (norm.includes('corei') || norm.includes('korea') || norm === 'kor') return 'KOR';
  if (norm.includes('niger') || norm === 'nga') return 'NGA';
  if (norm.includes('seneg') || norm === 'sen') return 'SEN';
  if (norm.includes('marroc') || norm.includes('moroc') || norm === 'mar') return 'MAR';
  if (norm.includes('croac') || norm.includes('croat') || norm === 'cro') return 'CRO';
  return norm.slice(0, 3).toUpperCase();
}

const POSITION_PREFERRED_NUMBERS: Record<PlayerPosition, readonly number[]> = {
  GK: [1, 12, 23, 22, 31, 33, 40],
  RB: [2, 13, 22, 29, 32, 42],
  CB: [3, 4, 5, 14, 24, 25, 28, 34, 35],
  LB: [6, 16, 26, 36, 13, 21],
  DM: [5, 8, 15, 25, 28, 29, 30],
  CM: [8, 18, 20, 15, 16, 21, 27, 38],
  AM: [10, 7, 11, 20, 27, 14, 17],
  LW: [11, 7, 17, 19, 27, 37, 47],
  RW: [7, 11, 17, 19, 27, 30, 39],
  ST: [9, 19, 21, 18, 29, 39, 99],
};

/**
 * Garante numeração única por elenco e coerente por posição:
 * - Camisa #1 exclusiva de goleiros (GK).
 * - Elimina números duplicados preservando os titulares/OVR mais alto primeiro.
 */
export function buildUniqueShirtNumberMap(
  players: readonly Player[],
  starterSet?: ReadonlySet<string>
): Map<string, number> {
  const result = new Map<string, number>();
  const used = new Set<number>();

  // Prioriza goleiros primeiro (para garantir #1 no titular) e depois titulares/maior OVR
  const ordered = [...players].sort((a, b) => {
    const aGk = a.position === 'GK' ? 0 : 1;
    const bGk = b.position === 'GK' ? 0 : 1;
    if (aGk !== bGk) return aGk - bGk;
    const aStart = starterSet?.has(a.id) ? 0 : 1;
    const bStart = starterSet?.has(b.id) ? 0 : 1;
    if (aStart !== bStart) return aStart - bStart;
    return b.overall - a.overall;
  });

  // 1ª passagem: preserva números válidos, únicos e coerentes (sem #1 em jogador de linha)
  const pending: Player[] = [];
  for (const p of ordered) {
    const raw = typeof p.shirtNumber === 'number' ? Math.floor(p.shirtNumber) : 0;
    const validForPos = raw >= 1 && raw <= 99 && (p.position === 'GK' || raw !== 1);
    if (validForPos && !used.has(raw)) {
      used.add(raw);
      result.set(p.id, raw);
    } else {
      pending.push(p);
    }
  }

  // 2ª passagem: atribui número preferencial livre por posição para duplicados/inválidos
  for (const p of pending) {
    const prefs = POSITION_PREFERRED_NUMBERS[p.position] ?? [];
    let chosen = prefs.find((num) => !used.has(num) && (p.position === 'GK' || num !== 1));
    if (chosen === undefined) {
      for (let n = p.position === 'GK' ? 1 : 2; n <= 99; n += 1) {
        if (!used.has(n)) {
          chosen = n;
          break;
        }
      }
    }
    const finalNum = chosen ?? 99;
    used.add(finalNum);
    result.set(p.id, finalNum);
  }

  return result;
}

export function resolvePlayerShirtNumber(player: Player, indexFallback: number): number {
  if (typeof player.shirtNumber === 'number' && player.shirtNumber > 0) {
    return player.shirtNumber;
  }
  return indexFallback + 1;
}

export function resolvePreferredFootPt(foot: Player['preferredFoot']): string {
  if (foot === 'left') return 'Esquerdo';
  if (foot === 'both') return 'Ambidestro';
  return 'Direito';
}

export function resolveHeightAndWeight(player: Player): string {
  let cm = player.heightCm;
  let hash = 0;
  for (let i = 0; i < player.id.length; i += 1) {
    hash = (hash * 31 + player.id.charCodeAt(i)) % 997;
  }
  if (!cm) {
    if (player.position === 'GK') cm = 186 + (hash % 10);
    else if (player.position === 'CB') cm = 182 + (hash % 11);
    else if (player.position === 'ST') cm = 176 + (hash % 12);
    else cm = 170 + (hash % 13);
  }
  const weightKg = Math.round(cm - 103 + (player.attributes.phy - 65) * 0.18 + (hash % 5) - 2);
  const clampedKg = Math.max(60, Math.min(98, weightKg));
  return `${(cm / 100).toFixed(2).replace('.', ',')}m / ${clampedKg}kg`;
}

export function mapPlayerRolePt(
  player: Player,
  club: Club,
  isStarter: boolean
): FifaRolePt {
  const imp = getPlayerImportance(player, club);
  if (imp === 'Pilar' || (isStarter && club.captainId === player.id)) {
    return 'Titular Absoluto';
  }
  if (imp === 'Titular' || isStarter) {
    return 'Importante';
  }
  if (imp === 'Promessa' || (player.age <= 21 && player.potential >= player.overall + 5)) {
    return 'Promessa';
  }
  return 'Rotação';
}

export function mapFormTrend(form: number): FormTrend {
  if (form >= 68) return 'up';
  if (form <= 45) return 'down';
  return 'flat';
}

export function mapFormLabelPt(form: number): FormLabelPt {
  if (form >= 68) return 'Boa';
  if (form >= 46) return 'Regular';
  return 'Baixa';
}

export function mapMoraleLevelPt(morale: number): MoraleLevelPt {
  if (morale >= 72) return 'Feliz';
  if (morale >= 50) return 'Satisfeito';
  return 'Preocupado';
}

export function computeFifaSixAttributes(player: Player): FifaSixAttributes {
  const a = player.attributes;
  const clamp = (v: number) => Math.max(1, Math.min(99, Math.round(v)));
  const crossing = a.crossing ?? Math.round(a.pas * 0.85 + a.dri * 0.15);
  const longShot = a.longShot ?? Math.round(a.sho * 0.78 + a.phy * 0.22);
  const firstTouch = a.firstTouch ?? Math.round(a.dri * 0.65 + a.pas * 0.35);
  const heading = a.heading ?? Math.round(a.phy * 0.55 + (player.position === 'ST' ? a.sho : a.def) * 0.45);
  const marking = a.marking ?? Math.round(a.def * 0.8 + a.dec * 0.2);
  const movement = a.movement ?? Math.round(a.dec * 0.6 + a.pac * 0.4);
  const staminaAttr = a.staminaAttr ?? Math.round(a.phy * 0.7 + a.pac * 0.3);

  return {
    ritmo: clamp(a.pac * 0.72 + movement * 0.28),
    finalizacao: clamp(a.sho * 0.65 + longShot * 0.2 + heading * 0.15),
    passe: clamp(a.pas * 0.52 + a.vis * 0.28 + crossing * 0.2),
    drible: clamp(a.dri * 0.6 + firstTouch * 0.25 + a.dec * 0.15),
    defesa:
      player.position === 'GK'
        ? clamp(a.gk * 0.8 + a.dec * 0.2)
        : clamp(a.def * 0.5 + marking * 0.35 + heading * 0.15),
    fisico: clamp(a.phy * 0.55 + staminaAttr * 0.35 + a.ldr * 0.1),
  };
}

export function buildAttributeHighlights(player: Player): AttributeHighlight[] {
  const a = player.attributes;
  const clamp = (v: number) => Math.max(1, Math.min(99, Math.round(v)));
  const crossing = a.crossing ?? Math.round(a.pas * 0.85 + a.dri * 0.15);
  const firstTouch = a.firstTouch ?? Math.round(a.dri * 0.65 + a.pas * 0.35);
  const heading = a.heading ?? Math.round(a.phy * 0.55 + (player.position === 'ST' ? a.sho : a.def) * 0.45);
  const marking = a.marking ?? Math.round(a.def * 0.8 + a.dec * 0.2);
  const movement = a.movement ?? Math.round(a.dec * 0.6 + a.pac * 0.4);
  const staminaAttr = a.staminaAttr ?? Math.round(a.phy * 0.7 + a.pac * 0.3);
  const group = getPositionGroup(player.position);

  if (group === 'GK') {
    return [
      { label: 'Reflexos de Goleiro', value: clamp(a.gk) },
      { label: 'Posicionamento', value: clamp(a.dec) },
      { label: 'Reposição de Bola', value: clamp(a.pas) },
      { label: 'Liderança na Área', value: clamp(a.ldr) },
    ];
  }
  if (group === 'DEF') {
    return [
      { label: 'Marcação Individual', value: clamp(marking) },
      { label: 'Desarme Limpo', value: clamp(a.def) },
      { label: 'Jogo Aéreo', value: clamp(heading) },
      { label: 'Força Física', value: clamp(a.phy) },
    ];
  }
  if (group === 'MID') {
    return [
      { label: 'Visão de Jogo', value: clamp(a.vis) },
      { label: 'Passe Curto e Longo', value: clamp(a.pas) },
      { label: 'Domínio e Controle', value: clamp(firstTouch) },
      { label: 'Resistência', value: clamp(staminaAttr) },
    ];
  }
  return [
    { label: 'Finalização', value: clamp(a.sho) },
    { label: 'Velocidade', value: clamp(a.pac) },
    { label: 'Drible em Espaço Curto', value: clamp(a.dri) },
    { label: player.position === 'ST' ? 'Movimentação na Área' : 'Cruzamento', value: clamp(player.position === 'ST' ? movement : crossing) },
  ];
}

export function buildDetailedAttributeGroups(
  player: Player,
  personality: ReturnType<typeof computePlayerPersonality> | null
): DetailedAttrGroups {
  const a = player.attributes;
  const focus: IndividualTrainingFocus = player.individualTraining ?? 'equilibrado';
  const boosted = new Set(INDIVIDUAL_TRAINING_LABELS[focus].boostedKeys);
  const clamp = (v: number) => Math.max(1, Math.min(99, Math.round(v)));
  const item = (key: string, label: string, value: number): DetailedAttrItem => ({
    key,
    label,
    value: clamp(value),
    boostedByTraining: boosted.has(key),
  });

  const crossing = a.crossing ?? Math.round(a.pas * 0.85 + a.dri * 0.15);
  const longShot = a.longShot ?? Math.round(a.sho * 0.78 + a.phy * 0.22);
  const firstTouch = a.firstTouch ?? Math.round(a.dri * 0.65 + a.pas * 0.35);
  const heading =
    a.heading ?? Math.round(a.phy * 0.55 + (player.position === 'ST' ? a.sho : a.def) * 0.45);
  const marking = a.marking ?? Math.round(a.def * 0.8 + a.dec * 0.2);
  const movement = a.movement ?? Math.round(a.dec * 0.6 + a.pac * 0.4);
  const staminaAttr = a.staminaAttr ?? Math.round(a.phy * 0.7 + a.pac * 0.3);
  const composure = personality
    ? Math.round(personality.pressureResistance * 0.55 + a.dec * 0.3 + a.dri * 0.15)
    : Math.round(a.dec * 0.7 + a.vis * 0.3);
  const workRate = personality
    ? Math.round(personality.professionalism * 0.5 + personality.discipline * 0.25 + staminaAttr * 0.25)
    : Math.round(staminaAttr * 0.6 + a.ldr * 0.4);
  const jumping =
    player.position === 'GK'
      ? Math.round(a.gk * 0.55 + a.phy * 0.45)
      : Math.round(a.phy * 0.5 + heading * 0.35 + a.pac * 0.15);

  const tecnicos: DetailedAttrItem[] = [
    item('sho', 'Finalização', a.sho),
    item('pas', 'Passe', a.pas),
    item('dri', 'Drible', a.dri),
    item('crossing', 'Cruzamento', crossing),
    item('longShot', 'Chute de Longe', longShot),
    item('firstTouch', 'Domínio', firstTouch),
    item('heading', 'Cabeceio', heading),
    item('def', 'Desarme', a.def),
    item('marking', 'Marcação', marking),
  ];

  if (player.position === 'GK') {
    tecnicos.unshift(item('gk', 'Reflexos de Goleiro', a.gk));
  }

  return {
    tecnicos,
    mentais: [
      item('vis', 'Visão de Jogo', a.vis),
      item('dec', 'Decisão', a.dec),
      item('movement', 'Movimentação', movement),
      item('ldr', 'Liderança', a.ldr),
      item('composure', 'Compostura', composure),
      item('workRate', 'Dedicação', workRate),
    ],
    fisicos: [
      item('pac', 'Velocidade', a.pac),
      item('phy', 'Força', a.phy),
      item('staminaAttr', 'Resistência', staminaAttr),
      item('jumping', 'Impulsão', jumping),
      item('fitness', 'Condição Física', player.stamina),
    ],
  };
}

export function buildClubSummary(club: Club): SquadHubClubSummary {
  let gkCount = 0;
  let defCount = 0;
  let midCount = 0;
  let fwdCount = 0;
  let ovrSum = 0;
  let moraleSum = 0;
  let staminaSum = 0;

  for (const p of club.players) {
    const g = getPositionGroup(p.position);
    if (g === 'GK') gkCount += 1;
    else if (g === 'DEF') defCount += 1;
    else if (g === 'MID') midCount += 1;
    else fwdCount += 1;
    ovrSum += p.overall;
    moraleSum += p.morale;
    staminaSum += p.stamina;
  }

  const total = Math.max(1, club.players.length);
  return {
    clubName: club.name,
    clubShort: club.shortName,
    gkCount,
    defCount,
    midCount,
    fwdCount,
    totalCount: club.players.length,
    averageOvr: Math.round(ovrSum / total),
    averageMorale: Math.round(moraleSum / total),
    averageStamina: Math.round(staminaSum / total),
  };
}

export function mapPlayerToHubRow(params: {
  player: Player;
  index: number;
  shirtNumberOverride?: number;
  club: Club;
  state: GameState;
  starterSet: Set<string>;
  clubAvgOverall: number;
  openConvCount: number;
  activePromisesCount: number;
}): SquadHubPlayerRow {
  const {
    player,
    index,
    club,
    state,
    starterSet,
    clubAvgOverall,
    openConvCount,
    activePromisesCount,
  } = params;

  const isStarter = starterSet.has(player.id);
  const isCaptain = club.captainId === player.id;
  const positionGroup = getPositionGroup(player.position);
  const positionLabel = POSITION_LABEL_PT[player.position];
  const rolePt = mapPlayerRolePt(player, club, isStarter);
  const formTrend = mapFormTrend(player.form);
  const formLabelPt = mapFormLabelPt(player.form);
  const moraleLevelPt = mapMoraleLevelPt(player.morale);
  const availability = projectPlayerAvailability(player, state, club.id);
  const { firstName, lastName } = splitPlayerName(player.name);

  let availabilityLabel = 'Disponível para jogo';
  let availabilityTone: 'positive' | 'warning' | 'danger' = 'positive';
  if (player.injuredDays > 0) {
    const ret = availability.injury?.returnDateLabel;
    availabilityLabel = ret
      ? `DM · ${player.injuredDays}d (ret. ${ret})`
      : `Departamento Médico (${player.injuredDays}d)`;
    availabilityTone = 'danger';
  } else if (player.playingOnInjection) {
    availabilityLabel = 'No sacrifício (infiltração)';
    availabilityTone = 'warning';
  } else if (player.suspensionMatches > 0) {
    availabilityLabel = `Suspenso (${player.suspensionMatches} jogo${player.suspensionMatches > 1 ? 's' : ''})`;
    availabilityTone = 'warning';
  }

  let statusSummary = 'Integrado ao elenco';
  if (player.injuredDays > 0) {
    statusSummary = `Recuperação de ${player.injuryType ?? 'lesão muscular'}`;
  } else if (openConvCount > 0) {
    statusSummary = 'Pediu conversa no vestiário';
  } else if (player.contractYears <= 1) {
    statusSummary = 'Último ano de contrato';
  } else if (player.loanListed) {
    statusSummary = 'Listado para empréstimo';
  } else if (player.transferListed) {
    statusSummary = 'Listado para transferência';
  } else if (player.age <= 21 && player.potential >= clubAvgOverall + 4) {
    statusSummary = 'Promessa em evolução';
  } else if (isCaptain) {
    statusSummary = 'Capitão e referência do grupo';
  } else if (isStarter && player.morale >= 78) {
    statusSummary = 'Titular em grande fase';
  }

  const desempenho: SentimentLevel =
    player.appearances === 0
      ? 'neutral'
      : player.averageRating >= 7.0 || player.form >= 72
        ? 'positive'
        : player.averageRating < 6.2 || player.form < 45
          ? 'negative'
          : 'neutral';

  const tempoDeJogo: SentimentLevel = isStarter
    ? 'positive'
    : (player.consecutiveUnusedMatches ?? 0) >= 3 || (rolePt === 'Importante' && !isStarter)
      ? 'negative'
      : 'neutral';

  const equipe: SentimentLevel =
    state.boardConfidence >= 65 && (club.consecutiveLosses ?? 0) < 2
      ? 'positive'
      : state.boardConfidence < 45 || (club.consecutiveLosses ?? 0) >= 3
        ? 'negative'
        : 'neutral';

  const contrato: SentimentLevel =
    player.contractYears <= 1
      ? 'negative'
      : player.contractYears >= 3 && player.morale >= 60
        ? 'positive'
        : 'neutral';

  const sharpnessValue = Math.max(
    10,
    Math.min(100, Math.round(player.form * 0.65 + player.stamina * 0.35))
  );

  const estimatedStarts = isStarter
    ? player.appearances
    : Math.max(0, Math.round(player.appearances * 0.45));
  const estimatedMinutes =
    typeof player.minutesPlayed === 'number' && player.minutesPlayed > 0
      ? player.minutesPlayed
      : Math.round(estimatedStarts * 84 + Math.max(0, player.appearances - estimatedStarts) * 24);
  const passAccuracyPct = Math.max(
    58,
    Math.min(95, Math.round(62 + player.attributes.pas * 0.32 + player.attributes.dec * 0.05))
  );
  const tacklesWonPct = Math.max(
    45,
    Math.min(92, Math.round(46 + player.attributes.def * 0.38 + player.attributes.phy * 0.08))
  );
  const signingBonusEstimate = Math.round(player.weeklyWage * 6);

  return {
    player,
    shirtNumber: params.shirtNumberOverride ?? resolvePlayerShirtNumber(player, index),
    firstName,
    lastName,
    positionGroup,
    positionLabel,
    isStarter,
    isCaptain,
    rolePt,
    formTrend,
    formLabelPt,
    moraleLevelPt,
    countryCode: resolveCountryCode(player.nationality),
    preferredFootPt: resolvePreferredFootPt(player.preferredFoot),
    heightWeightLabel: resolveHeightAndWeight(player),
    statusSummary,
    availabilityLabel,
    availabilityTone,
    sharpnessValue,
    statusBadges: {
      desempenho,
      tempoDeJogo,
      equipe,
      contrato,
    },
    openConversationsCount: openConvCount,
    activePromisesCount,
    sixAttributes: computeFifaSixAttributes(player),
    attributeHighlights: buildAttributeHighlights(player),
    estimatedStarts,
    estimatedMinutes,
    passAccuracyPct,
    tacklesWonPct,
    signingBonusEstimate,
    availability,
  };
}

export function sortSquadHubRows(
  rows: readonly SquadHubPlayerRow[],
  sortKey: SquadHubSortKey,
  direction: SortDirection
): SquadHubPlayerRow[] {
  const dir = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    let cmp = 0;
    switch (sortKey) {
      case 'number':
        cmp = a.shirtNumber - b.shirtNumber;
        break;
      case 'position':
        cmp =
          GROUP_ORDER[a.positionGroup] - GROUP_ORDER[b.positionGroup] ||
          POS_SUB_ORDER[a.player.position] - POS_SUB_ORDER[b.player.position] ||
          b.player.overall - a.player.overall;
        break;
      case 'name':
        cmp = a.player.shortName.localeCompare(b.player.shortName, 'pt-BR');
        break;
      case 'age':
        cmp = a.player.age - b.player.age;
        break;
      case 'overall':
        cmp = a.player.overall - b.player.overall;
        if (cmp === 0) cmp = a.shirtNumber - b.shirtNumber;
        break;
      case 'role':
        cmp = ROLE_ORDER[a.rolePt] - ROLE_ORDER[b.rolePt];
        if (cmp === 0) cmp = b.player.overall - a.player.overall;
        break;
      case 'form':
        cmp = FORM_ORDER[a.formTrend] - FORM_ORDER[b.formTrend];
        if (cmp === 0) cmp = b.player.form - a.player.form;
        break;
      case 'morale':
        cmp = MORALE_ORDER[a.moraleLevelPt] - MORALE_ORDER[b.moraleLevelPt];
        if (cmp === 0) cmp = b.player.morale - a.player.morale;
        break;
      case 'stamina':
        cmp = a.player.stamina - b.player.stamina;
        break;
      case 'contributions': {
        const scoreA = a.player.goals * 2 + a.player.assists + a.player.appearances * 0.05;
        const scoreB = b.player.goals * 2 + b.player.assists + b.player.appearances * 0.05;
        cmp = scoreA - scoreB;
        break;
      }
      case 'contract':
        cmp = a.player.contractYears - b.player.contractYears;
        break;
    }
    return cmp * dir;
  });
}

export function getNextSortState(
  currentKey: SquadHubSortKey,
  currentDir: SortDirection,
  clickedKey: SquadHubSortKey
): { key: SquadHubSortKey; direction: SortDirection } {
  if (currentKey === clickedKey) {
    return {
      key: clickedKey,
      direction: currentDir === 'asc' ? 'desc' : 'asc',
    };
  }
  const defaultDescKeys: SquadHubSortKey[] = ['overall', 'stamina', 'contributions'];
  return {
    key: clickedKey,
    direction: defaultDescKeys.includes(clickedKey) ? 'desc' : 'asc',
  };
}

export function getAdjacentRowId(
  rows: readonly SquadHubPlayerRow[],
  selectedId: string,
  delta: -1 | 1
): string {
  if (rows.length === 0) return selectedId;
  const idx = rows.findIndex((r) => r.player.id === selectedId);
  if (idx === -1) return rows[0].player.id;
  const nextIndex = Math.max(0, Math.min(rows.length - 1, idx + delta));
  return rows[nextIndex].player.id;
}

export function getOvrColorClass(ovr: number, isSelected = false): string {
  if (isSelected) return 'text-[#121316]';
  if (ovr >= 70) return 'text-[#31d158]';
  if (ovr >= 60) return 'text-[#e59c24]';
  return 'text-[#ef5b5b]';
}

export function getOvrAccentHex(value: number): string {
  if (value >= 70) return '#31d158';
  if (value >= 60) return '#e59c24';
  return '#ef5b5b';
}

export function getPositionMapCoords(): Record<PlayerPosition, { x: number; y: number }> {
  return {
    GK: { x: 16, y: 45 },
    LB: { x: 42, y: 16 },
    CB: { x: 38, y: 45 },
    RB: { x: 42, y: 74 },
    DM: { x: 64, y: 45 },
    CM: { x: 88, y: 45 },
    AM: { x: 112, y: 45 },
    LW: { x: 118, y: 17 },
    RW: { x: 118, y: 73 },
    ST: { x: 138, y: 45 },
  };
}
