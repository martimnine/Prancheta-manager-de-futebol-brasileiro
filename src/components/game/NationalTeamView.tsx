import { useMemo, useState } from 'react';
import {
  AutoSparkIcon,
  AwardsLaurelIcon,
  CalendarMatchIcon,
  CheckMarkIcon,
  ClockMatchIcon,
  CloseCrossIcon,
  InboxEnvelopeIcon,
  MedalRibbonIcon,
  NationalCrestIcon,
  PlayArrowIcon,
  PlayerCallupIcon,
  PlayerRemoveIcon,
  ScoutGlassIcon,
  StaffGroupIcon,
  WorldLeagueIcon,
} from './PranchetaIcons';
import { getEligiblePlayersForNationalTeam } from '../../game/nationalTeamsEngine';
import type { GameState, NationalTeamInvite, PlayerPosition } from '../../game/types';
import { formatCareerDate, POSITION_LABEL_PT } from '../../game/worldGenerator';
import { useResponsiveTable } from '../../hooks/useResponsiveTable';
import { useTableSorting, type SortValue } from '../../hooks/useTableSorting';
import { DataTable, type DataTableColumn } from '../data/DataTable';
import { FilterChip } from '../data/FilterChip';

interface NationalTeamViewProps {
  state: GameState;
  onToggleCallUp: (teamId: string, playerId: string) => void;
  onAutoPickSquad: (teamId: string) => void;
  onSetNaturalizationRule: (teamId: string, rule: 'padrao' | 'flexivel') => void;
  onSimulateNextWindow: () => void;
  onAssumeNationalTeam: (teamId: string) => void;
  onAcceptNationalTeamInvite?: (inviteId: string) => void;
  onDeclineNationalTeamInvite?: (inviteId: string) => void;
  feedback?: string | null;
}

function sanitizeUiText(value?: string | null): string {
  if (!value) return '';
  return value.replace(/\s*&\s*/g, ' e ');
}

const INVITE_TIER_META: Record<
  NationalTeamInvite['tier'],
  { label: string; bg: string; border: string; color: string }
> = {
  emergente: {
    label: 'Emergente',
    bg: 'rgba(108, 196, 245, 0.14)',
    border: 'rgba(108, 196, 245, 0.4)',
    color: '#6CC4F5',
  },
  intermediaria: {
    label: 'Intermediária',
    bg: 'rgba(255, 197, 61, 0.14)',
    border: 'rgba(255, 197, 61, 0.4)',
    color: '#FFC53D',
  },
  elite: {
    label: 'Elite',
    bg: 'rgba(16, 185, 129, 0.16)',
    border: 'rgba(16, 185, 129, 0.45)',
    color: '#10B981',
  },
};

