import {
  evaluateClubCreditPolicy,
  getDisplayStadiumName,
} from './clubEconomyDepth';
import { evaluateCareerClubFinances } from './clubFinanceCycle';
import {
  buildPersonalizedBoardAdvice,
  computeFanMoodSnapshot,
} from './fanAndBoardCausality';
import { getTransferWindowStatus } from './marketDealsEngine';
import { computeStandings } from './matchEngine';
import { listRecentUserMatches } from './recentMatchHistory';
import {
  formatCurrencyShortBRL,
  getNextUserFixture,
  getUserClub,
  isMatchDay,
} from './simulationLoop';
import {
  evaluateSquadDepthPlan,
  type SquadDepthAlert,
} from './squadDepthAndLegacy';
import type {
  Club,
  DefensiveLine,
  FieldWidth,
  FinanceEntry,
  FormResult,
  GameState,
  MatchFixture,
  Mentality,
  Pressing,
  StandingRow,
  TacticalStyle,
} from './types';

export type NarrativeTone = 'positive' | 'warning' | 'danger';

export interface FinanceNarrative {
  tone: NarrativeTone;
  badge: string;
  headline: string;
  detail: string;
  wageRatioPct: number;
  monthlyNetBrl: number;
  lastBigEventNote: string | null;
}

export interface DressingRoomNarrative {
  tone: NarrativeTone;
  badge: string;
  headline: string;
  detail: string;
  moraleAvg: number;
  streakSummary: string;
}

export interface BoardAndFansNarrative {
  tone: NarrativeTone;
  badge: string;
  headline: string;
  detail: string;
  fanMoodLabel: string;
  attendanceImpactPct: number;
  pressureLabel: string;
}

export interface NextMatchNarrative {
  hasMatch: boolean;
  isToday: boolean;
  daysUntil: number | null;
  headline: string;
  stakesLabel: string;
  opponentSummary: string;
  stadiumLabel: string;
}

export interface SquadNarrative {
  tone: NarrativeTone;
  headline: string;
  urgentGapLabel: string | null;
  urgentGapPosition: string | null;
  expiringContractsCount: number;
  injuredCount: number;
  youthReadyCount: number;
}

export interface MarketNarrative {
  isOpen: boolean;
  windowBadge: string;
  headline: string;
  bosmanCandidatesCount: number;
  freeAgentsCount: number;
}

export interface StandingsNarrative {
  rank: number;
  totalClubs: number;
  points: number;
  leaderGap: number;
  zoneLabel: string;
  headline: string;
}

export interface ClubNarrativeSnapshot {
  finance: FinanceNarrative;
  dressingRoom: DressingRoomNarrative;
  boardAndFans: BoardAndFansNarrative;
  nextMatch: NextMatchNarrative;
  squad: SquadNarrative;
  market: MarketNarrative;
  standings: StandingsNarrative;
  clubPulseSummary: string;
}

export interface TacticsIdentityStory {
  title: string;
  summary: string;
  strength: string;
  vulnerability: string;
}

export interface PostMatchStory {
  headline: string;
  consequence: string;
  tone: NarrativeTone;
}

function sanitizeNarrative(text: string): string {
  return text
    .replace(/\s*&\s*/g, ' e ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function shortLeagueLabel(leagueName: string, leagueId: string): string {
  const lower = `${leagueName} ${leagueId}`.toLowerCase();
  if (lower.includes('série a') || lower.includes('serie-a')) return 'Série A';
  if (lower.includes('série b') || lower.includes('serie-b')) return 'Série B';
  if (lower.includes('série c') || lower.includes('serie-c')) return 'Série C';
  if (lower.includes('série d') || lower.includes('serie-d')) return 'Série D';
  return sanitizeNarrative(leagueName || 'Liga');
}

function inferDivisionTier(leagueId: string, leagueName: string): 1 | 2 | 3 | 4 {
  const lower = `${leagueId} ${leagueName}`.toLowerCase();
  if (lower.includes('serie-d') || lower.includes('série d')) return 4;
  if (lower.includes('serie-c') || lower.includes('série c')) return 3;
  if (lower.includes('serie-b') || lower.includes('série b')) return 2;
  return 1;
}

function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? `${count} ${singular}` : `${count} ${plural}`;
}

function findLatestBigFinanceEvent(
  finances: readonly FinanceEntry[],
  clubId: string,
  expectedGateMonthly: number
): { entry: FinanceEntry; note: string; isRecentSale: boolean } | null {
  const relevant = finances
    .map((entry, idx) => ({ entry, idx }))
    .filter(({ entry }) => !entry.clubId || entry.clubId === clubId);

  if (relevant.length === 0) return null;

  const isNotable = (entry: FinanceEntry): boolean => {
    const abs = Math.abs(entry.amount);
    if (entry.category === 'transferencia' && abs >= 50_000) return true;
    if (entry.category === 'premiacao' && abs >= 50_000) return true;
    if (entry.category === 'obra' && abs >= 100_000) return true;
    if (entry.category === 'divida' && abs >= 150_000) return true;
    if (entry.category === 'patrocinio' && abs >= 150_000) return true;
    if (entry.category === 'bilheteria' && abs >= Math.max(250_000, expectedGateMonthly * 0.45)) {
      return true;
    }
    return false;
  };

  const priorityOf = (entry: FinanceEntry): number => {
    if (entry.category === 'transferencia' && entry.amount > 0) return 5;
    if (entry.category === 'transferencia' && entry.amount < 0) return 4;
    if (entry.category === 'premiacao') return 4;
    if (entry.category === 'obra') return 3;
    if (entry.category === 'divida') return 3;
    if (entry.category === 'patrocinio') return 2;
    return 1;
  };

  const candidates = relevant.filter(({ entry }) => isNotable(entry));
  if (candidates.length === 0) return null;

  candidates.sort(
    (a, b) =>
      b.entry.day - a.entry.day ||
      priorityOf(b.entry) - priorityOf(a.entry) ||
      Math.abs(b.entry.amount) - Math.abs(a.entry.amount) ||
      a.idx - b.idx
  );

  const picked = candidates[0].entry;
  const formatted = formatCurrencyShortBRL(Math.abs(picked.amount));
  const cleanLabel = sanitizeNarrative(picked.label);

  if (picked.category === 'transferencia' && picked.amount > 0) {
    return {
      entry: picked,
      note: sanitizeNarrative(`Venda recente trouxe ${formatted} ao caixa (${cleanLabel}).`),
      isRecentSale: true,
    };
  }
  if (picked.category === 'transferencia' && picked.amount < 0) {
    return {
      entry: picked,
      note: sanitizeNarrative(`Investimento recente de ${formatted} no mercado (${cleanLabel}).`),
      isRecentSale: false,
    };
  }
  if (picked.category === 'premiacao') {
    return {
      entry: picked,
      note: sanitizeNarrative(`Premiação recente rendeu ${formatted} (${cleanLabel}).`),
      isRecentSale: false,
    };
  }
  if (picked.category === 'obra') {
    return {
      entry: picked,
      note: sanitizeNarrative(`Obra no patrimônio movimentou ${formatted} (${cleanLabel}).`),
      isRecentSale: false,
    };
  }
  if (picked.category === 'divida') {
    return {
      entry: picked,
      note: sanitizeNarrative(
        picked.amount < 0
          ? `Pagamento recente na dívida consumiu ${formatted} (${cleanLabel}).`
          : `Crédito recente injetou ${formatted} elevando o passivo (${cleanLabel}).`
      ),
      isRecentSale: false,
    };
  }
  if (picked.category === 'patrocinio') {
    return {
      entry: picked,
      note: sanitizeNarrative(`Receita de patrocínio somou ${formatted} (${cleanLabel}).`),
      isRecentSale: false,
    };
  }
  return {
    entry: picked,
    note: sanitizeNarrative(`Bilheteria expressiva rendeu ${formatted} (${cleanLabel}).`),
    isRecentSale: false,
  };
}

