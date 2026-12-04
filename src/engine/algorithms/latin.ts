import { RandomState } from '../random/random-state';
import { shuffle } from '../random/shuffle';
import { maximumMatching } from './matching';

/*
 * Latin squares: grids of side o where each number 1..o appears once in
 * every row and every column. Ported exactly from latin.c in Simon
 * Tatham's Portable Puzzle Collection, shared by the games built on them
 * (Towers, Keen, Unequal, Singles). A grid is a Uint8Array of o × o
 * numbers, row by row, with 0 for an empty square.
 */

/** Solver results beyond the games' own difficulty numbers (as latin.h). */
export const LATIN_IMPOSSIBLE = 10;
export const LATIN_AMBIGUOUS = 11;
export const LATIN_UNFINISHED = 12;

/**
 * The state of a solve, which a game's own rules read and change: which
 * numbers are still possible where, and the numbers placed so far.
 */
export class LatinSolver {
  /** Possibilities: cube[cubePos(x, y, n)] is 1 while n may go at (x, y). */
  readonly cube: Uint8Array;
  /** Row-done flags: row[y * o + n - 1] once n is placed in row y. */
  readonly row: Uint8Array;
  /** Column-done flags: col[x * o + n - 1] once n is placed in column x. */
  readonly col: Uint8Array;

  /** The side of the square. */
  readonly o: number;
  /** The grid being solved; the solve writes straight into it. */
  readonly grid: Uint8Array;

  private constructor(o: number, grid: Uint8Array) {
    this.o = o;
    this.grid = grid;
    this.cube = new Uint8Array(o * o * o).fill(1);
    this.row = new Uint8Array(o * o);
    this.col = new Uint8Array(o * o);
  }

  /**
   * A solver for `grid` (latin_solver_alloc), with its numbers placed; or
   * null if they already break the rules.
   */
  static create(grid: Uint8Array, o: number): LatinSolver | null {
    const solver = new LatinSolver(o, grid);
    for (let x = 0; x < o; x++) {
      for (let y = 0; y < o; y++) {
        const n = grid[y * o + x];
        if (n) {
          if (solver.cube[solver.cubePos(x, y, n)]) solver.place(x, y, n);
          else return null;
        }
      }
    }
    return solver;
  }

  /** Where "n may go at (x, y)" is kept in the cube. */
  cubePos(x: number, y: number, n: number): number {
    return (x * this.o + y) * this.o + n - 1;
  }

  /** Whether n may still go at (x, y). */
  possible(x: number, y: number, n: number): boolean {
    return this.cube[this.cubePos(x, y, n)] !== 0;
  }

  /** Places n at (x, y), ruling it out elsewhere in its row and column. */
  place(x: number, y: number, n: number): void {
    const o = this.o;
    for (let i = 1; i <= o; i++) if (i !== n) this.cube[this.cubePos(x, y, i)] = 0;
    for (let i = 0; i < o; i++) if (i !== y) this.cube[this.cubePos(x, i, n)] = 0;
    for (let i = 0; i < o; i++) if (i !== x) this.cube[this.cubePos(i, y, n)] = 0;
    this.grid[y * o + x] = n;
    this.row[y * o + n - 1] = 1;
    this.col[x * o + n - 1] = 1;
  }

  /**
   * Positional elimination along o cube cells from `start` by `step`: if
   * only one is still possible, places it. Returns +1 for progress, -1
   * for a contradiction (none possible), else 0.
   */
  elim(start: number, step: number): number {
    const o = this.o;
    let m = 0;
    let fpos = -1;
    for (let i = 0; i < o; i++) {
      if (this.cube[start + i * step]) {
        fpos = start + i * step;
        m++;
      }
    }
    if (m === 1) {
      const n = 1 + (fpos % o);
      let y = Math.floor(fpos / o);
      const x = Math.floor(y / o);
      y %= o;
      if (!this.grid[y * o + x]) {
        this.place(x, y, n);
        return 1;
      }
    } else if (m === 0) {
      return -1;
    }
    return 0;
  }

