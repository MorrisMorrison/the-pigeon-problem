import { describe, expect, it } from 'vitest';
import { DAY, SPRITES } from '../src/sprites';

describe('sprites', () => {
  it.each(Object.entries(SPRITES))('%s has even rows and known colours', (_, rows) => {
    for (const row of rows) {
      expect(row.length).toBe(rows[0].length);
      for (const key of row) if (key !== '.') expect(DAY).toHaveProperty(key);
    }
  });
});
