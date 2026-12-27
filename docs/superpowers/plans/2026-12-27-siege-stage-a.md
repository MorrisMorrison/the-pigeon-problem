# Siege Stage A (Levels 1 and 2): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two playable levels, balcony and roof terrace, joined by the zoom-out, with saved progress.

**Architecture:** The prototype in `src/siege/` becomes the whole game. The simulation takes a level from a table instead of fixed numbers. Progress, camera and hints are small pure modules; `main.ts` ties them to the page.

**Tech Stack:** TypeScript 7, Vite 8 with vite-plugin-singlefile, Vitest 5, Canvas 2D. No game engine, no runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-27-siege-design.md`, stage A

All code below was run in a scratch copy before this plan was written: type check, tests and build passed, and win, zoom, level 2, reload and a damaged save were tried with real clicks in headless Chrome.

## Global Constraints

- Project folder: `C:\Users\Morris Morrison\projects\the-pigeon-problem`. All paths are relative to it.
- Work on the local branch `siege-levels`, cut from `siege-prototype`. The calm version stays on `stage-1-prototype`.
- Stage A contains only: levels 1 and 2, regular and fat pigeons, chair, café table, sprinkler, owl, planter, clap, scrub, sell, zoom-out, cleanliness, saving. No radio, walls, nests or glowing pigeons.
- The build is one HTML file that opens with a double-click. No server, account or internet.
- Fixed steps of 1/20 second. The same level, seed and actions always give the same result.
- `data`, `levels`, `rng`, `sim`, `progress`, `zoom` and `hints` never touch the page, the clock or `Math.random`.
- Pixel art is scaled by whole numbers, except during the camera move and in very narrow windows.
- Game text is in English and completely serious. No pigeon is ever hurt.
- This is the user's gaming PC: do not start dev servers or open windows. `npm test` and `npm run build` are fine.
- Do not create a GitHub repository without the user's OK.

## File Structure

| File | Responsibility |
|---|---|
| `src/data.ts` | Items, pigeons and shared numbers |
| `src/levels.ts` | One table entry per level |
| `src/sim.ts` | A running level: state, player actions, steps |
| `src/progress.ts` | Won levels, cleanliness, loading and saving |
| `src/zoom.ts` | Camera for the move between levels |
| `src/hints.ts` | The three lines of help in level 1 |
| `src/render.ts` | Draws a level, a defended place and the camera move |
| `src/main.ts`, `src/style.css`, `index.html` | Page, letters, tools, clicks, frame loop |
| `src/rng.ts`, `src/sprites.ts` | Unchanged |
| `tests/player.ts` | The simulated player used by the balance test |

---

### Task 1: Clear out both prototypes and add the level table

**Files:**
- Delete: everything of the calm version and `src/siege/` with its tests
- Create: `src/data.ts`, `src/levels.ts`
- Modify: `package.json`
- Test: `tests/levels.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces: `SPECS`, `TPS`, `type Kind`, `type Buildable`, `type Side` from `data`; `LEVELS: Level[]`, `interface Level`, `interface Flock` from `levels`

- [ ] **Step 1: Branch and delete what is replaced**

```bash
git switch -c siege-levels
git rm -r -q index.html siege.html vite.siege.config.ts src/siege src/data.ts src/board.ts src/sim.ts src/game.ts src/playback.ts src/render.ts src/report.ts src/main.ts src/style.css
git rm -q tests/board.test.ts tests/sim.test.ts tests/game.test.ts tests/balance.test.ts tests/playback.test.ts tests/report.test.ts tests/sprites.test.ts tests/siege.test.ts tests/siege-balance.test.ts tests/siege-player.ts tests/siege-sprites.test.ts
sed -i 's/ && vite build --config vite.siege.config.ts//' package.json
```

`src/rng.ts`, `src/sprites.ts` and `tests/rng.test.ts` stay.

- [ ] **Step 2: Write the failing test**

`tests/levels.test.ts`:

```ts
import { expect, it } from 'vitest';
import { LEVELS } from '../src/levels';

it('numbers the levels 1, 2, ... in order', () => {
  expect(LEVELS.map((l) => l.id)).toEqual(LEVELS.map((_, i) => i + 1));
});

it.each(LEVELS)('$name makes sense', (level) => {
  const [col, row] = level.centre;
  expect(col >= 0 && col < level.cols && row >= 0 && row < level.rows).toBe(true);
  expect(level.items).toContain('chair');
  const times = level.flocks.map((f) => f.at);
  expect(times).toEqual([...times].sort((a, b) => a - b));
  // The last flock needs time to arrive and matter.
  expect(times.at(-1)!).toBeLessThanOrEqual(level.end - 45);
  for (const flock of level.flocks) expect(flock.sides).toBeLessThanOrEqual(level.sides.length);
});

it('never takes an item away again', () => {
  for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i].items).toEqual(expect.arrayContaining(LEVELS[i - 1].items));
});
```

- [ ] **Step 3: Run it to make sure it fails**

Run: `npx vitest run tests/levels.test.ts`
Expected: FAIL, `../src/levels` cannot be found

- [ ] **Step 4: Implement**

`src/data.ts`:

```ts
export const TPS = 20;

/** The core is what the level is about: breakfast first, later the place defended before. */
export type Kind = 'core' | 'chair' | 'table' | 'planter' | 'owl' | 'sprinkler';
export type Buildable = Exclude<Kind, 'core'>;
export type Side = 'north' | 'east' | 'south' | 'west';

export interface Spec {
  name: string;
  hint: string;
  cost: number;
  /** How much dirt it can take before it is overrun. */
  hp: number;
  /** Money every PAY_EVERY seconds. */
  pay: number;
  /** Range in tiles. 0 means it does not defend. */
  radius: number;
  /** Nerve taken per hit. */
  hit: number;
  /** Seconds between hits. */
  every: number;
  /** Hits every pigeon in range instead of the nearest one. */
  all: boolean;
}

const plain = { pay: 0, radius: 0, hit: 0, every: 0, all: false };

export const SPECS: Record<Kind, Spec> = {
  core: { ...plain, name: 'Core', hint: '', cost: 0, hp: 200, pay: 4 },
  chair: { ...plain, name: 'Chair', hint: 'Pays 2 every 4 s', cost: 30, hp: 40, pay: 2 },
  table: { ...plain, name: 'Café table', hint: 'Pays 6 every 4 s', cost: 100, hp: 60, pay: 6 },
  planter: { ...plain, name: 'Planter', hint: 'Blocks the way', cost: 8, hp: 100 },
  owl: { ...plain, name: 'Plastic owl', hint: 'Unsettles all close by', cost: 45, hp: 60, radius: 1.9, hit: 2, every: 0.5, all: true },
  sprinkler: { ...plain, name: 'Sprinkler', hint: 'Long range, one at a time', cost: 60, hp: 45, radius: 4, hit: 5, every: 0.5 },
};

export const PAY_EVERY = 4;
/** What a perfectly clean earlier place adds to the pay of the core. */
export const CLEAN_BONUS = 4;

export const NERVE = 10;
export const FAT_NERVE = 45;
export const WALK = 1.1;
export const FAT_WALK = 0.7;
export const FLEE = 9;
/** Dirt per second on whatever the pigeon stands next to. */
export const SOIL = 3;
export const FAT_SOIL = 9;

/** An overrun piece of furniture sends out a pigeon this often. */
export const ROOST_EVERY = 5;
export const SCRUB_SHARE = 0.4;
export const SELL_SHARE = 0.5;

export const CLAP_RADIUS = 1.8;
export const CLAP_HIT = 10;
export const CLAP_EVERY = 2;

/** The first single pigeon does not come earlier than this. */
export const FIRST_PIGEON = 4;
export const WARNING = 20;
```

`src/levels.ts`:

