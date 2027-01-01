import { evaluateSquadNeeds, type SimClub } from '../../../sim';
import { getTransferWindowStatus } from '../../../game/marketDealsEngine';
import { computeStandings } from '../../../game/matchEngine';
import type {
  Club,
  GameState,
  IncomingTransferOffer,
  Player,
  PlayerPosition,
} from '../../../game/types';
import { POSITION_LABEL_PT, formatCareerDate } from '../../../game/worldGenerator';
import {
  normalizeSearchText,
  resolveCountryCode,
  sanitizeDisplayAmpersand,
  splitPlayerName,
} from '../squadHub/squadHubAdapter';

export type HubTabId =
  | 'adicionados'
  | 'propostas_enviadas'
  | 'propostas_recebidas'
  | 'lista_transferencias';

export type TableViewMode = 'transferencia' | 'qualidades';

export type SortKey =
  | 'ger_desc'
  | 'ger_asc'
  | 'idade_asc'
  | 'idade_desc'
  | 'valor_desc'
  | 'valor_asc'
  | 'nome_asc'
  | 'nome_desc'
  | 'pos_asc'
  | 'pos_desc'
  | 'status_asc'
  | 'status_desc'
  | 'time_asc'
  | 'time_desc'
  | 'atl_desc'
  | 'atl_asc'
  | 'tec_desc'
  | 'tec_asc'
  | 'fin_desc'
  | 'fin_asc'
  | 'pas_desc'
  | 'pas_asc'
  | 'def_desc'
  | 'def_asc'
  | 'men_desc'
  | 'men_asc';

export type SortColumnId =
  | 'status'
  | 'pos'
  | 'nome'
  | 'idade'
  | 'ger'
  | 'time'
  | 'atl'
  | 'tec'
  | 'fin'
  | 'pas'
  | 'def'
  | 'men'
  | 'valor';

export type HubPositionFilter = 'ALL' | 'GOL' | 'DEF' | 'MEI' | 'ATA';

export type HubNegotiationStatus =
  | 'Observado'
  | 'Em Negociação'
  | 'Interessado'
  | 'Disponível'
  | 'Agente Livre'
  | 'Proposta Recebida'
  | 'Fim de Contrato'
  | 'Na Lista'
  | 'Elenco'
  | 'Recusado';

export interface HubTraitItem {
  id: string;
  label: string;
  shortDesc: string;
  icon: 'zap' | 'target' | 'crosshair' | 'flame' | 'shield' | 'sparkles';
}

export interface TransferHubSummary {
  capAtletica: number;
  habTecnica: number;
  finalizacoes: number;
  passes: number;
  defesa: number;
  mentalidade: number;
}

export interface TransferHubDetailed {
  velocidade: number;
  aceleracao: number;
  drible: number;
  controleBola: number;
  finalizacao: number;
  passeCurto: number;
  visao: number;
  desarme: number;
  resistencia: number;
  compostura: number;
}

export interface TransferHubEntry {
  id: string;
  player: Player;
  club: Club | null;
  buyerClub: Club | null;
  isFreeAgent: boolean;
  isOwnSquad: boolean;
  incomingOffer?: IncomingTransferOffer;
  firstName: string;
  lastName: string;
  shortName: string;
  fullName: string;
  positionLabel: string;
  secondaryPositionLabels: string[];
  positionSector: Exclude<HubPositionFilter, 'ALL'>;
  countryCode: string;
  nationality: string;
  age: number;
  overall: number;
  potential: number;
  heightCm: number;
  weightKg: number;
  preferredFootPt: string;
  skillMoves: number;
  weakFoot: number;
  attackWorkRate: 'Alta' | 'Média' | 'Baixa';
  defenseWorkRate: 'Alta' | 'Média' | 'Baixa';
  status: HubNegotiationStatus;
  marketValueM: number;
  askingPriceM: number;
  wageK: number;
  contractYearsLeft: number;
  contractUntil: number;
  releaseClauseM: number | null;
  summary: TransferHubSummary;
  detailed: TransferHubDetailed;
  traits: HubTraitItem[];
  scoutName: string;
  scoutNote: string;
  scoutFitPercent: number;
  seasonApps: number;
  seasonGoals: number;
  seasonAssists: number;
  seasonRating: number;
  clubName: string;
  clubShortName: string;
  clubPrimary: string;
  clubSecondary: string;
}

