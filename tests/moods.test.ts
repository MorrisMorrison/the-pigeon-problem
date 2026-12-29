import { describe, expect, it } from 'vitest';
import { SPECS, BOTHER, FAME, MOOD, PAY_EVERY, SULK, TPS } from '../src/data';
import { LEVELS } from '../src/levels';
import { patience, feeling, noise, satisfaction, shaded, sheltered } from '../src/moods';
import { clap, crumbs, newSiege, payOf, place, scrub, step, type Siege } from '../src/sim';

const ROOF = LEVELS[1];
const at = (x: number, y: number): number => y * ROOF.cols + x;
const run = (s: Siege, seconds: number): void => {
  for (let i = 0; i < seconds * TPS; i++) step(s);
};
/** A guest who has just sat down at a table, far away from everything. */
function visit(): { s: Siege; chair: number } {
  const s = newSiege(ROOF, 1);
  s.spawnDebt = -1000;
  s.money = 1000;
  const chair = at(4, 3);
  place(s, 'table', at(3, 3));
  place(s, 'chair', chair);
  for (let i = 0; i < 600 && !s.buildings[chair]!.seated; i++) step(s);
  expect(s.buildings[chair]!.seated).toBe(true);
  return { s, chair };
}
const pigeon = (s: Siege, x: number, y: number): void => {
  s.pigeons.push({ x, y, ox: 0, oy: 0, nerve: 1e9, breed: 'regular', fleeing: false, soiling: false, left: false });
};

describe('moods', () => {
  it('rise in peace, and happy guests pay half as much again', () => {
    const { s, chair } = visit();
    expect(payOf(s, chair)).toBe(4);
    run(s, 10);
    expect(feeling(s.buildings[chair]!.joy)).toBe('happy');
    expect(payOf(s, chair)).toBe(6);
  });

  it('sink with pigeons around, and annoyed guests pay half', () => {
    const { s, chair } = visit();
    for (let t = 0; t < 4 * TPS; t++) {
      s.pigeons = [];
      for (let k = 0; k < 3; k++) pigeon(s, 5.5, 5);
      step(s);
    }
    expect(s.buildings[chair]!.bother).toBe('pigeons');
    expect(feeling(s.buildings[chair]!.joy)).toBe('annoyed');
    expect(payOf(s, chair)).toBe(2);
  });

  it('sink with noise and with dirt close by', () => {
    const { s, chair } = visit();
    const before = s.buildings[chair]!.joy;
    noise(s, 6.5, 3.5, 0.2);
    run(s, 0.25);
    expect(s.buildings[chair]!.bother).toBe('noise');
    expect(s.buildings[chair]!.joy).toBeLessThan(before - 0.15);
    place(s, 'owl', at(5, 4));
    Object.assign(s.buildings[at(5, 4)]!, { hp: 0, overrun: true });
    run(s, 0.25);
    expect(s.buildings[chair]!.bother).toBe('dirt');
  });

  it('hear clapping, but only within reach', () => {
    const { s, chair } = visit();
    const { joy } = s.buildings[chair]!;
    clap(s, 4.5 + BOTHER.noiseReach + 0.5, 3.5);
    run(s, 0.25);
    expect(s.buildings[chair]!.joy).toBeGreaterThan(joy);
    s.clapReady = 0;
    clap(s, 6, 3.5);
    run(s, 0.25);
    expect(s.buildings[chair]!.bother).toBe('noise');
  });

  it('stay undisturbed behind planters and walls', () => {
    const { s, chair } = visit();
    place(s, 'planter', at(5, 3));
    const { joy } = s.buildings[chair]!;
    noise(s, 6.5, 3.5, 0.2);
    run(s, 0.25);
    expect(s.buildings[chair]!.joy).toBeGreaterThan(joy);
    expect(sheltered(newSiege(LEVELS[2], 1), 1.5, -1.5, 1.5, 0.5)).toBe(false);
    const yard = newSiege(LEVELS[2], 1);
    const wall = LEVELS[2].walls!.flatMap((row, y) => [...row].flatMap((c, x) => (c === '#' && x > 2 && x < 20 && y > 1 && y < 13 ? [[x, y]] : [])))[0];
    expect(sheltered(yard, wall[0] - 0.5, wall[1] + 0.5, wall[0] + 1.5, wall[1] + 0.5)).toBe(true);
  });

  it('end the visit at zero, and the chair stays empty for a while', () => {
    const { s, chair } = visit();
    noise(s, 5.5, 3.5, 5);
    run(s, 0.3);
    expect(s.buildings[chair]).toMatchObject({ seated: false, joy: 0 });
    run(s, SULK - 1);
    expect(s.guests.filter((g) => g.mood !== 'leaving')).toHaveLength(0);
    run(s, 15);
    expect(s.buildings[chair]!.seated).toBe(true);
  });

  it('are averaged over all payments for the summary', () => {
    const { s } = visit();
    expect(satisfaction(s)).toBe(0);
    run(s, PAY_EVERY + 0.1);
    expect(satisfaction(s)).toBeCloseTo(MOOD.arrives + PAY_EVERY * MOOD.recovers, 1);
  });
});