function buildFinanceNarrative(state: GameState, userClub: Club): FinanceNarrative {
  const books = evaluateCareerClubFinances(userClub);
  const credit = evaluateClubCreditPolicy(userClub);
  const totalPayrollMonthly = books.monthlyWageBill + books.staffMonthly;
  const wageRatioPct = Math.round(
    (totalPayrollMonthly / Math.max(1, books.monthlyRevenue)) * 100
  );
  const monthlyNetBrl = Math.round(books.operatingResult);

  const bigEvent = findLatestBigFinanceEvent(
    state.finances ?? [],
    userClub.id,
    books.expectedGateMonthly
  );
  const hasActiveNamingRights = Boolean(
    userClub.stadiumNamingRights && state.currentDay <= userClub.stadiumNamingRights.endDay
  );

  let tone: NarrativeTone = 'positive';
  let badge = books.situation === 'saudavel' ? 'Caixa saudável' : 'Contas em dia';

  if (
    books.situation === 'crise' ||
    credit.severity === 'corte_total' ||
    books.cash < 0
  ) {
    tone = 'danger';
    badge = credit.isTransferBlocked ? 'Corte de crédito' : 'Caixa no vermelho';
  } else if (
    books.situation === 'endividado' ||
    books.situation === 'apertado' ||
    credit.severity === 'restricao' ||
    credit.severity === 'alerta' ||
    wageRatioPct >= 75 ||
    monthlyNetBrl < 0
  ) {
    tone = 'warning';
    badge =
      credit.severity === 'restricao'
        ? 'Restrição bancária'
        : wageRatioPct >= 75
          ? 'Folha pressionada'
          : 'Atenção no caixa';
  }

  let headline = '';
  if (tone === 'danger') {
    if (credit.isTransferBlocked) {
      headline =
        'Corte de crédito travou compras pagas; fazer caixa com vendas virou prioridade imediata.';
    } else if (books.cash < 0) {
      headline = `Caixa negativo em ${formatCurrencyShortBRL(books.cash)} acende alerta vermelho na tesouraria.`;
    } else {
      headline =
        'Finanças em zona de risco exigem corte na folha e novas receitas com urgência.';
    }
  } else if (tone === 'warning') {
    if (credit.severity === 'restricao') {
      headline = `Dívida em ${formatCurrencyShortBRL(credit.debtBrl)} restringe o mercado e cobra disciplina no caixa.`;
    } else if (wageRatioPct >= 75) {
      headline = `Folha salarial consome ${wageRatioPct}% da receita mensal e reduz a margem de manobra.`;
    } else if (monthlyNetBrl < 0) {
      headline = `Fechamento mensal no vermelho (${formatCurrencyShortBRL(monthlyNetBrl)}) pede ajustes de receita ou folha.`;
    } else {
      headline = 'Orçamento apertado no limite; cada contrato novo precisa caber no fluxo mensal.';
    }
  } else if (bigEvent?.isRecentSale) {
    headline = `Caixa respira após venda recente; folha sob controle em ${wageRatioPct}% da receita.`;
  } else if (books.debt === 0 && monthlyNetBrl > 0) {
    headline = `Caixa sólido de ${formatCurrencyShortBRL(books.cash)} e superávit mensal de ${formatCurrencyShortBRL(monthlyNetBrl)}.`;
  } else {
    headline = `Contas sob controle permitem planejar o elenco com folha em ${wageRatioPct}% da receita.`;
  }

  const detailParts: string[] = [
    `Caixa atual em ${formatCurrencyShortBRL(books.cash)} com saldo operacional de ${monthlyNetBrl >= 0 ? '+' : ''}${formatCurrencyShortBRL(monthlyNetBrl)}/mês.`,
  ];

  if (credit.debtBrl > 0) {
    detailParts.push(
      `Passivo total de ${formatCurrencyShortBRL(credit.debtBrl)} (${Math.round(credit.debtToRevenueRatio * 100)}% da receita anual).`
    );
  }
  if (!hasActiveNamingRights && (tone !== 'positive' || credit.debtBrl > 0)) {
    detailParts.push('Naming Rights do estádio está disponível para reforçar a receita fixa.');
  } else if (hasActiveNamingRights && userClub.stadiumNamingRights) {
    detailParts.push(
      `Naming Rights ativo com ${sanitizeNarrative(userClub.stadiumNamingRights.sponsorName)} reforça o caixa mensal.`
    );
  }

  return {
    tone,
    badge: sanitizeNarrative(badge),
    headline: sanitizeNarrative(headline),
    detail: sanitizeNarrative(detailParts.join(' ')),
    wageRatioPct,
    monthlyNetBrl,
    lastBigEventNote: bigEvent ? bigEvent.note : null,
  };
}

