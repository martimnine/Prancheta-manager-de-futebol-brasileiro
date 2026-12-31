import React, { Suspense, useState } from 'react';
import {
  ArrowRightIcon,
  AutoSparkIcon,
  AwardsLaurelIcon,
  MedalRibbonIcon,
  RefreshCycleIcon,
} from './PranchetaIcons';
import { pickClubCaptainOrStar } from '../../game/ceremonyHelpers';
import {
  computeSeasonAwardsSummary,
  formatCurrencyBRL,
  formatCurrencyShortBRL,
  getUserClub,
} from '../../game/simulationLoop';
import { getLeagueShortNameForTier, getLeagueTierFromId } from '../../game/competitionsEngine';
import type { GameState, LeagueTier } from '../../game/types';
import { ClubCrest } from './ClubCrest';

const LazyCeremony3DStage = React.lazy(() =>
  import('./Ceremony3DStage').then((m) => ({ default: m.Ceremony3DStage }))
);

interface EndOfSeasonModalProps {
  state: GameState;
  isOpen: boolean;
  onClose: () => void;
  onStartNextSeason: (newClubId?: string) => void;
}

export function EndOfSeasonModal({
  state,
  isOpen,
  onClose,
  onStartNextSeason,
}: EndOfSeasonModalProps) {
  const [ceremonyTarget, setCeremonyTarget] = useState<{
    title: string;
    competition: string;
  } | null>(null);

  if (!isOpen || !state.seasonFinished) return null;

  const userClub = getUserClub(state);
  const awards = state.seasonAwards ?? computeSeasonAwardsSummary(state);
  const seasonTrophies = (state.trophies ?? []).filter(
    (t) =>
      t.year === state.seasonYear &&
      (t.clubName === userClub.name || t.clubName === userClub.shortName),
  );
  const wonAnyTitle = seasonTrophies.length > 0 || awards.userFinalRank === 1;
  const primaryTitle = seasonTrophies[0]
    ? { title: seasonTrophies[0].title, competition: seasonTrophies[0].competition }
    : { title: `Campeão da ${state.leagueName}`, competition: state.leagueName };
  const otherOffers = state.clubs
    .filter((c) => c.id !== userClub.id)
    .sort((a, b) => Math.abs(a.reputation - userClub.reputation) - Math.abs(b.reputation - userClub.reputation))
    .slice(0, 3);
  const isSacked = Boolean(state.sackedAlert);
  const userTier = getLeagueTierFromId(state.leagueId);
  const inheritedDebt = Math.max(0, Math.round(userClub.debt ?? 0));
  const inheritedSquad = userClub.players.length;
  const inheritedYouth = userClub.youthAcademy.length;
  const inheritedStadium = userClub.stadiumCapacity;
  const facility = userClub.facilities;
  const accessLabel =
    userTier > 1 ? getLeagueShortNameForTier((userTier - 1) as LeagueTier) : 'Série A';
  const dropLabel =
    userTier < 4 ? getLeagueShortNameForTier((userTier + 1) as LeagueTier) : 'Série D';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="season-end-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-4"
    >
      <div className="stadium-panel cut-corner-card max-h-[92dvh] w-full max-w-2xl overflow-y-auto p-4 sm:p-6" style={{ boxShadow: 'var(--shadow-float)' }}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3 sm:pb-4">
          <div className="flex items-center gap-3">
            <AwardsLaurelIcon className="h-7 w-7" style={{ color: 'var(--color-action)' }} aria-hidden="true" />
            <div>
              <h2 id="season-end-title" className="font-display text-2xl font-bold uppercase tracking-wide">
                Fim da Temporada {state.seasonYear}
              </h2>
              <p className="text-xs" style={{ color: 'var(--color-info)' }}>
                {awards.statusBanner}
              </p>
            </div>
          </div>

          <div className="text-right tabular-nums">
            <div className="text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
              Premiação da Liga
            </div>
            <div className="text-lg font-bold" style={{ color: 'var(--color-success)' }}>
              +{formatCurrencyBRL(awards.prizeMoney)}
            </div>
          </div>
        </div>

        {wonAnyTitle && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#FFC53D]/40 bg-[#FFC53D]/10 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFC53D]/20 text-[#FFC53D]">
                <AwardsLaurelIcon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#FFC53D]">
                  Título Conquistado na Temporada {state.seasonYear}
                </div>
                <div className="truncate font-display text-lg font-bold uppercase text-white">
                  {primaryTitle.title}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCeremonyTarget(primaryTitle)}
              className="focus-ring inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-[9px] border border-[#FFC53D]/50 bg-[#FFC53D]/20 px-3.5 py-2 text-xs font-bold text-[#FFC53D] transition-colors hover:bg-[#FFC53D]/30"
            >
              <AutoSparkIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cerimônia 3D da Taça</span>
            </button>
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div className="stadium-panel-alt p-3.5">
            <div style={{ color: 'var(--color-text-secondary)' }}>Colocação Final</div>
            <div className="mt-1 font-display text-2xl font-bold tabular-nums">
              {awards.userFinalRank}º lugar
            </div>
            <div className="mt-0.5 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
              {userClub.name}
            </div>
          </div>

          <div className="stadium-panel-alt p-3.5">
            <div className="flex items-center gap-1" style={{ color: 'var(--color-text-secondary)' }}>
              <MedalRibbonIcon className="h-3.5 w-3.5" style={{ color: 'var(--color-action)' }} />
              <span>Artilheiro da Liga</span>
            </div>
            <div className="mt-1 text-sm font-bold">{awards.topScorerName}</div>
            <div className="text-xs tabular-nums" style={{ color: 'var(--color-success)' }}>
              {awards.topScorerGoals} gols
            </div>
          </div>

          <div className="stadium-panel-alt p-3.5">
            <div style={{ color: 'var(--color-text-secondary)' }}>Líder em Assistências</div>
            <div className="mt-1 text-sm font-bold">{awards.topAssistName}</div>
            <div className="text-xs tabular-nums" style={{ color: 'var(--color-info)' }}>
              {awards.topAssistCount} assist. · Rev. {awards.revelationName} ({awards.revelationClub})
            </div>
          </div>
        </div>

        {(awards.promotedClubNames?.length || awards.relegatedClubNames?.length) ? (
          <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            {awards.promotedClubNames && awards.promotedClubNames.length > 0 && (
              <div className="stadium-panel-alt border-l-4 p-3" style={{ borderLeftColor: 'var(--color-success)' }}>
                <div className="text-[11px] font-bold uppercase tracking-[0.1em]" style={{ color: 'var(--color-success)' }}>
                  Acesso à {accessLabel} ({state.seasonYear + 1})
                </div>
                <div className="mt-1 font-semibold">
                  {awards.promotedClubNames.join(' · ')}
                </div>
              </div>
            )}
            {awards.relegatedClubNames && awards.relegatedClubNames.length > 0 && (
              <div className="stadium-panel-alt border-l-4 p-3" style={{ borderLeftColor: 'var(--color-danger)' }}>
                <div className="text-[11px] font-bold uppercase tracking-[0.1em]" style={{ color: 'var(--color-danger)' }}>
                  Rebaixados à {dropLabel} ({state.seasonYear + 1})
                </div>
                <div className="mt-1 font-semibold">
                  {awards.relegatedClubNames.join(' · ')}
                </div>
              </div>
            )}
          </div>
        ) : null}

        <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div className="stadium-panel-alt p-3.5">
            <div style={{ color: 'var(--color-text-secondary)' }}>Elenco que segue</div>
            <div className="mt-1 font-display text-xl font-bold tabular-nums">
              {inheritedSquad} profissionais
            </div>
            <div className="mt-0.5 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
              {inheritedYouth} na base · envelhecem na virada
            </div>
          </div>
          <div className="stadium-panel-alt p-3.5">
            <div style={{ color: 'var(--color-text-secondary)' }}>Dívida para {state.seasonYear + 1}</div>
            <div className="mt-1 font-display text-xl font-bold tabular-nums" style={{ color: inheritedDebt > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}>
              {formatCurrencyShortBRL(inheritedDebt)}
            </div>
            <div className="mt-0.5 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
              Caixa atual {formatCurrencyShortBRL(userClub.budget)}
            </div>
          </div>
          <div className="stadium-panel-alt p-3.5">
            <div style={{ color: 'var(--color-text-secondary)' }}>Estrutura construída</div>
            <div className="mt-1 font-display text-xl font-bold tabular-nums">
              {inheritedStadium.toLocaleString('pt-BR')} lug.
            </div>
            <div className="mt-0.5 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
              Estádio {facility?.stadiumLevel ?? 1}/5 · CT {facility?.ctLevel ?? 1}/5 · Base {facility?.youthLevel ?? 1}/5
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {isSacked ? (
            <div className="rounded-[4px] border border-[#EF4444]/40 border-l-[3px] border-l-[#EF4444] bg-[#EF4444]/10 px-4 py-3 text-xs text-[#FCA5A5]">
              <strong className="uppercase tracking-wider text-white">Vínculo encerrado no {userClub.shortName}:</strong>{' '}
              a diretoria não ofereceu renovação. Escolha abaixo uma proposta de outro clube para seguir carreira em {state.seasonYear + 1}.
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onStartNextSeason()}
              className="btn-confirm focus-ring touch-target flex w-full items-center justify-between rounded-[6px] px-5 py-3 text-sm font-bold"
            >
              <span className="inline-flex items-center gap-2">
                <RefreshCycleIcon className="h-4 w-4" aria-hidden="true" />
                <span>
                  Renovar Contrato e Iniciar Temporada {state.seasonYear + 1} no {userClub.shortName}
                </span>
              </span>
              <ArrowRightIcon className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--color-text-secondary)' }}>
              Ou assumir proposta de outro clube em {state.seasonYear + 1}:
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {otherOffers.map((club) => (
                <button
                  key={club.id}
                  type="button"
                  onClick={() => onStartNextSeason(club.id)}
                  className="stadium-panel-alt focus-ring flex items-center gap-2.5 p-3 text-left text-xs hover:brightness-110"
                >
                  <ClubCrest
                    shortName={club.shortName}
                    colors={club.colors}
                    pattern={club.badgePattern}
                    tier={club.tier}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="truncate font-bold">{club.shortName}</div>
                    <div className="text-[11px] tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
                      Rep. {club.reputation}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              className="stadium-panel-alt focus-ring rounded-[4px] px-4 py-2 text-xs font-semibold"
            >
              Revisar Tabela Final antes
            </button>
          </div>
        </div>
      </div>
      {ceremonyTarget && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 text-xs font-semibold text-white">
              Carregando cerimônia 3D...
            </div>
          }
        >
          <LazyCeremony3DStage
            mode="trophy"
            title={ceremonyTarget.title}
            competitionOrSubtitle={ceremonyTarget.competition}
            seasonYear={state.seasonYear}
            clubName={userClub.name}
            clubShortName={userClub.shortName}
            clubPrimary={userClub.colors.primary}
            clubSecondary={userClub.colors.secondary}
            isUserClub={true}
            player={pickClubCaptainOrStar(userClub)}
            onClose={() => setCeremonyTarget(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