```ts
import type { Buildable, Side } from './data';

export interface Flock {
  at: number;
  size: number;
  /** From how many of the level's sides it comes at once. */
  sides: number;
}

export interface Level {
  /** Counts from 1. Also the key in the saved progress. */
  id: number;
  name: string;
  /** What is defended, as in "Breakfast 80%". */
  core: string;
  cols: number;
  rows: number;
  /** Column and row of the core. */
  centre: [number, number];
  /** Seconds to hold out. One second is one minute on the clock. */
  end: number;
  startMoney: number;
  items: Buildable[];
  /** Where pigeons can come from. */
  sides: Side[];
  /** Single pigeons per second: at the start, and added per minute. */
  trickle: [number, number];
  /** From this second on, this share of pigeons is fat. */
  fat: { from: number; share: number } | null;
  flocks: Flock[];
  floor: 'balcony' | 'roof';
  intro: string[];
  won: string;
  lost: string;
}

export const LEVELS: Level[] = [
  {
    id: 1,
    name: 'The balcony',
    core: 'Breakfast',
    cols: 11,
    rows: 7,
    centre: [5, 2],
    end: 240,
    startMoney: 90,
    items: ['chair', 'sprinkler'],
    sides: ['south'],
    trickle: [0.06, 0.25],
    fat: null,
    flocks: [
      { at: 60, size: 6, sides: 1 },
      { at: 120, size: 20, sides: 1 },
      { at: 180, size: 190, sides: 1 },
    ],
    floor: 'balcony',
    intro: [
      'Breakfast is served on the balcony. Defend it until 12:00. The pigeons have been informed.',
      'Chairs bring paying guests. That money buys sprinklers.',
      'Anything that gets overrun stops working, and an overrun chair sends out more pigeons. Scrub it to win it back.',
    ],
    won: 'The balcony is yours. Building management notes that you also have a roof.',
    lost: 'Building management regrets the croissant.',
  },
  {
    id: 2,
    name: 'The roof terrace',
    core: 'Balcony',
    cols: 19,
    rows: 13,
    centre: [9, 6],
    end: 360,
    startMoney: 130,
    items: ['chair', 'table', 'sprinkler', 'owl', 'planter'],
    sides: ['north', 'east', 'south', 'west'],
    trickle: [0.25, 0.4],
    fat: { from: 150, share: 0.08 },
    flocks: [
      { at: 60, size: 14, sides: 1 },
      { at: 120, size: 35, sides: 1 },
      { at: 180, size: 65, sides: 1 },
      { at: 240, size: 110, sides: 2 },
      { at: 300, size: 200, sides: 4 },
    ],
    floor: 'roof',
    intro: [
      'Your balcony is now one small part of the roof terrace. Defend it until 14:00.',
      'New: café tables pay more than chairs, owls unsettle everyone close by, and planters block the way.',
      'Up here they come from all sides. Some of them have been eating well.',
    ],
    won: 'The roof terrace is yours. Building management is reviewing its opinion of you.',
    lost: 'Building management has seen the balcony and prefers not to comment.',
  },
];
```

- [ ] **Step 5: Run the test**

Run: `npx vitest run tests/levels.test.ts`
Expected: PASS, 4 tests

- [ ] **Step 6: Commit**

```bash
git add package.json src tests
git commit -m "feat: replace both prototypes with a level table" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 2: Simulation for any level

**Files:**
- Create: `src/sim.ts`
- Test: `tests/sim.test.ts`

**Interfaces:**
- Consumes: `LEVELS`, `SPECS`, `createRng`
- Produces: `newSiege(level: Level, seed: number, cleanliness?: number): Siege`, `step(s: Siege): void`; `place(s, kind, tile)`, `scrub(s, tile)`, `sell(s, tile)`, each `string | null` (null means done); `clap(s, x, y): boolean`; `income(s)`, `cleanliness(s)`, `seconds(s)`, `scrubCost(kind)`, all `number`; `nextFlock(s)`; `flowField(buildings, cols): Int16Array`

`step` and the actions change the given state, because copying hundreds of pigeons 20 times a second would be wasteful.

- [ ] **Step 1: Write the failing test**

`tests/sim.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { SPECS, TPS } from '../src/data';
import { LEVELS } from '../src/levels';
import { clap, cleanliness, flowField, income, newSiege as start, nextFlock, place, scrub, sell, step, type Siege } from '../src/sim';

const [BALCONY, ROOF] = LEVELS;
const COLS = ROOF.cols;
const newSiege = (seed: number): Siege => start(ROOF, seed);
const CENTRE = newSiege(1).core;
const START_MONEY = ROOF.startMoney;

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
    let flow = flowField(s.buildings, COLS);
    expect(flow[CENTRE - 3]).not.toBe(CENTRE - 2);
    for (const d of [-1, 1, -COLS, COLS]) place(s, 'planter', CENTRE + d);
    flow = flowField(s.buildings, COLS);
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
    expect([...seen].some((p) => p.fat)).toBe(false);
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/sim.test.ts`
Expected: FAIL, `../src/sim` cannot be found

- [ ] **Step 3: Implement**

`src/sim.ts`:

```ts
import { createRng, type Rng } from './rng';
import * as D from './data';
import { SPECS, TPS, type Buildable, type Kind, type Side } from './data';
import type { Level } from './levels';

export interface Building {
  kind: Kind;
  hp: number;
  /** Overrun: does not work until scrubbed. Furniture becomes a roost. */
  overrun: boolean;
  timer: number;
}

export interface Pigeon {
  x: number;
  y: number;
  /** Fixed personal offset, so a crowd does not stand in one spot. */
  ox: number;
  oy: number;
  nerve: number;
  fat: boolean;
  fleeing: boolean;
  soiling: boolean;
  left: boolean;
}

/** Things that happened this step and only matter for the picture. */
export type Effect =
  | { type: 'pay'; tile: number; amount: number }
  | { type: 'water'; tile: number; x: number; y: number }
  | { type: 'ring'; x: number; y: number; radius: number }
  | { type: 'overrun'; tile: number };

export interface Siege {
  level: Level;
  /** Tile that must not be lost. */
  core: number;
  /** What the core pays, higher if the place before was left clean. */
  corePay: number;
  tick: number;
  money: number;
  buildings: (Building | null)[];
  pigeons: Pigeon[];
  outcome: 'playing' | 'won' | 'lost';
  clapReady: number;
  scared: number;
  claps: number;
  flocks: { at: number; size: number; sides: Side[] }[];
  effects: Effect[];
  rng: Rng;
  spawnDebt: number;
  /** Next tile on the way to the closest target. Null means it must be worked out again. */
  flow: Int16Array | null;
}

const build = (kind: Kind): Building => ({ kind, hp: SPECS[kind].hp, overrun: false, timer: 0 });

export const seconds = (s: Siege): number => s.tick / TPS;
export const scrubCost = (kind: Kind): number => Math.max(4, Math.round(SPECS[kind].cost * D.SCRUB_SHARE));

/** Cleanliness of the place defended before, from 0 to 1. */
export function newSiege(level: Level, seed: number, cleanliness = 0): Siege {
  const rng = createRng(seed);
  const core = level.centre[1] * level.cols + level.centre[0];
  const buildings: (Building | null)[] = Array(level.cols * level.rows).fill(null);
  buildings[core] = build('core');
  const flocks = level.flocks.map(({ at, size, sides }) => {
    const pool = [...level.sides];
    const chosen = Array.from({ length: sides }, () => pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    return { at, size, sides: chosen };
  });
  return {
    level, core, corePay: SPECS.core.pay + Math.round(D.CLEAN_BONUS * cleanliness),
    tick: 0, money: level.startMoney, buildings, pigeons: [], outcome: 'playing', clapReady: 0, scared: 0, claps: 0,
    flocks, effects: [], rng, spawnDebt: 0, flow: null,
  };
}

const payOf = (s: Siege, b: Building): number => (b.overrun ? 0 : b.kind === 'core' ? s.corePay : SPECS[b.kind].pay);

/** Money per second from everything that still works. */
export const income = (s: Siege): number => s.buildings.reduce((sum, b) => sum + (b ? payOf(s, b) : 0), 0) / D.PAY_EVERY;

/** How clean the core and all furniture are together, from 0 to 1. Defences do not count. */
export function cleanliness(s: Siege): number {
  let clean = 0;
  let total = 0;
  for (const b of s.buildings) {
    if (!b || SPECS[b.kind].pay === 0) continue;
    clean += Math.max(0, b.hp);
    total += SPECS[b.kind].hp;
  }
  return clean / total;
}

export const nextFlock = (s: Siege): Siege['flocks'][number] | undefined => s.flocks.find((f) => f.at > seconds(s));

/** Each returns null if it worked, otherwise the reason it did not. */
export function place(s: Siege, kind: Buildable, tile: number): string | null {
  if (s.buildings[tile]) return 'Something is already there.';
  if (s.money < SPECS[kind].cost) return `Not enough money. ${SPECS[kind].name} costs ${SPECS[kind].cost}.`;
  s.money -= SPECS[kind].cost;
  s.buildings[tile] = build(kind);
  s.flow = null;
  return null;
}

export function scrub(s: Siege, tile: number): string | null {
  const b = s.buildings[tile];
  if (!b) return 'Nothing to scrub here.';
  if (b.kind === 'core') return `${s.level.core} recovers by itself once it is left alone.`;
  if (b.hp >= SPECS[b.kind].hp) return 'That is clean.';
  const cost = scrubCost(b.kind);
  if (s.money < cost) return `Not enough money. Scrubbing this costs ${cost}.`;
  s.money -= cost;
  s.buildings[tile] = build(b.kind);
  s.flow = null;
  return null;
}

export function sell(s: Siege, tile: number): string | null {
  const b = s.buildings[tile];
  if (!b) return 'Nothing to sell here.';
  if (b.kind === 'core') return 'This is not for sale.';
  if (b.overrun) return 'Nobody buys it in this state. Scrub it first.';
  s.money += Math.floor(SPECS[b.kind].cost * D.SELL_SHARE);
  s.buildings[tile] = null;
  s.flow = null;
  return null;
}

export function clap(s: Siege, x: number, y: number): boolean {
  if (s.tick < s.clapReady) return false;
  s.claps++;
  s.clapReady = s.tick + D.CLAP_EVERY * TPS;
  s.effects.push({ type: 'ring', x, y, radius: D.CLAP_RADIUS });
  hitAll(s, x, y, D.CLAP_RADIUS, D.CLAP_HIT);
  return true;
}

function unsettle(s: Siege, p: Pigeon, amount: number): void {
  p.nerve -= amount;
  if (p.nerve <= 0 && !p.fleeing) {
    p.fleeing = true;
    p.soiling = false;
    s.scared++;
  }
}

function hitAll(s: Siege, x: number, y: number, radius: number, amount: number): boolean {
  let any = false;
  for (const p of s.pigeons) {
    if (p.fleeing || Math.hypot(p.x - x, p.y - y) > radius) continue;
    unsettle(s, p, amount);
    any = true;
  }
  return any;
}

function neighbours(tile: number, cols: number, tiles: number): number[] {
  const out: number[] = [];
  if (tile % cols > 0) out.push(tile - 1);
  if (tile % cols < cols - 1) out.push(tile + 1);
  if (tile >= cols) out.push(tile - cols);
  if (tile < tiles - cols) out.push(tile + cols);
  return out;
}

/**
 * Cheapest way from every tile to the closest working thing. Planters are not
 * a target, but walking through one costs as much as a detour of 10 tiles.
 */
export function flowField(buildings: (Building | null)[], cols: number): Int16Array {
  const tiles = buildings.length;
  const cost = new Float64Array(tiles).fill(Infinity);
  const next = new Int16Array(tiles).fill(-1);
  const open: number[] = [];
  buildings.forEach((b, i) => {
    if (b && !b.overrun && b.kind !== 'planter') {
      cost[i] = 0;
      open.push(i);
    }
  });
  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[best]]) best = i;
    const tile = open.splice(best, 1)[0];
    const step = buildings[tile]?.kind === 'planter' ? 11 : 1;
    for (const n of neighbours(tile, cols, tiles)) {
      if (cost[tile] + step < cost[n]) {
        if (cost[n] === Infinity) open.push(n);
        cost[n] = cost[tile] + step;
        next[n] = tile;
      }
    }
  }
  return next;
}

