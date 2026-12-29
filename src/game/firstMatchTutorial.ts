import {
  buildCausalPostMatchReport,
  computeOnboardingChecklist,
  markOnboardingProgress,
  type OnboardingStep,
  type ScreenNavigationIntent,
} from './careerGuidance';
import { advanceToNextEventSmart, getNextUserFixture, isMatchDay } from './simulationLoop';
import type { GameState, MatchFixture, OnboardingProgressState, ScreenId } from './types';

/**
 * Tutorial curto da estreia. O progresso mora em `onboardingProgress` e reaproveita
 * os marcos do checklist do Painel. Só carreiras criadas com `startFirstMatchTutorial`
 * recebem o campo, então saves antigos ficam de fora.
 */

export const TUTORIAL_TOTAL_STEPS = 4;

export type TutorialLivePhase = 'first_half' | 'halftime' | 'second_half';

export type TutorialStepId =
  | 'lineup_intro'
  | 'lineup_board'
  | 'calendar'
  | 'calendar_blocked'
  | 'go_to_match'
  | 'kickoff'
  | 'live'
  | 'halftime'
  | 'fulltime';

export type TutorialPatch = Partial<OnboardingProgressState>;

export type TutorialAction =
  | { kind: 'navigate'; label: string; screen: ScreenId; intent?: ScreenNavigationIntent }
  | { kind: 'advance'; label: string }
  | { kind: 'advance_day'; label: string }
  | { kind: 'mark'; label: string; patch: TutorialPatch }
  | { kind: 'resume_live'; label: string; patch: TutorialPatch };

/** Controle real da tela que o tutorial destaca. */
export type TutorialTarget = 'header_action' | 'kickoff' | 'playback' | 'second_half';

export interface TutorialStep {
  id: TutorialStepId;
  number: number;
  title: string;
  body: string;
  primary?: TutorialAction;
  secondary?: TutorialAction;
  target?: TutorialTarget;
}

export interface TutorialContext {
  screen: ScreenId;
  livePhase?: TutorialLivePhase | null;
}

export const SKIP_TUTORIAL_PATCH: TutorialPatch = { tutorialStatus: 'skipped' };
export const LIVE_SEEN_PATCH: TutorialPatch = { tutorialLiveSeen: true };

/** Liga o tutorial numa carreira recém-criada. Nunca reabre um tutorial já encerrado. */
export function startFirstMatchTutorial(state: GameState): GameState {
  if (state.onboardingProgress?.tutorialStatus) return state;
  if (state.careerMode === 'national' || state.careerMode === 'challenge') return state;
  if (state.lastMatchId || state.seasonFinished || !getNextUserFixture(state)) return state;
  return markOnboardingProgress(state, { tutorialStatus: 'active', tutorialSeason: state.seasonYear });
}

function isUserFixture(state: GameState, fixture: MatchFixture): boolean {
  return fixture.homeClubId === state.userClubId || fixture.awayClubId === state.userClubId;
}

function findDebut(state: GameState): MatchFixture | null {
  return state.lastMatchId ? state.fixtures.find((f) => f.id === state.lastMatchId) ?? null : null;
}

export function isFirstMatchTutorialActive(state: GameState): boolean {
  const progress = state.onboardingProgress;
  if (progress?.tutorialStatus !== 'active') return false;
  if (progress.tutorialSeason !== state.seasonYear || state.seasonFinished) return false;
  if (state.careerMode === 'national' || state.coachFired) return false;
  if (!state.lastMatchId) return getNextUserFixture(state) !== null;

  // O pós-jogo vale só no dia da estreia: seguir no calendário encerra o tutorial.
  const debut = findDebut(state);
  if (!debut || debut.day !== state.currentDay) return false;
  return state.fixtures.filter((f) => f.played && isUserFixture(state, f)).length <= 1;
}

export function shouldHoldKickoff(state: GameState): boolean {
  return (
    !state.onboardingProgress?.tutorialLiveSeen &&
    !state.lastMatchId &&
    isFirstMatchTutorialActive(state)
  );
}

function opponentName(state: GameState, fixture: MatchFixture): string {
  const oppId = fixture.homeClubId === state.userClubId ? fixture.awayClubId : fixture.homeClubId;
  return state.clubs.find((c) => c.id === oppId)?.name ?? 'o adversário';
}

