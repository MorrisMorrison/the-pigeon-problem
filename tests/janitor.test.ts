import { describe, expect, it } from 'vitest';
import { JANITOR, SPECS, TPS } from '../src/data';
import { LEVELS } from '../src/levels';
import { limit, newSiege, place, step, type Siege } from '../src/sim';
import { LINES, Mouth, SILENCE } from '../src/voices';

const ROOF = LEVELS[1];
const at = (x: number, y: number): number => y * ROOF.cols + x;
const HOME = at(4, 4);
const run = (s: Siege, seconds: number): void => {
  for (let i = 0; i < seconds * TPS; i++) step(s);
};
/** A janitor on a roof without pigeons. */
function hired(): Siege {
  const s = newSiege(ROOF, 1);
  s.spawnDebt = -1000;
  s.money = 1000;
  expect(place(s, 'janitor', HOME)).toBeNull();
  return s;
}
const soil = (s: Siege, tile: number): void => {
  place(s, 'owl', tile);
  Object.assign(s.buildings[tile]!, { hp: 0, overrun: true });
};

describe('janitor', () => {
  it('walks to what is overrun and cleans it for free', () => {
    const s = hired();
    soil(s, at(8, 4));
    const { money } = s;
    s.effects = [];
    run(s, 6);
    expect(s.buildings[at(8, 4)]).toMatchObject({ overrun: false, hp: SPECS.owl.hp });
    expect([s.swept, s.scrubs]).toEqual([1, 0]);
    expect(s.money).toBeGreaterThanOrEqual(money);
    expect(s.effects).toContainEqual({ type: 'say', occasion: 'sweep', home: HOME });
  });

  it('leaves alone what is clean enough', () => {
    const s = hired();
    place(s, 'owl', at(8, 4));
    s.buildings[at(8, 4)]!.hp = SPECS.owl.hp * 0.8;
    run(s, 10);
    expect(s.swept).toBe(0);
  });

  it('takes a break in his closet after some work, and then goes on', () => {
    const s = hired();
    for (let k = 0; k <= JANITOR.stamina; k++) soil(s, at(6 + k, 4));
    const janitor = s.buildings[HOME]!.janitor!;
    for (let i = 0; i < 90 * TPS && janitor.mood !== 'break'; i++) step(s);
    expect([janitor.mood, s.swept]).toEqual(['break', JANITOR.stamina]);
    expect([Math.floor(janitor.x), Math.floor(janitor.y)]).toEqual([4, 4]);
    run(s, JANITOR.pause - 1);
    expect(s.swept).toBe(JANITOR.stamina);
    run(s, 15);
    expect(s.swept).toBe(JANITOR.stamina + 1);
  });

  it('cleans droppings when nothing else is dirty, and tires less of it', () => {
    const s = hired();
    s.dirt[at(8, 4)] = 3;
    s.dirt[at(9, 4)] = 1;
    run(s, 6);
    expect([s.dirt[at(8, 4)], s.dirt[at(9, 4)], s.swept]).toEqual([0, 0, 1]);
    expect(s.buildings[HOME]!.janitor!.done).toBeCloseTo(JANITOR.floorCounts);
  });

  it('cleans his own closet first', () => {
    const s = hired();
    soil(s, at(6, 4));
    Object.assign(s.buildings[HOME]!, { hp: 0, overrun: true });
    run(s, JANITOR.overrun + 1);
    expect([s.buildings[HOME]!.overrun, s.buildings[at(6, 4)]!.overrun]).toEqual([false, true]);
    expect(s.buildings[HOME]!.janitor).not.toBeNull();
  });

  it('gets a twentieth of the income, and never more than there is', () => {
    const s = hired();
    run(s, 40);
    // Whole coins only, the rest is paid later.
    expect(s.earned * JANITOR.wage - s.wages).toBeGreaterThanOrEqual(0);
    expect(s.earned * JANITOR.wage - s.wages).toBeLessThan(3);
    s.buildings[HOME]!.janitor!.due = 500;
    s.money = 3;
    run(s, JANITOR.payday);
    expect(s.money).toBeGreaterThanOrEqual(0);
  });

  it('comes alone at first, and with a colleague from the district on', () => {
    expect(LEVELS.slice(1).map((l) => limit(newSiege(l, 1), 'janitor'))).toEqual([1, 1, 2, 2]);
  });
});

describe('his remarks', () => {
  it('exist for every occasion, never twice in a row and not all the time', () => {
    for (const lines of Object.values(LINES)) expect(lines.length).toBeGreaterThan(0);
    const mouth = new Mouth();
    const first = mouth.say('hired', 0, () => 0)!;
    expect(first.text).toBe(LINES.hired[0]);
    expect(mouth.say('hired', SILENCE - 1, () => 0)).toBeNull();
    expect(mouth.say('hired', SILENCE + 1, () => 0)!.text).not.toBe(first.text);
    // Neither is a break, and it has a recording.
    for (const t of [SILENCE + 1, SILENCE + 1.5]) expect(mouth.say('break', t, () => 0.99)).toMatchObject({ text: 'Ehne roochen.', voice: expect.stringMatching(/^data:audio/) });
    // The end of a level is always worth a remark.
    expect(mouth.say('won', SILENCE + 2, () => 0)).not.toBeNull();
    expect(mouth.say('sweep', 100, () => 0.9)).toBeNull();
  });
});
