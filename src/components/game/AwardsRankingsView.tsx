import { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Crown,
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
import type { AwardCategoryResult, GameState, RankingEntry } from '../../game/types';
import { POSITION_LABEL_PT } from '../../game/worldGenerator';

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

function AwardCard({ cat }: { cat: AwardCategoryResult }) {
  return (
    <div className="stadium-panel p-4 flex flex-col justify-between">
      <div>
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#FFC53D]">
          {cat.title}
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
              <div className="text-right font-mono tabular-nums">
                <div className="text-sm font-bold text-[#FFC53D]">{cat.winner.voteShare ?? 38}%</div>
                <div className="text-[10px] text-[#9EB2C9]">votos</div>
              </div>
            </div>
            <div className="mt-1.5 font-mono text-[11px] text-[#D9E2EA]">
              {cat.winner.statsSummary}
            </div>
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
              <span className="font-mono tabular-nums text-[#9EB2C9]">{cand.voteShare ?? 18}%</span>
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
  const [tab, setTab] = useState<AwardsTab>('awards');
  const [rankingBucket, setRankingBucket] = useState<RankingBucket>('clubs');
  const [statsSort, setStatsSort] = useState<'xg' | 'xa' | 'goals' | 'rating' | 'overall'>('rating');

  const liveReport = useMemo(() => computeSeasonAwardsReport(state), [state]);
  const liveRankings = useMemo(
    () => computeWorldRankings(state, state.worldRankings),
    [state]
  );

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
            onClick={() =>
              onTriggerAwardsCeremony(
                liveReport.bestInWorld.winner?.name ?? 'Destaque da Temporada',
                liveReport.bestInWorld.winner?.clubName ?? state.leagueName
              )
            }
            className="btn-action focus-ring inline-flex items-center gap-2 rounded-[4px] px-4 py-2.5 text-xs font-bold"
          >
            <GalaTrophyIcon className="h-4 w-4" />
            <span>Abrir Gala de Premiação</span>
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-4">
          {(
            [
              ['awards', 'Prêmios Individuais', Award],
              ['best_xi', 'Seleção do Campeonato e Mundial', Users],
              ['rankings', 'Rankings Históricos', Trophy],
              ['deep_stats', 'Estatísticas xG/xA e Ratings', BarChart3],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`focus-ring inline-flex items-center gap-1.5 rounded-[4px] px-3.5 py-2 text-xs font-bold ${
                tab === id ? 'btn-action' : 'stadium-panel-alt hover:brightness-110'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>

      {tab === 'awards' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <AwardCard cat={liveReport.bestInWorld} />
            <AwardCard cat={liveReport.bestInLeague} />
            <AwardCard cat={liveReport.bestYoungPlayer} />
            <AwardCard cat={liveReport.topScorer} />
            <AwardCard cat={liveReport.topAssister} />
            <AwardCard cat={liveReport.bestCoach} />
            <AwardCard cat={liveReport.bestGoalkeeper} />
            <AwardCard cat={liveReport.bestDefender} />
            <AwardCard cat={liveReport.bestMidfielder} />
            <AwardCard cat={liveReport.bestForward} />
            <AwardCard cat={liveReport.playerOfMonth} />
            <AwardCard cat={liveReport.coachOfMonth} />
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
                {block.list.map((p, idx) => (
                  <div
                    key={`${block.title}-${p.entityId}-${idx}`}
                    className="stadium-panel-alt flex items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-9 text-center rounded bg-[#0B1220] py-0.5 font-mono text-[10px] font-bold text-[#6CC4F5]">
                        {p.position ? POSITION_LABEL_PT[p.position] : 'XI'}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-bold text-white">{p.name}</div>
                        <div className="truncate text-[11px] text-[#9EB2C9]">{p.clubName}</div>
                      </div>
                    </div>
                    <div className="text-right font-mono text-[11px] text-[#D9E2EA] shrink-0">
                      {p.statsSummary}
                    </div>
                  </div>
                ))}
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
                <tbody className="divide-y divide-white/10 font-mono tabular-nums">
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
                Estatísticas Avançadas (xG, xA, G90, Nota) e Origem de Rating
              </h3>
              <p className="text-xs text-[#9EB2C9]">
                Ratings derivados são auditáveis por fórmula transparente — sem scraping proprietário.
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
                  <th className="py-2 px-2">Origem do Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 font-mono tabular-nums">
                {deepPlayers.slice(0, 35).map(({ player, club }) => (
                  <tr key={player.id} className="hover:bg-white/5">
                    <td className="py-2 px-2 font-sans">
                      <span className="mr-1.5 rounded bg-[#0B1220] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#6CC4F5]">
                        {POSITION_LABEL_PT[player.position]}
                      </span>
                      <strong className="text-white">{player.name}</strong>
                    </td>
                    <td className="py-2 px-2 font-sans text-[#D9E2EA]">{club.shortName}</td>
                    <td className="py-2 px-2 text-right font-bold text-[#FFC53D]">{player.overall}</td>
                    <td className="py-2 px-2 text-right">
                      {player.appearances} ({player.minutesPlayed ?? 0}&apos;)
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
                    <td className="py-2 px-2 font-sans text-[11px] text-[#9EB2C9]">
                      {player.ratingProvenance
                        ? `${player.ratingProvenance.formulaVersion} (${player.ratingProvenance.sources.map((s) => s.sourceName).join(' + ')})`
                        : state.dataProfile === 'private-real'
                          ? 'Derivado Prancheta v1.0'
                          : 'Gerado (Fictício)'}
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
