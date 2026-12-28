import { expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { score, summary } from '../src/score';
import { newSiege, place, scrub, sell, step } from '../src/sim';

const value = (s: Parameters<typeof summary>[0], label: string) => summary(s).find((l) => l.label === label)!.value;

it('adds up pigeons, money and cleanliness, and takes points off for everything overrun', () => {
  const s = newSiege(LEVELS[0], 1);
  Object.assign(s, { scared: 100, earned: 400 });
  expect(score(s)).toBe(500 + 400 + 1000);
  s.overruns = 2;
  expect(score(s)).toBe(1800);
  Object.assign(s, { scared: 0, earned: 0, overruns: 99 });
  expect(score(s)).toBe(0);
});

it('counts guests, scrubbing and what is overrun, but not money from selling', () => {
  const s = newSiege(LEVELS[0], 1);
  s.spawnDebt = -1000;
  s.money = 1000;
  place(s, 'chair', 3);
  place(s, 'owl', 5);
  sell(s, 5);
  expect(s.earned).toBe(0);
  for (let i = 0; i < 200; i++) step(s);
  expect(s.earned).toBeGreaterThan(0);
  expect(value(s, 'Guests served')).toBe('1');
  s.buildings[3]!.hp = 0;
  step(s);
  scrub(s, 3);
  for (let i = 0; i < 100; i++) step(s);
  expect(value(s, 'Times something was overrun')).toBe('1');
  expect(value(s, 'Things scrubbed')).toBe('1');
});