function spawn(s: Siege, side: Side, back: number, fat: boolean): void {
  const { cols, rows } = s.level;
  const along = s.rng();
  const x = side === 'west' ? -0.5 - back : side === 'east' ? cols + 0.5 + back : along * cols;
  const y = side === 'north' ? -0.5 - back : side === 'south' ? rows + 0.5 + back : along * rows;
  addPigeon(s, x, y, fat);
}

function addPigeon(s: Siege, x: number, y: number, fat: boolean): void {
  s.pigeons.push({
    x, y, ox: (s.rng() - 0.5) * 0.7, oy: (s.rng() - 0.5) * 0.7,
    nerve: fat ? D.FAT_NERVE : D.NERVE, fat, fleeing: false, soiling: false, left: false,
  });
}

function arrivals(s: Siege): void {
  const now = seconds(s);
  const { trickle, fat, sides } = s.level;
  if (now >= D.FIRST_PIGEON) s.spawnDebt += (trickle[0] + (trickle[1] * now) / 60) / TPS;
  while (s.spawnDebt >= 1) {
    s.spawnDebt--;
    spawn(s, sides[Math.floor(s.rng() * sides.length)], 0, fat !== null && now >= fat.from && s.rng() < fat.share);
  }
  for (const flock of s.flocks) {
    if (s.tick !== flock.at * TPS) continue;
    const every = fat && now >= fat.from ? Math.round(1 / fat.share) : Infinity;
    for (let i = 0; i < flock.size; i++) {
      spawn(s, flock.sides[i % flock.sides.length], s.rng() * 7, (i + 1) % every === 0);
    }
  }
}

function moveTo(p: Pigeon, x: number, y: number, speed: number): void {
  const dx = x - p.x;
  const dy = y - p.y;
  const far = Math.hypot(dx, dy);
  if (Math.abs(dx) > 0.05) p.left = dx < 0;
  const step = Math.min(far, speed / TPS);
  if (far > 0) {
    p.x += (dx / far) * step;
    p.y += (dy / far) * step;
  }
}

function movePigeon(s: Siege, p: Pigeon, flow: Int16Array): void {
  if (p.fleeing) {
    p.x += ((p.left ? -1 : 1) * D.FLEE * 0.5) / TPS;
    p.y -= D.FLEE / TPS;
    return;
  }
  p.soiling = false;
  const { cols, rows } = s.level;
  const col = (tile: number): number => tile % cols;
  const row = (tile: number): number => Math.floor(tile / cols);
  const speed = p.fat ? D.FAT_WALK : D.WALK;
  const c = Math.floor(p.x);
  const r = Math.floor(p.y);
  if (c < 0 || c >= cols || r < 0 || r >= rows) {
    moveTo(p, Math.min(cols - 0.5, Math.max(0.5, p.x)), Math.min(rows - 0.5, Math.max(0.5, p.y)), speed);
    return;
  }
  const here = r * cols + c;
  const under = s.buildings[here];
  // Something may have been built right on top of it.
  const target = under && !under.overrun ? here : flow[here];
  if (target < 0) return;
  const b = s.buildings[target];
  if (b && !b.overrun) {
    p.soiling = true;
    p.left = target === here ? p.left : col(target) + 0.5 < p.x;
    b.hp -= (p.fat ? D.FAT_SOIL : D.SOIL) / TPS;
    // Step up close instead of stopping in the middle of the neighbouring tile.
    if (target !== here && Math.hypot(col(target) + 0.5 - p.x, row(target) + 0.5 - p.y) > 0.9) {
      moveTo(p, col(target) + 0.5, row(target) + 0.5, speed);
    }
    return;
  }
  moveTo(p, col(target) + 0.5 + p.ox, row(target) + 0.5 + p.oy, speed);
}

function work(s: Siege, b: Building, tile: number): void {
  const spec = SPECS[b.kind];
  const x = (tile % s.level.cols) + 0.5;
  const y = Math.floor(tile / s.level.cols) + 0.5;
  b.timer++;
  if (b.overrun) {
    if (spec.pay > 0 && b.timer >= D.ROOST_EVERY * TPS) {
      b.timer = 0;
      addPigeon(s, x, y, false);
    }
    return;
  }
  if (spec.pay > 0 && b.timer >= D.PAY_EVERY * TPS) {
    b.timer = 0;
    s.money += payOf(s, b);
    s.effects.push({ type: 'pay', tile, amount: payOf(s, b) });
  }
  if (spec.radius === 0 || b.timer < spec.every * TPS) return;
  if (spec.all) {
    if (hitAll(s, x, y, spec.radius, spec.hit)) b.timer = 0;
    return;
  }
  let nearest: Pigeon | null = null;
  let range = spec.radius;
  for (const p of s.pigeons) {
    const far = p.fleeing ? Infinity : Math.hypot(p.x - x, p.y - y);
    if (far <= range) {
      range = far;
      nearest = p;
    }
  }
  if (nearest) {
    b.timer = 0;
    unsettle(s, nearest, spec.hit);
    s.effects.push({ type: 'water', tile, x: nearest.x, y: nearest.y });
  }
}

/** Moves the game on by 1/20 second. Changes the given state: hundreds of pigeons are too many to copy. */
export function step(s: Siege): void {
  if (s.outcome !== 'playing') return;
  s.tick++;
  arrivals(s);
  s.flow ??= flowField(s.buildings, s.level.cols);
  const before = s.buildings[s.core]!.hp;
  for (const p of s.pigeons) movePigeon(s, p, s.flow);
  s.pigeons = s.pigeons.filter((p) => !p.fleeing || p.y > -2);
  s.buildings.forEach((b, tile) => {
    if (!b) return;
    if (!b.overrun && b.hp <= 0) {
      s.flow = null;
      s.effects.push({ type: 'overrun', tile });
      if (b.kind === 'planter') {
        s.buildings[tile] = null;
        return;
      }
      b.hp = 0;
      b.overrun = true;
      b.timer = 0;
    }
    work(s, b, tile);
  });
  const core = s.buildings[s.core]!;
  if (core.overrun) s.outcome = 'lost';
  else if (seconds(s) >= s.level.end) s.outcome = 'won';
  else if (core.hp === before) core.hp = Math.min(SPECS.core.hp, core.hp + 1 / TPS);
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run tests/sim.test.ts`
Expected: PASS, 13 tests

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: simulate any level, with selling and cleanliness" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 3: Balance check

**Files:**
- Test: `tests/player.ts`, `tests/balance.test.ts`

**Interfaces:**
- Consumes: everything from Tasks 1 and 2
- Produces: `play(level: Level, seed: number, style: Style, until?: number): Siege`

- [ ] **Step 1: Write the simulated player and the test**

`tests/player.ts`:

```ts
import { SPECS, TPS, type Buildable } from '../src/data';
import type { Level } from '../src/levels';
import { clap, newSiege, nextFlock, place, scrub, scrubCost, seconds, step, type Siege } from '../src/sim';

export interface Style {
  /** Share of all spending that goes into furniture. */
  furniture: number;
  claps: boolean;
  /** False: never builds anything. */
  builds?: boolean;
}

const DIR = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] } as const;