it('keeps a guest who is seated while the chair is scrubbed', () => {
  const { s, chair } = visit();
  s.buildings[chair]!.hp = 30;
  expect(scrub(s, chair)).toBeNull();
  for (let i = 0; i < 40; i++) step(s);
  expect(s.buildings[chair]!.hp).toBe(SPECS.chair.hp);
  expect(payOf(s, chair)).toBeGreaterThan(0);
});

describe('reputation', () => {
  it('grows with the mood of the guests, and then free seats are taken sooner', () => {
    const { s } = visit();
    s.flocks = [];
    const before = patience(s);
    expect(before).toBeGreaterThan(FAME.waits[0]);
    run(s, 120);
    expect(patience(s)).toBeLessThan(before);
    const arrivals = (fame: number): number => {
      const t = newSiege(ROOF, 1);
      Object.assign(t, { spawnDebt: -1000, flocks: [], money: 1e5, fame });
      for (let x = 1; x < 18; x++) place(t, 'chair', at(x, 11));
      run(t, 6);
      return t.guests.length;
    };
    expect(arrivals(1)).toBeGreaterThan(2 * arrivals(0));
  });

  it('never limits how many guests come', () => {
    const { s } = visit();
    s.flocks = [];
    s.money = 1e5;
    for (let x = 1; x < 18; x++) for (const y of [1, 11]) place(s, 'chair', at(x, y));
    for (let t = 0; t < 120 * TPS; t++) {
      s.pigeons = [];
      step(s);
    }
    expect(s.buildings.filter((b) => b?.seated)).toHaveLength(35);
    expect(crumbs(s)).toBeCloseTo(35 * ROOF.crumbs);
  });

  it('suffers from everyone who leaves in anger', () => {
    const { s } = visit();
    const { fame } = s;
    noise(s, 5.5, 3.5, 5);
    run(s, 0.3);
    expect(s.fame).toBeLessThan(fame);
  });
});

describe('gulls', () => {
  const gull = (s: Siege, x: number, y: number): void => {
    pigeon(s, x, y);
    Object.assign(s.pigeons.at(-1)!, { breed: 'gull', nerve: 60 });
  };

  it('fly over planters, take the food of a guest and leave with it', () => {
    const { s, chair } = visit();
    for (const [x, y] of [[5, 2], [5, 3], [5, 4], [4, 2], [4, 4]]) place(s, 'planter', at(x, y));
    const { joy } = s.buildings[chair]!;
    gull(s, 7.5, 3.5);
    run(s, 2);
    expect(s.buildings[chair]!.joy).toBeLessThan(joy - 0.2);
    expect(s.scared).toBe(0);
    expect(s.pigeons.every((p) => p.fleeing)).toBe(true);
  });

  it('leave guests near a parasol alone, unless the parasol is overrun', () => {
    const { s, chair } = visit();
    place(s, 'parasol', at(4, 2));
    expect(shaded(s, chair)).toBe(true);
    gull(s, 9.5, 3.5);
    run(s, 1);
    expect(s.pigeons[0].loot).toBeUndefined();
    s.buildings[at(4, 2)]!.overrun = true;
    expect(shaded(s, chair)).toBe(false);
  });

  it('are what a kite goes for first', () => {
    const { s } = visit();
    place(s, 'kite', at(12, 9));
    s.pigeons = [];
    pigeon(s, 12.5, 8.5);
    gull(s, 12.5, 5.5);
    const [near, far] = s.pigeons;
    run(s, 1.1);
    expect(near.nerve).toBe(1e9);
    expect(far.nerve).toBeLessThan(60);
  });
});
