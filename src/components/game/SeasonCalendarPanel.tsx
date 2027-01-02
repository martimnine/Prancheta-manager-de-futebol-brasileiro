import { useEffect, useMemo, useState } from 'react';
import {
  CalendarClockIcon,
  CalendarMatchIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from './PranchetaIcons';
import {
  projectSeasonCalendar,
  type SeasonCalendarDayCell,
  type SeasonCalendarMatch,
} from '../../game/seasonCalendar';
import type { Club, GameState, MatchFixture, ScreenId } from '../../game/types';
import { formatCareerDate } from '../../game/worldGenerator';
import { ClubCrest } from './ClubCrest';

interface SeasonCalendarPanelProps {
  state: GameState;
  onNavigate: (screen: ScreenId) => void;
  onOpenHoliday?: () => void;
}

function cellTone(cell: SeasonCalendarDayCell): string {
  if (!cell.inCurrentMonth) return 'border-transparent bg-transparent';
  if (cell.isToday) return 'border-[#10B981]/50 bg-[#10B981]/15';
  if (cell.matches.length > 0) return 'border-[#6CC4F5]/30 bg-[#6CC4F5]/10';
  if (cell.isDeadline) return 'border-[#FFC53D]/35 bg-[#FFC53D]/10';
  if (cell.isTransferWindow) return 'border-[#F59E0B]/25 bg-[#F59E0B]/10';
  return 'border-white/[0.06] bg-white/[0.02]';
}

export function SeasonCalendarPanel({ state, onNavigate, onOpenHoliday }: SeasonCalendarPanelProps) {
  const calendar = useMemo(() => projectSeasonCalendar(state), [state]);
  const [monthIndex, setMonthIndex] = useState(calendar.currentMonthIndex);
  const [selectedDay, setSelectedDay] = useState<number | null>(state.currentDay);

  const { clubById, clubByShort, clubByName, fixtureOpponentById } = useMemo(() => {
    const byId = new Map<string, Club>();
    const byShort = new Map<string, Club>();
    const byName = new Map<string, Club>();
    for (const club of state.clubs) {
      byId.set(club.id, club);
      byShort.set(club.shortName.toUpperCase(), club);
      byName.set(club.name.toLowerCase(), club);
    }
    const oppByFixture = new Map<string, Club>();
    const registerFix = (fixture: MatchFixture) => {
      if (fixture.homeClubId !== state.userClubId && fixture.awayClubId !== state.userClubId) return;
      const oppId = fixture.homeClubId === state.userClubId ? fixture.awayClubId : fixture.homeClubId;
      const opp = byId.get(oppId);
      if (opp) oppByFixture.set(fixture.id, opp);
    };
    for (const comp of state.competitions ?? []) {
      for (const fixture of comp.fixtures) registerFix(fixture);
    }
    for (const fixture of state.fixtures) registerFix(fixture);
    return {
      clubById: byId,
      clubByShort: byShort,
      clubByName: byName,
      fixtureOpponentById: oppByFixture,
    };
  }, [state.clubs, state.competitions, state.fixtures, state.userClubId]);

  const userClub = clubById.get(state.userClubId) ?? state.clubs[0];

  const resolveOpponentClub = (match: SeasonCalendarMatch): Club | undefined =>
    fixtureOpponentById.get(match.fixtureId) ??
    clubByName.get(match.opponentName.toLowerCase()) ??
    clubByShort.get(match.opponentShort.toUpperCase());

  useEffect(() => {
    setMonthIndex(calendar.currentMonthIndex);
    setSelectedDay(state.currentDay);
  }, [calendar.currentMonthIndex, state.currentDay]);

  const safeMonthIndex = Math.min(Math.max(0, monthIndex), Math.max(0, calendar.months.length - 1));
  const month = calendar.months[safeMonthIndex] ?? calendar.months[0];
  const selectedCell = useMemo(() => {
    if (selectedDay === null || !month) return null;
    return (
      month.weeks.flat().find((cell) => cell.seasonDay === selectedDay) ??
      calendar.months
        .flatMap((item) => item.weeks)
        .flat()
        .find((cell) => cell.seasonDay === selectedDay) ??
      null
    );
  }, [calendar.months, month, selectedDay]);

  const goToMonth = (nextIndex: number) => {
    const clamped = Math.min(Math.max(0, nextIndex), calendar.months.length - 1);
    setMonthIndex(clamped);
    const nextMonth = calendar.months[clamped];
    const todayInMonth = nextMonth?.weeks
      .flat()
      .find((cell) => cell.isToday && cell.seasonDay !== null);
    const firstMatch = nextMonth?.weeks.flat().find((cell) => cell.matches.length > 0);
    setSelectedDay(todayInMonth?.seasonDay ?? firstMatch?.seasonDay ?? nextMonth?.weeks.flat().find((cell) => cell.seasonDay)?.seasonDay ?? null);
  };

  if (!month) return null;

  return (
    <section
      aria-label="Calendário da temporada"
      className="stadium-panel overflow-hidden rounded-[14px] border border-white/[0.08]"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-2 sm:px-4 sm:py-3">
        <div className="flex min-w-0 items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8FA4BE] sm:text-[11px] sm:tracking-[0.14em]">
          <CalendarMatchIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Calendário da temporada</span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="tabular-nums text-[11px] font-semibold text-[#CBD5E1]">
            {calendar.currentDateLabel}
          </span>
          {onOpenHoliday && (
            <button
              type="button"
              onClick={onOpenHoliday}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#F5C518]/40 bg-[#F5C518]/12 px-2.5 py-1 text-[11px] font-bold text-[#F5C518] transition-colors hover:bg-[#F5C518]/22"
            >
              <CalendarClockIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Simular Período / Férias</span>
            </button>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 gap-3 p-3 lg:grid-cols-[1.15fr_0.85fr] sm:p-4">
        <div className="min-w-0">
          <div className="mb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => goToMonth(safeMonthIndex - 1)}
              disabled={safeMonthIndex <= 0}
              className="focus-ring inline-flex h-11 w-11 items-center justify-center rounded-[9px] border border-white/15 bg-white/[0.04] text-white disabled:opacity-35"
              aria-label="Mês anterior"
            >
              <ChevronLeftIcon className="h-4 w-4" />
            </button>
            <div className="text-center">
              <div className="text-sm font-bold text-white">{month.label}</div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                Temporada {calendar.seasonYear}
              </div>
            </div>
            <button
              type="button"
              onClick={() => goToMonth(safeMonthIndex + 1)}
              disabled={safeMonthIndex >= calendar.months.length - 1}
              className="focus-ring inline-flex h-11 w-11 items-center justify-center rounded-[9px] border border-white/15 bg-white/[0.04] text-white disabled:opacity-35"
              aria-label="Próximo mês"
            >
              <ChevronRightIcon className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
            {calendar.weekdayLabels.map((label) => (
              <div key={label} className="py-1">
                {label}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1" role="grid" aria-label={`Dias de ${month.label}`}>
            {month.weeks.flatMap((week) =>
              week.map((cell) => {
                const selectable = cell.inCurrentMonth && cell.seasonDay !== null;
                const selected = selectable && cell.seasonDay === selectedDay;
                return (
                  <button
                    key={cell.key}
                    type="button"
                    disabled={!selectable}
                    onClick={() => {
                      if (cell.seasonDay !== null) setSelectedDay(cell.seasonDay);
                    }}
                    className={`focus-ring min-h-[44px] rounded-[9px] border px-0.5 py-1 text-left transition-colors ${cellTone(cell)} ${
                      selected ? 'ring-1 ring-white/50' : ''
                    } ${cell.isPast && !cell.isToday ? 'opacity-70' : ''} disabled:cursor-default`}
                    aria-label={
                      cell.dayOfMonth
                        ? `${cell.dayOfMonth} ${month.label}${cell.isToday ? ', hoje' : ''}${
                            cell.matches.length > 0 ? `, ${cell.matches.length} partida(s)` : ''
                          }${cell.isTransferWindow ? ', janela de transferências' : ''}`
                        : 'Dia fora do mês'
                    }
                    aria-pressed={selected}
                  >
                    {cell.dayOfMonth !== null && (
                      <>
                        <div className="px-1 text-[11px] font-semibold tabular-nums text-white">
                          {cell.dayOfMonth}
                        </div>
                        {cell.matches[0] && (() => {
                          const dayMatch = cell.matches[0];
                          const oppClub = resolveOpponentClub(dayMatch);
                          return (
                            <div className="mt-0.5 flex items-center gap-0.5 px-0.5">
                              {oppClub && (
                                <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center [&_svg]:h-4 [&_svg]:w-4">
                                  <ClubCrest
                                    shortName={oppClub.shortName}
                                    colors={oppClub.colors}
                                    pattern={oppClub.badgePattern}
                                    shape={oppClub.badgeShape}
                                    tier={oppClub.tier}
                                    size="xs"
                                  />
                                </span>
                              )}
                              <span className="truncate text-[9px] font-semibold leading-tight text-[#6CC4F5]">
                                {dayMatch.venue === 'Casa' ? 'C' : 'F'} {dayMatch.opponentShort}
                              </span>
                            </div>
                          );
                        })()}
                        {!cell.matches[0] && cell.isDeadline && (
                          <div className="truncate px-1 text-[9px] font-semibold text-[#FFC53D]">Janela</div>
                        )}
                      </>
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#10B981]" /> Hoje
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#6CC4F5]" /> Partida
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#F59E0B]" /> Janela
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#FFC53D]" /> Reta final
            </span>
          </div>

          {selectedCell && (
            <div className="mt-3 rounded-[10px] border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-xs">
              <div className="font-semibold text-white">
                {selectedCell.seasonDay
                  ? formatCareerDate(selectedCell.seasonDay, state.seasonYear)
                  : 'Selecione um dia'}
              </div>
              {selectedCell.matches.length === 0 ? (
                <p className="mt-1 text-[#9EB2C9]">
                  {selectedCell.isTransferWindow
                    ? selectedCell.isDeadline
                      ? 'Reta final da janela de transferências. Sem partida do clube neste dia.'
                      : 'Janela de transferências aberta. Sem partida do clube neste dia.'
                    : 'Sem partida do clube neste dia.'}
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {selectedCell.matches.map((match) => {
                    const oppClub = resolveOpponentClub(match);
                    const isHome = match.venue === 'Casa';
                    const homeClub = isHome ? userClub : oppClub;
                    const awayClub = isHome ? oppClub : userClub;
                    const homeLabel = isHome ? userClub?.name ?? 'Seu Clube' : match.opponentName;
                    const awayLabel = isHome ? match.opponentName : userClub?.name ?? 'Seu Clube';
                    return (
                      <li
                        key={match.fixtureId}
                        className="rounded-[9px] border border-white/[0.06] bg-white/[0.03] px-2.5 py-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="text-[11px] font-semibold leading-snug text-[#6CC4F5]">
                            {match.competitionLabel} · {match.stageLabel}
                          </span>
                          <span
                            className={`shrink-0 rounded-[2px] border border-white/[0.08] border-l-[3px] px-2 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wider ${
                              isHome
                                ? 'border-l-[#22C55E] bg-[#22C55E]/[0.10] text-[#4ADE80]'
                                : 'border-l-[#F59E0B] bg-[#F59E0B]/[0.10] text-[#FBBF24]'
                            }`}
                          >
                            {match.venue}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="flex min-w-0 flex-1 items-center gap-1.5">
                            {homeClub && (
                              <ClubCrest
                                shortName={homeClub.shortName}
                                colors={homeClub.colors}
                                pattern={homeClub.badgePattern}
                                shape={homeClub.badgeShape}
                                tier={homeClub.tier}
                                size="xs"
                                clubName={homeClub.name}
                              />
                            )}
                            <span
                              className={`truncate text-xs ${
                                isHome ? 'font-bold text-white' : 'font-semibold text-[#D9E2EA]'
                              }`}
                            >
                              {homeLabel}
                            </span>
                          </div>
                          <span className="shrink-0 rounded bg-white/[0.07] px-2 py-0.5 text-[11px] font-bold tabular-nums text-white">
                            {match.scoreLabel ?? 'vs'}
                          </span>
                          <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5 text-right">
                            <span
                              className={`truncate text-xs ${
                                !isHome ? 'font-bold text-white' : 'font-semibold text-[#D9E2EA]'
                              }`}
                            >
                              {awayLabel}
                            </span>
                            {awayClub && (
                              <ClubCrest
                                shortName={awayClub.shortName}
                                colors={awayClub.colors}
                                pattern={awayClub.badgePattern}
                                shape={awayClub.badgeShape}
                                tier={awayClub.tier}
                                size="xs"
                                clubName={awayClub.name}
                              />
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {selectedCell.isToday && selectedCell.matches.some((match) => !match.played) && (
                <button
                  type="button"
                  onClick={() => onNavigate('matchday')}
                  className="focus-ring mt-2 min-h-[36px] rounded-[9px] bg-[#10B981] px-3 py-1.5 text-[11px] font-bold text-[#04120B]"
                >
                  Ir para Partida
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <div>
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8FA4BE]">
              Próximas partidas
            </div>
            {calendar.upcomingMatches.length === 0 ? (
              <p className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-xs text-[#9EB2C9]">
                Nenhuma partida restante nesta temporada.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {calendar.upcomingMatches.map((match) => {
                  const oppClub = resolveOpponentClub(match);
                  const isHome = match.venue === 'Casa';
                  const homeClub = isHome ? userClub : oppClub;
                  const awayClub = isHome ? oppClub : userClub;
                  const homeShort = isHome ? userClub?.shortName ?? 'CLU' : match.opponentShort;
                  const awayShort = isHome ? match.opponentShort : userClub?.shortName ?? 'CLU';
                  return (
                    <li key={match.fixtureId}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDay(match.day);
                          const partsMonth = calendar.months.findIndex((item) =>
                            item.weeks.some((week) => week.some((cell) => cell.seasonDay === match.day))
                          );
                          if (partsMonth >= 0) setMonthIndex(partsMonth);
                          if (match.isToday) onNavigate('matchday');
                        }}
                        className="focus-ring flex w-full flex-col gap-1.5 rounded-[10px] border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-left transition-colors hover:border-white/20"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[11px] font-semibold leading-snug text-[#9EB2C9]">
                            {match.competitionLabel} · {match.stageLabel}
                          </span>
                          <div className="shrink-0 text-right">
                            <div className="text-[11px] font-semibold tabular-nums text-[#6CC4F5]">
                              {match.dateLabel}
                            </div>
                            <div className="text-[10px] tabular-nums text-[#8FA4BE]">
                              {match.isToday ? 'Hoje' : `Dia ${match.day}`}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            {homeClub && (
                              <ClubCrest
                                shortName={homeClub.shortName}
                                colors={homeClub.colors}
                                pattern={homeClub.badgePattern}
                                shape={homeClub.badgeShape}
                                tier={homeClub.tier}
                                size="xs"
                              />
                            )}
                            <span
                              className={`text-xs ${
                                isHome ? 'font-bold text-white' : 'font-semibold text-[#D9E2EA]'
                              }`}
                            >
                              {homeShort}
                            </span>
                            <span className="px-0.5 text-[10px] font-bold tabular-nums text-[#8FA4BE]">
                              {match.scoreLabel ?? 'vs'}
                            </span>
                            {awayClub && (
                              <ClubCrest
                                shortName={awayClub.shortName}
                                colors={awayClub.colors}
                                pattern={awayClub.badgePattern}
                                shape={awayClub.badgeShape}
                                tier={awayClub.tier}
                                size="xs"
                              />
                            )}
                            <span
                              className={`text-xs ${
                                !isHome ? 'font-bold text-white' : 'font-semibold text-[#D9E2EA]'
                              }`}
                            >
                              {awayShort}
                            </span>
                          </div>
                          <span
                            className={`shrink-0 rounded-[2px] border border-white/[0.08] border-l-[3px] px-1.5 py-0.5 text-[9px] font-bold uppercase leading-none tracking-wider ${
                              isHome
                                ? 'border-l-[#22C55E] bg-[#22C55E]/[0.10] text-[#4ADE80]'
                                : 'border-l-[#F59E0B] bg-[#F59E0B]/[0.10] text-[#FBBF24]'
                            }`}
                          >
                            {match.venue}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div>
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8FA4BE]">
              Janelas de transferência
            </div>
            <ul className="space-y-1.5">
              {calendar.transferWindows.map((window) => (
                <li
                  key={window.id}
                  className="rounded-[10px] border border-white/[0.06] bg-white/[0.025] px-3 py-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 text-xs font-semibold text-white">{window.name}</div>
                    <span
                      className="shrink-0 rounded-[2px] border border-white/[0.08] border-l-[3px] px-2 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wider"
                      style={
                        window.status === 'aberta' || window.status === 'reta_final'
                          ? {
                              color: window.status === 'reta_final' ? '#FBBF24' : '#4ADE80',
                              borderLeftColor:
                                window.status === 'reta_final' ? '#F59E0B' : '#22C55E',
                              backgroundColor:
                                window.status === 'reta_final'
                                  ? 'rgba(245, 158, 11, 0.10)'
                                  : 'rgba(34, 197, 94, 0.10)',
                            }
                          : {
                              color: '#A6ACA7',
                              borderLeftColor: '#64748B',
                              borderColor: 'rgba(255, 255, 255, 0.08)',
                              backgroundColor: 'rgba(255, 255, 255, 0.04)',
                            }
                      }
                    >
                      {window.statusLabel}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] tabular-nums text-[#CBD5E1]">
                    {window.startDateLabel} a {window.endDateLabel}
                  </div>
                  <div className="text-[11px] tabular-nums text-[#8FA4BE]">
                    Último dia: {window.deadlineDateLabel}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
