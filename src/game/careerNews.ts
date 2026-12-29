import { evaluateCareerClubFinances } from './clubFinanceCycle';
import type { Club, ClubExtended, GameState, MatchFixture, NewsItem, Player } from './types';

export type CareerClub = Club & ClubExtended;

export const NEWS_CAP = 40;

const PLACEHOLDER_HEADLINES = [
  'evolução nos treinos',
  'relatório inicial das categorias de base disponível',
  'cinco jovens promessas',
  'placeholder',
  'lorem ipsum',
  'manchete de estoque',
];

export function formatNewsBRL(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}R$ ${Math.abs(rounded).toLocaleString('pt-BR')}`;
}

export function prependCareerNews(existing: NewsItem[], items: NewsItem[], cap = NEWS_CAP): NewsItem[] {
  const seen = new Set(existing.map((item) => item.id));
  const fresh = items.filter((item) => item.id && !seen.has(item.id));
  return [...fresh, ...existing].slice(0, cap);
}

export function isPlaceholderNewsHeadline(title: string, body = ''): boolean {
  const haystack = `${title} ${body}`.toLowerCase();
  return PLACEHOLDER_HEADLINES.some((token) => haystack.includes(token));
}

function newsItem(
  id: string,
  day: number,
  category: NewsItem['category'],
  title: string,
  body: string,
): NewsItem {
  return { id, day, category, title, body, read: false };
}

function countByName(names: string[]): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts.entries()].map(([name, count]) => ({ name, count }));
}

function formatScorerPhrase(names: string[]): string {
  const grouped = countByName(names);
  if (grouped.length === 0) return '';
  return grouped
    .map((item) => (item.count > 1 ? `${item.name} (${item.count})` : item.name))
    .join(', ');
}

function nextUserFixture(
  fixtures: MatchFixture[],
  userClubId: string,
): MatchFixture | undefined {
  return [...fixtures]
    .filter((fixture) => !fixture.played && (fixture.homeClubId === userClubId || fixture.awayClubId === userClubId))
    .sort((a, b) => a.day - b.day || a.round - b.round)[0];
}

export function collectUserMatchInjuries(params: {
  fixture: MatchFixture;
  userClub: CareerClub;
  injuredDetails?: Array<{ playerId: string; label: string; days: number }>;
}): Array<{ playerName: string; label: string; days: number }> {
  const byName = new Map<string, { playerName: string; label: string; days: number }>();
  const playerById = new Map(params.userClub.players.map((player) => [player.id, player]));
  const playerByName = new Map<string, Player>();
  for (const player of params.userClub.players) {
    playerByName.set(player.name, player);
    playerByName.set(player.shortName, player);
  }

  for (const detail of params.injuredDetails ?? []) {
    const player = playerById.get(detail.playerId);
    if (!player) continue;
    byName.set(player.name, {
      playerName: player.name,
      label: detail.label,
      days: detail.days,
    });
  }

  for (const event of params.fixture.events ?? []) {
    if (event.type !== 'injury' || event.clubId !== params.userClub.id) continue;
    const player = playerByName.get(event.playerName);
    const existing = player ? byName.get(player.name) : byName.get(event.playerName);
    if (existing) continue;
    byName.set(player?.name ?? event.playerName, {
      playerName: player?.name ?? event.playerName,
      label: player?.injuryType ?? 'lesão em campo',
      days: player?.injuredDays ?? 0,
    });
  }

  return [...byName.values()];
}

export function buildOpeningCareerNews(params: {
  day: number;
  coachName: string;
  club: CareerClub;
  leagueName: string;
  targetRank: number;
  fixtures: MatchFixture[];
  clubs: Array<CareerClub>;
  seasonYear: number;
  packLabel?: string;
}): NewsItem[] {
  const books = evaluateCareerClubFinances(params.club);
  const youth = params.club.youthAcademy ?? [];
  const youthNames = youth.map((player) => player.name);
  const nextFix = nextUserFixture(params.fixtures, params.club.id);
  const opponentId = nextFix
    ? nextFix.homeClubId === params.club.id
      ? nextFix.awayClubId
      : nextFix.homeClubId
    : undefined;
  const opponent = opponentId ? params.clubs.find((club) => club.id === opponentId) : undefined;
  const venue = nextFix
    ? nextFix.homeClubId === params.club.id
      ? params.club.stadium
      : opponent?.stadium ?? params.club.stadium
    : params.club.stadium;

  const items: NewsItem[] = [
    newsItem(
      'news-welcome',
      params.day,
      'clube',
      `${params.coachName} assume o comando do ${params.club.name}`,
      params.packLabel
        ? `A diretoria apresentou ${params.coachName} para a temporada ${params.seasonYear} da ${params.leagueName} (${params.packLabel}). A meta é terminar entre os ${params.targetRank} primeiros.`
        : `A diretoria apresentou oficialmente o técnico ${params.coachName} para a temporada ${params.seasonYear} da ${params.leagueName}. A expectativa principal é terminar entre os ${params.targetRank} primeiros.`,
    ),
    newsItem(
      'news-open-finance',
      params.day,
      'diretoria',
      `${params.club.shortName} abre a temporada com caixa de ${formatNewsBRL(books.cash)} e situação ${books.situationLabel}`,
      `Livro do ${params.club.name}: caixa ${formatNewsBRL(books.cash)}, dívida ${formatNewsBRL(books.debt)}, receita mensal ${formatNewsBRL(books.monthlyRevenue)} e folha semanal ${formatNewsBRL(books.weeklyWageBill)} de ${params.club.players.length} atletas. O ${params.club.stadium} tem ${params.club.stadiumCapacity.toLocaleString('pt-BR')} lugares e ingresso a ${formatNewsBRL(books.ticketPrice)}.`,
    ),
  ];

  if (youth.length > 0) {
    items.push(
      newsItem(
        'news-academy',
        params.day,
        'diretoria',
        `${youth.length} ${youth.length === 1 ? 'jovem da base está' : 'jovens da base estão'} no ${params.club.shortName} para avaliação`,
        `Elenco Sub-20 disponível: ${youthNames.join(', ')}. Promoção ao profissional altera o elenco e a folha do clube.`,
      ),
    );
  }

  if (nextFix && opponent) {
    items.push(
      newsItem(
        'news-open-fixture',
        params.day,
        'competicoes',
        `Estreia marcada: ${params.club.shortName} x ${opponent.shortName} no dia ${nextFix.day}`,
        `${nextFix.stageLabel ?? `Rodada ${nextFix.round}`} em ${venue}. ${params.club.name} enfrenta o ${opponent.name} (${opponent.city}).`,
      ),
    );
  }

  return items;
}

export function buildUserMatchNews(params: {
  fixture: MatchFixture;
  home: CareerClub;
  away: CareerClub;
  userClub: CareerClub;
  opponent: CareerClub;
  isUserHome: boolean;
  rank: number;
  competitionLabel: string;
  stageLabel: string;
  day: number;
  isLeague: boolean;
  injuries: Array<{ playerName: string; label: string; days: number }>;
  gateLabel?: string;
  gateAmount?: number;
}): NewsItem[] {
  const homeGoals = params.fixture.homeGoals ?? 0;
  const awayGoals = params.fixture.awayGoals ?? 0;
  const userGoals = params.isUserHome ? homeGoals : awayGoals;
  const oppGoals = params.isUserHome ? awayGoals : homeGoals;
  const penaltyTag =
    params.fixture.decidedByPenalties &&
    params.fixture.penaltyHome != null &&
    params.fixture.penaltyAway != null
      ? ` (${params.fixture.penaltyHome}x${params.fixture.penaltyAway} pên.)`
      : '';
  const userPens = params.isUserHome ? params.fixture.penaltyHome : params.fixture.penaltyAway;
  const oppPens = params.isUserHome ? params.fixture.penaltyAway : params.fixture.penaltyHome;
  const decidedOnPenalties =
    Boolean(params.fixture.decidedByPenalties) && userPens != null && oppPens != null;
  const resultWord =
    userGoals > oppGoals || Boolean(decidedOnPenalties && (userPens ?? 0) > (oppPens ?? 0))
      ? 'vence'
      : userGoals < oppGoals || Boolean(decidedOnPenalties && (userPens ?? 0) < (oppPens ?? 0))
        ? 'perde'
        : 'empata';
  const venueWord = params.isUserHome ? 'em casa' : 'fora';
  const periodLabel = params.fixture.extraTime ? 'na prorrogação' : 'no tempo regulamentar';
  const outcomeSentence = decidedOnPenalties
    ? `O ${params.userClub.shortName} ${resultWord} ${venueWord} para o ${params.opponent.shortName} nos pênaltis por ${userPens} a ${oppPens}, após ${userGoals} a ${oppGoals} ${periodLabel}.`
    : `O ${params.userClub.shortName} ${resultWord} ${venueWord} para o ${params.opponent.shortName} por ${userGoals} a ${oppGoals}.`;

  const homeScorers = (params.fixture.events ?? [])
    .filter((event) => event.type === 'goal' && event.clubId === params.home.id)
    .map((event) => event.playerName);
  const awayScorers = (params.fixture.events ?? [])
    .filter((event) => event.type === 'goal' && event.clubId === params.away.id)
    .map((event) => event.playerName);

  const scorerLines: string[] = [];
  if (homeScorers.length > 0) {
    scorerLines.push(`Gols do ${params.home.shortName}: ${formatScorerPhrase(homeScorers)}.`);
  }
  if (awayScorers.length > 0) {
    scorerLines.push(`Gols do ${params.away.shortName}: ${formatScorerPhrase(awayScorers)}.`);
  }
  if (homeScorers.length === 0 && awayScorers.length === 0) {
    scorerLines.push(homeGoals + awayGoals === 0 ? 'Ninguém balançou as redes.' : 'O placar foi registrado sem lista de artilheiros.');
  }

  const motm = params.fixture.stats?.manOfTheMatch;
  const tableLine = params.isLeague
    ? `O ${params.userClub.shortName} ocupa a ${params.rank}ª posição na ${params.competitionLabel}.`
    : `${params.competitionLabel} · ${params.stageLabel}.`;
  const venue = params.home.stadium;
  const gateLine =
    params.gateAmount != null
      ? params.gateLabel
        ? ` ${params.gateLabel}.`
        : ` Bilheteria em casa no ${params.home.stadium}: ${formatNewsBRL(params.gateAmount)}.`
      : '';

  const items: NewsItem[] = [
    newsItem(
      `news-${params.fixture.id}`,
      params.day,
      'competicoes',
      `${params.competitionLabel} · ${params.stageLabel}: ${params.home.shortName} ${homeGoals} x ${awayGoals} ${params.away.shortName}${penaltyTag}`,
      `${outcomeSentence} ${scorerLines.join(' ')} ${tableLine} Estádio: ${venue}.${motm ? ` Destaque: ${motm}.` : ''}${gateLine}`.replace(/\s+/g, ' ').trim(),
    ),
  ];

  for (const injury of params.injuries) {
    const daysLabel =
      injury.days === 1 ? '1 dia' : injury.days > 0 ? `${injury.days} dias` : 'prazo a confirmar pelo DM';
    items.unshift(
      newsItem(
        `news-match-inj-${params.fixture.id}-${injury.playerName}`,
        params.day,
        'lesoes',
        `${injury.playerName} deixa o jogo do ${params.userClub.shortName} com ${injury.label}`,
        `Lesão em ${venue} contra o ${params.opponent.shortName}. Departamento médico estima ${daysLabel} de recuperação.`,
      ),
    );
  }

  return items;
}

export function buildTicketPriceNews(params: {
  day: number;
  club: CareerClub;
  previousPrice: number;
  nextPrice: number;
  previousAttendance: number;
  nextAttendance: number;
  previousGate: number;
  nextGate: number;
}): NewsItem {
  const direction = params.nextPrice > params.previousPrice ? 'sobe' : 'cai';
  return newsItem(
    `news-ticket-d${params.day}-${params.nextPrice}`,
    params.day,
    'torcida',
    `Ingresso do ${params.club.shortName} ${direction} de ${formatNewsBRL(params.previousPrice)} para ${formatNewsBRL(params.nextPrice)}`,
    `No ${params.club.stadium} (${params.club.stadiumCapacity.toLocaleString('pt-BR')} lugares), o público esperado em casa passa de ${params.previousAttendance.toLocaleString('pt-BR')} para ${params.nextAttendance.toLocaleString('pt-BR')}. A bilheteria esperada muda de ${formatNewsBRL(params.previousGate)} para ${formatNewsBRL(params.nextGate)}.`,
  );
}

export function buildCreditNews(params: {
  day: number;
  club: CareerClub;
  amount: number;
}): NewsItem {
  const books = evaluateCareerClubFinances(params.club);
  return newsItem(
    `news-credit-d${params.day}-${params.amount}-${books.debt}`,
    params.day,
    'diretoria',
    `${params.club.shortName} contrata crédito de ${formatNewsBRL(params.amount)}`,
    `O caixa sobe para ${formatNewsBRL(books.cash)} e a dívida vai a ${formatNewsBRL(books.debt)}. Situação atual: ${books.situationLabel}. Serviço mensal da dívida: ${formatNewsBRL(books.debtServiceMonthly)}.`,
  );
}

export function buildDebtRepayNews(params: {
  day: number;
  club: CareerClub;
  payment: number;
}): NewsItem {
  const books = evaluateCareerClubFinances(params.club);
  return newsItem(
    `news-debt-pay-d${params.day}-${params.payment}-${books.debt}`,
    params.day,
    'diretoria',
    `${params.club.shortName} amortiza ${formatNewsBRL(params.payment)} da dívida`,
    `Depois do pagamento, a dívida fica em ${formatNewsBRL(books.debt)} e o caixa em ${formatNewsBRL(books.cash)}. Situação: ${books.situationLabel}.`,
  );
}

export function buildMonthlyFinanceNews(params: {
  day: number;
  club: CareerClub;
  previousCash: number;
  previousDebt: number;
}): NewsItem | null {
  const books = evaluateCareerClubFinances(params.club);
  const cashCrisis = books.cash < 0 || books.situation === 'crise';
  const debtPressure = books.debt > 0 && (books.situation === 'endividado' || books.debt > params.previousDebt);
  if (!cashCrisis && !debtPressure && books.situation !== 'apertado') {
    return null;
  }

  const title =
    books.cash < 0
      ? `Crise de caixa no ${params.club.shortName}: ${formatNewsBRL(books.cash)}`
      : books.situation === 'crise'
        ? `Situação de crise no ${params.club.shortName}: caixa ${formatNewsBRL(books.cash)} e dívida ${formatNewsBRL(books.debt)}`
        : debtPressure
          ? `Dívida do ${params.club.shortName} chega a ${formatNewsBRL(books.debt)}`
          : `Contas apertadas no ${params.club.shortName} após o fechamento mensal`;

  return newsItem(
    `news-month-fin-${params.day}-${books.situation}-${books.cash}-${books.debt}`,
    params.day,
    'diretoria',
    title,
    `Fechamento do dia ${params.day}: caixa ${formatNewsBRL(params.previousCash)} → ${formatNewsBRL(books.cash)}, dívida ${formatNewsBRL(params.previousDebt)} → ${formatNewsBRL(books.debt)}. Situação ${books.situationLabel}. Resultado operacional mensal ${formatNewsBRL(books.operatingResult)}.`,
  );
}

export function buildWageDelayNews(params: {
  day: number;
  club: CareerClub;
}): NewsItem {
  return newsItem(
    `news-wage-delay-${params.day}`,
    params.day,
    'clube',
    `Atraso salarial afeta o elenco do ${params.club.shortName} com caixa em ${formatNewsBRL(params.club.budget)}`,
    `O saldo negativo impediu o pagamento semanal em dia e reduziu o astral do vestiário. Dívida atual: ${formatNewsBRL(params.club.debt ?? 0)}.`,
  );
}

export function buildSaleNews(params: {
  day: number;
  season: number;
  club: CareerClub;
  player: Player;
  fee: number;
  buyerName: string;
  fanReason?: string;
}): NewsItem {
  const books = evaluateCareerClubFinances(params.club);
  const big = params.fee >= 5_000_000 || params.player.importance === 'Pilar';
  return newsItem(
    `news-sale-${params.season}-${params.day}-${params.player.id}`,
    params.day,
    big ? 'transferencias' : 'torcida',
    big
      ? `${params.club.shortName} vende ${params.player.name} ao ${params.buyerName} por ${formatNewsBRL(params.fee)}`
      : `Venda de ${params.player.name} ao ${params.buyerName} repercute no ${params.club.shortName}`,
    `${params.player.name} (${params.player.position}, OVR ${params.player.overall}) deixa o elenco e segue para o ${params.buyerName} por ${formatNewsBRL(params.fee)}. Caixa agora: ${formatNewsBRL(books.cash)}. Dívida: ${formatNewsBRL(books.debt)}.${params.fanReason ? ` ${params.fanReason}` : ''}`,
  );
}

export function buildBuyNews(params: {
  day: number;
  season: number;
  buyer: CareerClub;
  sellerName: string;
  player: Player;
  fee: number;
  extra?: string;
}): NewsItem {
  const books = evaluateCareerClubFinances(params.buyer);
  return newsItem(
    `news-buy-${params.season}-d${params.day}-${params.player.id}`,
    params.day,
    'transferencias',
    `Fechado: ${params.player.name} deixa o ${params.sellerName} e chega ao ${params.buyer.shortName}`,
    `Negociação de ${formatNewsBRL(params.fee)} por ${params.player.name} (${params.player.age} anos, ${params.player.position}, OVR ${params.player.overall}). Caixa do ${params.buyer.shortName}: ${formatNewsBRL(books.cash)}. Dívida: ${formatNewsBRL(books.debt)}.${params.extra ? ` ${params.extra}` : ''}`,
  );
}

export function buildDevelopmentNews(params: {
  day: number;
  index: number;
  reason: string;
}): NewsItem {
  const title = params.reason.replace(/\.$/, '');
  return newsItem(
    `news-dev-${params.day}-${params.index}`,
    params.day,
    'clube',
    title,
    params.reason,
  );
}

function isStockAcademyNews(item: NewsItem): boolean {
  const haystack = `${item.title} ${item.body}`.toLowerCase();
  return (
    haystack.includes('relatório inicial das categorias de base disponível') ||
    haystack.includes('cinco jovens promessas')
  );
}

function isStockDevelopmentNews(item: NewsItem): boolean {
  return item.title.trim().toLowerCase() === 'evolução nos treinos';
}

function rewriteAcademyNews(item: NewsItem, club: CareerClub): NewsItem {
  const youth = club.youthAcademy ?? [];
  const youthNames = youth.map((player) => player.name);
  if (youth.length === 0) {
    return {
      ...item,
      title: `Base do ${club.shortName} sem jovens disponíveis para promoção`,
      body: `O ${club.name} não tem atletas no Sub-20 neste momento.`,
    };
  }
  return {
    ...item,
    title: `${youth.length} ${youth.length === 1 ? 'jovem da base está' : 'jovens da base estão'} no ${club.shortName} para avaliação`,
    body: `Elenco Sub-20 disponível: ${youthNames.join(', ')}. Promoção ao profissional altera o elenco e a folha do clube.`,
  };
}

function rewriteDevelopmentNews(item: NewsItem, club: CareerClub): NewsItem {
  const reason = item.body?.trim();
  if (reason && !isPlaceholderNewsHeadline(reason)) {
    return {
      ...item,
      title: reason.replace(/\.$/, ''),
      body: reason,
    };
  }
  return {
    ...item,
    title: `Desenvolvimento registrado no elenco do ${club.shortName}`,
    body: reason || `A comissão do ${club.name} registrou evolução de atletas após o ciclo de treinos.`,
  };
}

export function rewriteStockCareerNews(state: GameState): GameState {
  const club = state.clubs.find((item) => item.id === state.userClubId);
  if (!club || !Array.isArray(state.news) || state.news.length === 0) return state;
  let changed = false;
  const news = state.news.map((item) => {
    if (isStockAcademyNews(item)) {
      changed = true;
      return rewriteAcademyNews(item, club);
    }
    if (isStockDevelopmentNews(item)) {
      changed = true;
      return rewriteDevelopmentNews(item, club);
    }
    return item;
  });
  return changed ? { ...state, news } : state;
}

