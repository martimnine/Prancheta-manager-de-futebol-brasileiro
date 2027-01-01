import type { ComponentType } from 'react';
import type { ScreenNavigationIntent } from '../../game/careerGuidance';
import type { GameState, ScreenId } from '../../game/types';
import { ClubCrest } from './ClubCrest';
import { StateButton } from '../ui/PranchetaUI';
import {
  CalendarMatchIcon,
  ChevronRightIcon,
  ClubOfficeIcon,
  FinanceVaultIcon,
  MatchWhistleIcon,
  PlayArrowIcon,
  SquadJerseyIcon,
  TacticsBoardIcon,
  TransferArrowsIcon,
} from './PranchetaIcons';

type Club = GameState['clubs'][number];

interface SeasonHubMatch {
  homeClub: Club;
  awayClub: Club;
  competitionTitle: string;
  stadiumName: string;
  dateLabel: string;
  countdownLabel: string;
  isMatchDay: boolean;
}

interface SeasonHubScoutNote {
  opponentName: string;
  text: string;
  weakness?: string;
  formation: string;
  averageOverall: number;
}

interface SeasonHubViewProps {
  club: Club;
  seasonYear: number;
  leagueName: string;
  currentRoundLabel: string;
  currentDate: string;
  coachName: string;
  positionSummary: string;
  seasonFinished: boolean;
  finalRank: number;
  finalPoints: number;
  match: SeasonHubMatch | null;
  matchHeadline: string;
  opponentSummary: string;
  scoutNote?: SeasonHubScoutNote | null;
  boardConfidence: number;
  supporterConfidence: number;
  averageMorale: number;
  marketIsOpen: boolean;
  cashLabel: string;
  onNavigate: (screen: ScreenId, intent?: ScreenNavigationIntent) => void;
  onAdvanceDay: () => void;
  onAdvanceToMatchday: () => void;
  onAdvanceToNextEvent?: () => void;
  onOpenSeasonEnd?: () => void;
}

function BackgroundScene() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -inset-x-3 top-0 z-0 h-[min(76vh,760px)] overflow-hidden sm:-inset-x-4 lg:-inset-x-6"
    >
      <div
        className="absolute inset-0 bg-cover bg-center opacity-45"
        style={{ backgroundImage: "url('/assets/hub-stadium-night.jpg')" }}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,13,11,0.4)_0%,rgba(10,13,11,0.72)_62%,var(--surface-arena,#111412)_100%)]" />
      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(226,232,228,0.8) 1px, transparent 1px), linear-gradient(90deg, rgba(226,232,228,0.8) 1px, transparent 1px)',
          backgroundSize: '30px 30px',
          maskImage: 'linear-gradient(180deg, black 0%, transparent 78%)',
        }}
      />
      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-[var(--surface-arena,#111412)]" />
    </div>
  );
}

function ClubIdentity({
  club,
  seasonYear,
  leagueName,
  currentRoundLabel,
  currentDate,
  coachName,
  positionSummary,
}: Pick<
  SeasonHubViewProps,
  'club' | 'seasonYear' | 'leagueName' | 'currentRoundLabel' | 'currentDate' | 'coachName' | 'positionSummary'
>) {
  return (
    <header className="stadium-panel relative flex min-w-0 flex-col justify-between gap-3 overflow-hidden p-3.5 sm:flex-row sm:items-center sm:p-4">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1"
        style={{ backgroundColor: club.colors.primary }}
      />
      <div className="flex min-w-0 items-center gap-3 pl-1">
        <span
          className="inline-flex shrink-0 items-center justify-center rounded-full p-1"
          style={{
            background: `radial-gradient(circle, color-mix(in srgb, ${club.colors.primary} 32%, transparent), transparent 72%)`,
          }}
        >
          <ClubCrest
            shortName={club.shortName}
            colors={club.colors}
            pattern={club.badgePattern}
            shape={club.badgeShape}
            tier={club.tier}
            reputation={club.reputation}
            clubName={club.name}
            size="md"
          />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-bold uppercase tracking-[0.11em] text-[var(--color-text-secondary)]">
            <span>Temporada {seasonYear}</span>
            <span aria-hidden="true">·</span>
            <span>{currentRoundLabel}</span>
          </div>
          <h1 className="mt-0.5 truncate font-display text-xl font-bold leading-tight text-[var(--color-text-primary)] sm:text-2xl">
            {club.name}
          </h1>
          <p className="mt-0.5 truncate text-[11px] font-medium text-[var(--color-text-secondary)] sm:text-xs">
            {leagueName} · {positionSummary}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-5 border-t border-white/[0.08] pl-1 pt-2.5 sm:justify-end sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
        <div className="min-w-0 sm:text-right">
          <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
            Comandante
          </div>
          <div className="max-w-[220px] truncate text-xs font-semibold text-[var(--color-text-primary)] sm:text-sm">
            {coachName}
          </div>
        </div>
        <div className="shrink-0 border-l border-white/[0.08] pl-4 text-right">
          <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
            Data atual
          </div>
          <time className="whitespace-nowrap text-xs font-semibold tabular-nums text-[var(--color-text-primary)] sm:text-sm">
            {currentDate}
          </time>
        </div>
      </div>
    </header>
  );
}

