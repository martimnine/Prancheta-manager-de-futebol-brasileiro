import { isPlaceholderNewsHeadline } from './careerNews';
import type {
  CoachSeasonRecord,
  FinanceEntry,
  GameState,
  NewsItem,
  SeasonAwardsReport,
  WorldMemoryCategory,
} from './types';

export type CareerArchiveCategory =
  | 'todos'
  | 'titulos'
  | 'premios'
  | 'transferencias'
  | 'lesoes'
  | 'recordes'
  | 'decisoes'
  | 'diretoria'
  | 'temporadas';

export type CareerArchiveEntryCategory = Exclude<CareerArchiveCategory, 'todos'>;

export type CareerArchiveSource =
  | 'coachHistory'
  | 'trophies'
  | 'seasonAwards'
  | 'awardsHistory'
  | 'worldMemory'
  | 'careerEventLog'
  | 'playerHistory'
  | 'historicalRecords'
  | 'clubHistory'
  | 'finances'
  | 'news';

export interface CareerArchiveEntry {
  id: string;
  season: number;
  day: number;
  category: CareerArchiveEntryCategory;
  title: string;
  detail: string;
  clubName?: string;
  source: CareerArchiveSource;
}

export interface CareerArchiveFilter {
  season?: number;
  category?: CareerArchiveCategory;
  query?: string;
}

export interface CareerArchiveSeasonGroup {
  season: number;
  entries: CareerArchiveEntry[];
}

export interface CareerArchiveResult {
  seasons: CareerArchiveSeasonGroup[];
  totalEntries: number;
  emptyExplanation: string | null;
}

export const CAREER_ARCHIVE_CATEGORY_LABELS: Record<CareerArchiveCategory, string> = {
  todos: 'Todos',
  titulos: 'Títulos',
  premios: 'Prêmios',
  transferencias: 'Transferências',
  lesoes: 'Lesões',
  recordes: 'Recordes',
  decisoes: 'Decisões',
  diretoria: 'Diretoria',
  temporadas: 'Temporadas',
};

const SOURCE_LABELS: Record<CareerArchiveSource, string> = {
  coachHistory: 'Histórico do Técnico',
  trophies: 'Galeria de Troféus',
  seasonAwards: 'Resumo de Prêmios',
  awardsHistory: 'Premiações da Temporada',
  worldMemory: 'Memória do Mundo',
  careerEventLog: 'Log da Carreira',
  playerHistory: 'Histórico de Atletas',
  historicalRecords: 'Quadro de Honra',
  clubHistory: 'Histórico do Clube',
  finances: 'Livro Financeiro',
  news: 'Noticiário',
};

const RELEVANT_FINANCE_CATEGORIES = new Set<FinanceEntry['category']>([
  'transferencia',
  'premiacao',
  'patrocinio',
  'obra',
  'divida',
  'transmissao',
]);

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function sanitizeSeason(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 1900) {
    return Math.trunc(value);
  }
  return fallback;
}

function sanitizeDay(value: unknown, fallback = 1): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 1) {
    return Math.trunc(value);
  }
  return fallback;
}

