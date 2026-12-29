import {
  listRecentUserMatches,
  RECENT_MATCH_HISTORY_LIMIT,
  type RecentMatchHistoryItem,
} from '../../game/recentMatchHistory';
import type { FormResult, GameState } from '../../game/types';
import { formatCareerDate } from '../../game/worldGenerator';

interface RecentMatchesStripProps {
  state: GameState;
}

const RESULT_STYLE: Record<
  FormResult,
  { backgroundColor: string; color: string; border: string; label: string }
> = {
  V: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    color: '#10B981',
    border: '1px solid rgba(16, 185, 129, 0.38)',
    label: 'Vitória',
  },
  E: {
    backgroundColor: 'rgba(148, 163, 184, 0.12)',
    color: '#CBD5E1',
    border: '1px solid rgba(148, 163, 184, 0.28)',
    label: 'Empate',
  },
  D: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    color: '#EF4444',
    border: '1px solid rgba(239, 68, 68, 0.36)',
    label: 'Derrota',
  },
};

function matchAriaLabel(item: RecentMatchHistoryItem, seasonYear: number): string {
  const style = RESULT_STYLE[item.result];
  const venue = item.venue === 'casa' ? 'em casa' : 'fora de casa';
  return `${style.label} ${item.scoreLabel} contra ${item.opponentName}, ${venue}, ${formatCareerDate(item.day, seasonYear)}`;
}

function EmptySlot({ index }: { index: number }) {
  return (
    <li
      className="flex min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center rounded-[10px] border border-dashed border-white/[0.08] bg-white/[0.015] px-1.5 py-1.5"
      aria-hidden="true"
    >
      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
        {index + 1}
      </span>
      <span className="font-display text-lg font-bold leading-none text-[#64748B]">—</span>
    </li>
  );
}

function MatchChip({
  item,
  seasonYear,
}: {
  item: RecentMatchHistoryItem;
  seasonYear: number;
}) {
  const style = RESULT_STYLE[item.result];
  return (
    <li
      className="flex min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center rounded-[10px] px-1.5 py-1.5"
      style={{
        backgroundColor: style.backgroundColor,
        border: style.border,
      }}
      title={matchAriaLabel(item, seasonYear)}
      aria-label={matchAriaLabel(item, seasonYear)}
    >
      <span
        className="text-[10px] font-semibold uppercase tracking-wider"
        style={{ color: style.color }}
      >
        {item.result} · {item.venue === 'casa' ? 'C' : 'F'}
      </span>
      <span className="font-display text-lg font-bold leading-none tabular-nums text-white sm:text-xl">
        {item.userGoals}–{item.opponentGoals}
      </span>
      <span className="mt-0.5 max-w-full truncate text-[10px] font-semibold uppercase tracking-wider text-[#CBD5E1]">
        {item.opponentShortName}
        {item.decidedByPenalties && item.penaltyUser !== null && item.penaltyOpponent !== null
          ? ` · ${item.penaltyUser}–${item.penaltyOpponent}p`
          : ''}
      </span>
    </li>
  );
}

export function RecentMatchesStrip({ state }: RecentMatchesStripProps) {
  const matches = listRecentUserMatches(state, RECENT_MATCH_HISTORY_LIMIT);
  const emptySlots = Math.max(0, RECENT_MATCH_HISTORY_LIMIT - matches.length);

  return (
    <section
      data-testid="recent-matches-strip"
      aria-label="Últimos cinco jogos"
      className="stadium-panel rounded-[14px] border border-white/[0.08] px-3 py-2.5 sm:px-4 sm:py-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8FA4BE] sm:text-[11px] sm:tracking-[0.14em]">
          Últimos cinco jogos
        </h2>
        <p className="text-[10px] font-medium text-[#8FA4BE]">
          {matches.length === 0
            ? 'Nenhum jogo disputado ainda'
            : `${matches.length} de ${RECENT_MATCH_HISTORY_LIMIT} · placar do seu clube`}
        </p>
      </div>

      <ol className="mt-2 flex items-stretch gap-1.5 sm:gap-2">
        {matches.map((item) => (
          <MatchChip key={item.fixtureId} item={item} seasonYear={state.seasonYear} />
        ))}
        {Array.from({ length: emptySlots }, (_, index) => (
          <EmptySlot key={`empty-${index}`} index={matches.length + index} />
        ))}
      </ol>
    </section>
  );
}
