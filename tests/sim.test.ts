import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { BIN, BIRDS, CAFE, CAKE, PARTY, DISINFECTANT, DROPPINGS, LOT, PAY_EVERY, SCRUB, SPECS, TPS, type Breed } from '../src/data';
import { isWall, LEVELS } from '../src/levels';
import { cars } from '../src/guests';
import { flowField } from '../src/paths';
import { closedOff, clap, cleanliness, disinfect, happyHour, income, isHatched, isNest, lostCafes, newSiege as start, nextFlock, crumbs, payOf, place, price, remaining, scrub, scrubCost, scrubTime, sell, step, sweepUp, turn, type Siege } from '../src/sim';

const [BALCONY, ROOF, COURTYARD, DISTRICT] = LEVELS;
const COLS = ROOF.cols;
const COLS_YARD = COURTYARD.cols;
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

// Droppings fall at random, so only the tests about them have any.
const { rate } = DROPPINGS;
beforeEach(() => void (DROPPINGS.rate = 0));
afterAll(() => void (DROPPINGS.rate = rate));

describe('droppings', () => {
  const alone = (): Siege => Object.assign(newSiege(1), { spawnDebt: -1000, flocks: [] });

  it('fall where pigeons walk, up to three on a tile', () => {
    DROPPINGS.rate = TPS;
    const s = alone();
    pigeonAt(s, 0.5, 0.5);
    run(s, 3);
    expect(Math.max(...s.dirt)).toBe(DROPPINGS.most);
  });

  it('make pigeons faster and harder to scare', () => {
    const after = (splats: number): [number, number] => {
      const s = alone();
      s.dirt.fill(splats);
      pigeonAt(s, 0.5, 0.5);
      const from = { ...s.pigeons[0] };
      step(s);
      const walked = Math.hypot(s.pigeons[0].x - from.x, s.pigeons[0].y - from.y);
      clap(s, 0.5, 0.5);
      return [walked, from.nerve - s.pigeons[0].nerve];
    };
    const [clean, dirty] = [after(0), after(3)];
    expect(dirty[0] / clean[0]).toBeCloseTo(1 + 3 * DROPPINGS.faster);
    expect(dirty[1] / clean[1]).toBeCloseTo(1 - 3 * DROPPINGS.calmer);
  });

  it('are scrubbed for free, with the tiles next to them', () => {
    const s = alone();
    s.money = 0;
    const tile = s.buildings.findIndex((b, t) => !b && t > s.level.cols && t % s.level.cols > 0 && !s.buildings[t + 1]);
    s.dirt[tile] = 3;
    s.dirt[tile + 1] = 1;
    expect(scrub(s, tile)).toBeNull();
    expect(s.dirt[tile]).toBe(3);
    run(s, SCRUB.ground);
    expect([s.dirt[tile], s.dirt[tile + 1], s.money]).toEqual([0, 0, 0]);
    expect(scrub(s, tile)).toMatch(/Nothing/);
  });
});

