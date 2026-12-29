import { expect, it } from 'vitest';
import { CHANGES } from '../src/news';

it('lists the last few versions, the newest first', () => {
  const versions = CHANGES.map(({ version }) => version);
  expect(versions).toEqual([...new Set(versions)].sort((a, b) => b - a));
  expect(versions.length).toBeLessThanOrEqual(5);
  for (const { news } of CHANGES) expect(news.length).toBeGreaterThan(0);
});
