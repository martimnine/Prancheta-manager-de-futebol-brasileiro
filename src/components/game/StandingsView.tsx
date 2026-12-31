import { Fragment, useMemo, useState } from 'react';
import { formatCompetitionPhaseCaption } from '../../game/competitionsEngine';
import { computeStandings } from '../../game/matchEngine';
import { getUserClub } from '../../game/simulationLoop';
import type { Club, CompetitionState, GameState } from '../../game/types';
import { POSITION_LABEL_PT, formatCareerDate } from '../../game/worldGenerator';
import { ClubCrest } from './ClubCrest';
import {
  AwardsLaurelIcon,
  MedalRibbonIcon,
  StarCrestIcon,
} from './PranchetaIcons';
import {
  CalendarCongestionTable,
  EnrichedStandingsAnalyticsPanel,
} from './StandingsAndCalendarTables';

interface StandingsViewProps {
  state: GameState;
}

function sanitizeUiText(value?: string | null): string {
  if (!value) return '';
  return value.replace(/\s*&\s*/g, ' e ');
}

function UserStarBadge() {
  return (
    <span
      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#10B981]/20 text-[#10B981]"
      title="Seu clube"
      aria-label="Seu clube"
    >
      <StarCrestIcon filled className="h-2.5 w-2.5" aria-hidden />
    </span>
  );
}

interface ZoneDividerSpec {
  label: string;
  accentColor: string;
  textColor: string;
}

interface RankZoneStyle {
  stripeColor: string;
  rankTextClass: string;
}

function getRankZoneStyle(
  rank: number,
  totalClubs: number,
  isState: boolean,
  isTwentyClubs: boolean
): RankZoneStyle {
  if (isState) {
    if (rank <= 2 && totalClubs > 2) {
      return { stripeColor: '#2EA043', rankTextClass: 'text-[#4ADE80]' };
    }
    return { stripeColor: 'transparent', rankTextClass: 'text-white/55' };
  }

  if (isTwentyClubs) {
    if (rank <= 4) {
      return { stripeColor: '#2EA043', rankTextClass: 'text-[#4ADE80]' };
    }
    if (rank <= 6) {
      return { stripeColor: '#6CC4F5', rankTextClass: 'text-[#6CC4F5]' };
    }
    if (rank <= 12) {
      return { stripeColor: '#E5B869', rankTextClass: 'text-[#E5B869]' };
    }
    if (rank >= 17) {
      return { stripeColor: '#EF4444', rankTextClass: 'text-[#F87171]' };
    }
    return { stripeColor: 'transparent', rankTextClass: 'text-white/55' };
  }

  if (rank <= 4 && totalClubs > 4) {
    return { stripeColor: '#2EA043', rankTextClass: 'text-[#4ADE80]' };
  }
  if (totalClubs >= 8 && rank > totalClubs - 2) {
    return { stripeColor: '#EF4444', rankTextClass: 'text-[#F87171]' };
  }
  return { stripeColor: 'transparent', rankTextClass: 'text-white/55' };
}

function getZoneDividerAfterRank(
  rank: number,
  totalClubs: number,
  isState: boolean,
  isTwentyClubs: boolean
): ZoneDividerSpec | null {
  if (isState) {
    if (rank === 2 && totalClubs > 2) {
      return {
        label: 'Final Estadual',
        accentColor: 'rgba(46, 160, 67, 0.55)',
        textColor: '#4ADE80',
      };
    }
    return null;
  }

  if (isTwentyClubs) {
    if (rank === 4) {
      return {
        label: 'G4 · Libertadores (Fase de Grupos)',
        accentColor: 'rgba(46, 160, 67, 0.55)',
        textColor: '#4ADE80',
      };
    }
    if (rank === 6) {
      return {
        label: 'Pré-Libertadores',
        accentColor: 'rgba(108, 196, 245, 0.52)',
        textColor: '#6CC4F5',
      };
    }
    if (rank === 12) {
      return {
        label: 'Sul-Americana',
        accentColor: 'rgba(229, 184, 105, 0.48)',
        textColor: '#E5B869',
      };
    }
    if (rank === 16) {
      return {
        label: 'Z4 · Zona de Rebaixamento',
        accentColor: 'rgba(239, 68, 68, 0.58)',
        textColor: '#F87171',
      };
    }
    return null;
  }

  if (rank === 4 && totalClubs > 4) {
    return {
      label: 'G4 · Acesso à Divisão Superior',
      accentColor: 'rgba(46, 160, 67, 0.55)',
      textColor: '#4ADE80',
    };
  }
  if (totalClubs >= 8 && rank === totalClubs - 2) {
    return {
      label: 'Z4 · Zona de Rebaixamento',
      accentColor: 'rgba(239, 68, 68, 0.58)',
      textColor: '#F87171',
    };
  }
  return null;
}