function venue(state: GameState, fixture: MatchFixture): string {
  return fixture.homeClubId === state.userClubId ? 'em casa' : 'fora de casa';
}

function countdown(days: number): string {
  return days === 1 ? 'amanhã' : `daqui a ${days} dias`;
}

function checklistTarget(steps: OnboardingStep[], id: string, fallback: ScreenId) {
  const step = steps.find((s) => s.id === id);
  return { screen: step?.targetScreen ?? fallback, intent: step?.navigationIntent };
}

/** Usa a mesma checagem do avanço rápido, sem andar nenhum dia. */
function findCalendarBlocker(state: GameState) {
  return advanceToNextEventSmart(state, {
    maxDays: 0,
    stopOnTriggers: [
      'evento_carreira',
      'decisao_diretoria',
      'coletiva',
      'conversa_urgente',
    ],
  }).trigger;
}

const BLOCKER_COPY: Record<string, { title: string; body: string; label: string }> = {
  coletiva: {
    title: 'A imprensa quer te ouvir',
    body: 'Tem coletiva esperando antes do jogo. Dê sua resposta ou pule pra liberar o calendário.',
    label: 'Ir pra coletiva',
  },
  evento_carreira: {
    title: 'Tem decisão no clube',
    body: 'Estão esperando uma palavra sua antes de seguir. Resolva ou pule pra liberar o calendário.',
    label: 'Ver o assunto',
  },
  conversa_urgente: {
    title: 'Chamado no vestiário',
    body: 'Um jogador quer conversar com você. Responda ou pule a conversa pra liberar o calendário.',
    label: 'Ouvir o jogador',
  },
};

function buildFulltimeStep(state: GameState, screen: ScreenId): TutorialStep | null {
  const debut = findDebut(state);
  if (!debut) return null;
  const isHome = debut.homeClubId === state.userClubId;
  const mine = (isHome ? debut.homeGoals : debut.awayGoals) ?? 0;
  const theirs = (isHome ? debut.awayGoals : debut.homeGoals) ?? 0;
  const score = `${mine} a ${theirs} contra ${opponentName(state, debut)}`;
  const hasReport = buildCausalPostMatchReport(debut, state.userClubId, state.clubs) !== null;
  const checklist = computeOnboardingChecklist(state);
  const next = checklist.visible ? ' Depois, o guia “Primeiros Passos” segue no Painel.' : '';
  const finish: TutorialAction = {
    kind: 'mark',
    label: 'Encerrar tutorial',
    patch: { tutorialStatus: 'completed' },
  };

  if (screen !== 'matchday') {
    return {
      id: 'fulltime',
      number: 4,
      title: 'Estreia feita, professor!',
      body: `Fim de jogo: ${score}. Agora é repetir o caminho a cada rodada.${next}`,
      primary: finish,
      secondary: { kind: 'navigate', label: 'Rever o jogo', screen: 'matchday' },
    };
  }
  return {
    id: 'fulltime',
    number: 4,
    title: 'Estreia feita, professor!',
    body: hasReport
      ? `${score}. Veja abaixo “O que decidiu a partida” e, se quiser, aplique o ajuste sugerido.${next}`
      : `${score}. Confira abaixo como foi o jogo.${next}`,
    primary: finish,
  };
}

