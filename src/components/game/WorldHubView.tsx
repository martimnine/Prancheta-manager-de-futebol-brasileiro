import { useEffect, useMemo, useRef, useState } from 'react';
import { buildClubNarrativeSnapshot } from '../../game/careerNarrativeEngine';
import type { ScreenNavigationIntent } from '../../game/careerGuidance';
import type { GameState, ScreenId } from '../../game/types';
import {
  NarrativeBanner,
  StatusPill,
  SubTabStrip,
  type SubTabItem,
} from '../ui/PranchetaUI';
import { AwardsRankingsView } from './AwardsRankingsView';
import { LeaguesTrophiesView } from './LeaguesTrophiesView';
import { NationalTeamView } from './NationalTeamView';
import {
  AwardsLaurelIcon,
  CalendarMatchIcon,
  NationalCrestIcon,
  StandingsTableIcon,
  WorldLeagueIcon,
} from './PranchetaIcons';
import { SeasonCalendarPanel } from './SeasonCalendarPanel';
import { StandingsView } from './StandingsView';

export type WorldTabId =
  | 'standings'
  | 'calendar'
  | 'awards'
  | 'trophies'
  | 'national_team';

export interface WorldHubViewProps {
  state: GameState;
  initialTab?: WorldTabId;
  initialIntent?: (ScreenNavigationIntent & { nonce: number }) | null;
  onNavigate: (screen: ScreenId, intent?: ScreenNavigationIntent) => void;
  onTriggerAwardsCeremony: (winnerName: string, clubName: string) => void;
  onToggleCallUp: (teamId: string, playerId: string) => void;
  onAutoPickSquad: (teamId: string) => void;
  onSetNaturalizationRule: (teamId: string, rule: 'padrao' | 'flexivel') => void;
  onSimulateNextWindow: () => void;
  onAssumeNationalTeam: (teamId: string) => void;
  onAcceptNationalTeamInvite?: (inviteId: string) => void;
  onDeclineNationalTeamInvite?: (inviteId: string) => void;
  nationalTeamFeedback?: string | null;
  onOpenHoliday?: () => void;
}

function sanitizeUiText(value?: string | null): string {
  if (!value) return '';
  return value.replace(/\s*&\s*/g, ' e ');
}

