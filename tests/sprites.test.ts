import { expect, it } from 'vitest';
import { LOCAL } from '../src/render';
import { DAY, SPRITES } from '../src/sprites';

it.each(Object.entries({ ...SPRITES, ...LOCAL }))('%s is a clean rectangle in known colours', (_, rows: readonly string[]) => {
  expect(new Set(rows.map((r) => r.length)).size).toBe(1);
  for (const letter of rows.join('').replaceAll('.', '')) expect(DAY).toHaveProperty(letter);
});
