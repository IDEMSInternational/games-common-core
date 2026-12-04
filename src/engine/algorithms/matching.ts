import { RandomState } from '../random/random-state';
import { shuffle } from '../random/shuffle';

/** A maximum matching between two sets of vertices, "left" and "right". */
export interface Matching {
  /** How many pairs the matching has. */
  readonly count: number;
  /** For each left vertex, the right vertex it is paired with, or -1. */
  readonly left: Int32Array;
  /** For each right vertex, the left vertex it is paired with, or -1. */
  readonly right: Int32Array;
  /**
   * A proof that no bigger matching exists (as matching_witness in the
   * original): one flag per left vertex, then one per right vertex. The
   * left vertices flagged false plus the right vertices flagged true
   * cover every edge, and there are as many of them as pairs.
   */
  readonly witness: boolean[];
}

/**
 * Finds a maximum matching in a bipartite graph (Hopcroft–Karp), ported
 * exactly from matching.c in Simon Tatham's Portable Puzzle Collection.
 * `adjacency[l]` lists the right vertices joined to left vertex `l`.
 *
 * With `random`, the matching is chosen at random among the maximum ones,
 * drawing random numbers in the original's order (so seeds give the same
 * puzzles); as in the original, this reorders the adjacency lists in place.
 */
export function maximumMatching(
  leftCount: number,
  rightCount: number,
  adjacency: number[][],
  random: RandomState | null = null,
): Matching {
  const nl = leftCount;
  const nr = rightCount;
  const nmin = Math.min(nl, nr);
  const LtoR = new Int32Array(nl).fill(-1);
  const RtoL = new Int32Array(nr).fill(-1);
  const Llayer = new Int32Array(nl);
  const Rlayer = new Int32Array(nr);
  const Lqueue = new Int32Array(nl);
  const Rqueue = new Int32Array(nr);
  const augpath = new Int32Array(2 * nmin);
  const dfsstate = new Int32Array(nmin + 1);
  const Lorder: number[] = new Array<number>(nl);

  search: while (true) {
    // Breadth-first search from the unpaired left vertices, crossing to the
    // right by edges outside the matching and back by edges in it, giving
    // each vertex reached a layer number.
    Llayer.fill(-1);
    Rlayer.fill(-1);
    let Lqs = 0;
    for (let L = 0; L < nl; L++) {
      if (LtoR[L] === -1) {
        Llayer[L] = 0;
        Lqueue[Lqs++] = L;
      }
    }

    let layer = 0;
    while (true) {
      let foundFreeR = false;
      let Rqs = 0;
      for (let i = 0; i < Lqs; i++) {
        const L = Lqueue[i];
        const adj = adjacency[L];
        for (let j = 0; j < adj.length; j++) {
          const R = adj[j];
          if (R !== LtoR[L] && Rlayer[R] === -1) {
            Rlayer[R] = layer + 1;
            Rqueue[Rqs++] = R;
            if (RtoL[R] === -1) foundFreeR = true;
          }
        }
      }
      layer++;
      if (foundFreeR) break;
      if (Rqs === 0) break search;

      Lqs = 0;
      for (let j = 0; j < Rqs; j++) {
        const L = RtoL[Rqueue[j]];
        if (L !== -1 && Llayer[L] === -1) {
          Llayer[L] = layer + 1;
          Lqueue[Lqs++] = L;
        }
      }
      layer++;
      if (Lqs === 0) break search;
    }

    const targetLayer = layer;

    // Only unpaired vertices in the target layer end an augmenting path.
    for (let R = 0; R < nr; R++) {
      if (Rlayer[R] === targetLayer && RtoL[R] !== -1) Rlayer[R] = -1;
    }

    for (let L = 0; L < nl; L++) Lorder[L] = L;
    if (random) shuffle(Lorder, random);

    // Depth-first search through the layers for vertex-disjoint augmenting
    // paths, augmenting the matching along each one found.
    dfsstate[0] = 0;
    let i = 0;
    while (true) {
      let L: number;
      if (i === 0) {
        if (dfsstate[0] === nl) break;
        L = Lorder[dfsstate[0]++];
        if (Llayer[L] !== 0) continue;
      } else {
        const prev = augpath[2 * i - 2];
        const adj = adjacency[prev];
        const j = dfsstate[i]++;
        if (j === adj.length) {
          i--;
          continue;
        }
        if (random && adj.length - j > 1) {
          const which = j + random.upto(adj.length - j);
          const tmp = adj[which];
          adj[which] = adj[j];
          adj[j] = tmp;
        }
        const R = adj[j];
        if (Rlayer[R] !== 2 * i - 1) continue;
        augpath[2 * i - 1] = R;
        Rlayer[R] = -1;

        if (2 * i - 1 === targetLayer) {
          for (let k = 0; k < 2 * i; k += 2) {
            LtoR[augpath[k]] = augpath[k + 1];
            RtoL[augpath[k + 1]] = augpath[k];
          }
          i = 0;
          continue;
        }

        L = RtoL[R];
        if (Llayer[L] !== 2 * i) continue;
      }
      augpath[2 * i] = L;
      Llayer[L] = -1;
      i++;
      dfsstate[i] = 0;
    }
  }

  let count = 0;
  for (let L = 0; L < nl; L++) if (LtoR[L] !== -1) count++;
  const witness: boolean[] = [];
  for (let L = 0; L < nl; L++) witness.push(Llayer[L] === -1);
  for (let R = 0; R < nr; R++) witness.push(Rlayer[R] === -1);
  return { count, left: LtoR, right: RtoL, witness };
}