export interface TransferWindowMeta {
  clubName: string;
  clubShortName: string;
  clubColors: Club['colors'];
  clubBadgePattern?: Club['badgePattern'];
  clubBadgeShape?: Club['badgeShape'];
  clubTier?: Club['tier'];
  clubReputation: number;
  budgetM: number;
  standingLabel: string;
  isOpen: boolean;
  statusLabel: string;
  daysRemaining: number;
  squadCount: number;
  squadMax: number;
}

export interface WorldTransferMove {
  id: string;
  playerName: string;
  positionLabel: string;
  overall: number;
  fromClub: string;
  toClub: string;
  feeLabel: string;
  dateLabel: string;
}

export const SORT_SEQUENCE: SortKey[] = ['ger_desc', 'idade_asc', 'valor_desc', 'nome_asc'];

export function formatCurrencyM(valueM: number): string {
  if (valueM <= 0) return 'Livre';
  if (valueM < 1) {
    const k = Math.max(10, Math.round(valueM * 1000));
    return `R$ ${k} mil`;
  }
  const rounded = Math.round(valueM * 10) / 10;
  return `R$ ${rounded.toFixed(1).replace('.', ',')} mi`;
}

export function formatWageK(wageK: number): string {
  return `R$ ${Math.max(1, Math.round(wageK))} mil/sem`;
}

export function getOverallBandTextClass(overall: number, selected = false): string {
  if (overall >= 85) {
    return selected ? 'text-[#6EE7B7]' : 'text-[#22C55E]';
  }
  if (overall >= 80) {
    return selected ? 'text-[#67E8F9]' : 'text-[#38BDF8]';
  }
  return selected ? 'text-[#FDE047]' : 'text-[#FACC15]';
}

export function getSummaryBoxClass(val: number): string {
  if (val >= 80) return 'bg-[#22C55E] text-[#052010]';
  if (val >= 70) return 'bg-[#38BDF8] text-[#041826]';
  if (val >= 60) return 'bg-[#EAB308] text-[#1A1302]';
  return 'bg-[#DC2626] text-white';
}

export function getSortLabel(sortKey: SortKey): string {
  switch (sortKey) {
    case 'ger_asc': return 'GER ↑';
    case 'idade_asc': return 'Idade ↑';
    case 'idade_desc': return 'Idade ↓';
    case 'valor_desc': return 'Valor ↓';
    case 'valor_asc': return 'Valor ↑';
    case 'nome_asc': return 'Nome A-Z';
    case 'nome_desc': return 'Nome Z-A';
    case 'pos_asc': return 'Posição ↑';
    case 'pos_desc': return 'Posição ↓';
    case 'status_asc': return 'Status A-Z';
    case 'status_desc': return 'Status Z-A';
    case 'time_asc': return 'Time A-Z';
    case 'time_desc': return 'Time Z-A';
    case 'atl_desc': return 'ATL ↓';
    case 'atl_asc': return 'ATL ↑';
    case 'tec_desc': return 'TEC ↓';
    case 'tec_asc': return 'TEC ↑';
    case 'fin_desc': return 'FIN ↓';
    case 'fin_asc': return 'FIN ↑';
    case 'pas_desc': return 'PAS ↓';
    case 'pas_asc': return 'PAS ↑';
    case 'def_desc': return 'DEF ↓';
    case 'def_asc': return 'DEF ↑';
    case 'men_desc': return 'MEN ↓';
    case 'men_asc': return 'MEN ↑';
    case 'ger_desc':
    default:
      return 'GER ↓';
  }
}

export function toggleSortColumn(current: SortKey, column: SortColumnId): SortKey {
  const defaultDesc: Record<SortColumnId, [SortKey, SortKey]> = {
    status: ['status_asc', 'status_desc'],
    pos: ['pos_asc', 'pos_desc'],
    nome: ['nome_asc', 'nome_desc'],
    idade: ['idade_asc', 'idade_desc'],
    ger: ['ger_desc', 'ger_asc'],
    time: ['time_asc', 'time_desc'],
    atl: ['atl_desc', 'atl_asc'],
    tec: ['tec_desc', 'tec_asc'],
    fin: ['fin_desc', 'fin_asc'],
    pas: ['pas_desc', 'pas_asc'],
    def: ['def_desc', 'def_asc'],
    men: ['men_desc', 'men_asc'],
    valor: ['valor_desc', 'valor_asc'],
  };
  const [first, second] = defaultDesc[column];
  return current === first ? second : first;
}

