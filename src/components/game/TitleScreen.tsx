import { useEffect, useState } from 'react';
import { CHALLENGE_SCENARIOS, CLUB_TEMPLATES } from '../../data/seed/clubs';
import {
  BRAND_CONFIG,
  DATA_PROFILE_LABELS,
  GAME_TAGLINE,
  GAME_TITLE,
  GAME_VERSION,
} from '../../game/constants';
import { formatCurrencyShortBRL, simulateQuickFriendly } from '../../game/simulationLoop';
import type {
  AiDifficulty,
  DataProfileId,
  GameSettings,
  GameState,
  MatchFixture,
  SaveSlotSummary,
  TextScale,
  ThemeMode,
} from '../../game/types';
import { ClubCrest } from './ClubCrest';
import { OfflineIndicator } from './OfflineIndicator';
import {
  ChallengeBadgeIcon,
  ChevronRightIcon,
  CloseCrossIcon,
  DatabaseStackIcon,
  FolderOpenIcon,
  GearSettingsIcon,
  InfoBadgeIcon,
  PlayArrowIcon,
  QuickPlayIcon,
  ResumeCycleIcon,
} from './PranchetaIcons';
import { PWAInstallButton } from './PWAInstallButton';
import { SaveLoadSlotsModal } from './SaveLoadSlotsModal';

interface TitleScreenProps {
  saves: SaveSlotSummary[];
  savesHydrated?: boolean;
  settings: GameSettings;
  activeDataProfile: DataProfileId;
  onNewGame: () => void;
  onContinue: () => void;
  onLoadSaveState: (state: GameState) => void;
  onStartChallenge: (challengeId: string) => void;
  onUpdateSettings: (next: GameSettings) => void;
  showDataPacks?: boolean;
  onOpenDataPacks: () => void;
}

type TitleModal = null | 'saves' | 'quick_match' | 'challenges' | 'settings' | 'credits';

type SaveSlotWithOptionalClubId = SaveSlotSummary & { clubId?: string };

