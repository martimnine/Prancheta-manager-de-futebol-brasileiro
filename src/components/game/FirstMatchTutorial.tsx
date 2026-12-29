import { useEffect, useMemo, useRef } from 'react';
import type { ScreenNavigationIntent } from '../../game/careerGuidance';
import {
  LIVE_SEEN_PATCH,
  SKIP_TUTORIAL_PATCH,
  TUTORIAL_TOTAL_STEPS,
  computeTutorialStep,
  isFirstMatchTutorialActive,
  type TutorialAction,
  type TutorialPatch,
  type TutorialTarget,
} from '../../game/firstMatchTutorial';
import type { GameState, ScreenId } from '../../game/types';
import { releaseTutorialKickoff, useTutorialLiveSnapshot } from '../../hooks/useTutorialLiveMatch';
import './FirstMatchTutorial.css';

interface FirstMatchTutorialProps {
  state: GameState;
  screen: ScreenId;
  advancing: boolean;
  onNavigate: (screen: ScreenId, intent?: ScreenNavigationIntent) => void;
  onAdvanceDay: () => void;
  onAdvanceToMatchday: () => void;
  onProgress: (patch: TutorialPatch) => void;
}

function findButton(scope: string, label: RegExp): HTMLElement | null {
  const buttons = document.querySelectorAll<HTMLElement>(`${scope} button`);
  return Array.from(buttons).find((b) => label.test(b.textContent?.trim() ?? '')) ?? null;
}

function findTarget(target: TutorialTarget): Element | null {
  switch (target) {
    case 'header_action':
      return findButton('header', /^(CONTINUAR|PARTIDA)$/);
    case 'kickoff':
      return findButton('main', /^Acompanhar ao vivo$/);
    case 'second_half':
      return findButton('main', /^Iniciar 2º Tempo$/);
    case 'playback':
      return document.querySelector<HTMLElement>('.live-match-playback');
  }
}

export function FirstMatchTutorial(props: FirstMatchTutorialProps) {
  return isFirstMatchTutorialActive(props.state) ? <ActiveTutorial {...props} /> : null;
}

function ActiveTutorial({
  state,
  screen,
  advancing,
  onNavigate,
  onAdvanceDay,
  onAdvanceToMatchday,
  onProgress,
}: FirstMatchTutorialProps) {
  const live = useTutorialLiveSnapshot();
  const livePhase = screen === 'matchday' ? live.phase : null;
  const step = useMemo(
    () => computeTutorialStep(state, { screen, livePhase }),
    [state, screen, livePhase]
  );
  const cardRef = useRef<HTMLElement>(null);
  const stepId = step?.id;
  const target = step?.target;

  useEffect(() => {
    if (live.releasedByPlayer && !state.onboardingProgress?.tutorialLiveSeen) {
      onProgress(LIVE_SEEN_PATCH);
    }
  }, [live.releasedByPlayer, state.onboardingProgress?.tutorialLiveSeen, onProgress]);

  // A tela da partida rola até o campo em paisagem; traz a dica de volta depois disso.
  useEffect(() => {
    if (!stepId) return;
    const frame = window.requestAnimationFrame(() => {
      cardRef.current?.closest('main')?.scrollTo({ top: 0 });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [stepId, screen]);

  useEffect(() => {
    if (!target || advancing) return;
    let marked: Element[] = [];
    const frame = window.requestAnimationFrame(() => {
      const el = findTarget(target);
      if (!el) return;
      // No desktop o grupo de velocidade usa display: contents e não desenha contorno.
      marked = getComputedStyle(el).display === 'contents' ? Array.from(el.children) : [el];
      marked.forEach((node) => node.setAttribute('data-tutorial-target', ''));
    });
    return () => {
      window.cancelAnimationFrame(frame);
      marked.forEach((node) => node.removeAttribute('data-tutorial-target'));
    };
  }, [target, stepId, screen, advancing]);

  if (!step) return null;

  const run = (action: TutorialAction) => {
    switch (action.kind) {
      case 'navigate':
        onNavigate(action.screen, action.intent);
        break;
      case 'advance':
        onAdvanceToMatchday();
        break;
      case 'advance_day':
        onAdvanceDay();
        break;
      case 'mark':
        onProgress(action.patch);
        break;
      case 'resume_live':
        releaseTutorialKickoff();
        onProgress(action.patch);
        break;
    }
  };

  return (
    <section
      ref={cardRef}
      className="first-match-tutorial"
      aria-label="Tutorial da estreia"
      data-tutorial-step={step.id}
    >
      <span className="first-match-tutorial__count">
        Tutorial · {step.number} de {TUTORIAL_TOTAL_STEPS}
      </span>
      {step.id !== 'fulltime' && (
        <button
          type="button"
          className="first-match-tutorial__skip focus-ring"
          disabled={advancing}
          onClick={() => {
            releaseTutorialKickoff();
            onProgress(SKIP_TUTORIAL_PATCH);
          }}
        >
          Pular tutorial
        </button>
      )}
      <div className="first-match-tutorial__text" aria-live="polite">
        <h2 className="first-match-tutorial__title font-display">{step.title}</h2>
        <p className="first-match-tutorial__body">{step.body}</p>
      </div>
      {(step.primary || step.secondary) && (
        <div className="first-match-tutorial__actions">
          {step.primary && (
            <button
              type="button"
              className="first-match-tutorial__btn btn-action focus-ring"
              disabled={advancing}
              onClick={() => step.primary && run(step.primary)}
            >
              {step.primary.label}
            </button>
          )}
          {step.secondary && (
            <button
              type="button"
              className="first-match-tutorial__btn first-match-tutorial__btn--ghost focus-ring"
              disabled={advancing}
              onClick={() => step.secondary && run(step.secondary)}
            >
              {step.secondary.label}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
