import { useEffect, useState } from 'react';
import { CHALLENGE_SCENARIOS, CLUB_TEMPLATES } from '../../data/seed/clubs';
import {
  BRAND_CONFIG,
  DATA_PROFILE_LABELS,
  GAME_TITLE,
  GAME_VERSION,
} from '../../game/constants';
import { formatCurrencyShortBRL, simulateQuickFriendly } from '../../game/simulationLoop';
import { getSaveLoadWarnings, SAVE_WARNING_EVENT } from '../../game/storage';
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
  CloseCrossIcon,
  DatabaseStackIcon,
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

function formatSaveLoadWarnings(): string | null {
  const warnings = getSaveLoadWarnings();
  if (warnings.length === 0) return null;
  const extra = warnings.length > 1 ? ` (${warnings.length - 1} outro(s) aviso(s))` : '';
  return `${warnings[0]}${extra}`;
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
  const [saveLoadWarning, setSaveLoadWarning] = useState<string | null>(formatSaveLoadWarnings);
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
          if (latestSave && savesHydrated) {
            onContinue();
          } else {
            requestNewGame();
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal, confirmNewCareer, onContinue, onNewGame, latestSave, savesHydrated]);

  useEffect(() => {
    if (!modal || modal === 'saves') return;
    const dialog = document.querySelector<HTMLElement>(`[data-title-modal="${modal}"]`);
    const focusable = dialog?.querySelector<HTMLElement>(
      'button, [href], select, input, textarea, [tabindex]:not([tabindex="-1"])'
    );
    focusable?.focus();
  }, [modal]);

  useEffect(() => {
    const refreshWarnings = () => setSaveLoadWarning(formatSaveLoadWarnings());
    refreshWarnings();
    window.addEventListener(SAVE_WARNING_EVENT, refreshWarnings);
    return () => window.removeEventListener(SAVE_WARNING_EVENT, refreshWarnings);
  }, [saves, savesHydrated]);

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

  const activeSeasonYear = latestSave?.seasonYear ?? BRAND_CONFIG.seasonYear;
  const savedCareersCount = saves.length;
  const savedCareersLabel =
    savedCareersCount === 1
      ? '1 carreira salva'
      : `${savedCareersCount} carreiras salvas`;

  return (
    <div
      className="relative flex min-h-[100dvh] items-center justify-center overflow-x-hidden p-3 sm:p-6 md:p-8 [@media(orientation:landscape)_and_(max-height:540px)]:p-2"
      style={{ backgroundColor: '#0A0D0B', color: '#1A1A1A' }}
    >
      {/* 1. Cenário: Mesa de madeira escura do treinador com vinheta suave */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <img
          src="/assets/aistudio/mesa_treinador_start.jpg"
          alt=""
          className="h-full w-full scale-[1.01] object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 84% 66% at 50% 42%, rgba(0, 0, 0, 0.24) 0%, rgba(0, 0, 0, 0.64) 70%, rgba(0, 0, 0, 0.88) 100%)',
          }}
        />
      </div>

      {/* Utilitários discretos de PWA/Offline no canto superior (fora da folha) */}
      <div className="fixed top-2.5 right-3 z-20 hidden items-center gap-2 sm:flex [@media(orientation:landscape)_and_(max-height:540px)]:hidden">
        <OfflineIndicator />
        <PWAInstallButton compact />
      </div>

      {/* 2. Folha Central: Primeira Página de Jornal Esportivo (#E8DFCE) */}
      <article
        aria-label="Primeira página do jornal Prancheta"
        className="newsprint-frontpage relative z-10 w-full max-w-[960px] border border-[#1A1A1A]/30 px-5 py-5 sm:px-8 sm:py-6 md:px-10 md:py-7 [@media(orientation:landscape)_and_(max-height:540px)]:px-5 [@media(orientation:landscape)_and_(max-height:540px)]:py-3"
      >
        {/* Expediente no topo */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1A1A1A]/30 pb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#1A1A1A]/80 [@media(orientation:landscape)_and_(max-height:540px)]:pb-1.5 [@media(orientation:landscape)_and_(max-height:540px)]:text-[10px]">
          <div className="flex items-center gap-2 tabular-nums">
            <span>ANO IV · Nº {activeSeasonYear}</span>
            <span className="text-[#1A1A1A]/40" aria-hidden="true">|</span>
            <span>SÃO PAULO, BRASIL</span>
          </div>

          <nav aria-label="Expediente e utilitários" className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {showDataPacks && (
              <>
                <button
                  type="button"
                  onClick={onOpenDataPacks}
                  aria-label={`Base de Dados · ${DATA_PROFILE_LABELS[activeDataProfile]}`}
                  title={`Base de Dados · ${DATA_PROFILE_LABELS[activeDataProfile]}`}
                  className="focus-ring inline-flex items-center gap-1.5 font-semibold normal-case tracking-normal text-[#1A1A1A]/85 underline decoration-[#1A1A1A]/35 underline-offset-4 transition-colors hover:text-[#C0392B]"
                >
                  <DatabaseStackIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>Base de Dados</span>
                </button>
                <span className="text-[#1A1A1A]/35" aria-hidden="true">·</span>
              </>
            )}
            <button
              type="button"
              onClick={() => setModal('settings')}
              aria-label="Configurações"
              className="focus-ring inline-flex items-center font-semibold normal-case tracking-normal text-[#1A1A1A]/85 underline decoration-[#1A1A1A]/35 underline-offset-4 transition-colors hover:text-[#C0392B]"
            >
              Configurações
            </button>
            <span className="text-[#1A1A1A]/35" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setModal('credits')}
              aria-label={`Informações · ${GAME_VERSION}`}
              className="focus-ring inline-flex items-center font-semibold normal-case tracking-normal text-[#1A1A1A]/85 underline decoration-[#1A1A1A]/35 underline-offset-4 transition-colors hover:text-[#C0392B]"
            >
              Informações
            </button>
          </nav>
        </header>

        {/* Masthead — Recorte de papel rasgado com PRANCHETA + Edição Especial + filete duplo */}
        <section
          aria-label="Cabeçalho do jornal"
          className="newsprint-double-rule mb-5 pt-4 pb-3 text-center [@media(orientation:landscape)_and_(max-height:540px)]:mb-3 [@media(orientation:landscape)_and_(max-height:540px)]:pt-2 [@media(orientation:landscape)_and_(max-height:540px)]:pb-1.5"
        >
          <div className="flex flex-col items-center justify-center">
            <div
              style={{
                filter:
                  'drop-shadow(rgba(0, 0, 0, 0.34) 0px 6px 10px) drop-shadow(rgba(0, 0, 0, 0.22) 0px 2px 3px)',
                transform: 'rotate(-1deg)',
              }}
            >
              <h1 className="newsprint-cutout-title inline-block whitespace-nowrap px-6 py-2 text-4xl font-black uppercase leading-none tracking-[-0.03em] sm:text-5xl md:text-6xl [@media(orientation:landscape)_and_(max-height:540px)]:px-4 [@media(orientation:landscape)_and_(max-height:540px)]:py-1 [@media(orientation:landscape)_and_(max-height:540px)]:text-3xl">
                {GAME_TITLE}
              </h1>
            </div>
            <p className="mt-2.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#1A1A1A] tabular-nums sm:text-xs [@media(orientation:landscape)_and_(max-height:540px)]:mt-1.5 [@media(orientation:landscape)_and_(max-height:540px)]:text-[10px]">
              EDIÇÃO ESPECIAL
              <span className="mx-1.5 text-[#C0392B]" aria-hidden="true">·</span>
              TEMPORADA {activeSeasonYear}
              <span className="mx-1.5 text-[#C0392B]" aria-hidden="true">·</span>
              CADERNO DE ESPORTES
            </p>
          </div>
        </section>

        {/* 3. Colunas Principais (Grid 2 colunas com divisor vertical) */}
        <main className="grid grid-cols-1 gap-6 border-b-2 border-[#1A1A1A] pb-5 md:grid-cols-12 md:gap-0 [@media(orientation:landscape)_and_(max-height:540px)]:grid-cols-12 [@media(orientation:landscape)_and_(max-height:540px)]:gap-0 [@media(orientation:landscape)_and_(max-height:540px)]:pb-3">
          {/* Coluna 1 — CONTINUAR */}
          <section
            aria-label="Manchete principal: Continuar campanha"
            className="flex flex-col justify-between md:col-span-7 md:border-r md:border-[#1A1A1A]/35 md:pr-7 [@media(orientation:landscape)_and_(max-height:540px)]:col-span-7 [@media(orientation:landscape)_and_(max-height:540px)]:border-r [@media(orientation:landscape)_and_(max-height:540px)]:border-[#1A1A1A]/35 [@media(orientation:landscape)_and_(max-height:540px)]:pr-5"
          >
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span
                  className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#E8DFCE]"
                  style={{
                    backgroundColor: latestSave && savesHydrated ? '#C0392B' : '#585D59',
                  }}
                >
                  {latestSave && savesHydrated ? 'EM CURSO' : 'SEM CAMPANHA'}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider tabular-nums text-[#1A1A1A]/70">
                  {!savesHydrated
                    ? 'Carregando edição...'
                    : latestSave
                      ? `Rodada ${latestSave.round}/${latestSave.totalRounds}`
                      : 'Nenhuma rodada iniciada'}
                </span>
              </div>

              <h2 className="font-display mb-3 text-4xl font-extrabold uppercase leading-[0.95] tracking-[-0.02em] text-[#1A1A1A] sm:text-5xl md:text-6xl [@media(orientation:landscape)_and_(max-height:540px)]:mb-1.5 [@media(orientation:landscape)_and_(max-height:540px)]:text-3xl">
                CONTINUAR
              </h2>

              <div className="mb-3 flex items-center gap-2.5 border-l-2 border-[#1A1A1A] pl-3 [@media(orientation:landscape)_and_(max-height:540px)]:mb-2">
                {latestSave && savesHydrated && (
                  <ClubCrest
                    shortName={
                      latestSaveClub?.shortName ??
                      deriveFallbackShortName(latestSave.clubName)
                    }
                    colors={
                      latestSaveClub?.colors ?? {
                        primary: '#1A1A1A',
                        secondary: '#E8DFCE',
                        accent: '#C0392B',
                      }
                    }
                    pattern={latestSaveClub?.badgePattern ?? 'vertical'}
                    tier={latestSaveClub?.tier ?? 'medio'}
                    size="xs"
                    clubName={latestSave.clubName}
                  />
                )}
                <p
                  className="truncate text-base italic leading-snug text-[#1A1A1A]/85 sm:text-lg [@media(orientation:landscape)_and_(max-height:540px)]:text-sm"
                  style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                >
                  {!savesHydrated
                    ? 'Recuperando carreira salva...'
                    : latestSave
                      ? `${latestSave.clubName} · Temporada ${latestSave.seasonYear ?? BRAND_CONFIG.seasonYear}`
                      : 'Nenhuma carreira salva ainda'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1A1A1A]/25 pt-3 [@media(orientation:landscape)_and_(max-height:540px)]:pt-2">
              <button
                type="button"
                disabled={!latestSave || !savesHydrated}
                onClick={onContinue}
                className="focus-ring group inline-flex min-h-[42px] items-center gap-3 bg-[#1A1A1A] px-5 py-2.5 text-xs font-bold uppercase tracking-widest text-[#E8DFCE] transition-colors hover:bg-[#C0392B] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 [@media(orientation:landscape)_and_(max-height:540px)]:min-h-[34px] [@media(orientation:landscape)_and_(max-height:540px)]:px-4 [@media(orientation:landscape)_and_(max-height:540px)]:py-1.5"
              >
                <span>RETOMAR CAMPANHA</span>
                <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
                  →
                </span>
              </button>
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#1A1A1A]/60">
                {latestSave && savesHydrated ? 'EDIÇÃO ATUAL' : 'INICIE AO LADO'}
              </span>
            </div>
          </section>

          {/* Coluna 2 — NOVA CARREIRA */}
          <section
            aria-label="Segunda manchete: Nova carreira"
            className="flex flex-col justify-between border-t border-[#1A1A1A]/30 pt-5 md:col-span-5 md:border-t-0 md:pt-0 md:pl-7 [@media(orientation:landscape)_and_(max-height:540px)]:col-span-5 [@media(orientation:landscape)_and_(max-height:540px)]:border-t-0 [@media(orientation:landscape)_and_(max-height:540px)]:pt-0 [@media(orientation:landscape)_and_(max-height:540px)]:pl-5"
          >
            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="border border-[#1A1A1A] px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#1A1A1A]">
                  NOVA TEMPORADA
                </span>
              </div>

              <h2 className="font-display mb-2.5 text-3xl font-extrabold uppercase leading-[0.98] tracking-[-0.02em] text-[#1A1A1A] sm:text-[40px] [@media(orientation:landscape)_and_(max-height:540px)]:mb-1.5 [@media(orientation:landscape)_and_(max-height:540px)]:text-2xl">
                NOVA CARREIRA
              </h2>

              <p
                className="mb-3 text-base italic leading-snug text-[#1A1A1A]/85 [@media(orientation:landscape)_and_(max-height:540px)]:mb-2 [@media(orientation:landscape)_and_(max-height:540px)]:text-sm"
                style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
              >
                Assuma o comando técnico
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1A1A1A]/25 pt-3 [@media(orientation:landscape)_and_(max-height:540px)]:pt-2">
              <button
                type="button"
                data-start="true"
                disabled={!savesHydrated}
                onClick={requestNewGame}
                className="focus-ring group inline-flex min-h-[42px] items-center gap-2.5 border-2 border-[#1A1A1A] bg-transparent px-4 py-2 text-xs font-bold uppercase tracking-widest text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE] active:scale-[0.98] disabled:opacity-45 [@media(orientation:landscape)_and_(max-height:540px)]:min-h-[34px] [@media(orientation:landscape)_and_(max-height:540px)]:px-3 [@media(orientation:landscape)_and_(max-height:540px)]:py-1.5"
              >
                <span>INICIAR CARREIRA</span>
                <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
                  →
                </span>
              </button>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1A1A1A]/60">
                TECLA ENTER
              </span>
            </div>
          </section>
          {saveLoadWarning && (
            <div
              role="alert"
              className="border-l-4 border-[#C0392B] bg-[#C0392B]/10 p-3 text-sm text-[#1A1A1A] md:col-span-12"
            >
              <strong>Aviso de carregamento ou gravação de carreira.</strong>{' '}
              {saveLoadWarning} Confira Arquivo → Carregar antes de iniciar outra carreira.
            </div>
          )}
        </main>

        {/* 4. Rodapé de Notas Curtas (Grid 3 colunas com divisores) */}
        <section
          aria-label="Notas rápidas"
          className="grid grid-cols-1 gap-4 border-b border-[#1A1A1A]/40 pt-4 pb-4 sm:grid-cols-3 sm:gap-0 [@media(orientation:landscape)_and_(max-height:540px)]:grid-cols-3 [@media(orientation:landscape)_and_(max-height:540px)]:gap-0 [@media(orientation:landscape)_and_(max-height:540px)]:py-2.5"
        >
          {/* Nota 1: Carregar */}
          <button
            type="button"
            onClick={() => setModal('saves')}
            className="focus-ring group flex flex-col justify-between text-left sm:border-r sm:border-[#1A1A1A]/30 sm:pr-5 [@media(orientation:landscape)_and_(max-height:540px)]:border-r [@media(orientation:landscape)_and_(max-height:540px)]:border-[#1A1A1A]/30 [@media(orientation:landscape)_and_(max-height:540px)]:pr-3"
          >
            <div>
              <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-widest text-[#C0392B]">
                ARQUIVO
              </span>
              <h3 className="font-display text-xl font-extrabold uppercase tracking-tight text-[#1A1A1A] transition-colors group-hover:text-[#C0392B] sm:text-2xl [@media(orientation:landscape)_and_(max-height:540px)]:text-lg">
                CARREGAR
              </h3>
              <p
                className="mt-0.5 text-xs tabular-nums text-[#1A1A1A]/75"
                style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
              >
                {savedCareersLabel}
              </p>
            </div>
            <span className="mt-2 inline-block text-[10px] font-bold uppercase tracking-wider text-[#1A1A1A]/65 transition-colors group-hover:text-[#1A1A1A] [@media(orientation:landscape)_and_(max-height:540px)]:mt-1">
              ABRIR ARQUIVO →
            </span>
          </button>

          {/* Nota 2: Jogo Rápido */}
          <button
            type="button"
            onClick={() => {
              setQuickResult(null);
              setModal('quick_match');
            }}
            className="focus-ring group flex flex-col justify-between border-t border-[#1A1A1A]/20 pt-3 text-left sm:border-t-0 sm:border-r sm:border-[#1A1A1A]/30 sm:px-5 sm:pt-0 [@media(orientation:landscape)_and_(max-height:540px)]:border-t-0 [@media(orientation:landscape)_and_(max-height:540px)]:border-r [@media(orientation:landscape)_and_(max-height:540px)]:border-[#1A1A1A]/30 [@media(orientation:landscape)_and_(max-height:540px)]:px-3 [@media(orientation:landscape)_and_(max-height:540px)]:pt-0"
          >
            <div>
              <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-widest text-[#C0392B]">
                AMISTOSO
              </span>
              <h3 className="font-display text-xl font-extrabold uppercase tracking-tight text-[#1A1A1A] transition-colors group-hover:text-[#C0392B] sm:text-2xl [@media(orientation:landscape)_and_(max-height:540px)]:text-lg">
                JOGO RÁPIDO
              </h3>
              <p
                className="mt-0.5 text-xs text-[#1A1A1A]/75"
                style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
              >
                Partida amistosa
              </p>
            </div>
            <span className="mt-2 inline-block text-[10px] font-bold uppercase tracking-wider text-[#1A1A1A]/65 transition-colors group-hover:text-[#1A1A1A] [@media(orientation:landscape)_and_(max-height:540px)]:mt-1">
              ESCALAR TIMES →
            </span>
          </button>

          {/* Nota 3: Desafios */}
          <button
            type="button"
            onClick={() => setModal('challenges')}
            className="focus-ring group flex flex-col justify-between border-t border-[#1A1A1A]/20 pt-3 text-left sm:border-t-0 sm:pt-0 sm:pl-5 [@media(orientation:landscape)_and_(max-height:540px)]:border-t-0 [@media(orientation:landscape)_and_(max-height:540px)]:pt-0 [@media(orientation:landscape)_and_(max-height:540px)]:pl-3"
          >
            <div>
              <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-widest text-[#C0392B]">
                CENÁRIOS
              </span>
              <h3 className="font-display text-xl font-extrabold uppercase tracking-tight text-[#1A1A1A] transition-colors group-hover:text-[#C0392B] sm:text-2xl [@media(orientation:landscape)_and_(max-height:540px)]:text-lg">
                DESAFIOS
              </h3>
              <p
                className="mt-0.5 text-xs text-[#1A1A1A]/75"
                style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
              >
                Cenários históricos
              </p>
            </div>
            <span className="mt-2 inline-block text-[10px] font-bold uppercase tracking-wider text-[#1A1A1A]/65 transition-colors group-hover:text-[#1A1A1A] [@media(orientation:landscape)_and_(max-height:540px)]:mt-1">
              VER CENÁRIOS →
            </span>
          </button>
        </section>

        {/* Colofão de rodapé com versão e atalhos */}
        <footer className="flex flex-wrap items-center justify-between gap-2 pt-2.5 text-[11px] text-[#1A1A1A]/65 [@media(orientation:landscape)_and_(max-height:540px)]:pt-1.5 [@media(orientation:landscape)_and_(max-height:540px)]:text-[10px]">
          <span className="tabular-nums">
            {GAME_TITLE} {GAME_VERSION} · {DATA_PROFILE_LABELS[activeDataProfile]}
          </span>
          <span className="font-medium uppercase tracking-wider">
            ENTER INICIAR · ESC FECHAR
          </span>
        </footer>
      </article>

      {confirmNewCareer && latestSave && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-new-career-title"
          data-title-modal="confirm_new_career"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-[3px] sm:p-5"
          onClick={() => setConfirmNewCareer(false)}
        >
          <div
            className="newsprint-frontpage game-scrollbar max-h-[92dvh] w-full max-w-[480px] overflow-y-auto rounded-none border-2 border-[#1A1A1A] px-5 py-5 text-[#1A1A1A] sm:px-7 sm:py-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="newsprint-double-rule mb-4 flex items-start justify-between gap-4 pb-3">
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#C0392B]">
                  AVISO · GRAVAÇÃO AUTOMÁTICA
                </span>
                <h2
                  id="confirm-new-career-title"
                  className="font-display mt-0.5 text-xl font-extrabold uppercase leading-none text-[#1A1A1A] sm:text-2xl"
                >
                  SUBSTITUIR CARREIRA SALVA?
                </h2>
              </div>
              <button
                type="button"
                aria-label="Cancelar nova carreira"
                onClick={() => setConfirmNewCareer(false)}
                className="focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-none border border-[#1A1A1A] bg-transparent text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE]"
              >
                <CloseCrossIcon className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <p className="text-[13px] leading-relaxed text-[#1A1A1A]/85">
              Já existe uma carreira salva no <strong className="font-bold text-[#1A1A1A]">{latestSave.clubName}</strong>.
              Começar outra substitui a gravação automática. Cancelar mantém sua campanha atual.
            </p>
            <div className="mt-5 flex flex-col gap-2.5 border-t border-[#1A1A1A]/25 pt-4 sm:flex-row">
              <button
                type="button"
                onClick={() => setConfirmNewCareer(false)}
                className="focus-ring min-h-[40px] flex-1 rounded-none border border-[#1A1A1A] bg-[#F4EFE6] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE]"
              >
                CANCELAR
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmNewCareer(false);
                  onNewGame();
                }}
                className="focus-ring min-h-[40px] flex-1 rounded-none bg-[#1A1A1A] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#E8DFCE] transition-colors hover:bg-[#C0392B]"
              >
                COMEÇAR NOVA CARREIRA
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

      {/* Quick Match Modal — Padrão Jornal Esportivo */}
      {modal === 'quick_match' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-match-title"
          data-title-modal="quick_match"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-[3px] sm:p-5"
          onClick={() => setModal(null)}
        >
          <div
            className="newsprint-frontpage game-scrollbar max-h-[92dvh] w-full max-w-[560px] overflow-y-auto rounded-none border-2 border-[#1A1A1A] px-5 py-5 text-[#1A1A1A] sm:px-7 sm:py-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabeçalho + Filete Duplo */}
            <div className="newsprint-double-rule mb-5 flex items-start justify-between gap-4 pb-3.5">
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#C0392B]">
                  AMISTOSO · PARTIDA AVULSA
                </span>
                <h2
                  id="quick-match-title"
                  className="font-display mt-0.5 text-2xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#1A1A1A] sm:text-[28px]"
                >
                  JOGO RÁPIDO (AMISTOSO)
                </h2>
              </div>
              <button
                type="button"
                aria-label="Fechar jogo rápido"
                onClick={() => setModal(null)}
                className="focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-none border border-[#1A1A1A] bg-transparent text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE]"
              >
                <CloseCrossIcon className="h-4 w-4" aria-hidden />
              </button>
            </div>

            {/* Seletores de Times (Grid 2 colunas) */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#1A1A1A]/75">
                  Mandante
                </span>
                <select
                  value={quickHomeId}
                  onChange={(e) => setQuickHomeId(e.target.value)}
                  className="focus-ring mt-1.5 w-full rounded-none border border-[#1A1A1A] bg-[#F4EFE6] px-3 py-2 text-xs font-medium text-[#1A1A1A]"
                >
                  {CLUB_TEMPLATES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#1A1A1A]/75">
                  Visitante
                </span>
                <select
                  value={quickAwayId}
                  onChange={(e) => setQuickAwayId(e.target.value)}
                  className="focus-ring mt-1.5 w-full rounded-none border border-[#1A1A1A] bg-[#F4EFE6] px-3 py-2 text-xs font-medium text-[#1A1A1A]"
                >
                  {CLUB_TEMPLATES.filter((c) => c.id !== quickHomeId).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Filete fino + Botão Principal */}
            <div className="mt-5 border-t border-[#1A1A1A]/25 pt-4">
              <button
                type="button"
                onClick={handleRunQuickMatch}
                className="focus-ring touch-target w-full rounded-none bg-[#1A1A1A] px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-[#E8DFCE] transition-colors hover:bg-[#C0392B] active:scale-[0.99]"
              >
                JOGAR AMISTOSO AGORA
              </button>
            </div>

            {quickResult && (
              <div className="mt-5 border border-[#1A1A1A] bg-[#F4EFE6]/70 p-4 text-xs text-[#1A1A1A]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ClubCrest
                      shortName={quickResult.homeClub.shortName}
                      colors={quickResult.homeClub.colors}
                      size="sm"
                    />
                    <span className="font-display text-sm font-extrabold uppercase">
                      {quickResult.homeClub.shortName}
                    </span>
                  </div>
                  <div className="font-display text-[length:var(--text-score)] font-extrabold leading-none tabular-nums text-[#1A1A1A]">
                    {quickResult.fixture.homeGoals} - {quickResult.fixture.awayGoals}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-extrabold uppercase">
                      {quickResult.awayClub.shortName}
                    </span>
                    <ClubCrest
                      shortName={quickResult.awayClub.shortName}
                      colors={quickResult.awayClub.colors}
                      size="sm"
                    />
                  </div>
                </div>
                <p className="mt-2.5 text-[#1A1A1A]/80">
                  {quickResult.fixture.stats?.tacticalSummary}
                </p>
                <div className="mt-3 max-h-36 space-y-1.5 overflow-y-auto border-t border-[#1A1A1A]/20 pt-2.5">
                  {quickResult.fixture.events.map((ev, i) => (
                    <div key={`${ev.minute}-${i}`} className="text-[#1A1A1A]/85">
                      <strong className="font-bold tabular-nums text-[#C0392B]">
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

      {/* Challenges Modal — Padrão Jornal Esportivo */}
      {modal === 'challenges' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="challenges-modal-title"
          data-title-modal="challenges"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-[3px] sm:p-5"
          onClick={() => setModal(null)}
        >
          <div
            className="newsprint-frontpage game-scrollbar max-h-[92dvh] w-full max-w-[660px] overflow-y-auto rounded-none border-2 border-[#1A1A1A] px-5 py-5 text-[#1A1A1A] sm:px-7 sm:py-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabeçalho + Filete Duplo */}
            <div className="newsprint-double-rule mb-5 flex items-start justify-between gap-4 pb-3.5">
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#C0392B]">
                  CENÁRIOS · DESAFIOS
                </span>
                <h2
                  id="challenges-modal-title"
                  className="font-display mt-0.5 text-2xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#1A1A1A] sm:text-[28px]"
                >
                  DESAFIOS DA DIRETORIA
                </h2>
              </div>
              <button
                type="button"
                aria-label="Fechar desafios"
                onClick={() => setModal(null)}
                className="focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-none border border-[#1A1A1A] bg-transparent text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE]"
              >
                <CloseCrossIcon className="h-4 w-4" aria-hidden />
              </button>
            </div>

            {/* Cards de Desafios */}
            <div className="space-y-3.5">
              {CHALLENGE_SCENARIOS.map((chg) => {
                const club = CLUB_TEMPLATES.find((c) => c.id === chg.clubId)!;
                return (
                  <article
                    key={chg.id}
                    className="rounded-none border border-[#1A1A1A] bg-[#F4EFE6] p-4 text-xs text-[#1A1A1A]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#1A1A1A]/30 bg-[#E8DFCE]/70">
                          <ClubCrest
                            shortName={club.shortName}
                            colors={club.colors}
                            pattern={club.badgePattern}
                            tier={club.tier}
                            size="sm"
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-display text-base font-extrabold uppercase leading-tight text-[#1A1A1A]">
                            {chg.title}
                          </h3>
                          <div className="mt-0.5 text-[11px] font-medium tabular-nums text-[#1A1A1A]/70">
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
                        className="focus-ring min-h-[38px] shrink-0 rounded-none bg-[#1A1A1A] px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#E8DFCE] transition-colors hover:bg-[#C0392B]"
                      >
                        ASSUMIR CLUBE
                      </button>
                    </div>
                    <p className="mt-3 leading-relaxed text-[#1A1A1A]/85">
                      {chg.description}
                    </p>
                    <div className="mt-3 border-t border-[#1A1A1A]/20 pt-2.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#C0392B]">
                      META: {chg.goalText}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal — Padrão Jornal Esportivo */}
      {modal === 'settings' && (() => {
        const masterPct = settings.masterVolume ?? 75;
        const uiPct = settings.uiVolume ?? 65;
        const sfxPct = settings.sfxVolume ?? 80;
        const crowdPct = settings.crowdVolume ?? 70;
        const sliderBg = (pct: number) =>
          `linear-gradient(to right, #C0392B 0%, #C0392B ${pct}%, rgba(26, 26, 26, 0.22) ${pct}%, rgba(26, 26, 26, 0.22) 100%)`;
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-modal-title"
            data-title-modal="settings"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-[3px] sm:p-5"
            onClick={() => setModal(null)}
          >
            <div
              className="newsprint-frontpage flex max-h-[92dvh] w-full max-w-[540px] flex-col overflow-hidden rounded-none border-2 border-[#1A1A1A] px-5 py-5 text-[#1A1A1A] sm:px-7 sm:py-6"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Cabeçalho + Filete Duplo */}
              <div className="newsprint-double-rule mb-5 flex shrink-0 items-start justify-between gap-4 pb-3.5">
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#C0392B]">
                    AJUSTES · PREFERÊNCIAS
                  </span>
                  <h2
                    id="settings-modal-title"
                    className="font-display mt-0.5 text-2xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#1A1A1A] sm:text-[28px]"
                  >
                    CONFIGURAÇÕES
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Fechar configurações"
                  onClick={() => setModal(null)}
                  className="focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-none border border-[#1A1A1A] bg-transparent text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE]"
                >
                  <CloseCrossIcon className="h-4 w-4" aria-hidden />
                </button>
              </div>

              <div className="game-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto pr-1 text-xs">
                {/* 4 Seletores (Dropdowns editoriais) */}
                <div className="space-y-3">
                  <label className="block">
                    <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#1A1A1A]/75">
                      Aparência visual
                    </span>
                    <select
                      value={settings.theme === 'dark' ? 'dark' : 'stadium'}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, theme: e.target.value as ThemeMode })
                      }
                      className="focus-ring mt-1 w-full rounded-none border border-[#1A1A1A] bg-[#F4EFE6] px-3 py-2 text-xs font-medium text-[#1A1A1A]"
                    >
                      <option value="stadium">Estádio (Ardósia · Padrão)</option>
                      <option value="dark">Vestiário Noturno (Contraste)</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#1A1A1A]/75">
                      Tamanho do texto
                    </span>
                    <select
                      value={settings.textSize}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, textSize: e.target.value as TextScale })
                      }
                      className="focus-ring mt-1 w-full rounded-none border border-[#1A1A1A] bg-[#F4EFE6] px-3 py-2 text-xs font-medium text-[#1A1A1A]"
                    >
                      <option value="normal">Normal (16 px)</option>
                      <option value="large">Grande (18 px)</option>
                      <option value="xlarge">Maior (20 px)</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#1A1A1A]/75">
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
                      className="focus-ring mt-1 w-full rounded-none border border-[#1A1A1A] bg-[#F4EFE6] px-3 py-2 text-xs font-medium text-[#1A1A1A]"
                    >
                      <option value="equilibrada">Equilibrada (Padrão)</option>
                      <option value="desafiadora">Desafiadora (+5% força rival)</option>
                      <option value="lendaria">Lendária (+10% força rival)</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#1A1A1A]/75">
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
                      className="focus-ring mt-1 w-full rounded-none border border-[#1A1A1A] bg-[#F4EFE6] px-3 py-2 text-xs font-medium text-[#1A1A1A]"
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
                </div>

                {/* Controles de Volume por Canal */}
                <div className="space-y-3 border-t border-[#1A1A1A]/25 pt-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#C0392B]">
                    Volumes por Canal
                  </div>

                  <label className="block">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#1A1A1A]">Volume geral</span>
                      <span className="font-bold tabular-nums text-[#C0392B]">{masterPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={masterPct}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, masterVolume: Number(e.target.value) })
                      }
                      className="newsprint-range focus-ring mt-1.5 w-full"
                      style={{ background: sliderBg(masterPct) }}
                    />
                  </label>

                  <label className="block">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#1A1A1A]">
                        Interface e TopBar (menus e cliques)
                      </span>
                      <span className="font-bold tabular-nums text-[#C0392B]">{uiPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={uiPct}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, uiVolume: Number(e.target.value) })
                      }
                      className="newsprint-range focus-ring mt-1.5 w-full"
                      style={{ background: sliderBg(uiPct) }}
                    />
                  </label>

                  <label className="block">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#1A1A1A]">
                        Efeitos de campo (apito e bola)
                      </span>
                      <span className="font-bold tabular-nums text-[#C0392B]">{sfxPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={sfxPct}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value) })
                      }
                      className="newsprint-range focus-ring mt-1.5 w-full"
                      style={{ background: sliderBg(sfxPct) }}
                    />
                  </label>

                  <label className="block">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#1A1A1A]">Torcida e estádio</span>
                      <span className="font-bold tabular-nums text-[#C0392B]">{crowdPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={crowdPct}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, crowdVolume: Number(e.target.value) })
                      }
                      className="newsprint-range focus-ring mt-1.5 w-full"
                      style={{ background: sliderBg(crowdPct) }}
                    />
                  </label>
                  <label className="block">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#1A1A1A]">
                        Ritmo do relógio da partida
                      </span>
                      <span className="font-bold tabular-nums text-[#C0392B]">
                        {(settings.matchPaceScale ?? 0.75).toFixed(2).replace('.', ',')}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={25}
                      max={200}
                      step={5}
                      value={Math.round((settings.matchPaceScale ?? 0.75) * 100)}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          matchPaceScale: Number(e.target.value) / 100,
                        })
                      }
                      className="newsprint-range focus-ring mt-1.5 w-full"
                      style={{
                        background: sliderBg(
                          Math.round((((settings.matchPaceScale ?? 0.75) - 0.25) / 1.75) * 100)
                        ),
                      }}
                    />
                    <div className="mt-0.5 flex items-center justify-between text-[10px] text-[#57534E]">
                      <span>Cadenciado (0,25x)</span>
                      <span>Padrão (1,00x)</span>
                      <span>Rápido (2,00x)</span>
                    </div>
                  </label>
                </div>

                {/* 5 Checkboxes separados por filete fino 1px */}
                <div className="divide-y divide-[#1A1A1A]/20 border-t border-b border-[#1A1A1A]/25">
                  <label className="flex cursor-pointer items-center justify-between gap-3 py-2.5">
                    <span className="font-medium text-[#1A1A1A]">Sons de partida e estádio</span>
                    <input
                      type="checkbox"
                      checked={settings.soundEnabled}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, soundEnabled: e.target.checked })
                      }
                      className="newsprint-checkbox focus-ring"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center justify-between gap-3 py-2.5">
                    <span className="font-medium text-[#1A1A1A]">Narração e comentários na partida</span>
                    <input
                      type="checkbox"
                      checked={settings.narrationEnabled !== false}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, narrationEnabled: e.target.checked })
                      }
                      className="newsprint-checkbox focus-ring"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center justify-between gap-3 py-2.5">
                    <span className="font-medium text-[#1A1A1A]">Cenas 3D na partida (gols e lances)</span>
                    <input
                      type="checkbox"
                      disabled={Boolean(settings.economyMode)}
                      checked={settings.match3DEnabled !== false && !settings.economyMode}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, match3DEnabled: e.target.checked })
                      }
                      className="newsprint-checkbox focus-ring disabled:opacity-45"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center justify-between gap-3 py-2.5">
                    <span className="font-medium text-[#1A1A1A]">
                      Modo leve (economiza bateria)
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(settings.economyMode)}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, economyMode: e.target.checked })
                      }
                      className="newsprint-checkbox focus-ring"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center justify-between gap-3 py-2.5">
                    <span className="font-medium text-[#1A1A1A]">
                      Cenas de título e contratação
                    </span>
                    <input
                      type="checkbox"
                      checked={settings.videosEnabled !== false}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, videosEnabled: e.target.checked })
                      }
                      className="newsprint-checkbox focus-ring"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center justify-between gap-3 py-2.5">
                    <span className="font-medium text-[#1A1A1A]">
                      Reduzir movimento e animações
                    </span>
                    <input
                      type="checkbox"
                      checked={settings.reduceMotion}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, reduceMotion: e.target.checked })
                      }
                      className="newsprint-checkbox focus-ring"
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Credits / About Modal — Padrão Jornal Esportivo */}
      {modal === 'credits' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="credits-modal-title"
          data-title-modal="credits"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-[3px] sm:p-5"
          onClick={() => setModal(null)}
        >
          <div
            className="newsprint-frontpage game-scrollbar max-h-[92dvh] w-full max-w-[540px] overflow-y-auto rounded-none border-2 border-[#1A1A1A] px-5 py-5 text-[#1A1A1A] sm:px-7 sm:py-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabeçalho + Filete Duplo */}
            <div className="newsprint-double-rule mb-5 flex items-start justify-between gap-4 pb-3.5">
              <div>
                <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#C0392B]">
                  EXPEDIENTE · FICHA TÉCNICA · {GAME_VERSION}
                </span>
                <h2
                  id="credits-modal-title"
                  className="font-display mt-0.5 text-2xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#1A1A1A] sm:text-[28px]"
                >
                  SOBRE · {GAME_TITLE}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Fechar sobre o Prancheta"
                onClick={() => setModal(null)}
                className="focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-none border border-[#1A1A1A] bg-transparent text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE]"
              >
                <CloseCrossIcon className="h-4 w-4" aria-hidden />
              </button>
            </div>

            {/* Conteúdo e Rodapé com filetes 1px */}
            <div className="text-[13px] leading-relaxed text-[#1A1A1A]/85">
              <p className="pb-4">
                <strong className="font-bold text-[#1A1A1A]">{GAME_TITLE}</strong> é um jogo
                brasileiro independente criado por um entusiasta de jogos de futebol clássicos.
              </p>

              <p className="border-t border-[#1A1A1A]/20 py-4">
                56 clubes brasileiros originais, ficha de 16 atributos, prancheta tática, vestiário
                no intervalo aos 45&apos;, negociações multi-rodadas, comissão técnica e 4 gravações
                locais com salvamento automático.
              </p>

              <footer className="border-t border-[#1A1A1A]/25 pt-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1A1A1A]/65">
                EDIÇÃO INDEPENDENTE · BRASIL · JOGO OFFLINE-FIRST
              </footer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
