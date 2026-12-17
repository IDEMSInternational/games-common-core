/**
 * The two ways a player works a puzzle out on the board, for the games
 * that offer them (shown by the shared `puzzle-thinking` switches):
 *
 * - **Thinking**: a hypothesis. What the player enters while thinking is
 *   marked tentative (one flag per square) but counts like any other
 *   entry, for the rules, "Show mistakes" and solving, so that following
 *   the idea through can lead to a contradiction. Keep makes the
 *   tentative entries ordinary ones; Discard takes them out.
 * - **Possibilities**: small numbers in a square, what it could still
 *   be (bit n set for number n), several to a square. Keep and Discard
 *   never touch them.
 *
 * The helpers change the arrays they are given: a game's `applyMove`
 * passes its copies.
 */

/** Whether any entry is tentative (part of a hypothesis). */
export function hasThoughts(tentative: ArrayLike<number>): boolean {
  for (let i = 0; i < tentative.length; i++) if (tentative[i]) return true;
  return false;
}

/** Keep: every tentative entry becomes an ordinary one. False if there were none. */
export function keepThoughts(tentative: Uint8Array): boolean {
  if (!hasThoughts(tentative)) return false;
  tentative.fill(0);
  return true;
}

/**
 * Discard: every tentative entry is taken out, its square set back to
 * `empty`. False if there were none.
 */
export function discardThoughts(
  entries: { [i: number]: number; readonly length: number },
  tentative: Uint8Array,
  empty: number,
): boolean {
  if (!hasThoughts(tentative)) return false;
  tentative.forEach((t, i) => {
    if (t) entries[i] = empty;
  });
  tentative.fill(0);
  return true;
}

/** A square's possibilities with number `n` put in, or taken out if it was there. */
export function togglePossibility(bits: number, n: number): number {
  return bits ^ (1 << n);
}

/** The numbers in a square's possibilities, smallest first. */
export function possibilitiesOf(bits: number): number[] {
  const numbers: number[] = [];
  for (let n = 0; bits >> n; n++) if ((bits >> n) & 1) numbers.push(n);
  return numbers;
}
