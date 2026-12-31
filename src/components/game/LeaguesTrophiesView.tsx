import React, { Suspense, useMemo, useState } from 'react';
import {
  AutoSparkIcon,
  AwardsLaurelIcon,
  ExportFileIcon,
  HistoryBookIcon,
  NationalCrestIcon,
  TimeHistoryIcon,
  WorldLeagueIcon,
} from './PranchetaIcons';
import {
  buildCareerArchive,
  exportCareerArchiveToText,
  type CareerArchiveCategory,
} from '../../game/careerArchive';
import { pickClubCaptainOrStar } from '../../game/ceremonyHelpers';
import { formatCompetitionGalleryStatus } from '../../game/competitionsEngine';
import { formatCurrencyShortBRL } from '../../game/simulationLoop';
import type { Club, CompetitionState, GameState, TrophyRecord } from '../../game/types';
import { POSITION_LABEL_PT } from '../../game/worldGenerator';
import { ClubCrest } from './ClubCrest';

const LazyCeremony3DStage = React.lazy(() =>
  import('./Ceremony3DStage').then((m) => ({ default: m.Ceremony3DStage }))
);

const LazyTrophyRoom3DStage = React.lazy(() =>
  import('./TrophyRoom3DStage').then((m) => ({ default: m.TrophyRoom3DStage }))
);

interface LeaguesTrophiesViewProps {
  state: GameState;
}

function sanitizeUiText(value?: string | null): string {
  if (!value) return '';
  return value.replace(/\s*&\s*/g, ' e ');
}

function TrophySvg({ earned, tier }: { earned: boolean; tier: 1 | 2 | 3 | 4 }) {
  const gold =
    tier === 1 ? '#FFC53D' : tier === 2 ? '#CBD5E1' : tier === 3 ? '#D97706' : '#94A3B8';
  const accent = earned ? '#10B981' : '#475569';
  return (
    <svg
      width="56"
      height="64"
      viewBox="0 0 56 64"
      aria-hidden="true"
      className={earned ? 'shrink-0' : 'shrink-0 opacity-45 grayscale'}
    >
      <rect x="14" y="50" width="28" height="8" rx="2" fill="#1E2C43" stroke={gold} strokeWidth="1.5" />
      <rect x="23" y="39" width="10" height="11" fill={gold} />
      <path
        d="M14 10 H42 V24 C42 33 35 40 28 40 C21 40 14 33 14 24 Z"
        fill={gold}
        stroke="#FFFFFF"
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />
      <path
        d="M14 14 H7 C7 24 10 28 14 28"
        fill="none"
        stroke={gold}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M42 14 H49 C49 24 46 28 42 28"
        fill="none"
        stroke={gold}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="28" cy="24" r="6" fill={accent} />
    </svg>
  );
}

