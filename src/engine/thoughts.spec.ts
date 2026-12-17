import {
  discardThoughts,
  hasThoughts,
  keepThoughts,
  possibilitiesOf,
  togglePossibility,
} from './thoughts';

describe('thoughts', () => {
  it('knows whether there is a hypothesis', () => {
    expect(hasThoughts(new Uint8Array(4))).toBe(false);
    expect(hasThoughts(Uint8Array.of(0, 0, 1, 0))).toBe(true);
  });

  it('keeps a hypothesis: its entries stay, no longer tentative', () => {
    const entries = Uint8Array.of(2, 3, 0, 1);
    const tentative = Uint8Array.of(0, 1, 0, 1);
    expect(keepThoughts(tentative)).toBe(true);
    expect([...entries]).toEqual([2, 3, 0, 1]);
    expect([...tentative]).toEqual([0, 0, 0, 0]);
    expect(keepThoughts(tentative)).toBe(false);
  });

  it('discards a hypothesis: its entries go back to empty', () => {
    const entries = Int8Array.of(1, -1, 0, 1);
    const tentative = Uint8Array.of(0, 1, 0, 1);
    expect(discardThoughts(entries, tentative, 0)).toBe(true);
    expect([...entries]).toEqual([1, 0, 0, 0]);
    expect([...tentative]).toEqual([0, 0, 0, 0]);
    expect(discardThoughts(entries, tentative, 0)).toBe(false);
  });

  it('puts possibilities in and takes them out, listed smallest first', () => {
    let bits = 0;
    bits = togglePossibility(bits, 4);
    bits = togglePossibility(bits, 1);
    bits = togglePossibility(bits, 9);
    expect(possibilitiesOf(bits)).toEqual([1, 4, 9]);
    bits = togglePossibility(bits, 4);
    expect(possibilitiesOf(bits)).toEqual([1, 9]);
    expect(possibilitiesOf(0)).toEqual([]);
  });
});