/** Acts twice a second, like an attentive but unimaginative person. Returns the finished game. */
export function play(level: Level, seed: number, style: Style, until = Infinity): Siege {
  const s = newSiege(level, seed);
  const dx = (t: number): number => (t % level.cols) - level.centre[0];
  const dy = (t: number): number => Math.floor(t / level.cols) - level.centre[1];
  const far = (t: number): number => Math.hypot(dx(t), dy(t));
  const byDistance = s.buildings.map((_, i) => i).sort((a, b) => far(a) - far(b));
  const defences = (['sprinkler', 'sprinkler', 'owl'] as Buildable[]).filter((k) => level.items.includes(k));
  const best: Buildable = level.items.includes('table') ? 'table' : 'chair';
  let spentNice = 0;
  let spentAll = 0;
  let wish = 0;
  while (s.outcome === 'playing' && seconds(s) < until) {
    if (s.tick % (TPS / 2) === 0) {
      if (style.claps) {
        const close = s.pigeons.filter((p) => p.soiling && !p.fleeing);
        if (close.length) clap(s, close[0].x, close[0].y);
      }
      const dirty = s.buildings.findIndex(
        (b, i) => b && i !== s.core && b.kind !== 'planter' && b.hp < SPECS[b.kind].hp * 0.35 && s.money >= scrubCost(b.kind),
      );
      if (dirty >= 0) scrub(s, dirty);
      const nice = spentNice < style.furniture * (spentAll + 1);
      const kind = nice ? best : defences[wish % defences.length];
      if (style.builds !== false && s.money >= SPECS[kind].cost) {
        const side = nextFlock(s)?.sides[0];
        const [sx, sy] = side ? DIR[side] : [0, 0];
        const facing = (t: number): boolean => wish % 2 === 0 || dx(t) * sx + dy(t) * sy > 0.7 * far(t);
        const spot = byDistance.find((t) => !s.buildings[t] && (nice || (far(t) >= 2.2 && facing(t))));
        if (spot !== undefined) {
          place(s, kind, spot);
          spentAll += SPECS[kind].cost;
          if (nice) spentNice += SPECS[kind].cost;
          else wish++;
        }
      }
    }
    step(s);
    s.effects.length = 0;
  }
  return s;
}
```

`tests/balance.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { seconds } from '../src/sim';
import { play, type Style } from './player';

const GAMES = 12;

/** How many of 12 games an unimaginative simulated player may win. Nothing is carried over from earlier levels. */
const EXPECTED = [
  { level: LEVELS[0], mixed: 9, oneSided: 4, idle: 40 },
  { level: LEVELS[1], mixed: 9, oneSided: 0, idle: 30 },
];

describe.each(EXPECTED)('$level.name', ({ level, mixed, oneSided, idle }) => {
  const games = (style: Style) => Array.from({ length: GAMES }, (_, i) => play(level, i + 1, style));
  const wins = (style: Style): number => games(style).filter((s) => s.outcome === 'won').length;

  it('is usually won by investing in furniture and defending it', () => {
    expect(wins({ furniture: 0.5, claps: true })).toBeGreaterThanOrEqual(mixed);
    expect(wins({ furniture: 0.65, claps: true })).toBeGreaterThanOrEqual(mixed);
  });

  it('is rarely or never won with only furniture or only defences', () => {
    expect(wins({ furniture: 2, claps: true })).toBeLessThanOrEqual(oneSided);
    expect(wins({ furniture: 0, claps: true })).toBeLessThanOrEqual(oneSided);
  });

  it('gives a player who does nothing some time to understand', () => {
    for (const s of games({ furniture: 0, claps: false, builds: false })) expect(seconds(s)).toBeGreaterThan(idle);
  });
});
```

- [ ] **Step 2: Run it**

Run: `npx vitest run tests/balance.test.ts`
Expected: PASS, 6 tests, in a few seconds

If it fails after a change in `src/levels.ts`, tune the flock sizes there, not the test.

- [ ] **Step 3: Commit**

```bash
git add tests
git commit -m "test: check the balance of both levels" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 4: Progress, camera and hints

**Files:**
- Create: `src/progress.ts`, `src/zoom.ts`, `src/hints.ts`
- Test: `tests/progress.test.ts`, `tests/zoom.test.ts`, `tests/hints.test.ts`

**Interfaces:**
- Consumes: `Siege`, `cleanliness`, `LEVELS`
- Produces: `load(store): { progress, note }`, `save(store, progress): boolean`, `record(progress, siege): Progress`, `openLevels(progress): Level[]`, `type Item = [tile, kind, clean]`; `zoomCamera(p, width, height, tile, core): Camera`, `ZOOM_SECONDS`; `hint(s: Siege): string`

- [ ] **Step 1: Write the failing test**

`tests/progress.test.ts`:

```ts
import { expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { BROKEN_KEY, KEY, load, openLevels, parse, record, save, type Store } from '../src/progress';
import { newSiege, place } from '../src/sim';

const memory = (start: Record<string, string> = {}): Store & { data: Record<string, string> } => {
  const data = { ...start };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
};
const refusing: Store = {
  getItem: () => { throw new Error('no'); },
  setItem: () => { throw new Error('no'); },
};
const won = (chairShare = 1) => {
  const s = newSiege(LEVELS[0], 1);
  place(s, 'chair', 3);
  s.buildings[3]!.hp *= chairShare;
  return s;
};

it('survives saving and loading', () => {
  const store = memory();
  const progress = record({}, won());
  expect(save(store, progress)).toBe(true);
  expect(load(store)).toEqual({ progress, note: '' });
  expect(progress[1].place).toContainEqual([3, 'chair', 1]);
});

it('opens a level only after the one before it was won', () => {
  expect(openLevels({}).map((l) => l.id)).toEqual([1]);
  expect(openLevels(record({}, won())).map((l) => l.id)).toEqual([1, 2]);
});

it('keeps the better of two results', () => {
  const good = record({}, won(1));
  expect(record(good, won(0.5))).toBe(good);
  expect(record(record({}, won(0.5)), won(1))).toEqual(good);
});

it('sets damaged data aside and starts over', () => {
  const store = memory({ [KEY]: '{"version":1,"best":' });
  const { progress, note } = load(store);
  expect(progress).toEqual({});
  expect(note).toMatch(/set aside/);
  expect(store.data[BROKEN_KEY]).toBe('{"version":1,"best":');
});

it.each([
  'null', '[]', '{"version":2,"best":{}}', '{"version":1}',
  '{"version":1,"best":{"9":{"clean":1,"place":[]}}}',
  '{"version":1,"best":{"1":{"clean":2,"place":[]}}}',
  '{"version":1,"best":{"1":{"clean":1,"place":[[999,"chair",1]]}}}',
  '{"version":1,"best":{"1":{"clean":1,"place":[[1,"toString",1]]}}}',
  '{"version":1,"best":{"1":null}}',
])('does not accept %s', (text) => {
  expect(parse(text)).toBeNull();
});

it('stays playable if the browser refuses to store anything', () => {
  for (const store of [refusing, null]) {
    expect(load(store).progress).toEqual({});
    expect(load(store).note).toMatch(/does not store/);
    expect(save(store, {})).toBe(false);
  }
});
```

`tests/zoom.test.ts`:

```ts
import { expect, it } from 'vitest';
import { zoomCamera } from '../src/zoom';

const core = { x: 152, y: 104 };
const off = { x: 40, y: 30 };

it('starts with the core tile filling the width, in the middle', () => {
  const c = zoomCamera(0, 304, 208, 16, off);
  expect(16 * c.scale).toBeCloseTo(304);
  expect(off.x * c.scale + c.x).toBeCloseTo(152);
  expect(off.y * c.scale + c.y).toBeCloseTo(104);
});

it('ends with the whole level at normal size', () => {
  for (const point of [core, off]) {
    const c = zoomCamera(1, 304, 208, 16, point);
    expect([c.scale, c.x, c.y].map((n) => Math.round(n * 1e6) / 1e6 + 0)).toEqual([1, 0, 0]);
  }
});

it('only ever zooms out', () => {
  const scales = Array.from({ length: 21 }, (_, i) => zoomCamera(i / 20, 304, 208, 16, core).scale);
  for (let i = 1; i < scales.length; i++) expect(scales[i]).toBeLessThan(scales[i - 1]);
});
```

`tests/hints.test.ts`:

```ts
import { expect, it } from 'vitest';
import { TPS } from '../src/data';
import { hint } from '../src/hints';
import { LEVELS } from '../src/levels';
import { clap, newSiege, place, step } from '../src/sim';

it('explains chair, clap and sprinkler in turn, then keeps quiet', () => {
  const s = newSiege(LEVELS[0], 1);
  s.money = 1000;
  expect(hint(s)).toMatch(/Chairs pay/);
  place(s, 'chair', 0);
  expect(hint(s)).toBe('');
  while (s.pigeons.length === 0) step(s);
  expect(hint(s)).toMatch(/clap/);
  clap(s, 0, 0);
  s.tick = 30 * TPS;
  expect(hint(s)).toMatch(/sprinkler/);
  place(s, 'sprinkler', 1);
  expect(hint(s)).toBe('');
});

it('says nothing in later levels', () => {
  expect(hint(newSiege(LEVELS[1], 1))).toBe('');
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/progress.test.ts tests/zoom.test.ts tests/hints.test.ts`
Expected: FAIL, the three modules cannot be found

