import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type React from 'react';
import {
  HudVisualStateId,
  resolveHudState,
  TOPBAR_TABS,
  TopBarTabId,
} from './hudTopBarSpec';
import { TopBarTabIcon } from './HudIcons';

export interface Ps5TopBarHudProps {
  activeTab: TopBarTabId;
  onSelectTab: (tab: TopBarTabId) => void;
  stateId?: HudVisualStateId;
  clubName?: string;
  clubSubline?: string;
  budgetText?: string;
  dateText?: string;
  pressCount?: number;
  continueLabel?: string;
  crestSlot?: React.ReactNode;
  introKey?: number;
  dayTickKey?: number;
  onAdvanceDay?: () => void;
  onContinue?: () => void;
  /** Abre o modal de Modo Férias / Simulador de Período (ou expande a pílula ativa). */
  onOpenHoliday?: () => void;
  /** Indica se a simulação de férias está ativa em segundo plano. */
  holidayRunning?: boolean;
  /** Cores do clube do save (backend adaptado): wash/acentos por estado usam a cor primária quando o estado é neutro. */
  clubPrimary?: string;
  clubSecondary?: string;
  /** Badge de alerta da diretoria na aba Clube (ponto âmbar/vermelho do save). */
  clubAlert?: { color: string } | null;
  /** CTA desabilitado enquanto o calendário avança. */
  continueDisabled?: boolean;
  /** Clique no bloco do clube (volta ao Gabinete). */
  onClubClick?: () => void;
  /** Slots extras já existentes no shell: delta de caixa, gravações, pausa, offline/PWA. */
  budgetDeltaSlot?: React.ReactNode;
  utilitySlot?: React.ReactNode;
  /** Altura/compactação da barra única mobile do shell (44/48px). */
  compact?: boolean;
}