function buildDressingRoomNarrative(
  state: GameState,
  userClub: Club
): DressingRoomNarrative {
  const activePlayers = userClub.players.filter(
    (p) => !p.loanedOut && p.status !== 'free_agent'
  );
  const moraleAvg =
    activePlayers.length > 0
      ? Math.round(
          activePlayers.reduce((sum, p) => sum + p.morale, 0) / activePlayers.length
        )
      : 60;

  const recentMatches = listRecentUserMatches(state, 5);
  const results: FormResult[] = recentMatches.map((m) => m.result);

  let winStreak = 0;
  let lossStreak = 0;
  let winlessStreak = 0;
  let unbeatenStreak = 0;

  for (let i = results.length - 1; i >= 0; i -= 1) {
    if (results[i] === 'V') winStreak += 1;
    else break;
  }
  for (let i = results.length - 1; i >= 0; i -= 1) {
    if (results[i] === 'D') lossStreak += 1;
    else break;
  }
  for (let i = results.length - 1; i >= 0; i -= 1) {
    if (results[i] !== 'V') winlessStreak += 1;
    else break;
  }
  for (let i = results.length - 1; i >= 0; i -= 1) {
    if (results[i] !== 'D') unbeatenStreak += 1;
    else break;
  }

  const formCode = results.join('-');
  let streakSummary = 'Temporada sem jogos oficiais disputados';
  if (recentMatches.length > 0) {
    if (winStreak >= 3) {
      streakSummary = `${winStreak} vitórias seguidas (${formCode})`;
    } else if (lossStreak >= 3) {
      streakSummary = `${lossStreak} derrotas seguidas (${formCode})`;
    } else if (winlessStreak >= 3) {
      streakSummary = `${winlessStreak} jogos sem vencer (${formCode})`;
    } else if (unbeatenStreak >= 4) {
      streakSummary = `${unbeatenStreak} jogos sem perder (${formCode})`;
    } else {
      const wins = results.filter((r) => r === 'V').length;
      const draws = results.filter((r) => r === 'E').length;
      const losses = results.filter((r) => r === 'D').length;
      streakSummary = `Últimos ${recentMatches.length}: ${wins}V ${draws}E ${losses}D (${formCode})`;
    }
  }

  const starterSet = new Set(userClub.startingIds ?? []);
  const starters = activePlayers.filter((p) => starterSet.has(p.id));
  const injuredStarters = starters.filter(
    (p) => p.injuredDays > 0 || p.status === 'injured'
  );
  const suspendedStarters = starters.filter(
    (p) => p.suspensionMatches > 0 || p.status === 'suspended'
  );
  const pendingConversations = (state.conversations ?? []).filter((c) => !c.resolved);
  const activeRelations = (userClub.squadPairRelations ?? []).filter(
    (r) => state.currentDay <= r.expiresDay
  );
  const frictionsCount = activeRelations.filter((r) => r.kind === 'atrito').length;

  let tone: NarrativeTone = 'positive';
  let badge = winStreak >= 3 || moraleAvg >= 78 ? 'Vestiário embalado' : 'Grupo fechado';

  if (
    moraleAvg < 52 ||
    lossStreak >= 3 ||
    (moraleAvg < 58 && winlessStreak >= 4)
  ) {
    tone = 'danger';
    badge = 'Clima pesado';
  } else if (
    moraleAvg < 66 ||
    winlessStreak >= 3 ||
    pendingConversations.length >= 2 ||
    injuredStarters.length + suspendedStarters.length >= 2 ||
    frictionsCount > 0
  ) {
    tone = 'warning';
    badge =
      pendingConversations.length > 0
        ? 'Conversas pendentes'
        : injuredStarters.length + suspendedStarters.length >= 2
          ? 'Desfalques no time'
          : 'Clima em alerta';
  }

  let headline = '';
  if (tone === 'danger') {
    if (lossStreak >= 3) {
      headline = `Clima pesado no vestiário após ${lossStreak} derrotas seguidas; conversa com líderes pode ajudar.`;
    } else if (winlessStreak >= 3) {
      headline = `Desconfiança ronda o vestiário após ${winlessStreak} jogos sem vencer; o grupo precisa de resposta.`;
    } else {
      headline = `Moral baixo (${moraleAvg}/100) trava a confiança do elenco e pede reunião de vestiário.`;
    }
  } else if (tone === 'warning') {
    if (winlessStreak >= 3) {
      headline = `Sequência de ${winlessStreak} jogos sem vencer traz cobrança interna no grupo.`;
    } else if (pendingConversations.length > 0) {
      headline = `Vestiário aguarda resposta em ${pluralize(pendingConversations.length, 'conversa pendente', 'conversas pendentes')} com atletas.`;
    } else if (injuredStarters.length + suspendedStarters.length >= 2) {
      headline = `Desfalques entre titulares testam a profundidade e o foco do vestiário.`;
    } else {
      headline = `Grupo oscilando com moral em ${moraleAvg}/100; uma boa atuação devolve a tranquilidade.`;
    }
  } else if (winStreak >= 3) {
    headline = `Vestiário embalado após ${winStreak} vitórias seguidas; grupo comprou a proposta.`;
  } else if (unbeatenStreak >= 4) {
    headline = `Confiança em alta com ${unbeatenStreak} jogos de invencibilidade e elenco unido.`;
  } else if (moraleAvg >= 75) {
    headline = `Ambiente leve e competitivo no CT, com moral médio em ${moraleAvg}/100.`;
  } else {
    headline = `Vestiário focado e alinhado à comissão técnica para a próxima rodada.`;
  }

  const detailParts: string[] = [
    `Moral médio em ${moraleAvg}/100.`,
    `Momento: ${streakSummary}.`,
  ];

  if (injuredStarters.length > 0) {
    detailParts.push(
      `${pluralize(injuredStarters.length, 'titular no departamento médico', 'titulares no departamento médico')}.`
    );
  }
  if (suspendedStarters.length > 0) {
    detailParts.push(
      `${pluralize(suspendedStarters.length, 'titular suspenso', 'titulares suspensos')}.`
    );
  }
  if (pendingConversations.length > 0) {
    detailParts.push(
      `${pluralize(pendingConversations.length, 'atleta aguarda conversa individual', 'atletas aguardam conversa individual')}.`
    );
  }
  if (frictionsCount > 0) {
    detailParts.push(
      `${pluralize(frictionsCount, 'atrito ativo', 'atritos ativos')} entre pares no elenco.`
    );
  }

  return {
    tone,
    badge: sanitizeNarrative(badge),
    headline: sanitizeNarrative(headline),
    detail: sanitizeNarrative(detailParts.join(' ')),
    moraleAvg,
    streakSummary: sanitizeNarrative(streakSummary),
  };
}

function buildBoardAndFansNarrative(state: GameState): BoardAndFansNarrative {
  const boardAdvice = buildPersonalizedBoardAdvice(state);
  const fanMood = computeFanMoodSnapshot(state);

  const pressureLabelMap: Record<typeof fanMood.boardPressureLevel, string> = {
    baixa: 'Pressão baixa',
    moderada: 'Pressão moderada',
    alta: 'Pressão alta',
    critica: 'Pressão crítica',
  };
  const pressureLabel = pressureLabelMap[fanMood.boardPressureLevel];
  const fanMoodLabel = sanitizeNarrative(fanMood.moodLabel);
  const attendanceImpactPct = fanMood.expectedAttendanceModifierPct;

  let tone: NarrativeTone = 'positive';
  let badge =
    boardAdvice.overallTone === 'respaldo' ? 'Respaldo da cúpula' : 'Clima estável';

  if (
    boardAdvice.overallTone === 'ultimato' ||
    fanMood.boardPressureLevel === 'critica' ||
    fanMood.moodBand === 'em_protesto'
  ) {
    tone = 'danger';
    badge =
      boardAdvice.overallTone === 'ultimato' ? 'Ultimato ativo' : 'Pressão crítica';
  } else if (
    boardAdvice.overallTone === 'cobranca' ||
    fanMood.boardPressureLevel === 'alta' ||
    fanMood.moodBand === 'impaciente'
  ) {
    tone = 'warning';
    badge =
      fanMood.moodBand === 'impaciente'
        ? 'Torcida impaciente'
        : 'Diretoria cobrando';
  }

  let headline = '';
  const fanMoodPhrase =
    fanMood.moodBand === 'em_festa'
      ? 'em festa nas arquibancadas'
      : fanMood.moodBand === 'apoiando'
        ? 'em clima de apoio'
        : fanMood.moodBand === 'expectativa'
          ? 'em clima de expectativa'
          : fanMood.moodBand === 'impaciente'
            ? 'impaciente e cobrando reação'
            : 'em protesto nas arquibancadas';

  if (boardAdvice.overallTone === 'ultimato') {
    headline = boardAdvice.headline;
  } else if (tone === 'danger') {
    headline = `Torcida ${fanMoodPhrase} e diretoria sob forte cobrança (${boardAdvice.boardConfidence}% de confiança).`;
  } else if (tone === 'warning') {
    headline = `Diretoria cobra resultados (${boardAdvice.boardConfidence}% de confiança) enquanto a torcida segue ${fanMoodPhrase}.`;
  } else if (fanMood.moodBand === 'em_festa') {
    headline = `Arquibancada em festa empurra o time e diretoria respalda o trabalho (${boardAdvice.boardConfidence}%).`;
  } else {
    headline = `Diretoria confia no projeto (${boardAdvice.boardConfidence}%) e torcida acompanha ${fanMoodPhrase}.`;
  }

  const topAdvice = boardAdvice.items[0];
  const attendanceSign = attendanceImpactPct >= 0 ? `+${attendanceImpactPct}` : `${attendanceImpactPct}`;
  const detailParts: string[] = [
    topAdvice
      ? `${sanitizeNarrative(topAdvice.title)}: ${sanitizeNarrative(topAdvice.recommendedAction)}`
      : sanitizeNarrative(boardAdvice.headline),
    `Impacto projetado de ${attendanceSign}% no público do estádio.`,
  ];

  return {
    tone,
    badge: sanitizeNarrative(badge),
    headline: sanitizeNarrative(headline),
    detail: sanitizeNarrative(detailParts.join(' ')),
    fanMoodLabel,
    attendanceImpactPct,
    pressureLabel,
  };
}