export function StandingsView({ state }: StandingsViewProps) {
  const userClub = getUserClub(state);

  const orderedCompetitions = useMemo(() => {
    const comps = state.competitions ?? [];
    const userState = comps.find(
      (c) => c.type === 'state' && c.clubIds.includes(userClub.id)
    );
    const leagues = comps
      .filter((c) => c.type === 'league')
      .sort((a, b) => (a.tier ?? 1) - (b.tier ?? 1));
    const cups = comps.filter((c) => c.type === 'cup');
    const otherStates = comps.filter(
      (c) => c.type === 'state' && c.id !== userState?.id
    );
    return [...leagues, ...cups, ...(userState ? [userState] : []), ...otherStates];
  }, [state.competitions, userClub.id]);

  const [selectedCompId, setSelectedCompId] = useState<string>(state.leagueId);
  const [viewMode, setViewMode] = useState<'classic' | 'analytics' | 'calendar'>('classic');
  const activeComp: CompetitionState | undefined =
    orderedCompetitions.find((c) => c.id === selectedCompId) ??
    orderedCompetitions.find((c) => c.id === state.leagueId) ??
    orderedCompetitions[0];

  const compId = activeComp?.id ?? state.leagueId;
  const isCup = activeComp?.type === 'cup';
  const isState = activeComp?.type === 'state';

  const standings = useMemo(
    () =>
      isCup
        ? []
        : computeStandings(state.clubs, state.fixtures, compId, state.competitions),
    [isCup, state.clubs, state.fixtures, compId, state.competitions]
  );

  const compFixtures = useMemo(
    () => state.fixtures.filter((f) => (f.competitionId ?? state.leagueId) === compId),
    [state.fixtures, state.leagueId, compId]
  );

  const clubMap = useMemo(() => new Map(state.clubs.map((c) => [c.id, c])), [state.clubs]);

  // Próximo adversário de cada clube na competição selecionada
  const nextOpponentByClub = useMemo(() => {
    const map = new Map<string, { opponent: Club; isHome: boolean }>();
    const unplayed = compFixtures
      .filter((f) => !f.played)
      .sort((a, b) => a.day - b.day || a.round - b.round);

    for (const fix of unplayed) {
      if (!map.has(fix.homeClubId)) {
        const opp = clubMap.get(fix.awayClubId);
        if (opp) map.set(fix.homeClubId, { opponent: opp, isHome: true });
      }
      if (!map.has(fix.awayClubId)) {
        const opp = clubMap.get(fix.homeClubId);
        if (opp) map.set(fix.awayClubId, { opponent: opp, isHome: false });
      }
    }
    return map;
  }, [compFixtures, clubMap]);

  const stateFinalFixture = useMemo(
    () => (isState ? compFixtures.find((f) => f.stageLabel === 'Final') ?? null : null),
    [isState, compFixtures]
  );

  const cupPhases = useMemo(() => {
    if (!isCup) return [];
    const grouped = new Map<string, typeof compFixtures>();
    for (const f of compFixtures) {
      const label = f.stageLabel ?? `Fase ${f.round}`;
      const list = grouped.get(label) ?? [];
      list.push(f);
      grouped.set(label, list);
    }
    return Array.from(grouped.entries());
  }, [isCup, compFixtures]);

  const isTwentyClubs = standings.length >= 18;
  const scopedClubIds = useMemo(
    () =>
      new Set(
        activeComp?.clubIds ??
          state.clubs.filter((c) => c.leagueId === state.leagueId).map((c) => c.id)
      ),
    [activeComp, state.clubs, state.leagueId]
  );

  const topScorers = useMemo(
    () =>
      state.clubs
        .filter((c) => scopedClubIds.size === 0 || scopedClubIds.has(c.id))
        .flatMap((c) => c.players.map((p) => ({ player: p, club: c })))
        .filter((item) => item.player.goals > 0 || item.player.assists > 0)
        .sort(
          (a, b) =>
            b.player.goals - a.player.goals ||
            b.player.assists - a.player.assists ||
            b.player.overall - a.player.overall
        )
        .slice(0, 10),
    [state.clubs, scopedClubIds]
  );

  const competitionTitle = sanitizeUiText(activeComp?.name ?? state.leagueName);
  const competitionShort = sanitizeUiText(activeComp?.shortName ?? state.leagueName);

  return (
    <div className="mx-auto max-w-[1120px] space-y-3.5 sm:space-y-5">
      {/* Sub-navegação horizontal editorial */}
      {orderedCompetitions.length > 1 && (
        <nav
          aria-label="Seletor de competições"
          className="no-scrollbar flex flex-nowrap items-center gap-x-4 overflow-x-auto border-b border-white/[0.10] bg-[#141816]/70 px-2.5 sm:gap-6 sm:px-3"
        >
          {orderedCompetitions.map((comp) => {
            const active = comp.id === compId;
            const isUserIn = comp.clubIds.includes(userClub.id);
            return (
              <button
                key={comp.id}
                type="button"
                onClick={() => setSelectedCompId(comp.id)}
                className={`focus-ring relative -mb-px inline-flex min-h-[40px] shrink-0 items-center gap-1.5 border-b-2 whitespace-nowrap py-2 text-[11px] uppercase tracking-[0.1em] transition-colors sm:min-h-[38px] sm:text-xs ${
                  active
                    ? 'border-[#E5B869] font-bold text-white'
                    : 'border-transparent font-semibold text-[#8B948E] hover:text-white/85'
                }`}
              >
                <span>{sanitizeUiText(comp.shortName ?? comp.name)}</span>
                {isUserIn && (
                  <span
                    className={`h-1.5 w-1.5 rounded-[1px] ${
                      active ? 'bg-[#2EA043]' : 'bg-[#2EA043]/55'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>
      )}

      {/* Modo de Visualização: Clássica / Analítica (xG e Valor) / Rodízio */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Modo de exibição da classificação"
          className="inline-flex flex-wrap rounded-[3px] border border-white/[0.08] bg-[#141816] p-1"
        >
          {(
            [
              ['classic', 'Classificação'],
              ['analytics', 'Análise xG e Valor'],
              ['calendar', 'Congestionamento e Rodízio'],
            ] as const
          ).map(([id, label]) => {
            const active = viewMode === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setViewMode(id)}
                className={`focus-ring min-h-[34px] rounded-[2px] border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.08em] transition-colors ${
                  active
                    ? 'border-white/[0.10] border-l-[3px] border-l-[#E5B869] bg-[#1B201D] text-white'
                    : 'border-transparent text-[#8B948E] hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {viewMode === 'analytics' && (
        isCup ? (
          <section className="rounded-[4px] border border-white/[0.08] border-l-[3px] border-l-[#6CC4F5] bg-[#1B201D] p-4 text-xs text-[#C6D4E5]">
            A análise de pontos, xG e valor de elenco vale para campeonatos de pontos corridos. Escolha uma liga acima.
          </section>
        ) : (
          <EnrichedStandingsAnalyticsPanel
            state={state}
            competitionId={compId}
            competitionTitle={competitionTitle}
            userClubId={userClub.id}
          />
        )
      )}

      {viewMode === 'calendar' && (
        <CalendarCongestionTable state={state} userClubId={userClub.id} />
      )}

      {/* Painel Central */}
      {viewMode === 'classic' && (isCup ? (
        <section className="overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 border-t-[#E5B869] bg-[#1B201D]">
          <header className="flex items-center justify-between gap-3 border-b border-white/[0.08] bg-[#141816] px-3.5 py-3 sm:gap-4 sm:px-5 sm:py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] border border-[#E5B869]/35 bg-[#E5B869]/10">
                <MedalRibbonIcon className="h-4 w-4 text-[#E5B869]" aria-hidden />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B869]">
                  MATA-MATA OFICIAL
                </span>
                <h1 className="truncate font-display text-lg font-extrabold uppercase tracking-tight text-white">
                  {competitionTitle}
                </h1>
                <p className="truncate text-xs text-[#9EA6A0]">
                  {activeComp?.status === 'finished'
                    ? `Campeão: ${clubMap.get(activeComp.championClubId ?? '')?.name ?? 'Definido'}`
                    : `${sanitizeUiText(formatCompetitionPhaseCaption(activeComp, state.fixtures, state.currentDay))} · Jogo único com prorrogação e pênaltis`}
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#E5B869] bg-[#1B201D] px-2.5 py-1 text-xs font-bold uppercase tracking-wider tabular-nums text-[#E5B869]">
              {state.seasonYear}
            </span>
          </header>

          <div className="divide-y divide-white/[0.06] px-3.5 py-3 sm:px-5 sm:py-4">
            {cupPhases.map(([stage, matches]) => (
              <div key={stage} className="py-4 first:pt-1 last:pb-1">
                <div className="mb-3 flex items-center gap-3">
                  <span className="border-l-[3px] border-[#E5B869] pl-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B869]">
                    {sanitizeUiText(stage)}
                  </span>
                  <span className="text-[11px] tabular-nums text-[#8B948E]">
                    {matches.length} confronto{matches.length > 1 ? 's' : ''}
                  </span>
                  <div className="h-px flex-1 bg-white/[0.08]" />
                </div>

                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {matches.map((f) => {
                    const h = clubMap.get(f.homeClubId);
                    const a = clubMap.get(f.awayClubId);
                    const isUserMatch =
                      f.homeClubId === userClub.id || f.awayClubId === userClub.id;
                    return (
                      <div
                        key={f.id}
                        className={`flex items-center justify-between gap-3 rounded-[3px] border border-white/[0.07] px-3 py-2.5 text-xs ${
                          isUserMatch
                            ? 'border-l-[3px] border-l-[var(--club-primary,#2EA043)] bg-[color-mix(in_srgb,var(--club-primary,#2EA043)_14%,#141816)]'
                            : 'bg-[#141816]'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center gap-2">
                            {h && (
                              <ClubCrest
                                shortName={h.shortName}
                                colors={h.colors}
                                pattern={h.badgePattern}
                                tier={h.tier}
                                size="sm"
                              />
                            )}
                            <span
                              className={
                                f.homeClubId === userClub.id
                                  ? 'truncate font-bold text-white'
                                  : 'truncate text-white/80'
                              }
                            >
                              {h?.name ?? f.homeClubId}
                            </span>
                            {f.homeClubId === userClub.id && <UserStarBadge />}
                          </div>
                          <div className="flex items-center gap-2">
                            {a && (
                              <ClubCrest
                                shortName={a.shortName}
                                colors={a.colors}
                                pattern={a.badgePattern}
                                tier={a.tier}
                                size="sm"
                              />
                            )}
                            <span
                              className={
                                f.awayClubId === userClub.id
                                  ? 'truncate font-bold text-white'
                                  : 'truncate text-white/80'
                              }
                            >
                              {a?.name ?? f.awayClubId}
                            </span>
                            {f.awayClubId === userClub.id && <UserStarBadge />}
                          </div>
                        </div>

                        <div className="shrink-0 text-right tabular-nums">
                          {f.played ? (
                            <>
                              <div className="font-display text-lg font-bold tracking-wide text-white">
                                {f.homeGoals} – {f.awayGoals}
                              </div>
                              {f.decidedByPenalties && (
                                <div className="text-[11px] font-semibold text-[#E5B869]">
                                  Pên. {f.penaltyHome}×{f.penaltyAway}
                                </div>
                              )}
                              {!f.decidedByPenalties && f.extraTime && (
                                <div className="text-[11px] font-semibold text-[#6CC4F5]">
                                  Prorr.
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="text-[11px] text-[#8B948E]">
                              {formatCareerDate(f.day, state.seasonYear)}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <section className="overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 border-t-[var(--club-primary,#2EA043)] bg-[#1B201D]">
          {/* Cabeçalho Editorial da Tabela */}
          <header className="flex items-center justify-between gap-3 border-b border-white/[0.08] bg-[#141816] px-3.5 py-3 sm:gap-4 sm:px-5 sm:py-3.5">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] border border-[#E5B869]/35 bg-[#E5B869]/10 sm:h-9 sm:w-9">
                <AwardsLaurelIcon className="h-4 w-4 text-[#E5B869]" aria-hidden />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B869]">
                  {isState ? 'CAMPEONATO ESTADUAL' : 'BOLETIM OFICIAL · CLASSIFICAÇÃO'}
                </span>
                <h1 className="truncate font-display text-base font-extrabold uppercase tracking-tight text-white sm:text-lg">
                  {competitionTitle}
                </h1>
                {isState && activeComp?.status === 'finished' && (
                  <p className="text-xs text-[#4ADE80]">
                    Campeão: {clubMap.get(activeComp.championClubId ?? '')?.name ?? 'Definido'}
                  </p>
                )}
              </div>
            </div>
            <span className="shrink-0 rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#E5B869] bg-[#1B201D] px-2.5 py-1 text-xs font-bold uppercase tracking-wider tabular-nums text-[#E5B869]">
              {state.seasonYear}
            </span>
          </header>

          {stateFinalFixture && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] border-l-[3px] border-l-[#E5B869] bg-[#141816]/90 px-3.5 py-2.5 text-xs sm:px-5 sm:py-3">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B869]">
                Final Estadual · {formatCareerDate(stateFinalFixture.day, state.seasonYear)}
              </span>
              <div className="flex flex-wrap items-center gap-2 text-white">
                <span className="font-semibold">
                  {clubMap.get(stateFinalFixture.homeClubId)?.name}
                </span>
                <span className="rounded-[2px] bg-[#1B201D] px-2 py-0.5 font-display text-base font-bold tabular-nums text-[#E5B869]">
                  {stateFinalFixture.played
                    ? `${stateFinalFixture.homeGoals} × ${stateFinalFixture.awayGoals}`
                    : '×'}
                </span>
                <span className="font-semibold">
                  {clubMap.get(stateFinalFixture.awayClubId)?.name}
                </span>
                {stateFinalFixture.decidedByPenalties && (
                  <span className="text-[11px] font-semibold tabular-nums text-[#E5B869]">
                    (Pênaltis {stateFinalFixture.penaltyHome}×{stateFinalFixture.penaltyAway})
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Tabela Editorial de Classificação */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.10] bg-[#141816] text-[10px] font-bold uppercase tracking-[0.14em] text-[#9EA6A0]">
                  <th scope="col" className="w-9 py-2.5 pr-1 pl-2.5 text-center sm:w-12 sm:py-3 sm:pr-2 sm:pl-4">
                    Pos
                  </th>
                  <th scope="col" className="px-2 py-2.5 sm:px-3 sm:py-3">
                    Clube
                  </th>
                  <th scope="col" className="w-9 px-1.5 py-2.5 text-right sm:w-11 sm:px-2 sm:py-3">
                    J
                  </th>
                  <th scope="col" className="w-9 px-1.5 py-2.5 text-right sm:w-11 sm:px-2 sm:py-3">
                    V
                  </th>
                  <th scope="col" className="hidden w-11 px-2 py-3 text-right sm:table-cell">
                    E
                  </th>
                  <th scope="col" className="hidden w-11 px-2 py-3 text-right sm:table-cell">
                    D
                  </th>
                  <th scope="col" className="hidden w-11 px-2 py-3 text-right sm:table-cell">
                    GP
                  </th>
                  <th scope="col" className="hidden w-11 px-2 py-3 text-right sm:table-cell">
                    GC
                  </th>
                  <th scope="col" className="w-10 px-1.5 py-2.5 text-right sm:w-13 sm:px-2 sm:py-3">
                    SG
                  </th>
                  <th scope="col" className="w-11 py-2.5 pr-3 pl-1.5 text-right text-[#E5B869] sm:w-14 sm:px-3 sm:py-3">
                    Pts
                  </th>
                  <th scope="col" className="hidden px-3 py-3 text-right md:table-cell">
                    Forma
                  </th>
                  <th scope="col" className="hidden py-3 pr-5 pl-3 text-right sm:table-cell">
                    Próximo
                  </th>
                </tr>
              </thead>
              <tbody>
                {standings.map((row, idx) => {
                  const rank = idx + 1;
                  const isUser = row.clubId === userClub.id;
                  const nextMatch = nextOpponentByClub.get(row.clubId);
                  const zoneStyle = getRankZoneStyle(
                    rank,
                    standings.length,
                    isState,
                    isTwentyClubs
                  );
                  const divider = getZoneDividerAfterRank(
                    rank,
                    standings.length,
                    isState,
                    isTwentyClubs
                  );

                  return (
                    <Fragment key={row.clubId}>
                      <tr
                        className={`h-11 border-b border-white/[0.06] transition-colors ${
                          isUser
                            ? 'bg-[color-mix(in_srgb,var(--club-primary,#2EA043)_16%,#1B201D)] text-white'
                            : 'text-[#DCE2DD] hover:bg-white/[0.03]'
                        }`}
                      >
                        <td
                          className="py-2 pr-1 pl-2.5 text-center tabular-nums sm:py-2.5 sm:pr-2 sm:pl-4"
                          style={{
                            borderLeft: isUser
                              ? '4px solid var(--club-primary, #2EA043)'
                              : `3px solid ${zoneStyle.stripeColor}`,
                          }}
                        >
                          <span
                            className={`text-xs font-bold ${
                              zoneStyle.stripeColor !== 'transparent'
                                ? zoneStyle.rankTextClass
                                : isUser
                                  ? 'text-white'
                                  : 'text-[#9EA6A0]'
                            }`}
                          >
                            {rank}
                          </span>
                        </td>

                        <td className="max-w-[144px] px-2 py-2 sm:max-w-none sm:px-3 sm:py-2.5">
                          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                            <ClubCrest
                              shortName={row.shortName}
                              colors={row.colors}
                              pattern={row.badgePattern}
                              tier={row.tier}
                              size="sm"
                            />
                            <span
                              className={`truncate ${
                                isUser ? 'font-bold text-white' : 'font-medium text-[#E9EBE7]'
                              }`}
                            >
                              {row.clubName}
                            </span>
                            {isUser && <UserStarBadge />}
                          </div>
                        </td>

                        <td className="px-1.5 py-2 text-right tabular-nums text-[#9EA6A0] sm:px-2 sm:py-2.5">
                          {row.played}
                        </td>
                        <td className="px-1.5 py-2 text-right tabular-nums text-[#C6CEC8] sm:px-2 sm:py-2.5">
                          {row.won}
                        </td>
                        <td className="hidden px-2 py-2.5 text-right tabular-nums text-[#9EA6A0] sm:table-cell">
                          {row.drawn}
                        </td>
                        <td className="hidden px-2 py-2.5 text-right tabular-nums text-[#9EA6A0] sm:table-cell">
                          {row.lost}
                        </td>
                        <td className="hidden px-2 py-2.5 text-right tabular-nums text-[#8B948E] sm:table-cell">
                          {row.goalsFor}
                        </td>
                        <td className="hidden px-2 py-2.5 text-right tabular-nums text-[#8B948E] sm:table-cell">
                          {row.goalsAgainst}
                        </td>
                        <td
                          className={`px-1.5 py-2 text-right font-semibold tabular-nums sm:px-2 sm:py-2.5 ${
                            row.goalDiff > 0
                              ? 'text-[#4ADE80]'
                              : row.goalDiff < 0
                                ? 'text-[#F87171]'
                                : 'text-[#9EA6A0]'
                          }`}
                        >
                          {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                        </td>
                        <td className="py-2 pr-3 pl-1.5 text-right text-sm font-extrabold tabular-nums text-white sm:px-3 sm:py-2.5">
                          {row.points}
                        </td>

                        <td className="hidden px-3 py-2.5 text-right md:table-cell">
                          {row.recentForm.length === 0 ? (
                            <span className="text-white/30">—</span>
                          ) : (
                            <span className="inline-flex items-center justify-end gap-1 text-[11px] font-semibold">
                              {row.recentForm.slice(-5).map((res, rIdx) => (
                                <span
                                  key={rIdx}
                                  className="inline-block h-2 w-2 rounded-[1px]"
                                  title={
                                    res === 'V'
                                      ? 'Vitória'
                                      : res === 'D'
                                        ? 'Derrota'
                                        : 'Empate'
                                  }
                                  style={{
                                    backgroundColor:
                                      res === 'V'
                                        ? '#2EA043'
                                        : res === 'D'
                                          ? '#EF4444'
                                          : 'rgba(255, 255, 255, 0.30)',
                                  }}
                                />
                              ))}
                            </span>
                          )}
                        </td>

                        <td className="hidden py-2.5 pr-5 pl-3 text-right sm:table-cell">
                          {nextMatch ? (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <span className="text-xs font-semibold text-[#D8DDD9]">
                                {nextMatch.opponent.shortName}
                              </span>
                              <span className="rounded-[2px] border border-white/[0.08] bg-[#141816] px-1 py-0.5 text-[9px] font-bold uppercase text-[#8B948E]">
                                {nextMatch.isHome ? 'C' : 'F'}
                              </span>
                            </div>
                          ) : (
                            <span className="text-white/30">—</span>
                          )}
                        </td>
                      </tr>

                      {/* Faixa editorial divisória de zona */}
                      {divider && (
                        <tr aria-hidden="true" className="bg-[#141816]/85">
                          <td colSpan={12} className="px-3 py-0 sm:px-5">
                            <div className="flex items-center gap-3 py-1.5">
                              <div
                                className="h-[1.5px] flex-1"
                                style={{ backgroundColor: divider.accentColor }}
                              />
                              <span
                                className="text-[10px] font-bold uppercase tracking-[0.14em]"
                                style={{ color: divider.textColor }}
                              >
                                {divider.label}
                              </span>
                              <div
                                className="h-[1.5px] flex-1"
                                style={{ backgroundColor: divider.accentColor }}
                              />
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Legenda editorial das faixas */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/[0.08] bg-[#141816] px-3.5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#9EA6A0] sm:px-5">
            {isState ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-1 bg-[#2EA043]" aria-hidden="true" />
                <span className="text-[#4ADE80]">G2 · Final Estadual</span>
              </span>
            ) : isTwentyClubs ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-1 bg-[#2EA043]" aria-hidden="true" />
                  <span className="text-[#4ADE80]">G4 · Libertadores</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-1 bg-[#6CC4F5]" aria-hidden="true" />
                  <span className="text-[#6CC4F5]">G5–G6 · Pré-Lib</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-1 bg-[#E5B869]" aria-hidden="true" />
                  <span className="text-[#E5B869]">7º–12º · Sul-Americana</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-1 bg-[#EF4444]" aria-hidden="true" />
                  <span className="text-[#F87171]">Z4 · Rebaixamento</span>
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-1 bg-[#2EA043]" aria-hidden="true" />
                  <span className="text-[#4ADE80]">G4 · Acesso</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-1 bg-[#EF4444]" aria-hidden="true" />
                  <span className="text-[#F87171]">Zona de Rebaixamento</span>
                </span>
              </>
            )}
          </div>
        </section>
      ))}

      {/* Artilharia da Competição no padrão Editorial */}
      <section className="overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 border-t-[#6CC4F5] bg-[#1B201D]">
        <header className="flex items-center justify-between gap-4 border-b border-white/[0.08] bg-[#141816] px-3.5 py-3 sm:px-5 sm:py-3.5">
          <div className="min-w-0">
            <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#6CC4F5]">
              GOLEADORES DO CAMPEONATO
            </span>
            <h2 className="truncate font-display text-base font-extrabold uppercase tracking-tight text-white">
              Artilharia · {competitionShort}
            </h2>
          </div>
          <span className="shrink-0 rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#6CC4F5] bg-[#1B201D] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider tabular-nums text-[#6CC4F5]">
            Top {Math.max(topScorers.length, 10)}
          </span>
        </header>

        {topScorers.length === 0 ? (
          <p className="px-4 py-5 text-xs text-[#9EA6A0] sm:px-5 sm:py-6">
            A bola ainda não balançou as redes nesta competição.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.10] bg-[#141816] text-[10px] font-bold uppercase tracking-[0.14em] text-[#9EA6A0]">
                  <th scope="col" className="w-9 py-2.5 pr-1 pl-3 text-center sm:w-12 sm:pr-2 sm:pl-5">
                    #
                  </th>
                  <th scope="col" className="px-2 py-2.5 sm:px-3">
                    Atleta
                  </th>
                  <th scope="col" className="hidden px-3 py-2.5 sm:table-cell">
                    Clube
                  </th>
                  <th scope="col" className="w-14 px-2 py-2.5 text-right text-[#E5B869] sm:w-20 sm:px-3">
                    Gols
                  </th>
                  <th scope="col" className="w-16 py-2.5 pr-3 pl-2 text-right sm:w-24 sm:pr-5 sm:pl-3">
                    Assist.
                  </th>
                </tr>
              </thead>
              <tbody>
                {topScorers.map(({ player, club }, idx) => {
                  const isUserClub = club.id === userClub.id;
                  return (
                    <tr
                      key={player.id}
                      className={`h-11 border-b border-white/[0.06] last:border-b-0 transition-colors ${
                        isUserClub
                          ? 'bg-[color-mix(in_srgb,var(--club-primary,#2EA043)_15%,#1B201D)] text-white'
                          : 'text-[#DCE2DD] hover:bg-white/[0.03]'
                      }`}
                    >
                      <td
                        className="py-2 pr-1 pl-3 text-center text-xs font-bold tabular-nums sm:py-2.5 sm:pr-2 sm:pl-5"
                        style={{
                          borderLeft: isUserClub
                            ? '4px solid var(--club-primary, #2EA043)'
                            : idx < 3
                              ? '3px solid #E5B869'
                              : '3px solid transparent',
                        }}
                      >
                        <span className={idx < 3 ? 'text-[#E5B869]' : 'text-[#8B948E]'}>
                          {idx + 1}
                        </span>
                      </td>
                      <td className="px-2 py-2 font-medium text-white sm:px-3 sm:py-2.5">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="shrink-0 rounded-[2px] border border-white/[0.08] bg-[#141816] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#6CC4F5]">
                            {POSITION_LABEL_PT[player.position]}
                          </span>
                          <span className="truncate font-semibold">{player.name}</span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-[#8B948E] sm:hidden">
                          {club.shortName}
                        </div>
                      </td>
                      <td className="hidden px-3 py-2.5 sm:table-cell">
                        <div className="flex items-center gap-2 text-[#B8C0BA]">
                          <span className="truncate">{club.name}</span>
                          {isUserClub && <UserStarBadge />}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right font-extrabold tabular-nums text-[#E5B869] sm:px-3 sm:py-2.5">
                        {player.goals}
                      </td>
                      <td className="py-2 pr-3 pl-2 text-right tabular-nums text-[#6CC4F5] sm:py-2.5 sm:pr-5 sm:pl-3">
                        {player.assists}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
