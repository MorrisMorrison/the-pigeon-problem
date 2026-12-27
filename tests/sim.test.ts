import { describe, expect, it } from 'vitest';
import { BIRDS, SPECS, TPS, type Breed } from '../src/data';
import { isWall, LEVELS } from '../src/levels';
import { clap, cleanliness, flowField, income, isHatched, isNest, newSiege as start, nextFlock, place, scrub, scrubCost, sell, step, type Siege } from '../src/sim';

const [BALCONY, ROOF, COURTYARD] = LEVELS;
const COLS = ROOF.cols;
const newSiege = (seed: number): Siege => start(ROOF, seed);
const CENTRE = newSiege(1).core;
const START_MONEY = ROOF.startMoney;

const run = (s: Siege, secs: number): void => {
  for (let i = 0; i < secs * TPS; i++) step(s);
};
/** As run, but the core never falls. */
const hold = (s: Siege, secs: number): void => {
  for (let i = 0; i < secs * TPS; i++) {
    s.buildings[s.core]!.hp = SPECS.core.hp;
    step(s);
  }
};
const pigeonAt = (s: Siege, x: number, y: number, breed: Breed = 'regular'): void => {
  s.pigeons.push({ x, y, ox: 0, oy: 0, nerve: BIRDS[breed].nerve, breed, fleeing: false, soiling: false, left: false });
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
    expect(nice.money).toBe(start + SPECS.table.pay + SPECS.core.pay);
  });

  it('refuses taken tiles and empty pockets', () => {
    const s = newSiege(1);
    s.money = 50;
    expect(place(s, 'chair', CENTRE)).toMatch(/already/);
    expect(place(s, 'table', 0)).toMatch(/Not enough/);
    expect(s.money).toBe(50);
  });

  it('leads pigeons around a planter, and through a closed ring', () => {
    const s = newSiege(1);
    s.money = 1000;
    place(s, 'planter', CENTRE - 2);
    let flow = flowField(s);
    expect(flow[CENTRE - 3]).not.toBe(CENTRE - 2);
    for (const d of [-1, 1, -COLS, COLS]) place(s, 'planter', CENTRE + d);
    flow = flowField(s);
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
    pigeonAt(s, 15, 10, 'fat');
    expect(clap(s, 15, 10)).toBe(true);
    expect(s.scared).toBe(2);
    expect(clap(s, 15, 10)).toBe(false);
    run(s, 2);
    expect(s.pigeons.filter((p) => p.breed !== 'fat')).toHaveLength(0);
  });

  it('is lost when the core is overrun', () => {
    const s = newSiege(1);
    s.buildings[CENTRE]!.hp = 0.01;
    pigeonAt(s, 8.5, 6.5);
    step(s);
    expect(s.outcome).toBe('lost');
  });

  it('sends each flock from its announced sides', () => {
    const s = newSiege(3);
    s.tick = ROOF.flocks[0].at * TPS - 1;
    s.flocks[0].sides = ['west'];
    step(s);
    expect(s.pigeons.filter((p) => p.x < 0).length).toBeGreaterThanOrEqual(ROOF.flocks[0].size);
  });

  it('sells for half the price, but not the core and nothing overrun', () => {
    const s = newSiege(1);
    place(s, 'chair', 20);
    expect(sell(s, 20)).toBeNull();
    expect(s.buildings[20]).toBeNull();
    expect(s.money).toBe(START_MONEY - 15);
    expect(sell(s, 20)).toMatch(/Nothing/);
    expect(sell(s, CENTRE)).toMatch(/not for sale/);
    place(s, 'chair', 20);
    s.buildings[20]!.overrun = true;
    expect(sell(s, 20)).toMatch(/Scrub/);
  });

  it('measures how clean the core and the furniture are, not the defences', () => {
    const s = newSiege(1);
    s.money = 1000;
    expect(cleanliness(s)).toBe(1);
    place(s, 'sprinkler', 0);
    s.buildings[0]!.hp = 0;
    expect(cleanliness(s)).toBe(1);
    place(s, 'chair', 20);
    s.buildings[20]!.hp = 0;
    expect(cleanliness(s)).toBeCloseTo(200 / 240);
  });

  it('lets a clean earlier place pay up to double', () => {
    expect([0, 0.5, 1].map((c) => income(start(ROOF, 1, c)))).toEqual([1, 1.5, 2]);
  });

  it('is won when the time is up', () => {
    const s = start(BALCONY, 1);
    s.tick = BALCONY.end * TPS - 1;
    step(s);
    expect(s.outcome).toBe('won');
    expect(nextFlock(s)).toBeUndefined();
  });

  it('keeps pigeons to the sides the level allows, and fat ones out of the first', () => {
    const s = start(BALCONY, 2);
    const seen = new Set<Siege['pigeons'][number]>();
    for (let i = 0; i < 185 * TPS; i++) {
      const known = new Set(s.pigeons);
      s.buildings[s.core]!.hp = SPECS.core.hp;
      step(s);
      for (const p of s.pigeons) {
        if (known.has(p)) continue;
        seen.add(p);
        expect(p.y).toBeGreaterThan(BALCONY.rows);
      }
    }
    expect(seen.size).toBeGreaterThan(200);
    expect([...seen].every((p) => p.breed === 'regular')).toBe(true);
  });
});

