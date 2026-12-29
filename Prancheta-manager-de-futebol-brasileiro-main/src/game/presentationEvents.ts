/**
 * Contratos puros de eventos de apresentação do Prancheta.
 *
 * Regras arquiteturais:
 * - 100% TypeScript puro (ZERO imports de React, DOM, Capacitor ou Tauri).
 * - Determinístico: IDs derivados do relógio lógico do jogo (sem Date.now()).
 * - Offline-first e compatível com modo econômico / redução de movimento.
 */

export type PresentationEventType =
  | 'TransferCompleted'
  | 'PlayerFarewell'
  | 'BoardMeetingRequired'
  | 'PlayerConversationCreated'
  | 'DerbyStarted'
  | 'SeasonWon'
  | 'CoachHired'
  | 'PlayerRetirement'
  | 'PromotionConfirmed'
  | 'RelegationConfirmed'
  | 'ImportantSubstitution'
  | 'HalfTimeDecisionRequired'
  | 'PlayerDebut'
  | 'DecisiveGoal'
  | 'ConvocationReceived'
  | 'RecordBroken'
  | 'FinancialCrisis'
  | 'OtherClubOffer'
  | 'CoachDismissed'
  | 'SponsorChanged'
  | 'FacilityRenovated'
  | 'DressingRoomConflict'
  | 'PreMatchMeeting';

export type ClubIdentificationTier = 'idolo' | 'identificado' | 'profissional';

export type PresentationPriority = 'low' | 'medium' | 'high' | 'historic';

export type PresentationTier = 'basic' | 'animated' | 'showcase';

export interface TransferPresentationPayload {
  playerName: string;
  playerPosition: string;
  shirtNumber: number;
  overall: number;
  clubName: string;
  clubShortName: string;
  clubColors: {
    primary: string;
    secondary: string;
  };
  transferType: 'compra' | 'livre' | 'emprestimo' | 'base';
  transferFee: number;
  contractYears: number;
  coachName: string;
  presentationText: string;
  preferredShirtNumber?: number;
  isStarSigning?: boolean;
  playerNationality?: string;
  playerId?: string;
}

export interface PlayerFarewellPayload {
  playerName: string;
  playerPosition: string;
  shirtNumber: number;
  overall: number;
  clubName: string;
  clubShortName: string;
  clubColors: { primary: string; secondary: string };
  loyalty: number;
  identificationTier: ClubIdentificationTier;
  appearances: number;
  goals: number;
  assists: number;
  isYouthProspect: boolean;
  destinationClubName: string;
  transferFee: number;
  farewellQuote: string;
  coachName: string;
}

export interface BuildPlayerFarewellEventInput {
  careerId: string;
  season: number;
  day: number;
  clubId: string;
  playerId: string;
  opponentClubId?: string;
  priority?: PresentationPriority;
  tier?: PresentationTier;
  title?: string;
  context?: string;
  payload: Omit<PlayerFarewellPayload, 'farewellQuote'> & {
    farewellQuote?: string;
  };
}

export interface PresentationEvent<TPayload = Record<string, unknown>> {
  id: string;
  type: PresentationEventType;
  priority: PresentationPriority;
  tier: PresentationTier;
  careerId: string;
  season: number;
  day: number;
  clubId: string;
  playerId?: string;
  opponentClubId?: string;
  title: string;
  context: string;
  payload: TPayload;
}

export interface BuildTransferPresentationEventInput {
  careerId: string;
  season: number;
  day: number;
  clubId: string;
  playerId: string;
  opponentClubId?: string;
  priority?: PresentationPriority;
  tier?: PresentationTier;
  title?: string;
  context?: string;
  payload: TransferPresentationPayload;
}

/** Marcos narrativos originados por fatos já confirmados pelo domínio. */
export type CareerFactPresentationType =
  | 'PlayerDebut'
  | 'DecisiveGoal'
  | 'ConvocationReceived'
  | 'RecordBroken'
  | 'FinancialCrisis'
  | 'OtherClubOffer'
  | 'CoachDismissed'
  | 'SponsorChanged'
  | 'FacilityRenovated'
  | 'DressingRoomConflict'
  | 'PreMatchMeeting';

