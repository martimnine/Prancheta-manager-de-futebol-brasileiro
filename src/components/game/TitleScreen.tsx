import { useEffect, useState } from 'react';
import {
  ChevronRight,
  Database,
  FolderOpen,
  FolderSync,
  Info,
  Play,
  RotateCcw,
  Settings,
  Wrench,
  X,
} from 'lucide-react';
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
import { ChallengeBadgeIcon, QuickPlayIcon } from './PranchetaIcons';
import { PWAInstallButton } from './PWAInstallButton';
import { SaveLoadSlotsModal } from './SaveLoadSlotsModal';

interface TitleScreenProps {
  saves: SaveSlotSummary[];
  settings: GameSettings;
  activeDataProfile: DataProfileId;
  onNewGame: () => void;
  onContinue: () => void;
  onLoadSaveState: (state: GameState) => void;
  onStartChallenge: (challengeId: string) => void;
  onUpdateSettings: (next: GameSettings) => void;
  onOpenDataPacks: () => void;
  onOpenAssetLibrary: () => void;
  onOpenLegacyApkTool: () => void;
}

type TitleModal = null | 'saves' | 'quick_match' | 'challenges' | 'settings' | 'credits';

export function TitleScreen({
  saves,
  settings,
  activeDataProfile,
  onNewGame,
  onContinue,
  onLoadSaveState,
  onStartChallenge,
  onUpdateSettings,
  onOpenDataPacks,
  onOpenAssetLibrary,
  onOpenLegacyApkTool,
}: TitleScreenProps) {
  const [modal, setModal] = useState<TitleModal>(null);
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [quickHomeId, setQuickHomeId] = useState<string>(CLUB_TEMPLATES[0].id);
  const [quickAwayId, setQuickAwayId] = useState<string>(CLUB_TEMPLATES[1].id);
  const [quickResult, setQuickResult] = useState<{
    homeClub: { name: string; shortName: string; colors: (typeof CLUB_TEMPLATES)[0]['colors'] };
    awayClub: { name: string; shortName: string; colors: (typeof CLUB_TEMPLATES)[0]['colors'] };
    fixture: MatchFixture;
  } | null>(null);
  const latestSave = saves[0] ?? null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (modal) setModal(null);
        else if (extrasOpen) setExtrasOpen(false);
      } else if (e.key === 'Enter' && !modal) {
        const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
        if (activeTag !== 'BUTTON' && activeTag !== 'A') {
          onNewGame();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal, extrasOpen, onNewGame]);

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
      className="relative flex min-h-screen flex-col justify-between overflow-x-hidden"
      style={{ color: 'var(--color-text-primary)', backgroundColor: '#060D1A' }}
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
      <header className="relative z-20 flex items-center justify-end gap-2 px-5 pt-4 sm:px-8 sm:pt-5">
        <div className="flex items-center gap-2">
          <OfflineIndicator />
          <div className="hidden sm:block">
            <PWAInstallButton compact />
          </div>

          <button
            type="button"
            onClick={() => {
              setExtrasOpen(false);
              setModal('settings');
            }}
            aria-label="Configurações"
            title="Configurações"
            className="glass-pill focus-ring inline-flex h-10 w-10 items-center justify-center rounded-full text-white/80 transition-all hover:border-white/30 hover:text-white"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="relative">
            <button
              type="button"
              aria-expanded={extrasOpen}
              aria-label="Extras e Ferramentas"
              title="Extras"
              onClick={() => setExtrasOpen((prev) => !prev)}
              className={`glass-pill focus-ring inline-flex h-10 w-10 items-center justify-center rounded-full transition-all ${
                extrasOpen
                  ? 'border-emerald-400/50 text-emerald-300'
                  : 'text-white/80 hover:border-white/30 hover:text-white'
              }`}
            >
              <Wrench className="h-4 w-4" aria-hidden="true" />
            </button>

            {extrasOpen && (
              <div
                className="stadium-panel absolute right-0 top-12 z-30 w-60 rounded-xl p-2 shadow-2xl"
                style={{ boxShadow: '0 16px 40px rgba(0, 0, 0, 0.55)' }}
              >
                <div className="px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-white/50">
                  Extras · {DATA_PROFILE_LABELS[activeDataProfile]}
                </div>
                <div className="mt-1 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setExtrasOpen(false);
                      onOpenDataPacks();
                    }}
                    className="focus-ring flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <Database className="h-3.5 w-3.5 text-[#6CC4F5]" aria-hidden="true" />
                    <span>Base de Dados</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setExtrasOpen(false);
                      onOpenAssetLibrary();
                    }}
                    className="focus-ring flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <FolderSync className="h-3.5 w-3.5 text-[#6CC4F5]" aria-hidden="true" />
                    <span>Biblioteca / Drive</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setExtrasOpen(false);
                      onOpenLegacyApkTool();
                    }}
                    className="focus-ring flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <Wrench className="h-3.5 w-3.5 text-white/60" aria-hidden="true" />
                    <span>Utilitário APK / SQLite</span>
                  </button>

                  <div className="my-1 border-t border-white/10" />

                  <button
                    type="button"
                    onClick={() => {
                      setExtrasOpen(false);
                      setModal('credits');
                    }}
                    className="focus-ring flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-white/75 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <Info className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Sobre · {GAME_VERSION}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Conteúdo Principal à Esquerda — Logo Grande + Cards de Vidro Translúcido */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 items-center px-5 py-6 sm:px-10 lg:px-14">
        <section className="w-full max-w-md">
          {/* Logo Grande PRANCHETA + Subtítulo limpo */}
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/20 bg-[#0A1424]/90 shadow-[0_12px_32px_rgba(0,0,0,0.5)] sm:h-[72px] sm:w-[72px]">
              <img
                src="/assets/aistudio/logo_prancheta_7904ff49.jpeg"
                alt="Emblema oficial do Prancheta"
                className="h-full w-full object-cover"
              />
            </div>
            <div>
              <h1 className="font-display text-5xl font-bold uppercase leading-none tracking-wider text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)] sm:text-6xl">
                {GAME_TITLE}
              </h1>
              <p className="mt-1.5 font-mono text-xs font-medium tracking-wide text-emerald-300/90 sm:text-sm">
                {GAME_TAGLINE} · Temporada {BRAND_CONFIG.seasonYear}
              </p>
            </div>
          </div>

          {/* Cards de Vidro Translúcido (Empire Eleven 2026) */}
          <div className="mt-7 flex flex-col gap-2.5">
            {/* Continuar */}
            <button
              type="button"
              disabled={!latestSave}
              onClick={onContinue}
              className="glass-pill focus-ring group flex w-full items-center justify-between rounded-xl px-4 py-3.5 text-left transition-all hover:border-emerald-400/50 hover:bg-emerald-500/15 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30">
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="font-display text-lg font-bold uppercase tracking-wide text-white leading-tight">
                    Continuar
                  </div>
                  <div className="truncate font-mono text-[11px] text-white/65">
                    {latestSave
                      ? `${latestSave.clubName} · R${latestSave.round}/${latestSave.totalRounds} · ${latestSave.seasonYear}`
                      : 'Nenhuma carreira salva ainda'}
                  </div>
                </div>
              </div>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-white/45 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-300"
                aria-hidden="true"
              />
            </button>

            {/* Nova Carreira */}
            <button
              type="button"
              data-start="true"
              onClick={onNewGame}
              className="glass-pill focus-ring group flex w-full items-center justify-between rounded-xl border-emerald-400/35 bg-emerald-500/15 px-4 py-3.5 text-left transition-all hover:border-emerald-300/65 hover:bg-emerald-500/25"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-slate-950 shadow-[0_0_16px_rgba(16,185,129,0.4)]">
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="font-display text-lg font-bold uppercase tracking-wide text-white leading-tight">
                    Nova Carreira
                  </div>
                  <div className="truncate font-mono text-[11px] text-emerald-200/80">
                    Assuma o comando técnico · Enter
                  </div>
                </div>
              </div>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-emerald-300 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>

            {/* Carregar, Jogo Rápido, Desafios */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => setModal('saves')}
                className="glass-pill focus-ring group flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-left transition-all hover:border-white/25 hover:bg-white/10 sm:flex-col sm:items-start sm:gap-2"
              >
                <FolderOpen className="h-4 w-4 shrink-0 text-[#6CC4F5]" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">Carregar</div>
                  <div className="font-mono text-[10px] text-white/55">
                    {saves.length} {saves.length === 1 ? 'slot' : 'slots'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setQuickResult(null);
                  setModal('quick_match');
                }}
                className="glass-pill focus-ring group flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-left transition-all hover:border-white/25 hover:bg-white/10 sm:flex-col sm:items-start sm:gap-2"
              >
                <QuickPlayIcon className="h-4 w-4 shrink-0 text-[#FFC53D]" aria-hidden />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">Jogo Rápido</div>
                  <div className="font-mono text-[10px] text-white/55">Amistoso</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setModal('challenges')}
                className="glass-pill focus-ring group flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-left transition-all hover:border-white/25 hover:bg-white/10 sm:flex-col sm:items-start sm:gap-2"
              >
                <ChallengeBadgeIcon className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">Desafios</div>
                  <div className="font-mono text-[10px] text-white/55">Cenários</div>
                </div>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Rodapé minimalista discreto */}
      <footer className="relative z-10 flex items-center justify-between px-5 pb-4 text-[11px] text-white/45 sm:px-10 lg:px-14">
        <span className="font-mono">
          {GAME_TITLE} {GAME_VERSION} · {DATA_PROFILE_LABELS[activeDataProfile]}
        </span>
        <span className="hidden font-mono sm:inline">Enter Iniciar · Esc Fechar</span>
      </footer>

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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="stadium-panel w-full max-w-lg p-5" style={{ boxShadow: 'var(--shadow-float)' }}>
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 id="quick-match-title" className="font-display text-lg font-bold uppercase">
                Jogo Rápido (Amistoso)
              </h2>
              <button
                type="button"
                aria-label="Fechar jogo rápido"
                onClick={() => setModal(null)}
                className="focus-ring rounded p-1.5 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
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
              className="btn-confirm focus-ring touch-target mt-4 w-full rounded-[6px] px-4 py-2.5 text-xs font-bold"
            >
              Simular Partida Agora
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
                  <div className="font-mono text-2xl font-bold tabular-nums">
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
                      <strong className="font-mono" style={{ color: 'var(--color-accent)' }}>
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="stadium-panel w-full max-w-lg p-5" style={{ boxShadow: 'var(--shadow-float)' }}>
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 id="challenges-modal-title" className="font-display text-lg font-bold uppercase">
                Desafios da Diretoria
              </h2>
              <button
                type="button"
                aria-label="Fechar desafios"
                onClick={() => setModal(null)}
                className="focus-ring rounded p-1.5 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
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
                        className="btn-action focus-ring shrink-0 rounded px-3 py-1.5 text-xs font-bold"
                      >
                        Assumir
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="stadium-panel w-full max-w-md p-5" style={{ boxShadow: 'var(--shadow-float)' }}>
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 id="settings-modal-title" className="font-display text-lg font-bold uppercase">
                Configurações
              </h2>
              <button
                type="button"
                aria-label="Fechar configurações"
                onClick={() => setModal(null)}
                className="focus-ring rounded p-1.5 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-[70vh] space-y-3.5 overflow-y-auto pr-1 text-xs">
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
                  Dificuldade da IA adversária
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
                  <span style={{ color: 'var(--color-text-secondary)' }}>Volume efeitos (apito/gol)</span>
                  <span className="font-mono font-bold">{settings.sfxVolume ?? 80}%</span>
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
                <span>Efeitos sonoros de partida (Web Audio)</span>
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
                <span>Modo economia (celular / bateria)</span>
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
                <span>Cenas contextuais de marco (título/contratação)</span>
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="stadium-panel w-full max-w-md p-5" style={{ boxShadow: 'var(--shadow-float)' }}>
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 id="credits-modal-title" className="font-display text-lg font-bold uppercase">
                Sobre · {GAME_TITLE}
              </h2>
              <button
                type="button"
                aria-label="Fechar créditos"
                onClick={() => setModal(null)}
                className="focus-ring rounded p-1.5 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2.5 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
              <p>
                <strong style={{ color: 'var(--color-text-primary)' }}>{GAME_TITLE}</strong> ({GAME_VERSION}) é uma propriedade intelectual independente de gerenciamento esportivo brasileiro, offline-first PWA.
              </p>
              <p>
                32 clubes brasileiros originais, ficha de 16 atributos, prancheta tática, intervalo de vestiário aos 45&apos;, negociação multi-rodadas, comissão técnica e IndexedDB em 4 slots + auto-save.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