export function mapPositionToSector(pos: PlayerPosition): Exclude<HubPositionFilter, 'ALL'> {
  if (pos === 'GK') return 'GOL';
  if (pos === 'CB' || pos === 'LB' || pos === 'RB') return 'DEF';
  if (pos === 'DM' || pos === 'CM' || pos === 'AM') return 'MEI';
  return 'ATA';
}

function clampAttr(v: number): number {
  return Math.max(25, Math.min(99, Math.round(v)));
}

export function deriveSummary(player: Player): TransferHubSummary {
  const a = player.attributes;
  const staminaAttr = a.staminaAttr ?? Math.round((a.phy + a.pac) / 2);
  const firstTouch = a.firstTouch ?? Math.round((a.dri + a.pas) / 2);
  const longShot = a.longShot ?? Math.round((a.sho + a.vis) / 2);
  const marking = a.marking ?? a.def;

  if (player.position === 'GK') {
    return {
      capAtletica: clampAttr((a.gk * 0.55 + a.phy * 0.25 + a.pac * 0.2)),
      habTecnica: clampAttr(a.gk * 0.7 + firstTouch * 0.3),
      finalizacoes: clampAttr(a.sho * 0.5 + a.pas * 0.5),
      passes: clampAttr(a.pas * 0.7 + a.vis * 0.3),
      defesa: clampAttr(a.gk * 0.85 + a.dec * 0.15),
      mentalidade: clampAttr(a.dec * 0.55 + a.ldr * 0.45),
    };
  }

  return {
    capAtletica: clampAttr(a.pac * 0.5 + a.phy * 0.3 + staminaAttr * 0.2),
    habTecnica: clampAttr(a.dri * 0.65 + firstTouch * 0.35),
    finalizacoes: clampAttr(a.sho * 0.7 + longShot * 0.3),
    passes: clampAttr(a.pas * 0.65 + a.vis * 0.35),
    defesa: clampAttr(a.def * 0.65 + marking * 0.35),
    mentalidade: clampAttr(a.dec * 0.5 + a.vis * 0.25 + a.ldr * 0.25),
  };
}

function deriveDetailed(player: Player): TransferHubDetailed {
  const a = player.attributes;
  const firstTouch = a.firstTouch ?? Math.round((a.dri + a.pas) / 2);
  const staminaAttr = a.staminaAttr ?? Math.round((a.phy + a.pac) / 2);
  const movement = a.movement ?? Math.round((a.pac + a.dec) / 2);
  return {
    velocidade: clampAttr(a.pac),
    aceleracao: clampAttr((a.pac * 0.7 + movement * 0.3)),
    drible: clampAttr(a.dri),
    controleBola: clampAttr(firstTouch),
    finalizacao: clampAttr(a.sho),
    passeCurto: clampAttr(a.pas),
    visao: clampAttr(a.vis),
    desarme: clampAttr(player.position === 'GK' ? a.gk : a.def),
    resistencia: clampAttr(staminaAttr),
    compostura: clampAttr((a.dec * 0.65 + a.ldr * 0.35)),
  };
}

export function deriveTraits(player: Player): HubTraitItem[] {
  const a = player.attributes;
  const list: HubTraitItem[] = [];

  if (a.pac >= 82) {
    list.push({
      id: 'speedster',
      label: 'Velocista',
      shortDesc: 'Aceleração explosiva para atacar espaços nas costas da linha.',
      icon: 'zap',
    });
  }
  if (a.dri >= 80) {
    list.push({
      id: 'flair',
      label: 'Improviso Técnico',
      shortDesc: 'Alta capacidade de quebra de linha no um contra um.',
      icon: 'sparkles',
    });
  }
  if (a.sho >= 80) {
    list.push({
      id: 'finisher',
      label: 'Finalizador Clínico',
      shortDesc: 'Eficiência elevada dentro da área e em bolas sobradas.',
      icon: 'crosshair',
    });
  }
  if (a.vis >= 80 || a.pas >= 82) {
    list.push({
      id: 'playmaker',
      label: 'Armador de Jogo',
      shortDesc: 'Enxerga passes verticais que desmontam blocos fechados.',
      icon: 'target',
    });
  }
  if (a.def >= 80 || (player.position === 'GK' && a.gk >= 80)) {
    list.push({
      id: 'wall',
      label: player.position === 'GK' ? 'Muralha sob as Traves' : 'Muralha Defensiva',
      shortDesc:
        player.position === 'GK'
          ? 'Reflexo rápido em chutes à queima-roupa e saída segura.'
          : 'Leitura firme para antecipações e desarmes limpos.',
      icon: 'shield',
    });
  }
  if (a.ldr >= 78 || player.overall >= 83) {
    list.push({
      id: 'big-game',
      label: 'Decisivo em Clássicos',
      shortDesc: 'Mantém compostura e lidera o time sob pressão máxima.',
      icon: 'flame',
    });
  }

  if (list.length === 0) {
    list.push({
      id: 'reliable',
      label: 'Regularidade Tática',
      shortDesc: 'Cumpre a função coletiva com disciplina e consistência.',
      icon: 'target',
    });
  }

  return list.slice(0, 6);
}

