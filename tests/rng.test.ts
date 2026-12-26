import { describe, expect, it } from 'vitest';
import { createRng, nextSeed, pickWeighted } from '../src/rng';

describe('rng', () => {
  it('repeats for the same seed and differs for another', () => {
    const take = (seed: number) => {
      const rng = createRng(seed);
      return [rng(), rng(), rng()];
    };
    expect(take(7)).toEqual(take(7));
    expect(take(7)).not.toEqual(take(8));
  });
  it('gives a new whole-number seed', () => {
    expect(Number.isInteger(nextSeed(7))).toBe(true);
    expect(nextSeed(7)).not.toBe(7);
  });
});

describe('pickWeighted', () => {
  it('never picks a weight of 0', () => {
    const rng = createRng(1);
    for (let i = 0; i < 500; i++) expect(pickWeighted(rng, [0, 1, 0])).toBe(1);
  });
  it('picks in proportion to weight', () => {
    const rng = createRng(1);
    const hits = [0, 0];
    for (let i = 0; i < 4000; i++) hits[pickWeighted(rng, [1, 3])]++;
    expect(hits[1] / 4000).toBeGreaterThan(0.7);
    expect(hits[1] / 4000).toBeLessThan(0.8);
  });
  it('returns -1 when nothing can be picked', () => {
    expect(pickWeighted(createRng(1), [0, 0])).toBe(-1);
  });
});
