import { HYPOTHESIS_AT, possibilityPlaces } from './board-notes';

describe('possibilityPlaces', () => {
  const at = (numbers: number[], max: number) =>
    possibilityPlaces(numbers, max).map(({ n, x, y }) => [n, +x.toFixed(3), +y.toFixed(3)]);

  it('gives up to 5 numbers one centred row in the top band', () => {
    const places = at([1, 2, 3, 4], 4);
    expect(places.map((p) => p[2])).toEqual([0.16, 0.16, 0.16, 0.16]);
    expect(places[0][1] + places[3][1]).toBeCloseTo(1);
    expect(places.every((p) => p[2] < HYPOTHESIS_AT.y - 0.3)).toBe(true);
  });

  it('keeps each number in its own place, whichever others are there', () => {
    expect(at([3], 5)).toEqual(at([1, 2, 3, 4, 5], 5).filter((p) => p[0] === 3));
    expect(at([2, 4], 4)).toEqual(at([1, 2, 3, 4], 4).filter((p) => p[0] === 2 || p[0] === 4));
  });

  it('puts more than 5 in two rows, the shorter last', () => {
    const places = at([1, 2, 3, 4, 5, 6, 7, 8, 9], 9);
    expect(places.filter((p) => p[2] === 0.16).map((p) => p[0])).toEqual([1, 2, 3, 4, 5]);
    expect(places.filter((p) => p[2] > 0.16).map((p) => p[0])).toEqual([6, 7, 8, 9]);
    expect(at([3, 4], 6).map((p) => p[2])).toEqual([0.16, 0.37]); // 1–3 above 4–6
  });

  it('keeps every number inside the square, above the hypothesis', () => {
    for (let max = 1; max <= 9; max++) {
      const all = Array.from({ length: max }, (_, i) => i + 1);
      for (const { x, y } of possibilityPlaces(all, max)) {
        expect(x).toBeGreaterThan(0.08);
        expect(x).toBeLessThan(0.92);
        expect(y).toBeLessThan(HYPOTHESIS_AT.y - 0.25);
      }
    }
  });
});
