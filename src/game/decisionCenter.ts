// Actionable Decision Center projection for DashboardView (Prioridade 10).
// Every row connects to an existing real screen/action in Prancheta.

import {
  computePendingDecisions,
  type DecisionActionKind,
  type ScreenNavigationIntent,
} from './careerGuidance';
import { getNextUserFixture, getUserClub } from './simulationLoop';
import type { GameState, ScreenId } from './types';
import { formatCareerDate } from './worldGenerator';

export type DecisionTablePriority = 'Alta' | 'Média' | 'Baixa';

export interface DecisionCenterRow {
  id: string;
  priority: DecisionTablePriority;
  priorityWeight: number;
  category: string;
  pendency: string;
  detail: string;
  impact: string;
  deadline: string;
  actionLabel: string;
  targetScreen: ScreenId;
  actionKind: DecisionActionKind;
  navigationIntent?: ScreenNavigationIntent;
}

export function buildDecisionCenterRows(state: GameState): DecisionCenterRow[] {
  const userClub = getUserClub(state);
  const nextFix = getNextUserFixture(state);
  const baseDecisions = computePendingDecisions(state);

  const rows: DecisionCenterRow[] = baseDecisions.map((d) => {
    const priority: DecisionTablePriority =
      d.priority === 'urgent' ? 'Alta' : d.priority === 'important' ? 'Média' : 'Baixa';
    const priorityWeight = priority === 'Alta' ? 3 : priority === 'Média' ? 2 : 1;

    const impact =
      d.category === 'partida' || d.category === 'tatica'
        ? 'Alto — resultado em campo'
        : d.category === 'diretoria'
          ? 'Alto — segurança no cargo'
          : d.category === 'imprensa' || d.category === 'vestiario'
            ? 'Médio — moral e torcida'
            : d.category === 'contratos'
              ? 'Alto — patrimônio do elenco'
              : 'Médio — evolução do clube';

    const deadline =
      d.category === 'partida' || d.category === 'tatica'
        ? nextFix
          ? formatCareerDate(nextFix.day, state.seasonYear)
          : 'Hoje'
        : d.category === 'imprensa' || d.category === 'vestiario'
          ? 'Hoje'
          : d.category === 'contratos'
            ? `Fim de ${state.seasonYear}`
            : 'Esta semana';

    return {
      id: d.id,
      priority,
      priorityWeight,
      category: d.category,
      pendency: d.title,
      detail: d.detail,
      impact,
      deadline,
      actionLabel: d.ctaLabel,
      targetScreen: d.targetScreen,
      actionKind: d.actionKind,
      navigationIntent: d.navigationIntent,
    };
  });

  // Add actionable financial alert if cash is negative or critically low
  if (userClub.budget < 250_000) {
    rows.push({
      id: 'dc-cash-alert',
      priority: userClub.budget < 0 ? 'Alta' : 'Média',
      priorityWeight: userClub.budget < 0 ? 3 : 2,
      category: 'financas',
      pendency: userClub.budget < 0 ? 'Caixa no vermelho' : 'Reserva de caixa baixa',
      detail: 'Revise folha salarial, preço de ingressos ou vendas no painel financeiro.',
      impact: 'Alto — sustentabilidade financeira',
      deadline: 'Imediato',
      actionLabel: 'Abrir Finanças',
      targetScreen: 'club_ops',
      actionKind: 'navigate',
      navigationIntent: { clubOpsTab: 'finance' },
    });
  }

  // Add active loan buy-option opportunity if expiring soon
  const expiringOptionLoan = (state.loans ?? []).find(
    (l) => l.toClubId === userClub.id && (l.buyOptionFee ?? 0) > 0 && !l.buyOptionExercised && l.weeksRemaining <= 6
  );
  if (expiringOptionLoan) {
    rows.push({
      id: `dc-loan-opt-${expiringOptionLoan.id}`,
      priority: 'Média',
      priorityWeight: 2,
      category: 'contratos',
      pendency: `Opção de compra: ${expiringOptionLoan.playerName}`,
      detail: `Restam ${expiringOptionLoan.weeksRemaining} semana(s) para exercer a cláusula fixada.`,
      impact: 'Médio — definição de elenco',
      deadline: `${expiringOptionLoan.weeksRemaining} sem.`,
      actionLabel: 'Ver Mercado',
      targetScreen: 'club_ops',
      actionKind: 'navigate',
      navigationIntent: { clubOpsTab: 'transfers', clubOpsMarketTab: 'global' },
    });
  }

  return rows.sort((a, b) => b.priorityWeight - a.priorityWeight);
}