export function WorldHubView({
  state,
  initialTab,
  initialIntent,
  onNavigate,
  onTriggerAwardsCeremony,
  onToggleCallUp,
  onAutoPickSquad,
  onSetNaturalizationRule,
  onSimulateNextWindow,
  onAssumeNationalTeam,
  onAcceptNationalTeamInvite,
  onDeclineNationalTeamInvite,
  nationalTeamFeedback,
  onOpenHoliday,
}: WorldHubViewProps) {
  const [activeTab, setActiveTab] = useState<WorldTabId>(
    () => initialIntent?.worldTab ?? initialTab ?? 'standings'
  );
  const lastIntentNonceRef = useRef<number | null>(initialIntent?.nonce ?? null);
  const prevInitialTabRef = useRef<WorldTabId | undefined>(initialTab);

  useEffect(() => {
    if (
      initialIntent?.worldTab &&
      initialIntent.nonce !== lastIntentNonceRef.current
    ) {
      lastIntentNonceRef.current = initialIntent.nonce;
      setActiveTab(initialIntent.worldTab);
    }
  }, [initialIntent?.nonce, initialIntent?.worldTab]);

  useEffect(() => {
    if (initialTab && initialTab !== prevInitialTabRef.current) {
      prevInitialTabRef.current = initialTab;
      if (!initialIntent?.worldTab || initialIntent.nonce === lastIntentNonceRef.current) {
        setActiveTab(initialTab);
      }
    }
  }, [initialTab, initialIntent?.nonce, initialIntent?.worldTab]);

  const narrative = useMemo(() => buildClubNarrativeSnapshot(state), [state]);

  const activeNationalInvites = useMemo(
    () =>
      (state.nationalTeamInvites ?? []).filter(
        (invite) => invite.expiresDay >= state.currentDay
      ),
    [state.currentDay, state.nationalTeamInvites]
  );

  const trophiesCount = (state.trophies ?? []).length;

  const subTabs: ReadonlyArray<SubTabItem<WorldTabId>> = [
    {
      id: 'standings',
      label: 'Classificação e Copas',
      icon: <StandingsTableIcon className="h-3.5 w-3.5" aria-hidden />,
    },
    {
      id: 'calendar',
      label: 'Calendário Único',
      icon: <CalendarMatchIcon className="h-3.5 w-3.5" aria-hidden />,
    },
    {
      id: 'awards',
      label: 'Prêmios e Artilharia',
      icon: <AwardsLaurelIcon className="h-3.5 w-3.5" aria-hidden />,
    },
    {
      id: 'trophies',
      label: 'Troféus e História',
      count: trophiesCount > 0 ? trophiesCount : undefined,
      icon: <WorldLeagueIcon className="h-3.5 w-3.5" aria-hidden />,
    },
    {
      id: 'national_team',
      label: 'Seleção Nacional',
      count: activeNationalInvites.length > 0 ? activeNationalInvites.length : undefined,
      icon: <NationalCrestIcon className="h-3.5 w-3.5" aria-hidden />,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1360px] space-y-3 sm:space-y-4">
      {/* Topo Editorial: Filete 3px + Título + Narrativa Viva + Zona na Tabela */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-stretch gap-3">
          <span
            aria-hidden="true"
            className="w-[3px] shrink-0 rounded-full"
            style={{ backgroundColor: 'var(--club-primary, #10B981)' }}
          />
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold uppercase leading-none tracking-[0.02em] text-[var(--color-text-primary)] sm:text-[28px]">
              Mundo do Futebol
            </h1>
            <p className="mt-1 line-clamp-2 text-xs leading-snug text-[var(--color-text-secondary)] sm:text-[13px]">
              {sanitizeUiText(narrative.standings.headline)}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <StatusPill tone="club" size="sm" dot>
            {sanitizeUiText(narrative.standings.zoneLabel)}
          </StatusPill>
          {activeNationalInvites.length > 0 && activeTab !== 'national_team' && (
            <StatusPill tone="warning" size="sm" dot>
              Convite de Seleção ({activeNationalInvites.length})
            </StatusPill>
          )}
        </div>
      </header>

      {/* Sub-abas Unificadas */}
      <SubTabStrip
        items={subTabs}
        activeId={activeTab}
        onChange={setActiveTab}
        ariaLabel="Seções do Mundo do Futebol"
      />

      {activeNationalInvites.length > 0 && activeTab !== 'national_team' && (
        <NarrativeBanner
          tone="warning"
          eyebrow="Convite internacional"
          headline={`Federação de ${sanitizeUiText(activeNationalInvites[0].teamName)} enviou proposta para o comando técnico.`}
          detail={sanitizeUiText(activeNationalInvites[0].reason)}
          action={{
            label: 'Abrir Seleção Nacional',
            onClick: () => setActiveTab('national_team'),
          }}
        />
      )}

      {/* Conteúdo da Aba Selecionada */}
      <div className="min-w-0">
        {activeTab === 'standings' && <StandingsView state={state} />}

        {activeTab === 'calendar' && (
          <SeasonCalendarPanel
            state={state}
            onNavigate={onNavigate}
            onOpenHoliday={onOpenHoliday}
          />
        )}

        {activeTab === 'awards' && (
          <AwardsRankingsView
            state={state}
            onTriggerAwardsCeremony={onTriggerAwardsCeremony}
          />
        )}

        {activeTab === 'trophies' && <LeaguesTrophiesView state={state} />}

        {activeTab === 'national_team' && (
          <NationalTeamView
            state={state}
            onToggleCallUp={onToggleCallUp}
            onAutoPickSquad={onAutoPickSquad}
            onSetNaturalizationRule={onSetNaturalizationRule}
            onSimulateNextWindow={onSimulateNextWindow}
            onAssumeNationalTeam={onAssumeNationalTeam}
            onAcceptNationalTeamInvite={onAcceptNationalTeamInvite}
            onDeclineNationalTeamInvite={onDeclineNationalTeamInvite}
            feedback={nationalTeamFeedback}
          />
        )}
      </div>
    </div>
  );
}
