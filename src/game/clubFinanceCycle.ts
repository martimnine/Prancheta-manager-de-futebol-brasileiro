import {
  computeMatchdayGateRevenue,
  deriveClubOpeningDebt,
  evaluateClubFinanceBooks,
  settleMonthlyClubFinances,
  type ClubFinanceBooks,
  type ClubFinanceSubject,
} from '../sim/club/finance';
import type { Club, ClubExtended, FinanceEntry, GameState, MatchFixture } from './types';

export type CareerClub = Club & ClubExtended;

export function asFinanceSubject(club: CareerClub): ClubFinanceSubject {
  return club;
}

export function ensureClubDebt(club: CareerClub): CareerClub {
  if (typeof club.debt === 'number' && Number.isFinite(club.debt)) {
    return { ...club, debt: Math.max(0, Math.round(club.debt)) };
  }
  return { ...club, debt: deriveClubOpeningDebt(asFinanceSubject(club)) };
}

export function evaluateCareerClubFinances(club: ClubFinanceSubject): ClubFinanceBooks {
  return evaluateClubFinanceBooks(club);
}

export function applyMonthlyFinancesToClubs(params: {
  clubs: CareerClub[];
  userClubId: string;
  day: number;
  finances: FinanceEntry[];
}): { clubs: CareerClub[]; finances: FinanceEntry[] } {
  const finances = [...params.finances];
  const clubs = params.clubs.map((raw) => {
    const club = ensureClubDebt(raw);
    const settled = settleMonthlyClubFinances(asFinanceSubject(club));
    const nextClub: CareerClub = {
      ...club,
      budget: settled.cash,
      debt: settled.debt,
    };

    if (club.id !== params.userClubId) return nextClub;

    if (settled.sponsorIncome > 0 && club.sponsor) {
      finances.unshift({
        id: `fin-sponsor-${params.day}`,
        day: params.day,
        label: `Patrocínio Máster: ${club.sponsor.name}`,
        amount: settled.sponsorIncome,
        category: 'patrocinio',
      });
    }
    finances.unshift({
      id: `fin-tv-${params.day}`,
      day: params.day,
      label: `Cota mensal de transmissão`,
      amount: settled.tvQuota,
      category: 'transmissao',
    });
    if (settled.staffPayroll > 0) {
      finances.unshift({
        id: `fin-staffpay-${params.day}`,
        day: params.day,
        label: 'Folha mensal da Comissão Técnica',
        amount: -settled.staffPayroll,
        category: 'salarios',
      });
    }
    finances.unshift({
      id: `fin-ops-${params.day}`,
      day: params.day,
      label: `Manutenção do ${club.stadium} (${club.stadiumCapacity.toLocaleString('pt-BR')} lugares)`,
      amount: -settled.operationalCost,
      category: 'operacional',
    });
    if (settled.debtServicePaid > 0 || settled.debtServiceCapitalized > 0) {
      finances.unshift({
        id: `fin-debt-${params.day}`,
        day: params.day,
        label:
          settled.debtServiceCapitalized > 0
            ? 'Juros da dívida capitalizados por falta de caixa'
            : 'Serviço mensal da dívida',
        amount: -(settled.debtServicePaid + settled.debtServiceCapitalized),
        category: 'divida',
      });
    }
    return nextClub;
  });

  return { clubs, finances };
}