  /**
   * Set elimination on the o × o slice of the cube at `start` (rows by
   * `step1`, columns by `step2`): finds k rows whose possibilities lie in
   * the same k columns, and rules those columns out of the other rows.
   * Returns +1 for progress, -1 for a contradiction, else 0.
   */
  set(scratch: LatinScratch, start: number, step1: number, step2: number): number {
    const o = this.o;
    const { grid, rowidx, colidx, set } = scratch;

    // Drop rows with a single possibility, and the columns they use.
    rowidx.fill(1, 0, o);
    colidx.fill(1, 0, o);
    for (let i = 0; i < o; i++) {
      let count = 0;
      let first = -1;
      for (let j = 0; j < o; j++) {
        if (this.cube[start + i * step1 + j * step2]) {
          first = j;
          count++;
        }
      }
      if (count === 0) return -1;
      if (count === 1) rowidx[i] = colidx[first] = 0;
    }

    let n = 0;
    for (let i = 0; i < o; i++) if (rowidx[i]) rowidx[n++] = i;
    let m = 0;
    for (let i = 0; i < o; i++) if (colidx[i]) colidx[m++] = i;

    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        grid[i * o + j] = this.cube[start + rowidx[i] * step1 + colidx[j] * step2];
      }
    }

    // Try every set of columns, in the original's (binary counting) order.
    set.fill(0, 0, n);
    let count = 0;
    while (true) {
      if (count > 1 && count < n - 1) {
        let rows = 0;
        for (let i = 0; i < n; i++) {
          if (this.avoidsSet(grid, set, i, n)) rows++;
        }
        if (rows > n - count) return -1;
        if (rows >= n - count) {
          let progress = false;
          for (let i = 0; i < n; i++) {
            if (!this.avoidsSet(grid, set, i, n)) {
              for (let j = 0; j < n; j++) {
                if (!set[j] && grid[i * o + j]) {
                  progress = true;
                  this.cube[start + rowidx[i] * step1 + colidx[j] * step2] = 0;
                }
              }
            }
          }
          if (progress) return 1;
        }
      }

      let i = n;
      while (i > 0 && set[i - 1]) {
        set[--i] = 0;
        count--;
      }
      if (i > 0) {
        set[--i] = 1;
        count++;
      } else {
        break;
      }
    }
    return 0;
  }

  /** Whether row i of the set-elimination matrix has nothing in the set's columns. */
  private avoidsSet(grid: Uint8Array, set: Uint8Array, i: number, n: number): boolean {
    for (let j = 0; j < n; j++) if (set[j] && grid[i * this.o + j]) return false;
    return true;
  }

  /**
   * Forcing chains: a chain of squares with two possibilities each, where
   * ruling a number out at one end forces it at the other; a square in
   * line with both ends can't have it. Returns +1 for progress, else 0.
   */
  forcing(scratch: LatinScratch): number {
    const o = this.o;
    const { bfsqueue, neighbours } = scratch;
    const number = scratch.grid;

    for (let y = 0; y < o; y++) {
      for (let x = 0; x < o; x++) {
        let count = 0;
        let t = 0;
        for (let n = 1; n <= o; n++) {
          if (this.possible(x, y, n)) {
            count++;
            t += n;
          }
        }
        if (count !== 2) continue;

        for (let n = 1; n <= o; n++) {
          if (!this.possible(x, y, n)) continue;
          const orign = n;
          number.fill(o + 1, 0, o * o);
          let head = 0;
          let tail = 0;
          bfsqueue[tail++] = y * o + x;
          number[y * o + x] = t - n;

          while (head < tail) {
            let xx = bfsqueue[head++];
            const yy = Math.floor(xx / o);
            xx %= o;
            const currn = number[yy * o + xx];

            let nneighbours = 0;
            for (let yt = 0; yt < o; yt++) neighbours[nneighbours++] = yt * o + xx;
            for (let xt = 0; xt < o; xt++) neighbours[nneighbours++] = yy * o + xt;

            for (let i = 0; i < nneighbours; i++) {
              const xt = neighbours[i] % o;
              const yt = Math.floor(neighbours[i] / o);
              if (number[yt * o + xt] <= o) continue;
              if (!this.possible(xt, yt, currn)) continue;
              if (xt === xx && yt === yy) continue;

              let cc = 0;
              let tt = 0;
              for (let nn = 1; nn <= o; nn++) {
                if (this.possible(xt, yt, nn)) {
                  cc++;
                  tt += nn;
                }
              }
              if (cc === 2) {
                bfsqueue[tail++] = yt * o + xt;
                number[yt * o + xt] = tt - currn;
              }

              if (currn === orign && (xt === x || yt === y)) {
                this.cube[this.cubePos(xt, yt, orign)] = 0;
                return 1;
              }
            }
          }
        }
      }
    }
    return 0;
  }

  /** Single-candidate rules, by row, by column, then by square. */
  diffSimple(): number {
    const o = this.o;
    for (let y = 0; y < o; y++) {
      for (let n = 1; n <= o; n++) {
        if (!this.row[y * o + n - 1]) {
          const ret = this.elim(this.cubePos(0, y, n), o * o);
          if (ret !== 0) return ret;
        }
      }
    }
    for (let x = 0; x < o; x++) {
      for (let n = 1; n <= o; n++) {
        if (!this.col[x * o + n - 1]) {
          const ret = this.elim(this.cubePos(x, 0, n), o);
          if (ret !== 0) return ret;
        }
      }
    }
    for (let x = 0; x < o; x++) {
      for (let y = 0; y < o; y++) {
        if (!this.grid[y * o + x]) {
          const ret = this.elim(this.cubePos(x, y, 1), 1);
          if (ret !== 0) return ret;
        }
      }
    }
    return 0;
  }

  /**
   * Set elimination in every row and column; `extreme` instead works on
   * one number at a time across rows and columns (harder for a person).
   */
  diffSet(scratch: LatinScratch, extreme: boolean): number {
    const o = this.o;
    if (!extreme) {
      for (let y = 0; y < o; y++) {
        const ret = this.set(scratch, this.cubePos(0, y, 1), o * o, 1);
        if (ret !== 0) return ret;
      }
      for (let x = 0; x < o; x++) {
        const ret = this.set(scratch, this.cubePos(x, 0, 1), o, 1);
        if (ret !== 0) return ret;
      }
    } else {
      for (let n = 1; n <= o; n++) {
        const ret = this.set(scratch, this.cubePos(0, 0, n), o * o, o);
        if (ret !== 0) return ret;
      }
    }
    return 0;
  }
}