function deriveWorkRates(player: Player): {
  attack: 'Alta' | 'Média' | 'Baixa';
  defense: 'Alta' | 'Média' | 'Baixa';
} {
  const a = player.attributes;
  const atkScore = (a.sho + a.dri + a.pac) / 3;
  const defScore = (a.def + a.phy + a.dec) / 3;
  const attack: 'Alta' | 'Média' | 'Baixa' =
    player.position === 'GK' ? 'Baixa' : atkScore >= 76 ? 'Alta' : atkScore >= 64 ? 'Média' : 'Baixa';
  const defense: 'Alta' | 'Média' | 'Baixa' =
    player.position === 'GK' ? 'Média' : defScore >= 75 ? 'Alta' : defScore >= 60 ? 'Média' : 'Baixa';
  return { attack, defense };
}

function deriveScoutNote(
  player: Player,
  isFreeAgent: boolean,
  isOwnSquad: boolean,
  incomingOffer?: IncomingTransferOffer
): { note: string; fitPercent: number } {
  if (incomingOffer) {
    const ratio = incomingOffer.marketValuation > 0
      ? Math.round((incomingOffer.feeOffer / incomingOffer.marketValuation) * 100)
      : 100;
    return {
      note: sanitizeDisplayAmpersand(
        incomingOffer.reason ||
          `${incomingOffer.buyerClubName} apresentou proposta equivalente a ${ratio}% do valor de mercado.`
      ),
      fitPercent: Math.max(55, Math.min(99, ratio)),
    };
  }

  if (isOwnSquad) {
    if (player.transferListed) {
      return {
        note: 'Listado para negociação. Pode gerar liquidez imediata ou abrir espaço na folha salarial.',
        fitPercent: Math.max(58, Math.min(92, player.overall)),
      };
    }
    if (player.contractYears <= 1) {
      return {
        note: 'Contrato entrando na reta final. Avalie renovação prioritária ou venda nesta janela.',
        fitPercent: Math.max(65, Math.min(96, player.overall + 4)),
      };
    }
    return {
      note: 'Atleta integrado ao elenco principal. Disponível para renovação ou avaliação de mercado.',
      fitPercent: Math.max(68, Math.min(97, player.overall + 6)),
    };
  }

  const gap = player.potential - player.overall;
  const fitPercent = Math.max(
    62,
    Math.min(98, Math.round(player.overall * 0.72 + player.potential * 0.28 + (isFreeAgent ? 5 : 0)))
  );

  if (isFreeAgent) {
    return {
      note: `Sem vínculo contratual. Chegada imediata sem taxa de transferência, exigindo apenas luvas e salário semanal.`,
      fitPercent,
    };
  }
  if (player.age <= 22 && gap >= 6) {
    return {
      note: `Perfil de alta valorização (+${gap} de margem até o potencial ${player.potential}). Excelente ativo esportivo e financeiro.`,
      fitPercent,
    };
  }
  if (player.contractYears <= 1) {
    return {
      note: 'Contrato curto no clube atual favorece negociação abaixo da pedida padrão ou pré-contrato.',
      fitPercent,
    };
  }
  return {
    note: `Jogador pronto para disputar vaga em ${POSITION_LABEL_PT[player.position]} com boa consistência de rendimento.`,
    fitPercent,
  };
}