function formatBRLDeterministic(amount: number): string {
  if (!Number.isFinite(amount)) return 'R$ 0';
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  const digits = String(Math.abs(rounded));
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}R$ ${grouped}`;
}

function mapWorldMemoryCategory(kind: WorldMemoryCategory): CareerArchiveEntryCategory {
  switch (kind) {
    case 'title':
      return 'titulos';
    case 'promotion':
    case 'relegation':
    case 'standout_season':
      return 'temporadas';
    case 'record':
    case 'rivalry':
    case 'derby':
      return 'recordes';
    case 'big_sale':
    case 'transfer':
    case 'academy_graduate':
      return 'transferencias';
    case 'crisis':
    case 'manager_change':
      return 'diretoria';
    case 'key_decision':
    case 'promise':
    default:
      return 'decisoes';
  }
}

function worldMemoryTitle(kind: WorldMemoryCategory): string {
  switch (kind) {
    case 'title':
      return 'Título registrado';
    case 'promotion':
      return 'Acesso conquistado';
    case 'relegation':
      return 'Rebaixamento registrado';
    case 'rivalry':
      return 'Clássico marcante';
    case 'derby':
      return 'Dérbi histórico';
    case 'big_sale':
      return 'Grande venda';
    case 'record':
      return 'Recorde registrado';
    case 'crisis':
      return 'Momento de pressão';
    case 'manager_change':
      return 'Mudança no comando';
    case 'key_decision':
      return 'Decisão relevante';
    case 'academy_graduate':
      return 'Cria da base';
    case 'standout_season':
      return 'Destaque da temporada';
    case 'transfer':
      return 'Movimentação de mercado';
    case 'promise':
      return 'Promessa de vestiário';
    default:
      return 'Registro da memória do mundo';
  }
}

function mapEventLogCategory(type: string): CareerArchiveEntryCategory | null {
  switch (type) {
    case 'day_advanced':
    case 'migration_applied':
      return null;
    case 'transfer_completed':
    case 'youth_promoted':
      return 'transferencias';
    case 'contract_renewed':
    case 'facility_upgraded':
    case 'staff_hired':
    case 'finance_updated':
      return 'diretoria';
    case 'season_started':
    case 'match_simulated':
      return 'temporadas';
    case 'press_answered':
    case 'scene_resolved':
    case 'tactics_updated':
    case 'lineup_updated':
    case 'training_updated':
    case 'shortlist_updated':
    case 'command_executed':
    default:
      return 'decisoes';
  }
}

function eventLogTitle(type: string): string {
  switch (type) {
    case 'transfer_completed':
      return 'Transferência concluída';
    case 'youth_promoted':
      return 'Promoção da base';
    case 'contract_renewed':
      return 'Renovação contratual';
    case 'facility_upgraded':
      return 'Melhoria estrutural';
    case 'staff_hired':
      return 'Contratação na comissão técnica';
    case 'finance_updated':
      return 'Operação financeira';
    case 'season_started':
      return 'Abertura de temporada';
    case 'match_simulated':
      return 'Partida disputada';
    case 'press_answered':
      return 'Coletiva de imprensa';
    case 'scene_resolved':
      return 'Decisão de cena';
    case 'tactics_updated':
      return 'Ajuste tático';
    case 'lineup_updated':
      return 'Ajuste de escalação';
    case 'training_updated':
      return 'Planejamento de treino';
    case 'shortlist_updated':
      return 'Lista de observação atualizada';
    default:
      return 'Registro de comando';
  }
}

function mapFinanceCategory(category: FinanceEntry['category']): CareerArchiveEntryCategory | null {
  if (!RELEVANT_FINANCE_CATEGORIES.has(category)) return null;
  if (category === 'transferencia') return 'transferencias';
  if (category === 'premiacao') return 'premios';
  return 'diretoria';
}

function mapNewsCategory(item: NewsItem): CareerArchiveEntryCategory | null {
  if (item.category === 'lesoes') return 'lesoes';
  if (item.category === 'diretoria') return 'diretoria';
  const normalized = normalizeSearchText(`${item.title ?? ''} ${item.body ?? ''}`);
  if (normalized.includes('patrocin')) return 'diretoria';
  return null;
}

function formatCoachSeasonDetail(record: CoachSeasonRecord): string {
  const parts: string[] = [
    `${record.competitionName}: ${record.points} pts (${record.won}V ${record.drawn}E ${record.lost}D)`,
  ];
  if (record.formationUsed?.trim()) {
    parts.push(`formação ${record.formationUsed}`);
  }
  const tags: string[] = [];
  if (record.promoted) tags.push('Acesso');
  if (record.relegated) tags.push('Rebaixamento');
  if (record.midSeasonExit) tags.push('Saída no meio da temporada');
  if (Array.isArray(record.titles) && record.titles.length > 0) {
    tags.push(`Títulos: ${record.titles.join(', ')}`);
  }
  if (Array.isArray(record.objectivesSummary) && record.objectivesSummary.length > 0) {
    const fulfilled = record.objectivesSummary.filter((o) => o.status === 'cumprido').length;
    tags.push(`Metas: ${fulfilled}/${record.objectivesSummary.length} cumprida(s)`);
  }
  if (tags.length > 0) {
    parts.push(tags.join(' · '));
  }
  return parts.join(' — ');
}

function formatAwardsReportDetail(report: SeasonAwardsReport): string | null {
  const highlights: string[] = [];
  if (report.bestInWorld?.winner?.name) {
    highlights.push(
      `Melhor do Mundo: ${report.bestInWorld.winner.name} (${report.bestInWorld.winner.clubName})`
    );
  }
  if (report.bestInLeague?.winner?.name) {
    highlights.push(
      `Craque da Liga: ${report.bestInLeague.winner.name} (${report.bestInLeague.winner.clubName})`
    );
  }
  if (report.bestYoungPlayer?.winner?.name) {
    highlights.push(
      `Revelação: ${report.bestYoungPlayer.winner.name} (${report.bestYoungPlayer.winner.clubName})`
    );
  }
  if (report.topScorer?.winner?.name) {
    highlights.push(
      `Artilheiro: ${report.topScorer.winner.name} (${report.topScorer.winner.statsSummary || report.topScorer.winner.clubName})`
    );
  }
  if (report.topAssister?.winner?.name) {
    highlights.push(
      `Garçom: ${report.topAssister.winner.name} (${report.topAssister.winner.statsSummary || report.topAssister.winner.clubName})`
    );
  }
  if (report.bestCoach?.winner?.name) {
    highlights.push(
      `Melhor Técnico: ${report.bestCoach.winner.name} (${report.bestCoach.winner.clubName})`
    );
  }
  if (report.goalOfTheYear?.playerName) {
    highlights.push(
      `Gol do Ano: ${report.goalOfTheYear.playerName} (${report.goalOfTheYear.clubName}, ${report.goalOfTheYear.minute}')`
    );
  }
  return highlights.length > 0 ? highlights.join(' | ') : null;
}