- [ ] **Step 3: Implement**

`src/progress.ts`:

```ts
import { SPECS, type Kind } from './data';
import { LEVELS, type Level } from './levels';
import { cleanliness, type Siege } from './sim';

/** One item of a defended place, kept for its picture: tile, kind, how clean from 0 to 1. */
export type Item = [tile: number, kind: Kind, clean: number];
export interface Best {
  clean: number;
  place: Item[];
}
/** Best result per level id. A level without an entry has not been won. */
export type Progress = Record<number, Best>;

/** The part of localStorage that is needed, so tests can pass their own. */
export type Store = Pick<Storage, 'getItem' | 'setItem'>;

export const KEY = 'the-pigeon-problem';
export const BROKEN_KEY = 'the-pigeon-problem.broken';

const isShare = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= 1;

function isBest(value: unknown, level: Level): value is Best {
  const { clean, place } = (value ?? {}) as Partial<Best>;
  return (
    isShare(clean) &&
    Array.isArray(place) &&
    place.every(
      (item) =>
        Array.isArray(item) &&
        Number.isInteger(item[0]) && item[0] >= 0 && item[0] < level.cols * level.rows &&
        typeof item[1] === 'string' && Object.hasOwn(SPECS, item[1]) &&
        isShare(item[2]),
    )
  );
}

/** Null if the text is not a complete, valid save. */
export function parse(text: string): Progress | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  const { version, best } = (data ?? {}) as { version?: unknown; best?: unknown };
  if (version !== 1 || typeof best !== 'object' || best === null) return null;
  const progress: Progress = {};
  for (const [id, value] of Object.entries(best)) {
    const level = LEVELS.find((l) => String(l.id) === id);
    if (!level || !isBest(value, level)) return null;
    progress[level.id] = value;
  }
  return progress;
}

/** Damaged data is set aside, never thrown away. */
export function load(store: Store | null): { progress: Progress; note: string } {
  const refused = 'This browser does not store anything here, so progress is lost when you close the page.';
  if (!store) return { progress: {}, note: refused };
  try {
    const text = store.getItem(KEY);
    if (text === null) return { progress: {}, note: '' };
    const progress = parse(text);
    if (progress) return { progress, note: '' };
    store.setItem(BROKEN_KEY, text);
    return { progress: {}, note: 'Your saved progress could not be read. It was set aside, and the game starts from the beginning.' };
  } catch {
    return { progress: {}, note: refused };
  }
}

/** False if the browser refused. */
export function save(store: Store | null, progress: Progress): boolean {
  try {
    if (!store) return false;
    store.setItem(KEY, JSON.stringify({ version: 1, best: progress }));
    return true;
  } catch {
    return false;
  }
}

/** Progress after a win. A worse result than before changes nothing. */
export function record(progress: Progress, s: Siege): Progress {
  const clean = cleanliness(s);
  const before = progress[s.level.id];
  if (before && before.clean >= clean) return progress;
  const place = s.buildings.flatMap((b, tile): Item[] =>
    b ? [[tile, b.kind, Math.max(0, b.hp) / SPECS[b.kind].hp]] : [],
  );
  return { ...progress, [s.level.id]: { clean, place } };
}

/** A level is open if it is the first or the one before it has been won. */
export const openLevels = (progress: Progress): Level[] =>
  LEVELS.filter((level) => level.id === 1 || progress[level.id - 1] !== undefined);
```

`src/zoom.ts`:

```ts
export const ZOOM_SECONDS = 3;

export interface Camera {
  scale: number;
  x: number;
  y: number;
}

/**
 * Camera for the move from one level to the next, for progress p from 0 to 1.
 * At 0 the core tile of the new level fills the width of the picture, at 1 the
 * whole level is shown. A point is drawn at point * scale + offset.
 */
export function zoomCamera(p: number, width: number, height: number, tile: number, core: { x: number; y: number }): Camera {
  const eased = p * p * (3 - 2 * p);
  // Shrinking by the same factor each moment looks steady, unlike shrinking by the same amount.
  const scale = (width / tile) ** (1 - eased);
  // The core slides from the middle of the picture to its own place.
  const centreX = width / 2 + (core.x - width / 2) * eased;
  const centreY = height / 2 + (core.y - height / 2) * eased;
  return { scale, x: centreX - core.x * scale, y: centreY - core.y * scale };
}
```

`src/hints.ts`:

```ts
import { nextFlock, seconds, type Siege } from './sim';

/** One line of help at the moment it matters. Only in the first level. */
export function hint(s: Siege): string {
  if (s.level.id !== 1) return '';
  const has = (kind: string): boolean => s.buildings.some((b) => b?.kind === kind);
  if (!has('chair')) return 'Chairs pay. Pick the chair and put one next to your breakfast.';
  if (s.claps === 0 && s.pigeons.length > 0) return 'A pigeon. Right-click to get ready, then click next to it to clap.';
  const next = nextFlock(s);
  if (!has('sprinkler') && next && next.at - seconds(s) < 40) return 'A whole flock is coming from below. A sprinkler would help.';
  return '';
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run tests/progress.test.ts tests/zoom.test.ts tests/hints.test.ts`
Expected: PASS, 19 tests

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: add saved progress, camera move and hints" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 5: Drawing

**Files:**
- Create: `src/render.ts`
- Test: `tests/sprites.test.ts`

**Interfaces:**
- Consumes: `Siege`, `Level`, `Item`, `Camera`, `SPRITES`, `DAY`
- Produces: `draw(ctx, view: View)`, `drawZoom(ctx, level, before, camera)`, `corePicture(levels, id, places): HTMLCanvasElement | null`, `TILE`, `LOCAL`, `type Shown`, `type Places`

- [ ] **Step 1: Write the failing test**

`tests/sprites.test.ts`:

```ts
import { expect, it } from 'vitest';
import { LOCAL } from '../src/render';
import { DAY, SPRITES } from '../src/sprites';

it.each(Object.entries({ ...SPRITES, ...LOCAL }))('%s is a clean rectangle in known colours', (_, rows: readonly string[]) => {
  expect(new Set(rows.map((r) => r.length)).size).toBe(1);
  for (const letter of rows.join('').replaceAll('.', '')) expect(DAY).toHaveProperty(letter);
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/sprites.test.ts`
Expected: FAIL, `../src/render` cannot be found

- [ ] **Step 3: Implement**

`src/render.ts`:

```ts
import { CLAP_RADIUS, SPECS, type Buildable, type Kind, type Side } from './data';
import type { Level } from './levels';
import type { Item } from './progress';
import type { Effect, Siege } from './sim';
import { DAY, SPRITES, type Palette } from './sprites';
import type { Camera } from './zoom';

export const TILE = 16;

/** Small enough that two hundred of them still read as a crowd. */
export const LOCAL = {
  walkA: ['.....kk..', '....kddk.', '.k..kdroo', 'kdkkkttk.', '.kdgggtk.', '..kgddgk.', '...kggk..', '...o..o..'],
  walkB: ['.....kk..', '....kddk.', '.k..kdroo', 'kdkkkttk.', '.kdgggtk.', '..kgddgk.', '...kggk..', '....oo...'],
  flyA: ['..kk.......', '..kggk.....', '.k.kggkkk..', 'kdkkgggdrk.', '.kdggggtkoo', '...kkkkk...'],
  flyB: ['.k.....kkk.', 'kdkkkkkddrk', '.kdgggggtoo', '..kgddkkk..', '..kdk......', '...k.......'],
  breakfast: [
    '...s..s.......', '..s..s........', '...s..s..nnn..', '.wwwwww.nbnbn.', '.wbbbbwwnnnnn.', '.wwwwwww.nnn..',
    '.wwwwww.......', '..wwww..wwwww.', 'kkkkkkkkkkkkkk', 'krwrwrwrwrwrwk', 'kwrwrwrwrwrwrk', 'kkkkkkkkkkkkkk', '.kb........bk.', '.kk........kk.',
  ],
  planter: [
    '...t...t..t...', '.t.tt.tt.tt.t.', '.tttttttttttt.', 'tttktttttkttt.', '.tttttktttttt.', 'kkkkkkkkkkkkkk',
    'knnnnnnnnnnnnk', 'kbbbbbbbbbbbbk', 'kbbbbbbbbbbbbk', 'kkkkkkkkkkkkkk',
  ],
  sprinkler: [
    '....sssss...', '...s..s..s..', '......k.....', '...kkkkkkk..', '..koooooook.', '...kkkkkkk..', '.....kk.....',
    '.....kk.....', '....kttk....', '...kttttk...', '..kttttttk..', '..kkkkkkkk..',
  ],
} as const;

const ALL = { ...SPRITES, ...LOCAL };
type Name = keyof typeof ALL;
type Ctx = CanvasRenderingContext2D;

const cache = new Map<string, HTMLCanvasElement>();

/** Drawing hundreds of pigeons pixel by pixel would be slow, so each picture is painted once. */
function picture(name: Name, flip: boolean, scale = 1): HTMLCanvasElement {
  const key = `${name}${flip}${scale}`;
  const known = cache.get(key);
  if (known) return known;
  const rows: readonly string[] = ALL[name];
  const canvas = document.createElement('canvas');
  const width = rows[0].length;
  canvas.width = width * scale;
  canvas.height = rows.length * scale;
  const ctx = canvas.getContext('2d')!;
  rows.forEach((line, y) => {
    for (let x = 0; x < width; x++) {
      const letter = line[flip ? width - 1 - x : x];
      if (letter === '.') continue;
      ctx.fillStyle = DAY[letter as keyof Palette];
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  });
  cache.set(key, canvas);
  return canvas;
}

function sprite(ctx: Ctx, name: Name, centreX: number, bottomY: number, flip = false, scale = 1): void {
  const img = picture(name, flip, scale);
  ctx.drawImage(img, Math.round(centreX - img.width / 2), Math.round(bottomY - img.height));
}

/** Same speckles every time, without storing them. */
const speck = (n: number): number => ((n * 2654435761) >>> 0) / 4294967296;

function floor(ctx: Ctx, level: Level): void {
  const roof = level.floor === 'roof';
  const [light, dark] = roof ? ['#c4b08c', '#bca883'] : [DAY.floorA, DAY.floorB];
  // One light sheet with dark tiles on top, so that no gaps show while the camera moves.
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, level.cols * TILE, level.rows * TILE);
  ctx.fillStyle = dark;
  for (let i = 0; i < level.cols * level.rows; i++) {
    const x = (i % level.cols) * TILE;
    const y = Math.floor(i / level.cols) * TILE;
    if (((x + y) / TILE) % 2 === 0) ctx.fillRect(x, y, TILE, TILE);
  }
  if (roof) ctx.fillStyle = '#a8946f';
  for (let i = 0; roof && i < level.cols * level.rows; i++) {
    const x = (i % level.cols) * TILE;
    const y = Math.floor(i / level.cols) * TILE;
    for (let k = 1; k <= 4; k++) {
      ctx.fillRect(x + Math.floor(speck(i * 9 + k) * TILE), y + Math.floor(speck(i * 7 + k * 31) * TILE), 1, 1);
    }
  }
  if (roof) return;
  // The railing, on the side the pigeons come from.
  const bottom = level.rows * TILE;
  ctx.fillStyle = DAY.k;
  ctx.fillRect(0, bottom - 5, level.cols * TILE, 1);
  ctx.fillRect(0, bottom - 1, level.cols * TILE, 1);
  for (let x = 1; x < level.cols * TILE; x += 4) ctx.fillRect(x, bottom - 5, 1, 5);
}

function building(ctx: Ctx, kind: Kind, x: number, y: number, share: number, overrun: boolean, blink: boolean): void {
  if (overrun) {
    ctx.fillStyle = blink ? '#7c3b52' : '#92465f';
    ctx.fillRect(x - 8, y - 15, TILE, TILE);
  }
  if (kind !== 'core') sprite(ctx, kind, x, y);
  if (share < 0.7) sprite(ctx, 'droppings', x - 1, y + 1);
  if (share < 0.35) sprite(ctx, 'droppings', x + 1, y - 6, true);
}

/** Places already defended, by level id. Needed to draw the core of the level after. */
export type Places = Record<number, Item[] | undefined>;

/** The defended place, full size: a level without pigeons. Its own core contains the place before it. */
function placePicture(level: Level, items: Item[], before: HTMLCanvasElement | null): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = level.cols * TILE;
  canvas.height = level.rows * TILE;
  const ctx = canvas.getContext('2d')!;
  floor(ctx, level);
  for (const [tile, kind, share] of items) {
    const x = (tile % level.cols) * TILE + TILE / 2;
    const y = Math.floor(tile / level.cols) * TILE + TILE - 1;
    if (kind === 'core') core(ctx, x - TILE / 2, y - TILE + 1, before);
    building(ctx, kind, x, y, share, share === 0, false);
  }
  return canvas;
}

/** Breakfast in level 1. Later the whole place before it, shrunk into one tile with a frame and a flag. */
function core(ctx: Ctx, left: number, top: number, before: HTMLCanvasElement | null): void {
  if (!before) {
    sprite(ctx, 'breakfast', left + TILE / 2, top + TILE - 1);
    return;
  }
  const height = (TILE * before.height) / before.width;
  const y = top + (TILE - height) / 2;
  const zoom = ctx.getTransform().a;
  ctx.imageSmoothingEnabled = zoom * TILE < before.width;
  ctx.drawImage(before, left, y, TILE, height);
  ctx.imageSmoothingEnabled = false;
  ctx.strokeStyle = DAY.w;
  ctx.lineWidth = 1 / zoom;
  ctx.strokeRect(left + 0.5 / zoom, Math.round(y) - 0.5 / zoom, TILE - 1 / zoom, Math.round(height) + 1 / zoom);
  // The flag would cover the picture while it is large.
  if (zoom > 1.5) return;
  ctx.fillStyle = DAY.k;
  ctx.fillRect(left + 7, top - 6, 1, 9);
  ctx.fillStyle = DAY.r;
  ctx.fillRect(left + 8, top - 6, 6, 4);
}

/** What the core of the given level looks like. Null means breakfast. */
export function corePicture(levels: Level[], id: number, places: Places): HTMLCanvasElement | null {
  const level = levels.find((l) => l.id === id - 1);
  if (!level) return null;
  return placePicture(level, places[level.id] ?? [], corePicture(levels, level.id, places));
}

/** One picture of the camera move: the new, empty level with the defended place in its core. */
export function drawZoom(ctx: Ctx, level: Level, before: HTMLCanvasElement | null, camera: Camera): void {
  ctx.fillStyle = '#1c1730';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(camera.scale, 0, 0, camera.scale, camera.x, camera.y);
  floor(ctx, level);
  core(ctx, level.centre[0] * TILE, level.centre[1] * TILE, before);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

export interface Shown {
  effect: Effect;
  age: number;
}

export interface View {
  siege: Siege;
  effects: Shown[];
  /** Tile under the mouse, and the exact point in tiles. */
  hover: { tile: number; x: number; y: number } | null;
  tool: Buildable | 'clap' | 'scrub' | 'sell';
  warning: Side[];
  time: number;
  /** See corePicture. */
  before: HTMLCanvasElement | null;
}

function range(ctx: Ctx, x: number, y: number, radius: number, colour: string): void {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x * TILE, y * TILE, radius * TILE, 0, Math.PI * 2);
  ctx.stroke();
}

export function draw(ctx: Ctx, { siege, effects, hover, tool, warning, time, before }: View): void {
  const pal = DAY;
  const { cols, rows } = siege.level;
  const width = cols * TILE;
  const height = rows * TILE;
  floor(ctx, siege.level);

  siege.buildings.forEach((b, i) => {
    if (!b) return;
    const x = (i % cols) * TILE + TILE / 2;
    const y = Math.floor(i / cols) * TILE + TILE - 1;
    const share = b.hp / SPECS[b.kind].hp;
    if (b.kind === 'core') core(ctx, x - TILE / 2, y - TILE + 1, before);
    building(ctx, b.kind, x, y, share, b.overrun, Math.floor(time * 2) % 2 === 1);
    if (share < 1) {
      ctx.fillStyle = pal.k;
      ctx.fillRect(x - 7, y - 15, 14, 3);
      ctx.fillStyle = share > 0.5 ? '#7fe0a0' : share > 0.25 ? '#ffc75a' : '#ff5a3c';
      ctx.fillRect(x - 6, y - 14, Math.ceil(12 * share), 1);
    }
  });

  for (const p of siege.pigeons) {
    const x = p.x * TILE;
    const y = p.y * TILE + 4;
    const beat = Math.floor((siege.tick + p.ox * 40) / (p.fleeing ? 2 : 4)) % 2 === 0;
    // While it soils something it bobs up and down.
    sprite(ctx, p.fleeing ? (beat ? 'flyA' : 'flyB') : beat ? 'walkA' : 'walkB', x, y + (p.soiling && beat ? 1 : 0), p.left, p.fat ? 2 : 1);
  }

  for (const { effect, age } of effects) {
    if (effect.type === 'pay') {
      ctx.globalAlpha = Math.max(0, 1 - age / 1.2);
      ctx.font = '8px monospace';
      ctx.textAlign = 'center';
      const x = (effect.tile % cols) * TILE + TILE / 2;
      const y = Math.floor(effect.tile / cols) * TILE + 2 - age * 8;
      ctx.fillStyle = pal.k;
      ctx.fillText(`+${effect.amount}`, x + 1, y + 1);
      ctx.fillStyle = '#ffe08a';
      ctx.fillText(`+${effect.amount}`, x, y);
    } else if (effect.type === 'water' && age < 0.15) {
      ctx.strokeStyle = '#bfe8ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo((effect.tile % cols) * TILE + 8, Math.floor(effect.tile / cols) * TILE + 5);
      ctx.lineTo(effect.x * TILE, effect.y * TILE);
      ctx.stroke();
    } else if (effect.type === 'ring' && age < 0.35) {
      ctx.globalAlpha = 1 - age / 0.35;
      range(ctx, effect.x, effect.y, effect.radius * Math.min(1, 0.3 + age * 3), '#ffffff');
    }
    ctx.globalAlpha = 1;
  }

  if (warning.length && Math.floor(time * 3) % 2 === 0) {
    ctx.fillStyle = '#ff5a3c';
    for (const side of warning) {
      if (side === 'north') ctx.fillRect(0, 0, width, 3);
      if (side === 'south') ctx.fillRect(0, height - 3, width, 3);
      if (side === 'west') ctx.fillRect(0, 0, 3, height);
      if (side === 'east') ctx.fillRect(width - 3, 0, 3, height);
    }
  }

  if (!hover) return;
  const x = hover.tile % cols;
  const y = Math.floor(hover.tile / cols);
  const there = siege.buildings[hover.tile];
  if (there && SPECS[there.kind].radius) range(ctx, x + 0.5, y + 0.5, SPECS[there.kind].radius, '#ffffff');
  if (tool === 'clap') {
    range(ctx, hover.x, hover.y, CLAP_RADIUS, siege.tick >= siege.clapReady ? '#ffffff' : '#6b5a50');
    return;
  }
  if (tool !== 'scrub' && tool !== 'sell' && !there) {
    ctx.globalAlpha = siege.money >= SPECS[tool].cost ? 0.7 : 0.25;
    sprite(ctx, tool, x * TILE + 8, y * TILE + 15);
    ctx.globalAlpha = 1;
    if (SPECS[tool].radius) range(ctx, x + 0.5, y + 0.5, SPECS[tool].radius, '#ffffff');
  }
  ctx.strokeStyle = '#ffffff';
  ctx.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, TILE - 1);
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run tests/sprites.test.ts`
Expected: PASS, 15 tests

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: draw levels, defended places and the zoom" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 6: Page and controls