function buildEntryFromPlayer(params: {
  player: Player;
  club: Club | null;
  state: GameState;
  userClub: Club;
  isFreeAgent: boolean;
  isOwnSquad: boolean;
  hasOutgoingProposal: boolean;
  incomingOffer?: IncomingTransferOffer;
  clubMap: Map<string, Club>;
}): TransferHubEntry {
  const {
    player,
    club,
    state,
    userClub,
    isFreeAgent,
    isOwnSquad,
    hasOutgoingProposal,
    incomingOffer,
    clubMap,
  } = params;

  const { firstName, lastName } = splitPlayerName(player.name);
  const marketValueM = Math.max(0, player.marketValue / 1_000_000);
  const askingPriceM = isFreeAgent
    ? 0
    : Math.max(0.05, (player.marketValue * (player.transferListed ? 0.95 : 1.15)) / 1_000_000);
  const wageK = Math.max(1, player.weeklyWage / 1_000);

  let status: HubNegotiationStatus = 'Observado';
  if (incomingOffer) {
    status = 'Proposta Recebida';
  } else if (hasOutgoingProposal) {
    status = 'Em Negociação';
  } else if (isFreeAgent) {
    status = 'Agente Livre';
  } else if (isOwnSquad) {
    if (player.transferListed) status = 'Na Lista';
    else if (player.contractYears <= 1) status = 'Fim de Contrato';
    else status = 'Elenco';
  } else if (player.transferListed) {
    status = 'Disponível';
  } else if (player.contractYears <= 1) {
    status = 'Fim de Contrato';
  } else if (player.marketValue <= userClub.budget * 0.75) {
    status = 'Interessado';
  }

  const heightCm = player.heightCm ?? (player.position === 'GK' ? 189 : 178 + (player.overall % 9));
  const weightKg = Math.round(heightCm - 103 + (player.attributes.phy - 70) * 0.18);
  const preferredFootPt =
    player.preferredFoot === 'left'
      ? 'Esquerda'
      : player.preferredFoot === 'both'
        ? 'Ambidestro'
        : 'Direita';

  const skillMoves = Math.max(
    1,
    Math.min(5, Math.round((player.attributes.dri - 45) / 10) + (player.position === 'GK' ? -1 : 1))
  );
  const weakFoot =
    player.preferredFoot === 'both'
      ? 5
      : Math.max(2, Math.min(4, Math.round((player.attributes.pas + player.attributes.sho) / 42)));

  const workRates = deriveWorkRates(player);
  const scoutName =
    userClub.staff?.find((s) => s.role === 'olheiro')?.name ?? 'Departamento de Observação';
  const scout = deriveScoutNote(player, isFreeAgent, isOwnSquad, incomingOffer);

  const buyerClub = incomingOffer ? clubMap.get(incomingOffer.buyerClubId) ?? null : null;
  const releaseClauseRaw = player.contractClauses?.releaseClauseAmount;
  const releaseClauseM =
    typeof releaseClauseRaw === 'number' && releaseClauseRaw > 0
      ? releaseClauseRaw / 1_000_000
      : null;

  return {
    id: incomingOffer ? `incoming:${incomingOffer.id}` : player.id,
    player,
    club,
    buyerClub,
    isFreeAgent,
    isOwnSquad,
    incomingOffer,
    firstName,
    lastName,
    shortName: player.shortName || lastName,
    fullName: player.name,
    positionLabel: POSITION_LABEL_PT[player.position],
    secondaryPositionLabels: (player.secondaryPositions ?? []).map((p) => POSITION_LABEL_PT[p]),
    positionSector: mapPositionToSector(player.position),
    countryCode: resolveCountryCode(player.nationality),
    nationality: player.nationality,
    age: player.age,
    overall: player.overall,
    potential: player.potential,
    heightCm,
    weightKg,
    preferredFootPt,
    skillMoves,
    weakFoot,
    attackWorkRate: workRates.attack,
    defenseWorkRate: workRates.defense,
    status,
    marketValueM,
    askingPriceM,
    wageK,
    contractYearsLeft: Math.max(0, player.contractYears),
    contractUntil: state.seasonYear + Math.max(0, player.contractYears),
    releaseClauseM,
    summary: deriveSummary(player),
    detailed: deriveDetailed(player),
    traits: deriveTraits(player),
    scoutName,
    scoutNote: scout.note,
    scoutFitPercent: scout.fitPercent,
    seasonApps: player.appearances,
    seasonGoals: player.goals,
    seasonAssists: player.assists,
    seasonRating: player.appearances > 0 ? player.averageRating : 0,
    clubName: club ? sanitizeDisplayAmpersand(club.name) : 'Sem Clube (Agente Livre)',
    clubShortName: club ? club.shortName : 'LIV',
    clubPrimary: club ? club.colors.primary : '#334155',
    clubSecondary: club ? club.colors.secondary : '#E2E8F0',
  };
}