export function computeTutorialStep(state: GameState, ctx: TutorialContext): TutorialStep | null {
  if (!isFirstMatchTutorialActive(state)) return null;
  if (state.lastMatchId) return buildFulltimeStep(state, ctx.screen);

  const progress = state.onboardingProgress ?? {};
  const fixture = getNextUserFixture(state);
  if (!fixture) return null;
  const opp = opponentName(state, fixture);
  const { screen } = ctx;

  if (screen === 'matchday' && ctx.livePhase) {
    if (ctx.livePhase === 'first_half' && !progress.tutorialLiveSeen) {
      return {
        id: 'live',
        number: 3,
        title: 'Agora é na beira do campo',
        body: 'Pausei o início pra você se achar. Acelere o ritmo, dê ordens em “Beira de Campo” e faça trocas na aba “Subs”.',
        primary: { kind: 'resume_live', label: 'Soltar o jogo', patch: LIVE_SEEN_PATCH },
        target: 'playback',
      };
    }
    if (ctx.livePhase === 'halftime' && !progress.tutorialHalftimeSeen) {
      return {
        id: 'halftime',
        number: 3,
        title: 'Hora da preleção',
        body: 'No vestiário você fala com o grupo, mexe no esquema e troca quem cansou. Depois é só mandar o time de volta pro 2º tempo.',
        primary: { kind: 'mark', label: 'Entendi', patch: { tutorialHalftimeSeen: true } },
        target: 'second_half',
      };
    }
    return null;
  }

  const { steps } = computeOnboardingChecklist(state);
  const toTactics = checklistTarget(steps, 'w1_tactics', 'tactics');
  const toMatch = checklistTarget(steps, 'w1_debut', 'matchday');
  const lineupReady = steps.find((s) => s.id === 'w1_lineup')?.done ?? true;
  const matchToday = steps.find((s) => s.id === 'w1_calendar')?.done ?? isMatchDay(state);

  if (matchToday) {
    if (screen === 'matchday') {
      return {
        id: 'kickoff',
        number: 3,
        title: 'Escolha como jogar a estreia',
        body: `“Acompanhar ao vivo” deixa você mexer no time com a bola rolando. “Simular partida” já entrega o placar. Mais abaixo está o relatório do olheiro sobre ${opp}.`,
        target: 'kickoff',
      };
    }
    return {
      id: 'go_to_match',
      number: 3,
      title: 'Hoje tem jogo!',
      body: `Chegou o dia de encarar ${opp}, ${venue(state, fixture)}. Bora pra beira do campo.`,
      primary: { kind: 'navigate', label: 'Ir pra partida', ...toMatch },
      secondary:
        screen !== 'tactics' && !progress.tutorialLineupDone && !progress.tacticsReviewed
          ? { kind: 'navigate', label: 'Ver escalação', ...toTactics }
          : undefined,
      target: 'header_action',
    };
  }

  const days = fixture.day - state.currentDay;
  const lineupPending = !progress.tutorialLineupDone;

  if (lineupPending && screen === 'tactics') {
    return {
      id: 'lineup_board',
      number: 1,
      title: progress.tacticsReviewed ? 'Ajuste anotado' : 'Monte o time da estreia',
      body: !lineupReady
        ? 'Tem desfalque entre os titulares. Troque quem está fora ou use “Auto” pra escalação automática.'
        : progress.tacticsReviewed
          ? 'Tudo o que você muda aqui já vale pro jogo. Quando o time estiver do seu jeito, siga em frente.'
          : 'Escolha a formação e o estilo. Pra trocar, selecione um jogador e depois outro. “Auto” escala por você.',
      primary: {
        kind: 'mark',
        label: 'Seguir com esse time',
        // Confirmar a escalação também conta no checklist do Painel.
        patch: { tutorialLineupDone: true, tacticsReviewed: true },
      },
    };
  }

  if (lineupPending && !progress.tacticsReviewed && screen !== 'matchday') {
    return {
      id: 'lineup_intro',
      number: 1,
      title: 'Hora de assumir o comando',
      body: `A estreia é ${countdown(days)}, ${venue(state, fixture)}, contra ${opp}. Primeiro, confira os onze que vão a campo.`,
      primary: { kind: 'navigate', label: 'Escalar o time', ...toTactics },
      secondary: { kind: 'mark', label: 'Pular etapa', patch: { tutorialLineupDone: true } },
    };
  }

  const blocker = findCalendarBlocker(state);
  if (blocker === 'decisao_diretoria') {
    return {
      id: 'calendar_blocked',
      number: 2,
      title: 'A diretoria está de olho',
      body: 'Com a pressão da diretoria, o avanço rápido fica travado. Siga um dia por vez até o jogo.',
      primary: { kind: 'advance_day', label: 'Avançar 1 dia' },
    };
  }
  const blockerCopy = blocker ? BLOCKER_COPY[blocker] : undefined;
  if (blockerCopy) {
    return {
      id: 'calendar_blocked',
      number: 2,
      title: blockerCopy.title,
      body: blockerCopy.body,
      // O avanço rápido abre a cena pendente sem andar o calendário.
      primary: { kind: 'advance', label: blockerCopy.label },
    };
  }

  return {
    id: 'calendar',
    number: 2,
    title: 'Rumo ao dia do jogo',
    body: `O duelo contra ${opp} é ${countdown(days)}. Nas próximas rodadas, o “Continuar” lá em cima faz o mesmo.`,
    primary: { kind: 'advance', label: 'Avançar até o jogo' },
    target: 'header_action',
  };
}