function buildStandingsNarrative(
  state: GameState,
  userClub: Club,
  standings: StandingRow[]
): StandingsNarrative {
  const totalClubs = standings.length;
  const idx = standings.findIndex((row) => row.clubId === userClub.id);
  const rank = idx >= 0 ? idx + 1 : 1;
  const userRow = idx >= 0 ? standings[idx] : null;
  const leaderRow = standings[0] ?? null;
  const points = userRow?.points ?? 0;
  const leaderGap = Math.max(0, (leaderRow?.points ?? 0) - points);
  const played = userRow?.played ?? 0;
  const leagueShort = shortLeagueLabel(state.leagueName, state.leagueId);
  const tier = inferDivisionTier(state.leagueId, state.leagueName);

  const compMeta = (state.competitions ?? []).find((c) => c.id === state.leagueId);
  const relegatedCount = compMeta?.rules.relegatedCount ?? (totalClubs >= 12 ? 4 : 2);
  const promotedCount = compMeta?.rules.promotedCount ?? 4;

  let zoneLabel = 'Meio de tabela';
  if (played === 0) {
    zoneLabel = 'Pré-estreia';
  } else if (rank === 1) {
    zoneLabel = 'Liderança';
  } else if (rank <= promotedCount) {
    zoneLabel = tier === 1 ? 'Zona de Libertadores (G4)' : 'Zona de acesso (G4)';
  } else if (tier === 1 && rank <= 6) {
    zoneLabel = 'Pré-Libertadores (G6)';
  } else if (tier === 1 && rank <= 12) {
    zoneLabel = 'Zona de Sul-Americana';
  } else if (totalClubs >= 6 && rank > totalClubs - relegatedCount) {
    zoneLabel = 'Zona de rebaixamento (Z4)';
  } else if (totalClubs >= 8 && rank >= totalClubs - relegatedCount - 1) {
    zoneLabel = 'Atenção ao Z4';
  }

  let headline = '';
  if (played === 0) {
    headline = `Tabela zerada na ${leagueShort}: ${totalClubs} clubes prontos para o pontapé inicial.`;
  } else if (rank === 1) {
    const secondPts = standings[1]?.points ?? points;
    const lead = Math.max(0, points - secondPts);
    headline =
      lead > 0
        ? `1º lugar com ${points} pts — líder isolado da ${leagueShort} com ${pluralize(lead, 'ponto', 'pontos')} de vantagem.`
        : `1º lugar com ${points} pts — na ponta da ${leagueShort} levando vantagem nos critérios de desempate.`;
  } else if (totalClubs >= 6 && rank > totalClubs - relegatedCount) {
    const safeIndex = Math.max(0, totalClubs - relegatedCount - 1);
    const exitGap = Math.max(0, (standings[safeIndex]?.points ?? points) - points);
    headline = `${rank}º lugar com ${points} pts — no Z4 da ${leagueShort}, a ${pluralize(exitGap, 'ponto', 'pontos')} de escapar.`;
  } else {
    headline = `${rank}º lugar com ${points} pts — a ${pluralize(leaderGap, 'ponto', 'pontos')} da liderança na ${leagueShort}.`;
  }

  return {
    rank,
    totalClubs,
    points,
    leaderGap,
    zoneLabel: sanitizeNarrative(zoneLabel),
    headline: sanitizeNarrative(headline),
  };
}

function isRivalryPair(clubA: Club, clubB: Club | undefined): boolean {
  if (!clubB) return false;
  return (
    (clubA.rivalries ?? []).includes(clubB.id) ||
    (clubB.rivalries ?? []).includes(clubA.id)
  );
}

function formatRecentFormText(recentForm: readonly FormResult[]): string {
  if (recentForm.length === 0) return 'sem jogos recentes';
  const last = recentForm.slice(-5);
  const wins = last.filter((r) => r === 'V').length;
  const losses = last.filter((r) => r === 'D').length;
  if (wins >= 4) return `fase embalada (${last.join('-')})`;
  if (losses >= 4) return `momento turbulento (${last.join('-')})`;
  return `sequência ${last.join('-')}`;
}