export interface CareerFactPresentationPayload {
  headline: string;
  evidence: string[];
  consequence: string;
  subjectName?: string;
  targetScreen?: 'dashboard' | 'matchday' | 'standings' | 'club_ops' | 'squad' | 'national_team';
}

export interface BuildCareerFactPresentationEventInput {
  type: CareerFactPresentationType;
  /** Chave lógica estável do fato, fornecida pelo domínio. */
  factId: string;
  careerId: string;
  season: number;
  day: number;
  clubId: string;
  playerId?: string;
  opponentClubId?: string;
  priority?: PresentationPriority;
  tier?: PresentationTier;
  title: string;
  context: string;
  payload: CareerFactPresentationPayload;
}

/** Não cria narrativa sem evidência; o ID determinístico também deduplica replays. */
export function buildCareerFactPresentationEvent(
  input: BuildCareerFactPresentationEventInput,
): PresentationEvent<CareerFactPresentationPayload> {
  const factId = input.factId.trim();
  const evidence = input.payload.evidence.map((item) => item.trim()).filter(Boolean);
  if (!factId) throw new Error('O evento de carreira precisa de uma chave de fato estável.');
  if (evidence.length === 0) {
    throw new Error('O evento de carreira precisa de ao menos uma evidência registrada.');
  }
  return {
    id: `evt-fact-${input.type}-${input.season}-${input.day}-${input.clubId}-${factId}`,
    type: input.type,
    priority: input.priority ?? 'medium',
    tier: input.tier ?? 'basic',
    careerId: input.careerId,
    season: input.season,
    day: input.day,
    clubId: input.clubId,
    ...(input.playerId ? { playerId: input.playerId } : {}),
    ...(input.opponentClubId ? { opponentClubId: input.opponentClubId } : {}),
    title: input.title,
    context: input.context,
    payload: { ...input.payload, evidence },
  };
}

export interface PresentationDisplaySettings {
  economyMode?: boolean;
  reduceMotion?: boolean;
}

const POSITION_DEFAULT_SHIRT_NUMBER: Record<string, number> = {
  GK: 1,
  RB: 2,
  CB: 4,
  DM: 5,
  LB: 6,
  RW: 7,
  CM: 8,
  ST: 9,
  AM: 10,
  LW: 11,
};

/**
 * Garante que o número da camisa nunca seja 0 ou inválido.
 * Quando `<= 0` (ou não finito), deriva um número realista pela posição.
 */
export function resolveValidShirtNumber(
  shirtNumber: number | null | undefined,
  playerPosition?: string | null,
): number {
  if (
    typeof shirtNumber === 'number' &&
    Number.isFinite(shirtNumber) &&
    Math.floor(shirtNumber) > 0
  ) {
    return Math.floor(shirtNumber);
  }

  const raw = (playerPosition ?? '').trim().toUpperCase();
  if (!raw) return 19;

  if (raw in POSITION_DEFAULT_SHIRT_NUMBER) {
    return POSITION_DEFAULT_SHIRT_NUMBER[raw];
  }

  const normalized = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[-_]/g, ' ');

  if (normalized.includes('GOLEIRO') || normalized === 'GOL') return 1;
  if (normalized.includes('LATERAL DIREITO') || normalized === 'LD') return 2;
  if (normalized.includes('ZAGUEIRO') || normalized === 'ZAG') return 4;
  if (normalized.includes('VOLANTE') || normalized === 'VOL' || normalized === 'CDM') return 5;
  if (normalized.includes('LATERAL ESQUERDO') || normalized === 'LE') return 6;
  if (normalized.includes('PONTA DIREIT') || normalized === 'PD') return 7;
  if (normalized.includes('MEIA ATACANTE') || normalized.includes('ARMADOR') || normalized === 'CAM' || normalized === 'MEI') return 10;
  if (normalized.includes('MEIO CAMPISTA') || normalized.includes('MEIO CAMPO') || normalized === 'MC' || normalized === 'MEIA') return 8;
  if (normalized.includes('PONTA ESQUERD') || normalized === 'PE') return 11;
  if (normalized.includes('CENTROAVANTE') || normalized.includes('ATACANTE') || normalized === 'CA' || normalized === 'CF' || normalized === 'ATA') return 9;

  return 19;
}

