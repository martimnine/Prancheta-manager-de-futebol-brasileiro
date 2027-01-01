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
  type StandingsSortKey =
    | 'rank'
    | 'clubName'
    | 'played'
    | 'won'
    | 'drawn'
    | 'lost'
    | 'goalsFor'
    | 'goalsAgainst'
    | 'goalDiff'
    | 'points';
  const [standingsSort, setStandingsSort] = useState<{
    key: StandingsSortKey;
    dir: 'asc' | 'desc';
  }>({ key: 'rank', dir: 'asc' });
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

  const rankedStandings = useMemo(
    () => standings.map((row, idx) => ({ ...row, officialRank: idx + 1 })),
    [standings]
  );

  const sortedStandings = useMemo(() => {
    const mult = standingsSort.dir === 'asc' ? 1 : -1;
    return [...rankedStandings].sort((a, b) => {
      let cmp = 0;
      switch (standingsSort.key) {
        case 'rank':
          cmp = a.officialRank - b.officialRank;
          break;
        case 'clubName':
          cmp = a.clubName.localeCompare(b.clubName, 'pt-BR', { sensitivity: 'base' });
          break;
        case 'played':
          cmp = a.played - b.played;
          break;
        case 'won':
          cmp = a.won - b.won;
          break;
        case 'drawn':
          cmp = a.drawn - b.drawn;
          break;
        case 'lost':
          cmp = a.lost - b.lost;
          break;
        case 'goalsFor':
          cmp = a.goalsFor - b.goalsFor;
          break;
        case 'goalsAgainst':
          cmp = a.goalsAgainst - b.goalsAgainst;
          break;
        case 'goalDiff':
          cmp = a.goalDiff - b.goalDiff;
          break;
        case 'points':
          cmp = a.points - b.points;
          break;
      }
      return cmp !== 0 ? cmp * mult : a.officialRank - b.officialRank;
    });
  }, [rankedStandings, standingsSort]);

  const isOfficialOrder = standingsSort.key === 'rank' && standingsSort.dir === 'asc';

  const toggleStandingsSort = (key: StandingsSortKey, defaultDir: 'asc' | 'desc' = 'desc') => {
    setStandingsSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: defaultDir }
    );
  };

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

  type CompetitionStatTab = 'goals' | 'assists' | 'contrib' | 'rating' | 'cards' | 'keepers';
  type StatSortKey =
    | 'name'
    | 'clubName'
    | 'appearances'
    | 'goals'
    | 'assists'
    | 'contrib'
    | 'cards'
    | 'yellowCards'
    | 'redCards'
    | 'cleanSheets'
    | 'saves'
    | 'rating';
  const [statTab, setStatTab] = useState<CompetitionStatTab>('goals');
  const [statSort, setStatSort] = useState<{ key: StatSortKey; dir: 'asc' | 'desc' } | null>(null);

  const defaultStatSortKey: StatSortKey =
    statTab === 'goals'
      ? 'goals'
      : statTab === 'assists'
        ? 'assists'
        : statTab === 'contrib'
          ? 'contrib'
          : statTab === 'rating'
            ? 'rating'
            : statTab === 'cards'
              ? 'redCards'
              : 'cleanSheets';

  const effectiveStatSortKey = statSort?.key ?? defaultStatSortKey;
  const effectiveStatSortDir: 'asc' | 'desc' = statSort?.dir ?? 'desc';

  const toggleStatSort = (key: StatSortKey, defaultDir: 'asc' | 'desc' = 'desc') => {
    setStatSort((prev) => {
      if (prev && prev.key === key) {
        return { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' };
      }
      if (!prev && key === defaultStatSortKey) {
        return { key, dir: 'asc' };
      }
      return { key, dir: defaultDir };
    });
  };

  const scopedPlayers = useMemo(
    () =>
      state.clubs
        .filter((c) => scopedClubIds.size === 0 || scopedClubIds.has(c.id))
        .flatMap((c) => c.players.map((p) => ({ player: p, club: c }))),
    [state.clubs, scopedClubIds]
  );

  const statRanking = useMemo(() => {
    let base: typeof scopedPlayers;
    if (statTab === 'goals') {
      base = scopedPlayers
        .filter((item) => item.player.goals > 0 || item.player.assists > 0)
        .sort(
          (a, b) =>
            b.player.goals - a.player.goals ||
            b.player.assists - a.player.assists ||
            a.player.appearances - b.player.appearances ||
            b.player.overall - a.player.overall
        );
    } else if (statTab === 'assists') {
      base = scopedPlayers
        .filter((item) => item.player.assists > 0 || item.player.goals > 0)
        .sort(
          (a, b) =>
            b.player.assists - a.player.assists ||
            b.player.goals - a.player.goals ||
            b.player.averageRating - a.player.averageRating
        );
    } else if (statTab === 'contrib') {
      base = scopedPlayers
        .filter((item) => item.player.goals + item.player.assists > 0)
        .sort(
          (a, b) =>
            b.player.goals + b.player.assists - (a.player.goals + a.player.assists) ||
            b.player.goals - a.player.goals ||
            b.player.averageRating - a.player.averageRating
        );
    } else if (statTab === 'rating') {
      base = scopedPlayers
        .filter((item) => item.player.appearances > 0)
        .sort(
          (a, b) =>
            b.player.averageRating - a.player.averageRating ||
            b.player.appearances - a.player.appearances ||
            b.player.overall - a.player.overall
        );
    } else if (statTab === 'cards') {
      base = scopedPlayers
        .filter((item) => item.player.redCards > 0 || item.player.yellowCards > 0)
        .sort(
          (a, b) =>
            b.player.redCards * 3 + b.player.yellowCards - (a.player.redCards * 3 + a.player.yellowCards) ||
            b.player.redCards - a.player.redCards ||
            b.player.yellowCards - a.player.yellowCards
        );
    } else {
      base = scopedPlayers
        .filter((item) => item.player.position === 'GK' && item.player.appearances > 0)
        .sort(
          (a, b) =>
            (b.player.cleanSheets ?? 0) - (a.player.cleanSheets ?? 0) ||
            (b.player.saves ?? 0) - (a.player.saves ?? 0) ||
            b.player.averageRating - a.player.averageRating
        );
    }

    if (!statSort) {
      return base.slice(0, 15);
    }

    const mult = statSort.dir === 'asc' ? 1 : -1;
    return [...base]
      .sort((a, b) => {
        let cmp = 0;
        switch (statSort.key) {
          case 'name':
            cmp = a.player.name.localeCompare(b.player.name, 'pt-BR', { sensitivity: 'base' });
            break;
          case 'clubName':
            cmp = a.club.name.localeCompare(b.club.name, 'pt-BR', { sensitivity: 'base' });
            break;
          case 'appearances':
            cmp = a.player.appearances - b.player.appearances;
            break;
          case 'goals':
            cmp = a.player.goals - b.player.goals;
            break;
          case 'assists':
            cmp = a.player.assists - b.player.assists;
            break;
          case 'contrib':
            cmp = a.player.goals + a.player.assists - (b.player.goals + b.player.assists);
            break;
          case 'cards':
            cmp =
              a.player.redCards * 3 +
              a.player.yellowCards -
              (b.player.redCards * 3 + b.player.yellowCards);
            break;
          case 'yellowCards':
            cmp = a.player.yellowCards - b.player.yellowCards;
            break;
          case 'redCards':
            cmp = a.player.redCards - b.player.redCards;
            break;
          case 'cleanSheets':
            cmp = (a.player.cleanSheets ?? 0) - (b.player.cleanSheets ?? 0);
            break;
          case 'saves':
            cmp = (a.player.saves ?? 0) - (b.player.saves ?? 0);
            break;
          case 'rating': {
            const aVal = a.player.appearances > 0 ? a.player.averageRating : -1;
            const bVal = b.player.appearances > 0 ? b.player.averageRating : -1;
            if (aVal < 0 && bVal < 0) return 0;
            if (aVal < 0) return 1;
            if (bVal < 0) return -1;
            cmp = aVal - bVal;
            break;
          }
        }
        return cmp !== 0
          ? cmp * mult
          : a.player.name.localeCompare(b.player.name, 'pt-BR', { sensitivity: 'base' });
      })
      .slice(0, 15);
  }, [scopedPlayers, statTab, statSort]);

  const renderStandingsSortBtn = (
    key: StandingsSortKey,
    label: string,
    defaultDir: 'asc' | 'desc',
    align: 'left' | 'center' | 'right' = 'right',
    accentClass = ''
  ) => {
    const active = standingsSort.key === key;
    return (
      <button
        type="button"
        onClick={() => toggleStandingsSort(key, defaultDir)}
        className={`focus-ring inline-flex items-center gap-0.5 uppercase tracking-[0.14em] transition-colors hover:text-white ${
          align === 'right' ? 'flex-row-reverse' : align === 'center' ? 'justify-center' : ''
        } ${active ? 'text-[#E5B869]' : ''} ${accentClass}`}
      >
        <span>{label}</span>
        <span aria-hidden="true" className={active ? 'text-[9px] text-[#E5B869]' : 'text-[9px] opacity-35'}>
          {active ? (standingsSort.dir === 'asc' ? '▲' : '▼') : '⇅'}
        </span>
      </button>
    );
  };

  const renderStatSortBtn = (
    key: StatSortKey,
    label: string,
    defaultDir: 'asc' | 'desc',
    align: 'left' | 'right' = 'right',
    accentClass = ''
  ) => {
    const active = effectiveStatSortKey === key;
    return (
      <button
        type="button"
        onClick={() => toggleStatSort(key, defaultDir)}
        className={`focus-ring inline-flex items-center gap-0.5 uppercase tracking-[0.14em] transition-colors hover:text-white ${
          align === 'right' ? 'flex-row-reverse' : ''
        } ${active ? 'text-[#6CC4F5]' : ''} ${accentClass}`}
      >
        <span>{label}</span>
        <span aria-hidden="true" className={active ? 'text-[9px] text-[#6CC4F5]' : 'text-[9px] opacity-35'}>
          {active ? (effectiveStatSortDir === 'asc' ? '▲' : '▼') : '⇅'}
        </span>
      </button>
    );
  };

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
                onClick={() => {
                  setSelectedCompId(comp.id);
                  setStandingsSort({ key: 'rank', dir: 'asc' });
                  setStatSort(null);
                }}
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
                  <th
                    scope="col"
                    aria-sort={standingsSort.key === 'rank' ? (standingsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="w-11 py-2.5 pr-1 pl-2.5 text-center sm:w-14 sm:py-3 sm:pr-2 sm:pl-4"
                  >
                    {renderStandingsSortBtn('rank', 'Pos', 'asc', 'center')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={standingsSort.key === 'clubName' ? (standingsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="px-2 py-2.5 sm:px-3 sm:py-3"
                  >
                    {renderStandingsSortBtn('clubName', 'Clube', 'asc', 'left')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={standingsSort.key === 'played' ? (standingsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="w-10 px-1.5 py-2.5 text-right sm:w-12 sm:px-2 sm:py-3"
                  >
                    {renderStandingsSortBtn('played', 'J', 'desc', 'right')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={standingsSort.key === 'won' ? (standingsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="w-10 px-1.5 py-2.5 text-right sm:w-12 sm:px-2 sm:py-3"
                  >
                    {renderStandingsSortBtn('won', 'V', 'desc', 'right')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={standingsSort.key === 'drawn' ? (standingsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="hidden w-12 px-2 py-3 text-right sm:table-cell"
                  >
                    {renderStandingsSortBtn('drawn', 'E', 'desc', 'right')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={standingsSort.key === 'lost' ? (standingsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="hidden w-12 px-2 py-3 text-right sm:table-cell"
                  >
                    {renderStandingsSortBtn('lost', 'D', 'desc', 'right')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={standingsSort.key === 'goalsFor' ? (standingsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="hidden w-13 px-2 py-3 text-right sm:table-cell"
                  >
                    {renderStandingsSortBtn('goalsFor', 'GP', 'desc', 'right')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={standingsSort.key === 'goalsAgainst' ? (standingsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="hidden w-13 px-2 py-3 text-right sm:table-cell"
                  >
                    {renderStandingsSortBtn('goalsAgainst', 'GC', 'desc', 'right')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={standingsSort.key === 'goalDiff' ? (standingsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="w-12 px-1.5 py-2.5 text-right sm:w-14 sm:px-2 sm:py-3"
                  >
                    {renderStandingsSortBtn('goalDiff', 'SG', 'desc', 'right')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={standingsSort.key === 'points' ? (standingsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="w-13 py-2.5 pr-3 pl-1.5 text-right text-[#E5B869] sm:w-16 sm:px-3 sm:py-3"
                  >
                    {renderStandingsSortBtn('points', 'Pts', 'desc', 'right', 'text-[#E5B869]')}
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
                {sortedStandings.map((row) => {
                  const rank = row.officialRank;
                  const isUser = row.clubId === userClub.id;
                  const nextMatch = nextOpponentByClub.get(row.clubId);
                  const zoneStyle = getRankZoneStyle(
                    rank,
                    standings.length,
                    isState,
                    isTwentyClubs
                  );
                  const divider = isOfficialOrder
                    ? getZoneDividerAfterRank(
                        rank,
                        standings.length,
                        isState,
                        isTwentyClubs
                      )
                    : null;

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

      {/* Central de Estatísticas do Campeonato no padrão Editorial */}
      <section className="overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 border-t-[#6CC4F5] bg-[#1B201D]">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#141816] px-3.5 py-3 sm:px-5 sm:py-3.5">
          <div className="min-w-0">
            <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#6CC4F5]">
              ESTATÍSTICAS INDIVIDUAIS DO CAMPEONATO
            </span>
            <h2 className="truncate font-display text-base font-extrabold uppercase tracking-tight text-white">
              Líderes e Disciplina · {competitionShort}
            </h2>
          </div>
          <span className="shrink-0 rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#6CC4F5] bg-[#1B201D] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider tabular-nums text-[#6CC4F5]">
            Top {Math.max(statRanking.length, 15)}
          </span>
        </header>

        {/* Seletor editorial de categorias estatísticas */}
        <div
          role="tablist"
          aria-label="Categorias de estatísticas do campeonato"
          className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-white/[0.08] bg-[#141816]/85 px-3 py-2 sm:px-5"
        >
          {(
            [
              { id: 'goals', label: 'Artilharia' },
              { id: 'assists', label: 'Assistências' },
              { id: 'contrib', label: 'Participações (G+A)' },
              { id: 'rating', label: 'Nota Média' },
              { id: 'cards', label: 'Cartões (CA/CV)' },
              { id: 'keepers', label: 'Goleiros' },
            ] as const
          ).map((item) => {
            const active = statTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setStatTab(item.id);
                  setStatSort(null);
                }}
                className={`focus-ring shrink-0 rounded-[2px] border px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                  active
                    ? 'border-[#6CC4F5]/50 border-l-[3px] border-l-[#6CC4F5] bg-[#6CC4F5]/15 text-white'
                    : 'border-white/[0.08] bg-[#1B201D] text-[#9EA6A0] hover:border-white/20 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {statRanking.length === 0 ? (
          <p className="px-4 py-5 text-xs text-[#9EA6A0] sm:px-5 sm:py-6">
            {statTab === 'cards'
              ? 'Nenhum cartão registrado nesta competição até o momento.'
              : statTab === 'keepers'
                ? 'Nenhum goleiro entrou em campo nesta competição até o momento.'
                : 'Ainda não há estatísticas suficientes registradas nesta competição.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.10] bg-[#141816] text-[10px] font-bold uppercase tracking-[0.14em] text-[#9EA6A0]">
                  <th scope="col" className="w-9 py-2.5 pr-1 pl-3 text-center sm:w-12 sm:pr-2 sm:pl-5">
                    #
                  </th>
                  <th
                    scope="col"
                    aria-sort={effectiveStatSortKey === 'name' ? (effectiveStatSortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="px-2 py-2.5 sm:px-3"
                  >
                    {renderStatSortBtn('name', 'Atleta', 'asc', 'left')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={effectiveStatSortKey === 'clubName' ? (effectiveStatSortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="hidden px-3 py-2.5 sm:table-cell"
                  >
                    {renderStatSortBtn('clubName', 'Clube', 'asc', 'left')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={effectiveStatSortKey === 'appearances' ? (effectiveStatSortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="w-12 px-2 py-2.5 text-right sm:w-14"
                    title="Jogos disputados"
                  >
                    {renderStatSortBtn('appearances', 'J', 'desc', 'right')}
                  </th>
                  {statTab === 'cards' ? (
                    <>
                      <th
                        scope="col"
                        aria-sort={effectiveStatSortKey === 'yellowCards' ? (effectiveStatSortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="w-16 px-2 py-2.5 text-right text-[#FCD34D]"
                        title="Cartões amarelos"
                      >
                        {renderStatSortBtn('yellowCards', 'CA', 'desc', 'right', 'text-[#FCD34D]')}
                      </th>
                      <th
                        scope="col"
                        aria-sort={effectiveStatSortKey === 'redCards' ? (effectiveStatSortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="w-16 px-2 py-2.5 text-right text-[#F87171]"
                        title="Cartões vermelhos"
                      >
                        {renderStatSortBtn('redCards', 'CV', 'desc', 'right', 'text-[#F87171]')}
                      </th>
                      <th
                        scope="col"
                        aria-sort={effectiveStatSortKey === 'rating' ? (effectiveStatSortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="w-16 py-2.5 pr-3 pl-2 text-right sm:pr-5"
                        title="Nota média"
                      >
                        {renderStatSortBtn('rating', 'Nota', 'desc', 'right')}
                      </th>
                    </>
                  ) : statTab === 'keepers' ? (
                    <>
                      <th
                        scope="col"
                        aria-sort={effectiveStatSortKey === 'cleanSheets' ? (effectiveStatSortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="w-16 px-2 py-2.5 text-right text-[#4ADE80]"
                        title="Jogos sem sofrer gol"
                      >
                        {renderStatSortBtn('cleanSheets', 'SG', 'desc', 'right', 'text-[#4ADE80]')}
                      </th>
                      <th
                        scope="col"
                        aria-sort={effectiveStatSortKey === 'saves' ? (effectiveStatSortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="w-16 px-2 py-2.5 text-right text-[#6CC4F5]"
                        title="Defesas registradas"
                      >
                        {renderStatSortBtn('saves', 'Def.', 'desc', 'right', 'text-[#6CC4F5]')}
                      </th>
                      <th
                        scope="col"
                        aria-sort={effectiveStatSortKey === 'rating' ? (effectiveStatSortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="w-16 py-2.5 pr-3 pl-2 text-right sm:pr-5"
                        title="Nota média"
                      >
                        {renderStatSortBtn('rating', 'Nota', 'desc', 'right')}
                      </th>
                    </>
                  ) : (
                    <>
                      <th
                        scope="col"
                        aria-sort={effectiveStatSortKey === 'goals' ? (effectiveStatSortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="w-16 px-2 py-2.5 text-right text-[#E5B869]"
                        title="Gols marcados"
                      >
                        {renderStatSortBtn('goals', 'Gols', 'desc', 'right', 'text-[#E5B869]')}
                      </th>
                      <th
                        scope="col"
                        aria-sort={effectiveStatSortKey === 'assists' ? (effectiveStatSortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="w-16 px-2 py-2.5 text-right text-[#6CC4F5]"
                        title="Assistências"
                      >
                        {renderStatSortBtn('assists', 'Assist.', 'desc', 'right', 'text-[#6CC4F5]')}
                      </th>
                      <th
                        scope="col"
                        aria-sort={effectiveStatSortKey === 'contrib' ? (effectiveStatSortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="hidden w-16 px-2 py-2.5 text-right text-white/85 md:table-cell"
                        title="Participações em gol (Gols + Assistências)"
                      >
                        {renderStatSortBtn('contrib', 'G+A', 'desc', 'right', 'text-white/85')}
                      </th>
                      <th
                        scope="col"
                        aria-sort={effectiveStatSortKey === 'cards' ? (effectiveStatSortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="hidden w-18 px-2 py-2.5 text-right md:table-cell"
                        title="Cartões (Amarelo / Vermelho)"
                      >
                        {renderStatSortBtn('cards', 'CA/CV', 'desc', 'right')}
                      </th>
                      <th
                        scope="col"
                        aria-sort={effectiveStatSortKey === 'rating' ? (effectiveStatSortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="w-16 py-2.5 pr-3 pl-2 text-right sm:pr-5"
                        title="Nota média"
                      >
                        {renderStatSortBtn('rating', 'Nota', 'desc', 'right')}
                      </th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {statRanking.map(({ player, club }, idx) => {
                  const isUserClub = club.id === userClub.id;
                  const ratingLabel =
                    player.appearances > 0 && player.averageRating > 0
                      ? player.averageRating.toFixed(1)
                      : '—';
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
                      <td className="px-2 py-2 text-right font-semibold tabular-nums text-white/80 sm:py-2.5">
                        {player.appearances}
                      </td>
                      {statTab === 'cards' ? (
                        <>
                          <td className="px-2 py-2 text-right font-extrabold tabular-nums text-[#FCD34D] sm:py-2.5">
                            {player.yellowCards}
                          </td>
                          <td className="px-2 py-2 text-right font-extrabold tabular-nums text-[#F87171] sm:py-2.5">
                            {player.redCards}
                          </td>
                          <td className="py-2 pr-3 pl-2 text-right font-semibold tabular-nums text-white/85 sm:py-2.5 sm:pr-5">
                            {ratingLabel}
                          </td>
                        </>
                      ) : statTab === 'keepers' ? (
                        <>
                          <td className="px-2 py-2 text-right font-extrabold tabular-nums text-[#4ADE80] sm:py-2.5">
                            {player.cleanSheets ?? 0}
                          </td>
                          <td className="px-2 py-2 text-right font-bold tabular-nums text-[#6CC4F5] sm:py-2.5">
                            {player.saves ?? 0}
                          </td>
                          <td className="py-2 pr-3 pl-2 text-right font-semibold tabular-nums text-white/85 sm:py-2.5 sm:pr-5">
                            {ratingLabel}
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-2 py-2 text-right font-extrabold tabular-nums text-[#E5B869] sm:py-2.5">
                            {player.goals}
                          </td>
                          <td className="px-2 py-2 text-right font-bold tabular-nums text-[#6CC4F5] sm:py-2.5">
                            {player.assists}
                          </td>
                          <td className="hidden px-2 py-2 text-right font-extrabold tabular-nums text-white md:table-cell sm:py-2.5">
                            {player.goals + player.assists}
                          </td>
                          <td className="hidden px-2 py-2 text-right text-xs tabular-nums md:table-cell sm:py-2.5">
                            <span className="text-[#FCD34D]">{player.yellowCards}</span>
                            <span className="mx-0.5 text-white/30">/</span>
                            <span className="text-[#F87171]">{player.redCards}</span>
                          </td>
                          <td className="py-2 pr-3 pl-2 text-right font-bold tabular-nums text-[#4ADE80] sm:py-2.5 sm:pr-5">
                            {ratingLabel}
                          </td>
                        </>
                      )}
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