/** Working space for set elimination and forcing chains. */
export interface LatinScratch {
  readonly grid: Uint8Array;
  readonly rowidx: Uint8Array;
  readonly colidx: Uint8Array;
  readonly set: Uint8Array;
  readonly neighbours: Int32Array;
  readonly bfsqueue: Int32Array;
}

function newScratch(o: number): LatinScratch {
  return {
    grid: new Uint8Array(o * o),
    rowidx: new Uint8Array(o),
    colidx: new Uint8Array(o),
    set: new Uint8Array(o),
    neighbours: new Int32Array(3 * o),
    bfsqueue: new Int32Array(o * o),
  };
}

/**
 * Which of a game's difficulty numbers (0, 1, 2, ...) unlock each of the
 * shared rules: single candidates, sets in a row or column, sets of one
 * number, forcing chains, and guessing (recursion, the highest).
 */
export interface LatinLevels {
  readonly simple: number;
  readonly set0: number;
  readonly set1: number;
  readonly forcing: number;
  readonly recursive: number;
}

/**
 * A game's own rules for each difficulty number (null for none): each
 * returns +1 for progress, -1 for a contradiction, else 0.
 */
export type LatinUserSolver<C> = ((solver: LatinSolver, context: C) => number) | null;

/** A game's own setup for a solve. */
export interface LatinRules<C> {
  readonly userSolvers: readonly LatinUserSolver<C>[];
  /** Checks a finished grid against the game's own rules (e.g. clues). */
  readonly valid?: (solver: LatinSolver, context: C) => boolean;
  readonly context: C;
  /** A fresh context for each guess, if the game's context changes during a solve. */
  readonly copyContext?: (context: C) => C;
}

/**
 * Solves `grid` (latin_solver) in place using rules up to `maxdiff`,
 * returning the hardest difficulty needed, or LATIN_IMPOSSIBLE,
 * LATIN_AMBIGUOUS (several solutions) or LATIN_UNFINISHED (stuck).
 */
export function latinSolve<C>(
  grid: Uint8Array,
  o: number,
  maxdiff: number,
  levels: LatinLevels,
  rules: LatinRules<C>,
): number {
  const solver = LatinSolver.create(grid, o);
  if (!solver) return LATIN_IMPOSSIBLE;
  return solveTop(solver, maxdiff, levels, rules, rules.context);
}

function solveTop<C>(
  solver: LatinSolver,
  maxdiff: number,
  levels: LatinLevels,
  rules: LatinRules<C>,
  context: C,
): number {
  if (maxdiff > levels.recursive) throw new RangeError('maxdiff above recursive level');
  const scratch = newScratch(solver.o);
  let diff = levels.simple;

  result: {
    deduce: while (true) {
      for (let i = 0; i <= maxdiff; i++) {
        const user = rules.userSolvers[i];
        let ret = user ? user(solver, context) : 0;
        if (ret === 0 && i === levels.simple) ret = solver.diffSimple();
        if (ret === 0 && i === levels.set0) ret = solver.diffSet(scratch, false);
        if (ret === 0 && i === levels.set1) ret = solver.diffSet(scratch, true);
        if (ret === 0 && i === levels.forcing) ret = solver.forcing(scratch);
        if (ret < 0) {
          diff = LATIN_IMPOSSIBLE;
          break result;
        } else if (ret > 0) {
          diff = Math.max(diff, i);
          continue deduce;
        }
      }
      break;
    }

    if (maxdiff === levels.recursive) {
      const nsol = recurse(solver, levels, rules, context);
      if (nsol < 0) diff = LATIN_IMPOSSIBLE;
      else if (nsol === 1) diff = levels.recursive;
      else if (nsol > 1) diff = LATIN_AMBIGUOUS;
    } else if (solver.grid.includes(0)) {
      diff = LATIN_UNFINISHED;
    }
  }

  if (
    diff !== LATIN_IMPOSSIBLE &&
    diff !== LATIN_UNFINISHED &&
    diff !== LATIN_AMBIGUOUS &&
    rules.valid &&
    !rules.valid(solver, context)
  ) {
    diff = LATIN_IMPOSSIBLE;
  }
  return diff;
}