export const Ps5TopBarHud: React.FC<Ps5TopBarHudProps> = ({
  activeTab,
  onSelectTab,
  stateId = 'aba-selecionada',
  clubName = 'São Paulo FC',
  clubSubline,
  budgetText,
  dateText,
  pressCount,
  continueLabel,
  crestSlot,
  introKey = 1,
  dayTickKey = 0,
  onAdvanceDay,
  onContinue,
  onOpenHoliday,
  holidayRunning = false,
  clubPrimary,
  clubSecondary,
  clubAlert,
  continueDisabled = false,
  onClubClick,
  budgetDeltaSlot,
  utilitySlot,
  compact = false,
}) => {
  const spec = resolveHudState(stateId);
  const navRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
    ready: boolean;
  }>({ left: 0, width: 0, ready: false });

  const updateIndicator = () => {
    const navEl = navRef.current;
    const activeEl = tabRefs.current[activeTab];
    if (!navEl || !activeEl) return;
    setIndicator({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
      ready: true,
    });
  };

  useLayoutEffect(() => {
    updateIndicator();
    const navEl = navRef.current;
    const activeEl = tabRefs.current[activeTab];
    if (navEl && activeEl && navEl.scrollWidth > navEl.clientWidth) {
      activeEl.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, introKey, pressCount]);

  useEffect(() => {
    const onResize = () => updateIndicator();
    window.addEventListener('resize', onResize);

    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined' && navRef.current) {
      observer = new ResizeObserver(() => updateIndicator());
      observer.observe(navRef.current);
    }

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) updateIndicator();
      });
    }

    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const resolvedSubline = clubSubline ?? spec.clubSubline;
  const resolvedBudget = budgetText ?? spec.budgetText;
  const resolvedDate = dateText ?? spec.dateText;
  const resolvedContinue = continueLabel ?? spec.continueLabel;

  // Backend adaptado: no estado neutro, a cor ambiente vem do clube do save.
  const ambientWash =
    stateId === 'aba-selecionada' && clubPrimary
      ? `radial-gradient(ellipse 70% 55% at 35% 0%, ${clubPrimary}2E 0%, ${clubSecondary ?? clubPrimary}14 45%, transparent 78%)`
      : spec.ambientWash;
  const accentGlow =
    stateId === 'aba-selecionada' && clubPrimary ? `${clubPrimary}59` : spec.accentGlow;
  const accentColor = stateId === 'aba-selecionada' && clubPrimary ? clubPrimary : spec.accentColor;

  const clubIdentity = (
    <>
      <div className="relative shrink-0">
        <div
          aria-hidden="true"
          className="absolute -inset-2 rounded-full opacity-45 blur-lg transition-colors duration-500"
          style={{ backgroundColor: accentGlow }}
        />
        {crestSlot}
      </div>

      <div className={compact ? 'hidden min-w-0 sm:block' : 'min-w-0'}>
        <p className="ps5-club-name truncate text-[13px] font-bold uppercase leading-[1.1] text-[#F4F6F5] drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]">
          {clubName}
        </p>
        <p className="truncate text-[10px] font-normal leading-[1.15] text-white/60">
          {resolvedSubline}
        </p>
      </div>
    </>
  );

  return (
    <header
      aria-label="TopBar PS5 Prancheta"
      data-hud-state={stateId}
      className="broadcast-topbar topbar-premium ps5-hud safe-area-x safe-area-top relative z-30 w-full shrink-0 select-none"
      style={
        {
          '--hud-accent': accentColor,
          '--hud-glow': accentGlow,
        } as React.CSSProperties
      }
    >
      {/* Camada 1: Scrim Atmosférico */}
      <div aria-hidden="true" className="ps5-hud-scrim" />

      {/* Iluminação de Estado da Temporada */}
      <div
        aria-hidden="true"
        className="ps5-hud-wash"
        style={{ background: ambientWash }}
      />

      {/* Barra Flutuante em 3 Zonas */}
      <div
        key={introKey}
        className={
          compact
            ? 'relative z-10 mx-auto flex h-full w-full max-w-[1600px] items-center gap-1.5 px-2'
            : 'relative z-10 mx-auto grid h-11 max-w-[1600px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-3 px-3 sm:px-4'
        }
      >
        {/* Camada 2: Identidade do Clube */}
        {onClubClick ? (
          <button
            type="button"
            onClick={onClubClick}
            aria-label={`${clubName} — ${resolvedSubline}. Voltar ao Gabinete`}
            title={`${clubName} · ${resolvedSubline}`}
            className="ps5-enter-1 focus-ring group flex min-w-0 items-center gap-2.5 rounded-full py-0.5 pl-0.5 pr-2 text-left transition-colors hover:bg-white/[0.06] active:scale-[0.98]"
          >
            {clubIdentity}
          </button>
        ) : (
          <div className="ps5-enter-1 flex min-w-0 items-center gap-2.5">{clubIdentity}</div>
        )}

        {/* Camada 3: Navegação Fluida com Seletor Deslizante */}
        <nav
          ref={navRef}
          aria-label="Navegação da Carreira"
          className={
            compact
              ? 'ps5-enter-2 no-scrollbar relative flex h-9 min-w-0 flex-1 items-center overflow-x-auto rounded-full px-1'
              : 'ps5-enter-2 no-scrollbar relative flex h-8 min-w-0 items-center justify-center justify-self-center gap-0.5 overflow-x-auto rounded-full px-1 lg:overflow-visible'
          }
        >
          {indicator.ready && (
            <span
              aria-hidden="true"
              className="ps5-hud-indicator"
              style={{
                transform: `translate3d(${indicator.left}px, 0, 0)`,
                width: `${indicator.width}px`,
              }}
            />
          )}

          {TOPBAR_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const isPressAlert = spec.pressEmphasis && tab.id === 'imprensa';
            const badgeCount =
              tab.id === 'imprensa' ? (pressCount ?? tab.count) : tab.count;
            const showClubAlert = tab.id === 'clube' && Boolean(clubAlert);

            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`focus-ring relative z-10 flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[12px] font-medium transition-all duration-200 ${
                  compact ? 'h-[30px] px-2.5 text-[11px]' : ''
                } ${
                  isActive
                    ? 'scale-[1.03] text-[#F4F6F5]'
                    : 'text-white/55 hover:text-white/90'
                }`}
              >
                <TopBarTabIcon
                  tabId={tab.id}
                  className={`h-3.5 w-3.5 shrink-0 transition-opacity duration-200 ${
                    isActive ? 'opacity-100' : 'opacity-70'
                  }`}
                />
                <span>{tab.label}</span>

                {typeof badgeCount === 'number' && badgeCount > 0 && (
                  <span
                    className={`ps5-mono text-[11px] font-semibold transition-colors ${
                      isPressAlert
                        ? 'text-red-300'
                        : isActive
                          ? 'text-sky-200'
                          : 'text-sky-300/80'
                    }`}
                  >
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                )}

                {showClubAlert && clubAlert && (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full ring-2 ring-[#191C1A]"
                    style={{
                      backgroundColor: clubAlert.color,
                      boxShadow: `0 0 8px ${clubAlert.color}`,
                    }}
                    aria-label="Alerta da diretoria"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Camada 4: Recursos, Tempo e Botão Principal */}
        <div
          className={
            compact
              ? 'ps5-enter-3 flex shrink-0 items-center gap-1'
              : 'ps5-enter-3 flex min-w-0 items-center justify-end gap-2 justify-self-end'
          }
        >
          {utilitySlot}

          <div className={compact ? 'hidden shrink-0 items-center gap-1 md:flex' : 'flex shrink-0 items-center gap-1'}>
            <div
              className={`flex items-center rounded-full px-1.5 py-0.5 transition-all duration-300 ${
                spec.budgetEmphasis
                  ? 'scale-[1.03] bg-emerald-400/15 shadow-[0_0_20px_rgba(16,185,129,0.24)] ring-1 ring-emerald-300/40'
                  : 'bg-transparent'
                }`}
              title="Saldo disponível em caixa"
            >
              <span
                className={`ps5-mono whitespace-nowrap text-[11px] font-semibold drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)] transition-colors ${
                  spec.budgetEmphasis ? 'text-emerald-200' : 'text-emerald-300/95'
                }`}
              >
                {resolvedBudget}
              </span>
            </div>
            {budgetDeltaSlot}
          </div>

          <div className="relative flex items-center">
            {spec.preGameGlow && (
              <span
                aria-hidden="true"
                className="ps5-pregame-breathe pointer-events-none absolute -inset-0.5 rounded-full ring-1 ring-amber-300/40 blur-[1px]"
              />
            )}

            <div className="topbar-date-chip relative flex h-[26px] items-center overflow-hidden rounded-full bg-white/[0.07] shadow-[0_6px_18px_rgba(0,0,0,0.32)] ring-1 ring-white/15 backdrop-blur-xl">
              <span
                key={`${spec.id}-${dayTickKey}-${resolvedDate}`}
                className="ps5-day-tick ps5-mono whitespace-nowrap px-2 text-[10px] font-semibold tracking-tight text-white/90"
              >
                {resolvedDate}
              </span>
              <span
                aria-hidden="true"
                className={compact ? 'hidden h-3.5 w-px shrink-0 bg-white/15 sm:block' : 'h-3.5 w-px shrink-0 bg-white/15'}
              />
              <button
                type="button"
                disabled={continueDisabled}
                onClick={onAdvanceDay}
                aria-label="Avançar 1 dia"
                title="Avançar exatamente 1 dia"
                className={`ps5-mono h-full whitespace-nowrap px-2 text-[10px] font-semibold text-white/75 transition-all hover:bg-white/[0.08] hover:text-white active:scale-95 disabled:cursor-wait disabled:opacity-55 ${
                  compact ? 'hidden sm:inline-flex sm:items-center' : ''
                }`}
              >
                +1d
              </button>
              {onOpenHoliday && (
                <>
                  <span
                    aria-hidden="true"
                    className={compact ? 'hidden h-3.5 w-px shrink-0 bg-white/15 sm:block' : 'h-3.5 w-px shrink-0 bg-white/15'}
                  />
                  <button
                    type="button"
                    onClick={onOpenHoliday}
                    aria-label="Modo Férias e Simulador de Período"
                    title={holidayRunning ? 'Férias em andamento — clique para expandir' : 'Modo Férias e Simulador de Período'}
                    className={`inline-flex h-full items-center gap-1 whitespace-nowrap px-2 text-[10px] font-semibold transition-all active:scale-95 ${
                      holidayRunning
                        ? 'bg-[#F5C518]/20 text-[#F5C518] hover:bg-[#F5C518]/30'
                        : 'text-white/75 hover:bg-white/[0.08] hover:text-[#F5C518]'
                    } ${compact ? 'hidden sm:inline-flex' : ''}`}
                  >
                    {holidayRunning && (
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#F5C518]"
                      />
                    )}
                    <span>Férias</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={continueDisabled}
            onClick={onContinue}
            className={`topbar-cta topbar-cta--advance btn-action focus-ring group relative flex h-[26px] shrink-0 items-center gap-1 overflow-hidden whitespace-nowrap rounded-full px-2.5 text-[10.5px] font-bold tracking-[0.04em] transition-all duration-200 hover:scale-[1.03] active:scale-[0.97] disabled:cursor-wait disabled:opacity-80 ${spec.ctaStyleClass}`}
          >
            {dayTickKey > 0 && (
              <span
                key={`pulse-${dayTickKey}`}
                aria-hidden="true"
                className="ps5-continue-pulse pointer-events-none absolute inset-0 rounded-full ring-2 ring-white/70"
              />
            )}
            <span>{continueDisabled ? 'AVANÇANDO' : resolvedContinue}</span>
            <span
              aria-hidden="true"
              className="text-[13px] leading-none transition-transform duration-200 group-hover:translate-x-0.5"
            >
              ›
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
