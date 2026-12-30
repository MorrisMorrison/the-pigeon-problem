import { describe, expect, it } from 'vitest';
import { CARDS, cardOf, CHOICES, combine, draw, OFFERED, offers, PLAIN, type CardId } from '../src/cards';
import { CLAP_RADIUS, SPECS, TPS } from '../src/data';
import { LEVELS } from '../src/levels';
import { createRng } from '../src/rng';
import { choose, clapRadius, limit, newSiege, place, price, reachOf, sell, step, take, type Siege } from '../src/sim';

const IDS = Object.keys(CARDS) as CardId[];
const [BALCONY, ROOF, , , CITY] = LEVELS;
/** Nobody defends here, so what must not fall stays clean by itself. */
const run = (s: Siege, seconds: number): void => {
  for (let i = 0; i < seconds * TPS; i++) {
    s.buildings[s.core]!.hp = SPECS.core.hp;
    step(s);
  }
};

describe('cards', () => {
  it('each have a good and a bad side, and change something', () => {
    for (const id of IDS) {
      const { good, bad, mods } = cardOf(id);
      expect(good && bad, id).toBeTruthy();
      expect(Object.keys(mods).length, id).toBeGreaterThan(1);
    }
  });

  it('add up', () => {
    expect(combine([])).toEqual(PLAIN);
    const both = combine(['buffet', 'earplugs', 'cats']);
    expect(both.pay).toBeCloseTo(1.25 * 0.85);
    expect(both.cats).toBe(1);
  });

  it('are different ones that suit the level, and never one that is held', () => {
    for (let seed = 0; seed < 50; seed++) {
      const found = draw(BALCONY, ['water'], createRng(seed));
      expect(new Set(found).size).toBe(CHOICES);
      for (const id of ['water', 'cats', 'diet', 'coffee'] as CardId[]) expect(found).not.toContain(id);
    }
  });

  it('are offered after every flock, in quiet moments, and enough of them', () => {
    expect(LEVELS.map((l) => offers(l).length)).toEqual(LEVELS.map((l) => l.flocks.length - 1));
    for (const level of LEVELS) {
      for (const at of offers(level)) expect(level.flocks.some((f) => f.at > at && f.at - at < 20)).toBe(false);
      let held: CardId[] = [];
      for (const _ of offers(level)) held = [...held, draw(level, held, createRng(1))[0]];
      expect(draw(level, held, createRng(1))).toHaveLength(CHOICES);
    }
  });

  it('stop time until one is chosen', () => {
    const s = newSiege(BALCONY, 1, 0, true);
    run(s, 200);
    expect(s.tick).toBe((BALCONY.flocks[0].at + OFFERED) * TPS);
    expect(s.offer).toHaveLength(CHOICES);
    expect(choose(s, IDS.find((id) => !s.offer!.includes(id))!)).toBe(false);
    const [id] = s.offer!;
    expect(choose(s, id)).toBe(true);
    expect(s.cards).toEqual([id]);
    step(s);
    expect(s.tick).toBe((BALCONY.flocks[0].at + OFFERED) * TPS + 1);
  });

  it('do not appear in games without them', () => {
    const s = newSiege(BALCONY, 1);
    run(s, 160);
    expect(s.offer).toBeNull();
  });

  it('change reach, prices, limits, money and the flocks still to come', () => {
    const s = newSiege(ROOF, 1);
    run(s, 61);
    for (const id of ['water', 'hands', 'cats', 'bulk', 'quiet'] as CardId[]) take(s, id);
    expect(reachOf(s, 'sprinkler')).toBe(SPECS.sprinkler.radius + 1);
    expect(clapRadius(s)).toBeCloseTo(CLAP_RADIUS + 0.7);
    expect(limit(s, 'cat')).toBe(3);
    expect(price(s, 'sprinkler')).toBe(40);
    expect(price(s, 'chair')).toBe(30);
    expect(s.flocks.map((f) => f.size)).toEqual(ROOF.flocks.map((f, i) => (i === 0 ? f.size : Math.round(f.size * 1.1))));
    const { money } = s;
    take(s, 'grant');
    expect(s.money).toBe(money + ROOF.startMoney / 2);
  });

  it('never make it pay to sell what was bought before', () => {
    for (const kind of CITY.items) {
      const s = newSiege(CITY, 1);
      s.money = 1e5;
      const tile = s.core + 2;
      const cost = price(s, kind);
      expect(place(s, kind, tile)).toBeNull();
      for (const id of IDS) if (id !== 'grant') take(s, id);
      const { money } = s;
      expect(sell(s, tile)).toBeNull();
      expect(s.money - money, kind).toBeLessThan(cost);
    }
  });
});