export interface TransferHubDataset {
  tabs: Record<HubTabId, TransferHubEntry[]>;
  allMarketEntries: TransferHubEntry[];
  showingSuggestions: boolean;
}

export function buildTransferHubEntries(
  state: GameState,
  userClub: Club,
  sessionOutgoingIds: readonly string[]
): TransferHubDataset {
  const clubMap = new Map<string, Club>();
  for (const c of state.clubs) {
    clubMap.set(c.id, c);
  }

  const outgoingSet = new Set<string>(sessionOutgoingIds);
  if (state.transferSession?.playerId) outgoingSet.add(state.transferSession.playerId);
  if (state.transferNegotiation?.playerId) outgoingSet.add(state.transferNegotiation.playerId);
  for (const pre of state.pendingPreContracts ?? []) {
    if (pre.toClubId === userClub.id && !pre.settled) {
      outgoingSet.add(pre.playerId);
    }
  }

  const shortlistSet = new Set<string>(state.shortlistPlayerIds ?? []);
  const allMarketEntries: TransferHubEntry[] = [];
  const marketById = new Map<string, TransferHubEntry>();

  for (const club of state.clubs) {
    if (club.id === userClub.id) continue;
    for (const player of club.players) {
      const entry = buildEntryFromPlayer({
        player,
        club,
        state,
        userClub,
        isFreeAgent: false,
        isOwnSquad: false,
        hasOutgoingProposal: outgoingSet.has(player.id),
        clubMap,
      });
      allMarketEntries.push(entry);
      marketById.set(player.id, entry);
    }
  }

  for (const player of state.freeAgents) {
    const entry = buildEntryFromPlayer({
      player,
      club: null,
      state,
      userClub,
      isFreeAgent: true,
      isOwnSquad: false,
      hasOutgoingProposal: outgoingSet.has(player.id),
      clubMap,
    });
    allMarketEntries.push(entry);
    marketById.set(player.id, entry);
  }

  // 1. Adicionados (Shortlist real — ou top 14 sugestões acessíveis quando vazia)
  const shortlistedEntries: TransferHubEntry[] = [];
  for (const pid of shortlistSet) {
    const entry = marketById.get(pid);
    if (entry) shortlistedEntries.push(entry);
  }

  let showingSuggestions = false;
  let adicionadosEntries = shortlistedEntries;

  if (adicionadosEntries.length === 0) {
    showingSuggestions = true;
    const needs = evaluateSquadNeeds(userClub as unknown as SimClub);
    const topNeedGroup = needs.value[0]?.group ?? null;
    const urgentSector: Exclude<HubPositionFilter, 'ALL'> | null =
      topNeedGroup === 'GK'
        ? 'GOL'
        : topNeedGroup === 'DEF'
          ? 'DEF'
          : topNeedGroup === 'MID'
            ? 'MEI'
            : topNeedGroup === 'FWD'
              ? 'ATA'
              : null;
    const budgetCap = Math.max(userClub.budget * 1.35, 2_500_000);

    adicionadosEntries = [...allMarketEntries]
      .filter((e) => e.isFreeAgent || e.player.marketValue <= budgetCap)
      .sort((a, b) => {
        const aGapBoost = urgentSector && a.positionSector === urgentSector ? 6 : 0;
        const bGapBoost = urgentSector && b.positionSector === urgentSector ? 6 : 0;
        const aScore = a.overall + (a.potential - a.overall) * 0.35 + aGapBoost + (a.isFreeAgent ? 2 : 0);
        const bScore = b.overall + (b.potential - b.overall) * 0.35 + bGapBoost + (b.isFreeAgent ? 2 : 0);
        return bScore - aScore;
      })
      .slice(0, 14);

    if (adicionadosEntries.length === 0) {
      adicionadosEntries = [...allMarketEntries]
        .sort((a, b) => b.overall - a.overall)
        .slice(0, 14);
    }
  }

  // 2. Propostas Enviadas
  const propostasEnviadasEntries: TransferHubEntry[] = [];
  for (const pid of outgoingSet) {
    const entry = marketById.get(pid);
    if (entry) propostasEnviadasEntries.push(entry);
  }

  // 3. Propostas Recebidas (state.incomingTransferOffers pendentes ou contrapropostas)
  const ownPlayerMap = new Map<string, Player>(userClub.players.map((p) => [p.id, p]));
  const propostasRecebidasEntries: TransferHubEntry[] = [];
  for (const offer of state.incomingTransferOffers ?? []) {
    if (offer.status !== 'pending' && offer.status !== 'countered') continue;
    const player = ownPlayerMap.get(offer.playerId);
    if (!player) continue;
    propostasRecebidasEntries.push(
      buildEntryFromPlayer({
        player,
        club: userClub,
        state,
        userClub,
        isFreeAgent: false,
        isOwnSquad: true,
        hasOutgoingProposal: false,
        incomingOffer: offer,
        clubMap,
      })
    );
  }

  // 4. Na Lista de Transferências (elenco próprio disponível para gestão de saída / renovação)
  const listaTransferenciasEntries = userClub.players.map((player) =>
    buildEntryFromPlayer({
      player,
      club: userClub,
      state,
      userClub,
      isFreeAgent: false,
      isOwnSquad: true,
      hasOutgoingProposal: false,
      clubMap,
    })
  );

  return {
    tabs: {
      adicionados: adicionadosEntries,
      propostas_enviadas: propostasEnviadasEntries,
      propostas_recebidas: propostasRecebidasEntries,
      lista_transferencias: listaTransferenciasEntries,
    },
    allMarketEntries,
    showingSuggestions,
  };
}