export function creditHomeGateRevenue(params: {
  clubs: CareerClub[];
  fixtures: Array<Pick<MatchFixture, 'id' | 'homeClubId' | 'awayClubId' | 'played'>>;
  userClubId: string;
  supporterConfidence: number;
  day: number;
  finances: FinanceEntry[];
  reasons?: string[];
  rngForUser?: { float: (min: number, max: number) => number };
}): { clubs: CareerClub[]; finances: FinanceEntry[]; reasons: string[] } {
  const clubMap = new Map(params.clubs.map((club) => [club.id, { ...club }]));
  const finances = [...params.finances];
  const reasons = [...(params.reasons ?? [])];

  for (const fixture of params.fixtures) {
    if (!fixture.played) continue;
    const home = clubMap.get(fixture.homeClubId);
    const away = clubMap.get(fixture.awayClubId);
    if (!home || !away) continue;

    const isUserHome = home.id === params.userClubId;
    const gate = computeMatchdayGateRevenue({
      homeClub: home as never,
      awayClub: away as never,
      supporterConfidence: isUserHome ? params.supporterConfidence : home.fanBase,
      rng: isUserHome ? (params.rngForUser as never) : undefined,
    });
    home.budget += gate.value.grossRevenue;
    clubMap.set(home.id, home);

    if (isUserHome) {
      finances.unshift({
        id: `fin-gate-${fixture.id}`,
        day: params.day,
        label: `Bilheteria ${home.stadium} (${gate.value.attendance.toLocaleString('pt-BR')} · R$ ${gate.value.ticketPrice})`,
        amount: gate.value.grossRevenue,
        category: 'bilheteria',
      });
      reasons.push(...gate.reasons);
    }
  }

  return {
    clubs: params.clubs.map((club) => clubMap.get(club.id) ?? club),
    finances,
    reasons,
  };
}

export function repayClubDebt(
  state: GameState,
  amount: number
): { state: GameState; error?: string } {
  const userClub = state.clubs.find((club) => club.id === state.userClubId);
  if (!userClub) return { state, error: 'Clube do usuário não encontrado.' };
  const club = ensureClubDebt(userClub);
  const safeAmount = Math.round(amount);
  if (safeAmount <= 0) return { state, error: 'Informe um valor positivo para amortizar.' };
  if ((club.debt ?? 0) <= 0) return { state, error: 'O clube não possui dívida em aberto.' };
  if (club.budget < safeAmount) return { state, error: 'Caixa insuficiente para amortizar a dívida.' };

  const payment = Math.min(safeAmount, club.debt ?? 0, club.budget);
  const clubs = state.clubs.map((item) =>
    item.id === club.id
      ? { ...item, budget: item.budget - payment, debt: Math.max(0, (club.debt ?? 0) - payment) }
      : item
  );
  return {
    state: {
      ...state,
      clubs,
      finances: [
        {
          id: `fin-debt-pay-${state.seasonYear}-d${state.currentDay}-${state.finances.length + 1}`,
          day: state.currentDay,
          label: 'Amortização da dívida do clube',
          amount: -payment,
          category: 'divida' as const,
        },
        ...state.finances,
      ].slice(0, 60),
      lastAiReasons: [`Dívida amortizada em R$ ${payment.toLocaleString('pt-BR')}.`],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function takeClubCredit(
  state: GameState,
  amount: number
): { state: GameState; error?: string } {
  const userClub = state.clubs.find((club) => club.id === state.userClubId);
  if (!userClub) return { state, error: 'Clube do usuário não encontrado.' };
  const books = evaluateCareerClubFinances(userClub);
  const safeAmount = Math.round(amount);
  if (safeAmount <= 0) return { state, error: 'Informe um valor positivo de crédito.' };
  if (books.situation === 'crise' && books.cash < 0) {
    return { state, error: 'Bancos recusaram crédito enquanto o caixa está negativo.' };
  }
  if (safeAmount > books.creditLimit) {
    return {
      state,
      error: `Crédito acima do limite disponível (${books.creditLimit.toLocaleString('pt-BR')}).`,
    };
  }

  const clubs = state.clubs.map((item) =>
    item.id === userClub.id
      ? {
          ...ensureClubDebt(item),
          budget: item.budget + safeAmount,
          debt: (ensureClubDebt(item).debt ?? 0) + safeAmount,
        }
      : item
  );
  return {
    state: {
      ...state,
      clubs,
      finances: [
        {
          id: `fin-credit-${state.seasonYear}-d${state.currentDay}-${state.finances.length + 1}`,
          day: state.currentDay,
          label: 'Crédito bancário contratado',
          amount: safeAmount,
          category: 'divida' as const,
        },
        ...state.finances,
      ].slice(0, 60),
      lastAiReasons: [`Crédito de R$ ${safeAmount.toLocaleString('pt-BR')} entrou no caixa e aumentou a dívida.`],
      updatedAt: new Date().toISOString(),
    },
  };
}
