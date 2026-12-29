import { refreshMidSeasonJobMarket } from './managerMarketEngine';
import type { Club, GameState, LoanAgreement, Player, TransferAppearanceBonus } from './types';

const TEAM_MEETING_COOLDOWN = 21;
const PUBLIC_FEEDBACK_COOLDOWN = 7;
const PROMISE_WINDOW = 30;

type PersistedLoan = LoanAgreement & { playerSnapshot?: Player };

// ---------------------------------------------------------------------------
// Bônus por jogos
// ---------------------------------------------------------------------------

function findBonusPlayer(clubs: Club[], loans: LoanAgreement[] | undefined, bonus: TransferAppearanceBonus): Player | undefined {
  const inSquad = clubs.find((c) => c.id === bonus.payerClubId)?.players.find((p) => p.id === bonus.playerId);
  if (inSquad) return inSquad;
  const loan = (loans ?? []).find((l) => l.playerId === bonus.playerId && l.fromClubId === bonus.payerClubId) as
    | PersistedLoan
    | undefined;
  if (!loan) return undefined;
  return clubs.find((c) => c.id === loan.toClubId)?.players.find((p) => p.id === bonus.playerId) ?? loan.playerSnapshot;
}

export function countBonusMatches(bonus: TransferAppearanceBonus, player: Pick<Player, 'appearances'> | undefined): number {
  if (!player) return bonus.carriedMatches ?? 0;
  return Math.max(0, (player.appearances ?? 0) - bonus.startingMatchesCount);
}

export interface AppearanceBonusProgress {
  played: number;
  target: number;
  remaining: number;
  carriedFromPreviousSeasons: number;
}

export function getAppearanceBonusProgress(state: GameState, bonus: TransferAppearanceBonus): AppearanceBonusProgress {
  const played = countBonusMatches(bonus, findBonusPlayer(state.clubs, state.loans, bonus));
  return {
    played,
    target: bonus.targetMatches,
    remaining: Math.max(0, bonus.targetMatches - played),
    carriedFromPreviousSeasons: bonus.carriedMatches ?? 0,
  };
}

/** Guarda os jogos da temporada encerrada antes de `appearances` voltar a zero. */
export function carryAppearanceBonuses(before: GameState): TransferAppearanceBonus[] {
  return (before.appearanceBonuses ?? []).map((bonus) => {
    if (bonus.settled) return bonus;
    const carried = countBonusMatches(bonus, findBonusPlayer(before.clubs, before.loans, bonus));
    // A base negativa mantém correta a conta `appearances - startingMatchesCount`.
    return { ...bonus, carriedMatches: carried, startingMatchesCount: carried > 0 ? -carried : 0 };
  });
}

// ---------------------------------------------------------------------------
// Prazos em dias
// ---------------------------------------------------------------------------

/** Converte um dia da temporada encerrada para o calendário novo, preservando o intervalo. */
export function shiftDayToNewSeason(day: number, closingDay: number): number {
  return day - closingDay + 1;
}

function carryCooldown(day: number, closingDay: number, cooldown: number): number | undefined {
  const shifted = shiftDayToNewSeason(day, closingDay);
  return 1 - shifted < cooldown ? shifted : undefined;
}

function carryFeedback(player: Player, closingDay: number): Player {
  if (typeof player.lastPublicFeedbackDay !== 'number') return player;
  return { ...player, lastPublicFeedbackDay: carryCooldown(player.lastPublicFeedbackDay, closingDay, PUBLIC_FEEDBACK_COOLDOWN) };
}

/** Reajusta bônus e prazos na virada. `before` é o estado encerrado; `rolled` já está no dia 1. */
export function applySeasonCarryover(before: GameState, rolled: GameState): GameState {
  const closingDay = before.currentDay;
  const shift = (day: number) => shiftDayToNewSeason(day, closingDay);
  const meeting =
    typeof rolled.lastTeamMeetingDay === 'number'
      ? carryCooldown(rolled.lastTeamMeetingDay, closingDay, TEAM_MEETING_COOLDOWN) ?? null
      : rolled.lastTeamMeetingDay;

  const next: GameState = {
    ...rolled,
    clubs: rolled.clubs.map((c) =>
      c.players.some((p) => typeof p.lastPublicFeedbackDay === 'number')
        ? { ...c, players: c.players.map((p) => carryFeedback(p, closingDay)) }
        : c,
    ),
    freeAgents: rolled.freeAgents.map((p) => carryFeedback(p, closingDay)),
    loans: rolled.loans?.map((loan) => {
      const snap = (loan as PersistedLoan).playerSnapshot;
      return snap
        ? ({ ...loan, playerSnapshot: { ...carryFeedback(snap, closingDay), appearances: 0 } } as LoanAgreement)
        : loan;
    }),
    appearanceBonuses: before.appearanceBonuses ? carryAppearanceBonuses(before) : rolled.appearanceBonuses,
    lastTeamMeetingDay: meeting,
    activePromises: rolled.activePromises?.map((p) => ({
      ...p,
      createdDay: shift(p.createdDay),
      deadlineDay: shift(p.deadlineDay),
    })),
    nationalTeamInvites: rolled.nationalTeamInvites
      ?.filter((inv) => inv.expiresDay >= closingDay)
      .map((inv) => ({ ...inv, day: shift(inv.day), expiresDay: shift(inv.expiresDay) })),
    // As vagas descrevem a campanha encerrada; a nova temporada abre um mercado novo.
    managerJobOpenings: [],
  };
  next.managerJobOpenings = refreshMidSeasonJobMarket(next);
  return next;
}

/** Corrige saves antigos que já viraram a temporada com prazos do ano anterior. Idempotente. */
export function migrateSeasonCarryover(state: GameState): GameState {
  const today = state.currentDay;
  const stale = (day: number | null | undefined) => typeof day === 'number' && day > today;
  const fixPlayer = (p: Player): Player => (stale(p.lastPublicFeedbackDay) ? { ...p, lastPublicFeedbackDay: undefined } : p);

  const next: GameState = { ...state };
  if (state.clubs.some((c) => c.players.some((p) => stale(p.lastPublicFeedbackDay)))) {
    next.clubs = state.clubs.map((c) => ({ ...c, players: c.players.map(fixPlayer) }));
  }
  if (stale(state.lastTeamMeetingDay)) next.lastTeamMeetingDay = null;
  if (state.activePromises) {
    next.activePromises = state.activePromises.map((p) =>
      p.status === 'ativa' && stale(p.createdDay) ? { ...p, createdDay: today, deadlineDay: today + PROMISE_WINDOW } : p,
    );
  }
  if (state.nationalTeamInvites) next.nationalTeamInvites = state.nationalTeamInvites.filter((inv) => !stale(inv.day));
  if (state.managerJobOpenings && !state.coachDismissal) {
    next.managerJobOpenings = state.managerJobOpenings.filter((o) => !stale(o.createdDay));
  }
  if (state.appearanceBonuses) {
    next.appearanceBonuses = state.appearanceBonuses.map((bonus) => {
      if (bonus.carriedMatches !== undefined) return bonus;
      const player = findBonusPlayer(state.clubs, state.loans, bonus);
      // Base maior que os jogos atuais indica contagem herdada de outra temporada.
      const inherited = player !== undefined && bonus.startingMatchesCount > (player.appearances ?? 0);
      return { ...bonus, carriedMatches: 0, startingMatchesCount: inherited ? 0 : bonus.startingMatchesCount };
    });
  }
  return next;
}