/**
 * Guessing: tries each possibility in one of the most constrained empty
 * squares. Returns 0 if already complete, -1 if no solution, 1 for one,
 * 2 for several (the first one found is kept in the grid).
 */
function recurse<C>(
  solver: LatinSolver,
  levels: LatinLevels,
  rules: LatinRules<C>,
  context: C,
): number {
  const o = solver.o;
  let best = -1;
  let bestcount = o + 1;
  for (let y = 0; y < o; y++) {
    for (let x = 0; x < o; x++) {
      if (!solver.grid[y * o + x]) {
        let count = 0;
        for (let n = 1; n <= o; n++) if (solver.possible(x, y, n)) count++;
        if (count < bestcount) {
          bestcount = count;
          best = y * o + x;
        }
      }
    }
  }
  if (best === -1) return 0;

  const y = Math.floor(best / o);
  const x = best % o;
  const list: number[] = [];
  for (let n = 1; n <= o; n++) if (solver.possible(x, y, n)) list.push(n);
  const ingrid = solver.grid.slice();
  let diff = LATIN_IMPOSSIBLE;

  for (const n of list) {
    const outgrid = ingrid.slice();
    outgrid[y * o + x] = n;
    const subcontext = rules.copyContext ? rules.copyContext(context) : context;
    const subsolver = LatinSolver.create(outgrid, o);
    const ret = subsolver
      ? solveTop(subsolver, levels.recursive, levels, rules, subcontext)
      : LATIN_IMPOSSIBLE;

    if (diff === LATIN_IMPOSSIBLE && ret !== LATIN_IMPOSSIBLE) solver.grid.set(outgrid);

    if (ret === LATIN_AMBIGUOUS) diff = LATIN_AMBIGUOUS;
    else if (ret !== LATIN_IMPOSSIBLE) {
      diff = diff === LATIN_IMPOSSIBLE ? levels.recursive : LATIN_AMBIGUOUS;
    }
    if (diff === LATIN_AMBIGUOUS) break;
  }

  if (diff === LATIN_IMPOSSIBLE) return -1;
  if (diff === LATIN_AMBIGUOUS) return 2;
  return 1;
}

/**
 * A random Latin square of side o (latin_generate): built row by row, in
 * random row order, each row a random perfect matching of columns to the
 * numbers they still lack. Every Latin square can come out.
 */
export function latinGenerate(o: number, random: RandomState): Uint8Array {
  const sq = new Uint8Array(o * o);
  const row: number[] = [];
  for (let i = 0; i < o; i++) row.push(i);
  shuffle(row, random);

  for (let i = 0; i < o; i++) {
    const adjacency: number[][] = [];
    for (let j = 0; j < o; j++) {
      const free = new Array<boolean>(o).fill(true);
      for (let k = 0; k < i; k++) free[sq[row[k] * o + j] - 1] = false;
      const adj: number[] = [];
      for (let k = 0; k < o; k++) if (free[k]) adj.push(k);
      adjacency.push(adj);
    }
    const matching = maximumMatching(o, o, adjacency, random);
    if (matching.count !== o) throw new Error('latin square row could not be completed');
    for (let j = 0; j < o; j++) sq[row[i] * o + j] = matching.left[j] + 1;
  }
  return sq;
}

/** A random w × h Latin rectangle (latin_generate_rect): part of a square of side max(w, h). */
export function latinGenerateRect(w: number, h: number, random: RandomState): Uint8Array {
  const o = Math.max(w, h);
  const latin = latinGenerate(o, random);
  const rect = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) rect[y * w + x] = latin[y * o + x];
  return rect;
}

/**
 * Whether `sq` is NOT a Latin square by latin_check's test: exactly
 * `order` different values, each appearing `order` times.
 */
export function latinCheckFails(sq: Uint8Array, order: number): boolean {
  const counts = new Map<number, number>();
  for (let i = 0; i < order * order; i++) counts.set(sq[i], (counts.get(sq[i]) ?? 0) + 1);
  if (counts.size !== order) return true;
  for (const count of counts.values()) if (count !== order) return true;
  return false;
}