export function LeaguesTrophiesView({ state }: LeaguesTrophiesViewProps) {
  const competitions: CompetitionState[] = useMemo(() => {
    const all = state.competitions ?? [];
    const leagues = all
      .filter((c) => c.type === 'league')
      .sort((a, b) => (a.tier ?? 1) - (b.tier ?? 1));
    const continental = all
      .filter((c) => c.type === 'continental')
      .sort((a, b) => (a.tier ?? 1) - (b.tier ?? 1));
    const cups = all.filter((c) => c.type === 'cup');
    const states = all.filter((c) => c.type === 'state');
    return [...leagues, ...continental, ...cups, ...states];
  }, [state.competitions]);

  const [selectedCompId, setSelectedCompId] = useState<string>(state.leagueId);
  const [selectedClubId, setSelectedClubId] = useState<string>(state.userClubId);
  const [activeTrophyCeremony, setActiveTrophyCeremony] = useState<TrophyRecord | null>(null);
  const [archiveCategory, setArchiveCategory] = useState<CareerArchiveCategory>('todos');
  const [archiveQuery, setArchiveQuery] = useState('');
  const [archiveExportFeedback, setArchiveExportFeedback] = useState<string | null>(null);

  const careerArchive = useMemo(
    () =>
      buildCareerArchive(state, {
        category: archiveCategory,
        query: archiveQuery.trim() || undefined,
      }),
    [state, archiveCategory, archiveQuery],
  );

  const handleExportArchiveText = () => {
    try {
      const content = exportCareerArchiveToText(state);
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `prancheta-arquivo-carreira-${state.seasonYear}.txt`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setArchiveExportFeedback('Arquivo exportado em texto.');
    } catch {
      setArchiveExportFeedback('Não foi possível exportar o arquivo agora.');
    }
  };

  const activeComp =
    competitions.find((c) => c.id === selectedCompId) ??
    competitions.find((c) => c.id === state.leagueId) ??
    competitions[0];

  const clubMap = useMemo(() => new Map(state.clubs.map((c) => [c.id, c])), [state.clubs]);

  const compClubs: Club[] = useMemo(() => {
    if (!activeComp) return state.clubs;
    const set = new Set(activeComp.clubIds);
    const list = state.clubs.filter((c) => set.has(c.id));
    return list.length > 0 ? list : state.clubs;
  }, [activeComp, state.clubs]);

  const inspectedClub =
    compClubs.find((c) => c.id === selectedClubId) ?? compClubs[0];

  const trophies = state.trophies ?? [];
  const mainCompetitions = competitions.filter(
    (c) =>
      c.type === 'league' ||
      c.type === 'continental' ||
      c.type === 'cup' ||
      (c.type === 'state' && c.clubIds.includes(state.userClubId))
  );

  const userClub = clubMap.get(state.userClubId) ?? state.clubs[0];

  return (
    <div className="mx-auto max-w-[1200px] space-y-3.5 sm:space-y-5">
      {/* Sala de Troféus 3D Interativa */}
      {userClub && (
        <Suspense
          fallback={
            <div className="p-surface flex h-[280px] items-center justify-center text-xs text-[#9EA6A0]">
              Carregando Sala de Troféus 3D...
            </div>
          }
        >
          <LazyTrophyRoom3DStage
            clubName={userClub.name}
            clubShortName={userClub.shortName}
            clubPrimary={userClub.colors.primary}
            clubSecondary={userClub.colors.secondary}
            trophies={trophies}
            onReplayCeremony={(trophy) => setActiveTrophyCeremony(trophy)}
          />
        </Suspense>
      )}

      {/* Galeria de Troféus */}
      <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3 sm:pb-3.5">
          <div className="flex items-center gap-2">
            <AwardsLaurelIcon className="h-4 w-4 text-[#FFC53D]" aria-hidden="true" />
            <h1 className="font-display text-lg font-bold uppercase tracking-wide text-white sm:text-xl">
              Galeria de Troféus e Honrarias
            </h1>
          </div>
          <span className="text-xs tabular-nums text-white/55">
            {trophies.length} conquista(s) na carreira
          </span>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:mt-4 sm:gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {trophies.map((t) => (
            <div
              key={t.id}
              className="flex items-start gap-3 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3 sm:gap-4 sm:p-4"
            >
              <TrophySvg earned={true} tier={t.tier} />
              <div className="min-w-0 flex-1 text-xs">
                <div className="text-[11px] font-semibold uppercase tracking-[0.1em] tabular-nums text-[#10B981]">
                  Conquistado · {t.year}
                </div>
                <div className="mt-0.5 font-display text-base font-bold uppercase leading-tight text-white sm:text-lg">
                  {sanitizeUiText(t.title)}
                </div>
                <div className="mt-1 text-white/55">
                  {t.clubName} · {sanitizeUiText(t.competition)}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTrophyCeremony(t)}
                  className="focus-ring mt-2.5 inline-flex min-h-[40px] items-center gap-1.5 rounded-[9px] border border-[#FFC53D]/35 bg-[#FFC53D]/12 px-3 py-1.5 text-[11px] font-bold text-[#FFC53D] transition-colors hover:bg-[#FFC53D]/22 sm:min-h-0"
                >
                  <AutoSparkIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ver Cerimônia 3D</span>
                </button>
              </div>
            </div>
          ))}

          {mainCompetitions
            .filter(
              (comp) =>
                !trophies.some((t) => t.competition === comp.name && t.year === state.seasonYear)
            )
            .map((comp) => {
              const userIn = comp.clubIds.includes(state.userClubId);
              const champ = comp.championClubId ? clubMap.get(comp.championClubId) : null;
              return (
                <div
                  key={comp.id}
                  className="flex items-center gap-3 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3 sm:gap-4 sm:p-4"
                >
                  <TrophySvg earned={false} tier={comp.tier === 1 ? 1 : 2} />
                  <div className="min-w-0 text-xs">
                    <div
                      className="text-[11px] font-semibold uppercase tracking-[0.1em] tabular-nums"
                      style={{
                        color:
                          comp.status === 'finished'
                            ? 'rgba(255, 255, 255, 0.5)'
                            : userIn
                              ? '#FFC53D'
                              : 'rgba(255, 255, 255, 0.5)',
                      }}
                    >
                      {sanitizeUiText(
                        formatCompetitionGalleryStatus({
                          competition: comp,
                          userClubId: state.userClubId,
                          currentDay: state.currentDay,
                          fixtures: state.fixtures,
                          seasonYear: state.seasonYear,
                          championShortName: champ?.shortName,
                        }),
                      )}
                    </div>
                    <div className="mt-0.5 font-display text-base font-bold uppercase leading-tight text-white sm:text-lg">
                      Taça {sanitizeUiText(comp.shortName ?? comp.name)}
                    </div>
                    <div className="mt-1 text-white/55">
                      {sanitizeUiText(comp.name)} ({comp.clubIds.length} clubes)
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      </section>

      {/* Carreira do Técnico e Hall Histórico de Campeões */}
      <div className="grid grid-cols-1 gap-3.5 sm:gap-5 lg:grid-cols-12">
        <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
            <div className="flex items-center gap-2.5">
              <TimeHistoryIcon className="h-4 w-4 text-[#6CC4F5]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                Carreira do Técnico · {state.coachHistory?.coachName ?? state.coach.name}
              </h2>
            </div>
            <span className="text-xs font-semibold tabular-nums text-[#FFC53D]">
              Rep {state.coachHistory?.reputation ?? 68}
            </span>
          </div>

          <div className="mt-3.5 grid grid-cols-3 gap-2.5 text-center text-xs tabular-nums">
            <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-3">
              <div className="text-[11px] text-white/55">Títulos</div>
              <div className="mt-0.5 font-display text-2xl font-bold text-[#FFC53D]">
                {state.coachHistory?.titles ?? trophies.length}
              </div>
            </div>
            <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-3">
              <div className="text-[11px] text-white/55">Acessos</div>
              <div className="mt-0.5 font-display text-2xl font-bold text-[#10B981]">
                {state.coachHistory?.promotions ?? 0}
              </div>
            </div>
            <div className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] p-3">
              <div className="text-[11px] text-white/55">Clubes</div>
              <div className="mt-0.5 font-display text-2xl font-bold text-white">
                {state.coachHistory?.clubsManaged.length ?? 1}
              </div>
            </div>
          </div>

          {state.coachHistory && state.coachHistory.seasons.length > 0 && (
            <div className="mt-4 space-y-1.5 text-xs">
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/50">
                Temporadas Concluídas
              </div>
              <div className="divide-y divide-white/[0.06]">
                {state.coachHistory.seasons.slice(0, 5).map((s) => (
                  <div
                    key={`${s.season}-${s.clubId}`}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <span className="truncate font-semibold text-white">
                      {s.season} · {s.clubName} ({s.formationUsed})
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-[#6CC4F5]">
                      {s.position}º · {s.points} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 space-y-1.5 text-xs">
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/50">
              Registro de Decisões Recentes
            </div>
            {(state.coachHistory?.decisionsLog ?? []).length === 0 ? (
              <p className="text-xs text-white/50">
                Suas decisões em coletivas, negociações, diretoria e finais ficam arquivadas aqui.
              </p>
            ) : (
              <div className="max-h-44 divide-y divide-white/[0.06] overflow-y-auto">
                {(state.coachHistory?.decisionsLog ?? []).slice(0, 8).map((d, idx) => (
                  <div key={idx} className="py-2 text-xs text-white/80">
                    <span className="mr-2 font-semibold tabular-nums text-[#6CC4F5]">
                      {d.season}·D{d.day}
                    </span>
                    <span>{sanitizeUiText(d.summary)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3 sm:pb-3.5">
            <div className="flex items-center gap-2.5">
              <HistoryBookIcon className="h-4 w-4 text-[#FFC53D]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                Hall Histórico e Campeões
              </h2>
            </div>
            <span className="text-xs tabular-nums text-white/55">
              {(state.historicalRecords ?? []).length} registro(s)
            </span>
          </div>

          {(state.historicalRecords ?? []).length === 0 ? (
            <p className="mt-4 text-xs text-white/50">
              Os campeões de cada Estadual, Copa Nacional, Série A e Série B serão arquivados
              permanentemente ao fim de cada torneio.
            </p>
          ) : (
            <div className="mt-3 max-h-72 divide-y divide-white/[0.06] overflow-y-auto text-xs">
              {(state.historicalRecords ?? []).slice(0, 15).map((rec) => (
                <div key={rec.id} className="py-3 first:pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em] tabular-nums text-[#FFC53D]">
                      {rec.season} · {sanitizeUiText(rec.competitionName)}
                    </span>
                    {rec.topScorerName && (
                      <span className="text-[11px] tabular-nums text-white/55">
                        Artilheiro: {rec.topScorerName} ({rec.topScorerGoals ?? 0}G)
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-semibold text-white">
                    Campeão: {rec.winnerClubName}
                    {rec.runnerUpClubName ? (
                      <span className="font-normal text-white/55">
                        {' '}
                        · Vice: {rec.runnerUpClubName}
                      </span>
                    ) : null}
                  </div>
                  {rec.notes && (
                    <div className="mt-0.5 text-[11px] text-white/50">
                      {sanitizeUiText(rec.notes)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Explorador Real de Competições -> Clubes -> Elencos */}
      <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3 sm:pb-3.5">
          <div className="flex items-center gap-2">
            <WorldLeagueIcon className="h-4 w-4 shrink-0 text-[#6CC4F5]" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white sm:text-xl">
              Explorador de Competições e Clubes ({state.clubs.length})
            </h2>
          </div>
          <span className="text-xs font-medium tabular-nums text-white/55">
            País: {state.country} · Temporada {state.seasonYear}
          </span>
        </div>

        {/* Sub-abas horizontais com wrap fluido no mobile */}
        <nav
          aria-label="Competições disponíveis"
          className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-white/[0.08] px-0.5 pb-1 sm:mt-3.5 sm:flex-nowrap sm:gap-6 sm:overflow-x-auto sm:px-1 sm:pb-2.5"
        >
          {competitions.map((comp) => {
            const active = comp.id === activeComp?.id;
            const userIn = comp.clubIds.includes(state.userClubId);
            return (
              <button
                key={comp.id}
                type="button"
                onClick={() => {
                  setSelectedCompId(comp.id);
                  const first = comp.clubIds.includes(state.userClubId)
                    ? state.userClubId
                    : comp.clubIds[0] ?? '';
                  setSelectedClubId(first);
                }}
                className={`focus-ring relative -mb-px inline-flex min-h-[36px] shrink-0 items-center gap-1.5 border-b-2 whitespace-nowrap pb-1.5 text-xs transition-colors sm:min-h-0 sm:border-b-0 sm:pb-1 sm:text-sm ${
                  active
                    ? 'border-white font-bold text-white'
                    : 'border-transparent font-medium text-white/45 hover:text-white/80'
                }`}
              >
                <span>{sanitizeUiText(comp.shortName ?? comp.name)}</span>
                <span className="text-[11px] font-normal tabular-nums text-white/40">
                  ({comp.clubIds.length})
                </span>
                {userIn && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      active ? 'bg-[#10B981]' : 'bg-[#10B981]/50'
                    }`}
                    aria-hidden="true"
                  />
                )}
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

        <div className="mt-3.5 grid grid-cols-1 gap-4 sm:mt-4 sm:gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="max-h-[440px] divide-y divide-white/[0.06] overflow-y-auto rounded-[10px] border border-white/[0.07] bg-white/[0.02]">
              {compClubs.map((club) => {
                const selected = inspectedClub?.id === club.id;
                const isUser = club.id === state.userClubId;
                return (
                  <button
                    key={club.id}
                    type="button"
                    onClick={() => setSelectedClubId(club.id)}
                    className={`focus-ring flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left text-xs transition-colors ${
                      selected
                        ? 'bg-white/[0.08] text-white'
                        : 'text-white/80 hover:bg-white/[0.03]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <ClubCrest
                        shortName={club.shortName}
                        colors={club.colors}
                        pattern={club.badgePattern}
                        tier={club.tier}
                        size="sm"
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-white">
                          {club.name}
                          {isUser ? ' (Você)' : ''}
                        </span>
                        <span className="block truncate text-[11px] text-white/50">
                          {club.city}/{club.state} · {club.formation} ·{' '}
                          {club.leagueId.includes('serie-b') ? 'Série B' : 'Série A'}
                        </span>
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-[#FFC53D]">
                      Rep {club.reputation}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7">
            {inspectedClub ? (
              <div className="overflow-hidden rounded-[10px] border border-white/[0.07] bg-white/[0.02]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] p-3 sm:p-4">
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <ClubCrest
                      shortName={inspectedClub.shortName}
                      colors={inspectedClub.colors}
                      pattern={inspectedClub.badgePattern}
                      shape={inspectedClub.badgeShape}
                      tier={inspectedClub.tier}
                      reputation={inspectedClub.reputation}
                      size="md"
                    />
                    <div>
                      <h3 className="font-display text-lg font-bold uppercase text-white sm:text-xl">
                        {inspectedClub.name}
                      </h3>
                      <div className="text-xs text-white/55">
                        {inspectedClub.stadium} (
                        {inspectedClub.stadiumCapacity.toLocaleString('pt-BR')} lug.) ·{' '}
                        {inspectedClub.city}/{inspectedClub.state}
                      </div>
                    </div>
                  </div>

                  <div className="text-left text-xs tabular-nums sm:text-right">
                    <div className="inline-flex items-center gap-1.5 font-semibold text-[#6CC4F5]">
                      <NationalCrestIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Caixa {formatCurrencyShortBRL(inspectedClub.budget)}</span>
                    </div>
                    <div className="text-white/50">
                      {inspectedClub.players.length} atletas no elenco
                    </div>
                  </div>
                </div>

                {/* Club Historical Summary Bar */}
                {(() => {
                  const cHist = state.clubHistory?.[inspectedClub.id];
                  if (!cHist) return null;
                  return (
                    <>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[11px] sm:px-4 sm:py-2.5">
                      <div className="flex flex-wrap items-center gap-3 tabular-nums text-white/75 sm:gap-3.5">
                        <span>
                          Títulos: <strong className="text-[#FFC53D]">{cHist.titles}</strong>
                        </span>
                        <span>
                          Vices: <strong className="text-white">{cHist.runnerUps}</strong>
                        </span>
                        <span>
                          Acessos: <strong className="text-[#10B981]">{cHist.promotions}</strong>
                        </span>
                        <span>
                          Quedas: <strong className="text-[#EF4444]">{cHist.relegations}</strong>
                        </span>
                        {cHist.bestWin && (
                          <span className="hidden sm:inline">
                            Maior vitória:{' '}
                            <strong className="text-[#6CC4F5]">{cHist.bestWin.label}</strong>
                          </span>
                        )}
                      </div>
                      <span className="text-white/50">
                        Téc.{' '}
                        {inspectedClub.id === state.userClubId
                          ? state.coach.name
                          : inspectedClub.managerName}
                      </span>
                    </div>
                    {cHist.seasons.length > 0 && (
                      <div className="border-b border-white/[0.06] px-3 py-2 text-[11px] sm:px-4">
                        <div className="mb-1.5 font-semibold uppercase tracking-[0.1em] text-white/45">
                          Temporadas anteriores
                        </div>
                        <div className="flex flex-col gap-1">
                          {cHist.seasons.slice(0, 6).map((season) => (
                            <div
                              key={`${season.season}-${season.competitionId}`}
                              className="flex flex-wrap items-center justify-between gap-2 tabular-nums text-white/75"
                            >
                              <span>
                                {season.season} · {season.competitionName}
                              </span>
                              <span>
                                {season.position}º · {season.points} pts
                                {season.champion ? ' · campeão' : ''}
                                {season.promoted ? ' · acesso' : ''}
                                {season.relegated ? ' · queda' : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    </>
                  );
                })()}

                <div className="max-h-96 overflow-x-auto overflow-y-auto">
                  <table className="w-full border-collapse text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-[0.1em] text-white/45 sm:tracking-[0.12em]">
                        <th scope="col" className="px-2.5 py-2.5 sm:px-4 sm:py-3">
                          Pos
                        </th>
                        <th scope="col" className="px-2 py-2.5 sm:px-3 sm:py-3">
                          Atleta
                        </th>
                        <th scope="col" className="hidden px-2 py-3 text-right sm:table-cell">
                          Idade
                        </th>
                        <th scope="col" className="px-2 py-2.5 text-right sm:py-3">
                          OVR
                        </th>
                        <th scope="col" className="px-2.5 py-2.5 text-right sm:px-4 sm:py-3">
                          Salário/sem
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...inspectedClub.players]
                        .sort((a, b) => b.overall - a.overall)
                        .map((p) => (
                          <tr
                            key={p.id}
                            className="border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.025]"
                          >
                            <td className="px-2.5 py-2.5 text-xs font-semibold text-[#6CC4F5] sm:px-4">
                              {POSITION_LABEL_PT[p.position]}
                            </td>
                            <td className="max-w-[140px] px-2 py-2.5 font-medium text-white sm:max-w-none sm:px-3">
                              <div className="truncate">{p.name}</div>
                              <div className="text-[10px] tabular-nums text-white/50 sm:hidden">
                                {p.age} anos
                              </div>
                            </td>
                            <td className="hidden px-2 py-2.5 text-right tabular-nums text-white/65 sm:table-cell">
                              {p.age}
                            </td>
                            <td className="px-2 py-2.5 text-right font-display text-sm font-bold tabular-nums text-white sm:text-base">
                              {p.overall}
                            </td>
                            <td className="px-2.5 py-2.5 text-right text-xs tabular-nums whitespace-nowrap text-white/65 sm:px-4 sm:text-[13px]">
                              {formatCurrencyShortBRL(p.weeklyWage)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Arquivo da Carreira (Fase 7.1 — fatos reais persistidos) */}
      <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3 sm:pb-3.5">
          <div className="flex items-center gap-2">
            <HistoryBookIcon className="h-4 w-4 text-[#6CC4F5]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white sm:text-xl">
                Arquivo da Carreira
              </h2>
              <p className="text-xs text-white/55">
                Registros reais salvos por temporada: títulos, prêmios, transferências, lesões, recordes e decisões.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs tabular-nums text-white/55">
              {careerArchive.totalEntries} registro(s)
            </span>
            <button
              type="button"
              onClick={handleExportArchiveText}
              className="focus-ring inline-flex min-h-[38px] items-center gap-1.5 rounded-[9px] border border-white/[0.12] bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/[0.1]"
            >
              <ExportFileIcon className="h-3.5 w-3.5 text-[#6CC4F5]" aria-hidden="true" />
              <span>Exportar texto</span>
            </button>
          </div>
        </div>

        {archiveExportFeedback ? (
          <div className="mt-2.5 text-xs text-[#6CC4F5]">{archiveExportFeedback}</div>
        ) : null}

        <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-4 overflow-x-auto border-b border-white/[0.07] pb-2">
            {(
              [
                ['todos', 'Todos'],
                ['temporadas', 'Temporadas'],
                ['titulos', 'Títulos'],
                ['premios', 'Prêmios'],
                ['transferencias', 'Transferências'],
                ['lesoes', 'Lesões'],
                ['recordes', 'Recordes'],
                ['decisoes', 'Decisões'],
                ['diretoria', 'Diretoria'],
              ] as Array<[CareerArchiveCategory, string]>
            ).map(([cat, label]) => {
              const active = archiveCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setArchiveCategory(cat)}
                  className={`focus-ring whitespace-nowrap pb-1 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-b-2 border-[#FFC53D] text-white'
                      : 'text-white/50 hover:text-white/85'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <input
            type="search"
            value={archiveQuery}
            onChange={(e) => setArchiveQuery(e.target.value)}
            placeholder="Filtrar por clube, atleta ou evento..."
            className="focus-ring min-h-[38px] w-full rounded-[3px] border border-white/[0.10] bg-[#151816] px-3 py-1.5 text-xs text-white placeholder:text-white/40 sm:w-64"
          />
        </div>

        {careerArchive.seasons.length === 0 ? (
          <div className="mt-4 rounded-[10px] border border-white/[0.06] bg-white/[0.02] p-4 text-xs text-white/60">
            {careerArchive.emptyExplanation ??
              'Nenhum registro encontrado para este filtro. Avance dias, dispute partidas ou ajuste os filtros acima.'}
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {careerArchive.seasons.map((group) => (
              <div
                key={group.season}
                className="rounded-[10px] border border-white/[0.07] bg-white/[0.02] p-3 sm:p-4"
              >
                <div className="flex items-center justify-between border-b border-white/[0.07] pb-2">
                  <span className="font-display text-base font-bold uppercase tracking-wide tabular-nums text-[#FFC53D]">
                    Temporada {group.season}
                  </span>
                  <span className="text-[11px] tabular-nums text-white/50">
                    {group.entries.length} fato(s)
                  </span>
                </div>
                <ul className="mt-2 divide-y divide-white/[0.06]">
                  {group.entries.slice(0, 40).map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="mr-2 inline-flex items-center rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#A6ACA7] bg-[#141716] px-2 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wide text-[#D8DDD9]">
                          {entry.category}
                        </span>
                        <span className="font-semibold text-white">
                          {sanitizeUiText(entry.title)}
                        </span>
                        {entry.detail ? (
                          <p className="mt-0.5 text-[11px] text-white/60">
                            {sanitizeUiText(entry.detail)}
                          </p>
                        ) : null}
                      </div>
                      <span className="shrink-0 text-[11px] tabular-nums text-white/45">
                        Dia {entry.day}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {activeTrophyCeremony && (() => {
        const ceremonyClub =
          state.clubs.find(
            (c) =>
              c.name === activeTrophyCeremony.clubName ||
              c.shortName === activeTrophyCeremony.clubName,
          ) ??
          state.clubs.find((c) => c.id === state.userClubId) ??
          state.clubs[0];

        if (!ceremonyClub) return null;

        return (
          <Suspense
            fallback={
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 text-xs font-semibold text-white">
                Carregando cerimônia 3D...
              </div>
            }
          >
            <LazyCeremony3DStage
              mode="trophy"
              title={activeTrophyCeremony.title}
              competitionOrSubtitle={activeTrophyCeremony.competition}
              seasonYear={activeTrophyCeremony.year}
              clubName={ceremonyClub.name}
              clubShortName={ceremonyClub.shortName}
              clubPrimary={ceremonyClub.colors.primary}
              clubSecondary={ceremonyClub.colors.secondary}
              isUserClub={ceremonyClub.id === state.userClubId}
              player={pickClubCaptainOrStar(ceremonyClub)}
              onClose={() => setActiveTrophyCeremony(null)}
            />
          </Suspense>
        );
      })()}
    </div>
  );
}