function inferTransferPriority(
  payload: TransferPresentationPayload,
): PresentationPriority {
  if (payload.overall >= 82 || payload.transferFee >= 25_000_000) {
    return 'historic';
  }
  if (payload.overall >= 76 || payload.transferFee >= 8_000_000) {
    return 'high';
  }
  if (payload.overall >= 68 || payload.transferType === 'compra') {
    return 'medium';
  }
  return 'low';
}

function inferTierFromPriority(priority: PresentationPriority): PresentationTier {
  if (priority === 'historic' || priority === 'high') {
    return 'showcase';
  }
  if (priority === 'medium') {
    return 'animated';
  }
  return 'basic';
}

function formatTransferContext(payload: TransferPresentationPayload): string {
  switch (payload.transferType) {
    case 'compra':
      return `${payload.playerName} chega em definitivo ao ${payload.clubName} com contrato de ${payload.contractYears} ano(s).`;
    case 'livre':
      return `${payload.playerName} assina sem custos com o ${payload.clubName} por ${payload.contractYears} ano(s).`;
    case 'emprestimo':
      return `${payload.playerName} reforça o ${payload.clubName} por empréstimo (${payload.contractYears} ano(s)).`;
    case 'base':
      return `${payload.playerName} é promovido das categorias de base ao elenco principal do ${payload.clubName}.`;
  }
}

/**
 * Constrói um PresentationEvent determinístico para a PoC nº 1 (Apresentação de Contratação).
 */
export function buildTransferPresentationEvent(
  input: BuildTransferPresentationEventInput,
): PresentationEvent<TransferPresentationPayload> {
  const {
    careerId,
    season,
    day,
    clubId,
    playerId,
    opponentClubId,
    payload,
  } = input;

  const isStarSigning = payload.isStarSigning ?? payload.overall >= 82;
  const resolvedPreferredShirtNumber =
    typeof payload.preferredShirtNumber === 'number' &&
    Number.isFinite(payload.preferredShirtNumber) &&
    Math.floor(payload.preferredShirtNumber) > 0
      ? Math.floor(payload.preferredShirtNumber)
      : isStarSigning
        ? resolveValidShirtNumber(0, payload.playerPosition)
        : undefined;

  const normalizedPayload: TransferPresentationPayload = {
    ...payload,
    shirtNumber: resolveValidShirtNumber(payload.shirtNumber, payload.playerPosition),
    isStarSigning,
    ...(resolvedPreferredShirtNumber !== undefined
      ? { preferredShirtNumber: resolvedPreferredShirtNumber }
      : {}),
    ...(payload.playerNationality !== undefined
      ? { playerNationality: payload.playerNationality }
      : {}),
    playerId: payload.playerId ?? playerId,
  };

  const priority = input.priority ?? inferTransferPriority(normalizedPayload);
  const tier = input.tier ?? inferTierFromPriority(priority);
  const title = input.title ?? `Apresentação Oficial: ${normalizedPayload.playerName}`;
  const context = input.context ?? formatTransferContext(normalizedPayload);

  const event: PresentationEvent<TransferPresentationPayload> = {
    id: `evt-transfer-${season}-${day}-${clubId}-${playerId}`,
    type: 'TransferCompleted',
    priority,
    tier,
    careerId,
    season,
    day,
    clubId,
    playerId,
    title,
    context,
    payload: normalizedPayload,
  };

  if (opponentClubId !== undefined) {
    event.opponentClubId = opponentClubId;
  }

  return event;
}

/**
 * Avalia o grau de amor pelo clube e identificação do atleta para decidir
 * se a despedida merece cena imersiva (imersão seletiva).
 */