describe('courtyard', () => {
  /** Column and row to tile. */
  const at = (col: number, row: number): number => row * COURTYARD.cols + col;
  /** Nobody arrives by themselves, and there is money for everything. */
  const quiet = (): Siege => {
    const s = start(COURTYARD, 1);
    s.spawnDebt = -1000;
    s.money = 1000;
    return s;
  };
  const roost = (s: Siege, tile: number, twigs = 0): void => {
    place(s, 'chair', tile);
    Object.assign(s.buildings[tile]!, { hp: 0, overrun: true, twigs });
    s.flow = null;
  };

  it('does not allow building on a wall', () => {
    const s = quiet();
    expect(place(s, 'planter', at(0, 0))).toMatch(/wall/);
    expect(s.money).toBe(1000);
  });

  it('keeps walking pigeons out of the walls', () => {
    const s = start(COURTYARD, 4);
    let steps = 0;
    for (let i = 0; i < 135 * TPS; i++) {
      hold(s, 1 / TPS);
      for (const p of s.pigeons) {
        const [c, r] = [Math.floor(p.x), Math.floor(p.y)];
        if (p.fleeing || c < 0 || r < 0 || c >= COURTYARD.cols || r >= COURTYARD.rows) continue;
        steps++;
        if (isWall(COURTYARD, at(c, r))) throw new Error(`pigeon in the wall at ${c}, ${r}`);
      }
    }
    expect(steps).toBeGreaterThan(1000);
  });

  it('lets builders pass working items and build a nest with three twigs', () => {
    const s = quiet();
    roost(s, at(3, 7));
    place(s, 'chair', at(9, 7));
    for (let i = 1; i <= 3; i++) {
      pigeonAt(s, 8.5, 8.5, 'builder');
      s.buildings[at(3, 7)]!.timer = 0;
      run(s, 4);
      expect(s.buildings[at(9, 7)]!.hp).toBe(SPECS.chair.hp);
      expect(s.pigeons[0].breed).toBe('builder');
      run(s, 2);
      expect(s.buildings[at(3, 7)]!.twigs).toBe(i);
      expect(s.pigeons.some((p) => p.breed === 'builder')).toBe(false);
      s.pigeons = [];
    }
    expect(isNest(s.buildings[at(3, 7)]!)).toBe(true);
  });

  it('treats builders like regular pigeons while there is no roost', () => {
    const s = quiet();
    place(s, 'chair', at(3, 7));
    pigeonAt(s, 4.4, 7.5, 'builder');
    run(s, 1);
    expect(s.buildings[at(3, 7)]!.hp).toBeLessThan(SPECS.chair.hp);
  });

  it('hatches a nest after 30 seconds, then sends a resident every 4', () => {
    const s = quiet();
    roost(s, at(3, 7), 3);
    const residents = (): number => s.pigeons.filter((p) => p.breed === 'resident').length;
    run(s, 29.9);
    expect([isHatched(s.buildings[at(3, 7)]!), residents()]).toEqual([false, 0]);
    run(s, 0.1);
    expect([isHatched(s.buildings[at(3, 7)]!), residents()]).toEqual([true, 1]);
    expect(s.pigeons.at(-1)!.nerve).toBe(20);
    run(s, 4);
    expect(residents()).toBe(2);
  });

  it('charges the full price for clearing a nest, and starts afresh', () => {
    const s = quiet();
    const tile = at(3, 7);
    roost(s, tile, 2);
    expect(scrubCost(s.buildings[tile]!)).toBe(12);
    s.buildings[tile]!.twigs = 3;
    const { money } = s;
    expect(scrub(s, tile)).toBeNull();
    expect(s.money).toBe(money - SPECS.chair.cost);
    expect(s.buildings[tile]).toMatchObject({ overrun: false, twigs: 0, nestAge: 0 });
  });

  it('scares a whole crowd with a radio, but not all the time', () => {
    const s = quiet();
    place(s, 'radio', at(3, 7));
    for (let i = 0; i < 3; i++) pigeonAt(s, 3.5, 5.5);
    run(s, 2.5);
    expect(s.pigeons.map((p) => p.nerve)).toEqual(Array(3).fill(BIRDS.regular.nerve - SPECS.radio.hit));
    run(s, 2.4);
    expect(s.scared).toBe(0);
    run(s, 0.1);
    expect(s.scared).toBe(3);
  });

  it('sends builders only once they are announced', () => {
    const s = start(COURTYARD, 1);
    const breeds = (): Set<Breed> => new Set(s.pigeons.map((p) => p.breed));
    hold(s, 59);
    expect(breeds()).toEqual(new Set(['regular']));
    hold(s, 1);
    expect(breeds()).toContain('builder');
  });
});
