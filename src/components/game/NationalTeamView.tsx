import { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  Clock,
  Globe,
  Mail,
  Play,
  Search,
  Shield,
  Sparkles,
  Trophy,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { getEligiblePlayersForNationalTeam } from '../../game/nationalTeamsEngine';
import type { GameState, NationalTeamInvite, PlayerPosition } from '../../game/types';
import { formatCareerDate, POSITION_LABEL_PT } from '../../game/worldGenerator';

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
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState<string>('ALL');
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
      if (
        q &&
        !entry.player.name.toLowerCase().includes(q) &&
        !entry.clubName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [eligiblePool, posFilter, search]);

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
      <div className="mx-auto max-w-[1160px] space-y-5">
        <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-5 backdrop-blur-md">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] border border-[#FFC53D]/40 bg-white/[0.04] text-[#FFC53D]">
                <Globe className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                  Convites de Seleções
                </h2>
                <p className="mt-0.5 text-xs text-white/60">
                  O comando de uma seleção é conquistado em campo. Federações observam suas campanhas, vitórias e títulos no clube.
                </p>
              </div>
            </div>

            <div className="rounded-full border border-[#6CC4F5]/30 bg-[#6CC4F5]/10 px-3.5 py-1.5 text-xs font-semibold tabular-nums text-[#6CC4F5]">
              Reputação Internacional: {coachMerit.reputation}
            </div>
          </div>

          {feedback && (
            <div
              role="status"
              className="mt-4 rounded-[10px] border border-[#6CC4F5]/35 bg-[#6CC4F5]/10 px-3.5 py-2.5 text-xs font-semibold text-[#6CC4F5]"
            >
              {sanitizeUiText(feedback)}
            </div>
          )}
        </section>

        {pendingInvites.length > 0 ? (
          <section className="space-y-4 rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-5 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#FFC53D]" aria-hidden="true" />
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
                                : 'linear-gradient(135deg, #1E3A5F, #0F1E33)',
                              borderColor: '#FFC53D',
                              color: nt ? '#0B1220' : '#FFFFFF',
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
                          className="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                          style={{
                            backgroundColor: tierMeta.bg,
                            border: `1px solid ${tierMeta.border}`,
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
                        <Clock className="h-3.5 w-3.5 text-[#FFC53D]" aria-hidden="true" />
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
                        className="btn-confirm focus-ring inline-flex flex-1 items-center justify-center gap-1.5 rounded-[9px] px-3 py-2 text-xs font-bold"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Aceitar Convite</span>
                      </button>
                      {onDeclineNationalTeamInvite && (
                        <button
                          type="button"
                          onClick={() => onDeclineNationalTeamInvite(invite.id)}
                          className="focus-ring inline-flex items-center justify-center gap-1.5 rounded-[9px] border border-white/[0.12] bg-white/[0.04] px-3 py-2 text-xs font-semibold text-white/80 hover:bg-white/[0.08]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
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
          <section className="space-y-5 rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-5 backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-[#FFC53D]" aria-hidden="true" />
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

            <div className="grid grid-cols-2 gap-3 text-xs tabular-nums sm:grid-cols-4">
              <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-3.5">
                <div className="text-white/55">Jogos Disputados</div>
                <div className="mt-1 font-display text-2xl font-bold text-white">{coachMerit.totalPlayed}</div>
              </div>
              <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-3.5">
                <div className="text-white/55">Vitórias</div>
                <div className="mt-1 font-display text-2xl font-bold text-[#10B981]">{coachMerit.won}</div>
              </div>
              <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-3.5">
                <div className="text-white/55">Aproveitamento</div>
                <div className="mt-1 font-display text-2xl font-bold text-[#6CC4F5]">{coachMerit.aproveitamentoPct}%</div>
              </div>
              <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-3.5">
                <div className="text-white/55">Títulos Conquistados</div>
                <div className="mt-1 flex items-center gap-1.5 font-display text-2xl font-bold text-[#FFC53D]">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                  <span>{coachMerit.titlesCount}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 text-xs md:grid-cols-3">
              <div className="space-y-1.5 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#6CC4F5]">Seleções Emergentes</span>
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                    style={
                      emergingUnlocked
                        ? { backgroundColor: 'rgba(16, 185, 129, 0.2)', color: '#10B981' }
                        : { backgroundColor: 'rgba(255, 255, 255, 0.06)', color: 'rgba(255, 255, 255, 0.55)' }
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
                    className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                    style={
                      intermediateUnlocked
                        ? { backgroundColor: 'rgba(16, 185, 129, 0.2)', color: '#10B981' }
                        : { backgroundColor: 'rgba(255, 255, 255, 0.06)', color: 'rgba(255, 255, 255, 0.55)' }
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
                    className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                    style={
                      eliteUnlocked
                        ? { backgroundColor: 'rgba(16, 185, 129, 0.2)', color: '#10B981' }
                        : { backgroundColor: 'rgba(255, 255, 255, 0.06)', color: 'rgba(255, 255, 255, 0.55)' }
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
          <section className="overflow-hidden rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 backdrop-blur-md">
            <header className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-6 py-4">
              <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                Ranking FIFA Mundial
              </h3>
              <span className="text-lg font-light tabular-nums text-white/50">{state.seasonYear}</span>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">
                    <th className="py-3 pr-2 pl-6">#</th>
                    <th className="py-3 px-3">Seleção</th>
                    <th className="py-3 px-3">Confederação</th>
                    <th className="py-3 px-3">Técnico</th>
                    <th className="py-3 pr-6 pl-3 text-right">Pts FIFA</th>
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
                        <td className="py-2.5 pr-2 pl-6 font-semibold text-[#FFC53D]">{nt.fifaRank}º</td>
                        <td className="py-2.5 px-3 font-semibold text-white">{nt.name}</td>
                        <td className="py-2.5 px-3 text-white/60">{nt.confederation}</td>
                        <td className="py-2.5 px-3 text-white/75">{nt.coachName}</td>
                        <td className="py-2.5 pr-6 pl-3 text-right font-bold text-[#6CC4F5]">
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
      <div className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-6 text-center text-sm text-white/70 backdrop-blur-md">
        Nenhuma seleção carregada nesta temporada.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-5">
      {/* Hero Header Card */}
      <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-5 backdrop-blur-md">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[10px] border-2 font-display text-xl font-bold uppercase shadow-lg"
              style={{
                background: `linear-gradient(135deg, ${activeTeam.colors[0]}, ${activeTeam.colors[1]})`,
                borderColor: '#FFC53D',
                color: '#0B1220',
              }}
            >
              {activeTeam.shortName}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                  {activeTeam.name}
                </h2>
                <span className="rounded-full border border-white/[0.12] bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[#6CC4F5]">
                  {activeTeam.confederation} · FIFA #{activeTeam.fifaRank}
                </span>
                {isUserTeam && (
                  <span className="rounded-full border border-[#10B981]/40 bg-[#10B981]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#10B981]">
                    Sua Seleção
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs tabular-nums text-white/60">
                Técnico: <strong className="text-white">{activeTeam.coachName}</strong> · Esquema{' '}
                {activeTeam.formation} · {activeTeam.rankingPoints} pts FIFA · Pressão da Federação:{' '}
                {activeTeam.federationPressure}%
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Selecionar seleção para visualizar"
              value={activeTeam.id}
              onChange={(e) => setViewingTeamId(e.target.value)}
              className="focus-ring rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-3 py-2 text-xs font-semibold text-white"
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
                className="btn-confirm focus-ring inline-flex items-center gap-1.5 rounded-[9px] px-3.5 py-2 text-xs font-bold"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Simular Data FIFA (Dia {nextUnplayedWindowDay})</span>
              </button>
            )}
          </div>
        </div>

        {/* KPI Bar */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-4 text-xs tabular-nums sm:grid-cols-4">
          <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-3">
            <div className="text-white/55">Convocados</div>
            <div className="mt-0.5 font-display text-2xl font-bold text-white">
              {activeTeam.calledUpPlayerIds.length} / 23
            </div>
          </div>
          <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-3">
            <div className="text-white/55">Pool Elegível</div>
            <div className="mt-0.5 font-display text-2xl font-bold text-[#6CC4F5]">
              {eligiblePool.length} atletas
            </div>
          </div>
          <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-3">
            <div className="text-white/55">Confiança da Torcida</div>
            <div className="mt-0.5 font-display text-2xl font-bold text-[#10B981]">
              {activeTeam.fanConfidence}%
            </div>
          </div>
          <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-3">
            <div className="text-white/55">Modo de Carreira</div>
            <div className="mt-1 text-sm font-bold text-[#FFC53D]">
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

      {/* Sub-abas horizontais limpas EA FC / Console Clean */}
      <nav
        aria-label="Seções da seleção"
        className="flex items-center gap-6 overflow-x-auto border-b border-white/[0.08] px-1 pb-2.5"
      >
        {(
          [
            ['callup', 'Convocação e Elegíveis', Users],
            ['calendar', 'Calendário Data FIFA e Torneios', Calendar],
            ['ranking', 'Ranking FIFA das Seleções', Globe],
          ] as const
        ).map(([id, label, Icon]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`focus-ring relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap pb-1 text-sm transition-colors ${
                active
                  ? 'font-bold text-white'
                  : 'font-medium text-white/45 hover:text-white/80'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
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

      {tab === 'callup' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Current 23-Man Called-Up Squad */}
          <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-4 backdrop-blur-md lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <h3 className="flex items-center gap-1.5 font-display text-base font-bold uppercase tracking-wide text-white">
                <UserCheck className="h-4 w-4 text-[#10B981]" />
                <span>Lista Oficial ({calledList.length}/23)</span>
              </h3>
              <button
                type="button"
                onClick={() => onAutoPickSquad(activeTeam.id)}
                className="focus-ring inline-flex items-center gap-1 rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-[#FFC53D] hover:bg-white/[0.08]"
              >
                <Sparkles className="h-3.5 w-3.5" />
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
                      <span className="rounded-full bg-[#6CC4F5]/15 px-2 py-0.5 text-[10px] font-semibold text-[#6CC4F5]">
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
                    onClick={() => onToggleCallUp(activeTeam.id, entry.player.id)}
                    className="rounded-[9px] border border-[#EF4444]/40 bg-[#EF4444]/10 px-2 py-1.5 text-[11px] font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/20"
                    title="Cortar da convocação"
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Right: Eligible Player Pool Browser */}
          <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-4 backdrop-blur-md lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <h3 className="flex items-center gap-1.5 font-display text-base font-bold uppercase tracking-wide text-white">
                <Shield className="h-4 w-4 text-[#6CC4F5]" />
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
                    className="rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-2.5 py-1 text-xs text-white"
                  >
                    <option value="padrao">Padrão (Nacionalidade)</option>
                    <option value="flexivel">Flexível (Atua no País)</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <label className="relative min-w-[180px] flex-1">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-white/45" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar jogador ou clube..."
                  className="focus-ring w-full rounded-[9px] border border-white/[0.1] bg-[#0B1526] py-2 pr-3 pl-8 text-xs text-white placeholder:text-white/40"
                />
              </label>
              <select
                value={posFilter}
                onChange={(e) => setPosFilter(e.target.value)}
                className="focus-ring rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-3 py-2 text-xs text-white"
              >
                <option value="ALL">Todas posições</option>
                {(['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'] as PlayerPosition[]).map((pos) => (
                  <option key={pos} value={pos}>
                    {POSITION_LABEL_PT[pos]}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-3 max-h-[410px] overflow-y-auto pr-1">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="sticky top-0 border-b border-white/[0.08] bg-[#0D182A] text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">
                    <th className="px-2.5 py-2.5">Pos</th>
                    <th className="px-2.5 py-2.5">Atleta</th>
                    <th className="px-2.5 py-2.5">Clube</th>
                    <th className="px-2.5 py-2.5 text-right">OVR</th>
                    <th className="px-2.5 py-2.5 text-right">Nota</th>
                    <th className="px-2.5 py-2.5 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {filteredPool.slice(0, 60).map((entry) => {
                    const isCalled = calledSet.has(entry.player.id);
                    return (
                      <tr
                        key={entry.player.id}
                        className="border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.025]"
                      >
                        <td className="px-2.5 py-2.5 text-xs font-semibold text-[#6CC4F5]">
                          {POSITION_LABEL_PT[entry.player.position]}
                        </td>
                        <td className="px-2.5 py-2.5">
                          <div className="font-semibold text-white">{entry.player.name}</div>
                          <div className="text-[11px] text-white/50">
                            {entry.player.nationality} · {entry.player.age}a
                            {entry.isNaturalizedOption ? ' · Naturalizável' : ''}
                          </div>
                        </td>
                        <td className="px-2.5 py-2.5 text-xs text-white/70">{entry.clubShortName}</td>
                        <td className="px-2.5 py-2.5 text-right font-display text-base font-bold text-[#FFC53D]">
                          {entry.player.overall}
                        </td>
                        <td className="px-2.5 py-2.5 text-right text-xs text-white/70">
                          {entry.player.averageRating.toFixed(1)}
                        </td>
                        <td className="px-2.5 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => onToggleCallUp(activeTeam.id, entry.player.id)}
                            className={`rounded-[9px] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              isCalled
                                ? 'border border-[#10B981]/50 bg-[#10B981]/20 text-[#10B981]'
                                : 'border border-[#6CC4F5]/40 bg-[#6CC4F5]/15 text-[#6CC4F5] hover:bg-[#6CC4F5]/25'
                            }`}
                          >
                            {isCalled ? (
                              <span className="inline-flex items-center gap-1">
                                <Check className="h-3 w-3" /> Convocado
                              </span>
                            ) : (
                              'Convocar'
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'calendar' && (
        <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-5 backdrop-blur-md">
          <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] pb-3.5">
            <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
              Agenda Internacional — {activeTeam.name}
            </h3>
            <span className="text-lg font-light tabular-nums text-white/50">{state.seasonYear}</span>
          </div>
          <div className="mt-3 divide-y divide-white/[0.06]">
            {teamFixtures.map((fix) => {
              const home = teamById.get(fix.homeTeamId);
              const away = teamById.get(fix.awayTeamId);
              return (
                <div
                  key={fix.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs"
                >
                  <div>
                    <div className="text-[11px] font-medium tabular-nums text-[#6CC4F5]">
                      {sanitizeUiText(fix.competitionName)} · {sanitizeUiText(fix.stageLabel)} ·{' '}
                      {formatCareerDate(fix.day, state.seasonYear)}
                    </div>
                    <div className="mt-1 font-display text-lg font-bold uppercase text-white">
                      {home?.name ?? fix.homeTeamId}{' '}
                      <span className="mx-2 tabular-nums text-[#FFC53D]">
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
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold tabular-nums ${
                      fix.played
                        ? 'bg-[#10B981]/20 text-[#10B981]'
                        : 'border border-white/[0.1] bg-white/[0.04] text-[#FFC53D]'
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
        <section className="overflow-hidden rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 backdrop-blur-md">
          <header className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-6 py-4">
            <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
              Ranking FIFA Mundial
            </h3>
            <span className="text-lg font-light tabular-nums text-white/50">{state.seasonYear}</span>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">
                  <th className="py-3 pr-2 pl-6">#</th>
                  <th className="py-3 px-3">Seleção</th>
                  <th className="py-3 px-3">Confederação</th>
                  <th className="py-3 px-3">Técnico</th>
                  <th className="py-3 px-3 text-right">Pts FIFA</th>
                  <th className="py-3 pr-6 pl-3 text-right">Torcida</th>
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
                      <td className="py-2.5 pr-2 pl-6 font-semibold text-[#FFC53D]">{nt.fifaRank}º</td>
                      <td className="py-2.5 px-3 font-semibold text-white">{nt.name}</td>
                      <td className="py-2.5 px-3 text-white/60">{nt.confederation}</td>
                      <td className="py-2.5 px-3 text-white/75">{nt.coachName}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-[#6CC4F5]">
                        {nt.rankingPoints}
                      </td>
                      <td className="py-2.5 pr-6 pl-3 text-right font-semibold text-[#10B981]">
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
