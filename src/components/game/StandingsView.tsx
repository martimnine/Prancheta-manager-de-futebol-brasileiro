import { Fragment, useMemo, useState } from 'react';
import { Award, Trophy } from 'lucide-react';
import { computeStandings } from '../../game/matchEngine';
import { getUserClub } from '../../game/simulationLoop';
import type { Club, CompetitionState, GameState } from '../../game/types';
import { POSITION_LABEL_PT, formatCareerDate } from '../../game/worldGenerator';
import { ClubCrest } from './ClubCrest';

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
      <svg
        viewBox="0 0 16 16"
        className="h-2.5 w-2.5 fill-current"
        aria-hidden="true"
      >
        <path d="M8 1.35l1.95 4.02 4.43.62-3.22 3.1.78 4.41L8 11.4l-3.94 2.1.78-4.41-3.22-3.1 4.43-.62L8 1.35z" />
      </svg>
    </span>
  );
}

interface ZoneDividerSpec {
  label: string;
  accentColor: string;
}

function getZoneDividerAfterRank(
  rank: number,
  totalClubs: number,
  isState: boolean,
  isTwentyClubs: boolean
): ZoneDividerSpec | null {
  if (isState) {
    if (rank === 2 && totalClubs > 2) {
      return { label: 'Final Estadual', accentColor: 'rgba(16, 185, 129, 0.45)' };
    }
    return null;
  }

  if (isTwentyClubs) {
    if (rank === 4) {
      return {
        label: 'Libertadores · Fase de Grupos',
        accentColor: 'rgba(16, 185, 129, 0.45)',
      };
    }
    if (rank === 6) {
      return {
        label: 'Pré-Libertadores',
        accentColor: 'rgba(108, 196, 245, 0.42)',
      };
    }
    if (rank === 12) {
      return {
        label: 'Sul-Americana',
        accentColor: 'rgba(245, 158, 11, 0.38)',
      };
    }
    if (rank === 16) {
      return {
        label: 'Zona de Rebaixamento',
        accentColor: 'rgba(239, 68, 68, 0.48)',
      };
    }
    return null;
  }

  if (rank === 4 && totalClubs > 4) {
    return {
      label: 'Acesso à Série A',
      accentColor: 'rgba(16, 185, 129, 0.45)',
    };
  }
  if (totalClubs >= 8 && rank === totalClubs - 2) {
    return {
      label: 'Zona de Rebaixamento',
      accentColor: 'rgba(239, 68, 68, 0.48)',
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
    <div className="mx-auto max-w-[1120px] space-y-5">
      {/* Sub-navegação horizontal limpa estilo EA FC / Console Clean */}
      {orderedCompetitions.length > 1 && (
        <nav
          aria-label="Seletor de competições"
          className="flex items-center gap-6 overflow-x-auto border-b border-white/[0.08] px-1 pb-2.5"
        >
          {orderedCompetitions.map((comp) => {
            const active = comp.id === compId;
            const isUserIn = comp.clubIds.includes(userClub.id);
            return (
              <button
                key={comp.id}
                type="button"
                onClick={() => setSelectedCompId(comp.id)}
                className={`focus-ring relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap pb-1 text-sm transition-colors ${
                  active
                    ? 'font-bold text-white'
                    : 'font-medium text-white/45 hover:text-white/80'
                }`}
              >
                <span>{sanitizeUiText(comp.shortName ?? comp.name)}</span>
                {isUserIn && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      active ? 'bg-[#10B981]' : 'bg-[#10B981]/50'
                    }`}
                    aria-hidden="true"
                  />
                )}
                {active && (
                  <span
                    className="absolute right-0 -bottom-[11px] left-0 h-[2px] rounded-full bg-white"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>
      )}

      {/* Painel Central em Vidro Fosco */}
      {isCup ? (
        <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D182A]/85 backdrop-blur-md">
          <header className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-6 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-white/[0.1] bg-white/[0.04]">
                <Award className="h-4 w-4 text-[#FFC53D]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold tracking-tight text-white">
                  {competitionTitle}
                </h1>
                <p className="text-xs text-white/50">
                  {activeComp?.status === 'finished'
                    ? `Campeão: ${clubMap.get(activeComp.championClubId ?? '')?.name ?? 'Definido'}`
                    : `${sanitizeUiText(activeComp?.currentPhase ?? 'Eliminatória')} · Jogo único com prorrogação e pênaltis`}
                </p>
              </div>
            </div>
            <span className="shrink-0 text-xl font-light tabular-nums text-white/55">
              {state.seasonYear}
            </span>
          </header>

          <div className="divide-y divide-white/[0.06] px-6 py-4">
            {cupPhases.map(([stage, matches]) => (
              <div key={stage} className="py-4 first:pt-1 last:pb-1">
                <div className="mb-3 flex items-center gap-3">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/60">
                    {sanitizeUiText(stage)}
                  </span>
                  <span className="text-[11px] tabular-nums text-white/35">
                    {matches.length} confronto{matches.length > 1 ? 's' : ''}
                  </span>
                  <div className="h-px flex-1 bg-white/[0.07]" />
                </div>

                <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
                  {matches.map((f) => {
                    const h = clubMap.get(f.homeClubId);
                    const a = clubMap.get(f.awayClubId);
                    const isUserMatch =
                      f.homeClubId === userClub.id || f.awayClubId === userClub.id;
                    return (
                      <div
                        key={f.id}
                        className={`flex items-center justify-between gap-3 border-b border-white/[0.06] px-2.5 py-3 text-xs ${
                          isUserMatch ? 'bg-white/[0.06]' : ''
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
                                  ? 'truncate font-semibold text-white'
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
                                  ? 'truncate font-semibold text-white'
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
                                <div className="text-[11px] font-medium text-[#FFC53D]">
                                  Pên. {f.penaltyHome}×{f.penaltyAway}
                                </div>
                              )}
                              {!f.decidedByPenalties && f.extraTime && (
                                <div className="text-[11px] font-medium text-[#6CC4F5]">
                                  Prorr.
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="text-[11px] text-white/45">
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
        <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D182A]/85 backdrop-blur-md">
          {/* Cabeçalho Limpo: Ícone + Título em Negrito à Esquerda, Ano em Fonte Leve à Direita */}
          <header className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-6 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-white/[0.1] bg-white/[0.04]">
                <Trophy className="h-4 w-4 text-[#FFC53D]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold tracking-tight text-white">
                  {competitionTitle}
                </h1>
                {isState && activeComp?.status === 'finished' && (
                  <p className="text-xs text-white/55">
                    Campeão: {clubMap.get(activeComp.championClubId ?? '')?.name ?? 'Definido'}
                  </p>
                )}
              </div>
            </div>
            <span className="shrink-0 text-xl font-light tabular-nums text-white/55">
              {state.seasonYear}
            </span>
          </header>

          {stateFinalFixture && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-white/[0.03] px-6 py-3 text-xs">
              <span className="font-semibold uppercase tracking-[0.12em] text-[#FFC53D]">
                Final Estadual · {formatCareerDate(stateFinalFixture.day, state.seasonYear)}
              </span>
              <div className="flex items-center gap-2 text-white">
                <span className="font-semibold">
                  {clubMap.get(stateFinalFixture.homeClubId)?.name}
                </span>
                <span className="font-display text-base font-bold tabular-nums text-white">
                  {stateFinalFixture.played
                    ? `${stateFinalFixture.homeGoals} × ${stateFinalFixture.awayGoals}`
                    : '×'}
                </span>
                <span className="font-semibold">
                  {clubMap.get(stateFinalFixture.awayClubId)?.name}
                </span>
                {stateFinalFixture.decidedByPenalties && (
                  <span className="text-[11px] font-medium tabular-nums text-[#FFC53D]">
                    (Pênaltis {stateFinalFixture.penaltyHome}×{stateFinalFixture.penaltyAway})
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Tabela Console Clean */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">
                  <th scope="col" className="w-12 py-3.5 pr-2 pl-6 text-center">
                    Pos
                  </th>
                  <th scope="col" className="py-3.5 px-3">
                    Clube
                  </th>
                  <th scope="col" className="w-12 py-3.5 px-2 text-right">
                    J
                  </th>
                  <th scope="col" className="w-12 py-3.5 px-2 text-right">
                    V
                  </th>
                  <th scope="col" className="w-12 py-3.5 px-2 text-right">
                    E
                  </th>
                  <th scope="col" className="w-12 py-3.5 px-2 text-right">
                    D
                  </th>
                  <th scope="col" className="hidden w-12 py-3.5 px-2 text-right sm:table-cell">
                    GP
                  </th>
                  <th scope="col" className="hidden w-12 py-3.5 px-2 text-right sm:table-cell">
                    GC
                  </th>
                  <th scope="col" className="w-14 py-3.5 px-2 text-right">
                    SG
                  </th>
                  <th scope="col" className="w-16 py-3.5 px-3 text-right text-white/75">
                    Pts
                  </th>
                  <th scope="col" className="hidden py-3.5 px-3 text-right md:table-cell">
                    Forma
                  </th>
                  <th scope="col" className="py-3.5 pr-6 pl-3 text-right">
                    Próximo
                  </th>
                </tr>
              </thead>
              <tbody>
                {standings.map((row, idx) => {
                  const rank = idx + 1;
                  const isUser = row.clubId === userClub.id;
                  const nextMatch = nextOpponentByClub.get(row.clubId);
                  const divider = getZoneDividerAfterRank(
                    rank,
                    standings.length,
                    isState,
                    isTwentyClubs
                  );

                  return (
                    <Fragment key={row.clubId}>
                      <tr
                        className={`h-12 border-b border-white/[0.06] transition-colors ${
                          isUser
                            ? 'bg-white/[0.06] text-white'
                            : 'text-white/75 hover:bg-white/[0.025]'
                        }`}
                      >
                        <td className="py-3 pr-2 pl-6 text-center tabular-nums">
                          <span
                            className={`text-xs font-semibold ${
                              isUser ? 'text-white' : 'text-white/55'
                            }`}
                          >
                            {rank}
                          </span>
                        </td>

                        <td className="py-3 px-3">
                          <div className="flex items-center gap-3">
                            <ClubCrest
                              shortName={row.shortName}
                              colors={row.colors}
                              pattern={row.badgePattern}
                              tier={row.tier}
                              size="sm"
                            />
                            <span
                              className={`truncate ${
                                isUser ? 'font-semibold text-white' : 'font-medium text-white/85'
                              }`}
                            >
                              {row.clubName}
                            </span>
                            {isUser && <UserStarBadge />}
                          </div>
                        </td>

                        <td className="py-3 px-2 text-right tabular-nums text-white/60">
                          {row.played}
                        </td>
                        <td className="py-3 px-2 text-right tabular-nums text-white/60">
                          {row.won}
                        </td>
                        <td className="py-3 px-2 text-right tabular-nums text-white/60">
                          {row.drawn}
                        </td>
                        <td className="py-3 px-2 text-right tabular-nums text-white/60">
                          {row.lost}
                        </td>
                        <td className="hidden py-3 px-2 text-right tabular-nums text-white/50 sm:table-cell">
                          {row.goalsFor}
                        </td>
                        <td className="hidden py-3 px-2 text-right tabular-nums text-white/50 sm:table-cell">
                          {row.goalsAgainst}
                        </td>
                        <td className="py-3 px-2 text-right tabular-nums text-white/75">
                          {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                        </td>
                        <td className="py-3 px-3 text-right text-sm font-bold tabular-nums text-white">
                          {row.points}
                        </td>

                        <td className="hidden py-3 px-3 text-right md:table-cell">
                          {row.recentForm.length === 0 ? (
                            <span className="text-white/30">—</span>
                          ) : (
                            <span className="inline-flex items-center justify-end gap-1.5 text-[11px] font-semibold">
                              {row.recentForm.slice(-5).map((res, rIdx) => (
                                <span
                                  key={rIdx}
                                  className="inline-block h-2 w-2 rounded-full"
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
                                        ? '#10B981'
                                        : res === 'D'
                                          ? '#EF4444'
                                          : 'rgba(255, 255, 255, 0.32)',
                                  }}
                                />
                              ))}
                            </span>
                          )}
                        </td>

                        <td className="py-3 pr-6 pl-3 text-right">
                          {nextMatch ? (
                            <div className="inline-flex items-center justify-end gap-2">
                              <span className="text-xs font-medium text-white/70">
                                {nextMatch.opponent.shortName}
                              </span>
                              <span className="text-[10px] text-white/35">
                                {nextMatch.isHome ? 'C' : 'F'}
                              </span>
                            </div>
                          ) : (
                            <span className="text-white/30">—</span>
                          )}
                        </td>
                      </tr>

                      {/* Faixa de zona integrada em linha (estilo "Siguiente fase") */}
                      {divider && (
                        <tr aria-hidden="true">
                          <td colSpan={12} className="px-6 py-0">
                            <div className="flex items-center gap-3 py-2">
                              <div
                                className="h-px flex-1"
                                style={{ backgroundColor: divider.accentColor }}
                              />
                              <span className="text-[11px] font-medium tracking-wide text-white/55">
                                {divider.label}
                              </span>
                              <div
                                className="h-px flex-1"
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
        </section>
      )}

      {/* Artilharia da Competição no mesmo padrão Console Clean */}
      <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D182A]/85 backdrop-blur-md">
        <header className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-6 py-4">
          <h2 className="text-base font-bold tracking-tight text-white">
            Artilharia · {competitionShort}
          </h2>
          <span className="text-sm font-light tabular-nums text-white/45">
            Top {Math.max(topScorers.length, 10)}
          </span>
        </header>

        {topScorers.length === 0 ? (
          <p className="px-6 py-6 text-xs text-white/45">
            Nenhum gol marcado ainda nesta temporada pelos clubes desta competição.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">
                  <th scope="col" className="w-12 py-3 pr-2 pl-6 text-center">
                    #
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Atleta
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Clube
                  </th>
                  <th scope="col" className="w-20 py-3 px-3 text-right text-white/75">
                    Gols
                  </th>
                  <th scope="col" className="w-24 py-3 pr-6 pl-3 text-right">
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
                      className={`h-12 border-b border-white/[0.06] last:border-b-0 ${
                        isUserClub ? 'bg-white/[0.06] text-white' : 'text-white/75'
                      }`}
                    >
                      <td className="py-3 pr-2 pl-6 text-center text-xs font-semibold tabular-nums text-white/50">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3 font-medium text-white">
                        <span className="mr-2 text-[11px] font-semibold text-[#6CC4F5]">
                          {POSITION_LABEL_PT[player.position]}
                        </span>
                        {player.name}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2 text-white/65">
                          <span>{club.name}</span>
                          {isUserClub && <UserStarBadge />}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-bold tabular-nums text-white">
                        {player.goals}
                      </td>
                      <td className="py-3 pr-6 pl-3 text-right tabular-nums text-white/55">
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