export function computeClubIdentificationTier(player: {
  personality?: { loyalty?: number };
  isYouthProspect?: boolean;
  importance?: string;
  appearances?: number;
  goals?: number;
}): {
  tier: ClubIdentificationTier;
  loyalty: number;
  shouldPlayFarewellScene: boolean;
} {
  const rawLoyalty = player.personality?.loyalty;
  const loyalty =
    typeof rawLoyalty === 'number' && Number.isFinite(rawLoyalty)
      ? Math.max(0, Math.min(100, Math.round(rawLoyalty)))
      : 55;
  const appearances = Math.max(0, Math.floor(player.appearances ?? 0));
  const isYouthProspect = Boolean(player.isYouthProspect);

  let tier: ClubIdentificationTier;
  if (
    loyalty >= 82 ||
    (isYouthProspect && appearances >= 25) ||
    (player.importance === 'Pilar' && loyalty >= 72)
  ) {
    tier = 'idolo';
  } else if (loyalty >= 68 || isYouthProspect || appearances >= 20) {
    tier = 'identificado';
  } else {
    tier = 'profissional';
  }

  return {
    tier,
    loyalty,
    shouldPlayFarewellScene: tier === 'idolo' || tier === 'identificado',
  };
}

function inferFarewellPriority(
  payload: Omit<PlayerFarewellPayload, 'farewellQuote'>,
): PresentationPriority {
  if (payload.identificationTier === 'idolo') {
    return 'historic';
  }
  if (payload.identificationTier === 'identificado') {
    if (payload.overall >= 76 || payload.isYouthProspect || payload.appearances >= 30) {
      return 'high';
    }
    return 'medium';
  }
  return 'low';
}

function formatFarewellTitle(
  payload: Omit<PlayerFarewellPayload, 'farewellQuote'>,
): string {
  switch (payload.identificationTier) {
    case 'idolo':
      return `Despedida de Ídolo: ${payload.playerName}`;
    case 'identificado':
      return `Despedida Oficial: ${payload.playerName}`;
    case 'profissional':
      return `Saída Confirmada: ${payload.playerName}`;
  }
}

function formatFarewellContext(
  payload: Omit<PlayerFarewellPayload, 'farewellQuote'>,
): string {
  switch (payload.identificationTier) {
    case 'idolo':
      return `${payload.playerName} encerra uma passagem marcante pelo ${payload.clubName} (${payload.appearances} jogos, ${payload.goals} gols) rumo ao ${payload.destinationClubName}.`;
    case 'identificado':
      return `${payload.playerName} se despede do ${payload.clubName} sob o carinho da torcida após ${payload.appearances} jogo(s) e segue para o ${payload.destinationClubName}.`;
    case 'profissional':
      return `${payload.playerName} deixa o ${payload.clubName} e segue carreira no ${payload.destinationClubName}.`;
  }
}

function buildFarewellQuote(
  payload: Omit<PlayerFarewellPayload, 'farewellQuote'>,
): string {
  switch (payload.identificationTier) {
    case 'idolo':
      return payload.isYouthProspect
        ? `Cheguei aqui ainda garoto e levo o ${payload.clubName} tatuado no coração. Obrigado à torcida e ao professor ${payload.coachName} por cada batalha. Não é um adeus, é um até logo — um dia eu volto para casa.`
        : `Vestir a camisa do ${payload.clubName} foi a maior honra da minha carreira. Cada grito da arquibancada e cada conversa com o ${payload.coachName} ficam para sempre comigo. Prometo voltar um dia para retribuir todo esse amor.`;
    case 'identificado':
      return payload.isYouthProspect
        ? `Saio orgulhoso por ter sido formado no ${payload.clubName}. Agradeço demais à torcida pelo carinho desde a base e ao professor ${payload.coachName} pela confiança. Estarei sempre na torcida por vocês.`
        : `Foram momentos inesquecíveis defendendo o ${payload.clubName}. Muito obrigado à torcida pelo apoio incondicional e ao ${payload.coachName} e companheiros por tudo que construímos juntos.`;
    case 'profissional':
      return `Agradeço ao ${payload.clubName}, à comissão de ${payload.coachName} e aos torcedores pelo período vivido aqui. Desejo sucesso ao clube na sequência da temporada.`;
  }
}

