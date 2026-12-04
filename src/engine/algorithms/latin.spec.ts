import { RandomState } from '../random/random-state';
import {
  LATIN_AMBIGUOUS,
  LATIN_IMPOSSIBLE,
  LATIN_UNFINISHED,
  LatinSolver,
  latinCheckFails,
  latinGenerate,
  latinGenerateRect,
  latinSolve,
} from './latin';
import { maximumMatching } from './matching';
import reference from './testing/latin-reference.json';

/*
 * Results recorded from the original C latin.c and matching.c
 * (tools/c-reference/generate-fixtures.sh), which the ports must
 * reproduce exactly: the games' puzzles depend on it.
 */

const digits = (grid: Uint8Array): string => Array.from(grid).join('');
const grid = (text: string): Uint8Array => Uint8Array.from(text, Number);

/** The levels the reference used: simple 0, set 0 1, set 1 2, forcing 3, recursive 4. */
const LEVELS = { simple: 0, set0: 1, set1: 2, forcing: 3, recursive: 4 };
const NO_RULES = { userSolvers: [null, null, null, null, null], context: null };

describe('latinGenerate', () => {
  it.each(reference.squares)('makes the original square of side $o for seed $seed', (entry) => {
    const square = latinGenerate(entry.o, new RandomState(entry.seed));
    expect(digits(square)).toBe(entry.square);
    expect(latinCheckFails(square, entry.o)).toBe(false);
  });
});

describe('latinSolve', () => {
  it.each(reference.solves)('solves puzzle $puzzle as the original', (entry) => {
    entry.results.forEach((result, maxdiff) => {
      const solved = grid(entry.puzzle);
      expect(latinSolve(solved, entry.o, maxdiff, LEVELS, NO_RULES)).toBe(result);
      expect(digits(solved)).toBe(entry.grids[maxdiff]);
    });
  });

  it('uses every rule level in the recorded puzzles', () => {
    const results = new Set(reference.solves.flatMap((entry) => entry.results));
    for (const level of [0, 1, 2, 3, LATIN_AMBIGUOUS, LATIN_UNFINISHED]) {
      expect(results).toContain(level);
    }
  });

  it('finds a grid that already breaks the rules impossible', () => {
    expect(latinSolve(grid('1100'), 2, 4, LEVELS, NO_RULES)).toBe(LATIN_IMPOSSIBLE);
    expect(LatinSolver.create(grid('1100'), 2)).toBeNull();
  });

  it('calls a game rule and its final check with the context', () => {
    const calls: string[] = [];
    const rules = {
      userSolvers: [(_: LatinSolver, context: string) => (calls.push(context), 0)],
      valid: (solver: LatinSolver) => solver.grid[0] === 2,
      context: 'ctx',
    };
    // 2×2 with the top left given: one solution, which the check accepts or not.
    expect(latinSolve(grid('2000'), 2, 0, LEVELS, rules)).toBe(0);
    expect(calls[0]).toBe('ctx');
    expect(latinSolve(grid('1000'), 2, 0, LEVELS, rules)).toBe(LATIN_IMPOSSIBLE);
  });
});

describe('maximumMatching', () => {
  it.each(reference.matchings)(
    'matches the original on a $nl × $nr graph for seed $seed',
    (entry) => {
      const random = new RandomState(entry.seed);
      const adjacency: number[][] = [];
      for (let l = 0; l < entry.nl; l++) {
        const adj: number[] = [];
        for (let r = 0; r < entry.nr; r++) if (random.upto(3) !== 0) adj.push(r);
        adjacency.push(adj);
      }

      const plain = maximumMatching(entry.nl, entry.nr, adjacency);
      expect(plain.count).toBe(entry.count);
      expect(Array.from(plain.left)).toEqual(entry.left);
      expect(plain.witness).toEqual(entry.witness);

      const randomised = maximumMatching(entry.nl, entry.nr, adjacency, random);
      expect(randomised.count).toBe(entry.randomCount);
      expect(Array.from(randomised.left)).toEqual(entry.randomLeft);
    },
  );
});

describe('latinGenerateRect', () => {
  it('takes the top left of a square of the larger side', () => {
    const rect = latinGenerateRect(3, 5, new RandomState('rect'));
    const square = latinGenerate(5, new RandomState('rect'));
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 3; x++) expect(rect[y * 3 + x]).toBe(square[y * 5 + x]);
    }
  });
});

describe('latinCheckFails', () => {
  it('spots a grid without each number the right number of times', () => {
    expect(latinCheckFails(grid('1221'), 2)).toBe(false);
    expect(latinCheckFails(grid('1121'), 2)).toBe(true);
  });
});
