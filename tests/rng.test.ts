import { describe, expect, it } from 'vitest';
import { createRng } from '../src/rng';

describe('rng', () => {
  it('repeats for the same seed and differs for another', () => {
    const take = (seed: number) => {
      const rng = createRng(seed);
      return [rng(), rng(), rng()];
    };
    expect(take(7)).toEqual(take(7));
    expect(take(7)).not.toEqual(take(8));
  });
});
