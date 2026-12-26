export type Rng = () => number;

/** mulberry32: small, fast, and identical for the same seed everywhere. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function nextSeed(seed: number): number {
  return Math.floor(createRng(seed)() * 4294967296);
}

/** Index picked at random in proportion to its weight, or -1 if every weight is 0. */
export function pickWeighted(rng: Rng, weights: number[]): number {
  const total = weights.reduce((sum, w) => sum + w, 0);
  if (total <= 0) return -1;
  let roll = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i];
    if (weights[i] > 0 && roll < 0) return i;
  }
  return weights.findLastIndex((w) => w > 0);
}
