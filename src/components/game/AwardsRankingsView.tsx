import { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Crown,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';
import { GalaTrophyIcon } from './PranchetaIcons';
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
import { Ceremony3DStage, type CeremonyPlayerInfo } from './Ceremony3DStage';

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
      className={`stadium-panel flex flex-col justify-between p-4 ${
        isUserClubWinner ? 'border border-[#10B981]/45 ring-1 ring-[#FFC53D]/25' : ''
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#FFC53D]">
            {cat.title}
          </div>
          {isUserClubWinner && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#10B981]/45 bg-[#10B981]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#10B981]">
              <Sparkles className="h-2.5 w-2.5 text-[#FFC53D]" aria-hidden="true" />
              <span>Seu Clube</span>
            </span>
          )}
        </div>
        <p className="mt-0.5 text-[11px] text-[#9EB2C9]">{cat.subtitle}</p>
        {cat.winner ? (
          <div className="mt-3 rounded-lg border border-[#FFC53D]/35 bg-[#0B1220] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate font-display text-xl font-bold uppercase text-white">
                  {cat.winner.name}
                </div>
                <div className="truncate text-xs text-[#6CC4F5]">
                  {cat.winner.clubName}
                  {cat.winner.position ? ` · ${POSITION_LABEL_PT[cat.winner.position]}` : ''}
                </div>
              </div>
              <div className="text-right tabular-nums">
                <div className="text-sm font-bold text-[#FFC53D]">{cat.winner.voteShare ?? 38}%</div>
                <div className="text-[10px] text-[#9EB2C9]">votos</div>
              </div>
            </div>
            <div className="mt-1.5 text-[11px] tabular-nums text-[#D9E2EA]">
              {cat.winner.statsSummary}
            </div>
            {isUserClubWinner && onOpenCeremony && (
              <button
                type="button"
                onClick={onOpenCeremony}
                className="focus-ring mt-2.5 inline-flex items-center gap-1.5 rounded-[9px] border border-[#FFC53D]/40 bg-[#FFC53D]/15 px-3 py-1.5 text-[11px] font-bold text-[#FFC53D] transition-colors hover:bg-[#FFC53D]/25"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Abrir Cerimônia 3D</span>
              </button>
            )}
          </div>
        ) : (
          <p className="mt-3 text-xs text-[#9EB2C9]">Aguardando jogos oficiais para definir candidato.</p>
        )}
      </div>

      {cat.candidates.length > 1 && (
        <div className="mt-3 space-y-1 border-t border-white/10 pt-2.5 text-[11px]">
          {cat.candidates.slice(1, 4).map((cand, idx) => (
            <div key={cand.entityId} className="flex items-center justify-between gap-2">
              <span className="truncate text-[#D9E2EA]">
                {idx + 2}º <strong>{cand.name}</strong> ({cand.clubName})
              </span>
              <span className="tabular-nums text-[#9EB2C9]">{cand.voteShare ?? 18}%</span>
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
  const [tab, setTab] = useState<AwardsTab>('awards');
  const [rankingBucket, setRankingBucket] = useState<RankingBucket>('clubs');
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

  const currentRankingList: RankingEntry[] = liveRankings[rankingBucket] ?? [];

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="stadium-panel cut-corner-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FFC53D]">
              <Crown className="h-4 w-4" />
              <span>Central de Prêmios, Rankings e Estatísticas Profundas · {state.seasonYear}</span>
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold uppercase text-white">
              Bola de Ouro, Seleções da Temporada e Índices Avançados
            </h2>
            <p className="mt-1 text-xs text-[#B8C7D9]">
              Premiação calculada por desempenho real (nota, gols, assistências, xG/xA, títulos e jogos grandes — nunca só overall).
            </p>
          </div>
          <button
            type="button"
            onClick={openMainGalaCeremony}
            className="btn-action focus-ring inline-flex items-center gap-2 rounded-[9px] px-4 py-2.5 text-xs font-bold"
          >
            <GalaTrophyIcon className="h-4 w-4" />
            <span>Abrir Gala de Premiação</span>
          </button>
        </div>

        {primaryGalaHonoree && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#10B981]/35 bg-[#10B981]/10 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFC53D]/20 text-[#FFC53D]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#10B981]">
                  Destaque do Seu Clube na Gala · {userClubHonorees.length} premiação(ões)
                </div>
                <div className="truncate text-sm font-bold text-white">
                  {primaryGalaHonoree.cand.name} — {primaryGalaHonoree.title}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={openMainGalaCeremony}
              className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-[9px] border border-[#FFC53D]/45 bg-[#FFC53D]/15 px-3.5 py-2 text-xs font-bold text-[#FFC53D] transition-colors hover:bg-[#FFC53D]/25"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Abrir Cerimônia 3D</span>
            </button>
          </div>
        )}

        <div
          role="tablist"
          aria-label="Seções de prêmios e estatísticas"
          className="mt-4 flex items-center gap-6 overflow-x-auto border-b border-white/10 pt-2"
        >
          {(
            [
              ['awards', 'Prêmios Individuais', Award],
              ['best_xi', 'Seleção do Campeonato e Mundial', Users],
              ['rankings', 'Rankings Históricos', Trophy],
              ['deep_stats', 'Estatísticas xG/xA', BarChart3],
            ] as const
          ).map(([id, label, Icon]) => {
            const isActive = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setTab(id)}
                className={`focus-ring relative -mb-px inline-flex shrink-0 items-center gap-2 border-b-2 pb-2.5 pt-1 text-xs font-bold uppercase tracking-[0.06em] transition-colors duration-150 ${
                  isActive
                    ? 'border-[#FFC53D] text-white'
                    : 'border-transparent text-[#9EB2C9] hover:border-white/25 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-[#FFC53D]' : 'text-current'}`}
                  aria-hidden="true"
                />
                <span className="whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {tab === 'awards' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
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
            <section className="stadium-panel p-4">
              <div className="text-xs font-bold uppercase text-[#FFC53D]">Prêmio Gol do Ano</div>
              <div className="mt-1 font-display text-lg font-bold uppercase text-white">
                {liveReport.goalOfTheYear.playerName} ({liveReport.goalOfTheYear.clubName}) — {liveReport.goalOfTheYear.matchLabel} ({liveReport.goalOfTheYear.minute}&apos;)
              </div>
              <p className="mt-0.5 text-xs text-[#D9E2EA]">{liveReport.goalOfTheYear.description}</p>
            </section>
          )}
        </div>
      )}

      {tab === 'best_xi' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {[
            { title: `Seleção da ${state.leagueName}`, list: liveReport.teamOfSeason },
            { title: `Seleção Mundial da Temporada ${state.seasonYear}`, list: liveReport.worldXI },
          ].map((block) => (
            <section key={block.title} className="stadium-panel p-5">
              <h3 className="font-display text-lg font-bold uppercase text-[#FFC53D]">{block.title}</h3>
              <div className="mt-3 space-y-2">
                {block.list.map((p, idx) => {
                  const fromUser = isCandidateFromUserClub(p);
                  return (
                    <div
                      key={`${block.title}-${p.entityId}-${idx}`}
                      className={`stadium-panel-alt flex items-center justify-between gap-2 px-3 py-2 text-xs ${
                        fromUser ? 'border border-[#10B981]/40 bg-[#10B981]/10' : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="w-9 rounded bg-[#0B1220] py-0.5 text-center text-[10px] font-bold text-[#6CC4F5]">
                          {p.position ? POSITION_LABEL_PT[p.position] : 'XI'}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-bold text-white">{p.name}</div>
                          <div className="truncate text-[11px] text-[#9EB2C9]">{p.clubName}</div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <div className="text-right text-[11px] tabular-nums text-[#D9E2EA]">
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
                            className="focus-ring inline-flex items-center gap-1 rounded-[9px] border border-[#FFC53D]/40 bg-[#FFC53D]/15 px-2 py-1 text-[10px] font-bold text-[#FFC53D] hover:bg-[#FFC53D]/25"
                          >
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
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
        <section className="stadium-panel p-5">
          <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-3">
            {(Object.keys(RANKING_LABELS) as RankingBucket[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setRankingBucket(key)}
                className={`rounded px-2.5 py-1.5 text-xs font-bold ${
                  rankingBucket === key
                    ? 'bg-[#6CC4F5] text-[#0B1220]'
                    : 'bg-[#172235] text-[#D9E2EA] border border-[#2C4261] hover:border-[#6CC4F5]'
                }`}
              >
                {RANKING_LABELS[key]}
              </button>
            ))}
          </div>

          <div className="mt-3 overflow-x-auto">
            {currentRankingList.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#9EB2C9]">
                Ainda não há registros suficientes para este ranking. Simule mais rodadas!
              </p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[11px] uppercase text-[#9EB2C9]">
                  <tr>
                    <th className="py-2 px-2">Pos</th>
                    <th className="py-2 px-2">Var.</th>
                    <th className="py-2 px-2">Nome</th>
                    <th className="py-2 px-2">Motivo / Destaque</th>
                    <th className="py-2 px-2 text-right">Melhor/Pior</th>
                    <th className="py-2 px-2 text-right">Índice</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 tabular-nums">
                  {currentRankingList.slice(0, 25).map((entry) => (
                    <tr key={entry.id} className="hover:bg-white/5">
                      <td className="py-2 px-2 font-bold text-[#FFC53D]">{entry.rank}º</td>
                      <td className="py-2 px-2">
                        {entry.trend === 'up' ? (
                          <span className="inline-flex items-center gap-0.5 text-[#4ADE80]">
                            <TrendingUp className="h-3 w-3" />+{entry.delta}
                          </span>
                        ) : entry.trend === 'down' ? (
                          <span className="inline-flex items-center gap-0.5 text-[#D66666]">
                            <TrendingDown className="h-3 w-3" />
                            {entry.delta}
                          </span>
                        ) : (
                          <span className="text-[#9EB2C9]">—</span>
                        )}
                      </td>
                      <td className="py-2 px-2 font-sans">
                        <div className="font-bold text-white">{entry.name}</div>
                        <div className="text-[11px] text-[#9EB2C9]">{entry.subtitle}</div>
                      </td>
                      <td className="py-2 px-2 font-sans text-[#D9E2EA]">{entry.reason}</td>
                      <td className="py-2 px-2 text-right text-[#9EB2C9]">
                        #{entry.bestRank} / #{entry.worstRank}
                      </td>
                      <td className="py-2 px-2 text-right font-bold text-[#6CC4F5]">
                        {entry.score.toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {tab === 'deep_stats' && (
        <section className="stadium-panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <h3 className="font-display text-lg font-bold uppercase text-white">
                Estatísticas Avançadas da Temporada
              </h3>
              <p className="text-xs text-[#9EB2C9]">
                Desempenho em campo: gols, assistências, xG/xA e nota média.
              </p>
            </div>
            <select
              value={statsSort}
              onChange={(e) => setStatsSort(e.target.value as typeof statsSort)}
              className="stadium-panel-alt px-3 py-1.5 text-xs font-semibold"
            >
              <option value="rating">Ordenar por Nota Média</option>
              <option value="goals">Ordenar por Gols</option>
              <option value="xg">Ordenar por xG</option>
              <option value="xa">Ordenar por xA</option>
              <option value="overall">Ordenar por Overall</option>
            </select>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[11px] uppercase text-[#9EB2C9]">
                <tr>
                  <th className="py-2 px-2">Atleta</th>
                  <th className="py-2 px-2">Clube</th>
                  <th className="py-2 px-2 text-right">OVR</th>
                  <th className="py-2 px-2 text-right">J (Min)</th>
                  <th className="py-2 px-2 text-right">G / A</th>
                  <th className="py-2 px-2 text-right">xG / xA</th>
                  <th className="py-2 px-2 text-right">Nota</th>
                  <th className="py-2 px-2 text-right">G+A / 90</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 tabular-nums">
                {deepPlayers.slice(0, 35).map(({ player, club }) => {
                  const mins = player.minutesPlayed ?? 0;
                  const gaPer90 =
                    mins > 0 ? (((player.goals + player.assists) * 90) / mins).toFixed(2) : '0.00';
                  return (
                    <tr key={player.id} className="hover:bg-white/5">
                      <td className="py-2 px-2">
                        <span className="mr-1.5 rounded bg-[#0B1220] px-1.5 py-0.5 text-[10px] font-bold text-[#6CC4F5]">
                          {POSITION_LABEL_PT[player.position]}
                        </span>
                        <strong className="text-white">{player.name}</strong>
                      </td>
                      <td className="py-2 px-2 font-sans text-[#D9E2EA]">{club.shortName}</td>
                      <td className="py-2 px-2 text-right font-bold text-[#FFC53D]">{player.overall}</td>
                      <td className="py-2 px-2 text-right">
                        {player.appearances} ({mins}&apos;)
                      </td>
                      <td className="py-2 px-2 text-right">
                        {player.goals} / {player.assists}
                      </td>
                      <td className="py-2 px-2 text-right text-[#6CC4F5]">
                        {(player.xg ?? 0).toFixed(2)} / {(player.xa ?? 0).toFixed(2)}
                      </td>
                      <td className="py-2 px-2 text-right font-bold text-[#4ADE80]">
                        {player.averageRating.toFixed(1)}
                      </td>
                      <td className="py-2 px-2 text-right font-semibold tabular-nums text-white">
                        {gaPer90}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeCeremony && (
        <Ceremony3DStage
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
      )}
    </div>
  );
}
