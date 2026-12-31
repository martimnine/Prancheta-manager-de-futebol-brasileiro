import React, { Suspense, useMemo, useState } from 'react';
import {
  AutoSparkIcon,
  AwardsLaurelIcon,
  ChampionCrownIcon,
  GalaTrophyIcon,
  MedalRibbonIcon,
  StaffGroupIcon,
  StatsBarsIcon,
  TrendDownIcon,
  TrendUpIcon,
} from './PranchetaIcons';
import {
  computeSeasonAwardsReport,
  computeWorldRankings,
} from '../../game/awardsAndRankingsEngine';
import type {
  AwardCandidate,
  AwardCategoryResult,
  Club,
  GameState,
  Player,
  RankingEntry,
} from '../../game/types';
import { POSITION_LABEL_PT } from '../../game/worldGenerator';
import type { CeremonyPlayerInfo } from './Ceremony3DStage';
import { DataTable, type DataTableColumn } from '../data/DataTable';
import { TableToolbar } from '../data/TableToolbar';
import { useResponsiveTable } from '../../hooks/useResponsiveTable';

const LazyCeremony3DStage = React.lazy(() =>
  import('./Ceremony3DStage').then((m) => ({ default: m.Ceremony3DStage }))
);

interface AwardsRankingsViewProps {
  state: GameState;
  onTriggerAwardsCeremony: (winnerName: string, clubName: string) => void;
}

type AwardsTab = 'awards' | 'best_xi' | 'rankings' | 'deep_stats';
type RankingBucket =
  | 'clubs'
  | 'nationalTeams'
  | 'coaches'
  | 'players'
  | 'youngsters'
  | 'topScorers'
  | 'topAssisters'
  | 'risingClubs'
  | 'crisisClubs';

const RANKING_LABELS: Record<RankingBucket, string> = {
  clubs: 'Clubes',
  nationalTeams: 'Seleções FIFA',
  coaches: 'Treinadores',
  players: 'Melhores Jogadores',
  youngsters: 'Promessas Sub-21',
  topScorers: 'Artilharia',
  topAssisters: 'Assistências',
  risingClubs: 'Clubes em Alta',
  crisisClubs: 'Clubes em Crise',
};

interface ActiveGalaCeremony {
  title: string;
  subtitle: string;
  clubName: string;
  clubShortName?: string;
  clubPrimary: string;
  clubSecondary: string;
  isUserClub: boolean;
  player: CeremonyPlayerInfo;
  statsSummary?: string;
  voteShare?: number;
}

