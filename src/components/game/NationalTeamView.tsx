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
      name: (r) => r.player.name,
      age: (r) => r.player.age,
      overall: (r) => r.player.overall,
      potential: (r) => r.player.potential,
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
        sortable: false,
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
        label: 'Id.',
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
          <span className="tabular-nums text-white/80">{e.player.averageRating.toFixed(1)}</span>
        ),
      },
      {
        id: 'caps',
        label: 'J / G Int.',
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
              className={`focus-ring min-h-[32px] rounded-[8px] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                isCalled
                  ? 'border border-[#10B981]/50 bg-[#10B981]/20 text-[#10B981]'
                  : 'border border-[#6CC4F5]/40 bg-[#6CC4F5]/15 text-[#6CC4F5] hover:bg-[#6CC4F5]/25'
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
        <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3 sm:gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[#FFC53D]/40 bg-white/[0.04] text-[#FFC53D] sm:h-12 sm:w-12">
                <WorldLeagueIcon className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white sm:text-2xl">
                  Convites de Seleções
                </h2>
                <p className="mt-0.5 text-xs text-white/60">
                  O comando de uma seleção é conquistado em campo. Federações observam suas campanhas, vitórias e títulos no clube.
                </p>
              </div>
            </div>

            <div className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#60A5FA] bg-[#60A5FA]/[0.09] px-3 py-1.5 text-xs font-semibold tabular-nums text-[#93C5FD] sm:px-3.5">
              Reputação Internacional: {coachMerit.reputation}
            </div>
          </div>

          {feedback && (
            <div
              role="status"
              className="mt-3 rounded-[10px] border border-[#6CC4F5]/35 bg-[#6CC4F5]/10 px-3.5 py-2.5 text-xs font-semibold text-[#6CC4F5] sm:mt-4"
            >
              {sanitizeUiText(feedback)}
            </div>
          )}
        </section>

        {pendingInvites.length > 0 ? (
          <section className="space-y-3.5 rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:space-y-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <InboxEnvelopeIcon className="h-4 w-4 text-[#FFC53D]" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                  Propostas Oficiais Pendentes ({pendingInvites.length})
                </h3>
              </div>
              <span className="text-[11px] text-white/50">
                Responda antes do prazo expirar
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {pendingInvites.map((invite) => {
                const nt = teamById.get(invite.nationalTeamId);
                const tierMeta = INVITE_TIER_META[invite.tier];
                const daysLeft = Math.max(0, invite.expiresDay - state.currentDay);
                return (
                  <article
                    key={invite.id}
                    className="flex flex-col justify-between gap-4 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border-2 font-display text-base font-bold uppercase"
                            style={{
                              background: nt
                                ? `linear-gradient(135deg, ${nt.colors[0]}, ${nt.colors[1]})`
                                : 'linear-gradient(135deg, #282B28, #151816)',
                              borderColor: '#FFC53D',
                              color: nt ? '#111412' : '#FFFFFF',
                            }}
                          >
                            {invite.shortName}
                          </div>
                          <div>
                            <h4 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                              {invite.teamName}
                            </h4>
                            <div className="text-[11px] tabular-nums text-white/55">
                              {nt
                                ? `${nt.confederation} · Ranking FIFA #${nt.fifaRank}`
                                : 'Federação Internacional'}
                            </div>
                          </div>
                        </div>

                        <span
                          className="shrink-0 rounded-[2px] border border-white/[0.08] border-l-[3px] px-2 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wider"
                          style={{
                            backgroundColor: tierMeta.bg,
                            borderLeftColor: tierMeta.color,
                            color: tierMeta.color,
                          }}
                        >
                          {tierMeta.label}
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed text-white/75">
                        {sanitizeUiText(invite.reason)}
                      </p>

                      <div className="flex items-center gap-1.5 text-[11px] tabular-nums text-white/50">
                        <ClockMatchIcon className="h-3.5 w-3.5 text-[#FFC53D]" aria-hidden="true" />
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
                        className="btn-confirm focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[9px] px-3 py-2 text-xs font-bold sm:min-h-0"
                      >
                        <CheckMarkIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Aceitar Convite</span>
                      </button>
                      {onDeclineNationalTeamInvite && (
                        <button
                          type="button"
                          onClick={() => onDeclineNationalTeamInvite(invite.id)}
                          className="focus-ring inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[9px] border border-white/[0.12] bg-white/[0.04] px-3 py-2 text-xs font-semibold text-white/80 hover:bg-white/[0.08] sm:min-h-0"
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
          <section className="space-y-3.5 rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:space-y-5 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <MedalRibbonIcon className="h-4 w-4 text-[#FFC53D]" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                  Progresso de Reputação Internacional
                </h3>
              </div>
              <span className="text-xs text-white/50">
                Nenhum convite pendente no momento
              </span>
            </div>

            <p className="text-xs leading-relaxed text-white/75">
              Continue somando bons resultados no comando do clube. Conforme sua reputação cresce com jogos, vitórias e títulos, federações de seleções emergentes, intermediárias e de elite enviarão convites oficiais para você assumir o cargo.
            </p>

            <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums sm:grid-cols-4 sm:gap-3">
              <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-3 sm:p-3.5">
                <div className="text-white/55">Jogos Disputados</div>
                <div className="mt-1 font-display text-xl font-bold text-white sm:text-2xl">{coachMerit.totalPlayed}</div>
              </div>
              <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-3 sm:p-3.5">
                <div className="text-white/55">Vitórias</div>
                <div className="mt-1 font-display text-xl font-bold text-[#10B981] sm:text-2xl">{coachMerit.won}</div>
              </div>
              <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-3 sm:p-3.5">
                <div className="text-white/55">Aproveitamento</div>
                <div className="mt-1 font-display text-xl font-bold text-[#6CC4F5] sm:text-2xl">{coachMerit.aproveitamentoPct}%</div>
              </div>
              <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-3 sm:p-3.5">
                <div className="text-white/55">Títulos Conquistados</div>
                <div className="mt-1 flex items-center gap-1.5 font-display text-xl font-bold text-[#FFC53D] sm:text-2xl">
                  <AwardsLaurelIcon className="h-4 w-4" aria-hidden="true" />
                  <span>{coachMerit.titlesCount}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 text-xs md:grid-cols-3">
              <div className="space-y-1.5 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#6CC4F5]">Seleções Emergentes</span>
                  <span
                    className="rounded-[2px] border border-white/[0.08] border-l-[3px] px-2 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wider"
                    style={
                      emergingUnlocked
                        ? { backgroundColor: 'rgba(16, 185, 129, 0.14)', borderLeftColor: '#22C55E', color: '#4ADE80' }
                        : { backgroundColor: 'rgba(255, 255, 255, 0.05)', borderLeftColor: '#64748B', color: '#A6ACA7' }
                    }
                  >
                    {emergingUnlocked ? 'No radar' : 'Em progresso'}
                  </span>
                </div>
                <p className="text-[11px] text-white/55">
                  Dispute pelo menos 6 jogos com bom aproveitamento ou conquiste seu primeiro título.
                </p>
              </div>

              <div className="space-y-1.5 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#FFC53D]">Seleções Intermediárias</span>
                  <span
                    className="rounded-[2px] border border-white/[0.08] border-l-[3px] px-2 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wider"
                    style={
                      intermediateUnlocked
                        ? { backgroundColor: 'rgba(16, 185, 129, 0.14)', borderLeftColor: '#22C55E', color: '#4ADE80' }
                        : { backgroundColor: 'rgba(255, 255, 255, 0.05)', borderLeftColor: '#64748B', color: '#A6ACA7' }
                    }
                  >
                    {intermediateUnlocked ? 'No radar' : 'Bloqueado'}
                  </span>
                </div>
                <p className="text-[11px] text-white/55">
                  Mantenha campanhas sólidas (14+ jogos em alta) ou erga troféus elevando sua reputação.
                </p>
              </div>

              <div className="space-y-1.5 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#10B981]">Seleções de Elite</span>
                  <span
                    className="rounded-[2px] border border-white/[0.08] border-l-[3px] px-2 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wider"
                    style={
                      eliteUnlocked
                        ? { backgroundColor: 'rgba(16, 185, 129, 0.14)', borderLeftColor: '#22C55E', color: '#4ADE80' }
                        : { backgroundColor: 'rgba(255, 255, 255, 0.05)', borderLeftColor: '#64748B', color: '#A6ACA7' }
                    }
                  >
                    {eliteUnlocked ? 'No radar' : 'Bloqueado'}
                  </span>
                </div>
                <p className="text-[11px] text-white/55">
                  Conquiste títulos expressivos e domine a temporada para ser procurado pelas potências mundiais.
                </p>
              </div>
            </div>
          </section>
        )}

        {nationalTeams.length > 0 && (
          <section className="overflow-hidden rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95">
            <header className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-3.5 py-3 sm:px-6 sm:py-4">
              <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                Ranking FIFA Mundial
              </h3>
              <span className="text-base font-light tabular-nums text-white/50 sm:text-lg">{state.seasonYear}</span>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-[0.1em] text-white/45 sm:tracking-[0.12em]">
                    <th className="py-2.5 pr-1.5 pl-3.5 sm:py-3 sm:pr-2 sm:pl-6">#</th>
                    <th className="px-2 py-2.5 sm:px-3 sm:py-3">Seleção</th>
                    <th className="hidden px-3 py-3 sm:table-cell">Confederação</th>
                    <th className="hidden px-3 py-3 sm:table-cell">Técnico</th>
                    <th className="py-2.5 pr-3.5 pl-2 text-right sm:py-3 sm:pr-6 sm:pl-3">Pts FIFA</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {[...nationalTeams]
                    .sort((a, b) => a.fifaRank - b.fifaRank)
                    .slice(0, 12)
                    .map((nt) => (
                      <tr
                        key={nt.id}
                        className="h-11 border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.025]"
                      >
                        <td className="py-2.5 pr-1.5 pl-3.5 font-semibold text-[#FFC53D] sm:pr-2 sm:pl-6">{nt.fifaRank}º</td>
                        <td className="px-2 py-2.5 sm:px-3">
                          <div className="font-semibold text-white">{nt.name}</div>
                          <div className="text-[11px] text-white/55 sm:hidden">
                            {nt.confederation} · {nt.coachName}
                          </div>
                        </td>
                        <td className="hidden px-3 py-2.5 text-white/60 sm:table-cell">{nt.confederation}</td>
                        <td className="hidden px-3 py-2.5 text-white/75 sm:table-cell">{nt.coachName}</td>
                        <td className="py-2.5 pr-3.5 pl-2 text-right font-bold whitespace-nowrap text-[#6CC4F5] sm:pr-6 sm:pl-3">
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
      <div className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-6 text-center text-sm text-white/70">
        Nenhuma seleção carregada nesta temporada.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-3.5 sm:space-y-5">
      {/* Hero Header Card */}
      <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] border-2 font-display text-lg font-bold uppercase shadow-lg sm:h-14 sm:w-14 sm:text-xl"
              style={{
                background: `linear-gradient(135deg, ${activeTeam.colors[0]}, ${activeTeam.colors[1]})`,
                borderColor: '#FFC53D',
                color: '#111412',
              }}
            >
              {activeTeam.shortName}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white sm:text-2xl">
                  {activeTeam.name}
                </h2>
                <span className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#60A5FA] bg-[#60A5FA]/[0.09] px-2 py-0.5 text-[10px] font-semibold leading-none tabular-nums text-[#93C5FD] sm:px-2.5 sm:text-[11px]">
                  {activeTeam.confederation} · FIFA #{activeTeam.fifaRank}
                </span>
                {isUserTeam && (
                  <span className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#22C55E] bg-[#22C55E]/[0.10] px-2 py-0.5 text-[10px] font-semibold leading-none text-[#4ADE80] sm:px-2.5 sm:text-[11px]">
                    Sua Seleção
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs tabular-nums text-white/60">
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
              className="focus-ring min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-3 py-2 text-xs font-semibold text-white sm:min-h-0 sm:w-auto"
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
                className="btn-confirm focus-ring inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[9px] px-3.5 py-2 text-xs font-bold sm:min-h-0 sm:w-auto"
              >
                <PlayArrowIcon className="h-3.5 w-3.5" filled />
                <span>Simular Data FIFA (Dia {nextUnplayedWindowDay})</span>
              </button>
            )}
          </div>
        </div>

        {/* KPI Bar */}
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/[0.08] pt-3 text-xs tabular-nums sm:mt-4 sm:grid-cols-4 sm:gap-3 sm:pt-4">
          <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-2.5 sm:p-3">
            <div className="text-white/55">Convocados</div>
            <div className="mt-0.5 font-display text-xl font-bold text-white sm:text-2xl">
              {activeTeam.calledUpPlayerIds.length} / 23
            </div>
          </div>
          <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-2.5 sm:p-3">
            <div className="text-white/55">Elenco Elegível</div>
            <div className="mt-0.5 font-display text-xl font-bold text-[#6CC4F5] sm:text-2xl">
              {eligiblePool.length} atletas
            </div>
          </div>
          <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-2.5 sm:p-3">
            <div className="text-white/55">Confiança da Torcida</div>
            <div className="mt-0.5 font-display text-xl font-bold text-[#10B981] sm:text-2xl">
              {activeTeam.fanConfidence}%
            </div>
          </div>
          <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-2.5 sm:p-3">
            <div className="text-white/55">Modo de Carreira</div>
            <div className="mt-1 text-xs font-bold text-[#FFC53D] sm:text-sm">
              {state.careerMode === 'dual'
                ? 'Clube + Seleção'
                : state.careerMode === 'national'
                  ? 'Seleção Exclusiva'
                  : 'Clube (Seleções Ativas)'}
            </div>
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className="mt-3 rounded-[10px] border border-[#6CC4F5]/35 bg-[#6CC4F5]/10 px-3.5 py-2 text-xs font-semibold text-[#6CC4F5]"
          >
            {sanitizeUiText(feedback)}
          </div>
        )}
      </section>

      {/* Sub-abas horizontais com wrap fluido no mobile */}
      <nav
        aria-label="Seções da seleção"
        className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-white/[0.08] px-0.5 pb-1 sm:flex-nowrap sm:gap-6 sm:overflow-x-auto sm:px-1 sm:pb-2.5"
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
              className={`focus-ring relative -mb-px inline-flex min-h-[38px] shrink-0 items-center gap-1.5 border-b-2 whitespace-nowrap pb-1.5 text-xs transition-colors sm:min-h-0 sm:border-b-0 sm:pb-1 sm:text-sm ${
                active
                  ? 'border-white font-bold text-white'
                  : 'border-transparent font-medium text-white/45 hover:text-white/80'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sm:hidden">{shortLabel}</span>
              <span className="hidden sm:inline">{fullLabel}</span>
              {active && (
                <span
                  className="absolute right-0 -bottom-[11px] left-0 hidden h-[2px] rounded-full bg-white sm:block"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </nav>

      {tab === 'callup' && (
        <div className="grid grid-cols-1 gap-3.5 sm:gap-5 lg:grid-cols-12">
          {/* Left: Current 23-Man Called-Up Squad */}
          <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-4 lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <h3 className="flex items-center gap-1.5 font-display text-base font-bold uppercase tracking-wide text-white">
                <PlayerCallupIcon className="h-4 w-4 text-[#10B981]" />
                <span>Lista Oficial ({calledList.length}/23)</span>
              </h3>
              <button
                type="button"
                onClick={() => onAutoPickSquad(activeTeam.id)}
                className="focus-ring inline-flex min-h-[38px] items-center gap-1 rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-[#FFC53D] hover:bg-white/[0.08] sm:min-h-0"
              >
                <AutoSparkIcon className="h-3.5 w-3.5" />
                <span>Auto-Convocar 23</span>
              </button>
            </div>

            <div className="mt-2 max-h-[460px] divide-y divide-white/[0.06] overflow-y-auto pr-1">
              {calledList.map((entry) => (
                <div
                  key={entry.player.id}
                  className="flex items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#60A5FA] bg-[#60A5FA]/[0.09] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[#93C5FD]">
                        {POSITION_LABEL_PT[entry.player.position]}
                      </span>
                      <span className="truncate font-semibold text-white">{entry.player.name}</span>
                      {activeTeam.captainId === entry.player.id && (
                        <span className="text-[10px] font-bold text-[#FFC53D]">(C)</span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] tabular-nums text-white/55">
                      {entry.clubShortName} · {entry.player.age}a · OVR {entry.player.overall} ·{' '}
                      {entry.player.internationalCaps ?? 0} jogos /{' '}
                      {entry.player.internationalGoals ?? 0}G
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Cortar ${entry.player.name} da convocação`}
                    onClick={() => onToggleCallUp(activeTeam.id, entry.player.id)}
                    className="focus-ring inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[9px] border border-[#EF4444]/40 bg-[#EF4444]/10 px-2 py-1.5 text-[11px] font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/20 sm:min-h-0 sm:min-w-0"
                    title="Cortar da convocação"
                  >
                    <PlayerRemoveIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Right: Eligible Player Pool Browser */}
          <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <h3 className="flex items-center gap-1.5 font-display text-base font-bold uppercase tracking-wide text-white">
                <NationalCrestIcon className="h-4 w-4 text-[#6CC4F5]" />
                <span>Atletas Elegíveis ({filteredPool.length})</span>
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="flex items-center gap-1.5 text-[11px] text-white/60">
                  <span>Naturalização:</span>
                  <select
                    value={activeTeam.naturalizationRule}
                    onChange={(e) =>
                      onSetNaturalizationRule(activeTeam.id, e.target.value as 'padrao' | 'flexivel')
                    }
                    className="min-h-[38px] rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2.5 py-1 text-xs text-white sm:min-h-0"
                  >
                    <option value="padrao">Padrão (Nacionalidade)</option>
                    <option value="flexivel">Flexível (Atua no País)</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <label className="relative min-w-[160px] flex-1">
                <ScoutGlassIcon className="pointer-events-none absolute top-3 left-3 h-3.5 w-3.5 text-white/45 sm:top-2.5" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar jogador ou clube..."
                  className="focus-ring min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] py-2 pr-3 pl-8 text-xs text-white placeholder:text-white/40 sm:min-h-0"
                />
              </label>
              <select
                value={posFilter}
                onChange={(e) => setPosFilter(e.target.value)}
                className="focus-ring min-h-[44px] rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-3 py-2 text-xs text-white sm:min-h-0"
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

            <div className="mt-3">
              <DataTable
                ariaLabel="Tabela de atletas elegíveis para a seleção"
                rows={sortedPool.slice(0, 80)}
                columns={poolColumns}
                getRowId={(e) => e.player.id}
                sort={poolSort}
                onToggleSort={togglePoolSort}
                densityMode={responsive.isLandscapeMobile ? 'essencial' : 'completo'}
                compact={responsive.isLandscapeMobile}
                maxHeightClass="max-h-[410px]"
                emptyTitle="Nenhum atleta encontrado"
                emptyDescription="Ajuste os filtros de posição, situação ou busca."
              />
            </div>
          </section>
        </div>
      )}

      {tab === 'calendar' && (
        <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] pb-3 sm:pb-3.5">
            <h3 className="font-display text-base font-bold uppercase tracking-wide text-white sm:text-lg">
              Agenda Internacional — {activeTeam.name}
            </h3>
            <span className="text-base font-light tabular-nums text-white/50 sm:text-lg">{state.seasonYear}</span>
          </div>
          <div className="mt-3 divide-y divide-white/[0.06]">
            {teamFixtures.map((fix) => {
              const home = teamById.get(fix.homeTeamId);
              const away = teamById.get(fix.awayTeamId);
              return (
                <div
                  key={fix.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs sm:py-3.5"
                >
                  <div>
                    <div className="text-[11px] font-medium tabular-nums text-[#6CC4F5]">
                      {sanitizeUiText(fix.competitionName)} · {sanitizeUiText(fix.stageLabel)} ·{' '}
                      {formatCareerDate(fix.day, state.seasonYear)}
                    </div>
                    <div className="mt-1 font-display text-base font-bold uppercase text-white sm:text-lg">
                      {home?.name ?? fix.homeTeamId}{' '}
                      <span className="mx-1.5 tabular-nums text-[#FFC53D] sm:mx-2">
                        {fix.played ? `${fix.homeGoals} × ${fix.awayGoals}` : 'vs'}
                      </span>{' '}
                      {away?.name ?? fix.awayTeamId}
                    </div>
                    {fix.played && fix.scorers.length > 0 && (
                      <div className="mt-1 text-[11px] text-white/55">
                        Gols: {fix.scorers.map((s) => `${s.playerName} (${s.minute}')`).join(', ')}
                      </div>
                    )}
                  </div>
                  <span
                    className={`rounded-[2px] border border-white/[0.08] border-l-[3px] px-2.5 py-1 text-[11px] font-semibold leading-none tabular-nums ${
                      fix.played
                        ? 'border-l-[#22C55E] bg-[#22C55E]/[0.10] text-[#4ADE80]'
                        : 'border-l-[#F59E0B] bg-[#F59E0B]/[0.10] text-[#FBBF24]'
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
        <section className="overflow-hidden rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95">
          <header className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-3.5 py-3 sm:px-6 sm:py-4">
            <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
              Ranking FIFA Mundial
            </h3>
            <span className="text-base font-light tabular-nums text-white/50 sm:text-lg">{state.seasonYear}</span>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-[0.1em] text-white/45 sm:tracking-[0.12em]">
                  <th className="py-2.5 pr-1.5 pl-3.5 sm:py-3 sm:pr-2 sm:pl-6">#</th>
                  <th className="px-2 py-2.5 sm:px-3 sm:py-3">Seleção</th>
                  <th className="hidden px-3 py-3 sm:table-cell">Confederação</th>
                  <th className="hidden px-3 py-3 sm:table-cell">Técnico</th>
                  <th className="py-2.5 pr-3.5 pl-2 text-right sm:px-3 sm:py-3">Pts FIFA</th>
                  <th className="hidden py-3 pr-6 pl-3 text-right sm:table-cell">Torcida</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {[...nationalTeams]
                  .sort((a, b) => a.fifaRank - b.fifaRank)
                  .map((nt) => (
                    <tr
                      key={nt.id}
                      className={`h-11 border-b border-white/[0.06] last:border-b-0 ${
                        nt.id === state.userNationalTeamId
                          ? 'bg-white/[0.06] text-white'
                          : 'hover:bg-white/[0.025]'
                      }`}
                    >
                      <td className="py-2.5 pr-1.5 pl-3.5 font-semibold text-[#FFC53D] sm:pr-2 sm:pl-6">{nt.fifaRank}º</td>
                      <td className="px-2 py-2.5 sm:px-3">
                        <div className="font-semibold text-white">{nt.name}</div>
                        <div className="text-[11px] text-white/55 sm:hidden">
                          {nt.confederation} · {nt.coachName}
                        </div>
                      </td>
                      <td className="hidden px-3 py-2.5 text-white/60 sm:table-cell">{nt.confederation}</td>
                      <td className="hidden px-3 py-2.5 text-white/75 sm:table-cell">{nt.coachName}</td>
                      <td className="py-2.5 pr-3.5 pl-2 text-right font-bold whitespace-nowrap text-[#6CC4F5] sm:px-3">
                        {nt.rankingPoints}
                      </td>
                      <td className="hidden py-2.5 pr-6 pl-3 text-right font-semibold text-[#10B981] sm:table-cell">
                        {nt.fanConfidence}%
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
