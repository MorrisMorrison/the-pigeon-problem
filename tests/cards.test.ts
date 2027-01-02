import { describe, expect, it } from 'vitest';
import { CARDS, cardOf, CHOICES, combine, draw, GROWTH, nextRank, OFFERED, offers, PLAIN, RUSH, type CardId } from '../src/cards';
import { BIRDS, CLOUD, DROPS, SPECS, TPS, type Breed, type Kind } from '../src/data';
import { reachOf } from '../src/strength';
import { LEVELS } from '../src/levels';
import { createRng } from '../src/rng';
import { choose, clap, clapRadius, newSiege, place, reroll, step, take, type Pigeon, type Siege } from '../src/sim';

const IDS = Object.keys(CARDS) as CardId[];
const [BALCONY, ROOF] = LEVELS;
/** Nobody defends here, so what must not fall stays clean by itself. */
const run = (s: Siege, seconds: number): void => {
  for (let i = 0; i < seconds * TPS; i++) {
    s.buildings[s.core]!.hp = SPECS.core.hp;
    step(s);
  }
};
/** An empty roof with money and these cards, on which nobody arrives. */
const quiet = (...cards: CardId[]): Siege => {
  const s = newSiege(ROOF, 1);
  s.spawnDebt = -1e6;
  s.money = 1e5;
  s.dirt.fill(0);
  for (const id of cards) take(s, id);
  return s;
};
const pigeonAt = (s: Siege, x: number, y: number, breed: Breed = 'regular'): Pigeon => {
  s.pigeons.push({ x, y, ox: 0, oy: 0, nerve: BIRDS[breed].nerve, breed, fleeing: false, soiling: false, left: false });
  return s.pigeons.at(-1)!;
};
const at = (x: number, y: number): number => x + y * ROOF.cols;

describe('cards', () => {
  it('all change something with every rank', () => {
    for (const id of IDS) for (const { text, mods, boost } of cardOf(id).ranks) {
      expect(text, id).toBeTruthy();
      if (id !== 'rush') expect(Object.keys({ ...mods, ...boost }).length, id).toBeGreaterThan(0);
    }
  });

  it('add up rank by rank', () => {
    expect(combine([])).toEqual({ ...PLAIN, items: {} });
    expect(combine(['owl', 'owl']).items.owl).toEqual({ radius: 0.8, hit: 2.25, every: 1 });
    for (const id of IDS) if (cardOf(id).ranks.some(({ boost }) => boost)) expect(cardOf(id).item, id).toBeDefined();
    expect(combine(['wet', 'cat', 'wet']).wetSlow).toBeCloseTo(0.3);
    expect(combine(['scare', 'scare']).scare).toBeCloseTo(1.15 ** 2);
    expect(combine(['cat', 'cat', 'cat']).tuna).toBe(1);
    expect(nextRank(['cat', 'cat', 'cat'], 'cat')).toBeNull();
  });

  it('are different ones that suit the level, with at most one deal', () => {
    for (let seed = 0; seed < 200; seed++) {
      const found = draw(BALCONY, ['nozzle', 'nozzle', 'nozzle'], new Set<Kind>(), true, createRng(seed));
      expect(new Set(found).size).toBe(CHOICES);
      expect(found.filter((id) => cardOf(id).deal).length).toBeLessThanOrEqual(1);
      for (const id of ['nozzle', 'cat', 'planter', 'fat', 'rush'] as CardId[]) expect(found).not.toContain(id);
    }
  });

  it('never run out in any level', () => {
    for (const level of LEVELS) for (let seed = 0; seed < 20; seed++) {
      const held: CardId[] = [];
      for (const _ of offers(level)) held.push(draw(level, held, new Set<Kind>(), false, createRng(seed))[0]);
      expect(draw(level, held, new Set<Kind>(), true, createRng(seed))).toHaveLength(CHOICES);
    }
  });

  it('stop time until one is chosen, and others can be asked for once', () => {
    const s = newSiege(BALCONY, 1, 0, true);
    run(s, 200);
    const then = (BALCONY.flocks[0].at + OFFERED) * TPS;
    expect(s.tick).toBe(then);
    const first = s.offer!;
    expect(reroll(s)).toBe(true);
    for (const id of first) expect(s.offer).not.toContain(id);
    expect(reroll(s)).toBe(false);
    expect(choose(s, first[0])).toBe(false);
    const [id] = s.offer!;
    expect(choose(s, id)).toBe(true);
    expect([s.offer, s.cards]).toEqual([null, [id]]);
    step(s);
    expect(s.tick).toBe(then + 1);
  });

  it('do not appear in games without them', () => {
    const s = newSiege(BALCONY, 1);
    run(s, 160);
    expect(s.offer).toBeNull();
  });

  it('bring more pigeons, and rush hour brings two choices', () => {
    const s = newSiege(ROOF, 1, 0, true);
    run(s, 100);
    s.offer = ['rush'];
    choose(s, 'rush');
    const larger = Math.round(ROOF.flocks[1].size * GROWTH);
    expect(s.flocks.map((f) => f.size).slice(0, 3)).toEqual([ROOF.flocks[0].size, Math.round(larger * RUSH), Math.round(ROOF.flocks[2].size * GROWTH)]);
    run(s, 60);
    choose(s, s.offer![0]);
    expect(s.offer).toHaveLength(CHOICES);
    choose(s, s.offer![0]);
    expect(s.offer).toBeNull();
    expect(s.cards).toHaveLength(3);
  });
});