export function NationalTeamView({
  state,
  onToggleCallUp,
  onAutoPickSquad,
  onSetNaturalizationRule,
  onSimulateNextWindow,
  onAssumeNationalTeam,
  onAcceptNationalTeamInvite,
  onDeclineNationalTeamInvite,
  feedback,
}: NationalTeamViewProps) {
  const nationalTeams = state.nationalTeams ?? [];
  const [viewingTeamId, setViewingTeamId] = useState<string>(
    state.userNationalTeamId ?? nationalTeams[0]?.id ?? ''
  );
  const responsive = useResponsiveTable();
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CALLED' | 'AVAILABLE' | 'UNAVAILABLE'>('ALL');
  const [tab, setTab] = useState<'callup' | 'calendar' | 'ranking'>('callup');
  type FifaRankSortKey =
    | 'fifaRank'
    | 'name'
    | 'confederation'
    | 'coachName'
    | 'rankingPoints'
    | 'reputation'
    | 'fanConfidence';
  const [rankingSort, setRankingSort] = useState<{
    key: FifaRankSortKey;
    dir: 'asc' | 'desc';
  }>({ key: 'fifaRank', dir: 'asc' });

  const toggleRankingSort = (key: FifaRankSortKey, defaultDir: 'asc' | 'desc' = 'desc') => {
    setRankingSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: defaultDir }
    );
  };

  const sortedNationalTeams = useMemo(() => {
    const mult = rankingSort.dir === 'asc' ? 1 : -1;
    return [...nationalTeams].sort((a, b) => {
      let cmp = 0;
      switch (rankingSort.key) {
        case 'fifaRank':
          cmp = a.fifaRank - b.fifaRank;
          break;
        case 'name':
          cmp = a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
          break;
        case 'confederation':
          cmp = a.confederation.localeCompare(b.confederation, 'pt-BR', { sensitivity: 'base' });
          break;
        case 'coachName':
          cmp = a.coachName.localeCompare(b.coachName, 'pt-BR', { sensitivity: 'base' });
          break;
        case 'rankingPoints':
          cmp = a.rankingPoints - b.rankingPoints;
          break;
        case 'reputation':
          cmp = a.reputation - b.reputation;
          break;
        case 'fanConfidence':
          cmp = a.fanConfidence - b.fanConfidence;
          break;
      }
      return cmp !== 0 ? cmp * mult : a.fifaRank - b.fifaRank;
    });
  }, [nationalTeams, rankingSort]);

  const renderRankingSortButton = (
    key: FifaRankSortKey,
    label: string,
    defaultDir: 'asc' | 'desc',
    align: 'left' | 'right' = 'left',
    extraClass = ''
  ) => {
    const active = rankingSort.key === key;
    return (
      <button
        type="button"
        onClick={() => toggleRankingSort(key, defaultDir)}
        className={`focus-ring inline-flex items-center gap-1 uppercase tracking-[0.14em] transition-colors hover:text-white ${
          align === 'right' ? 'flex-row-reverse' : ''
        } ${active ? 'text-[#E5B869]' : ''} ${extraClass}`}
      >
        <span>{label}</span>
        <span aria-hidden="true" className={active ? 'text-[9px] text-[#E5B869]' : 'text-[9px] opacity-35'}>
          {active ? (rankingSort.dir === 'asc' ? '▲' : '▼') : '⇅'}
        </span>
      </button>
    );
  };

  const activeTeam =
    nationalTeams.find((t) => t.id === viewingTeamId) ??
    nationalTeams.find((t) => t.id === state.userNationalTeamId) ??
    nationalTeams[0];

  const isUserTeam = Boolean(activeTeam && state.userNationalTeamId === activeTeam.id);

  const eligiblePool = useMemo(() => {
    if (!activeTeam) return [];
    return getEligiblePlayersForNationalTeam(state.clubs, state.freeAgents, activeTeam);
  }, [activeTeam, state.clubs, state.freeAgents]);

  const calledSet = useMemo(
    () => new Set(activeTeam?.calledUpPlayerIds ?? []),
    [activeTeam?.calledUpPlayerIds]
  );

  const filteredPool = useMemo(() => {
    const q = search.trim().toLowerCase();
    return eligiblePool.filter((entry) => {
      if (posFilter !== 'ALL' && entry.player.position !== posFilter) return false;
      const isCalled = calledSet.has(entry.player.id);
      const isUnavailable = entry.player.injuredDays > 0 || entry.player.suspensionMatches > 0;
      if (statusFilter === 'CALLED' && !isCalled) return false;
      if (statusFilter === 'AVAILABLE' && isUnavailable) return false;
      if (statusFilter === 'UNAVAILABLE' && !isUnavailable) return false;
      if (
        q &&
        !entry.player.name.toLowerCase().includes(q) &&
        !entry.clubName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [eligiblePool, posFilter, search, statusFilter, calledSet]);

  type EligibleRow = (typeof eligiblePool)[number];
  const poolAccessors = useMemo<Record<string, (r: EligibleRow) => SortValue>>(
    () => ({
      pos: (r) => POSITION_LABEL_PT[r.player.position],
      name: (r) => r.player.name,
      age: (r) => r.player.age,
      overall: (r) => r.player.overall,
      potential: (r) => r.player.potential,
      appearances: (r) => r.player.appearances,
      goals: (r) => r.player.goals,
      assists: (r) => r.player.assists,
      cards: (r) => r.player.redCards * 3 + r.player.yellowCards,
      morale: (r) => r.player.morale,
      stamina: (r) => r.player.stamina,
      rating: (r) => r.player.averageRating,
      caps: (r) => r.player.internationalCaps ?? 0,
    }),
    []
  );
  const {
    sort: poolSort,
    toggleSort: togglePoolSort,
    sortedRows: sortedPool,
  } = useTableSorting(filteredPool, poolAccessors, {
    columnId: 'overall',
    direction: 'desc',
  });

  const poolColumns = useMemo<DataTableColumn<EligibleRow>[]>(
    () => [
      {
        id: 'pos',
        label: 'Pos',
        essential: true,
        defaultSortDir: 'asc',
        render: (e) => (
          <span className="font-semibold tabular-nums text-[#6CC4F5]">
            {POSITION_LABEL_PT[e.player.position]}
          </span>
        ),
      },
      {
        id: 'name',
        label: 'Atleta',
        sticky: true,
        essential: true,
        defaultSortDir: 'asc',
        render: (e) => (
          <div>
            <div className="font-semibold text-white">{e.player.name}</div>
            <div className="text-[10px] text-white/55">
              {e.clubShortName} · {e.player.nationality}
              {e.isNaturalizedOption ? ' · Naturalizável' : ''}
            </div>
          </div>
        ),
      },
      {
        id: 'age',
        label: 'Idade',
        essential: false,
        align: 'right',
        defaultSortDir: 'asc',
        render: (e) => <span className="tabular-nums">{e.player.age}</span>,
      },
      {
        id: 'overall',
        label: 'OVR',
        essential: true,
        align: 'right',
        render: (e) => (
          <span className="font-bold tabular-nums text-[#FFC53D]">{e.player.overall}</span>
        ),
      },
      {
        id: 'potential',
        label: 'POT',
        essential: false,
        align: 'right',
        render: (e) => <span className="tabular-nums text-[#36D399]">{e.player.potential}</span>,
      },
      {
        id: 'appearances',
        label: 'J',
        essential: true,
        align: 'right',
        render: (e) => <span className="tabular-nums text-white/85">{e.player.appearances}</span>,
      },
      {
        id: 'goals',
        label: 'G',
        essential: true,
        align: 'right',
        render: (e) => (
          <span className="font-bold tabular-nums text-[#E5B869]">{e.player.goals}</span>
        ),
      },
      {
        id: 'assists',
        label: 'A',
        essential: false,
        align: 'right',
        render: (e) => (
          <span className="font-semibold tabular-nums text-[#6CC4F5]">{e.player.assists}</span>
        ),
      },
      {
        id: 'cards',
        label: 'CA/CV',
        essential: false,
        align: 'right',
        render: (e) => (
          <span className="tabular-nums text-xs">
            <span className="text-[#FCD34D]">{e.player.yellowCards}</span>
            <span className="mx-0.5 text-white/30">/</span>
            <span className="text-[#F87171]">{e.player.redCards}</span>
          </span>
        ),
      },
      {
        id: 'morale',
        label: 'Moral',
        essential: false,
        align: 'right',
        render: (e) => (
          <span
            className={`tabular-nums ${
              e.player.morale >= 75
                ? 'text-[#36D399]'
                : e.player.morale >= 55
                  ? 'text-white/80'
                  : 'text-[#F87171]'
            }`}
          >
            {Math.round(e.player.morale)}%
          </span>
        ),
      },
      {
        id: 'stamina',
        label: 'Cond.',
        essential: false,
        align: 'right',
        render: (e) => (
          <span
            className={
              e.player.injuredDays > 0
                ? 'font-bold text-[#F87171]'
                : e.player.stamina >= 80
                  ? 'text-[#36D399]'
                  : 'text-[#FFC53D]'
            }
          >
            {e.player.injuredDays > 0 ? `DM (${e.player.injuredDays}d)` : `${Math.round(e.player.stamina)}%`}
          </span>
        ),
      },
      {
        id: 'rating',
        label: 'Nota',
        essential: true,
        align: 'right',
        render: (e) => (
          <span className="font-semibold tabular-nums text-white/90">
            {e.player.appearances > 0 && e.player.averageRating > 0
              ? e.player.averageRating.toFixed(1)
              : '—'}
          </span>
        ),
      },
      {
        id: 'caps',
        label: 'Sel. (J/G)',
        essential: false,
        align: 'right',
        render: (e) => (
          <span className="tabular-nums text-[#9EB2C9]">
            {e.player.internationalCaps ?? 0} / {e.player.internationalGoals ?? 0}
          </span>
        ),
      },
      {
        id: 'action',
        label: 'Ação',
        essential: true,
        align: 'right',
        sortable: false,
        render: (entry) => {
          const isCalled = calledSet.has(entry.player.id);
          return (
            <button
              type="button"
              onClick={(ev) => {
                ev.stopPropagation();
                if (activeTeam) onToggleCallUp(activeTeam.id, entry.player.id);
              }}
              className={`focus-ring min-h-[32px] rounded-[2px] border border-white/[0.08] border-l-[3px] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                isCalled
                  ? 'border-l-[#2EA043] bg-[#2EA043]/15 text-[#4ADE80]'
                  : 'border-l-[#6CC4F5] bg-[#6CC4F5]/12 text-[#6CC4F5] hover:bg-[#6CC4F5]/22'
              }`}
            >
              {isCalled ? (
                <span className="inline-flex items-center gap-1">
                  <CheckMarkIcon className="h-3 w-3" aria-hidden="true" />
                  <span>Convocado</span>
                </span>
              ) : (
                'Convocar'
              )}
            </button>
          );
        },
      },
    ],
    [activeTeam, calledSet, onToggleCallUp]
  );

  const calledList = useMemo(
    () => eligiblePool.filter((e) => calledSet.has(e.player.id)),
    [eligiblePool, calledSet]
  );

  const teamFixtures = useMemo(() => {
    if (!activeTeam) return [];
    return (state.internationalFixtures ?? []).filter(
      (f) => f.homeTeamId === activeTeam.id || f.awayTeamId === activeTeam.id
    );
  }, [activeTeam, state.internationalFixtures]);

  const nextUnplayedWindowDay = useMemo(() => {
    const unplayed = (state.internationalFixtures ?? []).filter((f) => !f.played);
    if (unplayed.length === 0) return null;
    return Math.min(...unplayed.map((f) => f.day));
  }, [state.internationalFixtures]);

  const pendingInvites = useMemo(
    () =>
      (state.nationalTeamInvites ?? []).filter(
        (inv) => inv.expiresDay >= state.currentDay
      ),
    [state.nationalTeamInvites, state.currentDay]
  );

  const coachMerit = useMemo(() => {
    let won = 0;
    let drawn = 0;
    let lost = 0;

    for (const s of state.coachHistory?.seasons ?? []) {
      won += s.won;
      drawn += s.drawn;
      lost += s.lost;
    }

    for (const f of state.fixtures) {
      if (!f.played || f.homeGoals === null || f.awayGoals === null) continue;
      if (f.homeClubId === state.userClubId) {
        if (f.homeGoals > f.awayGoals) won += 1;
        else if (f.homeGoals === f.awayGoals) drawn += 1;
        else lost += 1;
      } else if (f.awayClubId === state.userClubId) {
        if (f.awayGoals > f.homeGoals) won += 1;
        else if (f.awayGoals === f.homeGoals) drawn += 1;
        else lost += 1;
      }
    }

    const totalPlayed = won + drawn + lost;
    const aproveitamentoPct =
      totalPlayed > 0 ? Math.round(((won * 3 + drawn) / (totalPlayed * 3)) * 100) : 0;
    const titlesCount = Math.max(state.trophies?.length ?? 0, state.coachHistory?.titles ?? 0);
    const userClub = state.clubs.find((c) => c.id === state.userClubId);
    const baseRep =
      state.coachHistory?.reputation ??
      Math.round((userClub?.reputation ?? 68) * 0.55 + state.boardConfidence * 0.35 + titlesCount * 6);
    const reputation = Math.min(99, Math.max(40, baseRep + (aproveitamentoPct >= 65 ? 5 : 0)));

    return { totalPlayed, won, drawn, lost, aproveitamentoPct, titlesCount, reputation };
  }, [state.coachHistory, state.fixtures, state.userClubId, state.trophies, state.clubs, state.boardConfidence]);

  const teamById = new Map(nationalTeams.map((t) => [t.id, t]));

  // Merit-based invites screen when the coach does not yet manage a national team
  if (!state.userNationalTeamId) {
    const emergingUnlocked =
      (coachMerit.totalPlayed >= 6 && coachMerit.aproveitamentoPct >= 48) ||
      coachMerit.titlesCount >= 1;
    const intermediateUnlocked =
      (coachMerit.totalPlayed >= 14 && coachMerit.aproveitamentoPct >= 58) ||
      (coachMerit.titlesCount >= 1 && coachMerit.reputation >= 70);
    const eliteUnlocked =
      (coachMerit.titlesCount >= 1 && coachMerit.aproveitamentoPct >= 62 && coachMerit.reputation >= 78) ||
      coachMerit.titlesCount >= 2 ||
      (coachMerit.totalPlayed >= 25 && coachMerit.aproveitamentoPct >= 72 && coachMerit.reputation >= 82);

    return (
      <div className="mx-auto max-w-[1160px] space-y-3.5 sm:space-y-5">
        <section className="overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 border-t-[#E5B869] bg-[#1B201D]">
          <div className="bg-[#141816] p-3.5 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
              <div className="flex items-center gap-3 sm:gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] border border-[#E5B869]/40 bg-[#E5B869]/10 text-[#E5B869] sm:h-12 sm:w-12">
                  <WorldLeagueIcon className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B869]">
                    CARREIRA INTERNACIONAL · SELEÇÕES
                  </span>
                  <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white sm:text-2xl">
                    Convites de Seleções
                  </h2>
                  <p className="mt-0.5 text-xs text-[#9EA6A0]">
                    O comando de uma seleção é conquistado em campo. Federações observam suas campanhas, vitórias e títulos no clube.
                  </p>
                </div>
              </div>

              <div className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#6CC4F5] bg-[#1B201D] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider tabular-nums text-[#6CC4F5] sm:px-3.5">
                Reputação Internacional: {coachMerit.reputation}
              </div>
            </div>

            {feedback && (
              <div
                role="status"
                className="mt-3 rounded-[3px] border border-[#6CC4F5]/35 border-l-[3px] border-l-[#6CC4F5] bg-[#6CC4F5]/10 px-3.5 py-2.5 text-xs font-semibold text-[#6CC4F5] sm:mt-4"
              >
                {sanitizeUiText(feedback)}
              </div>
            )}
          </div>
        </section>

        {pendingInvites.length > 0 ? (
          <section className="overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 border-t-[#2EA043] bg-[#1B201D]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#141816] px-3.5 py-3 sm:px-5">
              <div className="flex items-center gap-2">
                <InboxEnvelopeIcon className="h-4 w-4 text-[#E5B869]" aria-hidden="true" />
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#4ADE80]">
                    CORRESPONDÊNCIA OFICIAL
                  </span>
                  <h3 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                    Propostas Oficiais Pendentes ({pendingInvites.length})
                  </h3>
                </div>
              </div>
              <span className="text-[11px] text-[#9EA6A0]">
                Responda antes do prazo expirar
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 p-3.5 sm:p-5 md:grid-cols-2">
              {pendingInvites.map((invite) => {
                const nt = teamById.get(invite.nationalTeamId);
                const tierMeta = INVITE_TIER_META[invite.tier];
                const daysLeft = Math.max(0, invite.expiresDay - state.currentDay);
                return (
                  <article
                    key={invite.id}
                    className="flex flex-col justify-between gap-4 rounded-[3px] border border-white/[0.08] border-l-[3px] bg-[#141816] p-4"
                    style={{ borderLeftColor: tierMeta.color }}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] border-2 font-display text-base font-extrabold uppercase"
                            style={{
                              background: nt
                                ? `linear-gradient(135deg, ${nt.colors[0]}, ${nt.colors[1]})`
                                : 'linear-gradient(135deg, #282B28, #141816)',
                              borderColor: '#E5B869',
                              color: nt ? '#111412' : '#FFFFFF',
                            }}
                          >
                            {invite.shortName}
                          </div>
                          <div>
                            <h4 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                              {invite.teamName}
                            </h4>
                            <div className="text-[11px] tabular-nums text-[#9EA6A0]">
                              {nt
                                ? `${nt.confederation} · Ranking FIFA #${nt.fifaRank}`
                                : 'Federação Internacional'}
                            </div>
                          </div>
                        </div>

                        <span
                          className="shrink-0 rounded-[2px] border border-white/[0.08] border-l-[3px] px-2 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wider"
                          style={{
                            backgroundColor: tierMeta.bg,
                            borderLeftColor: tierMeta.color,
                            color: tierMeta.color,
                          }}
                        >
                          {tierMeta.label}
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed text-[#D8DDD9]">
                        {sanitizeUiText(invite.reason)}
                      </p>

                      <div className="flex items-center gap-1.5 text-[11px] tabular-nums text-[#9EA6A0]">
                        <ClockMatchIcon className="h-3.5 w-3.5 text-[#E5B869]" aria-hidden="true" />
                        <span>
                          Válido até {formatCareerDate(invite.expiresDay, state.seasonYear)} (
                          {daysLeft === 0 ? 'último dia' : `${daysLeft} dia(s)`})
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (onAcceptNationalTeamInvite) {
                            onAcceptNationalTeamInvite(invite.id);
                          } else {
                            onAssumeNationalTeam(invite.nationalTeamId);
                          }
                        }}
                        className="btn-confirm focus-ring inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-[3px] px-3 py-2 text-xs font-bold uppercase tracking-wider sm:min-h-0"
                      >
                        <CheckMarkIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Aceitar Convite</span>
                      </button>
                      {onDeclineNationalTeamInvite && (
                        <button
                          type="button"
                          onClick={() => onDeclineNationalTeamInvite(invite.id)}
                          className="focus-ring inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[3px] border border-white/[0.12] bg-[#1B201D] px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[#C6CEC8] hover:border-white/25 hover:text-white sm:min-h-0"
                        >
                          <CloseCrossIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Recusar</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 border-t-[#6CC4F5] bg-[#1B201D]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#141816] px-3.5 py-3 sm:px-5">
              <div className="flex items-center gap-2">
                <MedalRibbonIcon className="h-4 w-4 text-[#E5B869]" aria-hidden="true" />
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#6CC4F5]">
                    MÉRITO EM CAMPO
                  </span>
                  <h3 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                    Progresso de Reputação Internacional
                  </h3>
                </div>
              </div>
              <span className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#8B948E] bg-[#1B201D] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#9EA6A0]">
                Sem convites pendentes
              </span>
            </div>

            <div className="space-y-4 p-3.5 sm:p-5">
              <p className="text-xs leading-relaxed text-[#C6CEC8]">
                Continue somando bons resultados no comando do clube. Conforme sua reputação cresce com jogos, vitórias e títulos, federações de seleções emergentes, intermediárias e de elite enviarão convites oficiais para você assumir o cargo.
              </p>

              <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums sm:grid-cols-4 sm:gap-3">
                <div className="rounded-[3px] border border-white/[0.08] border-t-2 border-t-white/30 bg-[#141816] p-3 sm:p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#9EA6A0]">Jogos Disputados</div>
                  <div className="mt-1 font-display text-xl font-extrabold text-white sm:text-2xl">{coachMerit.totalPlayed}</div>
                </div>
                <div className="rounded-[3px] border border-white/[0.08] border-t-2 border-t-[#2EA043] bg-[#141816] p-3 sm:p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#9EA6A0]">Vitórias</div>
                  <div className="mt-1 font-display text-xl font-extrabold text-[#4ADE80] sm:text-2xl">{coachMerit.won}</div>
                </div>
                <div className="rounded-[3px] border border-white/[0.08] border-t-2 border-t-[#6CC4F5] bg-[#141816] p-3 sm:p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#9EA6A0]">Aproveitamento</div>
                  <div className="mt-1 font-display text-xl font-extrabold text-[#6CC4F5] sm:text-2xl">{coachMerit.aproveitamentoPct}%</div>
                </div>
                <div className="rounded-[3px] border border-white/[0.08] border-t-2 border-t-[#E5B869] bg-[#141816] p-3 sm:p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#9EA6A0]">Títulos</div>
                  <div className="mt-1 flex items-center gap-1.5 font-display text-xl font-extrabold text-[#E5B869] sm:text-2xl">
                    <AwardsLaurelIcon className="h-4 w-4" aria-hidden="true" />
                    <span>{coachMerit.titlesCount}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 text-xs md:grid-cols-3">
                <div className="space-y-1.5 rounded-[3px] border border-white/[0.08] border-l-[3px] border-l-[#6CC4F5] bg-[#141816] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#6CC4F5]">Seleções Emergentes</span>
                    <span
                      className="rounded-[2px] border border-white/[0.08] border-l-[3px] px-2 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wider"
                      style={
                        emergingUnlocked
                          ? { backgroundColor: 'rgba(46, 160, 67, 0.14)', borderLeftColor: '#2EA043', color: '#4ADE80' }
                          : { backgroundColor: 'rgba(255, 255, 255, 0.04)', borderLeftColor: '#64748B', color: '#9EA6A0' }
                      }
                    >
                      {emergingUnlocked ? 'No radar' : 'Em progresso'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#9EA6A0]">
                    Dispute pelo menos 6 jogos com bom aproveitamento ou conquiste seu primeiro título.
                  </p>
                </div>

                <div className="space-y-1.5 rounded-[3px] border border-white/[0.08] border-l-[3px] border-l-[#E5B869] bg-[#141816] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E5B869]">Seleções Intermediárias</span>
                    <span
                      className="rounded-[2px] border border-white/[0.08] border-l-[3px] px-2 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wider"
                      style={
                        intermediateUnlocked
                          ? { backgroundColor: 'rgba(46, 160, 67, 0.14)', borderLeftColor: '#2EA043', color: '#4ADE80' }
                          : { backgroundColor: 'rgba(255, 255, 255, 0.04)', borderLeftColor: '#64748B', color: '#9EA6A0' }
                      }
                    >
                      {intermediateUnlocked ? 'No radar' : 'Bloqueado'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#9EA6A0]">
                    Mantenha campanhas sólidas (14+ jogos em alta) ou erga troféus elevando sua reputação.
                  </p>
                </div>

                <div className="space-y-1.5 rounded-[3px] border border-white/[0.08] border-l-[3px] border-l-[#2EA043] bg-[#141816] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#4ADE80]">Seleções de Elite</span>
                    <span
                      className="rounded-[2px] border border-white/[0.08] border-l-[3px] px-2 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wider"
                      style={
                        eliteUnlocked
                          ? { backgroundColor: 'rgba(46, 160, 67, 0.14)', borderLeftColor: '#2EA043', color: '#4ADE80' }
                          : { backgroundColor: 'rgba(255, 255, 255, 0.04)', borderLeftColor: '#64748B', color: '#9EA6A0' }
                      }
                    >
                      {eliteUnlocked ? 'No radar' : 'Bloqueado'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#9EA6A0]">
                    Conquiste títulos expressivos e domine a temporada para ser procurado pelas potências mundiais.
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {nationalTeams.length > 0 && (
          <section className="overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 border-t-[#E5B869] bg-[#1B201D]">
            <header className="flex items-center justify-between gap-4 border-b border-white/[0.08] bg-[#141816] px-3.5 py-3 sm:px-5 sm:py-3.5">
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B869]">
                  BOLETIM MUNDIAL FIFA
                </span>
                <h3 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                  Ranking FIFA Mundial
                </h3>
              </div>
              <span className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#E5B869] bg-[#1B201D] px-2.5 py-1 text-xs font-bold tabular-nums text-[#E5B869]">
                {state.seasonYear}
              </span>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/[0.10] bg-[#141816] text-[10px] font-bold uppercase tracking-[0.14em] text-[#9EA6A0]">
                    <th
                      scope="col"
                      aria-sort={rankingSort.key === 'fifaRank' ? (rankingSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="py-2.5 pr-1.5 pl-3.5 sm:py-3 sm:pr-2 sm:pl-5"
                    >
                      {renderRankingSortButton('fifaRank', '#', 'asc')}
                    </th>
                    <th
                      scope="col"
                      aria-sort={rankingSort.key === 'name' ? (rankingSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="px-2 py-2.5 sm:px-3 sm:py-3"
                    >
                      {renderRankingSortButton('name', 'Seleção', 'asc')}
                    </th>
                    <th
                      scope="col"
                      aria-sort={rankingSort.key === 'confederation' ? (rankingSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="hidden px-3 py-3 sm:table-cell"
                    >
                      {renderRankingSortButton('confederation', 'Confederação', 'asc')}
                    </th>
                    <th
                      scope="col"
                      aria-sort={rankingSort.key === 'coachName' ? (rankingSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="hidden px-3 py-3 sm:table-cell"
                    >
                      {renderRankingSortButton('coachName', 'Técnico', 'asc')}
                    </th>
                    <th
                      scope="col"
                      aria-sort={rankingSort.key === 'reputation' ? (rankingSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="hidden px-3 py-3 text-right md:table-cell"
                    >
                      {renderRankingSortButton('reputation', 'Força', 'desc', 'right')}
                    </th>
                    <th
                      scope="col"
                      aria-sort={rankingSort.key === 'rankingPoints' ? (rankingSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="py-2.5 pr-3.5 pl-2 text-right text-[#6CC4F5] sm:py-3 sm:pr-5 sm:pl-3"
                    >
                      {renderRankingSortButton('rankingPoints', 'Pts FIFA', 'desc', 'right', 'text-[#6CC4F5]')}
                    </th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {sortedNationalTeams
                    .slice(0, 12)
                    .map((nt) => (
                      <tr
                        key={nt.id}
                        className="h-11 border-b border-white/[0.06] last:border-b-0 transition-colors hover:bg-white/[0.03]"
                      >
                        <td
                          className="py-2 pr-1.5 pl-3.5 font-bold sm:pr-2 sm:pl-5"
                          style={{
                            borderLeft:
                              nt.fifaRank <= 3 ? '3px solid #E5B869' : '3px solid transparent',
                          }}
                        >
                          <span className={nt.fifaRank <= 3 ? 'text-[#E5B869]' : 'text-[#9EA6A0]'}>
                            {nt.fifaRank}º
                          </span>
                        </td>
                        <td className="px-2 py-2 sm:px-3">
                          <div className="font-semibold text-white">{nt.name}</div>
                          <div className="text-[11px] text-[#8B948E] sm:hidden">
                            {nt.confederation} · {nt.coachName}
                          </div>
                        </td>
                        <td className="hidden px-3 py-2 text-[#9EA6A0] sm:table-cell">{nt.confederation}</td>
                        <td className="hidden px-3 py-2 text-[#C6CEC8] sm:table-cell">{nt.coachName}</td>
                        <td className="hidden px-3 py-2 text-right font-semibold text-[#E5B869] md:table-cell">{nt.reputation}</td>
                        <td className="py-2 pr-3.5 pl-2 text-right font-extrabold whitespace-nowrap text-[#6CC4F5] sm:pr-5 sm:pl-3">
                          {nt.rankingPoints}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    );
  }

  if (!activeTeam) {
    return (
      <div className="rounded-[4px] border border-white/[0.08] bg-[#1B201D] p-6 text-center text-sm text-[#9EA6A0]">
        Nenhuma seleção carregada nesta temporada.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1520px] space-y-4 sm:space-y-5">
      {/* Hero Header Card Editorial */}
      <section
        className="overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 bg-[#1B201D]"
        style={{ borderTopColor: activeTeam.colors[0] || '#E5B869' }}
      >
        <div className="bg-[#141816] p-3.5 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3 sm:gap-4">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[3px] border-2 font-display text-lg font-extrabold uppercase sm:h-14 sm:w-14 sm:text-xl"
                style={{
                  background: `linear-gradient(135deg, ${activeTeam.colors[0]}, ${activeTeam.colors[1]})`,
                  borderColor: '#E5B869',
                  color: '#111412',
                }}
              >
                {activeTeam.shortName}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white sm:text-2xl">
                    {activeTeam.name}
                  </h2>
                  <span className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#6CC4F5] bg-[#6CC4F5]/[0.10] px-2 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wider tabular-nums text-[#6CC4F5] sm:px-2.5">
                    {activeTeam.confederation} · FIFA #{activeTeam.fifaRank}
                  </span>
                  {isUserTeam && (
                    <span className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#2EA043] bg-[#2EA043]/[0.14] px-2 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wider text-[#4ADE80] sm:px-2.5">
                      Sua Seleção
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs tabular-nums text-[#9EA6A0]">
                  Técnico: <strong className="text-white">{activeTeam.coachName}</strong> · Esquema{' '}
                  {activeTeam.formation} · {activeTeam.rankingPoints} pts FIFA · Pressão:{' '}
                  {activeTeam.federationPressure}%
                </p>
              </div>
            </div>

            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <select
                aria-label="Selecionar seleção para visualizar"
                value={activeTeam.id}
                onChange={(e) => setViewingTeamId(e.target.value)}
                className="focus-ring min-h-[42px] w-full rounded-[3px] border border-white/[0.10] bg-[#1B201D] px-3 py-2 text-xs font-semibold text-white sm:min-h-0 sm:w-auto"
              >
                {nationalTeams.map((nt) => (
                  <option key={nt.id} value={nt.id}>
                    #{nt.fifaRank} {nt.name} ({nt.confederation})
                  </option>
                ))}
              </select>

              {nextUnplayedWindowDay !== null && (
                <button
                  type="button"
                  onClick={onSimulateNextWindow}
                  className="btn-confirm focus-ring inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-[3px] px-3.5 py-2 text-xs font-bold uppercase tracking-wider sm:min-h-0 sm:w-auto"
                >
                  <PlayArrowIcon className="h-3.5 w-3.5" filled />
                  <span>Simular Data FIFA (Dia {nextUnplayedWindowDay})</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* KPI Bar Editorial */}
        <div className="grid grid-cols-2 gap-2 border-t border-white/[0.08] p-3.5 text-xs tabular-nums sm:grid-cols-4 sm:gap-3 sm:p-4">
          <div className="rounded-[3px] border border-white/[0.08] border-t-2 border-t-white/30 bg-[#141816] p-2.5 sm:p-3">
            <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#9EA6A0]">Convocados</div>
            <div className="mt-0.5 font-display text-xl font-extrabold text-white sm:text-2xl">
              {activeTeam.calledUpPlayerIds.length} / 23
            </div>
          </div>
          <div className="rounded-[3px] border border-white/[0.08] border-t-2 border-t-[#6CC4F5] bg-[#141816] p-2.5 sm:p-3">
            <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#9EA6A0]">Elenco Elegível</div>
            <div className="mt-0.5 font-display text-xl font-extrabold text-[#6CC4F5] sm:text-2xl">
              {eligiblePool.length} atletas
            </div>
          </div>
          <div className="rounded-[3px] border border-white/[0.08] border-t-2 border-t-[#2EA043] bg-[#141816] p-2.5 sm:p-3">
            <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#9EA6A0]">Confiança da Torcida</div>
            <div className="mt-0.5 font-display text-xl font-extrabold text-[#4ADE80] sm:text-2xl">
              {activeTeam.fanConfidence}%
            </div>
          </div>
          <div className="rounded-[3px] border border-white/[0.08] border-t-2 border-t-[#E5B869] bg-[#141816] p-2.5 sm:p-3">
            <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#9EA6A0]">Modo de Carreira</div>
            <div className="mt-1 text-xs font-bold text-[#E5B869] sm:text-sm">
              {state.careerMode === 'dual'
                ? 'Clube + Seleção'
                : state.careerMode === 'national'
                  ? 'Seleção Exclusiva'
                  : 'Clube (Seleções Ativas)'}
            </div>
          </div>
        </div>

        {feedback && (
          <div className="px-3.5 pb-3.5 sm:px-4 sm:pb-4">
            <div
              role="status"
              className="rounded-[3px] border border-[#6CC4F5]/35 border-l-[3px] border-l-[#6CC4F5] bg-[#6CC4F5]/10 px-3.5 py-2 text-xs font-semibold text-[#6CC4F5]"
            >
              {sanitizeUiText(feedback)}
            </div>
          </div>
        )}
      </section>

      {/* Sub-abas horizontais editoriais */}
      <nav
        aria-label="Seções da seleção"
        className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-white/[0.10] bg-[#141816]/70 px-2.5 sm:flex-nowrap sm:gap-6 sm:overflow-x-auto sm:px-3"
      >
        {(
          [
            ['callup', 'Convocação', 'Convocação e Elegíveis', StaffGroupIcon],
            ['calendar', 'Data FIFA', 'Calendário Data FIFA e Torneios', CalendarMatchIcon],
            ['ranking', 'Ranking FIFA', 'Ranking FIFA das Seleções', WorldLeagueIcon],
          ] as const
        ).map(([id, shortLabel, fullLabel, Icon]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`focus-ring relative -mb-px inline-flex min-h-[38px] shrink-0 items-center gap-1.5 border-b-2 whitespace-nowrap py-2 text-[11px] uppercase tracking-[0.1em] transition-colors sm:text-xs ${
                active
                  ? 'border-[#E5B869] font-bold text-white'
                  : 'border-transparent font-semibold text-[#8B948E] hover:text-white/85'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#E5B869]' : 'text-current'}`} aria-hidden="true" />
              <span className="sm:hidden">{shortLabel}</span>
              <span className="hidden sm:inline">{fullLabel}</span>
            </button>
          );
        })}
      </nav>

      {tab === 'callup' && (
        <div className="space-y-4 sm:space-y-5">
          {/* Top Full-Width: Current 23-Man Called-Up Squad in spacious multi-column grid */}
          <section className="overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 border-t-[#2EA043] bg-[#1B201D]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#141816] px-4 py-3 sm:px-5">
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#4ADE80]">
                  CONVOCAÇÃO ATUAL
                </span>
                <h3 className="flex items-center gap-1.5 font-display text-base font-extrabold uppercase tracking-wide text-white sm:text-lg">
                  <PlayerCallupIcon className="h-4 w-4 text-[#4ADE80]" />
                  <span>Lista Oficial ({calledList.length}/23)</span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onAutoPickSquad(activeTeam.id)}
                className="focus-ring inline-flex min-h-[36px] items-center gap-1 rounded-[2px] border border-[#E5B869]/40 bg-[#E5B869]/12 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A] transition-colors hover:bg-[#E5B869] hover:text-[#111412] sm:min-h-0"
              >
                <AutoSparkIcon className="h-3.5 w-3.5" />
                <span>Auto-Convocar 23</span>
              </button>
            </div>

            {calledList.length === 0 ? (
              <p className="px-4 py-5 text-xs text-[#9EA6A0] sm:px-5">
                Nenhum atleta convocado ainda. Use Auto-Convocar 23 ou selecione na lista de elegíveis abaixo.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 p-3.5 sm:grid-cols-2 sm:p-4 lg:grid-cols-3">
                {calledList.map((entry) => {
                  const ratingText =
                    entry.player.appearances > 0 && entry.player.averageRating > 0
                      ? entry.player.averageRating.toFixed(1)
                      : '—';
                  return (
                    <div
                      key={entry.player.id}
                      className="flex items-center justify-between gap-2.5 rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#2EA043] bg-[#141816] px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="shrink-0 rounded-[2px] border border-white/[0.08] bg-[#1B201D] px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none text-[#6CC4F5]">
                            {POSITION_LABEL_PT[entry.player.position]}
                          </span>
                          <span className="truncate font-semibold text-white">{entry.player.name}</span>
                          {activeTeam.captainId === entry.player.id && (
                            <span className="shrink-0 rounded-[2px] bg-[#E5B869]/20 px-1 py-0.5 text-[9px] font-extrabold text-[#E5B869]">
                              C
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums text-[#9EA6A0]">
                          <span className="font-semibold text-white/80">{entry.clubShortName}</span>
                          <span>{entry.player.age}a</span>
                          <span>
                            OVR <strong className="text-[#E5B869]">{entry.player.overall}</strong>
                          </span>
                          <span>
                            {entry.player.appearances}J · {entry.player.goals}G · {entry.player.assists}A
                          </span>
                          <span>
                            Nota <strong className="text-[#4ADE80]">{ratingText}</strong>
                          </span>
                          <span>
                            Cond.{' '}
                            <strong
                              className={
                                entry.player.injuredDays > 0
                                  ? 'text-[#F87171]'
                                  : entry.player.stamina >= 80
                                    ? 'text-[#36D399]'
                                    : 'text-[#FFC53D]'
                              }
                            >
                              {entry.player.injuredDays > 0
                                ? `DM`
                                : `${Math.round(entry.player.stamina)}%`}
                            </strong>
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Cortar ${entry.player.name} da convocação`}
                        onClick={() => onToggleCallUp(activeTeam.id, entry.player.id)}
                        className="focus-ring inline-flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center rounded-[2px] border border-[#EF4444]/40 bg-[#EF4444]/10 px-2 py-1.5 text-[11px] font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/20"
                        title="Cortar da convocação"
                      >
                        <PlayerRemoveIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Bottom Full-Width: Spacious Eligible Player Pool Browser */}
          <section className="overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 border-t-[#6CC4F5] bg-[#1B201D]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#141816] px-4 py-3 sm:px-5">
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#6CC4F5]">
                  BANCO DE OBSERVAÇÃO
                </span>
                <h3 className="flex items-center gap-1.5 font-display text-base font-extrabold uppercase tracking-wide text-white sm:text-lg">
                  <NationalCrestIcon className="h-4 w-4 text-[#6CC4F5]" />
                  <span>Atletas Elegíveis ({filteredPool.length})</span>
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="flex items-center gap-1.5 text-[11px] text-[#9EA6A0]">
                  <span>Naturalização:</span>
                  <select
                    value={activeTeam.naturalizationRule}
                    onChange={(e) =>
                      onSetNaturalizationRule(activeTeam.id, e.target.value as 'padrao' | 'flexivel')
                    }
                    className="min-h-[36px] rounded-[2px] border border-white/[0.10] bg-[#1B201D] px-2.5 py-1 text-xs text-white sm:min-h-0"
                  >
                    <option value="padrao">Padrão (Nacionalidade)</option>
                    <option value="flexivel">Flexível (Atua no País)</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="p-3.5 sm:p-5">
              <div className="flex flex-wrap gap-2">
                <label className="relative min-w-[200px] flex-1">
                  <ScoutGlassIcon className="pointer-events-none absolute top-3 left-3 h-3.5 w-3.5 text-[#8B948E] sm:top-2.5" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar jogador ou clube..."
                    className="focus-ring min-h-[42px] w-full rounded-[2px] border border-white/[0.10] bg-[#141816] py-2 pr-3 pl-8 text-xs text-white placeholder:text-[#8B948E] sm:min-h-0"
                  />
                </label>
                <select
                  value={posFilter}
                  onChange={(e) => setPosFilter(e.target.value)}
                  className="focus-ring min-h-[42px] rounded-[2px] border border-white/[0.10] bg-[#141816] px-3 py-2 text-xs text-white sm:min-h-0"
                >
                  <option value="ALL">Todas posições</option>
                  {(['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'] as PlayerPosition[]).map((pos) => (
                    <option key={pos} value={pos}>
                      {POSITION_LABEL_PT[pos]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {(
                  [
                    ['ALL', 'Todos'],
                    ['CALLED', 'Convocados'],
                    ['AVAILABLE', 'Disponíveis'],
                    ['UNAVAILABLE', 'DM / Suspensos'],
                  ] as const
                ).map(([id, label]) => (
                  <FilterChip
                    key={id}
                    label={label}
                    active={statusFilter === id}
                    onClick={() => setStatusFilter(id)}
                  />
                ))}
              </div>

              <div className="mt-3.5">
                <DataTable
                  ariaLabel="Tabela de atletas elegíveis para a seleção"
                  rows={sortedPool.slice(0, 100)}
                  columns={poolColumns}
                  getRowId={(e) => e.player.id}
                  sort={poolSort}
                  onToggleSort={togglePoolSort}
                  densityMode={responsive.isLandscapeMobile ? 'essencial' : 'completo'}
                  compact={responsive.isLandscapeMobile}
                  maxHeightClass="max-h-[640px]"
                  emptyTitle="Nenhum atleta encontrado"
                  emptyDescription="Ajuste os filtros de posição, situação ou busca."
                />
              </div>
            </div>
          </section>
        </div>
      )}

      {tab === 'calendar' && (
        <section className="overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 border-t-[#6CC4F5] bg-[#1B201D]">
          <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] bg-[#141816] px-3.5 py-3 sm:px-5 sm:py-3.5">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#6CC4F5]">
                CALENDÁRIO DATA FIFA
              </span>
              <h3 className="font-display text-base font-extrabold uppercase tracking-wide text-white sm:text-lg">
                Agenda Internacional — {activeTeam.name}
              </h3>
            </div>
            <span className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#6CC4F5] bg-[#1B201D] px-2.5 py-1 text-xs font-bold tabular-nums text-[#6CC4F5]">
              {state.seasonYear}
            </span>
          </div>
          <div className="divide-y divide-white/[0.06] px-3.5 py-1 sm:px-5">
            {teamFixtures.map((fix) => {
              const home = teamById.get(fix.homeTeamId);
              const away = teamById.get(fix.awayTeamId);
              return (
                <div
                  key={fix.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs sm:py-3.5"
                >
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.1em] tabular-nums text-[#6CC4F5]">
                      {sanitizeUiText(fix.competitionName)} · {sanitizeUiText(fix.stageLabel)} ·{' '}
                      {formatCareerDate(fix.day, state.seasonYear)}
                    </div>
                    <div className="mt-1 font-display text-base font-extrabold uppercase text-white sm:text-lg">
                      {home?.name ?? fix.homeTeamId}{' '}
                      <span className="mx-1.5 tabular-nums text-[#E5B869] sm:mx-2">
                        {fix.played ? `${fix.homeGoals} × ${fix.awayGoals}` : 'vs'}
                      </span>{' '}
                      {away?.name ?? fix.awayTeamId}
                    </div>
                    {fix.played && fix.scorers.length > 0 && (
                      <div className="mt-1 text-[11px] text-[#9EA6A0]">
                        Gols: {fix.scorers.map((s) => `${s.playerName} (${s.minute}')`).join(', ')}
                      </div>
                    )}
                  </div>
                  <span
                    className={`rounded-[2px] border border-white/[0.08] border-l-[3px] px-2.5 py-1 text-[10px] font-bold uppercase leading-none tracking-wider tabular-nums ${
                      fix.played
                        ? 'border-l-[#2EA043] bg-[#2EA043]/[0.12] text-[#4ADE80]'
                        : 'border-l-[#E5B869] bg-[#E5B869]/[0.12] text-[#FDE68A]'
                    }`}
                  >
                    {fix.played ? 'Encerrado' : `Dia ${fix.day}`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {tab === 'ranking' && (
        <section className="overflow-hidden rounded-[4px] border border-white/[0.08] border-t-2 border-t-[#E5B869] bg-[#1B201D]">
          <header className="flex items-center justify-between gap-4 border-b border-white/[0.08] bg-[#141816] px-3.5 py-3 sm:px-5 sm:py-3.5">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B869]">
                CLASSIFICAÇÃO INTERNACIONAL
              </span>
              <h3 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                Ranking FIFA Mundial
              </h3>
            </div>
            <span className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#E5B869] bg-[#1B201D] px-2.5 py-1 text-xs font-bold tabular-nums text-[#E5B869]">
              {state.seasonYear}
            </span>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.10] bg-[#141816] text-[10px] font-bold uppercase tracking-[0.14em] text-[#9EA6A0]">
                  <th
                    scope="col"
                    aria-sort={rankingSort.key === 'fifaRank' ? (rankingSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="py-2.5 pr-1.5 pl-3.5 sm:py-3 sm:pr-2 sm:pl-5"
                  >
                    {renderRankingSortButton('fifaRank', '#', 'asc')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={rankingSort.key === 'name' ? (rankingSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="px-2 py-2.5 sm:px-3 sm:py-3"
                  >
                    {renderRankingSortButton('name', 'Seleção', 'asc')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={rankingSort.key === 'confederation' ? (rankingSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="hidden px-3 py-3 sm:table-cell"
                  >
                    {renderRankingSortButton('confederation', 'Confederação', 'asc')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={rankingSort.key === 'coachName' ? (rankingSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="hidden px-3 py-3 sm:table-cell"
                  >
                    {renderRankingSortButton('coachName', 'Técnico', 'asc')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={rankingSort.key === 'reputation' ? (rankingSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="hidden px-3 py-3 text-right md:table-cell"
                  >
                    {renderRankingSortButton('reputation', 'Força', 'desc', 'right')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={rankingSort.key === 'rankingPoints' ? (rankingSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="py-2.5 pr-3.5 pl-2 text-right text-[#6CC4F5] sm:px-3 sm:py-3"
                  >
                    {renderRankingSortButton('rankingPoints', 'Pts FIFA', 'desc', 'right', 'text-[#6CC4F5]')}
                  </th>
                  <th
                    scope="col"
                    aria-sort={rankingSort.key === 'fanConfidence' ? (rankingSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="hidden py-3 pr-5 pl-3 text-right text-[#4ADE80] sm:table-cell"
                  >
                    {renderRankingSortButton('fanConfidence', 'Confiança', 'desc', 'right', 'text-[#4ADE80]')}
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {sortedNationalTeams.map((nt) => {
                    const isUserNt = nt.id === state.userNationalTeamId;
                    return (
                      <tr
                        key={nt.id}
                        className={`h-11 border-b border-white/[0.06] last:border-b-0 transition-colors ${
                          isUserNt
                            ? 'bg-[#2EA043]/[0.14] text-white'
                            : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <td
                          className="py-2 pr-1.5 pl-3.5 font-bold sm:pr-2 sm:pl-5"
                          style={{
                            borderLeft: isUserNt
                              ? '4px solid #2EA043'
                              : nt.fifaRank <= 3
                                ? '3px solid #E5B869'
                                : '3px solid transparent',
                          }}
                        >
                          <span className={nt.fifaRank <= 3 ? 'text-[#E5B869]' : 'text-[#9EA6A0]'}>
                            {nt.fifaRank}º
                          </span>
                        </td>
                        <td className="px-2 py-2 sm:px-3">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-white">{nt.name}</span>
                            {isUserNt && (
                              <span className="rounded-[2px] border border-white/[0.08] border-l-2 border-l-[#2EA043] bg-[#141816] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#4ADE80]">
                                Sua
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#8B948E] sm:hidden">
                            {nt.confederation} · {nt.coachName}
                          </div>
                        </td>
                        <td className="hidden px-3 py-2 text-[#9EA6A0] sm:table-cell">{nt.confederation}</td>
                        <td className="hidden px-3 py-2 text-[#C6CEC8] sm:table-cell">{nt.coachName}</td>
                        <td className="hidden px-3 py-2 text-right font-semibold text-[#E5B869] md:table-cell">
                          {nt.reputation}
                        </td>
                        <td className="py-2 pr-3.5 pl-2 text-right font-extrabold whitespace-nowrap text-[#6CC4F5] sm:px-3">
                          {nt.rankingPoints}
                        </td>
                        <td className="hidden py-2 pr-5 pl-3 text-right font-bold text-[#4ADE80] sm:table-cell">
                          {nt.fanConfidence}%
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
