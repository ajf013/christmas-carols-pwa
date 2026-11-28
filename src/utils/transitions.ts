import { flushSync } from 'react-dom';

export type TransitionDirection = 'forward' | 'back' | 'none';

/**
 * Barba-inspired fluid transition wrapper using the native View Transitions API
 * with directional edge hints and graceful reduced-motion fallback.
 */
export function runViewTransition(
  updateState: () => void,
  direction: TransitionDirection = 'none'
): void {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> };
  };

  if (!prefersReduced && typeof doc.startViewTransition === 'function') {
    const root = document.documentElement;
    root.dataset.vtDir = direction;
    const transition = doc.startViewTransition(() => {
      flushSync(() => {
        updateState();
      });
    });
    transition.finished.finally(() => {
      delete root.dataset.vtDir;
    });
  } else {
    updateState();
  }
}