**Files:**
- Create: `index.html`, `src/style.css`, `src/main.ts`
- Modify: `README.md` (replace the whole file)

**Interfaces:**
- Consumes: everything above
- Produces: the playable `dist/index.html`

- [ ] **Step 1: Add the page, its styles and the controls**

`index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>The Pigeon Problem</title>
  </head>
  <body>
    <main>
      <header>
        <h1>The Pigeon Problem</h1>
        <p id="stats"></p>
      </header>
      <div id="stage">
        <canvas id="scene" role="img" aria-label="The place you defend"></canvas>
        <section id="card" aria-live="polite"></section>
      </div>
      <p id="message" aria-live="polite"></p>
      <div id="tools"></div>
      <div id="wave"></div>
    </main>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

`src/style.css`:

```css
:root {
  color-scheme: dark;
  font: 14px/1.45 ui-monospace, Consolas, monospace;
  background: #1c1730;
  color: #ece8fa;
}
* { box-sizing: border-box; }
body { margin: 0; }
main { max-width: 936px; margin: 0 auto; padding: 8px 12px 16px; }
h1 { font-size: 16px; margin: 0; }
header { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 12px; margin-bottom: 6px; }
p { margin: 0; }
#stage { position: relative; }
#scene { display: block; margin: 0 auto; image-rendering: pixelated; cursor: crosshair; touch-action: none; }
#message { min-height: 33px; padding: 6px 0; color: #ffe08a; }
#tools { display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); gap: 6px; }
#wave { display: flex; gap: 6px; margin-top: 8px; }
button {
  font: inherit; color: inherit; text-align: left; padding: 6px 8px;
  background: #2f2750; border: 2px solid #4a3f78; border-radius: 0; cursor: pointer;
}
button:hover { background: #3a3162; }
button[aria-pressed='true'] { border-color: #ffc75a; }
button small { display: block; color: #c9c2e8; }
#wave button { flex: 1; text-align: center; }
#card {
  position: absolute; inset: 0; margin: auto; width: min(460px, 94%); height: fit-content;
  padding: 14px 16px; background: #f4ecd8; color: #2b2b3a; border: 2px solid #2b2b3a;
}
#card:empty { display: none; }
#card h2 { font-size: 15px; margin: 0 0 8px; }
#card p + p { margin-top: 6px; }
#card button { margin-top: 8px; width: 100%; text-align: center; background: #e4d8ba; border-color: #2b2b3a; color: #241a42; }
#card button:first-of-type { margin-top: 12px; background: #ffc75a; }
@media (max-width: 640px) {
  #card { position: static; width: 100%; margin-top: 8px; }
}
```

`src/main.ts`:

```ts
import './style.css';
import { SPECS, TPS, WARNING, type Buildable } from './data';
import { hint } from './hints';
import { LEVELS, type Level } from './levels';
import { load, openLevels, record, save, type Progress, type Store } from './progress';
import { corePicture, draw, drawZoom, TILE, type Places, type Shown } from './render';
import { clap, cleanliness, income, newSiege, nextFlock, place, scrub, scrubCost, seconds, sell, step, type Siege } from './sim';
import { ZOOM_SECONDS, zoomCamera } from './zoom';

type Tool = Buildable | 'clap' | 'scrub' | 'sell';

const find = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = find<HTMLCanvasElement>('scene');
const ctx = canvas.getContext('2d')!;

/** Even asking for the storage can fail, depending on the browser's settings. */
function storage(): Store | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
const store = storage();
const loaded = load(store);
let progress: Progress = loaded.progress;
let note = loaded.note;

let siege: Siege;
let phase: 'intro' | 'running' | 'over' | 'zoom' = 'intro';
let before: HTMLCanvasElement | null = null;
let tool: Tool = 'chair';
let paused = false;
let speed = 1;
let hover: { tile: number; x: number; y: number } | null = null;
let effects: Shown[] = [];
let message = '';
let messageAge = 0;
let debt = 0;
let zoomed = 0;
let lastTime = 0;

const tools = (): Tool[] => ['clap', ...siege.level.items, 'scrub', 'sell'];

function button(label: string, detail: string, onClick: () => void): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  if (detail) {
    const small = document.createElement('small');
    small.textContent = detail;
    el.append(small);
  }
  el.addEventListener('click', onClick);
  return el;
}

function pick(next: Tool): void {
  tool = next;
  message = '';
  controls();
}

/** Rebuilds the buttons. Only called when a choice changes, so that no click gets lost. */
function controls(): void {
  const texts: Record<'clap' | 'scrub' | 'sell', [string, string]> = {
    clap: ['Clap', 'Free. Scares all in the circle'],
    scrub: ['Scrub', 'Makes a dirty item clean'],
    sell: ['Sell', 'Half the price back'],
  };
  find('tools').replaceChildren(
    ...tools().map((id, i) => {
      const [name, detail] =
        id === 'clap' || id === 'scrub' || id === 'sell' ? texts[id] : [`${SPECS[id].name} · ${SPECS[id].cost}`, SPECS[id].hint];
      const el = button(`${i + 1} ${name}`, detail, () => pick(id));
      el.dataset.tool = id;
      el.setAttribute('aria-pressed', String(tool === id));
      return el;
    }),
  );
  find('wave').replaceChildren(
    button(paused ? 'Continue (space)' : 'Pause (space)', '', togglePause),
    button(speed === 1 ? 'Double speed' : 'Normal speed', '', () => {
      speed = 3 - speed;
      controls();
    }),
  );
}

function togglePause(): void {
  if (phase !== 'running') return;
  paused = !paused;
  controls();
}

function card(title: string, lines: string[], buttons: [label: string, onClick: () => void][]): void {
  const heading = document.createElement('h2');
  heading.textContent = title;
  const texts = lines.map((line) => {
    const p = document.createElement('p');
    p.textContent = line;
    return p;
  });
  find('card').replaceChildren(heading, ...texts, ...buttons.map(([label, onClick]) => button(label, '', onClick)));
}

/** Everything about a level except its letter. */
function prepare(level: Level): void {
  siege = newSiege(level, Date.now(), progress[level.id - 1]?.clean ?? 0);
  before = corePicture(LEVELS, level.id, places());
  paused = false;
  speed = 1;
  effects = [];
  debt = 0;
  message = '';
  hover = null;
  tool = 'chair';
  canvas.width = level.cols * TILE;
  canvas.height = level.rows * TILE;
  resize();
  controls();
}

const places = (): Places => Object.fromEntries(Object.entries(progress).map(([id, best]) => [id, best.place]));

function open(level: Level): void {
  prepare(level);
  letter();
}

function letter(): void {
  phase = 'intro';
  const { level } = siege;
  const others = openLevels(progress).filter((l) => l !== level);
  const carried = progress[level.id - 1];
  const lines = [...level.intro];
  if (carried) lines.push(`You left it ${percent(carried.clean)} clean, so it pays ${siege.corePay} every 4 seconds.`);
  lines.push('You can build while the game is paused. Closing the page in the middle of a level starts it over.');
  if (note) lines.push(note);
  card(`${level.id}. ${level.name}`, lines, [
    ['Begin', () => {
      phase = 'running';
      note = '';
      find('card').replaceChildren();
    }],
    ...others.map((l): [string, () => void] => [`Go to ${l.id}. ${l.name}`, () => open(l)]),
  ]);
}

const percent = (share: number): string => `${Math.floor(share * 100)}%`;

function finish(): void {
  phase = 'over';
  const { level } = siege;
  const again: [string, () => void] = [siege.outcome === 'won' ? 'Play it again' : 'Try again', () => open(level)];
  const left = `${siege.scared} pigeons were persuaded to leave.`;
  if (siege.outcome === 'lost') {
    card(`${clock()}. ${level.core} has been lost.`, [left, level.lost], [again]);
    return;
  }
  progress = record(progress, siege);
  const lines = [`${left} You kept the place ${percent(cleanliness(siege))} clean.`, level.won];
  if (!save(store, progress)) lines.push('This browser did not store your progress.');
  const next = LEVELS.find((l) => l.id === level.id + 1);
  if (!next) lines.push('That is as far as the building goes for now.');
  card(`${clock()}. ${level.name} has been defended.`, lines, next ? [['Zoom out', () => zoomTo(next)], again] : [again]);
}

function zoomTo(level: Level): void {
  prepare(level);
  find('card').replaceChildren();
  zoomed = 0;
  phase = 'zoom';
}

function clock(): string {
  const minutes = 8 * 60 + Math.floor(seconds(siege));
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function status(): void {
  const { level } = siege;
  const next = nextFlock(siege);
  const wait = next ? Math.ceil(next.at - seconds(siege)) : 0;
  const flock = next
    ? wait <= WARNING
      ? `${next.size} from the ${next.sides.length === 4 ? 'whole sky' : next.sides.join(' and ')} in ${wait} s`
      : `Next flock in ${wait} s`
    : `Hold out ${Math.ceil(level.end - seconds(siege))} s`;
  const clean = Math.ceil((siege.buildings[siege.core]!.hp / SPECS.core.hp) * 100);
  const text = `${clock()} · Money ${siege.money} (+${income(siege).toFixed(1)}/s) · ${level.core} ${clean}% · ${flock}`;
  if (find('stats').textContent !== text) find('stats').textContent = text;

  const under = hover && siege.buildings[hover.tile];
  const about =
    under && under.kind !== 'core' && under.hp < SPECS[under.kind].hp
      ? `${SPECS[under.kind].name}: scrubbing costs ${scrubCost(under.kind)}.`
      : '';
  const line = phase !== 'running' ? '' : message || about || hint(siege) || (paused ? 'Paused. You can still build.' : '');
  if (find('message').textContent !== line) find('message').textContent = line;
  for (const el of find('tools').children as HTMLCollectionOf<HTMLElement>) {
    const cost = SPECS[el.dataset.tool as Buildable]?.cost ?? 0;
    el.style.opacity = siege.money < cost ? '0.5' : '1';
  }
}

function point(event: PointerEvent): typeof hover {
  const { cols, rows } = siege.level;
  const box = canvas.getBoundingClientRect();
  const x = ((event.clientX - box.left) / box.width) * cols;
  const y = ((event.clientY - box.top) / box.height) * rows;
  if (x < 0 || y < 0 || x >= cols || y >= rows) return null;
  return { tile: Math.floor(y) * cols + Math.floor(x), x, y };
}

function use(dragging: boolean): void {
  if (!hover || phase !== 'running') return;
  if (tool === 'clap') {
    if (!paused) clap(siege, hover.x, hover.y);
    return;
  }
  // Dragging is for rows of planters and for scrubbing, and skips what does not fit.
  if (dragging && tool !== 'planter' && tool !== 'scrub') return;
  const problem =
    tool === 'scrub' ? scrub(siege, hover.tile) : tool === 'sell' ? sell(siege, hover.tile) : place(siege, tool, hover.tile);
  if (dragging) return;
  message = problem ?? '';
  messageAge = 0;
}

canvas.addEventListener('pointerdown', (event) => {
  if (phase === 'zoom') {
    zoomed = ZOOM_SECONDS;
    return;
  }
  hover = point(event);
  if (event.button === 0) use(false);
});
canvas.addEventListener('pointermove', (event) => {
  const previous = hover?.tile;
  hover = point(event);
  if (event.buttons === 1 && hover?.tile !== previous) use(true);
});
canvas.addEventListener('pointerleave', () => {
  hover = null;
});
canvas.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  pick('clap');
});
window.addEventListener('keydown', (event) => {
  if (event.code === 'Space') {
    if (phase !== 'running') return;
    event.preventDefault();
    if (!event.repeat) togglePause();
    return;
  }
  const chosen = tools()[Number(event.key) - 1];
  if (chosen) pick(chosen);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !paused) togglePause();
});