function deriveFallbackShortName(clubName: string): string {
  const words = clubName
    .replace(/[^A-Za-zÀ-ÿ0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] ?? ''}${words[1][0] ?? ''}${words[2]?.[0] ?? words[1][1] ?? ''}`
      .slice(0, 3)
      .toUpperCase();
  }
  return (words[0] ?? 'CLB').slice(0, 3).toUpperCase();
}

function resolveClubTemplateForSave(save: SaveSlotSummary | null) {
  if (!save) return null;
  const candidateId = (save as SaveSlotWithOptionalClubId).clubId;
  if (candidateId) {
    const byId = CLUB_TEMPLATES.find((club) => club.id === candidateId);
    if (byId) return byId;
  }
  const normalizedName = save.clubName.trim().toLowerCase();
  return (
    CLUB_TEMPLATES.find((club) => club.name.trim().toLowerCase() === normalizedName) ??
    CLUB_TEMPLATES.find((club) => club.shortName.trim().toLowerCase() === normalizedName) ??
    null
  );
}

export function TitleScreen({
  saves,
  savesHydrated = true,
  settings,
  activeDataProfile,
  onNewGame,
  onContinue,
  onLoadSaveState,
  onStartChallenge,
  onUpdateSettings,
  showDataPacks = true,
  onOpenDataPacks,
}: TitleScreenProps) {
  const [modal, setModal] = useState<TitleModal>(null);
  const [confirmNewCareer, setConfirmNewCareer] = useState(false);
  const [quickHomeId, setQuickHomeId] = useState<string>(CLUB_TEMPLATES[0].id);
  const [quickAwayId, setQuickAwayId] = useState<string>(CLUB_TEMPLATES[1].id);
  const [quickResult, setQuickResult] = useState<{
    homeClub: { name: string; shortName: string; colors: (typeof CLUB_TEMPLATES)[0]['colors'] };
    awayClub: { name: string; shortName: string; colors: (typeof CLUB_TEMPLATES)[0]['colors'] };
    fixture: MatchFixture;
  } | null>(null);
  const latestSave = saves[0] ?? null;
  const latestSaveClub = resolveClubTemplateForSave(latestSave);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmNewCareer) setConfirmNewCareer(false);
        else if (modal) setModal(null);
      } else if (e.key === 'Enter' && !modal && !confirmNewCareer) {
        const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
        if (activeTag !== 'BUTTON' && activeTag !== 'A') {
          requestNewGame();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal, confirmNewCareer, onNewGame, latestSave, savesHydrated]);

  useEffect(() => {
    if (!modal || modal === 'saves') return;
    const dialog = document.querySelector<HTMLElement>(`[data-title-modal="${modal}"]`);
    const focusable = dialog?.querySelector<HTMLElement>(
      'button, [href], select, input, textarea, [tabindex]:not([tabindex="-1"])'
    );
    focusable?.focus();
  }, [modal]);

  const requestNewGame = () => {
    if (!savesHydrated) return;
    if (latestSave) {
      setConfirmNewCareer(true);
      return;
    }
    onNewGame();
  };

  const handleRunQuickMatch = () => {
    const away =
      quickAwayId === quickHomeId
        ? CLUB_TEMPLATES.find((c) => c.id !== quickHomeId)?.id ?? CLUB_TEMPLATES[1].id
        : quickAwayId;
    const res = simulateQuickFriendly(quickHomeId, away);
    setQuickResult({
      homeClub: {
        name: res.homeClub.name,
        shortName: res.homeClub.shortName,
        colors: res.homeClub.colors,
      },
      awayClub: {
        name: res.awayClub.name,
        shortName: res.awayClub.shortName,
        colors: res.awayClub.colors,
      },
      fixture: res.fixture,
    });
  };

  return (
    <div
      className="relative flex min-h-[100dvh] flex-col justify-between overflow-x-hidden"
      style={{ color: 'var(--color-text-primary)', backgroundColor: 'var(--color-bg-primary)' }}
    >
      {/* Fundo full-bleed cinematográfico de vestiário */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <img
          src="/assets/aistudio/fundo_vesti_rio_16_9_14630806.jpeg"
          alt=""
          className="h-full w-full scale-[1.02] object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(105deg, rgba(6, 13, 26, 0.94) 0%, rgba(6, 13, 26, 0.78) 46%, rgba(6, 13, 26, 0.68) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(6, 13, 26, 0.68) 0%, rgba(6, 13, 26, 0.35) 38%, rgba(6, 13, 26, 0.94) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 60% 45% at 88% 96%, rgba(16, 185, 129, 0.16), transparent 70%)',
          }}
        />
      </div>

      {/* Topo minimalista — apenas ícones discretos no canto superior direito */}
      <header className="title-landscape-header safe-area-top safe-area-x relative z-20 flex items-center justify-end gap-2 [--safe-pad-top:1rem] [--safe-pad-x:1.25rem] sm:[--safe-pad-top:1.25rem] sm:[--safe-pad-x:2rem]">
        <div className="flex items-center gap-2">
          <OfflineIndicator />
          <div className="hidden sm:block">
            <PWAInstallButton compact />
          </div>

          {showDataPacks && (
            <button
              type="button"
              onClick={onOpenDataPacks}
              aria-label={`Base de Dados · ${DATA_PROFILE_LABELS[activeDataProfile]}`}
              title={`Base de Dados · ${DATA_PROFILE_LABELS[activeDataProfile]}`}
              className="glass-pill focus-ring inline-flex min-h-[44px] items-center gap-2 rounded-full px-3.5 text-xs font-semibold text-white/90 transition-all hover:border-white/30 hover:text-white active:scale-[0.97]"
            >
              <DatabaseStackIcon className="h-4 w-4 text-[#6CC4F5]" aria-hidden />
              <span className="hidden sm:inline">Base de Dados</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setModal('settings')}
            aria-label="Configurações"
            title="Configurações"
            className="glass-pill focus-ring inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-white/90 transition-all hover:border-white/30 hover:text-white active:scale-[0.97]"
          >
            <GearSettingsIcon className="h-4 w-4" aria-hidden />
          </button>

          <button
            type="button"
            onClick={() => setModal('credits')}
            aria-label={`Sobre · ${GAME_VERSION}`}
            title={`Sobre · ${GAME_VERSION}`}
            className="glass-pill focus-ring inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-white/90 transition-all hover:border-white/30 hover:text-white active:scale-[0.97]"
          >
            <InfoBadgeIcon className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </header>

      {/* Conteúdo Principal — Desktop: coluna à esquerda | Mobile Paisagem: 2 colunas horizontais sem cortar botões */}
      <main className="title-landscape-main safe-area-x relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 items-center py-6 [--safe-pad-x:1.25rem] sm:[--safe-pad-x:2.5rem] lg:[--safe-pad-x:3.5rem]">
        <section className="title-landscape-grid w-full max-w-md">
          {/* Bloco 1: Logo Grande PRANCHETA + Subtítulo limpo */}
          <div className="flex items-center gap-3.5 sm:gap-4">
            <div
              className="h-14 w-14 shrink-0 overflow-hidden border border-white/20 bg-[var(--color-bg-secondary)]/90 shadow-[var(--shadow-float)] sm:h-[72px] sm:w-[72px]"
              style={{ borderRadius: 'var(--radius-card)' }}
            >
              <img
                src="/assets/aistudio/logo_prancheta_7904ff49.jpeg"
                alt="Emblema oficial do Prancheta"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-4xl font-bold uppercase leading-none tracking-wider text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)] sm:text-6xl">
                {GAME_TITLE}
              </h1>
              <p
                className="mt-1.5 text-xs font-semibold tracking-wide sm:text-sm"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {GAME_TAGLINE} · Temporada {latestSave?.seasonYear ?? BRAND_CONFIG.seasonYear}
              </p>
            </div>
          </div>

          {/* Bloco 2: Cards de Vidro Translúcido com botões de polegar (min-h-[44px]) */}
          <div className="title-landscape-actions mt-7 flex flex-col gap-2.5">
            {/* Continuar */}
            <button
              type="button"
              disabled={!latestSave || !savesHydrated}
              onClick={onContinue}
              className="glass-pill focus-ring group flex min-h-[48px] w-full items-center justify-between px-3.5 py-2.5 text-left transition-all hover:border-[var(--color-info)]/50 hover:bg-[var(--color-info)]/12 active:scale-[0.97] disabled:cursor-not-allowed sm:px-4 sm:py-3.5"
              style={{
                borderRadius: 'var(--radius-card)',
                opacity: latestSave && savesHydrated ? 1 : 0.78,
              }}
            >
              <div className="flex min-w-0 items-center gap-3">
                {latestSave && savesHydrated ? (
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center sm:h-11 sm:w-11"
                    style={{
                      borderRadius: 'var(--radius-control)',
                      backgroundColor: 'rgba(11, 21, 38, 0.72)',
                      boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.12)',
                    }}
                  >
                    <ClubCrest
                      shortName={
                        latestSaveClub?.shortName ??
                        deriveFallbackShortName(latestSave.clubName)
                      }
                      colors={
                        latestSaveClub?.colors ?? {
                          primary: '#157A3A',
                          secondary: '#0B1526',
                          accent: '#6CC4F5',
                        }
                      }
                      pattern={latestSaveClub?.badgePattern ?? 'vertical'}
                      tier={latestSaveClub?.tier ?? 'medio'}
                      size="sm"
                      clubName={latestSave.clubName}
                    />
                  </span>
                ) : (
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center sm:h-11 sm:w-11"
                    style={{
                      borderRadius: 'var(--radius-control)',
                      backgroundColor: 'rgba(108, 196, 245, 0.16)',
                      color: 'var(--color-info)',
                      boxShadow: 'inset 0 0 0 1px rgba(108, 196, 245, 0.35)',
                    }}
                  >
                    <ResumeCycleIcon className="h-4 w-4" aria-hidden />
                  </span>
                )}
                <div className="min-w-0">
                  <div className="font-display text-lg font-bold uppercase tracking-wide text-white leading-tight">
                    Continuar
                  </div>
                  <div className="truncate text-[12px] tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
                    {!savesHydrated
                      ? 'Recuperando carreira salva...'
                      : latestSave
                        ? `${latestSave.clubName} · Rodada ${latestSave.round}/${latestSave.totalRounds} · Temporada ${latestSave.seasonYear ?? BRAND_CONFIG.seasonYear}`
                        : 'Nenhuma carreira salva ainda'}
                  </div>
                </div>
              </div>
              <ChevronRightIcon
                className="h-4 w-4 shrink-0 text-white/55 transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--color-info)]"
                aria-hidden
              />
            </button>

            {/* Nova Carreira */}
            <button
              type="button"
              data-start="true"
              disabled={!savesHydrated}
              onClick={requestNewGame}
              className="glass-pill focus-ring group flex min-h-[48px] w-full items-center justify-between border-[var(--color-action)]/45 bg-[var(--color-action)]/14 px-3.5 py-2.5 text-left transition-all hover:border-[var(--color-action)]/70 hover:bg-[var(--color-action)]/22 active:scale-[0.97] sm:px-4 sm:py-3.5"
              style={{ borderRadius: 'var(--radius-card)' }}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center sm:h-11 sm:w-11"
                  style={{
                    borderRadius: 'var(--radius-control)',
                    backgroundColor: 'var(--color-action)',
                    color: 'var(--color-on-action)',
                  }}
                >
                  <PlayArrowIcon filled className="h-4 w-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <div className="font-display text-lg font-bold uppercase tracking-wide text-white leading-tight">
                    Nova Carreira
                  </div>
                  <div className="truncate text-[12px]" style={{ color: 'var(--color-action)' }}>
                    Assuma o comando técnico · Enter
                  </div>
                </div>
              </div>
              <ChevronRightIcon
                className="h-4 w-4 shrink-0 text-[var(--color-action)] transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </button>

            {/* Carregar, Jogo Rápido, Desafios */}
            <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setModal('saves')}
                className="glass-pill focus-ring group flex min-h-[48px] flex-col items-start justify-center gap-1 px-3 py-2 text-left transition-all hover:border-white/25 hover:bg-white/10 active:scale-[0.97] sm:gap-2 sm:px-3.5 sm:py-3"
                style={{ borderRadius: 'var(--radius-card)' }}
              >
                <FolderOpenIcon className="h-4 w-4 shrink-0 text-[#6CC4F5]" aria-hidden />
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-white">Carregar</div>
                  <div className="truncate text-[11px] tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
                    {saves.length} {saves.length === 1 ? 'carreira' : 'carreiras'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setQuickResult(null);
                  setModal('quick_match');
                }}
                className="glass-pill focus-ring group flex min-h-[48px] flex-col items-start justify-center gap-1 px-3 py-2 text-left transition-all hover:border-white/25 hover:bg-white/10 active:scale-[0.97] sm:gap-2 sm:px-3.5 sm:py-3"
                style={{ borderRadius: 'var(--radius-card)' }}
              >
                <QuickPlayIcon className="h-4 w-4 shrink-0 text-[#FFC53D]" aria-hidden />
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-white">Jogo Rápido</div>
                  <div className="truncate text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>Amistoso</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setModal('challenges')}
                className="glass-pill focus-ring group flex min-h-[48px] flex-col items-start justify-center gap-1 px-3 py-2 text-left transition-all hover:border-white/25 hover:bg-white/10 active:scale-[0.97] sm:gap-2 sm:px-3.5 sm:py-3"
                style={{ borderRadius: 'var(--radius-card)' }}
              >
                <ChallengeBadgeIcon className="h-4 w-4 shrink-0 text-[var(--color-success)]" aria-hidden />
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-white">Desafios</div>
                  <div className="truncate text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>Cenários</div>
                </div>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Rodapé minimalista discreto */}
      <footer
        className="title-landscape-footer safe-area-bottom safe-area-x relative z-10 flex items-center justify-between gap-2 text-[12px] [--safe-pad-bottom:1rem] [--safe-pad-x:1.25rem] sm:[--safe-pad-x:2.5rem] lg:[--safe-pad-x:3.5rem]"
        style={{ color: 'var(--color-text-secondary)' }}
      >
        <span className="tabular-nums">
          {GAME_TITLE} {GAME_VERSION} · {DATA_PROFILE_LABELS[activeDataProfile]}
        </span>
        <span className="hidden sm:inline">Enter Iniciar · Esc Fechar</span>
      </footer>

      {confirmNewCareer && latestSave && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-new-career-title"
          data-title-modal="confirm_new_career"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
          onClick={() => setConfirmNewCareer(false)}
        >
          <div
            className="stadium-panel game-scrollbar max-h-[92dvh] w-full max-w-md overflow-y-auto p-4 sm:p-5"
            style={{ boxShadow: 'var(--shadow-float)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 id="confirm-new-career-title" className="font-display text-lg font-bold uppercase">
                Substituir carreira salva?
              </h2>
              <button
                type="button"
                aria-label="Cancelar nova carreira"
                onClick={() => setConfirmNewCareer(false)}
                className="focus-ring inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-control)] hover:bg-white/10"
              >
                <CloseCrossIcon className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <p className="mt-4 text-sm" style={{ color: 'var(--color-text-secondary)' }}>
              Já existe uma carreira salva no {latestSave.clubName}. Começar outra substitui a
              gravação automática. Cancelar mantém sua campanha atual.
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => setConfirmNewCareer(false)}
                className="focus-ring min-h-11 flex-1 rounded-[var(--radius-control)] border border-white/15 px-3 py-2 text-xs font-semibold text-white/90 hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmNewCareer(false);
                  onNewGame();
                }}
                className="btn-action focus-ring min-h-11 flex-1 rounded-[var(--radius-control)] px-3 py-2 text-xs font-bold"
              >
                Começar nova carreira
              </button>
            </div>
          </div>
        </div>
      )}

      <SaveLoadSlotsModal
        isOpen={modal === 'saves'}
        mode="load"
        onClose={() => setModal(null)}
        onLoadedState={(st) => {
          setModal(null);
          onLoadSaveState(st);
        }}
      />

      {/* Quick Match Modal */}
      {modal === 'quick_match' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-match-title"
          data-title-modal="quick_match"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
          onClick={() => setModal(null)}
        >
          <div
            className="stadium-panel game-scrollbar max-h-[92dvh] w-full max-w-lg overflow-y-auto p-4 sm:p-5"
            style={{ boxShadow: 'var(--shadow-float)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 id="quick-match-title" className="font-display text-lg font-bold uppercase">
                Jogo Rápido (Amistoso)
              </h2>
              <button
                type="button"
                aria-label="Fechar jogo rápido"
                onClick={() => setModal(null)}
                className="focus-ring inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-control)] hover:bg-white/10"
              >
                <CloseCrossIcon className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                  Mandante
                </span>
                <select
                  value={quickHomeId}
                  onChange={(e) => setQuickHomeId(e.target.value)}
                  className="stadium-panel-alt mt-1 w-full px-3 py-2 text-xs"
                >
                  {CLUB_TEMPLATES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                  Visitante
                </span>
                <select
                  value={quickAwayId}
                  onChange={(e) => setQuickAwayId(e.target.value)}
                  className="stadium-panel-alt mt-1 w-full px-3 py-2 text-xs"
                >
                  {CLUB_TEMPLATES.filter((c) => c.id !== quickHomeId).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <button
              type="button"
              onClick={handleRunQuickMatch}
              className="btn-confirm focus-ring touch-target mt-4 w-full rounded-[var(--radius-control)] px-4 py-2.5 text-xs font-bold"
            >
              Jogar amistoso agora
            </button>

            {quickResult && (
              <div className="stadium-panel-alt mt-4 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ClubCrest
                      shortName={quickResult.homeClub.shortName}
                      colors={quickResult.homeClub.colors}
                      size="sm"
                    />
                    <span className="font-bold">{quickResult.homeClub.shortName}</span>
                  </div>
                  <div className="font-display text-[length:var(--text-score)] font-bold leading-none tabular-nums">
                    {quickResult.fixture.homeGoals} - {quickResult.fixture.awayGoals}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{quickResult.awayClub.shortName}</span>
                    <ClubCrest
                      shortName={quickResult.awayClub.shortName}
                      colors={quickResult.awayClub.colors}
                      size="sm"
                    />
                  </div>
                </div>
                <p className="mt-2" style={{ color: 'var(--color-text-secondary)' }}>
                  {quickResult.fixture.stats?.tacticalSummary}
                </p>
                <div className="mt-2 max-h-32 space-y-1 overflow-y-auto border-t border-white/10 pt-2">
                  {quickResult.fixture.events.map((ev, i) => (
                    <div key={`${ev.minute}-${i}`}>
                      <strong className="tabular-nums" style={{ color: 'var(--color-accent)' }}>
                        {ev.minute}&apos;
                      </strong>{' '}
                      {ev.text}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Challenges Modal */}
      {modal === 'challenges' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="challenges-modal-title"
          data-title-modal="challenges"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
          onClick={() => setModal(null)}
        >
          <div
            className="stadium-panel game-scrollbar max-h-[92dvh] w-full max-w-lg overflow-y-auto p-4 sm:p-5"
            style={{ boxShadow: 'var(--shadow-float)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 id="challenges-modal-title" className="font-display text-lg font-bold uppercase">
                Desafios da Diretoria
              </h2>
              <button
                type="button"
                aria-label="Fechar desafios"
                onClick={() => setModal(null)}
                className="focus-ring inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-control)] hover:bg-white/10"
              >
                <CloseCrossIcon className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {CHALLENGE_SCENARIOS.map((chg) => {
                const club = CLUB_TEMPLATES.find((c) => c.id === chg.clubId)!;
                return (
                  <div key={chg.id} className="stadium-panel-alt p-4 text-xs">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <ClubCrest
                          shortName={club.shortName}
                          colors={club.colors}
                          pattern={club.badgePattern}
                          tier={club.tier}
                          size="md"
                        />
                        <div>
                          <div className="text-sm font-bold">{chg.title}</div>
                          <div style={{ color: 'var(--color-text-secondary)' }}>
                            {club.name} · Dificuldade {chg.difficulty} · Caixa{' '}
                            {formatCurrencyShortBRL(chg.budgetOverride ?? club.budget)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setModal(null);
                          onStartChallenge(chg.id);
                        }}
                        className="btn-action focus-ring min-h-11 shrink-0 rounded-[var(--radius-control)] px-3 py-1.5 text-xs font-bold"
                      >
                        Assumir clube
                      </button>
                    </div>
                    <p className="mt-2.5" style={{ color: 'var(--color-text-secondary)' }}>
                      {chg.description}
                    </p>
                    <div className="mt-1.5 font-semibold" style={{ color: 'var(--color-info)' }}>
                      Meta: {chg.goalText}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {modal === 'settings' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-modal-title"
          data-title-modal="settings"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
          onClick={() => setModal(null)}
        >
          <div
            className="stadium-panel flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden p-4 sm:p-5"
            style={{ boxShadow: 'var(--shadow-float)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 pb-3">
              <h2 id="settings-modal-title" className="font-display text-lg font-bold uppercase">
                Configurações
              </h2>
              <button
                type="button"
                aria-label="Fechar configurações"
                onClick={() => setModal(null)}
                className="focus-ring inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-control)] hover:bg-white/10"
              >
                <CloseCrossIcon className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <div className="game-scrollbar mt-3 min-h-0 flex-1 space-y-3.5 overflow-y-auto pr-1 text-xs sm:mt-4">
              <label className="block">
                <span className="font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                  Aparência visual
                </span>
                <select
                  value={settings.theme}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, theme: e.target.value as ThemeMode })
                  }
                  className="stadium-panel-alt mt-1 w-full px-3 py-2 text-xs"
                >
                  <option value="stadium">Estádio (Padrão)</option>
                  <option value="light">Claro (Mesa da Comissão)</option>
                  <option value="dark">Escuro (Vestiário Noturno)</option>
                  <option value="system">Seguir Sistema</option>
                </select>
              </label>

              <label className="block">
                <span className="font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                  Tamanho do texto
                </span>
                <select
                  value={settings.textSize}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, textSize: e.target.value as TextScale })
                  }
                  className="stadium-panel-alt mt-1 w-full px-3 py-2 text-xs"
                >
                  <option value="normal">Normal (16 px)</option>
                  <option value="large">Grande (18 px)</option>
                  <option value="xlarge">Maior (20 px)</option>
                </select>
              </label>

              <label className="block">
                <span className="font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                  Nível dos clubes rivais
                </span>
                <select
                  value={settings.aiDifficulty ?? 'equilibrada'}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      aiDifficulty: e.target.value as AiDifficulty,
                    })
                  }
                  className="stadium-panel-alt mt-1 w-full px-3 py-2 text-xs"
                >
                  <option value="equilibrada">Equilibrada (Padrão)</option>
                  <option value="desafiadora">Desafiadora (+5% força rival)</option>
                  <option value="lendaria">Lendária (+10% força rival)</option>
                </select>
              </label>

              <label className="block">
                <span className="font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                  Velocidade padrão da partida
                </span>
                <select
                  value={settings.matchSpeed}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      matchSpeed: e.target.value as GameSettings['matchSpeed'],
                    })
                  }
                  className="stadium-panel-alt mt-1 w-full px-3 py-2 text-xs"
                >
                  <option value="1x">Manual (1x)</option>
                  <option value="2x">Acelerada (2x)</option>
                  <option value="4x">Rápida (4x)</option>
                  <option value="8x">Ultra (8x)</option>
                  <option value="highlights">Lances Importantes</option>
                  <option value="summary">Resumo Rápido</option>
                  <option value="instant">Instantânea</option>
                </select>
              </label>

              <label className="block">
                <div className="flex justify-between">
                  <span style={{ color: 'var(--color-text-secondary)' }}>Volume de campo (apito e torcida)</span>
                  <span className="font-bold tabular-nums">{settings.sfxVolume ?? 80}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={settings.sfxVolume ?? 80}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value) })
                  }
                  className="mt-1 w-full accent-[#6CC4F5]"
                />
              </label>

              <label className="flex items-center justify-between pt-1">
                <span>Sons de partida e estádio</span>
                <input
                  type="checkbox"
                  checked={settings.soundEnabled}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, soundEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#157A3A]"
                />
              </label>

              <label className="flex items-center justify-between">
                <span>Modo uma mão (botões maiores no rodapé)</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings.oneHandMode)}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, oneHandMode: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#157A3A]"
                />
              </label>

              <label className="flex items-center justify-between">
                <span>Modo leve (economiza bateria)</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings.economyMode)}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, economyMode: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#157A3A]"
                />
              </label>

              <label className="flex items-center justify-between">
                <span>Cenas de título e contratação</span>
                <input
                  type="checkbox"
                  checked={settings.videosEnabled !== false}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, videosEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#157A3A]"
                />
              </label>

              <label className="flex items-center justify-between">
                <span>Reduzir movimento e animações</span>
                <input
                  type="checkbox"
                  checked={settings.reduceMotion}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, reduceMotion: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#157A3A]"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Credits Modal */}
      {modal === 'credits' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="credits-modal-title"
          data-title-modal="credits"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
          onClick={() => setModal(null)}
        >
          <div
            className="stadium-panel game-scrollbar max-h-[92dvh] w-full max-w-md overflow-y-auto p-4 sm:p-5"
            style={{ boxShadow: 'var(--shadow-float)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 id="credits-modal-title" className="font-display text-lg font-bold uppercase">
                Sobre · {GAME_TITLE}
              </h2>
              <button
                type="button"
                aria-label="Fechar créditos"
                onClick={() => setModal(null)}
                className="focus-ring inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-control)] hover:bg-white/10"
              >
                <CloseCrossIcon className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <div className="mt-4 space-y-2.5 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
              <p>
                <strong style={{ color: 'var(--color-text-primary)' }}>{GAME_TITLE}</strong> ({GAME_VERSION}) é um jogo brasileiro independente de gestão de futebol que roda direto no navegador e no celular, mesmo sem internet.
              </p>
              <p>
                56 clubes brasileiros originais, ficha de 16 atributos, prancheta tática, vestiário no intervalo aos 45&apos;, negociações multi-rodadas, comissão técnica e 4 gravações locais com salvamento automático.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