function extractAllEntries(state: GameState): CareerArchiveEntry[] {
  const currentSeason = sanitizeSeason(state?.seasonYear, 2026);
  const currentDay = sanitizeDay(state?.currentDay, 1);
  const clubs = Array.isArray(state?.clubs) ? state.clubs : [];
  const clubMap = new Map(clubs.map((c) => [c.id, c]));
  const userClub = clubMap.get(state?.userClubId);
  const userClubName = userClub?.name;

  const entries: CareerArchiveEntry[] = [];
  const seenIds = new Set<string>();
  const seenContentKeys = new Set<string>();

  const pushEntry = (entry: CareerArchiveEntry) => {
    const title = entry.title.trim();
    const detail = entry.detail.trim();
    if (!title || !detail) return;
    if (seenIds.has(entry.id)) return;
    const contentKey = [
      entry.season,
      entry.day,
      entry.category,
      normalizeSearchText(title),
      normalizeSearchText(detail),
    ].join('|');
    if (seenContentKeys.has(contentKey)) return;
    seenIds.add(entry.id);
    seenContentKeys.add(contentKey);
    entries.push({
      ...entry,
      title,
      detail,
      ...(entry.clubName?.trim() ? { clubName: entry.clubName.trim() } : {}),
    });
  };

  // 1. Coach seasons & decisions (coachHistory)
  const coachSeasons = Array.isArray(state?.coachHistory?.seasons)
    ? state.coachHistory.seasons
    : [];
  coachSeasons.forEach((s, idx) => {
    if (!s || typeof s !== 'object') return;
    const season = sanitizeSeason(s.season, currentSeason);
    const day = season === currentSeason ? currentDay : 365;
    pushEntry({
      id: `arch-season-${season}-${s.clubId || 'club'}-${idx}`,
      season,
      day,
      category: 'temporadas',
      title: `Temporada ${season} — ${s.clubName || 'Clube'} (${s.position}º lugar)`,
      detail: formatCoachSeasonDetail(s),
      clubName: s.clubName,
      source: 'coachHistory',
    });
  });

  const coachDecisions = Array.isArray(state?.coachHistory?.decisionsLog)
    ? state.coachHistory.decisionsLog
    : [];
  coachDecisions.forEach((dec, idx) => {
    if (!dec || typeof dec.summary !== 'string' || !dec.summary.trim()) return;
    const season = sanitizeSeason(dec.season, currentSeason);
    const day = sanitizeDay(dec.day, 1);
    pushEntry({
      id: `arch-coach-dec-${season}-${day}-${idx}`,
      season,
      day,
      category: 'decisoes',
      title: 'Decisão da carreira',
      detail: dec.summary.trim(),
      clubName: userClubName,
      source: 'coachHistory',
    });
  });

  // 2. Trophies
  const trophies = Array.isArray(state?.trophies) ? state.trophies : [];
  trophies.forEach((trophy, idx) => {
    if (!trophy || typeof trophy !== 'object') return;
    const title = String(trophy.title ?? '').trim();
    const competition = String(trophy.competition ?? '').trim();
    const clubName = String(trophy.clubName ?? '').trim();
    if (!title && !competition) return;
    const season = sanitizeSeason(trophy.year, currentSeason);
    pushEntry({
      id: `arch-trophy-${trophy.id || `${season}-${idx}`}`,
      season,
      day: season === currentSeason ? currentDay : 360,
      category: 'titulos',
      title: title || competition,
      detail: `Conquista de ${competition || title}${clubName ? ` pelo ${clubName}` : ''} na temporada ${season}.`,
      clubName: clubName || undefined,
      source: 'trophies',
    });
  });

  // 3. Current season awards summary (seasonAwards)
  const seasonAwards = state?.seasonAwards;
  if (seasonAwards && typeof seasonAwards === 'object') {
    const parts: string[] = [];
    if (seasonAwards.statusBanner?.trim()) parts.push(seasonAwards.statusBanner.trim());
    if (seasonAwards.championClubName?.trim()) {
      parts.push(`Campeão: ${seasonAwards.championClubName.trim()}`);
    }
    if (seasonAwards.topScorerName?.trim()) {
      parts.push(`Artilheiro: ${seasonAwards.topScorerName.trim()} (${seasonAwards.topScorerGoals ?? 0} gols)`);
    }
    if (seasonAwards.topAssistName?.trim()) {
      parts.push(`Assistências: ${seasonAwards.topAssistName.trim()} (${seasonAwards.topAssistCount ?? 0})`);
    }
    if (seasonAwards.revelationName?.trim()) {
      const revClub = seasonAwards.revelationClub?.trim() ? ` — ${seasonAwards.revelationClub.trim()}` : '';
      parts.push(`Revelação: ${seasonAwards.revelationName.trim()}${revClub}`);
    }
    if (typeof seasonAwards.prizeMoney === 'number' && Number.isFinite(seasonAwards.prizeMoney) && seasonAwards.prizeMoney > 0) {
      parts.push(`Premiação: ${formatBRLDeterministic(seasonAwards.prizeMoney)}`);
    }
    if (parts.length > 0) {
      pushEntry({
        id: `arch-season-awards-${currentSeason}`,
        season: currentSeason,
        day: currentDay,
        category: 'premios',
        title: `Resumo de Prêmios ${currentSeason}`,
        detail: parts.join(' | '),
        clubName: userClubName,
        source: 'seasonAwards',
      });
    }
  }

  // 4. Historical Gala Awards (awardsHistory)
  const awardsHistory = Array.isArray(state?.awardsHistory) ? state.awardsHistory : [];
  awardsHistory.forEach((report, idx) => {
    if (!report || typeof report !== 'object') return;
    const detail = formatAwardsReportDetail(report);
    if (!detail) return;
    const season = sanitizeSeason(report.seasonYear, currentSeason);
    const day = sanitizeDay(report.generatedDay, 360);
    pushEntry({
      id: `arch-awards-report-${season}-${idx}`,
      season,
      day,
      category: 'premios',
      title: `Premiação Oficial da Temporada ${season}`,
      detail,
      clubName: report.bestInLeague?.winner?.clubName || userClubName,
      source: 'awardsHistory',
    });
  });

  // 5. World Memory
  const worldMemory = Array.isArray(state?.worldMemory) ? state.worldMemory : [];
  worldMemory.forEach((mem, idx) => {
    if (!mem || typeof mem.summary !== 'string' || !mem.summary.trim()) return;
    const season = sanitizeSeason(mem.season, currentSeason);
    const day = sanitizeDay(mem.day, 1);
    const clubName = mem.clubId ? clubMap.get(mem.clubId)?.name : undefined;
    pushEntry({
      id: `arch-mem-${mem.id || `${season}-${day}-${idx}`}`,
      season,
      day,
      category: mapWorldMemoryCategory(mem.kind),
      title: worldMemoryTitle(mem.kind),
      detail: mem.summary.trim(),
      clubName,
      source: 'worldMemory',
    });
  });

  // 6. Career Event Log (entries + archivedSummaries)
  const eventLogEntries = Array.isArray(state?.careerEventLog?.entries)
    ? state.careerEventLog.entries
    : [];
  eventLogEntries.forEach((evt, idx) => {
    if (!evt || typeof evt.consequence !== 'string' || !evt.consequence.trim()) return;
    const category = mapEventLogCategory(evt.type);
    if (!category) return;
    const season = sanitizeSeason(evt.season, currentSeason);
    const day = sanitizeDay(evt.day, 1);
    const clubName = clubMap.get(evt.entityId)?.name ?? userClubName;
    pushEntry({
      id: `arch-evt-${evt.id || `${season}-${day}-${idx}`}`,
      season,
      day,
      category,
      title: eventLogTitle(evt.type),
      detail: evt.consequence.trim(),
      clubName,
      source: 'careerEventLog',
    });
  });

  const archivedSummaries = Array.isArray(state?.careerEventLog?.archivedSummaries)
    ? state.careerEventLog.archivedSummaries
    : [];
  archivedSummaries.forEach((summary, idx) => {
    if (!summary || !Array.isArray(summary.highlights) || summary.highlights.length === 0) return;
    const season = sanitizeSeason(summary.season, currentSeason);
    const day = sanitizeDay(summary.lastDay, 365);
    pushEntry({
      id: `arch-evt-summary-${season}-${idx}`,
      season,
      day,
      category: 'temporadas',
      title: `Resumo Compactado de Eventos (${season})`,
      detail: `${summary.totalEvents} evento(s) registrados (D${sanitizeDay(summary.firstDay, 1)}–D${day}): ${summary.highlights.join(' · ')}`,
      clubName: userClubName,
      source: 'careerEventLog',
    });
  });

  // 7. Player History (transfers & injuries)
  const playerHistoryMap =
    state?.playerHistory && typeof state.playerHistory === 'object' ? state.playerHistory : {};
  Object.keys(playerHistoryMap)
    .sort()
    .forEach((playerId) => {
      const record = playerHistoryMap[playerId];
      if (!record || typeof record !== 'object') return;
      const playerName = String(record.playerName ?? '').trim() || playerId;

      if (Array.isArray(record.transfers)) {
        record.transfers.forEach((tr, idx) => {
          if (!tr || typeof tr !== 'object') return;
          const season = sanitizeSeason(tr.season, currentSeason);
          const day = sanitizeDay(tr.day, 1);
          const fromClub = String(tr.fromClub ?? '').trim() || 'Origem não informada';
          const toClub = String(tr.toClub ?? '').trim() || 'Destino não informado';
          const feeText =
            typeof tr.fee === 'number' && Number.isFinite(tr.fee) && tr.fee > 0
              ? ` por ${formatBRLDeterministic(tr.fee)}`
              : '';
          const kindLabel =
            tr.kind === 'loan'
              ? 'Empréstimo'
              : tr.kind === 'free'
                ? 'Transferência livre'
                : tr.kind === 'academy'
                  ? 'Promoção da base'
                  : 'Transferência';
          pushEntry({
            id: `arch-ph-tr-${playerId}-${season}-${day}-${idx}`,
            season,
            day,
            category: 'transferencias',
            title: `${kindLabel}: ${playerName}`,
            detail: `${playerName} passou de ${fromClub} para ${toClub}${feeText}.`,
            clubName: toClub !== 'Agente Livre' ? toClub : fromClub,
            source: 'playerHistory',
          });
        });
      }

      if (Array.isArray(record.injuries)) {
        record.injuries.forEach((inj, idx) => {
          if (!inj || typeof inj !== 'object') return;
          const season = sanitizeSeason(inj.season, currentSeason);
          const day = sanitizeDay(inj.day, 1);
          const type = String(inj.type ?? '').trim() || 'Lesão';
          const days =
            typeof inj.days === 'number' && Number.isFinite(inj.days) && inj.days >= 0
              ? Math.trunc(inj.days)
              : 0;
          pushEntry({
            id: `arch-ph-inj-${playerId}-${season}-${day}-${idx}`,
            season,
            day,
            category: 'lesoes',
            title: `Lesão de ${playerName}`,
            detail: `${playerName} sofreu ${type}${days > 0 ? ` (${days} dia(s) de recuperação)` : ''}.`,
            clubName: userClubName,
            source: 'playerHistory',
          });
        });
      }
    });

  // 8. Historical Records (hall of champions & top scorers)
  const historicalRecords = Array.isArray(state?.historicalRecords)
    ? state.historicalRecords
    : [];
  historicalRecords.forEach((rec, idx) => {
    if (!rec || typeof rec !== 'object') return;
    const compName = String(rec.competitionName ?? '').trim();
    const winner = String(rec.winnerClubName ?? '').trim();
    if (!compName || !winner) return;
    const season = sanitizeSeason(rec.season, currentSeason);
    const details: string[] = [`Campeão: ${winner}`];
    if (rec.runnerUpClubName?.trim()) details.push(`Vice: ${rec.runnerUpClubName.trim()}`);
    if (rec.topScorerName?.trim()) {
      const goals = typeof rec.topScorerGoals === 'number' && Number.isFinite(rec.topScorerGoals)
        ? ` (${rec.topScorerGoals} gols)`
        : '';
      details.push(`Artilheiro: ${rec.topScorerName.trim()}${goals}`);
    }
    if (rec.notes?.trim()) details.push(rec.notes.trim());
    pushEntry({
      id: `arch-hist-${rec.id || `${season}-${idx}`}`,
      season,
      day: season === currentSeason ? currentDay : 362,
      category: 'recordes',
      title: `Quadro de Honra: ${compName} (${season})`,
      detail: details.join(' | '),
      clubName: winner,
      source: 'historicalRecords',
    });
  });

  // 9. Club History Records for managed clubs (best win, worst loss, points record)
  const clubHistoryMap =
    state?.clubHistory && typeof state.clubHistory === 'object' ? state.clubHistory : {};
  const managedClubIds = new Set<string>();
  if (state?.userClubId) managedClubIds.add(state.userClubId);
  for (const cs of coachSeasons) {
    if (cs?.clubId) managedClubIds.add(cs.clubId);
  }
  [...managedClubIds].sort().forEach((clubId) => {
    const ch = clubHistoryMap[clubId];
    if (!ch || typeof ch !== 'object') return;
    const cName = ch.clubName || clubMap.get(clubId)?.name || clubId;
    if (ch.bestWin?.label) {
      const season = sanitizeSeason(ch.bestWin.season, currentSeason);
      pushEntry({
        id: `arch-ch-bestwin-${clubId}-${season}`,
        season,
        day: season === currentSeason ? currentDay : 360,
        category: 'recordes',
        title: `Maior vitória registrada — ${cName}`,
        detail: `${ch.bestWin.label} (diferença de ${ch.bestWin.margin} gol(s)) na temporada ${season}.`,
        clubName: cName,
        source: 'clubHistory',
      });
    }
    if (ch.pointsRecord?.points && ch.pointsRecord.competitionName) {
      const season = sanitizeSeason(ch.pointsRecord.season, currentSeason);
      pushEntry({
        id: `arch-ch-ptsrec-${clubId}-${season}`,
        season,
        day: season === currentSeason ? currentDay : 361,
        category: 'recordes',
        title: `Recorde de pontuação — ${cName}`,
        detail: `${ch.pointsRecord.points} pontos na ${ch.pointsRecord.competitionName} (${season}).`,
        clubName: cName,
        source: 'clubHistory',
      });
    }
  });

  // 10. Relevant Finances (current season ledger)
  const finances = Array.isArray(state?.finances) ? state.finances : [];
  finances.forEach((fin, idx) => {
    if (!fin || typeof fin !== 'object') return;
    const category = mapFinanceCategory(fin.category);
    if (!category) return;
    const label = String(fin.label ?? '').trim();
    if (!label) return;
    const day = sanitizeDay(fin.day, 1);
    const amountText = formatBRLDeterministic(fin.amount);
    const finClubName = fin.clubId ? clubMap.get(fin.clubId)?.name ?? userClubName : userClubName;
    const balanceNote =
      typeof fin.balanceAfter === 'number' && Number.isFinite(fin.balanceAfter)
        ? ` · Saldo após operação: ${formatBRLDeterministic(fin.balanceAfter)}`
        : '';
    pushEntry({
      id: `arch-fin-${fin.id || `${currentSeason}-${day}-${idx}`}`,
      season: currentSeason,
      day,
      category,
      title: label,
      detail: `Lançamento (${fin.category}): ${amountText}${balanceNote}.`,
      clubName: finClubName,
      source: 'finances',
    });
  });

  // 11. Relevant News (diretoria, patrocínio, lesões)
  const news = Array.isArray(state?.news) ? state.news : [];
  news.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const title = String(item.title ?? '').trim();
    const body = String(item.body ?? '').trim();
    if (!title || !body) return;
    if (isPlaceholderNewsHeadline(title, body)) return;
    const category = mapNewsCategory(item);
    if (!category) return;
    const day = sanitizeDay(item.day, 1);
    pushEntry({
      id: `arch-news-${item.id || `${currentSeason}-${day}-${idx}`}`,
      season: currentSeason,
      day,
      category,
      title,
      detail: body,
      clubName: userClubName,
      source: 'news',
    });
  });

  return entries;
}