describe('siege', () => {
  it('plays out the same for the same seed', () => {
    const [a, b] = [newSiege(5), newSiege(5)];
    run(a, 50);
    run(b, 50);
    expect(a.pigeons).toEqual(b.pigeons);
    expect(a.pigeons.length).toBeGreaterThan(0);
  });

  it('pays for a chair once a guest sits on it', () => {
    const s = newSiege(1);
    s.spawnDebt = -100;
    expect(place(s, 'chair', CENTRE + 1)).toBeNull();
    expect(s.money).toBe(START_MONEY - SPECS.chair.cost);
    expect(income(s)).toBe(4 / PAY_EVERY);
    run(s, 1);
    expect(s.guests.map((g) => g.mood)).toEqual(['coming']);
    while (s.guests[0].mood !== 'seated') step(s);
    expect(income(s)).toBe(6 / PAY_EVERY);
    expect(s.tick).toBeLessThan(6 * TPS);
    s.effects.length = 0;
    run(s, PAY_EVERY);
    expect(s.effects).toContainEqual({ type: 'pay', tile: CENTRE + 1, amount: 2 });
  });

  it('pays double for chairs that face a table, and turns them by itself', () => {
    const s = newSiege(1);
    s.spawnDebt = -100;
    s.money = 1000;
    place(s, 'chair', 41);
    place(s, 'table', 42);
    place(s, 'chair', 43);
    place(s, 'chair', 42 + COLS);
    place(s, 'chair', 42 - COLS, 0);
    expect([41, 43, 42 + COLS, 42 - COLS].map((t) => s.buildings[t]!.facing)).toEqual([0, 2, 3, 0]);
    run(s, 12);
    // Neither happy nor annoyed.
    for (const b of s.buildings) if (b) b.joy = 0.6;
    expect(income(s)).toBe((4 + 3 * 4 + 2) / PAY_EVERY);
    expect(turn(s, 42 - COLS)).toBeNull();
    expect(income(s)).toBe((4 + 4 * 4) / PAY_EVERY);
    s.buildings[42]!.overrun = true;
    expect(income(s)).toBe((4 + 4 * 2) / PAY_EVERY);
    expect(turn(s, 42)).toMatch(/all sides/);
  });

  it('sends guests home from a dirty chair, and back once it is clean', () => {
    const s = newSiege(1);
    s.spawnDebt = -1000;
    place(s, 'chair', 41);
    run(s, 9);
    expect(income(s)).toBe(6 / PAY_EVERY);
    s.buildings[41]!.hp = SPECS.chair.hp * 0.3;
    step(s);
    expect([income(s), s.guests[0].mood]).toEqual([4 / PAY_EVERY, 'leaving']);
    run(s, 8);
    expect(s.guests).toHaveLength(0);
    turn(s, 41);
    scrub(s, 41);
    expect(s.buildings[41]!.facing).toBe(1);
    run(s, 9);
    expect(income(s)).toBe(6 / PAY_EVERY);
  });

  it('slows pigeons near strips, but only while the strips work', () => {
    const way = (setup: (s: Siege) => void): number => {
      const s = newSiege(1);
      s.spawnDebt = -100;
      s.money = 1000;
      place(s, 'strips', CENTRE - 5 - COLS);
      setup(s);
      pigeonAt(s, 3.5, 6.5);
      const { x, y } = s.pigeons[0];
      run(s, 1);
      return Math.hypot(s.pigeons[0].x - x, s.pigeons[0].y - y);
    };
    const free = way((s) => void (s.buildings[CENTRE - 5 - COLS]!.overrun = true));
    expect(free).toBeCloseTo(BIRDS.regular.walk, 1);
    expect(way(() => {})).toBeLessThan(free * 0.6);
  });

  it('sprays only the line a hose is turned to', () => {
    const s = newSiege(1);
    s.spawnDebt = -100;
    s.money = 1000;
    place(s, 'hose', 2 + 2 * COLS, 0);
    for (const [x, y] of [[4.5, 2.5], [6.5, 2.5], [2.5, 6.5], [9.5, 2.5]]) pigeonAt(s, x, y, 'fat');
    s.buildings[2 + 2 * COLS]!.timer = 100;
    step(s);
    expect(s.pigeons.map((p) => p.nerve)).toEqual([1, 1, 0, 0].map((hits) => BIRDS.fat.nerve - hits * SPECS.hose.hit));
    turn(s, 2 + 2 * COLS);
    s.buildings[2 + 2 * COLS]!.timer = 100;
    step(s);
    expect(s.pigeons.map((p) => p.nerve)).toEqual([1, 1, 1, 0].map((hits) => BIRDS.fat.nerve - hits * SPECS.hose.hit));
  });

  it('allows only so many cats, more in later levels', () => {
    const s = start(ROOF, 1);
    s.money = 10000;
    expect(place(s, 'cat', 1)).toBeNull();
    expect(place(s, 'cat', 2)).toBeNull();
    expect(place(s, 'cat', 3)).toMatch(/only 2/);
    expect(sell(s, 1)).toBeNull();
    expect(place(s, 'cat', 3)).toBeNull();
    expect(place(s, 'sprinkler', 4)).toBeNull();
  });

  it('lets the cat scare no more than six pigeons per leap', () => {
    const s = start(ROOF, 1);
    s.spawnDebt = -1000;
    s.money = 1000;
    const tile = s.core + 4;
    place(s, 'cat', tile);
    run(s, 4.9);
    for (let i = 0; i < 20; i++) pigeonAt(s, (tile % ROOF.cols) + 2.5, Math.floor(tile / ROOF.cols) + 0.5);
    run(s, 2);
    expect(s.scared).toBe(6);
  });

  it('lets the cat nap, scare the thickest crowd and nap again', () => {
    const s = newSiege(1);
    s.spawnDebt = -100;
    s.money = 1000;
    place(s, 'cat', 9 + 2 * COLS);
    const cat = s.buildings[9 + 2 * COLS]!.cat!;
    run(s, 4.5);
    pigeonAt(s, 7.5, 2.5);
    for (let i = 0; i < 4; i++) pigeonAt(s, 12.5, 2.5);
    expect(s.scared).toBe(0);
    run(s, 2);
    expect(s.scared).toBe(4);
    s.pigeons = [];
    run(s, 2);
    expect([cat.mood, cat.x, cat.y]).toEqual(['nap', 0, 0]);
  });

  it('refuses taken tiles and empty pockets', () => {
    const s = newSiege(1);
    s.money = 40;
    expect(place(s, 'chair', CENTRE)).toMatch(/already/);
    expect(place(s, 'sprinkler', 0)).toMatch(/Not enough/);
    expect(s.money).toBe(40);
  });

  it('leads pigeons through a labyrinth, however long the way is', () => {
    const s = newSiege(2);
    s.money = 1e5;
    const { cols, rows } = s.level;
    // A wall across the whole roof with one gap at the far end.
    const wall = Math.floor(s.core / cols) + 2;
    for (let x = 1; x < cols; x++) place(s, 'planter', wall * cols + x);
    expect(closedOff(s)).toEqual([]);
    pigeonAt(s, cols - 1.5, rows - 1.5);
    const [p] = s.pigeons;
    let left = p.x;
    for (let i = 0; i < 60 * TPS && Math.floor(p.y) >= wall; i++) {
      s.pigeons = [p];
      step(s);
      left = Math.min(left, p.x);
    }
    expect(left).toBeLessThan(1);
    expect(p.aim).toBeUndefined();
  });

  it('makes the same defences keep the place cleaner behind a labyrinth', () => {
    const dirt = (rings: number[]): number => {
      const s = newSiege(1);
      s.money = 1e5;
      s.spawnDebt = -1e6;
      const { cols } = s.level;
      const at = (t: number): [number, number] => [(t % cols) - (s.core % cols), Math.floor(t / cols) - Math.floor(s.core / cols)];
      for (let t = 0; t < s.buildings.length; t++) {
        const [dx, dy] = at(t);
        const ring = Math.max(Math.abs(dx), Math.abs(dy));
        if (ring === 2 && (dx * dy === 0 || Math.abs(dx * dy) === 4)) place(s, 'sprinkler', t);
        // Gaps on opposite sides.
        if (rings.includes(ring) && !(dx === 0 && dy === (ring === 3 ? 3 : -5))) place(s, 'planter', t);
      }
      expect(closedOff(s)).toEqual([]);
      s.flocks = [{ at: 1, size: 90, sides: ['north', 'east', 'south', 'west'] }];
      const clean = (): number => s.buildings.reduce((sum, b) => sum + (b && b.kind !== 'planter' ? b.hp : 0), 0);
      const before = clean();
      run(s, 45);
      return before - clean();
    };
    const open = dirt([]);
    expect(open).toBeGreaterThan(20);
    expect(dirt([3, 5])).toBeLessThan(open / 2);
  });

  it('makes pigeons fly when planters leave no way in', () => {
    const s = newSiege(2);
    s.money = 1e5;
    const { cols } = s.level;
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) if (Math.max(Math.abs(dx), Math.abs(dy)) === 2) place(s, 'planter', s.core + dx + dy * cols);
    expect(closedOff(s)).toEqual([s.core]);
    // A chair outside does not distract them.
    place(s, 'chair', s.core + 4);
    pigeonAt(s, (s.core % cols) + 6.5, Math.floor(s.core / cols) + 0.5);
    const [p] = s.pigeons;
    const { hp } = s.buildings[s.core]!;
    for (let i = 0; i < 6 * TPS; i++) {
      s.pigeons = [p];
      step(s);
    }
    expect(p.aim).toBe(s.core);
    expect(s.buildings[s.core]!.hp).toBeLessThan(hp);
  });

  it('brings pigeons in where there is a gap between planters', () => {
    const s = newSiege(1);
    s.money = 1e5;
    const { cols, rows } = s.level;
    for (let x = 0; x < cols; x++) if (x !== 2) place(s, 'planter', (rows - 1) * cols + x);
    s.tick = 60 * TPS - 1;
    step(s);
    expect(s.pigeons.length).toBeGreaterThan(5);
    for (const p of s.pigeons) expect(Math.floor(p.x)).toBe(2);
  });

  it('wears planters down when pigeons walk past', () => {
    const s = newSiege(2);
    s.money = 1e5;
    place(s, 'planter', 2 + 5 * s.level.cols);
    pigeonAt(s, 0.5, 6.5);
    run(s, 4);
    expect(s.buildings[2 + 5 * s.level.cols]!.hp).toBeLessThan(SPECS.planter.hp);
  });

  it('leads pigeons around a planter', () => {
    const s = newSiege(1);
    s.money = 1000;
    place(s, 'planter', CENTRE - 2);
    expect(flowField(s)[CENTRE - 3]).not.toBe(CENTRE - 2);
  });

  it('keeps everything about a scrubbed item but the dirt', () => {
    const s = newSiege(1);
    place(s, 'chair', 20);
    const dirty = { hp: 1, glows: true, twigs: 1, nestAge: 5, fill: 2 };
    const b = Object.assign(s.buildings[20]!, dirty, { seated: true, joy: 0.7, timer: 33, treated: true, cleaned: 9 });
    const before = { ...b };
    sweepUp(s, 20);
    expect(s.buildings[20]).toEqual({ ...before, hp: SPECS.chair.hp, glows: false, twigs: 0, nestAge: 0, fill: 0 });
  });

  it('turns overrun furniture into a roost until it is scrubbed', () => {
    const s = newSiege(1);
    const tile = 20;
    place(s, 'chair', tile);
    run(s, 9);
    expect(income(s)).toBe(6 / PAY_EVERY);
    s.pigeons = [];
    s.buildings[tile]!.hp = 0.01;
    pigeonAt(s, 2.5, 1.5);
    run(s, 0.1);
    expect(s.buildings[tile]!.overrun).toBe(true);
    expect(income(s)).toBe(4 / PAY_EVERY);
    s.pigeons = [];
    s.spawnDebt = -100;
    run(s, 5.2);
    expect(s.pigeons).toHaveLength(1);
    expect(scrub(s, tile)).toBeNull();
    run(s, SCRUB.overrun - 0.1);
    expect(s.buildings[tile]!.overrun).toBe(true);
    run(s, 0.1);
    expect(s.buildings[tile]!.overrun).toBe(false);
  });

  it('scrubs one thing after the other, and glowing things much longer', () => {
    const s = newSiege(1);
    s.spawnDebt = -100;
    s.money = 1000;
    for (const t of [20, 22, 24]) place(s, 'owl', t);
    for (const t of [20, 22, 24]) s.buildings[t]!.hp = 30;
    s.buildings[22]!.glows = true;
    expect(scrubTime(s.buildings[22])).toBe(SCRUB.item + SCRUB.glowing);
    s.dirt[40] = 1;
    scrub(s, 20);
    scrub(s, 40);
    scrub(s, 22);
    scrub(s, 24);
    expect(scrub(s, 22)).toMatch(/one brush/);
    expect(sell(s, 22)).toMatch(/scrubbed/);
    // The ground waits until everything else is done.
    expect(s.brush.map((x) => x.tile)).toEqual([20, 22, 24, 40]);
    run(s, SCRUB.item);
    expect([20, 22, 24].map((t) => s.buildings[t]!.hp === SPECS.owl.hp)).toEqual([true, false, false]);
    run(s, SCRUB.item + SCRUB.glowing);
    expect(s.buildings[22]).toMatchObject({ hp: SPECS.owl.hp, glows: false });
    expect(s.buildings[24]!.hp).toBe(30);
    // Somebody else was faster, so this one costs nothing.
    const { money } = s;
    s.buildings[24]!.hp = SPECS.owl.hp;
    run(s, 1);
    expect(s.money).toBe(money + scrubCost(s.buildings[24]!));
    expect(s.brush).toHaveLength(0);
    expect(s.dirt[40]).toBe(0);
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
    expect([0, 0.5, 1].map((c) => income(start(ROOF, 1, c)))).toEqual([4, 6, 8].map((x) => x / PAY_EVERY));
  });

  it('is won once the last flock is gone, and not before', () => {
    const s = start(BALCONY, 1);
    s.tick = BALCONY.end * TPS - 1;
    step(s);
    expect(nextFlock(s)).toBeUndefined();
    expect([s.outcome, remaining(s)]).toEqual(['playing', BALCONY.flocks.at(-1)!.size]);
    place(s, 'chair', 0);
    Object.assign(s.buildings[0]!, { hp: 0, overrun: true });
    s.pigeons.splice(1);
    hold(s, 30);
    // Nobody joins any more, not even from a roost.
    expect(s.pigeons).toHaveLength(1);
    s.pigeons = [];
    step(s);
    expect(s.outcome).toBe('won');
  });

  it('sends small groups between the flocks', () => {
    const s = start(ROOF, 1);
    run(s, ROOF.gangs.every - 0.05);
    const before = s.pigeons.length;
    step(s);
    expect(s.pigeons.length - before).toBeGreaterThanOrEqual(Math.round(ROOF.gangs.size));
  });

  it('never sends two small groups in a row from the same side', () => {
    const s = start({ ...ROOF, trickle: [0, 0], flocks: [{ at: 300, size: 1, sides: 1 }] }, 3);
    const from: (string | undefined)[] = [];
    for (let k = 0; k < 12; k++) {
      s.pigeons = [];
      run(s, ROOF.gangs.every);
      from.push(s.gangFrom);
    }
    const groups = from.filter((x) => x !== undefined);
    expect(groups.length).toBeGreaterThan(9);
    for (let k = 1; k < groups.length; k++) expect(groups[k]).not.toBe(groups[k - 1]);
    expect(new Set(groups).size).toBe(4);
  });

  it('charges more for every further one of a kind, and gives back half of that', () => {
    const s = newSiege(1);
    s.money = 1000;
    const { cost, rise } = SPECS.sprinkler;
    for (const t of [1, 2, 3]) place(s, 'sprinkler', t);
    expect(s.money).toBe(1000 - 3 * cost - 3 * rise);
    expect(price(s, 'sprinkler')).toBe(cost + 3 * rise);
    sell(s, 1);
    expect(s.money).toBe(1000 - 3 * cost - 3 * rise + Math.floor((cost + 2 * rise) / 2));
    expect(price(s, 'sprinkler')).toBe(cost + 2 * rise);
  });

  it('makes hands sore that clap all the time, until they have rested', () => {
    const s = newSiege(1);
    const waits: number[] = [];
    for (let k = 0; k < 4; k++) {
      clap(s, 0, 0);
      waits.push((s.clapReady - s.tick) / TPS);
      s.tick = s.clapReady;
    }
    expect(waits).toEqual([2, 3, 4, 5]);
    s.spawnDebt = -1000;
    hold(s, 40);
    clap(s, 0, 0);
    expect((s.clapReady - s.tick) / TPS).toBe(2);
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
    expect(seen.size).toBeGreaterThan(80);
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
      run(s, 3);
      expect(s.buildings[at(9, 7)]!.hp).toBe(SPECS.chair.hp);
      expect(s.pigeons[0].breed).toBe('builder');
      run(s, 3);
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
    s.buildings[s.core]!.hp = SPECS.core.hp;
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
    run(s, SCRUB.nest);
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

describe('district', () => {
  const quiet = (): Siege => {
    const s = start(DISTRICT, 1);
    s.spawnDebt = -1000;
    s.money = 1000;
    return s;
  };
  const ruin = (s: Siege, tile: number): void => {
    Object.assign(s.buildings[tile]!, { hp: 0, overrun: true });
    s.flow = null;
  };

  it('starts with three cafés that pay, and that cannot be sold', () => {
    const s = quiet();
    expect(s.cafes).toHaveLength(3);
    expect(income(s)).toBe((SPECS.core.pay + 3 * CAFE.regulars) / PAY_EVERY);
    expect(sell(s, s.cafes[0])).toMatch(/not for sale/);
  });

  it('is lost when all cafés are overrun at the same moment, but not before', () => {
    const s = quiet();
    ruin(s, s.cafes[0]);
    ruin(s, s.cafes[1]);
    step(s);
    expect(s.outcome).toBe('playing');
    expect(scrubCost(s.buildings[s.cafes[0]]!)).toBe(76);
    expect(scrub(s, s.cafes[0])).toBeNull();
    run(s, SCRUB.overrun);
    ruin(s, s.cafes[2]);
    step(s);
    expect(s.outcome).toBe('playing');
    ruin(s, s.cafes[0]);
    step(s);
    expect(s.outcome).toBe('lost');
    expect(lostCafes(s)).toBe(true);
  });

  it('lets one guest walk to each café, and three more come from a parking lot', () => {
    const s = quiet();
    run(s, 15);
    expect(s.cafes.map((t) => s.buildings[t]!.guests)).toEqual([1, 1, 1]);
    const [near, other] = s.cafes;
    const lot = near + 2;
    expect(place(s, 'lot', lot)).toBeNull();
    run(s, 0.5);
    expect(s.guests.at(-1)!.path[0]).toBe(lot);
    run(s, 6);
    expect(cars(s, lot)).toHaveLength(LOT.cars);
    expect([near, other].map((t) => s.buildings[t]!.guests)).toEqual([CAFE.seats, 1]);
    s.buildings[near]!.joy = 0.6;
    expect(payOf(s, near)).toBe(CAFE.regulars + 4 * CAFE.pay);
    // Without their cars nobody stays.
    ruin(s, lot);
    run(s, 5);
    expect(cars(s, lot)).toHaveLength(0);
    expect(s.buildings[near]!.guests).toBe(1);
  });

  it('opens new cafés after a while. They cost more each time and can be sold', () => {
    const s = quiet();
    const tile = s.core + 3;
    expect(price(s, 'cafe')).toBe(SPECS.cafe.cost);
    place(s, 'cafe', tile);
    expect(price(s, 'cafe')).toBe(SPECS.cafe.cost + SPECS.cafe.rise);
    place(s, 'lot', tile + 2);
    run(s, CAFE.opens - 1);
    expect([payOf(s, tile), s.guests.filter((g) => g.chair === tile).length]).toEqual([0, 0]);
    s.buildings[tile]!.hp = 50;
    scrub(s, tile);
    run(s, 8);
    expect(payOf(s, tile)).toBeGreaterThan(0);
    expect(sell(s, tile)).toBeNull();
    run(s, 1);
    expect(s.guests.every((g) => g.chair !== tile || g.mood === 'leaving')).toBe(true);
  });

  it('sends everyone home when the café has had enough', () => {
    const s = quiet();
    place(s, 'lot', s.cafes[0] + 2);
    run(s, 15);
    s.buildings[s.cafes[0]]!.joy = 0.001;
    s.noises.push({ x: 7.5, y: 4.5, loud: 0.5 });
    run(s, 1);
    expect(s.buildings[s.cafes[0]]).toMatchObject({ guests: 0, seated: false });
    expect(s.buildings[s.cafes[0]]!.sulk).toBeGreaterThan(0);
  });

  it('attracts more pigeons the more guests there are', () => {
    const s = quiet();
    expect(crumbs(s)).toBe(0);
    run(s, 15);
    expect(crumbs(s)).toBeCloseTo(3 * DISTRICT.crumbs);
  });

  it('soils parked cars faster than anything else', () => {
    const lost = (kind: 'lot' | 'strips'): number => {
      const s = quiet();
      const tile = s.core + 3;
      place(s, kind, tile);
      pigeonAt(s, 16.5, 8.5);
      run(s, 1);
      return SPECS[kind].hp - s.buildings[tile]!.hp;
    };
    expect(lost('lot')).toBeCloseTo(lost('strips') * LOT.soils);
  });

  it('keeps things glowing after a glowing pigeon has left, until they are scrubbed', () => {
    const s = quiet();
    const tile = s.cafes[0];
    run(s, 15);
    expect(s.buildings[tile]!.seated).toBe(true);
    pigeonAt(s, (tile % DISTRICT.cols) + 0.5, Math.floor(tile / DISTRICT.cols) + 0.5, 'glowing');
    step(s);
    s.pigeons = [];
    const { hp } = s.buildings[tile]!;
    run(s, 10);
    expect(s.buildings[tile]!.hp).toBeCloseTo(hp - 10);
    expect(s.buildings[tile]!.seated).toBe(false);
    expect(scrub(s, tile)).toBeNull();
    run(s, 15);
    expect(s.buildings[tile]).toMatchObject({ hp: SPECS.cafe.hp, glows: false, seated: true });
  });

  it('does not let the courtyard recover while it glows', () => {
    const s = quiet();
    Object.assign(s.buildings[s.core]!, { hp: 100, glows: true });
    run(s, 10);
    expect(s.buildings[s.core]!.hp).toBeCloseTo(90);
    s.buildings[s.core]!.glows = false;
    run(s, 10);
    expect(s.buildings[s.core]!.hp).toBeCloseTo(100);
  });

  it('announces glowing pigeons a full minute ahead', () => {
    const { special, notices } = DISTRICT;
    const from = special.find((x) => x.breed === 'glowing')!.from;
    expect(notices!.some((n) => n.at <= from - 60 && /glow/.test(n.text))).toBe(true);
  });

  it('upgrades only a clean enough sprinkler, only once and only where there is disinfectant', () => {
    const s = quiet();
    const tile = s.core + 2;
    expect(disinfect(s, tile)).toMatch(/sprinkler/);
    place(s, 'sprinkler', tile);
    s.buildings[tile]!.overrun = true;
    expect(disinfect(s, tile)).toMatch(/Scrub/);
    s.buildings[tile]!.overrun = false;
    s.money = DISINFECTANT.cost - 1;
    expect(disinfect(s, tile)).toMatch(/Not enough/);
    s.money = 200;
    expect(disinfect(s, tile)).toBeNull();
    expect(s.money).toBe(200 - DISINFECTANT.cost);
    expect(disinfect(s, tile)).toMatch(/already/);
    s.buildings[tile]!.hp = 5;
    scrub(s, tile);
    run(s, SCRUB.item);
    expect(s.buildings[tile]!.treated).toBe(true);
    const { money } = s;
    sell(s, tile);
    expect(s.money).toBe(money + (SPECS.sprinkler.cost + DISINFECTANT.cost) / 2);
    const early = start(COURTYARD, 1);
    early.money = 1000;
    place(early, 'sprinkler', early.core + 2);
    expect(disinfect(early, early.core + 2)).toMatch(/no disinfectant/);
  });

  it('cleans one glowing thing in reach every 3 seconds, the courtyard included', () => {
    const s = quiet();
    const tile = s.core + 2;
    place(s, 'sprinkler', tile);
    disinfect(s, tile);
    place(s, 'planter', tile + 1);
    for (const t of [s.core, tile + 1, s.cafes[0]]) s.buildings[t]!.glows = true;
    const glowing = (): number => s.buildings.filter((b) => b?.glows).length;
    run(s, 3);
    expect(glowing()).toBe(2);
    run(s, 3);
    expect(glowing()).toBe(1);
    run(s, 6);
    expect(s.buildings[s.cafes[0]]!.glows).toBe(true);
  });

  it('scares glowing pigeons three times as fast, and others a little less', () => {
    const nerves = (breed: Breed): number => {
      const s = quiet();
      place(s, 'sprinkler', s.core + 2);
      disinfect(s, s.core + 2);
      pigeonAt(s, 17.5, 8.5, breed);
      run(s, 0.5);
      return BIRDS[breed].nerve - s.pigeons[0].nerve;
    };
    expect(nerves('regular')).toBeCloseTo(4);
    expect(nerves('glowing')).toBeCloseTo(12);
  });

  it('is the only thing that scares glowing pigeons', () => {
    for (const kind of ['owl', 'sprinkler', 'hose', 'cat', 'radio'] as const) {
      const nerve = (breed: Breed): number => {
        const s = quiet();
        s.money = 1000;
        expect(place(s, kind, s.core + 2, 0)).toBeNull();
        pigeonAt(s, 17.5, 8.5, breed);
        run(s, 6);
        return BIRDS[breed].nerve - (s.pigeons[0]?.nerve ?? 0);
      };
      expect([kind, nerve('glowing')]).toEqual([kind, 0]);
      expect([kind, nerve('regular') > 0]).toEqual([kind, true]);
    }
    const s = quiet();
    pigeonAt(s, 17.5, 8.5, 'glowing');
    clap(s, 17.5, 8.5);
    expect(s.pigeons[0].nerve).toBe(BIRDS.glowing.nerve);
  });

  it('goes for glowing pigeons first', () => {
    const s = quiet();
    place(s, 'sprinkler', s.core + 2);
    disinfect(s, s.core + 2);
    pigeonAt(s, 16.5, 8.5, 'regular');
    pigeonAt(s, 18, 8.5, 'glowing');
    run(s, 0.5);
    expect(s.pigeons.map((p) => p.nerve < BIRDS[p.breed].nerve)).toEqual([false, true]);
  });
});

describe('cake, bins and happy hour', () => {
  /** A guest at a table in the courtyard, without pigeons. */
  const visit = (): { s: Siege; chair: number } => {
    const s = start({ ...COURTYARD, trickle: [0, 0], gangs: { every: 999, size: 0, grows: 0 }, flocks: [{ at: 420, size: 1, sides: 1 }] }, 1);
    s.money = 5000;
    const chair = s.core + 3;
    place(s, 'table', chair + 1);
    place(s, 'chair', chair);
    while (!s.buildings[chair]!.seated) step(s);
    return { s, chair };
  };

  it('let guests near a counter pay more and drop more, however many counters there are', () => {
    const { s, chair } = visit();
    expect([payOf(s, chair), crumbs(s)]).toEqual([4, COURTYARD.crumbs]);
    place(s, 'cake', chair - 1);
    expect(payOf(s, chair)).toBe(Math.round(4 * CAKE.pays));
    expect(crumbs(s)).toBeCloseTo(CAKE.crumbs * COURTYARD.crumbs);
    place(s, 'cake', chair + COLS_YARD);
    expect(payOf(s, chair)).toBe(Math.round(4 * CAKE.pays));
    for (const t of [chair - 1, chair + COLS_YARD]) s.buildings[t]!.overrun = true;
    expect(payOf(s, chair)).toBe(4);
    place(s, 'cake', chair + 4);
    expect(payOf(s, chair)).toBe(4);
  });

  it('take crumbs away until the bin is full, and scrubbing empties it for free', () => {
    const { s, chair } = visit();
    const bin = chair + 2;
    place(s, 'bin', bin);
    expect(crumbs(s)).toBe(0);
    run(s, 10);
    expect(s.buildings[bin]!.fill).toBeCloseTo(10);
    s.buildings[bin]!.fill = BIN.holds;
    expect(crumbs(s)).toBeCloseTo((1 + BIN.overflow) * COURTYARD.crumbs);
    const { money } = s;
    expect(scrub(s, bin)).toBeNull();
    expect(s.money).toBe(money);
    s.money = 0;
    s.buildings[chair]!.timer = 0;
    run(s, SCRUB.item + 0.1);
    expect(s.buildings[bin]!.fill).toBeLessThan(1);
    expect(crumbs(s)).toBe(0);
    place(s, 'bin', chair - 1);
    s.buildings[bin]!.fill = 0;
    expect(scrub(s, bin)).toMatch(/empty/);
  });

  it('are emptied by the janitor before they are full', () => {
    const { s, chair } = visit();
    place(s, 'bin', chair + 2);
    place(s, 'janitor', chair + 4);
    s.buildings[chair + 2]!.fill = BIN.holds * BIN.notices;
    run(s, 8);
    expect(s.buildings[chair + 2]!.fill).toBeLessThan(10);
  });

  it('double what guests pay and how many pigeons come, for a while and not again at once', () => {
    const { s, chair } = visit();
    const [pay, drop] = [payOf(s, chair), crumbs(s)];
    expect(happyHour(s)).toBeNull();
    expect([payOf(s, chair), crumbs(s)]).toEqual([pay * PARTY.pays, drop * PARTY.pigeons]);
    expect(payOf(s, s.core)).toBe(s.corePay);
    expect(happyHour(s)).toMatch(/already/);
    run(s, PARTY.lasts);
    expect(crumbs(s)).toBe(drop);
    expect(happyHour(s)).toMatch(/rest/);
    run(s, PARTY.every - PARTY.lasts);
    expect(happyHour(s)).toBeNull();
  });

  it('need guests, and no last flock', () => {
    expect(happyHour(start(BALCONY, 1))).toMatch(/not allow/);
    expect(happyHour(start(ROOF, 1))).toMatch(/guests/);
    const { s } = visit();
    s.tick = COURTYARD.end * TPS;
    expect(happyHour(s)).toMatch(/last flock/);
  });

  it('send larger groups during a happy hour', () => {
    const arrivals = (happy: boolean): number => {
      const s = start({ ...ROOF, trickle: [0, 0], crumbs: 0, flocks: [{ at: 360, size: 1, sides: 1 }] }, 1);
      if (happy) s.partyUntil = 1e6;
      run(s, ROOF.gangs.every);
      return s.pigeons.length;
    };
    expect(arrivals(true)).toBe(arrivals(false) * PARTY.pigeons);
  });
});
