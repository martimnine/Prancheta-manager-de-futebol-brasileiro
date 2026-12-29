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
  { accentColor: string; tagColor: string; label: string }
> = {
  V: {
    accentColor: '#10B981',
    tagColor: '#34D399',
    label: 'Vitória',
  },
  E: {
    accentColor: '#94A3B8',
    tagColor: '#CBD5E1',
    label: 'Empate',
  },
  D: {
    accentColor: '#EF4444',
    tagColor: '#F87171',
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
      className="flex min-h-[48px] min-w-0 flex-1 flex-col items-center justify-center rounded-[8px] border border-white/[0.06] bg-[#081222]/55 px-2 py-1.5"
      style={{ borderBottom: '2px solid rgba(255, 255, 255, 0.08)' }}
      aria-hidden="true"
    >
      <span className="text-[9px] font-semibold uppercase tracking-wider text-[#64748B]">
        J{index + 1}
      </span>
      <span className="font-display text-base font-bold leading-none text-[#475569]">—</span>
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
      className="flex min-h-[48px] min-w-0 flex-1 flex-col items-center justify-center rounded-[8px] border border-white/[0.09] bg-[#091426]/90 px-2 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-colors hover:border-white/20"
      style={{
        borderBottom: `2px solid ${style.accentColor}`,
      }}
      title={matchAriaLabel(item, seasonYear)}
      aria-label={matchAriaLabel(item, seasonYear)}
    >
      <div className="flex w-full items-center justify-between gap-1 text-[9px] font-semibold uppercase tracking-wider">
        <span className="truncate text-[#9EB2C9]">{item.opponentShortName}</span>
        <span className="shrink-0 tabular-nums" style={{ color: style.tagColor }}>
          {item.result}·{item.venue === 'casa' ? 'C' : 'F'}
        </span>
      </div>
      <div className="mt-0.5 flex items-baseline gap-1">
        <span className="font-display text-base font-bold leading-none tabular-nums text-white sm:text-lg">
          {item.userGoals}–{item.opponentGoals}
        </span>
        {item.decidedByPenalties && item.penaltyUser !== null && item.penaltyOpponent !== null && (
          <span className="text-[9px] font-semibold tabular-nums text-[#9EB2C9]">
            ({item.penaltyUser}–{item.penaltyOpponent}p)
          </span>
        )}
      </div>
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
