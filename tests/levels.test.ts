import { expect, it } from 'vitest';
import { gate, isWall, LEVELS } from '../src/levels';
import { flowField } from '../src/paths';
import { newSiege } from '../src/sim';

it('numbers the levels 1, 2, ... in order', () => {
  expect(LEVELS.map((l) => l.id)).toEqual(LEVELS.map((_, i) => i + 1));
});

it.each(LEVELS)('$name makes sense', (level) => {
  const [col, row] = level.centre;
  expect(col >= 0 && col < level.cols && row >= 0 && row < level.rows).toBe(true);
  expect(level.items).toContain('chair');
  const times = level.flocks.map((f) => f.at);
  expect(times).toEqual([...times].sort((a, b) => a - b));
  // The last flock needs time to arrive and matter.
  expect(times.at(-1)!).toBeLessThanOrEqual(level.end - 45);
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

it('never takes an item away again', () => {
  for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i].items).toEqual(expect.arrayContaining(LEVELS[i - 1].items));
});
