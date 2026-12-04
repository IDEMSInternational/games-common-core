import { signal } from '@angular/core';

/**
 * True while a slow puzzle is being generated: the puzzle shell then
 * clears the board and shows a spinner (see puzzle-shell).
 */
export const generating = signal(false);

/**
 * Runs `make`, which generates a new puzzle. If `slow`, the board is cleared
 * and the spinner shown first, and `make` waits until they are on screen:
 * generating blocks the page, but the spinner keeps turning, since a CSS
 * transform animation runs apart from the page's own work. Fast puzzles
 * are made at once, as before, so nothing changes for them.
 */
export function generateShowingProgress(slow: boolean, make: () => void): void {
  if (!slow) {
    make();
    return;
  }
  generating.set(true);
  // Two frames: the first paints the spinner, the second starts after it.
  afterFrame(() =>
    afterFrame(() => {
      try {
        make();
      } finally {
        generating.set(false);
      }
    }),
  );
}

function afterFrame(run: () => void): void {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => run());
  else setTimeout(run, 16);
}