describe('upgrades', () => {
  it('let sprinklers hit more pigeons, and finally everybody', () => {
    const hits = (...cards: CardId[]): number => {
      const s = quiet(...cards);
      place(s, 'sprinkler', at(3, 9));
      for (let i = 0; i < 6; i++) pigeonAt(s, 4.5, 9.5);
      run(s, SPECS.sprinkler.every);
      return s.pigeons.filter((p) => p.nerve < BIRDS.regular.nerve).length;
    };
    expect([hits(), hits('nozzle'), hits('nozzle', 'nozzle'), hits('nozzle', 'nozzle', 'nozzle')]).toEqual([1, 2, 3, 6]);
  });

  it('let cats leave a cloud that scares for a while', () => {
    const s = quiet('cat', 'cat', 'cat');
    place(s, 'cat', at(3, 9));
    pigeonAt(s, 5.5, 9.5).nerve = 1e9;
    for (let i = 0; i < 10 * TPS && !s.clouds.length; i++) run(s, 1 / TPS);
    expect(s.clouds).toHaveLength(1);
    const [cloud] = s.clouds;
    s.buildings[at(3, 9)] = null;
    s.pigeons = [];
    const p = pigeonAt(s, cloud.x, cloud.y, 'fat');
    run(s, 1);
    expect(p.nerve).toBeLessThan(BIRDS.fat.nerve);
    run(s, CLOUD.lasts);
    expect(s.clouds).toHaveLength(0);
  });

  it('make owls reach further, and freeze pigeons in the end', () => {
    expect(reachOf(quiet('owl'), 'owl')).toBeCloseTo(SPECS.owl.radius + 0.4);
    const s = quiet('owl', 'owl', 'owl');
    place(s, 'owl', at(3, 9));
    const p = pigeonAt(s, 4.9, 9.5, 'fat');
    let stiff = false;
    for (let i = 0; i < 3 * TPS; i++) {
      run(s, 1 / TPS);
      stiff ||= (p.stiff ?? 0) > s.tick;
    }
    expect(stiff).toBe(true);
  });

  it('make pigeons near strips walk back for a while', () => {
    const s = quiet('strips', 'strips', 'strips');
    place(s, 'strips', at(3, 4));
    const p = pigeonAt(s, 0.5, 6.5);
    let furthest = p.x;
    let back = 0;
    for (let i = 0; i < 12 * TPS; i++) {
      run(s, 1 / TPS);
      furthest = Math.max(furthest, p.x);
      back = Math.max(back, furthest - p.x);
    }
    expect(back).toBeGreaterThan(0.3);
  });

  it('let guests clap along', () => {
    const s = quiet('hands', 'hands', 'hands');
    expect(clapRadius(s)).toBeCloseTo(clapRadius(quiet()) + 0.8);
    place(s, 'chair', at(5, 9));
    s.buildings[at(5, 9)]!.seated = true;
    const p = pigeonAt(s, 5.5, 10.4);
    clap(s, 9.5, 9.5);
    expect(p.nerve).toBeLessThan(BIRDS.regular.nerve);
  });

  it('turn planters into cacti', () => {
    const s = quiet('planter', 'planter', 'planter');
    place(s, 'planter', at(2, 5));
    const p = pigeonAt(s, 0.5, 6.5, 'fat');
    run(s, 4);
    expect(p.nerve).toBeLessThan(BIRDS.fat.nerve);
  });

  it('make wet pigeons slower and easier to scare', () => {
    const s = quiet('wet', 'wet', 'wet');
    place(s, 'sprinkler', at(3, 9));
    const p = pigeonAt(s, 4.5, 9.5, 'fat');
    run(s, SPECS.sprinkler.every * 2);
    expect(p.nerve).toBeCloseTo(BIRDS.fat.nerve - SPECS.sprinkler.hit * 2.5);
  });

  it('spread panic from pigeon to pigeon', () => {
    const s = quiet('panic', 'panic', 'panic');
    const crowd = [0, 1, 2, 3].map((i) => pigeonAt(s, 3 + i, 9.5));
    for (const p of crowd) p.nerve = 3;
    clap(s, 1.5, 9.5);
    expect(crowd.every((p) => p.fleeing)).toBe(true);
  });

  it('pay for fat and golden pigeons', () => {
    const paid = (breed: Breed, ...cards: CardId[]): number => {
      const s = quiet(...cards);
      pigeonAt(s, 3.5, 9.5, breed).nerve = 1;
      const { money } = s;
      clap(s, 3.5, 9.5);
      return s.money - money;
    };
    expect(paid('fat')).toBe(0);
    expect(paid('fat', 'fat')).toBe(DROPS.fat * ROOF.id);
    expect(paid('golden')).toBe(DROPS.golden * ROOF.id);
  });
});