function resize(): void {
  // Whole numbers keep the pixels sharp. Only a very narrow window gets a blurry size.
  const room = Math.min(find('stage').clientWidth / canvas.width, 640 / canvas.height);
  const scale = Math.floor(room) || room;
  canvas.style.width = `${canvas.width * scale}px`;
  canvas.style.height = `${canvas.height * scale}px`;
}
window.addEventListener('resize', resize);

function loop(time: number): void {
  const elapsed = Math.min(0.1, (time - lastTime) / 1000);
  lastTime = time;
  messageAge += elapsed;
  if (messageAge > 3) message = '';
  if (phase === 'zoom') {
    zoomed += elapsed;
    if (zoomed >= ZOOM_SECONDS) letter();
  }
  if (phase === 'running' && !paused) {
    debt += elapsed * speed;
    while (debt >= 1 / TPS) {
      debt -= 1 / TPS;
      step(siege);
    }
    effects.push(...siege.effects.splice(0).map((effect) => ({ effect, age: 0 })));
    for (const shown of effects) shown.age += elapsed;
    effects = effects.filter((shown) => shown.age < 1.2);
    if (siege.outcome !== 'playing') finish();
  }
  // After a win everyone left on the board flies off.
  if (phase === 'over' && siege.outcome === 'won') leave(elapsed);
  if (phase === 'zoom') {
    const [col, row] = siege.level.centre;
    const core = { x: (col + 0.5) * TILE, y: (row + 0.5) * TILE };
    drawZoom(ctx, siege.level, before, zoomCamera(zoomed / ZOOM_SECONDS, canvas.width, canvas.height, TILE, core));
  } else {
    const next = nextFlock(siege);
    const warning = phase === 'running' && next && next.at - seconds(siege) <= WARNING ? next.sides : [];
    draw(ctx, { siege, effects, hover: phase === 'running' ? hover : null, tool, warning, time: time / 1000, before });
  }
  status();
  requestAnimationFrame(loop);
}

function leave(elapsed: number): void {
  siege.tick++;
  for (const p of siege.pigeons) {
    p.fleeing = true;
    p.x += (p.left ? -4 : 4) * elapsed;
    p.y -= 7 * elapsed;
  }
}

open(openLevels(progress).at(-1)!);
requestAnimationFrame(loop);
```

- [ ] **Step 2: Replace the README**

`README.md`:

````markdown
# The Pigeon Problem

A small browser game about a breakfast, its furniture, and the pigeons who disagree. Build, clap and hold out. Win, and the camera zooms out: the place you defended becomes one tile of a larger one.

So far there are two levels: the balcony and the roof terrace.

## Play

```
npm install
npm run build
```

Then open `dist/index.html` with a double-click. It needs no server and no internet. Won levels are remembered by the browser.

## Develop

- `npm test` runs all tests, including simulated players that check the balance.
- Items and pigeons are in `src/data.ts`, levels in `src/levels.ts`.
- Design: `docs/superpowers/specs/`. Plans: `docs/superpowers/plans/`.
- The earlier, calm version is on the branch `stage-1-prototype`.
````

- [ ] **Step 3: Run everything**

Run: `npm test`
Expected: PASS, 62 tests in 8 files

Run: `npm run build`
Expected: no type errors, and `dist/index.html` of about 24 kB. Delete a leftover `dist/siege.html` if there is one; `dist` is not in git.

- [ ] **Step 4: Commit**

```bash
git add index.html README.md src
git commit -m "feat: add the page with two levels and the zoom-out" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 7: Try it, then hand it over

**Files:**
- No code

- [ ] **Step 1: Play it in headless Chrome, without opening a window**

In a scratch copy of `dist/index.html`, shorten level 1 (`end:240` to `end:15`). With real mouse events check: the three hints, buying, selling, winning, the zoom, the letter of level 2 with the carried-over pay, reloading (level 2 is still open), and a damaged save (the game says so and starts over). Look at screenshots of the start, the zoom and level 2.

- [ ] **Step 2: Hand it to the user**

Ask the user to play both levels, then ask:

1. Did you know what to do at the start of level 1?
2. Was losing fair, and was winning too easy or too hard?
3. Did the zoom-out make you want the next level?

- [ ] **Step 3: Decide what comes next**

If the user wants more, plan stage B (the courtyard). Merge only when the user agrees.