function CoachPanel({ note }: { note: SeasonHubScoutNote }) {
  return (
    <article
      aria-label={`Análise do adversário ${note.opponentName}`}
      className="p-note-card flex min-w-0 flex-col justify-between gap-2 p-3 sm:flex-row sm:items-center sm:gap-4"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.11em] text-[#EEC14B]">
          <TacticsBoardIcon className="h-3.5 w-3.5 shrink-0" />
          <span>Leitura do adversário</span>
          <span className="truncate font-semibold text-[#B8AE93]">· {note.opponentName}</span>
        </div>
        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#F1EEE5]">
          {note.text}
        </p>
        {note.weakness && (
          <p className="mt-1 text-[10px] leading-snug text-[#D6C9A5]">
            Ponto observado: {note.weakness}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#D97706]/25 pt-2 text-[10px] text-[#B8AE93] sm:flex-col sm:items-end sm:border-0 sm:pt-0">
        <span className="whitespace-nowrap">Esquema {note.formation} · OVR {note.averageOverall}</span>
        <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wide text-[#EEC14B]">
          <TacticsBoardIcon className="h-3.5 w-3.5" />
          Preparação tática
        </span>
      </div>
    </article>
  );
}

function Matchup({ match, userClubId }: { match: SeasonHubMatch; userClubId: string }) {
  const home = match.homeClub;
  const away = match.awayClub;
  const renderTeam = (team: Club, venue: 'Mandante' | 'Visitante', reverse = false) => {
    const isUserClub = team.id === userClubId;
    return (
      <div className={`flex min-w-0 items-center gap-2.5 ${reverse ? 'flex-row-reverse text-right' : ''}`}>
        <span className="shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)]">
          <ClubCrest
            shortName={team.shortName}
            colors={team.colors}
            pattern={team.badgePattern}
            shape={team.badgeShape}
            tier={team.tier}
            reputation={team.reputation}
            clubName={team.name}
            size="md"
          />
        </span>
        <div className="min-w-0">
          <span className="block text-[9px] font-bold uppercase tracking-[0.12em] text-white/55">
            {venue}{isUserClub ? ' · Seu clube' : ''}
          </span>
          <div className="mt-0.5 line-clamp-2 font-display text-base font-bold leading-tight text-white sm:text-xl">
            {team.name}
          </div>
        </div>
      </div>
    );
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-y border-white/[0.11] py-4 sm:gap-4 sm:py-5">
      {renderTeam(home, 'Mandante')}
      <div className="flex flex-col items-center px-1 text-center">
        <span className="font-display text-base font-bold tracking-[0.16em] text-white/55 sm:text-xl">VS</span>
        <span className="mt-1 max-w-[112px] line-clamp-2 text-[9px] font-medium leading-snug text-white/70 sm:max-w-[150px] sm:text-[10px]">
          {match.stadiumName}
        </span>
        <time className="mt-0.5 whitespace-nowrap text-[9px] tabular-nums text-white/45">
          {match.dateLabel}
        </time>
      </div>
      {renderTeam(away, 'Visitante', true)}
    </div>
  );
}

interface CareerNavigationCardProps {
  label: string;
  detail: string;
  status?: string;
  statusTone?: 'green' | 'amber' | 'neutral';
  Icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  onClick: () => void;
}

function CareerNavigationCard({
  label,
  detail,
  status,
  statusTone = 'neutral',
  Icon,
  onClick,
}: CareerNavigationCardProps) {
  const toneClass =
    statusTone === 'green'
      ? 'border-[#4ADE80]/25 bg-[#2E6F40]/20 text-[#86EFAC]'
      : statusTone === 'amber'
        ? 'border-[#EEC14B]/25 bg-[#D97706]/20 text-[#FDE68A]'
        : 'border-white/10 bg-black/20 text-white/65';

  return (
    <button
      type="button"
      onClick={onClick}
      className="focus-ring group relative flex min-h-[106px] min-w-0 flex-col justify-between overflow-hidden rounded-[var(--radius-card,4px)] border border-white/[0.09] bg-[color-mix(in_srgb,var(--surface-panel,#191C1A)_91%,transparent)] p-3 text-left shadow-[var(--shadow-card)] transition duration-150 hover:-translate-y-0.5 hover:border-white/20 hover:bg-[var(--surface-elevated,#282B28)] active:translate-y-0 sm:min-h-[116px] sm:p-3.5"
    >
      <span className="flex items-start justify-between gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-[3px] border border-white/10 bg-white/[0.05] text-[var(--club-primary,#2E6F40)] transition-colors group-hover:border-[var(--club-primary,#2E6F40)]/45 group-hover:bg-[var(--club-primary,#2E6F40)]/15">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        {status && (
          <span className={`max-w-[65%] truncate rounded-[2px] border px-1.5 py-1 text-[8px] font-bold uppercase tracking-[0.08em] sm:text-[9px] ${toneClass}`}>
            {status}
          </span>
        )}
      </span>
      <span className="mt-2 min-w-0">
        <span className="block truncate font-display text-sm font-bold uppercase tracking-[0.04em] text-[var(--color-text-primary)] sm:text-base">
          {label}
        </span>
        <span className="mt-0.5 block line-clamp-2 text-[10px] leading-snug text-[var(--color-text-secondary)] sm:text-[11px]">
          {detail}
        </span>
      </span>
      <ChevronRightIcon className="absolute bottom-3 right-3 h-3.5 w-3.5 text-white/25 transition-transform group-hover:translate-x-0.5 group-hover:text-white/75" />
    </button>
  );
}

function CareerNavigation({
  club,
  averageMorale,
  marketIsOpen,
  cashLabel,
  match,
  onNavigate,
}: Pick<
  SeasonHubViewProps,
  'club' | 'averageMorale' | 'marketIsOpen' | 'cashLabel' | 'match' | 'onNavigate'
>) {
  return (
    <aside aria-label="Áreas da carreira" className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div>
          <div className="text-[9px] font-bold uppercase tracking-[0.15em] text-[var(--color-text-muted)]">
            Vida no clube
          </div>
          <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white sm:text-xl">
            Áreas da carreira
          </h2>
        </div>
        <span className="rounded-[2px] border border-white/10 bg-white/[0.04] px-2 py-1 text-[9px] font-bold uppercase tracking-[0.1em] text-white/55">
          Acesso rápido
        </span>
      </div>

      <button
        type="button"
        onClick={() => onNavigate('tactics')}
        className="focus-ring group relative flex min-h-[94px] min-w-0 items-center gap-3 overflow-hidden rounded-[var(--radius-card,4px)] border border-white/[0.11] border-l-2 border-l-[var(--club-primary,#2E6F40)] bg-[#171A18] p-3.5 text-left shadow-[var(--shadow-card)] transition duration-150 hover:-translate-y-0.5 hover:border-white/20 active:translate-y-0 sm:min-h-[100px] sm:p-4"
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center opacity-35 transition duration-200 group-hover:opacity-50"
          style={{ backgroundImage: "url('/assets/hub-tactical-board.jpg')" }}
        />
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#101311]/95 via-[#111412]/75 to-[#111412]/55" />
        <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center border border-[#A9C7FF]/25 bg-[#2B4C7E]/25 text-[#A9C7FF]">
          <TacticsBoardIcon className="h-5 w-5" />
        </span>
        <span className="relative z-10 min-w-0 flex-1">
          <span className="block text-[9px] font-bold uppercase tracking-[0.13em] text-[#A9C7FF]">
            Preparação para o jogo
          </span>
          <span className="mt-0.5 block font-display text-base font-bold uppercase tracking-wide text-white sm:text-lg">
            Prancheta Tática
          </span>
          <span className="mt-0.5 block truncate text-[10px] text-white/65 sm:text-[11px]">
            {club.formation} · Ajustes do plano de jogo
          </span>
        </span>
        <ChevronRightIcon className="relative z-10 h-5 w-5 shrink-0 text-white/55 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
      </button>

      <div className="grid min-w-0 grid-cols-2 gap-2.5 sm:gap-3">
        <CareerNavigationCard
          label="Elenco"
          detail={`${club.players.length} atletas · moral média ${averageMorale}%`}
          status={`${club.players.length} atletas`}
          Icon={SquadJerseyIcon}
          onClick={() => onNavigate('squad')}
        />
        <CareerNavigationCard
          label="Mercado"
          detail={marketIsOpen ? 'Observação e negociações' : 'Acompanhe alvos e olheiros'}
          status={marketIsOpen ? 'Janela aberta' : 'Janela fechada'}
          statusTone={marketIsOpen ? 'amber' : 'neutral'}
          Icon={TransferArrowsIcon}
          onClick={() => onNavigate('club_ops', { clubOpsTab: 'transfers' })}
        />
        <CareerNavigationCard
          label="Calendário"
          detail={match ? `Próximo compromisso · ${match.countdownLabel.toLowerCase()}` : 'Competições e compromissos'}
          Icon={CalendarMatchIcon}
          onClick={() => onNavigate('world', { worldTab: 'calendar' })}
        />
        <CareerNavigationCard
          label="Gestão do Clube"
          detail={`Finanças e estrutura · ${cashLabel}`}
          status="Finanças"
          Icon={ClubOfficeIcon}
          onClick={() => onNavigate('club', { clubTab: 'finance', clubOpsTab: 'finance' })}
        />
      </div>

      <div className="hidden items-center justify-between border-t border-white/[0.08] px-1 pt-2 text-[10px] text-white/50 sm:flex">
        <span className="inline-flex items-center gap-1.5">
          <FinanceVaultIcon className="h-3.5 w-3.5 text-[#86EFAC]" />
          Caixa disponível
        </span>
        <span className="font-semibold tabular-nums text-white/75">{cashLabel}</span>
      </div>
    </aside>
  );
}

function ClubPressureStrip({
  boardConfidence,
  supporterConfidence,
  averageMorale,
  onNavigate,
}: Pick<
  SeasonHubViewProps,
  'boardConfidence' | 'supporterConfidence' | 'averageMorale' | 'onNavigate'
>) {
  const signals = [
    {
      label: 'Diretoria',
      value: boardConfidence,
      onClick: () => onNavigate('club', { clubTab: 'overview', clubOpsTab: 'board_press' }),
    },
    {
      label: 'Torcida',
      value: supporterConfidence,
      onClick: () => onNavigate('press', { pressTab: 'social', clubOpsTab: 'board_press' }),
    },
    { label: 'Vestiário', value: averageMorale, onClick: () => onNavigate('squad') },
  ];

  return (
    <section
      aria-label="Termômetro de confiança do clube"
      className="grid grid-cols-3 gap-1.5 rounded-[var(--radius-card,4px)] border border-white/[0.08] bg-black/15 p-1.5 sm:gap-2 sm:p-2"
    >
      {signals.map((signal) => {
        const value = Math.max(0, Math.min(100, Math.round(signal.value)));
        const color = value >= 65 ? '#34A853' : value >= 40 ? '#D97706' : '#DC2626';
        return (
          <button
            key={signal.label}
            type="button"
            onClick={signal.onClick}
            aria-label={`${signal.label}: ${value}%. Abrir ${signal.label.toLowerCase()}`}
            className="focus-ring group min-w-0 rounded-[3px] px-2 py-1.5 text-left transition-colors hover:bg-white/[0.05] sm:px-2.5"
          >
            <span className="flex items-center justify-between gap-1 text-[9px] font-semibold uppercase tracking-[0.08em] text-white/60 sm:text-[10px]">
              <span className="truncate">{signal.label}</span>
              <span className="font-display text-xs font-bold tabular-nums text-white sm:text-sm">{value}%</span>
            </span>
            <span
              role="progressbar"
              aria-label={signal.label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={value}
              className="mt-1.5 block h-1 overflow-hidden rounded-full bg-white/[0.09]"
            >
              <span className="block h-full rounded-full transition-all" style={{ width: `${value}%`, backgroundColor: color }} />
            </span>
          </button>
        );
      })}
    </section>
  );
}

function NextMatchPanel({
  club,
  seasonFinished,
  finalRank,
  finalPoints,
  match,
  matchHeadline,
  opponentSummary,
  scoutNote,
  onNavigate,
  onAdvanceDay,
  onAdvanceToMatchday,
  onAdvanceToNextEvent,
  onOpenSeasonEnd,
}: Pick<
  SeasonHubViewProps,
  | 'club'
  | 'seasonFinished'
  | 'finalRank'
  | 'finalPoints'
  | 'match'
  | 'matchHeadline'
  | 'opponentSummary'
  | 'scoutNote'
  | 'onNavigate'
  | 'onAdvanceDay'
  | 'onAdvanceToMatchday'
  | 'onAdvanceToNextEvent'
  | 'onOpenSeasonEnd'
>) {
  const headline = match?.competitionTitle ?? (seasonFinished ? 'Temporada encerrada' : 'Próximo desafio');
  return (
    <article
      aria-label="Próximo desafio da temporada"
      className="relative flex min-h-[330px] min-w-0 flex-col justify-between overflow-hidden rounded-[var(--radius-card,4px)] border border-white/[0.12] bg-[#101311] shadow-[var(--shadow-hero)] sm:min-h-[350px]"
      style={{
        backgroundImage:
          "linear-gradient(180deg, rgba(11,14,12,0.38) 0%, rgba(11,14,12,0.74) 50%, rgba(11,14,12,0.94) 100%), linear-gradient(90deg, rgba(11,14,12,0.28), rgba(11,14,12,0.12)), url('/assets/hub-stadium-night.png')",
        backgroundPosition: 'center',
        backgroundSize: 'cover',
      }}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.1] bg-black/20 px-3.5 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-white/10 bg-black/25 text-[var(--club-primary,#2E6F40)]">
            <MatchWhistleIcon className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="text-[9px] font-bold uppercase tracking-[0.13em] text-white/55">
              Próximo desafio
            </div>
            <div className="truncate text-[11px] font-semibold text-white sm:text-xs">{headline}</div>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-[2px] border px-2 py-1 text-[9px] font-bold uppercase tracking-[0.09em] ${
            match?.isMatchDay
              ? 'border-[#4ADE80]/35 bg-[#2E6F40]/75 text-white'
              : match
                ? 'border-white/15 bg-black/30 text-white/85'
                : 'border-white/15 bg-black/30 text-white/65'
          }`}
        >
          {match?.countdownLabel ?? (seasonFinished ? 'Fim de temporada' : 'Agenda livre')}
        </span>
      </header>

      <div className="flex flex-1 flex-col justify-center px-3.5 py-3.5 sm:px-5 sm:py-4">
        {seasonFinished ? (
          <div className="my-auto max-w-xl">
            <span className="text-[9px] font-bold uppercase tracking-[0.15em] text-white/55">
              Campanha concluída
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold uppercase leading-tight text-white sm:text-4xl">
              Temporada encerrada
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-white/75 sm:text-sm">
              Posição final: <strong className="text-white">{finalRank}º lugar</strong> · {finalPoints} pts.
            </p>
          </div>
        ) : match ? (
          <>
            <div className="mb-2 text-[9px] font-bold uppercase tracking-[0.16em] text-[#EEC14B]">
              {match.stadiumName}
            </div>
            <Matchup match={match} userClubId={club.id} />
            <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-white/80 sm:text-xs">
              {matchHeadline}
            </p>
            {scoutNote && <div className="mt-3"><CoachPanel note={scoutNote} /></div>}
          </>
        ) : (
          <div className="my-auto max-w-xl">
            <span className="text-[9px] font-bold uppercase tracking-[0.15em] text-white/55">
              A agenda do clube
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold uppercase leading-tight text-white sm:text-4xl">
              {matchHeadline}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-white/75 sm:text-sm">{opponentSummary}</p>
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-white/[0.1] bg-black/35 p-3.5 sm:px-5 sm:py-3.5">
        {seasonFinished ? (
          <>
            {onOpenSeasonEnd && (
              <StateButton
                variant="primary"
                size="sm"
                onClick={onOpenSeasonEnd}
                rightIcon={<ChevronRightIcon className="h-3.5 w-3.5" />}
              >
                Balanço da temporada
              </StateButton>
            )}
            <StateButton
              variant="ghost"
              size="sm"
              onClick={() => onNavigate('awards')}
              rightIcon={<ChevronRightIcon className="h-3.5 w-3.5" />}
            >
              Gala de premiação
            </StateButton>
          </>
        ) : match?.isMatchDay ? (
          <StateButton
            variant="match"
            size="md"
            onClick={() => onNavigate('matchday')}
            icon={<PlayArrowIcon className="h-4 w-4" />}
            rightIcon={<ChevronRightIcon className="h-4 w-4" />}
            className="min-w-0 flex-1 justify-center uppercase tracking-[0.06em]"
          >
            Jogar partida
          </StateButton>
        ) : match ? (
          <StateButton
            variant="match"
            size="md"
            onClick={onAdvanceToMatchday}
            icon={<PlayArrowIcon className="h-4 w-4" />}
            rightIcon={<ChevronRightIcon className="h-4 w-4" />}
            className="min-w-0 flex-1 justify-center uppercase tracking-[0.06em]"
          >
            Avançar para a partida
          </StateButton>
        ) : (
          <StateButton
            variant="action"
            size="md"
            onClick={onAdvanceDay}
            icon={<PlayArrowIcon className="h-4 w-4" />}
            rightIcon={<ChevronRightIcon className="h-4 w-4" />}
            className="min-w-0 flex-1 justify-center uppercase tracking-[0.06em]"
          >
            Avançar calendário
          </StateButton>
        )}
        {!seasonFinished && (
          <StateButton
            variant="ghost"
            size="md"
            icon={<TacticsBoardIcon className="h-3.5 w-3.5" />}
            onClick={() => onNavigate('tactics')}
          >
            Tática
          </StateButton>
        )}
        {!seasonFinished && !match?.isMatchDay && onAdvanceToNextEvent && (
          <button
            type="button"
            onClick={onAdvanceToNextEvent}
            className="focus-ring inline-flex min-h-[40px] items-center gap-1 rounded-[var(--radius-control,3px)] px-2.5 text-[10px] font-semibold text-white/65 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            Próximo evento
          </button>
        )}
      </footer>
    </article>
  );
}

export function SeasonHubView(props: SeasonHubViewProps) {
  const {
    club,
    seasonYear,
    leagueName,
    currentRoundLabel,
    currentDate,
    coachName,
    positionSummary,
    seasonFinished,
    finalRank,
    finalPoints,
    match,
    matchHeadline,
    opponentSummary,
    scoutNote,
    boardConfidence,
    supporterConfidence,
    averageMorale,
    marketIsOpen,
    cashLabel,
    onNavigate,
    onAdvanceDay,
    onAdvanceToMatchday,
    onAdvanceToNextEvent,
    onOpenSeasonEnd,
  } = props;

  return (
    <section aria-label="Hub da temporada" className="relative isolate min-w-0 space-y-3.5 sm:space-y-4">
      <BackgroundScene />
      <div className="relative z-10 space-y-3.5 sm:space-y-4">
        <ClubIdentity
          club={club}
          seasonYear={seasonYear}
          leagueName={leagueName}
          currentRoundLabel={currentRoundLabel}
          currentDate={currentDate}
          coachName={coachName}
          positionSummary={positionSummary}
        />

        <ClubPressureStrip
          boardConfidence={boardConfidence}
          supporterConfidence={supporterConfidence}
          averageMorale={averageMorale}
          onNavigate={onNavigate}
        />

        <div className="grid min-w-0 grid-cols-1 items-stretch gap-3.5 lg:grid-cols-12 sm:gap-4">
          <div className="min-w-0 lg:col-span-7">
            <NextMatchPanel
              club={club}
              seasonFinished={seasonFinished}
              finalRank={finalRank}
              finalPoints={finalPoints}
              match={match}
              matchHeadline={matchHeadline}
              opponentSummary={opponentSummary}
              scoutNote={scoutNote}
              onNavigate={onNavigate}
              onAdvanceDay={onAdvanceDay}
              onAdvanceToMatchday={onAdvanceToMatchday}
              onAdvanceToNextEvent={onAdvanceToNextEvent}
              onOpenSeasonEnd={onOpenSeasonEnd}
            />
          </div>
          <div className="min-w-0 lg:col-span-5">
            <CareerNavigation
              club={club}
              averageMorale={averageMorale}
              marketIsOpen={marketIsOpen}
              cashLabel={cashLabel}
              match={match}
              onNavigate={onNavigate}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
