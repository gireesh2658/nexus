import type { Transition } from 'framer-motion';

/** Duration constants aligned pixel-for-pixel with tokens.css */
export const MOTION_DURATIONS = {
  instant: 0.09,   // 90ms
  fast: 0.16,      // 160ms
  base: 0.24,      // 240ms
  slow: 0.4,       // 400ms
  exitFast: 0.112, // 112ms (0.7 * 160ms)
  exitBase: 0.168, // 168ms (0.7 * 240ms)
} as const;

export const MOTION_EASINGS = {
  standard: [0.2, 0, 0, 1] as [number, number, number, number],
  decel: [0.05, 0.7, 0.1, 1] as [number, number, number, number],
  accel: [0.3, 0, 0.8, 0.15] as [number, number, number, number],
};

export const MOTION_SPRINGS: Record<'snappy' | 'soft', Transition> = {
  snappy: { type: 'spring', stiffness: 420, damping: 34, mass: 1 },
  soft: { type: 'spring', stiffness: 180, damping: 24, mass: 1 },
};

/** View Transitions API helper with clean synchronous fallback */
export const withViewTransition = (fn: () => void) => {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => unknown;
  };
  if (typeof doc.startViewTransition === 'function') {
    doc.startViewTransition(fn);
  } else {
    fn();
  }
};
