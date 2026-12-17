/**
 * Where a square's small numbers go, in a 1 × 1 square (engine/thoughts.ts
 * says what they are): possibilities in a band at the top, each number in
 * its own place, and a hypothesis entry centred below them. Both are drawn
 * alike, told apart by size: `.board-possibility` and `.board-hypothesis`
 * in theme.scss.
 */

/** A possibility's size, as a part of the square (the font size in theme.scss). */
const POSSIBILITY = 0.2;
/** The most possibilities to a row. */
const PER_ROW = 5;

/** Where a hypothesis entry goes in its square: its centre. */
export const HYPOTHESIS_AT = { x: 0.5, y: 0.74 } as const;

/** A possibility to draw: its number, and its centre in the square. */
export interface PlacedNumber {
  readonly n: number;
  readonly x: number;
  readonly y: number;
}

/**
 * Where each of `numbers` (1..max) goes in the top band. Every number has
 * a fixed place, whichever others are there, so a missing one leaves a
 * gap: one centred row up to 5 numbers (max ≤ 5), else two, the shorter
 * last (9 as 1–5 above 6–9).
 */
export function possibilityPlaces(numbers: readonly number[], max: number): PlacedNumber[] {
  const rows = Math.ceil(max / PER_ROW);
  const perRow = Math.ceil(max / rows);
  const step = POSSIBILITY * 0.95;
  const top = 0.05 + POSSIBILITY * 0.55;
  return numbers.map((n) => {
    const i = n - 1;
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, max - row * perRow);
    return {
      n,
      x: 0.5 + ((i % perRow) - (inRow - 1) / 2) * step,
      y: top + row * POSSIBILITY * 1.05,
    };
  });
}