/**
 * Constrói um PresentationEvent determinístico para despedida de jogador
 * com base no grau de amor pelo clube e identificação.
 */
export function buildPlayerFarewellEvent(
  input: BuildPlayerFarewellEventInput,
): PresentationEvent<PlayerFarewellPayload> {
  const {
    careerId,
    season,
    day,
    clubId,
    playerId,
    opponentClubId,
    payload,
  } = input;

  const farewellQuote =
    payload.farewellQuote && payload.farewellQuote.trim().length > 0
      ? payload.farewellQuote
      : buildFarewellQuote(payload);

  const fullPayload: PlayerFarewellPayload = {
    ...payload,
    shirtNumber: resolveValidShirtNumber(payload.shirtNumber, payload.playerPosition),
    farewellQuote,
  };

  const priority = input.priority ?? inferFarewellPriority(payload);
  const tier = input.tier ?? inferTierFromPriority(priority);
  const title = input.title ?? formatFarewellTitle(payload);
  const context = input.context ?? formatFarewellContext(payload);

  const event: PresentationEvent<PlayerFarewellPayload> = {
    id: `evt-farewell-${season}-${day}-${clubId}-${playerId}`,
    type: 'PlayerFarewell',
    priority,
    tier,
    careerId,
    season,
    day,
    clubId,
    playerId,
    title,
    context,
    payload: fullPayload,
  };

  if (opponentClubId !== undefined) {
    event.opponentClubId = opponentClubId;
  }

  return event;
}

export interface MilestonePresentationPayload {
  headline: string;
  subheadline: string;
  clubName: string;
  clubShortName: string;
  clubColors: { primary: string; secondary: string };
  badgeText: string;
  stats: Array<{ label: string; value: string }>;
  opponentShortName?: string;
  opponentColors?: { primary: string; secondary: string };
  targetScreen?: 'dashboard' | 'matchday' | 'standings' | 'awards' | 'club_ops' | 'tactics';
}

export function buildDerbyPresentationEvent(input: {
  careerId: string;
  season: number;
  day: number;
  clubId: string;
  opponentClubId: string;
  clubName: string;
  clubShortName: string;
  clubColors: { primary: string; secondary: string };
  opponentName: string;
  opponentShortName: string;
  opponentColors: { primary: string; secondary: string };
  competitionName: string;
  stageLabel: string;
}): PresentationEvent<MilestonePresentationPayload> {
  return {
    id: `evt-derby-${input.season}-${input.day}-${input.clubId}-${input.opponentClubId}`,
    type: 'DerbyStarted',
    priority: 'high',
    tier: 'showcase',
    careerId: input.careerId,
    season: input.season,
    day: input.day,
    clubId: input.clubId,
    opponentClubId: input.opponentClubId,
    title: `Dia de Clássico: ${input.clubShortName} x ${input.opponentShortName}`,
    context: `${input.competitionName} · ${input.stageLabel}`,
    payload: {
      headline: `${input.clubName} x ${input.opponentName}`,
      subheadline: 'Rivalidade histórica em campo. Torcida e diretoria cobram entrega máxima.',
      clubName: input.clubName,
      clubShortName: input.clubShortName,
      clubColors: input.clubColors,
      opponentShortName: input.opponentShortName,
      opponentColors: input.opponentColors,
      badgeText: 'CLÁSSICO',
      stats: [
        { label: 'Competição', value: input.competitionName },
        { label: 'Etapa', value: input.stageLabel },
      ],
      targetScreen: 'matchday',
    },
  };
}

