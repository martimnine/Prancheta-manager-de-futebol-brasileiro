import type { AppPhase } from '../game/types';

export type OverlayKind = 'dialog' | 'stage' | 'presentation';

export type BackAction =
  | 'ignore'
  | 'close-overlay'
  | 'wizard-back'
  | 'exit-app'
  | 'previous-screen'
  | 'pause';

export interface BackContext {
  phase: AppPhase;
  hasOverlay: boolean;
  busy: boolean;
  canGoBack: boolean;
  liveMatch: boolean;
}

export function resolveBackAction(ctx: BackContext): BackAction {
  if (ctx.busy) return 'ignore';
  if (ctx.hasOverlay) return 'close-overlay';
  if (ctx.phase === 'title') return 'exit-app';
  if (ctx.phase !== 'playing') return 'wizard-back';
  if (ctx.liveMatch || !ctx.canGoBack) return 'pause';
  return 'previous-screen';
}

export function previousWizardPhase(phase: AppPhase): AppPhase {
  switch (phase) {
    case 'new_game_career_type':
      return 'title';
    case 'new_game_country':
      return 'new_game_career_type';
    case 'new_game_league':
      return 'new_game_country';
    case 'new_game_club':
      return 'new_game_league';
    case 'new_game_coach':
      return 'new_game_club';
    case 'new_game_summary':
      return 'new_game_coach';
    default:
      return phase;
  }
}

export interface OverlayCandidate<T> {
  node: T;
  zIndex: number;
  order: number;
}

export function pickTopOverlay<T>(candidates: OverlayCandidate<T>[]): T | null {
  let top: OverlayCandidate<T> | null = null;
  for (const candidate of candidates) {
    if (!top || candidate.zIndex > top.zIndex || (candidate.zIndex === top.zIndex && candidate.order > top.order)) {
      top = candidate;
    }
  }
  return top?.node ?? null;
}

/** Só aceita rótulos de dispensa; "Fechar Empréstimo" e afins ficam de fora. */
export function isDismissLabel(ariaLabel: string | null, text: string): boolean {
  if (ariaLabel) return /^(fechar|cancelar|voltar)\b/i.test(ariaLabel.trim());
  return /^(fechar|cancelar|voltar|pular)$/i.test(text.trim());
}

const OVERLAY_SELECTOR = '[role="dialog"], [role="alertdialog"], [data-back-overlay]';

function isVisible(el: HTMLElement): boolean {
  return el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
}

function effectiveZIndex(el: HTMLElement): number {
  let z = 0;
  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    const value = Number.parseInt(getComputedStyle(node).zIndex, 10);
    if (Number.isFinite(value) && value > z) z = value;
  }
  return z;
}

export function findTopOverlay(root: ParentNode = document): HTMLElement | null {
  const candidates = [...root.querySelectorAll<HTMLElement>(OVERLAY_SELECTOR)]
    .filter((el) => isVisible(el))
    // Painéis marcados só contam enquanto estiverem sobrepostos (ex.: ficha no celular).
    .filter((el) => !el.hasAttribute('data-back-overlay') || getComputedStyle(el).position === 'fixed')
    .map((node, order) => ({ node, zIndex: effectiveZIndex(node), order }));
  return pickTopOverlay(candidates);
}

export function overlayKind(el: HTMLElement): OverlayKind {
  const kind = el.closest<HTMLElement>('[data-back-kind]')?.dataset.backKind;
  return kind === 'stage' || kind === 'presentation' ? kind : 'dialog';
}

export function dismissOverlay(el: HTMLElement): boolean {
  const buttons = [...el.querySelectorAll<HTMLButtonElement>('button')].filter(
    (button) => !button.disabled && isVisible(button) && button.closest(OVERLAY_SELECTOR) === el
  );
  const target =
    buttons.find((button) => button.hasAttribute('data-back-close')) ??
    buttons.find((button) => button.hasAttribute('aria-label') && isDismissLabel(button.getAttribute('aria-label'), '')) ??
    buttons.find((button) => isDismissLabel(null, button.textContent ?? ''));
  target?.click();
  return Boolean(target);
}
