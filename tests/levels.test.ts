import { expect, it } from 'vitest';
import { gate, isWall, keyIn, LEVELS } from '../src/levels';
import { flowField } from '../src/paths';
import { newSiege } from '../src/sim';

it('numbers the levels 1, 2, ... in order', () => {
  expect(LEVELS.map((l) => l.id)).toEqual(LEVELS.map((_, i) => i + 1));
});

it.each(LEVELS)('$name has a key of its own for every item', (level) => {
  const keys = level.items.map((id) => keyIn(level, id));
  for (const key of keys) expect(key).toMatch(/^[0-9A-Z]$/);
  expect(new Set(keys).size).toBe(keys.length);
  // These already do something else.
  for (const key of 'CHSXDRFMVO') expect(keys).not.toContain(key);
});

it.each(LEVELS)('$name makes sense', (level) => {
  const [col, row] = level.centre;
  expect(col >= 0 && col < level.cols && row >= 0 && row < level.rows).toBe(true);
  expect(level.items.slice(0, 2)).toEqual(level.cars ? ['cafe', 'lot'] : ['chair', 'table']);
  const times = level.flocks.map((f) => f.at);
  expect(times).toEqual([...times].sort((a, b) => a - b));
  // The level ends with its last flock, which is the largest.
  expect(times.at(-1)!).toBe(level.end);
  expect(Math.max(...level.flocks.map((f) => f.size))).toBe(level.flocks.at(-1)!.size);
  for (const flock of level.flocks) expect(flock.sides).toBeLessThanOrEqual(level.sides.length);
  for (const side of level.sides) expect(gate(level, side).length).toBeGreaterThan(0);
});

it.each(LEVELS.filter((l) => l.walls))('$name has walls of the right size that lock nothing in', (level) => {
  expect(level.walls!.map((row) => row.length)).toEqual(Array(level.rows).fill(level.cols));
  const s = newSiege(level, 1);
  const flow = flowField(s);
  flow.forEach((next, tile) => {
    if (!s.buildings[tile]) expect(next >= 0).toBe(!isWall(level, tile));
  });
});

it('never takes a defence away again', () => {
  for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i].items).toEqual(expect.arrayContaining(LEVELS[i - 1].items.slice(2)));
});