export function buildSeasonOutcomePresentationEvent(input: {
  type: 'SeasonWon' | 'PromotionConfirmed' | 'RelegationConfirmed';
  careerId: string;
  season: number;
  day: number;
  clubId: string;
  clubName: string;
  clubShortName: string;
  clubColors: { primary: string; secondary: string };
  leagueName: string;
  finalRank: number;
  points: number;
}): PresentationEvent<MilestonePresentationPayload> {
  const isTitle = input.type === 'SeasonWon';
  const isPromo = input.type === 'PromotionConfirmed';
  return {
    id: `evt-outcome-${input.type}-${input.season}-${input.clubId}`,
    type: input.type,
    priority: isTitle || isPromo ? 'historic' : 'high',
    tier: isTitle ? 'showcase' : 'animated',
    careerId: input.careerId,
    season: input.season,
    day: input.day,
    clubId: input.clubId,
    title: isTitle
      ? `Campeão da ${input.leagueName}!`
      : isPromo
        ? `Acesso Garantido na ${input.leagueName}!`
        : `Queda Confirmada na ${input.leagueName}`,
    context: `Temporada ${input.season} encerrada em ${input.finalRank}º lugar com ${input.points} pontos.`,
    payload: {
      headline: isTitle
        ? `${input.clubName} levanta a taça!`
        : isPromo
          ? `${input.clubName} conquista o acesso!`
          : `${input.clubName} termina na zona de rebaixamento`,
      subheadline: isTitle
        ? `Campanha histórica coroando o elenco e a comissão técnica na ${input.leagueName}.`
        : isPromo
          ? `Vaga assegurada entre os melhores da ${input.leagueName} com direito a festa da torcida.`
          : `Momento de reconstrução no clube após terminar em ${input.finalRank}º.`,
      clubName: input.clubName,
      clubShortName: input.clubShortName,
      clubColors: input.clubColors,
      badgeText: isTitle ? 'TÍTULO' : isPromo ? 'ACESSO' : 'REBAIXAMENTO',
      stats: [
        { label: 'Posição Final', value: `${input.finalRank}º` },
        { label: 'Pontuação', value: `${input.points} pts` },
      ],
      targetScreen: isTitle ? 'awards' : 'standings',
    },
  };
}

export function buildBoardMeetingPresentationEvent(input: {
  careerId: string;
  season: number;
  day: number;
  clubId: string;
  clubName: string;
  clubShortName: string;
  clubColors: { primary: string; secondary: string };
  boardConfidence: number;
  ultimatumRemaining: number | null;
}): PresentationEvent<MilestonePresentationPayload> {
  return {
    id: `evt-board-${input.season}-${input.day}-${input.clubId}`,
    type: 'BoardMeetingRequired',
    priority: 'high',
    tier: 'animated',
    careerId: input.careerId,
    season: input.season,
    day: input.day,
    clubId: input.clubId,
    title: 'Reunião Extraordinária com a Diretoria',
    context: `Confiança do conselho em ${input.boardConfidence}%.`,
    payload: {
      headline: 'Pressão no Conselho Gestor',
      subheadline:
        input.ultimatumRemaining !== null
          ? `Ultimato ativo: você tem ${input.ultimatumRemaining} jogo(s) para reagir na tabela.`
          : 'A diretoria exige resposta imediata em campo e no relacionamento com o vestiário.',
      clubName: input.clubName,
      clubShortName: input.clubShortName,
      clubColors: input.clubColors,
      badgeText: 'DIRETORIA',
      stats: [
        { label: 'Confiança', value: `${input.boardConfidence}%` },
        {
          label: 'Prazo',
          value: input.ultimatumRemaining !== null ? `${input.ultimatumRemaining} jogo(s)` : 'Em alerta',
        },
      ],
      targetScreen: 'club_ops',
    },
  };
}

/**
 * Resolve o nível efetivo de apresentação respeitando modo econômico e redução de movimento.
 * Quando `economyMode` ou `reduceMotion` estiver ativo, rebaixa automaticamente para `'basic'`.
 */
export function resolveEffectivePresentationTier(
  event: Pick<PresentationEvent<unknown>, 'tier'>,
  settings?: PresentationDisplaySettings | null,
): PresentationTier {
  if (settings?.economyMode || settings?.reduceMotion) {
    return 'basic';
  }
  return event.tier;
}
