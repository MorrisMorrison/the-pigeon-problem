import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { seconds } from '../src/sim';
import { play, type Style } from './player';

const GAMES = 12;

/** How many of 12 games an unimaginative simulated player may win. Nothing is carried over from earlier levels. */
const EXPECTED = [
  { level: LEVELS[0], mixed: 9, oneSided: 4, idle: 40 },
  { level: LEVELS[1], mixed: 9, oneSided: 0, idle: 30 },
  { level: LEVELS[2], mixed: 9, oneSided: 0, idle: 30 },
];

describe.each(EXPECTED)('$level.name', ({ level, mixed, oneSided, idle }) => {
  const games = (style: Style) => Array.from({ length: GAMES }, (_, i) => play(level, i + 1, style));
  const wins = (style: Style): number => games(style).filter((s) => s.outcome === 'won').length;

  it('is usually won by investing in furniture and defending it', () => {
    expect(wins({ furniture: 0.5, claps: true })).toBeGreaterThanOrEqual(mixed);
    expect(wins({ furniture: 0.65, claps: true })).toBeGreaterThanOrEqual(mixed);
  });

  it('is rarely or never won with only furniture or only defences', () => {
    expect(wins({ furniture: 2, claps: true })).toBeLessThanOrEqual(oneSided);
    expect(wins({ furniture: 0, claps: true })).toBeLessThanOrEqual(oneSided);
  });

  it('gives a player who does nothing some time to understand', () => {
    for (const s of games({ furniture: 0, claps: false, builds: false })) expect(seconds(s)).toBeGreaterThan(idle);
  });
});