function buildNextMatchNarrative(
  state: GameState,
  userClub: Club,
  standings: StandingRow[]
): NextMatchNarrative {
  const nextFixture = getNextUserFixture(state);
  const ownStadium = sanitizeNarrative(getDisplayStadiumName(userClub, state.currentDay));

  if (!nextFixture) {
    return {
      hasMatch: false,
      isToday: false,
      daysUntil: null,
      headline: 'Sem jogos marcados no calendário imediato.',
      stakesLabel: 'Agenda livre',
      opponentSummary:
        'Intervalo aberto para ajustar treinos, recuperar desgastados e planejar o elenco.',
      stadiumLabel: ownStadium,
    };
  }

  const today = isMatchDay(state);
  const daysUntil = Math.max(0, nextFixture.day - state.currentDay);
  const isHome = nextFixture.homeClubId === userClub.id;
  const homeClub = state.clubs.find((c) => c.id === nextFixture.homeClubId);
  const awayClub = state.clubs.find((c) => c.id === nextFixture.awayClubId);
  const opponent = isHome ? awayClub : homeClub;
  const stadiumClub = homeClub ?? userClub;
  const stadiumLabel = sanitizeNarrative(
    getDisplayStadiumName(stadiumClub, state.currentDay)
  );
  const oppShort = sanitizeNarrative(opponent?.shortName ?? 'Adversário');
  const oppName = sanitizeNarrative(opponent?.name ?? oppShort);
  const isDerby = isRivalryPair(userClub, opponent);

  const userIdx = standings.findIndex((r) => r.clubId === userClub.id);
  const oppIdx = opponent
    ? standings.findIndex((r) => r.clubId === opponent.id)
    : -1;
  const userRank = userIdx >= 0 ? userIdx + 1 : 1;
  const oppRank = oppIdx >= 0 ? oppIdx + 1 : 0;
  const userRow = userIdx >= 0 ? standings[userIdx] : null;
  const oppRow = oppIdx >= 0 ? standings[oppIdx] : null;
  const totalClubs = standings.length;
  const isDebut = (userRow?.played ?? 0) === 0 && nextFixture.round <= 1;

  let stakesLabel = isHome ? 'Mando de campo' : 'Desafio fora de casa';
  if (nextFixture.stageLabel && /final/i.test(nextFixture.stageLabel)) {
    stakesLabel = 'Decisão de título';
  } else if (nextFixture.stageLabel) {
    stakesLabel = sanitizeNarrative(nextFixture.stageLabel);
  } else if (isDerby) {
    stakesLabel = 'Clássico quente';
  } else if (isDebut) {
    stakesLabel = 'Estreia na competição';
  } else if (oppRank > 0 && userRank <= 4 && oppRank <= 4) {
    stakesLabel = 'Confronto direto no G4';
  } else if (oppRank > 0 && (userRank === 1 || oppRank === 1) && Math.abs(userRank - oppRank) <= 3) {
    stakesLabel = 'Disputa direta pela liderança';
  } else if (
    oppRank > 0 &&
    totalClubs >= 8 &&
    userRank > totalClubs - 4 &&
    oppRank > totalClubs - 4
  ) {
    stakesLabel = 'Jogo de seis pontos contra o Z4';
  } else if (oppRank > 0 && Math.abs(userRank - oppRank) <= 2 && (userRow?.played ?? 0) >= 3) {
    stakesLabel = 'Briga direta na tabela';
  }

  const stadiumPrep = /^(arena|ilha|fonte|vila|baixada|neo)\b/i.test(stadiumLabel)
    ? 'na'
    : 'no';
  const venueText = isHome ? 'em casa' : 'fora de casa';
  let headline = '';
  if (today) {
    headline = isDerby
      ? `Dia de clássico ${venueText}: ${sanitizeNarrative(userClub.shortName)} encara o ${oppShort} ${stadiumPrep} ${stadiumLabel}.`
      : `Dia de jogo ${venueText}: ${sanitizeNarrative(userClub.shortName)} enfrenta o ${oppShort} ${stadiumPrep} ${stadiumLabel}.`;
  } else if (daysUntil === 1) {
    headline = isDerby
      ? `Amanhã tem clássico ${venueText} contra o ${oppShort} ${stadiumPrep} ${stadiumLabel}.`
      : `Amanhã tem duelo ${venueText} contra o ${oppShort} (${stakesLabel.toLowerCase()}).`;
  } else {
    headline = isDerby
      ? `Em ${daysUntil} dias: clássico ${venueText} diante do ${oppShort} ${stadiumPrep} ${stadiumLabel}.`
      : `Em ${daysUntil} dias: ${sanitizeNarrative(userClub.shortName)} pega o ${oppShort} ${venueText} (${stakesLabel.toLowerCase()}).`;
  }

  let opponentSummary = `${oppName} chega preparado para o duelo ${stadiumPrep} ${stadiumLabel}.`;
  if (opponent) {
    const starterMap = new Map(opponent.players.map((p) => [p.id, p]));
    const oppStarters = (opponent.startingIds ?? [])
      .map((id) => starterMap.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    const oppOvr =
      oppStarters.length > 0
        ? Math.round(
            oppStarters.reduce((sum, p) => sum + p.overall, 0) / oppStarters.length
          )
        : Math.round(opponent.reputation);

    const rankText =
      oppRank > 0 && (oppRow?.played ?? 0) > 0
        ? `ocupa o ${oppRank}º lugar (${oppRow?.points ?? 0} pts)`
        : `força média ${oppOvr}`;
    const hasPlayedForm = Boolean(oppRow && oppRow.recentForm.length > 0);
    const formClause = hasPlayedForm
      ? `chega com ${formatRecentFormText(oppRow!.recentForm)}`
      : 'chega descansado para a estreia';
    opponentSummary = `${oppName} tem ${rankText}, joga no ${opponent.formation} (${styleShortLabel(opponent.tacticalStyle)}) e ${formClause}.`;
  }

  return {
    hasMatch: true,
    isToday: today,
    daysUntil,
    headline: sanitizeNarrative(headline),
    stakesLabel: sanitizeNarrative(stakesLabel),
    opponentSummary: sanitizeNarrative(opponentSummary),
    stadiumLabel,
  };
}

const ALERT_PRIORITY_ORDER: Record<SquadDepthAlert['priority'], number> = {
  critica: 0,
  alta: 1,
  media: 2,
};

function buildSquadNarrative(userClub: Club): SquadNarrative {
  const plan = evaluateSquadDepthPlan(userClub);
  const activePlayers = userClub.players.filter(
    (p) => !p.loanedOut && p.status !== 'free_agent'
  );
  const expiringContractsCount = activePlayers.filter(
    (p) => p.contractYears <= 1
  ).length;
  const injuredCount = activePlayers.filter(
    (p) => p.injuredDays > 0 || p.status === 'injured'
  ).length;
  const youthReadyCount = (userClub.youthAcademy ?? []).filter(
    (p) => p.overall >= 58 || p.potential >= 75
  ).length;

  const sortedAlerts = [...plan.alerts].sort(
    (a, b) =>
      ALERT_PRIORITY_ORDER[a.priority] - ALERT_PRIORITY_ORDER[b.priority] ||
      b.missingCount - a.missingCount ||
      a.sector.localeCompare(b.sector)
  );
  const topAlert = sortedAlerts[0] ?? null;

  const urgentGapLabel = topAlert
    ? sanitizeNarrative(
        `${topAlert.label} (${topAlert.priority === 'critica' ? 'carência crítica' : 'profundidade curta'}, ${topAlert.missingCount === 1 ? 'falta 1' : `faltam ${topAlert.missingCount}`})`
      )
    : null;
  const urgentGapPosition = topAlert ? topAlert.sector : null;

  let tone: NarrativeTone = 'positive';
  if (
    topAlert?.priority === 'critica' ||
    injuredCount >= 4 ||
    plan.overallScore < 60
  ) {
    tone = 'danger';
  } else if (
    plan.alerts.length > 0 ||
    expiringContractsCount >= 3 ||
    injuredCount >= 2
  ) {
    tone = 'warning';
  }

  let headline = '';
  if (topAlert?.priority === 'critica') {
    const actionLabel =
      topAlert.recommendedAction === 'base'
        ? 'promoção da base'
        : topAlert.recommendedAction === 'emprestimo'
          ? 'empréstimo pontual'
          : 'reforço no mercado';
    headline = `Carência urgente em ${topAlert.label.toLowerCase()} pede ${actionLabel} para não expor o time.`;
  } else if (topAlert) {
    const actionLabel =
      topAlert.recommendedAction === 'base'
        ? 'promoção da base'
        : topAlert.recommendedAction === 'emprestimo'
          ? 'empréstimo pontual'
          : 'reforço pontual no mercado';
    headline = `Elenco competitivo (${plan.overallScore}/100), mas profundidade curta em ${topAlert.label.toLowerCase()} pede ${actionLabel}.`;
  } else if (injuredCount >= 3) {
    headline = `Departamento médico cheio com ${pluralize(injuredCount, 'atleta lesionado', 'atletas lesionados')} exige gestão de minutos.`;
  } else if (expiringContractsCount >= 3) {
    headline = `${pluralize(expiringContractsCount, 'jogador entra', 'jogadores entram')} no último ano de contrato e pedem definição rápida.`;
  } else if (youthReadyCount > 0) {
    headline = `Elenco equilibrado (${plan.overallScore}/100) em todos os setores, com ${pluralize(youthReadyCount, 'promessa pronta', 'promessas prontas')} na base.`;
  } else {
    headline = `Elenco bem distribuído (${plan.overallScore}/100) e sem lacunas imediatas no planejamento.`;
  }

  return {
    tone,
    headline: sanitizeNarrative(headline),
    urgentGapLabel,
    urgentGapPosition,
    expiringContractsCount,
    injuredCount,
    youthReadyCount,
  };
}

function buildMarketNarrative(state: GameState, userClub: Club): MarketNarrative {
  const windowStatus = getTransferWindowStatus(state.currentDay);
  const freeAgentsCount = (state.freeAgents ?? []).length;

  let bosmanCandidatesCount = 0;
  for (const club of state.clubs) {
    if (club.id === userClub.id) continue;
    for (const player of club.players) {
      if (player.loanedOut || player.status === 'free_agent') continue;
      if (player.contractYears <= 1) {
        bosmanCandidatesCount += 1;
      }
    }
  }

  let windowBadge = 'Janela aberta';
  if (windowStatus.isOpen) {
    if (windowStatus.daysRemaining === 0) {
      windowBadge = 'Último dia de janela';
    } else if (windowStatus.isDeadlineDay) {
      windowBadge = 'Reta final da janela';
    }
  } else if (windowStatus.nextOpenDay !== null) {
    windowBadge = 'Janela fechada';
  } else {
    windowBadge = 'Janela encerrada';
  }

  let headline = '';
  if (windowStatus.isOpen && windowStatus.isDeadlineDay) {
    const countdown =
      windowStatus.daysRemaining === 0
        ? 'último dia'
        : pluralize(windowStatus.daysRemaining, 'dia restante', 'dias restantes');
    headline = `Corrida contra o relógio (${countdown}): ${bosmanCandidatesCount} atletas em fim de contrato e ${freeAgentsCount} livres no radar.`;
  } else if (windowStatus.isOpen) {
    headline = `${sanitizeNarrative(windowStatus.windowName)} aberta por mais ${pluralize(windowStatus.daysRemaining, 'dia', 'dias')} para reforçar o elenco.`;
  } else if (windowStatus.nextOpenDay !== null) {
    const daysToOpen = Math.max(1, windowStatus.nextOpenDay - state.currentDay);
    headline = `Mercado fechado por mais ${pluralize(daysToOpen, 'dia', 'dias')}; aproveite para mapear ${bosmanCandidatesCount} pré-contratos e ${freeAgentsCount} jogadores livres.`;
  } else {
    headline = `Janelas encerradas nesta temporada; antecipe o próximo ano observando ${bosmanCandidatesCount} atletas em fim de contrato.`;
  }

  return {
    isOpen: windowStatus.isOpen,
    windowBadge: sanitizeNarrative(windowBadge),
    headline: sanitizeNarrative(headline),
    bosmanCandidatesCount,
    freeAgentsCount,
  };
}

function buildClubPulseSummary(
  state: GameState,
  userClub: Club,
  finance: FinanceNarrative,
  dressingRoom: DressingRoomNarrative,
  boardAndFans: BoardAndFansNarrative,
  standings: StandingsNarrative
): string {
  const clubName = sanitizeNarrative(userClub.shortName);
  const leagueShort = shortLeagueLabel(state.leagueName, state.leagueId);
  const dangerCount = [finance.tone, dressingRoom.tone, boardAndFans.tone].filter(
    (t) => t === 'danger'
  ).length;

  if (typeof state.ultimatumRemaining === 'number') {
    return sanitizeNarrative(
      `${clubName} sob ultimato: hora de fechar o vestiário e entregar resultado imediato na ${leagueShort}.`
    );
  }
  if (dangerCount >= 2) {
    return sanitizeNarrative(
      `Momento turbulento no ${clubName}: pressão alta pede reação rápida em campo e rigor no caixa.`
    );
  }
  if (standings.zoneLabel === 'Pré-estreia') {
    if (finance.tone === 'danger') {
      return sanitizeNarrative(
        `Início de trabalho no ${clubName}: foco na estreia e disciplina imediata para equilibrar o caixa na ${leagueShort}.`
      );
    }
    return sanitizeNarrative(
      `Início de trabalho no ${clubName}: vestiário fechado e contas em ordem para a estreia na temporada.`
    );
  }
  if (
    finance.tone === 'positive' &&
    dressingRoom.tone === 'positive' &&
    boardAndFans.tone === 'positive'
  ) {
    return sanitizeNarrative(
      `${clubName} vive grande fase na ${leagueShort}: ${standings.zoneLabel.toLowerCase()}, vestiário fechado e contas em ordem.`
    );
  }
  if (finance.tone === 'danger') {
    return sanitizeNarrative(
      `${clubName} precisa equilibrar o caixa com urgência enquanto sustenta a campanha na ${leagueShort}.`
    );
  }
  if (dressingRoom.tone === 'danger' || boardAndFans.tone === 'danger') {
    return sanitizeNarrative(
      `${clubName} busca virar a chave na ${leagueShort} para devolver confiança ao vestiário e às arquibancadas.`
    );
  }
  return sanitizeNarrative(
    `${clubName} segue na briga pela ${leagueShort} (${standings.rank}º lugar), com ajustes pontuais pela frente.`
  );
}

export function buildClubNarrativeSnapshot(state: GameState): ClubNarrativeSnapshot {
  const userClub = getUserClub(state);
  const standingsRows = computeStandings(
    state.clubs,
    state.fixtures,
    state.leagueId,
    state.competitions
  );

  const finance = buildFinanceNarrative(state, userClub);
  const dressingRoom = buildDressingRoomNarrative(state, userClub);
  const boardAndFans = buildBoardAndFansNarrative(state);
  const standings = buildStandingsNarrative(state, userClub, standingsRows);
  const nextMatch = buildNextMatchNarrative(state, userClub, standingsRows);
  const squad = buildSquadNarrative(userClub);
  const market = buildMarketNarrative(state, userClub);
  const clubPulseSummary = buildClubPulseSummary(
    state,
    userClub,
    finance,
    dressingRoom,
    boardAndFans,
    standings
  );

  return {
    finance,
    dressingRoom,
    boardAndFans,
    nextMatch,
    squad,
    market,
    standings,
    clubPulseSummary,
  };
}

function styleShortLabel(style: TacticalStyle): string {
  switch (style) {
    case 'posse':
      return 'posse de bola';
    case 'contra-ataque':
      return 'contra-ataque';
    case 'pressao_alta':
      return 'pressão alta';
    case 'bloco_baixo':
      return 'bloco baixo';
    case 'pelas_laterais':
      return 'jogo pelos lados';
    case 'jogo_direto':
      return 'jogo direto';
    case 'equilibrado':
      return 'modelo equilibrado';
  }
}

function mentalityLabel(mentality: Mentality): string {
  switch (mentality) {
    case 'ofensiva':
      return 'ofensiva';
    case 'defensiva':
      return 'cautelosa';
    case 'equilibrada':
      return 'equilibrada';
  }
}

function pressingLabel(pressing: Pressing): string {
  switch (pressing) {
    case 'alto':
      return 'pressão alta constante';
    case 'baixo':
      return 'marcação em bloco recuado';
    case 'medio':
      return 'pressão coordenada no meio-campo';
  }
}

function defensiveLineLabel(line: DefensiveLine): string {
  switch (line) {
    case 'alta':
      return 'adiantada';
    case 'baixa':
      return 'protegida perto da área';
    case 'media':
      return 'intermediária';
  }
}

function widthLabel(width: FieldWidth): string {
  switch (width) {
    case 'aberta':
      return 'amplitude aberta';
    case 'fechada':
      return 'compactação por dentro';
    case 'normal':
      return 'largura balanceada';
  }
}

export function buildTacticsIdentityStory(club: Club): TacticsIdentityStory {
  const width: FieldWidth = club.width ?? 'normal';
  const clubShort = sanitizeNarrative(club.shortName || club.name);

  let title = 'Estrutura Equilibrada';
  let styleGoal = 'alternar controle do meio-campo com chegadas coordenadas ao ataque';
  let strength = 'Boa distribuição entre os setores, mantendo equilíbrio com e sem a bola.';
  let vulnerability =
    'Contra propostas extremas, pode precisar de ajustes finos no intervalo para impor seu ritmo.';

  switch (club.tacticalStyle) {
    case 'posse':
      title =
        club.mentality === 'ofensiva'
          ? 'Posse Dominante e Envolvente'
          : 'Controle de Bola e Paciência';
      styleGoal = 'rodar a bola com calma até abrir brechas na linha defensiva rival';
      strength =
        'Dita o ritmo do jogo, cansa o adversário correndo atrás da bola e cria triangulações limpas no terço final.';
      vulnerability =
        'Perdas de bola na saída expõem a transição defensiva e podem gerar posse estéril contra blocos muito fechados.';
      break;
    case 'pressao_alta':
      title =
        club.mentality === 'ofensiva'
          ? 'Blitz Sufocante no Campo Rival'
          : 'Pressão Alta e Recuperação Rápida';
      styleGoal = 'morder a saída rival para roubar a bola já perto da área adversária';
      strength =
        'Força erros de construção do oponente e transforma desarmes altos em chances claras imediatas.';
      vulnerability =
        'Exige fôlego intenso até o fim e deixa espaço atrás da última linha se o rival quebrar a primeira pressão.';
      break;
    case 'contra-ataque':
      title =
        club.mentality === 'defensiva'
          ? 'Retranca Armada para o Bote'
          : 'Transição Veloz em Contra-Ataque';
      styleGoal = 'atrair o adversário para disparar em velocidade no espaço vazio';
      strength =
        'Extremamente letal quando recupera a bola, castigando equipes que sobem demais seus laterais.';
      vulnerability =
        'Sofre para propor o jogo quando enfrenta adversários fechados que entregam a posse de propósito.';
      break;
    case 'bloco_baixo':
      title = 'Bloco Compacto e Solidez Defensiva';
      styleGoal = 'fechar o funil central, proteger a grande área e vencer nos detalhes';
      strength =
        'Reduz drasticamente infiltrações centrais e frustra ataques que dependem de espaço entrelinhas.';
      vulnerability =
        'Chama o adversário para o próprio campo, aumentando o risco em chutes de fora da área e bolas paradas.';
      break;
    case 'pelas_laterais':
      title = 'Amplitude Máxima pelos Corredores';
      styleGoal = 'esticar a marcação adversária com ultrapassagens e cruzamentos constantes';
      strength =
        'Cria superioridade numérica pelos flancos e abastece a área com volume alto de chegadas laterais.';
      vulnerability =
        'Pode deixar o miolo do meio-campo mais espaçado e ceder contra-ataques nas costas dos laterais.';
      break;
    case 'jogo_direto':
      title = 'Verticalidade e Jogo Direto';
      styleGoal = 'saltar linhas rapidamente em busca da segunda bola e da finalização objetiva';
      strength =
        'Neutraliza pressão alta adversária e leva perigo constante nas bolas longas e disputas aéreas.';
      vulnerability =
        'Abre mão do controle da posse e perde eficiência se os atacantes ficarem isolados na briga pela primeira bola.';
      break;
    case 'equilibrado':
      title =
        club.mentality === 'ofensiva'
          ? 'Equilíbrio Propositivo'
          : club.mentality === 'defensiva'
            ? 'Pragmatismo Compacto'
            : 'Estrutura Equilibrada';
      styleGoal =
        club.mentality === 'ofensiva'
          ? 'empurrar o rival para trás sem desmontar a proteção defensiva'
          : club.mentality === 'defensiva'
            ? 'controlar espaços com segurança antes de acelerar o ataque'
            : 'adaptar o ritmo conforme o desenho da partida sem expor os setores';
      strength =
        club.mentality === 'ofensiva'
          ? 'Apoio constante dos homens de frente mantendo uma base organizada para sustentar a pressão.'
          : club.mentality === 'defensiva'
            ? 'Difícil de ser vazado em transições rápidas, mantendo linhas próximas o jogo inteiro.'
            : 'Versatilidade tática para responder bem tanto com a bola quanto em momentos de defesa organizada.';
      vulnerability =
        club.mentality === 'ofensiva'
          ? 'Subida simultânea dos corredores exige cobertura impecável dos volantes na recomposição.'
          : club.mentality === 'defensiva'
            ? 'Menor presença na área adversária pode reduzir o volume de gols contra defesas bem postadas.'
            : 'Sem uma arma extrema dominante, depende muito da qualidade individual para destravar jogos truncados.';
      break;
  }

  // Refine vulnerability with concrete line/pressing/width risks
  const extraVulnerabilityNotes: string[] = [];
  if (club.defensiveLine === 'alta' && club.tacticalStyle !== 'pressao_alta') {
    extraVulnerabilityNotes.push(
      'A linha alta pede zagueiros rápidos contra lançamentos nas costas.'
    );
  }
  if (club.pressing === 'alto' && club.tacticalStyle !== 'pressao_alta') {
    extraVulnerabilityNotes.push(
      'A marcação alta eleva o desgaste físico no terço final da partida.'
    );
  }
  if (width === 'aberta' && club.tacticalStyle !== 'pelas_laterais') {
    extraVulnerabilityNotes.push(
      'A amplitude aberta aumenta a distância entre os setores na perda de bola.'
    );
  } else if (width === 'fechada') {
    extraVulnerabilityNotes.push(
      'O bloco estreito sofre mais diante de inversões rápidas para as pontas.'
    );
  }

  const finalVulnerability =
    extraVulnerabilityNotes.length > 0
      ? `${vulnerability} ${extraVulnerabilityNotes[0]}`
      : vulnerability;

  const summary = `No ${club.formation}, o ${clubShort} adota mentalidade ${mentalityLabel(club.mentality)}, linha defensiva ${defensiveLineLabel(club.defensiveLine)}, ${pressingLabel(club.pressing)} e ${widthLabel(width)}, buscando ${styleGoal}.`;

  return {
    title: sanitizeNarrative(title),
    summary: sanitizeNarrative(summary),
    strength: sanitizeNarrative(strength),
    vulnerability: sanitizeNarrative(finalVulnerability),
  };
}

export function buildPostMatchStory(
  state: GameState,
  fixture: MatchFixture
): PostMatchStory {
  const userClub = getUserClub(state);
  const isHome = fixture.homeClubId === userClub.id;
  const opponentId = isHome ? fixture.awayClubId : fixture.homeClubId;
  const opponent = state.clubs.find((c) => c.id === opponentId);

  const userShort = sanitizeNarrative(userClub.shortName);
  const oppShort = sanitizeNarrative(opponent?.shortName ?? 'Adversário');
  const userGoals = isHome ? (fixture.homeGoals ?? 0) : (fixture.awayGoals ?? 0);
  const oppGoals = isHome ? (fixture.awayGoals ?? 0) : (fixture.homeGoals ?? 0);
  const margin = Math.abs(userGoals - oppGoals);

  const decidedOnPens = Boolean(
    fixture.decidedByPenalties &&
      fixture.penaltyHome !== null &&
      fixture.penaltyHome !== undefined &&
      fixture.penaltyAway !== null &&
      fixture.penaltyAway !== undefined
  );
  const penUser = decidedOnPens
    ? isHome
      ? fixture.penaltyHome!
      : fixture.penaltyAway!
    : null;
  const penOpp = decidedOnPens
    ? isHome
      ? fixture.penaltyAway!
      : fixture.penaltyHome!
    : null;

  let outcome: 'win' | 'draw' | 'loss' = 'draw';
  if (userGoals > oppGoals) {
    outcome = 'win';
  } else if (userGoals < oppGoals) {
    outcome = 'loss';
  } else if (decidedOnPens && penUser !== null && penOpp !== null) {
    outcome = penUser > penOpp ? 'win' : 'loss';
  }

  const tone: NarrativeTone =
    outcome === 'win' ? 'positive' : outcome === 'loss' ? 'danger' : 'warning';

  const isDerby = isRivalryPair(userClub, opponent);
  const venueLabel = isHome ? 'em casa' : 'fora de casa';
  const scoreLabel = `${userGoals} a ${oppGoals}`;

  let headline = '';
  if (outcome === 'win') {
    if (decidedOnPens && penUser !== null && penOpp !== null) {
      headline = `Haja coração: ${userShort} supera o ${oppShort} nos pênaltis (${penUser} a ${penOpp}) após ${scoreLabel}.`;
    } else if (margin >= 3) {
      headline = `Goleada de respeito: ${userShort} atropela o ${oppShort} por ${scoreLabel} ${venueLabel}.`;
    } else if (isDerby) {
      headline = `Clássico pintado de vitória: ${userShort} bate o ${oppShort} por ${scoreLabel} ${venueLabel}.`;
    } else if (fixture.stageLabel && /final/i.test(fixture.stageLabel)) {
      headline = `Triunfo decisivo: ${userShort} vence o ${oppShort} por ${scoreLabel} e faz história.`;
    } else {
      headline = `${userShort} vence o ${oppShort} por ${scoreLabel} ${venueLabel} e soma três pontos pesados.`;
    }
  } else if (outcome === 'loss') {
    if (decidedOnPens && penUser !== null && penOpp !== null) {
      headline = `Eliminação doída: ${userShort} cai nos pênaltis (${penUser} a ${penOpp}) para o ${oppShort} após ${scoreLabel}.`;
    } else if (margin >= 3) {
      headline = `Revés duro: ${userShort} sofre goleada por ${scoreLabel} diante do ${oppShort} ${venueLabel}.`;
    } else if (isDerby) {
      headline = `Derrota amarga no clássico: ${userShort} cai por ${scoreLabel} para o ${oppShort} ${venueLabel}.`;
    } else {
      headline = `${userShort} tropeça diante do ${oppShort} por ${scoreLabel} ${venueLabel}.`;
    }
  } else if (isDerby) {
    headline = `Clássico pegado termina em ${scoreLabel} entre ${userShort} e ${oppShort} ${venueLabel}.`;
  } else if (isHome) {
    headline = `${userShort} fica no ${scoreLabel} com o ${oppShort} em casa e deixa pontos pelo caminho.`;
  } else {
    headline = `${userShort} arranca empate por ${scoreLabel} fora de casa diante do ${oppShort}.`;
  }

  const standingsRows = computeStandings(
    state.clubs,
    state.fixtures,
    state.leagueId,
    state.competitions
  );
  const standings = buildStandingsNarrative(state, userClub, standingsRows);
  const recent = listRecentUserMatches(state, 5);
  const leagueShort = shortLeagueLabel(state.leagueName, state.leagueId);

  let winStreak = 0;
  let lossStreak = 0;
  let winlessStreak = 0;
  for (let i = recent.length - 1; i >= 0; i -= 1) {
    if (recent[i].result === 'V') winStreak += 1;
    else break;
  }
  for (let i = recent.length - 1; i >= 0; i -= 1) {
    if (recent[i].result === 'D') lossStreak += 1;
    else break;
  }
  for (let i = recent.length - 1; i >= 0; i -= 1) {
    if (recent[i].result !== 'V') winlessStreak += 1;
    else break;
  }

  const consequenceParts: string[] = [];

  if (outcome === 'win') {
    if (winStreak >= 3) {
      consequenceParts.push(
        `O time emenda ${winStreak} vitórias seguidas e ocupa o ${standings.rank}º lugar na ${leagueShort} (${standings.points} pts).`
      );
    } else {
      consequenceParts.push(
        `O resultado coloca o ${userShort} em ${standings.rank}º lugar na ${leagueShort} (${standings.points} pts, ${standings.zoneLabel.toLowerCase()}).`
      );
    }
    if (isDerby) {
      consequenceParts.push('Triunfo no clássico inflama a arquibancada e dá crédito extra ao comando.');
    } else if (state.boardConfidence < 50 || typeof state.ultimatumRemaining === 'number') {
      consequenceParts.push('A vitória dá respiro importante diante da cobrança da diretoria.');
    }
  } else if (outcome === 'loss') {
    if (lossStreak >= 3) {
      consequenceParts.push(
        `A ${lossStreak}ª derrota seguida liga o sinal de alerta com o clube em ${standings.rank}º na ${leagueShort}.`
      );
    } else {
      consequenceParts.push(
        `O tropeço deixa o ${userShort} em ${standings.rank}º na ${leagueShort} (${standings.points} pts, ${standings.zoneLabel.toLowerCase()}).`
      );
    }
    if (typeof state.ultimatumRemaining === 'number') {
      consequenceParts.push('O revés estreita ainda mais a margem dentro do ultimato da diretoria.');
    } else if (isDerby || state.boardConfidence < 50) {
      consequenceParts.push('A pressão nas arquibancadas e na diretoria sobe para a próxima rodada.');
    }
  } else {
    consequenceParts.push(
      `Com o ponto somado, o ${userShort} segue em ${standings.rank}º na ${leagueShort} (${standings.points} pts).`
    );
    if (winlessStreak >= 3) {
      consequenceParts.push(
        `Já são ${winlessStreak} jogos sem vencer, o que aumenta a cobrança por uma vitória na próxima rodada.`
      );
    } else if (!isHome) {
      consequenceParts.push('Ponto valorizado longe de casa mantém o grupo vivo na briga.');
    } else {
      consequenceParts.push('Empate como mandante pede ajuste de pontaria para não perder terreno.');
    }
  }

  if (fixture.stats?.manOfTheMatch) {
    consequenceParts.push(
      `Destaque da partida: ${sanitizeNarrative(fixture.stats.manOfTheMatch)}.`
    );
  }

  return {
    headline: sanitizeNarrative(headline),
    consequence: sanitizeNarrative(consequenceParts.join(' ')),
    tone,
  };
}