function AwardCard({
  cat,
  isUserClubWinner,
  onOpenCeremony,
}: {
  cat: AwardCategoryResult;
  isUserClubWinner: boolean;
  onOpenCeremony?: () => void;
}) {
  return (
    <div
      className={`flex flex-col justify-between rounded-[4px] border border-white/[0.08] border-t-2 bg-[#1B201D] p-3.5 sm:p-4 ${
        isUserClubWinner
          ? 'border-t-[#2EA043] shadow-[inset_0_0_0_1px_rgba(46,160,67,0.22)]'
          : 'border-t-[#E5B869]/60'
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B869]">
            {cat.title}
          </div>
          {isUserClubWinner && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#2EA043] bg-[#2EA043]/[0.14] px-2 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wider text-[#4ADE80]">
              <AutoSparkIcon className="h-2.5 w-2.5 shrink-0 text-[#E5B869]" aria-hidden />
              <span>Seu Clube</span>
            </span>
          )}
        </div>
        <p className="mt-0.5 hidden text-[11px] text-[#9EA6A0] sm:block">{cat.subtitle}</p>
        {cat.winner ? (
          <div className="mt-2.5 rounded-[3px] border border-white/[0.08] border-l-[3px] border-l-[#E5B869] bg-[#141816] p-2.5 sm:mt-3 sm:p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate font-display text-base font-extrabold uppercase text-white sm:text-xl">
                  {cat.winner.name}
                </div>
                <div className="truncate text-xs font-medium text-[#6CC4F5]">
                  {cat.winner.clubName}
                  {cat.winner.position ? ` · ${POSITION_LABEL_PT[cat.winner.position]}` : ''}
                </div>
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <div className="text-sm font-extrabold text-[#E5B869]">{cat.winner.voteShare ?? 38}%</div>
                <div className="text-[10px] uppercase tracking-wider text-[#8B948E]">votos</div>
              </div>
            </div>
            <div className="mt-1.5 text-[11px] tabular-nums text-[#D8DDD9]">
              {cat.winner.statsSummary}
            </div>
            {isUserClubWinner && onOpenCeremony && (
              <button
                type="button"
                onClick={onOpenCeremony}
                className="focus-ring mt-2.5 inline-flex min-h-[36px] items-center gap-1.5 rounded-[2px] border border-[#E5B869]/45 bg-[#E5B869]/15 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A] transition-colors hover:bg-[#E5B869] hover:text-[#111412] sm:min-h-0"
              >
                <AutoSparkIcon className="h-3.5 w-3.5" aria-hidden />
                <span>Assistir cerimônia 3D</span>
              </button>
            )}
          </div>
        ) : (
          <p className="mt-2.5 text-xs text-[#9EA6A0] sm:mt-3">Os favoritos aparecem assim que a bola rolar nos jogos oficiais.</p>
        )}
      </div>

      {cat.candidates.length > 1 && (
        <div className="mt-2.5 space-y-1 border-t border-white/[0.07] pt-2 text-[11px] sm:mt-3 sm:pt-2.5">
          {cat.candidates.slice(1, 4).map((cand, idx) => (
            <div
              key={cand.entityId}
              className={`${idx > 0 ? 'hidden sm:flex' : 'flex'} items-center justify-between gap-2`}
            >
              <span className="truncate text-[#C6CEC8]">
                <span className="mr-1 font-bold tabular-nums text-[#8B948E]">{idx + 2}º</span>
                <strong className="text-white">{cand.name}</strong>{' '}
                <span className="text-[#8B948E]">({cand.clubName})</span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-[#9EA6A0]">{cand.voteShare ?? 18}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AwardsRankingsView({
  state,
  onTriggerAwardsCeremony,
}: AwardsRankingsViewProps) {
  void onTriggerAwardsCeremony;
  const responsive = useResponsiveTable();
  const [tab, setTab] = useState<AwardsTab>('awards');
  const [rankingBucket, setRankingBucket] = useState<RankingBucket>('clubs');
  const [rankingSearch, setRankingSearch] = useState('');
  const [statsSearch, setStatsSearch] = useState('');
  const [statsSort, setStatsSort] = useState<'xg' | 'xa' | 'goals' | 'rating' | 'overall'>('rating');
  const [activeCeremony, setActiveCeremony] = useState<ActiveGalaCeremony | null>(null);

  const liveReport = useMemo(() => computeSeasonAwardsReport(state), [state]);
  const liveRankings = useMemo(
    () => computeWorldRankings(state, state.worldRankings),
    [state]
  );

  const userClub = useMemo(
    () => state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0],
    [state.clubs, state.userClubId]
  );

  const playerLookup = useMemo(() => {
    const map = new Map<string, { player: Player; club: Club }>();
    for (const c of state.clubs) {
      for (const p of c.players) {
        map.set(p.id, { player: p, club: c });
      }
    }
    return map;
  }, [state.clubs]);

  const isCandidateFromUserClub = (cand?: AwardCandidate | null): boolean => {
    if (!cand || !userClub) return false;
    const found = playerLookup.get(cand.entityId);
    if (found) return found.club.id === userClub.id;
    return cand.clubName === userClub.name || cand.clubName === userClub.shortName;
  };

  const buildGalaPayload = (
    cand: AwardCandidate,
    awardTitle: string,
    awardSubtitle: string
  ): ActiveGalaCeremony => {
    const found = playerLookup.get(cand.entityId);
    const club =
      found?.club ??
      state.clubs.find((c) => c.name === cand.clubName || c.shortName === cand.clubName) ??
      userClub;
    const isFromUser = club?.id === state.userClubId || isCandidateFromUserClub(cand);

    const playerInfo: CeremonyPlayerInfo = found
      ? {
          id: found.player.id,
          name: found.player.name,
          nationality: found.player.nationality,
          age: found.player.age,
          position: found.player.position,
          heightCm: found.player.heightCm,
          isCaptain: found.club.captainId === found.player.id,
        }
      : {
          id: cand.entityId,
          name: cand.name,
          nationality: cand.nationality ?? 'Brasil',
          position: cand.position,
          isCaptain: false,
        };

    return {
      title: awardTitle,
      subtitle: awardSubtitle,
      clubName: club?.name ?? cand.clubName,
      clubShortName: club?.shortName,
      clubPrimary: club?.colors.primary ?? '#1D4ED8',
      clubSecondary: club?.colors.secondary ?? '#FFFFFF',
      isUserClub: isFromUser,
      player: playerInfo,
      statsSummary: cand.statsSummary,
      voteShare: cand.voteShare,
    };
  };

  const userClubHonorees = useMemo(() => {
    const list: Array<{ cand: AwardCandidate; title: string; subtitle: string }> = [];
    const individualCategories: AwardCategoryResult[] = [
      liveReport.bestInWorld,
      liveReport.bestInLeague,
      liveReport.topScorer,
      liveReport.bestGoalkeeper,
      liveReport.bestYoungPlayer,
      liveReport.topAssister,
      liveReport.bestForward,
      liveReport.bestMidfielder,
      liveReport.bestDefender,
      liveReport.playerOfMonth,
    ];

    for (const cat of individualCategories) {
      if (cat.winner && isCandidateFromUserClub(cat.winner)) {
        list.push({ cand: cat.winner, title: cat.title, subtitle: cat.subtitle });
      }
    }

    for (const member of liveReport.teamOfSeason) {
      if (isCandidateFromUserClub(member)) {
        list.push({
          cand: member,
          title: `Seleção da ${state.leagueName}`,
          subtitle: `Eleito entre os 11 melhores da temporada ${state.seasonYear}`,
        });
      }
    }

    for (const member of liveReport.worldXI) {
      if (isCandidateFromUserClub(member)) {
        list.push({
          cand: member,
          title: `Seleção Mundial ${state.seasonYear}`,
          subtitle: 'Destaque global da temporada',
        });
      }
    }

    return list;
  }, [liveReport, state.leagueName, state.seasonYear, userClub, playerLookup]);

  const primaryGalaHonoree = userClubHonorees[0] ?? null;

  const openMainGalaCeremony = () => {
    if (primaryGalaHonoree) {
      setActiveCeremony(
        buildGalaPayload(
          primaryGalaHonoree.cand,
          primaryGalaHonoree.title,
          primaryGalaHonoree.subtitle
        )
      );
      return;
    }
    const fallbackWinner = liveReport.bestInWorld.winner ?? liveReport.bestInLeague.winner;
    if (fallbackWinner) {
      setActiveCeremony(
        buildGalaPayload(
          fallbackWinner,
          liveReport.bestInWorld.title,
          liveReport.bestInWorld.subtitle
        )
      );
      return;
    }
    if (userClub && userClub.players[0]) {
      const star = [...userClub.players].sort((a, b) => b.overall - a.overall)[0];
      setActiveCeremony({
        title: `Gala de Premiação ${state.seasonYear}`,
        subtitle: state.leagueName,
        clubName: userClub.name,
        clubShortName: userClub.shortName,
        clubPrimary: userClub.colors.primary,
        clubSecondary: userClub.colors.secondary,
        isUserClub: true,
        player: {
          id: star.id,
          name: star.name,
          nationality: star.nationality,
          age: star.age,
          position: star.position,
          heightCm: star.heightCm,
          isCaptain: userClub.captainId === star.id,
        },
        statsSummary: `OVR ${star.overall} · Nota ${star.averageRating.toFixed(1)}`,
      });
    }
  };

  const deepPlayers = useMemo(() => {
    const all = state.clubs.flatMap((c) => c.players.map((p) => ({ player: p, club: c })));
    return all.sort((a, b) => {
      if (statsSort === 'xg') return (b.player.xg ?? 0) - (a.player.xg ?? 0);
      if (statsSort === 'xa') return (b.player.xa ?? 0) - (a.player.xa ?? 0);
      if (statsSort === 'goals') return b.player.goals - a.player.goals || (b.player.xg ?? 0) - (a.player.xg ?? 0);
      if (statsSort === 'overall') return b.player.overall - a.player.overall;
      return b.player.averageRating - a.player.averageRating || b.player.overall - a.player.overall;
    });
  }, [state.clubs, statsSort]);

  const filteredDeepPlayers = useMemo(() => {
    const q = statsSearch.trim().toLowerCase();
    if (!q) return deepPlayers;
    return deepPlayers.filter(
      ({ player, club }) =>
        player.name.toLowerCase().includes(q) ||
        club.name.toLowerCase().includes(q) ||
        club.shortName.toLowerCase().includes(q) ||
        POSITION_LABEL_PT[player.position].toLowerCase().includes(q)
    );
  }, [deepPlayers, statsSearch]);

  const currentRankingList: RankingEntry[] = liveRankings[rankingBucket] ?? [];
  const filteredRankingList = useMemo(() => {
    const q = rankingSearch.trim().toLowerCase();
    if (!q) return currentRankingList;
    return currentRankingList.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.subtitle.toLowerCase().includes(q) ||
        e.reason.toLowerCase().includes(q)
    );
  }, [currentRankingList, rankingSearch]);

  const rankingColumns = useMemo<DataTableColumn<RankingEntry>[]>(
    () => [
      {
        id: 'rank',
        label: 'Pos',
        essential: true,
        sortable: false,
        render: (e) => (
          <span
            className={`font-display text-sm font-extrabold tabular-nums ${
              e.rank <= 3 ? 'text-[#E5B869]' : 'text-[#C6CEC8]'
            }`}
          >
            {e.rank}º
          </span>
        ),
      },
      {
        id: 'trend',
        label: 'Var.',
        essential: false,
        sortable: false,
        render: (e) =>
          e.trend === 'up' ? (
            <span className="inline-flex items-center gap-0.5 font-semibold tabular-nums text-[#4ADE80]">
              <TrendUpIcon className="h-3 w-3" aria-hidden />+{e.delta}
            </span>
          ) : e.trend === 'down' ? (
            <span className="inline-flex items-center gap-0.5 font-semibold tabular-nums text-[#F87171]">
              <TrendDownIcon className="h-3 w-3" aria-hidden />
              {e.delta}
            </span>
          ) : (
            <span className="text-[#8B948E]">—</span>
          ),
      },
      {
        id: 'name',
        label: 'Nome',
        sticky: true,
        essential: true,
        sortable: false,
        render: (e) => {
          const isUser = Boolean(
            userClub &&
              (e.id === userClub.id || e.name === userClub.name || e.subtitle.includes(userClub.shortName))
          );
          return (
            <div className={isUser ? 'border-l-[3px] border-l-[var(--club-primary,#2EA043)] pl-2' : ''}>
              <div className="font-bold text-white">{e.name}</div>
              <div className="text-[10px] text-[#9EA6A0]">{e.subtitle}</div>
            </div>
          );
        },
      },
      {
        id: 'reason',
        label: 'Motivo / Destaque',
        essential: false,
        sortable: false,
        render: (e) => <span className="text-[#D8DDD9]">{e.reason}</span>,
      },
      {
        id: 'range',
        label: 'Melhor/Pior',
        essential: false,
        align: 'right',
        sortable: false,
        render: (e) => (
          <span className="tabular-nums text-[#9EA6A0]">
            #{e.bestRank} / #{e.worstRank}
          </span>
        ),
      },
      {
        id: 'score',
        label: 'Índice',
        essential: true,
        align: 'right',
        sortable: false,
        render: (e) => <span className="font-extrabold tabular-nums text-[#6CC4F5]">{e.score.toFixed(1)}</span>,
      },
    ],
    [userClub]
  );

  const deepStatsColumns = useMemo<DataTableColumn<{ player: Player; club: Club }>[]>(
    () => [
      {
        id: 'player',
        label: 'Atleta',
        sticky: true,
        essential: true,
        sortable: false,
        render: ({ player, club }) => {
          const isUserClub = club.id === userClub?.id;
          return (
            <div className={isUserClub ? 'border-l-[3px] border-l-[var(--club-primary,#2EA043)] pl-2' : ''}>
              <div className="flex items-center gap-1.5">
                <span className="rounded-[2px] border border-white/[0.08] bg-[#141816] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#6CC4F5]">
                  {POSITION_LABEL_PT[player.position]}
                </span>
                <strong className="text-white">{player.name}</strong>
              </div>
              <div className="text-[10px] text-[#9EA6A0]">{club.shortName}</div>
            </div>
          );
        },
      },
      {
        id: 'ovr',
        label: 'OVR',
        essential: true,
        align: 'right',
        sortable: false,
        render: ({ player }) => <span className="font-display text-sm font-extrabold tabular-nums text-[#E5B869]">{player.overall}</span>,
      },
      {
        id: 'apps',
        label: 'J (Min)',
        essential: false,
        align: 'right',
        sortable: false,
        render: ({ player }) => (
          <span className="tabular-nums text-[#C6CEC8]">
            {player.appearances} ({player.minutesPlayed ?? 0}&apos;)
          </span>
        ),
      },
      {
        id: 'ga',
        label: 'G / A',
        essential: true,
        align: 'right',
        sortable: false,
        render: ({ player }) => (
          <span className="font-semibold tabular-nums text-white">
            {player.goals} / {player.assists}
          </span>
        ),
      },
      {
        id: 'xgxa',
        label: 'xG / xA',
        essential: true,
        align: 'right',
        sortable: false,
        render: ({ player }) => (
          <span className="tabular-nums text-[#6CC4F5]">
            {(player.xg ?? 0).toFixed(2)} / {(player.xa ?? 0).toFixed(2)}
          </span>
        ),
      },
      {
        id: 'rating',
        label: 'Nota',
        essential: true,
        align: 'right',
        sortable: false,
        render: ({ player }) => (
          <span className="font-extrabold tabular-nums text-[#4ADE80]">{player.averageRating.toFixed(1)}</span>
        ),
      },
      {
        id: 'ga90',
        label: 'G+A/90',
        essential: false,
        align: 'right',
        sortable: false,
        render: ({ player }) => {
          const mins = player.minutesPlayed ?? 0;
          const gaPer90 = mins > 0 ? (((player.goals + player.assists) * 90) / mins).toFixed(2) : '0.00';
          return <span className="font-semibold tabular-nums text-white">{gaPer90}</span>;
        },
      },
    ],
    [userClub]
  );

  return (
    <div className="space-y-3.5 sm:space-y-5">
      {/* Header Banner Editorial */}
      <section className="overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 border-t-[#E5B869] bg-[#1B201D]">
        <div className="bg-[#141816] px-3.5 py-3.5 sm:px-5 sm:py-4">
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B869]">
                <ChampionCrownIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>BOLETIM DE GALA · TEMPORADA {state.seasonYear}</span>
              </div>
              <h2 className="mt-1 font-display text-lg font-extrabold uppercase tracking-tight text-white sm:text-2xl">
                Bola de Ouro, Seleções e Índices
              </h2>
              <p className="mt-1 hidden text-xs text-[#9EA6A0] sm:block">
                Premiação definida pelo que acontece em campo: nota média, gols, assistências, xG/xA, títulos e jogos grandes.
              </p>
            </div>
            <button
              type="button"
              onClick={openMainGalaCeremony}
              className="btn-action focus-ring inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[3px] px-4 py-2 text-xs font-extrabold uppercase tracking-wider sm:min-h-0 sm:w-auto sm:py-2.5"
            >
              <GalaTrophyIcon className="h-4 w-4" />
              <span>Abrir Gala de Premiação</span>
            </button>
          </div>

          {primaryGalaHonoree && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-[3px] border border-white/[0.08] border-l-[3px] border-l-[#2EA043] bg-[#1B201D] px-3 py-2.5 sm:mt-4 sm:gap-3 sm:px-4 sm:py-3">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E5B869]/20 text-[#E5B869] sm:h-9 sm:w-9">
                  <AutoSparkIcon className="h-4 w-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#4ADE80]">
                    Destaque do Clube · {userClubHonorees.length} premiação(ões)
                  </div>
                  <div className="truncate text-xs font-bold text-white sm:text-sm">
                    {primaryGalaHonoree.cand.name} — {primaryGalaHonoree.title}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={openMainGalaCeremony}
                className="focus-ring inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-[2px] border border-[#E5B869]/45 bg-[#E5B869]/15 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A] transition-colors hover:bg-[#E5B869] hover:text-[#111412] sm:min-h-0 sm:px-3.5 sm:py-2"
              >
                <AutoSparkIcon className="h-3.5 w-3.5" aria-hidden />
                <span>Ver cerimônia 3D</span>
              </button>
            </div>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Seções de prêmios e estatísticas"
          className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/[0.08] bg-[#1B201D] px-3.5 pt-1 sm:flex-nowrap sm:gap-6 sm:overflow-x-auto sm:px-5 sm:pt-1.5"
        >
          {(
            [
              ['awards', 'Prêmios', 'Prêmios Individuais', MedalRibbonIcon],
              ['best_xi', 'Seleções XI', 'Seleção do Campeonato e Mundial', StaffGroupIcon],
              ['rankings', 'Rankings', 'Rankings Históricos', AwardsLaurelIcon],
              ['deep_stats', 'Números xG', 'Estatísticas xG/xA', StatsBarsIcon],
            ] as const
          ).map(([id, shortLabel, fullLabel, Icon]) => {
            const isActive = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setTab(id)}
                className={`focus-ring relative -mb-px inline-flex min-h-[40px] shrink-0 items-center gap-1.5 border-b-2 py-2 text-[11px] font-bold uppercase tracking-[0.1em] transition-colors duration-150 sm:min-h-0 sm:gap-2 sm:py-2.5 ${
                  isActive
                    ? 'border-[#E5B869] text-white'
                    : 'border-transparent text-[#8B948E] hover:border-white/25 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-[#E5B869]' : 'text-current'}`}
                  aria-hidden={true}
                />
                <span className="whitespace-nowrap sm:hidden">{shortLabel}</span>
                <span className="hidden whitespace-nowrap sm:inline">{fullLabel}</span>
              </button>
            );
          })}
        </div>
      </section>

      {tab === 'awards' && (
        <div className="space-y-3 sm:space-y-4">
          <div className="grid grid-cols-1 gap-2.5 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[
              liveReport.bestInWorld,
              liveReport.bestInLeague,
              liveReport.bestYoungPlayer,
              liveReport.topScorer,
              liveReport.topAssister,
              liveReport.bestCoach,
              liveReport.bestGoalkeeper,
              liveReport.bestDefender,
              liveReport.bestMidfielder,
              liveReport.bestForward,
              liveReport.playerOfMonth,
              liveReport.coachOfMonth,
            ].map((cat) => {
              const fromUserClub = isCandidateFromUserClub(cat.winner);
              return (
                <AwardCard
                  key={cat.id}
                  cat={cat}
                  isUserClubWinner={fromUserClub}
                  onOpenCeremony={
                    cat.winner
                      ? () =>
                          setActiveCeremony(
                            buildGalaPayload(cat.winner!, cat.title, cat.subtitle)
                          )
                      : undefined
                  }
                />
              );
            })}
          </div>

          {liveReport.goalOfTheYear && (
            <section className="rounded-[4px] border border-white/[0.08] border-l-[3px] border-l-[#E5B869] bg-[#1B201D] p-4">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B869]">
                Prêmio Gol do Ano
              </div>
              <div className="mt-1 font-display text-lg font-extrabold uppercase text-white">
                {liveReport.goalOfTheYear.playerName} ({liveReport.goalOfTheYear.clubName}) — {liveReport.goalOfTheYear.matchLabel} ({liveReport.goalOfTheYear.minute}&apos;)
              </div>
              <p className="mt-0.5 text-xs text-[#C6CEC8]">{liveReport.goalOfTheYear.description}</p>
            </section>
          )}
        </div>
      )}

      {tab === 'best_xi' && (
        <div className="grid grid-cols-1 gap-3.5 sm:gap-5 lg:grid-cols-2">
          {[
            {
              kicker: 'ONZE IDEAL DO CAMPEONATO',
              accent: 'border-t-[#2EA043]',
              kickerColor: 'text-[#4ADE80]',
              title: `Seleção da ${state.leagueName}`,
              list: liveReport.teamOfSeason,
            },
            {
              kicker: 'ELITE GLOBAL FIFA',
              accent: 'border-t-[#E5B869]',
              kickerColor: 'text-[#E5B869]',
              title: `Seleção Mundial da Temporada ${state.seasonYear}`,
              list: liveReport.worldXI,
            },
          ].map((block) => (
            <section
              key={block.title}
              className={`overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 ${block.accent} bg-[#1B201D]`}
            >
              <header className="border-b border-white/[0.08] bg-[#141816] px-3.5 py-3 sm:px-5">
                <span className={`block text-[10px] font-bold uppercase tracking-[0.14em] ${block.kickerColor}`}>
                  {block.kicker}
                </span>
                <h3 className="font-display text-base font-extrabold uppercase text-white sm:text-lg">
                  {block.title}
                </h3>
              </header>
              <div className="space-y-1.5 p-3 sm:p-4">
                {block.list.map((p, idx) => {
                  const fromUser = isCandidateFromUserClub(p);
                  return (
                    <div
                      key={`${block.title}-${p.entityId}-${idx}`}
                      className={`flex items-center justify-between gap-2 rounded-[2px] border border-white/[0.06] px-2.5 py-2 text-xs sm:px-3 ${
                        fromUser
                          ? 'border-l-[3px] border-l-[var(--club-primary,#2EA043)] bg-[color-mix(in_srgb,var(--club-primary,#2EA043)_15%,#141816)]'
                          : 'bg-[#141816]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="w-9 shrink-0 rounded-[2px] border border-white/[0.08] border-l-2 border-l-[#6CC4F5] bg-[#1B201D] py-0.5 text-center text-[10px] font-bold uppercase text-[#6CC4F5]">
                          {p.position ? POSITION_LABEL_PT[p.position] : 'XI'}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-bold text-white">{p.name}</div>
                          <div className="truncate text-[11px] text-[#9EA6A0]">{p.clubName}</div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <div className="max-w-[115px] truncate text-right text-[11px] tabular-nums text-[#D8DDD9] sm:max-w-none">
                          {p.statsSummary}
                        </div>
                        {fromUser && (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveCeremony(
                                buildGalaPayload(
                                  p,
                                  block.title,
                                  `Seleção oficial da temporada ${state.seasonYear}`
                                )
                              )
                            }
                            className="focus-ring inline-flex min-h-[34px] items-center gap-1 rounded-[2px] border border-[#E5B869]/45 bg-[#E5B869]/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A] hover:bg-[#E5B869] hover:text-[#111412] sm:min-h-0"
                          >
                            <AutoSparkIcon className="h-3 w-3" aria-hidden />
                            <span>3D</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {tab === 'rankings' && (
        <section className="overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 border-t-[#6CC4F5] bg-[#1B201D]">
          <div className="border-b border-white/[0.08] bg-[#141816] px-3.5 py-3 sm:px-5">
            <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#6CC4F5]">
              ÍNDICES HISTÓRICOS E CLASSIFICAÇÃO GLOBAL
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(RANKING_LABELS) as RankingBucket[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRankingBucket(key)}
                  className={`focus-ring min-h-[34px] rounded-[2px] border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition-colors sm:min-h-0 sm:text-[11px] ${
                    rankingBucket === key
                      ? 'border-[#6CC4F5] bg-[#6CC4F5]/20 text-[#6CC4F5]'
                      : 'border-white/[0.08] bg-[#1B201D] text-[#C6CEC8] hover:border-white/25 hover:text-white'
                  }`}
                >
                  {RANKING_LABELS[key]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 p-3.5 sm:p-5">
            <TableToolbar
              searchValue={rankingSearch}
              onSearchChange={setRankingSearch}
              searchPlaceholder="Buscar no ranking..."
              totalCount={currentRankingList.length}
              filteredCount={filteredRankingList.length}
            />
            <DataTable
              ariaLabel="Tabela de rankings globais e históricos"
              rows={filteredRankingList.slice(0, 40)}
              columns={rankingColumns}
              getRowId={(e) => e.id}
              densityMode={responsive.isLandscapeMobile ? 'essencial' : 'completo'}
              compact={responsive.isLandscapeMobile}
              maxHeightClass="max-h-[440px]"
              emptyTitle="Ainda não há registros suficientes"
              emptyDescription="Simule mais rodadas ou limpe a busca para visualizar este ranking."
            />
          </div>
        </section>
      )}

      {tab === 'deep_stats' && (
        <section className="overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 border-t-[#2EA043] bg-[#1B201D]">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.08] bg-[#141816] px-3.5 py-3 sm:gap-3 sm:px-5">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#4ADE80]">
                TELEMETRIA DE CAMPO · TEMPORADA {state.seasonYear}
              </span>
              <h3 className="font-display text-base font-extrabold uppercase text-white sm:text-lg">
                Estatísticas Avançadas da Temporada
              </h3>
              <p className="text-xs text-[#9EA6A0]">
                Desempenho em campo: gols, assistências, xG/xA e nota média.
              </p>
            </div>
            <select
              value={statsSort}
              onChange={(e) => setStatsSort(e.target.value as typeof statsSort)}
              className="focus-ring min-h-[38px] w-full rounded-[2px] border border-white/[0.10] bg-[#1B201D] px-3 py-1.5 text-xs font-semibold text-white sm:min-h-0 sm:w-auto"
            >
              <option value="rating">Ordenar por Nota Média</option>
              <option value="goals">Ordenar por Gols</option>
              <option value="xg">Ordenar por xG</option>
              <option value="xa">Ordenar por xA</option>
              <option value="overall">Ordenar por Nota Geral (OVR)</option>
            </select>
          </div>

          <div className="space-y-3 p-3.5 sm:p-5">
            <TableToolbar
              searchValue={statsSearch}
              onSearchChange={setStatsSearch}
              searchPlaceholder="Filtrar atleta, clube ou posição..."
              totalCount={deepPlayers.length}
              filteredCount={filteredDeepPlayers.length}
            />

            <DataTable
              ariaLabel="Tabela de estatísticas avançadas da temporada"
              rows={filteredDeepPlayers.slice(0, 50)}
              columns={deepStatsColumns}
              getRowId={({ player }) => player.id}
              densityMode={responsive.isLandscapeMobile ? 'essencial' : 'completo'}
              compact={responsive.isLandscapeMobile}
              maxHeightClass="max-h-[460px]"
              emptyTitle="Nenhum atleta encontrado"
              emptyDescription="Ajuste a busca para listar estatísticas individuais."
            />
          </div>
        </section>
      )}

      {activeCeremony && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 text-xs font-semibold text-white">
              Preparando palco da cerimônia...
            </div>
          }
        >
          <LazyCeremony3DStage
            mode="gala"
            title={activeCeremony.title}
            competitionOrSubtitle={activeCeremony.subtitle}
            seasonYear={state.seasonYear}
            clubName={activeCeremony.clubName}
            clubShortName={activeCeremony.clubShortName}
            clubPrimary={activeCeremony.clubPrimary}
            clubSecondary={activeCeremony.clubSecondary}
            isUserClub={activeCeremony.isUserClub}
            player={activeCeremony.player}
            statsSummary={activeCeremony.statsSummary}
            voteShare={activeCeremony.voteShare}
            onClose={() => setActiveCeremony(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
