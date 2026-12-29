import { expect, it } from 'vitest';
import { BIN, TPS } from '../src/data';
import { hint } from '../src/hints';
import { LEVELS } from '../src/levels';
import { clap, newSiege, place, step } from '../src/sim';

it('explains chair, clap, sprinkler, scrubbing and the last flock when they matter', () => {
  const s = newSiege(LEVELS[0], 1);
  s.money = 1000;
  expect(hint(s)).toMatch(/Guests pay/);
  place(s, 'chair', 0);
  expect(hint(s)).toMatch(/table/);
  place(s, 'table', 11);
  expect(hint(s)).toBe('');
  while (s.pigeons.length === 0) step(s);
  expect(hint(s)).toMatch(/clap/);
  clap(s, 0, 0);
  s.tick = 30 * TPS;
  expect(hint(s)).toMatch(/sprinkler/);
  place(s, 'sprinkler', 1);
  expect(hint(s)).toBe('');
  s.buildings[0]!.overrun = true;
  expect(hint(s)).toMatch(/Scrub/);
  s.buildings[0]!.overrun = false;
  s.tick = 190 * TPS;
  expect(hint(s)).toMatch(/four defences/);
  place(s, 'sprinkler', 2);
  place(s, 'strips', 3);
  place(s, 'owl', 4);
  expect(hint(s)).toBe('');
});

it('explains cafés and parking lots', () => {
  const s = newSiege(LEVELS[4], 1);
  expect(hint(s)).toMatch(/café/);
  place(s, 'cafe', s.core + 2);
  expect(hint(s)).toMatch(/parking lot/);
  place(s, 'lot', s.core + 4);
  expect(hint(s)).toBe('');
  expect(hint(newSiege(LEVELS[3], 1))).toMatch(/parking lot/);
});

it('says nothing in later levels', () => {
  expect(hint(newSiege(LEVELS[1], 1))).toBe('');
});

it('points out a full bin', () => {
  const s = newSiege(LEVELS[2], 1);
  place(s, 'bin', s.core + 2);
  expect(hint(s)).toBe('');
  s.buildings[s.core + 2]!.fill = BIN.holds;
  expect(hint(s)).toMatch(/bin is full/);
});
