import { describe, expect, it } from 'vitest';
import { reportLines } from '../src/report';

const base = { round: 3, pigeons: 6, scared: 2, dirtyTiles: 0, earned: 22, lost: 0, allowance: 10 };

describe('reportLines', () => {
  it('reports a clean night without mentioning losses', () => {
    const text = reportLines(base).join('\n');
    expect(text).toContain('incident report no. 3');
    expect(text).toContain('spotless');
    expect(text).not.toContain('lost');
  });
  it('mentions lost income and uses the singular', () => {
    const text = reportLines({ ...base, dirtyTiles: 1, lost: 4 }).join('\n');
    expect(text).toContain('1 tile soiled');
    expect(text).toContain('Income lost to droppings: 4');
  });
});
