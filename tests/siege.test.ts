import { describe, expect, it } from 'vitest';
import { CENTRE, COLS, FLOCKS, SPECS, START_MONEY, TPS } from '../src/siege/data';
import { clap, flowField, income, newSiege, place, scrub, step, type Siege } from '../src/siege/sim';

const run = (s: Siege, secs: number): void => {
  for (let i = 0; i < secs * TPS; i++) step(s);
};
const pigeonAt = (s: Siege, x: number, y: number, fat = false): void => {
  s.pigeons.push({ x, y, ox: 0, oy: 0, nerve: fat ? 45 : 10, fat, fleeing: false, soiling: false, left: false });
};

describe('siege', () => {
  it('plays out the same for the same seed', () => {
    const [a, b] = [newSiege(5), newSiege(5)];
    run(a, 50);
    run(b, 50);
    expect(a.pigeons).toEqual(b.pigeons);
    expect(a.pigeons.length).toBeGreaterThan(0);
  });

  it('pays for furniture, so nice things are worth having', () => {
    const [bare, nice] = [newSiege(1), newSiege(1)];
    expect(place(nice, 'table', CENTRE + 1)).toBeNull();
    expect(nice.money).toBe(START_MONEY - SPECS.table.cost);
    expect(income(nice)).toBe(income(bare) + SPECS.table.pay / 4);
    const start = nice.money;
    run(nice, 4);
    expect(nice.money).toBe(start + SPECS.table.pay + SPECS.breakfast.pay);
  });

  it('refuses taken tiles and empty pockets', () => {
    const s = newSiege(1);
    expect(place(s, 'chair', CENTRE)).toMatch(/already/);
    expect(place(s, 'radio', 0)).toMatch(/Not enough/);
    expect(s.money).toBe(START_MONEY);
  });

  it('leads pigeons around a planter, and through a closed ring', () => {
    const s = newSiege(1);
    s.money = 1000;
    place(s, 'planter', CENTRE - 2);
    let flow = flowField(s.buildings);
    expect(flow[CENTRE - 3]).not.toBe(CENTRE - 2);
    for (const d of [-1, 1, -COLS, COLS]) place(s, 'planter', CENTRE + d);
    flow = flowField(s.buildings);
    expect([-1, 1, -COLS, COLS].map((d) => flow[CENTRE + d])).toEqual(Array(4).fill(CENTRE));
  });

  it('turns overrun furniture into a roost until it is scrubbed', () => {
    const s = newSiege(1);
    const tile = 20;
    place(s, 'chair', tile);
    s.buildings[tile]!.hp = 0.01;
    pigeonAt(s, 2.5, 1.5);
    run(s, 0.1);
    expect(s.buildings[tile]!.overrun).toBe(true);
    expect(income(s)).toBe(1);
    s.pigeons = [];
    s.spawnDebt = -100;
    run(s, 5.2);
    expect(s.pigeons).toHaveLength(1);
    expect(scrub(s, tile)).toBeNull();
    expect(s.buildings[tile]!.overrun).toBe(false);
    expect(income(s)).toBe(1.5);
  });

  it('scares pigeons off with a sprinkler and with a clap, but not twice at once', () => {
    const s = newSiege(1);
    s.spawnDebt = -100;
    place(s, 'sprinkler', 20);
    pigeonAt(s, 3.5, 1.5);
    run(s, 2);
    expect(s.scared).toBe(1);
    pigeonAt(s, 15, 10);
    pigeonAt(s, 15, 10, true);
    expect(clap(s, 15, 10)).toBe(true);
    expect(s.scared).toBe(2);
    expect(clap(s, 15, 10)).toBe(false);
    run(s, 2);
    expect(s.pigeons.filter((p) => !p.fat)).toHaveLength(0);
  });

  it('is lost when breakfast is overrun', () => {
    const s = newSiege(1);
    s.buildings[CENTRE]!.hp = 0.01;
    pigeonAt(s, 8.5, 6.5);
    step(s);
    expect(s.outcome).toBe('lost');
  });

  it('sends each flock from its announced sides', () => {
    const s = newSiege(3);
    s.tick = FLOCKS[0].at * TPS - 1;
    s.flocks[0].sides = ['west'];
    step(s);
    expect(s.pigeons.filter((p) => p.x < 0).length).toBeGreaterThanOrEqual(FLOCKS[0].size);
  });
});