function buildEmptyExplanation(
  totalUnfiltered: number,
  filter?: CareerArchiveFilter
): string {
  if (totalUnfiltered === 0) {
    return 'Nenhum marco histórico foi registrado ainda nesta carreira. Avance dias, dispute partidas, conclua negociações e feche temporadas para preencher o Arquivo da Carreira com fatos reais.';
  }

  const activeParts: string[] = [];
  if (typeof filter?.season === 'number' && Number.isFinite(filter.season)) {
    activeParts.push(`temporada ${Math.trunc(filter.season)}`);
  }
  if (filter?.category && filter.category !== 'todos') {
    activeParts.push(`categoria "${CAREER_ARCHIVE_CATEGORY_LABELS[filter.category] ?? filter.category}"`);
  }
  if (filter?.query?.trim()) {
    activeParts.push(`busca "${filter.query.trim()}"`);
  }

  if (activeParts.length === 0) {
    return 'Nenhum registro histórico disponível para exibição no momento.';
  }

  return `Nenhum registro encontrado para ${activeParts.join(', ')}. Há ${totalUnfiltered} fato(s) reais no arquivo em outros filtros ou temporadas.`;
}

export function buildCareerArchive(
  state: GameState,
  filter?: CareerArchiveFilter
): CareerArchiveResult {
  const allEntries = extractAllEntries(state);
  const seasonFilter =
    typeof filter?.season === 'number' && Number.isFinite(filter.season)
      ? Math.trunc(filter.season)
      : undefined;
  const categoryFilter =
    filter?.category && filter.category !== 'todos' ? filter.category : undefined;
  const normalizedQuery = filter?.query ? normalizeSearchText(filter.query) : '';

  const filtered = allEntries.filter((entry) => {
    if (seasonFilter !== undefined && entry.season !== seasonFilter) return false;
    if (categoryFilter !== undefined && entry.category !== categoryFilter) return false;
    if (normalizedQuery) {
      const haystack = normalizeSearchText(
        [
          entry.title,
          entry.detail,
          entry.clubName ?? '',
          CAREER_ARCHIVE_CATEGORY_LABELS[entry.category],
          entry.category,
          SOURCE_LABELS[entry.source],
          String(entry.season),
        ].join(' ')
      );
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const bySeason = new Map<number, CareerArchiveEntry[]>();
  for (const entry of filtered) {
    const bucket = bySeason.get(entry.season);
    if (bucket) {
      bucket.push(entry);
    } else {
      bySeason.set(entry.season, [entry]);
    }
  }

  const seasons: CareerArchiveSeasonGroup[] = [...bySeason.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([season, list]) => ({
      season,
      entries: list.sort(
        (a, b) =>
          b.day - a.day ||
          a.category.localeCompare(b.category) ||
          a.id.localeCompare(b.id)
      ),
    }));

  const totalEntries = filtered.length;
  const emptyExplanation =
    totalEntries === 0 ? buildEmptyExplanation(allEntries.length, filter) : null;

  return {
    seasons,
    totalEntries,
    emptyExplanation,
  };
}

export function exportCareerArchiveToText(state: GameState): string {
  const archive = buildCareerArchive(state);
  const clubs = Array.isArray(state?.clubs) ? state.clubs : [];
  const userClub = clubs.find((c) => c.id === state?.userClubId);
  const coachName = state?.coach?.name?.trim() || 'Técnico';
  const clubLabel = userClub?.name?.trim() || 'Clube não identificado';
  const leagueLabel = state?.leagueName?.trim() || state?.leagueId || 'Liga não informada';
  const seasonYear = sanitizeSeason(state?.seasonYear, 2026);
  const currentDay = sanitizeDay(state?.currentDay, 1);

  const lines: string[] = [
    '============================================================',
    'PRANCHETA — ARQUIVO DA CARREIRA',
    `Técnico: ${coachName}`,
    `Clube atual: ${clubLabel} (${leagueLabel})`,
    `Temporada atual: ${seasonYear} | Dia ${currentDay}`,
    `Total de registros reais: ${archive.totalEntries}`,
    '============================================================',
  ];

  if (archive.totalEntries === 0) {
    lines.push('');
    lines.push(archive.emptyExplanation ?? 'Nenhum registro histórico encontrado.');
    return lines.join('\n');
  }

  for (const group of archive.seasons) {
    lines.push('');
    lines.push(`--- TEMPORADA ${group.season} (${group.entries.length} registro(s)) ---`);
    for (const entry of group.entries) {
      const catLabel = CAREER_ARCHIVE_CATEGORY_LABELS[entry.category];
      const srcLabel = SOURCE_LABELS[entry.source];
      lines.push(`[Dia ${entry.day}] [${catLabel}] ${entry.title}`);
      lines.push(`  ${entry.detail}`);
      const metaParts: string[] = [];
      if (entry.clubName) metaParts.push(`Clube: ${entry.clubName}`);
      metaParts.push(`Origem: ${srcLabel}`);
      lines.push(`  (${metaParts.join(' | ')})`);
    }
  }

  return lines.join('\n');
}
