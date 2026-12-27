import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { seconds } from '../src/sim';
import { BEGINNER, ORDINARY, play, playAs, type Style } from './player';

const GAMES = 12;

/**
 * How many of 12 games simulated players win. The first level forgives a
 * beginner everything except doing nothing. Later ones expect an ordinary
 * person who balances. Nothing is carried over from earlier levels.
 */
const EXPECTED = [
  { level: LEVELS[0], person: BEGINNER, people: 11, oneSided: 12, idle: 40 },
  { level: LEVELS[1], person: ORDINARY, people: 8, oneSided: 0, idle: 30 },
  { level: LEVELS[2], person: ORDINARY, people: 8, oneSided: 0, idle: 30 },
];

describe.each(EXPECTED)('$level.name', ({ level, person, people, oneSided, idle }) => {
  const games = (style: Style) => Array.from({ length: GAMES }, (_, i) => play(level, i + 1, style));
  const wins = (style: Style): number => games(style).filter((s) => s.outcome === 'won').length;

  it('is usually won by investing in furniture and defending it', () => {
    expect(wins({ furniture: 0.5, claps: true })).toBeGreaterThanOrEqual(9);
    expect(wins({ furniture: 0.65, claps: true })).toBeGreaterThanOrEqual(9);
  });

  it('can be won at the speed of a person', () => {
    const won = Array.from({ length: GAMES }, (_, i) => playAs(person, level, i + 1)).filter((s) => s.outcome === 'won');
    expect(won.length).toBeGreaterThanOrEqual(people);
  });

  it('is never won by clapping alone', () => {
    expect(wins({ furniture: 0, claps: true, builds: false })).toBe(0);
  });

  it('does not reward only furniture or only defences, except in the first level', () => {
    expect(wins({ furniture: 2, claps: true })).toBeLessThanOrEqual(oneSided);
    expect(wins({ furniture: 0, claps: true })).toBeLessThanOrEqual(oneSided);
  });

  it('gives a player who does nothing some time to understand', () => {
    for (const s of games({ furniture: 0, claps: false, builds: false })) expect(seconds(s)).toBeGreaterThan(idle);
  });
});
