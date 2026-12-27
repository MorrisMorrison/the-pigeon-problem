import { expect, it } from 'vitest';
import { LOCAL } from '../src/siege/render';
import { DAY } from '../src/sprites';

it.each(Object.entries(LOCAL))('%s is a clean rectangle in known colours', (_, rows) => {
  expect(new Set(rows.map((r) => r.length)).size).toBe(1);
  for (const letter of rows.join('').replaceAll('.', '')) expect(DAY).toHaveProperty(letter);
});