export function buildTransferWindowMeta(state: GameState, userClub: Club): TransferWindowMeta {
  const win = getTransferWindowStatus(state.currentDay);
  const standings = computeStandings(
    state.clubs,
    state.fixtures,
    state.leagueId,
    state.competitions
  );
  const rankIdx = standings.findIndex((row) => row.clubId === userClub.id);
  const rankText = rankIdx >= 0 ? `${rankIdx + 1}º lugar` : 'Em disputa';
  const leagueShort = sanitizeDisplayAmpersand(state.leagueName || 'Liga Nacional');

  return {
    clubName: sanitizeDisplayAmpersand(userClub.name),
    clubShortName: userClub.shortName,
    clubColors: userClub.colors,
    clubBadgePattern: userClub.badgePattern,
    clubBadgeShape: userClub.badgeShape,
    clubTier: userClub.tier,
    clubReputation: userClub.reputation,
    budgetM: Math.max(0, userClub.budget / 1_000_000),
    standingLabel: `${leagueShort} · ${rankText}`,
    isOpen: win.isOpen,
    statusLabel: win.isOpen ? 'ABERTA' : 'FECHADA',
    daysRemaining: win.daysRemaining,
    squadCount: userClub.players.length,
    squadMax: 36,
  };
}

export function buildRecentWorldMoves(state: GameState): WorldTransferMove[] {
  const ledger = state.aiTransferLedger ?? [];
  const moves: WorldTransferMove[] = [];

  for (const item of [...ledger].reverse()) {
    if (item.decision !== 'accepted' && item.decision !== 'loan') continue;
    moves.push({
      id: item.id,
      playerName: sanitizeDisplayAmpersand(item.playerName),
      positionLabel: POSITION_LABEL_PT[item.position],
      overall: item.overall,
      fromClub: sanitizeDisplayAmpersand(item.sellerClubName),
      toClub: sanitizeDisplayAmpersand(item.buyerClubName),
      feeLabel:
        item.decision === 'loan'
          ? 'Empréstimo'
          : item.fee > 0
            ? formatCurrencyM(item.fee / 1_000_000)
            : 'Sem custos',
      dateLabel: formatCareerDate(state.seasonYear, item.day),
    });
    if (moves.length >= 12) break;
  }

  return moves;
}

const POS_ORDER: Record<string, number> = {
  GOL: 0,
  LD: 1,
  ZAG: 2,
  LE: 3,
  VOL: 4,
  MC: 5,
  MEI: 6,
  PE: 7,
  PD: 8,
  ATA: 9,
};

