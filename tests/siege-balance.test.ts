import { expect, it } from 'vitest';
import { seconds } from '../src/siege/sim';
import { play, type Style } from './siege-player';

const games = (style: Style) => Array.from({ length: 8 }, (_, i) => play(i + 1, style));
const wins = (style: Style): number => games(style).filter((s) => s.outcome === 'won').length;

it('cannot be won without furniture, or with nothing but furniture', () => {
  expect(wins({ furniture: 0, claps: true })).toBe(0);
  expect(wins({ furniture: 2, claps: true })).toBe(0);
});

it('can usually be won by investing in furniture and defending it', () => {
  expect(wins({ furniture: 0.65, claps: true })).toBeGreaterThanOrEqual(5);
});

it('leaves a newcomer who does nothing at least half a minute', () => {
  for (const s of games({ furniture: 0, claps: false, builds: false })) expect(seconds(s)).toBeGreaterThan(30);
});