export function sortHubEntries(
  entries: readonly TransferHubEntry[],
  sortKey: SortKey
): TransferHubEntry[] {
  const copy = [...entries];
  const clubNameOf = (e: TransferHubEntry) => (e.buyerClub ?? e.club)?.name ?? 'Agente Livre';
  copy.sort((a, b) => {
    switch (sortKey) {
      case 'ger_asc':
        return a.overall - b.overall || a.potential - b.potential;
      case 'idade_asc':
        return a.age - b.age || b.overall - a.overall;
      case 'idade_desc':
        return b.age - a.age || b.overall - a.overall;
      case 'valor_desc':
        return b.marketValueM - a.marketValueM || b.overall - a.overall;
      case 'valor_asc':
        return a.marketValueM - b.marketValueM || b.overall - a.overall;
      case 'nome_asc':
        return a.shortName.localeCompare(b.shortName, 'pt-BR', { sensitivity: 'base' });
      case 'nome_desc':
        return b.shortName.localeCompare(a.shortName, 'pt-BR', { sensitivity: 'base' });
      case 'pos_asc':
        return (POS_ORDER[a.positionLabel] ?? 99) - (POS_ORDER[b.positionLabel] ?? 99) || b.overall - a.overall;
      case 'pos_desc':
        return (POS_ORDER[b.positionLabel] ?? 99) - (POS_ORDER[a.positionLabel] ?? 99) || b.overall - a.overall;
      case 'status_asc':
        return a.status.localeCompare(b.status, 'pt-BR', { sensitivity: 'base' }) || b.overall - a.overall;
      case 'status_desc':
        return b.status.localeCompare(a.status, 'pt-BR', { sensitivity: 'base' }) || b.overall - a.overall;
      case 'time_asc':
        return clubNameOf(a).localeCompare(clubNameOf(b), 'pt-BR', { sensitivity: 'base' }) || b.overall - a.overall;
      case 'time_desc':
        return clubNameOf(b).localeCompare(clubNameOf(a), 'pt-BR', { sensitivity: 'base' }) || b.overall - a.overall;
      case 'atl_desc': return b.summary.capAtletica - a.summary.capAtletica || b.overall - a.overall;
      case 'atl_asc': return a.summary.capAtletica - b.summary.capAtletica || b.overall - a.overall;
      case 'tec_desc': return b.summary.habTecnica - a.summary.habTecnica || b.overall - a.overall;
      case 'tec_asc': return a.summary.habTecnica - b.summary.habTecnica || b.overall - a.overall;
      case 'fin_desc': return b.summary.finalizacoes - a.summary.finalizacoes || b.overall - a.overall;
      case 'fin_asc': return a.summary.finalizacoes - b.summary.finalizacoes || b.overall - a.overall;
      case 'pas_desc': return b.summary.passes - a.summary.passes || b.overall - a.overall;
      case 'pas_asc': return a.summary.passes - b.summary.passes || b.overall - a.overall;
      case 'def_desc': return b.summary.defesa - a.summary.defesa || b.overall - a.overall;
      case 'def_asc': return a.summary.defesa - b.summary.defesa || b.overall - a.overall;
      case 'men_desc': return b.summary.mentalidade - a.summary.mentalidade || b.overall - a.overall;
      case 'men_asc': return a.summary.mentalidade - b.summary.mentalidade || b.overall - a.overall;
      case 'ger_desc':
      default:
        return b.overall - a.overall || b.potential - a.potential;
    }
  });
  return copy;
}

export function filterSearchEntries(
  allMarketEntries: readonly TransferHubEntry[],
  query: string,
  sector: HubPositionFilter,
  freeOnly: boolean,
  limit = 80
): TransferHubEntry[] {
  const normQ = normalizeSearchText(query.trim());
  const filtered: TransferHubEntry[] = [];

  for (const entry of allMarketEntries) {
    if (freeOnly && !entry.isFreeAgent) continue;
    if (sector !== 'ALL' && entry.positionSector !== sector) continue;
    if (normQ) {
      const hay = normalizeSearchText(
        `${entry.fullName} ${entry.shortName} ${entry.clubName} ${entry.nationality} ${entry.positionLabel}`
      );
      if (!hay.includes(normQ)) continue;
    }
    filtered.push(entry);
  }

  filtered.sort((a, b) => b.overall - a.overall || b.potential - a.potential);
  return filtered.slice(0, limit);
}

export function buildStatusLine(entry: TransferHubEntry): string {
  if (entry.incomingOffer) {
    return `${entry.status} · ${sanitizeDisplayAmpersand(entry.incomingOffer.buyerClubName)} ${formatCurrencyM(
      entry.incomingOffer.feeOffer / 1_000_000
    )} · POT ${entry.potential}`;
  }
  return `${entry.status} · Valor ${formatCurrencyM(entry.marketValueM)} · ${formatWageK(
    entry.wageK
  )} · POT ${entry.potential}`;
}
