# The Pigeon Problem, Stage 1 Prototype: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A playable rough balcony that answers one question: is watching a wave fun?

**Architecture:** A pure, seeded simulation turns a board into a list of timed events. Pure game rules handle the day and the payout. A thin canvas and HTML layer plays the events back and takes clicks.

**Tech Stack:** TypeScript 7, Vite 8 with vite-plugin-singlefile, Vitest 5, Canvas 2D. No game engine, no runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-26-the-pigeon-problem-design.md`

The code below was run in a scratch folder before this plan was written: type check, all tests and build passed, and the day, a wave and the morning report were checked in screenshots at 360 pixels wide.

## Global Constraints

- Project folder: `C:\Users\Morris Morrison\projects\the-pigeon-problem`. All paths are relative to it.
- Stage 1 contains only: 6 × 4 grid, chair, café table, regular pigeon, plastic owl, reflective strips, droppings, payout, dusk wave with pause and double speed. No saving, nests, other pigeons or active gadgets.
- The build is one HTML file that opens with a double-click. No server, account or internet.
- The simulation runs in fixed steps of 1/20 second. The same board and seed always give the same wave.
- `src/data.ts`, `rng.ts`, `board.ts`, `sim.ts` and `game.ts` never touch the DOM, the clock or `Math.random`.
- Usable from 360 pixels wide, with the mouse alone. Pixel art is scaled by whole numbers only.
- Game text is in English and completely serious. No pigeon is ever hurt.
- This is the user's gaming PC: do not start dev servers or open windows. `npm test` and `npm run build` are fine.
- Do not create a GitHub repository without the user's OK. Without one, work on the local branch `stage-1-prototype`. With one, open an issue first and finish with a pull request.

## File Structure

| File | Responsibility |
|---|---|
| `src/data.ts` | All numbers and item tables |
| `src/rng.ts` | Seeded random numbers |
| `src/board.ts` | Tiles, distances, wear, scare and attraction |
| `src/sim.ts` | One wave: board and seed in, events out |
| `src/game.ts` | Daytime actions, payout, next round |
| `src/playback.ts` | Events and a time in, positions and dirt out |
| `src/sprites.ts` | Pixel art and the two palettes |
| `src/render.ts` | Draws one scene on the canvas |
| `src/report.ts` | Text of the morning letter |
| `src/main.ts`, `src/style.css`, `index.html` | Page, tools, clicks, frame loop |

---

### Task 1: Project setup and seeded random numbers

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `src/rng.ts`
- Test: `tests/rng.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces: `type Rng = () => number`, `createRng(seed: number): Rng`, `nextSeed(seed: number): number`, `pickWeighted(rng: Rng, weights: number[]): number` (-1 if all weights are 0)

- [ ] **Step 1: Create the local repository and commit the documents**

```bash
git init -b main
git add docs
git commit -m "docs: add design and stage 1 plan" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
git switch -c stage-1-prototype
```

- [ ] **Step 2: Add the project files**

`package.json`:

```json
{
  "name": "the-pigeon-problem",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "test": "vitest run"
  },
  "devDependencies": {
    "typescript": "^7.1.2",
    "vite": "^8.4.6",
    "vite-plugin-singlefile": "^2.3.4",
    "vitest": "^5.1.2"
  }
}
```

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2023",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "types": ["vite/client"],
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["src", "tests"]
}
```

`vite.config.ts`:

```ts
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  plugins: [viteSingleFile()],
});
```

`.gitignore`:

```text
node_modules/
dist/
```

Run: `npm install`
Expected: finishes without errors and creates `package-lock.json`

- [ ] **Step 3: Write the failing test**

`tests/rng.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createRng, nextSeed, pickWeighted } from '../src/rng';

describe('rng', () => {
  it('repeats for the same seed and differs for another', () => {
    const take = (seed: number) => {
      const rng = createRng(seed);
      return [rng(), rng(), rng()];
    };
    expect(take(7)).toEqual(take(7));
    expect(take(7)).not.toEqual(take(8));
  });
  it('gives a new whole-number seed', () => {
    expect(Number.isInteger(nextSeed(7))).toBe(true);
    expect(nextSeed(7)).not.toBe(7);
  });
});

describe('pickWeighted', () => {
  it('never picks a weight of 0', () => {
    const rng = createRng(1);
    for (let i = 0; i < 500; i++) expect(pickWeighted(rng, [0, 1, 0])).toBe(1);
  });
  it('picks in proportion to weight', () => {
    const rng = createRng(1);
    const hits = [0, 0];
    for (let i = 0; i < 4000; i++) hits[pickWeighted(rng, [1, 3])]++;
    expect(hits[1] / 4000).toBeGreaterThan(0.7);
    expect(hits[1] / 4000).toBeLessThan(0.8);
  });
  it('returns -1 when nothing can be picked', () => {
    expect(pickWeighted(createRng(1), [0, 0])).toBe(-1);
  });
});
```

- [ ] **Step 4: Run it to make sure it fails**

Run: `npx vitest run tests/rng.test.ts`
Expected: FAIL, `../src/rng` cannot be found

- [ ] **Step 5: Implement**

`src/rng.ts`:

```ts
export type Rng = () => number;

/** mulberry32: small, fast, and identical for the same seed everywhere. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function nextSeed(seed: number): number {
  return Math.floor(createRng(seed)() * 4294967296);
}

/** Index picked at random in proportion to its weight, or -1 if every weight is 0. */
export function pickWeighted(rng: Rng, weights: number[]): number {
  const total = weights.reduce((sum, w) => sum + w, 0);
  if (total <= 0) return -1;
  let roll = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i];
    if (weights[i] > 0 && roll < 0) return i;
  }
  return weights.findLastIndex((w) => w > 0);
}
```

- [ ] **Step 6: Run the test**

Run: `npx vitest run tests/rng.test.ts`
Expected: PASS, 5 tests

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts .gitignore src tests
git commit -m "feat: set up project with seeded random numbers" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```


---

### Task 2: Board rules

**Files:**
- Create: `src/data.ts`, `src/board.ts`
- Test: `tests/board.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces: the constants, `ItemKind`, `ItemDef`, `ITEMS` and `PIGEON` in `data.ts`; `Item { kind, history }`, `Tile { item, dirty }`, `emptyBoard(): Tile[]`, `distance(a, b): number`, `wear(item, tile): number`, `itemScare(item, tile): number`, `scareMap(tiles): number[]`, `tileAttraction(tile): number`, `pigeonCount(tiles): number`

- [ ] **Step 1: Write the failing test**

`tests/board.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { distance, emptyBoard, pigeonCount, scareMap, tileAttraction, wear } from '../src/board';
import type { ItemKind } from '../src/data';

const item = (kind: ItemKind, history: number[] = []) => ({ kind, history });

describe('distance', () => {
  it('counts diagonals as 1 and does not wrap around the edge', () => {
    expect(distance(0, 7)).toBe(1);
    expect(distance(5, 6)).toBe(5);
  });
});

describe('wear', () => {
  it('grows with each wave on the same tile', () => {
    expect(wear(item('owl', [3, 3]), 3)).toBe(2);
  });
  it('is zero on a tile the item has not used', () => {
    expect(wear(item('owl', [3, 3]), 4)).toBe(0);
  });
  it('is remembered after one wave elsewhere and forgotten after two', () => {
    expect(wear(item('owl', [3, 3, 4]), 3)).toBe(2);
    expect(wear(item('owl', [3, 3, 4, 4]), 3)).toBe(0);
  });
});

describe('scareMap', () => {
  it('gives a fresh owl 3 on its own and neighbouring tiles only', () => {
    const board = emptyBoard();
    board[0].item = item('owl');
    const scare = scareMap(board);
    expect([scare[0], scare[1], scare[6], scare[7]]).toEqual([3, 3, 3, 3]);
    expect(scare[2]).toBe(0);
  });
  it('never drops an owl below 0', () => {
    const board = emptyBoard();
    board[0].item = item('owl', [0, 0, 0, 0, 0]);
    expect(scareMap(board)[0]).toBe(0);
  });
  it('does not stack strips with each other, but adds them to an owl', () => {
    const board = emptyBoard();
    board[0].item = item('strips');
    board[1].item = item('strips');
    expect(scareMap(board)[2]).toBe(1);
    board[6].item = item('owl', [6, 6]);
    expect(scareMap(board)[7]).toBe(2);
  });
});

describe('attraction', () => {
  it('counts bare tiles as 0.5 and adds 1 for dirt', () => {
    expect(tileAttraction({ item: null, dirty: false })).toBe(0.5);
    expect(tileAttraction({ item: null, dirty: true })).toBe(1.5);
    expect(tileAttraction({ item: item('table'), dirty: true })).toBe(5);
  });
  it('brings 4 pigeons plus half the total attraction, rounded down', () => {
    const board = emptyBoard();
    expect(pigeonCount(board)).toBe(4);
    board[0].item = item('table');
    board[1].item = item('chair');
    expect(pigeonCount(board)).toBe(6);
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/board.test.ts`
Expected: FAIL, `../src/board` cannot be found

- [ ] **Step 3: Add the numbers**

`src/data.ts`:

```ts
export const COLS = 6;
export const ROWS = 4;
export const TILE_COUNT = COLS * ROWS;

export const START_MONEY = 100;
export const ALLOWANCE = 10;
export const FREE_SCRUBS = 3;
export const SCRUB_COST = 5;

export const BASE_PIGEONS = 4;
export const BARE_ATTRACTION = 0.5;
export const DIRTY_ATTRACTION = 1;
export const STRIPS_CAP = 1;

export const TICKS_PER_SECOND = 20;
export const WAVE_TICKS = 45 * TICKS_PER_SECOND;
export const SPAWN_TICKS = 25 * TICKS_PER_SECOND;
export const FLIGHT_TICKS = 30;
export const STAY_TICKS = 6 * TICKS_PER_SECOND;
export const DROP_TICKS = 3 * TICKS_PER_SECOND;
export const EXIT_TICKS = 20;

export type ItemKind = 'chair' | 'table' | 'owl' | 'strips';

export interface ItemDef {
  name: string;
  cost: number;
  earns: number;
  attraction: number;
  scare: number;
  radius: number;
  hint: string;
}

export const ITEMS: Record<ItemKind, ItemDef> = {
  chair: { name: 'Chair', cost: 20, earns: 4, attraction: 1, scare: 0, radius: 0, hint: 'Earns 4' },
  table: { name: 'Café table', cost: 80, earns: 18, attraction: 4, scare: 0, radius: 0, hint: 'Earns 18, drops crumbs' },
  owl: { name: 'Plastic owl', cost: 30, earns: 0, attraction: 0, scare: 3, radius: 1, hint: 'Strong, wears off. Move it.' },
  strips: { name: 'Reflective strips', cost: 15, earns: 0, attraction: 0, scare: 1, radius: 2, hint: 'Weak and wide' },
};

export const PIGEON = { nerve: 2, maxLandings: 3 };
```

- [ ] **Step 4: Implement the rules**

Tiles are numbered row by row from 0 to 23. An item's `history` holds the tile it stood on in each past wave, which is all that is needed to work out how worn an owl is.

`src/board.ts`:

```ts
import {
  BARE_ATTRACTION, BASE_PIGEONS, COLS, DIRTY_ATTRACTION, ITEMS, STRIPS_CAP, TILE_COUNT, type ItemKind,
} from './data';

export interface Item {
  kind: ItemKind;
  /** The tile this item stood on in each past wave, oldest first. */
  history: number[];
}

export interface Tile {
  item: Item | null;
  dirty: boolean;
}

export function emptyBoard(): Tile[] {
  return Array.from({ length: TILE_COUNT }, () => ({ item: null, dirty: false }));
}

/** Distance in tiles, with diagonals counting as 1. */
export function distance(a: number, b: number): number {
  const dx = Math.abs((a % COLS) - (b % COLS));
  const dy = Math.abs(Math.floor(a / COLS) - Math.floor(b / COLS));
  return Math.max(dx, dy);
}

/** Waves spent on this tile, forgotten once the item has been elsewhere for 2 waves in a row. */
export function wear(item: Item, tile: number): number {
  let count = 0;
  let away = 0;
  for (let i = item.history.length - 1; i >= 0; i--) {
    if (item.history[i] === tile) {
      count++;
      away = 0;
    } else if (++away === 2) {
      break;
    }
  }
  return count;
}

/** Scare value an item has left when standing on the given tile. */
export function itemScare(item: Item, tile: number): number {
  const base = ITEMS[item.kind].scare;
  return item.kind === 'owl' ? Math.max(0, base - wear(item, tile)) : base;
}

/** Total scare value covering each tile. */
export function scareMap(tiles: Tile[]): number[] {
  const sources = tiles.flatMap(({ item }, tile) =>
    item && ITEMS[item.kind].scare > 0
      ? [{ tile, kind: item.kind, radius: ITEMS[item.kind].radius, scare: itemScare(item, tile) }]
      : [],
  );
  return tiles.map((_, target) => {
    let owls = 0;
    let strips = 0;
    for (const source of sources) {
      if (distance(source.tile, target) > source.radius) continue;
      if (source.kind === 'strips') strips += source.scare;
      else owls += source.scare;
    }
    return owls + Math.min(STRIPS_CAP, strips);
  });
}

export function tileAttraction(tile: Tile): number {
  const base = tile.item ? ITEMS[tile.item.kind].attraction : 0;
  return Math.max(BARE_ATTRACTION, base) + (tile.dirty ? DIRTY_ATTRACTION : 0);
}

export function pigeonCount(tiles: Tile[]): number {
  const total = tiles.reduce((sum, t) => sum + (t.item ? ITEMS[t.item.kind].attraction : 0), 0);
  return BASE_PIGEONS + Math.floor(total / 2);
}
```

- [ ] **Step 5: Run the test**

Run: `npx vitest run tests/board.test.ts`
Expected: PASS, 9 tests

- [ ] **Step 6: Commit**

```bash
git add src tests
git commit -m "feat: add board rules for wear, scare and attraction" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```


---

### Task 3: Wave simulation

**Files:**
- Create: `src/sim.ts`
- Test: `tests/sim.test.ts`

**Interfaces:**
- Consumes: `createRng`, `pickWeighted` (Task 1); `Tile`, `emptyBoard`, `pigeonCount`, `scareMap`, `tileAttraction` and the constants (Task 2)
- Produces: `simulateWave(tiles: Tile[], seed: number): WaveResult` with `WaveResult { events: WaveEvent[], dirty: boolean[], pigeons: number, scared: number, duration: number }`. `WaveEvent` has a tick `t`, a `type` of `fly`, `land`, `drop`, `flee` or `leave`, a `pigeon` and a `tile`; `fly` also has `arrive`.

- [ ] **Step 1: Write the failing test**

`tests/sim.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { emptyBoard } from '../src/board';
import { EXIT_TICKS, WAVE_TICKS } from '../src/data';
import { simulateWave } from '../src/sim';

const seeds = Array.from({ length: 50 }, (_, i) => i + 1);

describe('simulateWave', () => {
  it('gives the same wave for the same board and seed', () => {
    expect(simulateWave(emptyBoard(), 42)).toEqual(simulateWave(emptyBoard(), 42));
  });
  it('does not change the board it was given', () => {
    const board = emptyBoard();
    simulateWave(board, 42);
    expect(board).toEqual(emptyBoard());
  });
  it('dirties exactly the tiles that got a dropping, and keeps old dirt', () => {
    const board = emptyBoard();
    board[23].dirty = true;
    const wave = simulateWave(board, 3);
    const dropped = new Set(wave.events.filter((e) => e.type === 'drop').map((e) => e.tile));
    wave.dirty.forEach((d, i) => expect(d).toBe(i === 23 || dropped.has(i)));
  });
  it('lets no pigeon land where the scare value reaches its nerve', () => {
    const board = emptyBoard();
    board[7].item = { kind: 'owl', history: [] };
    const guarded = [0, 1, 2, 6, 7, 8, 12, 13, 14];
    for (const seed of seeds) {
      const landings = simulateWave(board, seed).events.filter((e) => e.type === 'land');
      for (const e of landings) expect(guarded).not.toContain(e.tile);
    }
  });
  it('lands each pigeon at most 3 times and sends every pigeon away', () => {
    for (const seed of seeds) {
      const { events, pigeons } = simulateWave(emptyBoard(), seed);
      for (let id = 0; id < pigeons; id++) {
        const own = events.filter((e) => e.pigeon === id);
        expect(own.filter((e) => e.type === 'land').length).toBeLessThanOrEqual(3);
        expect(['flee', 'leave']).toContain(own[own.length - 1].type);
      }
    }
  });
  it('never puts two pigeons on one tile', () => {
    for (const seed of seeds) {
      const sitting = new Map<number, number>();
      for (const e of simulateWave(emptyBoard(), seed).events) {
        for (const [tile, id] of sitting) if (id === e.pigeon && e.type !== 'drop') sitting.delete(tile);
        if (e.type !== 'land') continue;
        expect(sitting.has(e.tile)).toBe(false);
        sitting.set(e.tile, e.pigeon);
      }
    }
  });
  it('lists events in order and ends within 45 seconds', () => {
    for (const seed of seeds) {
      const { events, duration } = simulateWave(emptyBoard(), seed);
      for (let i = 1; i < events.length; i++) expect(events[i].t).toBeGreaterThanOrEqual(events[i - 1].t);
      expect(duration).toBeLessThanOrEqual(WAVE_TICKS + EXIT_TICKS);
    }
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/sim.test.ts`
Expected: FAIL, `../src/sim` cannot be found

- [ ] **Step 3: Implement**

`src/sim.ts`:

```ts
import { pigeonCount, scareMap, tileAttraction, type Tile } from './board';
import {
  DROP_TICKS, EXIT_TICKS, FLIGHT_TICKS, PIGEON, SPAWN_TICKS, STAY_TICKS, WAVE_TICKS,
} from './data';
import { createRng, pickWeighted } from './rng';

export type WaveEvent =
  | { t: number; type: 'fly'; pigeon: number; tile: number; arrive: number }
  | { t: number; type: 'land'; pigeon: number; tile: number }
  | { t: number; type: 'drop'; pigeon: number; tile: number }
  | { t: number; type: 'flee'; pigeon: number; tile: number }
  | { t: number; type: 'leave'; pigeon: number; tile: number };

export interface WaveResult {
  events: WaveEvent[];
  /** Which tiles are dirty when the wave ends. */
  dirty: boolean[];
  pigeons: number;
  scared: number;
  /** Tick at which the last pigeon is out of sight. */
  duration: number;
}

interface Pigeon {
  id: number;
  state: 'waiting' | 'flying' | 'sitting' | 'gone';
  /** Tick of the next state change. */
  next: number;
  tile: number;
  landings: number;
}

export function simulateWave(tiles: Tile[], seed: number): WaveResult {
  const rng = createRng(seed);
  const scare = scareMap(tiles);
  const live = tiles.map((t) => ({ ...t }));
  const events: WaveEvent[] = [];
  let scared = 0;

  const flock: Pigeon[] = Array.from({ length: pigeonCount(tiles) }, (_, id) => ({
    id,
    state: 'waiting',
    next: Math.floor(rng() * SPAWN_TICKS),
    tile: -1,
    landings: 0,
  }));

  const chooseTile = (p: Pigeon): number => {
    const taken = new Set(
      flock.filter((o) => o.id !== p.id && (o.state === 'flying' || o.state === 'sitting')).map((o) => o.tile),
    );
    return pickWeighted(
      rng,
      live.map((t, i) => (taken.has(i) || i === p.tile ? 0 : tileAttraction(t) / (1 + scare[i]))),
    );
  };

  const takeOff = (p: Pigeon, t: number): void => {
    const from = p.tile;
    const target = p.landings < PIGEON.maxLandings ? chooseTile(p) : -1;
    if (target === -1) {
      if (from !== -1) events.push({ t, type: 'leave', pigeon: p.id, tile: from });
      p.state = 'gone';
      return;
    }
    p.tile = target;
    p.state = 'flying';
    p.next = t + FLIGHT_TICKS;
    events.push({ t, type: 'fly', pigeon: p.id, tile: target, arrive: p.next });
  };

  for (let t = 0; t < WAVE_TICKS; t++) {
    for (const p of flock) {
      if (p.state === 'sitting' && t === p.next - STAY_TICKS + DROP_TICKS) {
        live[p.tile].dirty = true;
        events.push({ t, type: 'drop', pigeon: p.id, tile: p.tile });
      }
      if (p.state === 'gone' || t !== p.next) continue;
      if (p.state !== 'flying') {
        takeOff(p, t);
      } else if (scare[p.tile] >= PIGEON.nerve) {
        scared++;
        p.state = 'gone';
        events.push({ t, type: 'flee', pigeon: p.id, tile: p.tile });
      } else {
        p.state = 'sitting';
        p.landings++;
        p.next = t + STAY_TICKS;
        events.push({ t, type: 'land', pigeon: p.id, tile: p.tile });
      }
    }
  }
  for (const p of flock) {
    if (p.state === 'gone') continue;
    events.push({ t: WAVE_TICKS, type: 'leave', pigeon: p.id, tile: p.tile });
  }

  const lastTick = events.length ? events[events.length - 1].t : 0;
  return {
    events,
    dirty: live.map((t) => t.dirty),
    pigeons: flock.length,
    scared,
    duration: lastTick + EXIT_TICKS,
  };
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run tests/sim.test.ts`
Expected: PASS, 7 tests

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: simulate a wave from a board and a seed" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```


---

### Task 4: Game rules

**Files:**
- Create: `src/game.ts`
- Test: `tests/game.test.ts`

**Interfaces:**
- Consumes: `emptyBoard`, `Tile`, constants (Task 2); `nextSeed` (Task 1); `simulateWave`, `WaveResult` (Task 3)
- Produces: `GameState { tiles, money, round, seed, freeScrubs }`, `Action`, `ActionResult`, `Report { round, pigeons, scared, dirtyTiles, earned, lost, allowance }`, `newGame(seed): GameState`, `act(state, action): ActionResult`, `sellPrice(kind): number`, `scrubPrice(state): number`, `startWave(state): WaveResult`, `finishWave(state, wave): { state, report }`

- [ ] **Step 1: Write the failing test**

`tests/game.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { TILE_COUNT } from '../src/data';
import { act, finishWave, newGame, startWave, type Action, type GameState } from '../src/game';
import type { WaveResult } from '../src/sim';

function run(state: GameState, ...actions: Action[]): GameState {
  for (const action of actions) {
    const result = act(state, action);
    if (!result.ok) throw new Error(result.reason);
    state = result.state;
  }
  return state;
}

function waveWithDirt(...tiles: number[]): WaveResult {
  const dirty = Array.from({ length: TILE_COUNT }, (_, i) => tiles.includes(i));
  return { events: [], dirty, pigeons: 4, scared: 1, duration: 0 };
}

describe('daytime actions', () => {
  it('buys an item without changing the old state', () => {
    const before = newGame(1);
    const after = run(before, { type: 'buy', kind: 'table', tile: 5 });
    expect(after.money).toBe(20);
    expect(after.tiles[5].item?.kind).toBe('table');
    expect(before).toEqual(newGame(1));
  });
  it('refuses a taken tile, a missing tile and an empty wallet', () => {
    const state = run(newGame(1), { type: 'buy', kind: 'table', tile: 5 });
    expect(act(state, { type: 'buy', kind: 'strips', tile: 5 })).toEqual({ ok: false, reason: 'That tile is taken.' });
    expect(act(state, { type: 'buy', kind: 'strips', tile: 99 })).toEqual({ ok: false, reason: 'There is no such tile.' });
    expect(act(state, { type: 'buy', kind: 'owl', tile: 6 })).toEqual({ ok: false, reason: 'Not enough money.' });
  });
  it('moves for free and keeps the item history', () => {
    let state = run(newGame(1), { type: 'buy', kind: 'owl', tile: 0 });
    state = finishWave(state, waveWithDirt()).state;
    const money = state.money;
    state = run(state, { type: 'move', from: 0, to: 9 });
    expect(state.money).toBe(money);
    expect(state.tiles[0].item).toBeNull();
    expect(state.tiles[9].item).toEqual({ kind: 'owl', history: [0] });
  });
  it('refuses to move nothing or onto a taken tile', () => {
    const state = run(newGame(1), { type: 'buy', kind: 'chair', tile: 0 }, { type: 'buy', kind: 'chair', tile: 1 });
    expect(act(state, { type: 'move', from: 3, to: 4 }).ok).toBe(false);
    expect(act(state, { type: 'move', from: 0, to: 1 }).ok).toBe(false);
  });
  it('sells for half the price, rounded down', () => {
    const state = run(newGame(1), { type: 'buy', kind: 'strips', tile: 0 }, { type: 'sell', tile: 0 });
    expect(state.money).toBe(92);
    expect(state.tiles[0].item).toBeNull();
  });
  it('scrubs 3 tiles for free, then for 5 each', () => {
    let state = finishWave(newGame(1), waveWithDirt(0, 1, 2, 3)).state;
    const money = state.money;
    for (const tile of [0, 1, 2]) state = run(state, { type: 'scrub', tile });
    expect(state.money).toBe(money);
    state = run(state, { type: 'scrub', tile: 3 });
    expect(state.money).toBe(money - 5);
    expect(state.tiles.some((t) => t.dirty)).toBe(false);
    expect(act(state, { type: 'scrub', tile: 3 }).ok).toBe(false);
  });
});

describe('finishWave', () => {
  it('pays for clean furniture, plus the allowance', () => {
    const state = run(newGame(1), { type: 'buy', kind: 'chair', tile: 0 }, { type: 'buy', kind: 'chair', tile: 1 });
    const { state: after, report } = finishWave(state, waveWithDirt(1));
    expect(report).toEqual({ round: 1, pigeons: 4, scared: 1, dirtyTiles: 1, earned: 4, lost: 4, allowance: 10 });
    expect(after.money).toBe(60 + 4 + 10);
    expect(after.round).toBe(2);
    expect(after.freeScrubs).toBe(3);
    expect(after.seed).not.toBe(state.seed);
  });
  it('replays the same wave for the same state', () => {
    const state = run(newGame(9), { type: 'buy', kind: 'table', tile: 8 });
    expect(startWave(state)).toEqual(startWave(state));
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/game.test.ts`
Expected: FAIL, `../src/game` cannot be found

- [ ] **Step 3: Implement**

`src/game.ts`:

```ts
import { emptyBoard, type Tile } from './board';
import { ALLOWANCE, FREE_SCRUBS, ITEMS, SCRUB_COST, START_MONEY, type ItemKind } from './data';
import { nextSeed } from './rng';
import { simulateWave, type WaveResult } from './sim';

export interface GameState {
  tiles: Tile[];
  money: number;
  round: number;
  seed: number;
  freeScrubs: number;
}

export type Action =
  | { type: 'buy'; kind: ItemKind; tile: number }
  | { type: 'move'; from: number; to: number }
  | { type: 'sell'; tile: number }
  | { type: 'scrub'; tile: number };

export type ActionResult = { ok: true; state: GameState } | { ok: false; reason: string };

export interface Report {
  round: number;
  pigeons: number;
  scared: number;
  dirtyTiles: number;
  /** Money from furniture on clean tiles. */
  earned: number;
  /** Money missed because furniture was dirty. */
  lost: number;
  allowance: number;
}

const HISTORY_LENGTH = 12;

export function newGame(seed: number): GameState {
  return { tiles: emptyBoard(), money: START_MONEY, round: 1, seed: seed >>> 0, freeScrubs: FREE_SCRUBS };
}

export function sellPrice(kind: ItemKind): number {
  return Math.floor(ITEMS[kind].cost / 2);
}

export function scrubPrice(state: GameState): number {
  return state.freeScrubs > 0 ? 0 : SCRUB_COST;
}

function withTiles(state: GameState, changes: Record<number, Partial<Tile>>): Tile[] {
  return state.tiles.map((t, i) => (changes[i] ? { ...t, ...changes[i] } : t));
}

const fail = (reason: string): ActionResult => ({ ok: false, reason });

/** Applies one daytime action. The given state is never changed. */
export function act(state: GameState, action: Action): ActionResult {
  switch (action.type) {
    case 'buy': {
      const tile = state.tiles[action.tile];
      const { cost } = ITEMS[action.kind];
      if (!tile) return fail('There is no such tile.');
      if (tile.item) return fail('That tile is taken.');
      if (state.money < cost) return fail('Not enough money.');
      const item = { kind: action.kind, history: [] };
      return {
        ok: true,
        state: { ...state, money: state.money - cost, tiles: withTiles(state, { [action.tile]: { item } }) },
      };
    }
    case 'move': {
      const item = state.tiles[action.from]?.item;
      const target = state.tiles[action.to];
      if (!item) return fail('There is nothing to move.');
      if (!target) return fail('There is no such tile.');
      if (target.item) return fail('That tile is taken.');
      return {
        ok: true,
        state: { ...state, tiles: withTiles(state, { [action.from]: { item: null }, [action.to]: { item } }) },
      };
    }
    case 'sell': {
      const item = state.tiles[action.tile]?.item;
      if (!item) return fail('There is nothing to sell.');
      return {
        ok: true,
        state: {
          ...state,
          money: state.money + sellPrice(item.kind),
          tiles: withTiles(state, { [action.tile]: { item: null } }),
        },
      };
    }
    case 'scrub': {
      if (!state.tiles[action.tile]?.dirty) return fail('That tile is clean.');
      const price = scrubPrice(state);
      if (state.money < price) return fail('Not enough money.');
      return {
        ok: true,
        state: {
          ...state,
          money: state.money - price,
          freeScrubs: Math.max(0, state.freeScrubs - 1),
          tiles: withTiles(state, { [action.tile]: { dirty: false } }),
        },
      };
    }
  }
}

export function startWave(state: GameState): WaveResult {
  return simulateWave(state.tiles, state.seed);
}

/** Applies a finished wave: mess, payout, wear on deterrents, and the next day. */
export function finishWave(state: GameState, wave: WaveResult): { state: GameState; report: Report } {
  let earned = 0;
  let lost = 0;
  const tiles = state.tiles.map((t, i): Tile => {
    const dirty = wave.dirty[i];
    if (!t.item) return { item: null, dirty };
    if (dirty) lost += ITEMS[t.item.kind].earns;
    else earned += ITEMS[t.item.kind].earns;
    return { item: { ...t.item, history: [...t.item.history, i].slice(-HISTORY_LENGTH) }, dirty };
  });
  return {
    state: {
      tiles,
      money: state.money + earned + ALLOWANCE,
      round: state.round + 1,
      seed: nextSeed(state.seed),
      freeScrubs: FREE_SCRUBS,
    },
    report: {
      round: state.round,
      pigeons: wave.pigeons,
      scared: wave.scared,
      dirtyTiles: wave.dirty.filter(Boolean).length,
      earned,
      lost,
      allowance: ALLOWANCE,
    },
  };
}
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run tests/game.test.ts`
Expected: PASS, 8 tests

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: add daytime actions, payout and rounds" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```


---

### Task 5: Balance check

**Files:**
- Test: `tests/balance.test.ts`

**Interfaces:**
- Consumes: `scareMap`, `itemScare` (Task 2); `act`, `newGame`, `startWave`, `finishWave` (Task 4)
- Produces: nothing used by later tasks. It guards the numbers in `src/data.ts` whenever they are tuned.

- [ ] **Step 1: Write the test**

A scripted, sensible player plays 100 games. In the scratch run, average mess rose to 11 dirty tiles by round 4 and fell to 2 by round 10. From the worst start (no money, no items, everything dirty) it reached 4 or fewer dirty tiles after 13 rounds in the typical game and 16 in the slowest.

`tests/balance.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { itemScare, scareMap } from '../src/board';
import { ITEMS, PIGEON, TILE_COUNT, type ItemKind } from '../src/data';
import { act, finishWave, newGame, startWave, type Action, type GameState } from '../src/game';

const all = Array.from({ length: TILE_COUNT }, (_, i) => i);

function tryAct(state: GameState, action: Action): GameState {
  const result = act(state, action);
  return result.ok ? result.state : state;
}

const guarded = (state: GameState): number => scareMap(state.tiles).filter((s) => s >= PIGEON.nerve).length;

function bestTile(state: GameState, kind: ItemKind): number {
  let best = -1;
  let score = -1;
  for (const tile of all) {
    const result = act(state, { type: 'buy', kind, tile });
    if (!result.ok) continue;
    const value = ITEMS[kind].scare > 0 ? guarded(result.state) : scareMap(state.tiles)[tile];
    if (value > score) [best, score] = [tile, value];
  }
  return best;
}

/** A sensible player: moves worn owls, scrubs, then keeps furniture and owls in step. */
function playDay(state: GameState): GameState {
  for (const from of all) {
    const item = state.tiles[from].item;
    if (item?.kind !== 'owl' || itemScare(item, from) >= PIGEON.nerve) continue;
    let best = state;
    for (const to of all) {
      const moved = tryAct(state, { type: 'move', from, to });
      if (guarded(moved) > guarded(best)) best = moved;
    }
    state = best;
  }
  for (const tile of all) if (state.freeScrubs > 0) state = tryAct(state, { type: 'scrub', tile });
  const owls = state.tiles.filter((t) => t.item?.kind === 'owl').length;
  const furniture = state.tiles.filter((t) => t.item && ITEMS[t.item.kind].earns > 0).length;
  const wanted: ItemKind = owls * 2 <= furniture ? 'owl' : state.money >= 80 ? 'table' : 'chair';
  const tile = bestTile(state, wanted);
  if (tile !== -1) state = tryAct(state, { type: 'buy', kind: wanted, tile });
  for (const t of all) if (state.money >= 40) state = tryAct(state, { type: 'scrub', tile: t });
  return state;
}

/** Plays the given number of rounds, or fewer if a wave ends with at most `goal` dirty tiles. */
function play(state: GameState, rounds: number, goal = -1): { state: GameState; dirty: number[] } {
  const dirty: number[] = [];
  for (let i = 0; i < rounds; i++) {
    state = playDay(state);
    const done = finishWave(state, startWave(state));
    state = done.state;
    dirty.push(done.report.dirtyTiles);
    expect(state.money).toBeGreaterThanOrEqual(0);
    if (done.report.dirtyTiles <= goal) break;
  }
  return { state, dirty };
}

const seeds = Array.from({ length: 100 }, (_, i) => i + 1);
const average = (values: number[]): number => values.reduce((a, b) => a + b, 0) / values.length;

describe('balance over 100 games', () => {
  it('makes an undefended balcony messy but not hopeless', () => {
    const dirty = average(seeds.map((s) => finishWave(newGame(s), startWave(newGame(s))).report.dirtyTiles));
    expect(dirty).toBeGreaterThan(4);
    expect(dirty).toBeLessThan(16);
  });

  it('rewards a sensible player within ten waves', () => {
    const games = seeds.map((s) => play(newGame(s), 10));
    const income = average(
      games.map((g) => g.state.tiles.reduce((sum, t) => sum + (t.item ? ITEMS[t.item.kind].earns : 0), 0)),
    );
    expect(income).toBeGreaterThan(20);
  });

  it('lets a sensible player recover from no money, no items and a filthy balcony', () => {
    for (const seed of seeds) {
      const start = newGame(seed);
      const worst: GameState = { ...start, money: 0, tiles: start.tiles.map(() => ({ item: null, dirty: true })) };
      const { dirty } = play(worst, 40, 4);
      expect(dirty[dirty.length - 1]).toBeLessThanOrEqual(4);
    }
  });
});
```

- [ ] **Step 2: Run it**

Run: `npx vitest run tests/balance.test.ts`
Expected: PASS, 3 tests, in a few seconds

This checks finished code, so it passes right away. To see that it can fail, set `ALLOWANCE` in `src/data.ts` to 0, run it again, expect 2 of the 3 tests to FAIL, then set it back to 10.

- [ ] **Step 3: Commit**

```bash
git add tests
git commit -m "test: check the balance with a scripted player" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```


---

### Task 6: Playback and drawing

**Files:**
- Create: `src/playback.ts`, `src/sprites.ts`, `src/render.ts`
- Test: `tests/playback.test.ts`, `tests/sprites.test.ts`

**Interfaces:**
- Consumes: `WaveResult`, `simulateWave` (Task 3); `Tile`, `itemScare` (Task 2)
- Produces: `TILE`, `BOARD_X`, `BOARD_Y`, `SCENE_W` (128), `SCENE_H` (116), `tilePoint(tile): Point`, `frameAt(wave, startDirty, tick): Frame` with `Frame { dirty, pigeons: PigeonView[], landed, scared }`; `SPRITES`, `DAY`, `DUSK`; `drawScene(ctx, scene: Scene): void` with `Scene { tiles, dirty, dusk, pigeons, tick, highlight: number[], cursor: number | null }`

- [ ] **Step 1: Write the failing tests**

`tests/playback.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { emptyBoard } from '../src/board';
import { frameAt, tilePoint } from '../src/playback';
import { simulateWave, type WaveResult } from '../src/sim';

const clean = Array.from({ length: 24 }, () => false);

const wave: WaveResult = {
  events: [
    { t: 10, type: 'fly', pigeon: 0, tile: 8, arrive: 40 },
    { t: 40, type: 'land', pigeon: 0, tile: 8 },
    { t: 100, type: 'drop', pigeon: 0, tile: 8 },
    { t: 160, type: 'leave', pigeon: 0, tile: 8 },
  ],
  dirty: clean.map((_, i) => i === 8),
  pigeons: 1,
  scared: 0,
  duration: 180,
};

describe('frameAt', () => {
  it('shows nothing before the first pigeon and after the last', () => {
    expect(frameAt(wave, clean, 5).pigeons).toEqual([]);
    expect(frameAt(wave, clean, 180).pigeons).toEqual([]);
  });
  it('flies a pigeon in and sits it on its tile', () => {
    expect(frameAt(wave, clean, 25).pigeons[0].flying).toBe(true);
    const [sitting] = frameAt(wave, clean, 50).pigeons;
    expect(sitting.flying).toBe(false);
    expect(sitting.x).toBeCloseTo(tilePoint(8).x);
    expect(sitting.y).toBeCloseTo(tilePoint(8).y);
  });
  it('shows a dropping only once it has fallen', () => {
    expect(frameAt(wave, clean, 99).dirty[8]).toBe(false);
    expect(frameAt(wave, clean, 100).dirty[8]).toBe(true);
  });
  it('ends on the same dirt as the simulation, with no pigeons left', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const real = simulateWave(emptyBoard(), seed);
      const last = frameAt(real, clean, real.duration);
      expect(last.dirty).toEqual(real.dirty);
      expect(last.pigeons).toEqual([]);
    }
  });
});
```

`tests/sprites.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { DAY, SPRITES } from '../src/sprites';

describe('sprites', () => {
  it.each(Object.entries(SPRITES))('%s has even rows and known colours', (_, rows) => {
    for (const row of rows) {
      expect(row.length).toBe(rows[0].length);
      for (const key of row) if (key !== '.') expect(DAY).toHaveProperty(key);
    }
  });
});
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `npx vitest run tests/playback.test.ts tests/sprites.test.ts`
Expected: FAIL, `../src/playback` and `../src/sprites` cannot be found

- [ ] **Step 3: Implement playback**

`src/playback.ts`:

```ts
import { COLS, EXIT_TICKS } from './data';
import type { WaveResult } from './sim';

export const TILE = 20;
export const BOARD_X = 4;
export const BOARD_Y = 34;
export const SCENE_W = 128;
export const SCENE_H = 116;

export interface Point {
  x: number;
  y: number;
}

export interface PigeonView extends Point {
  id: number;
  flying: boolean;
  scared: boolean;
  /** True when the pigeon faces left. */
  flip: boolean;
}

export interface Frame {
  dirty: boolean[];
  pigeons: PigeonView[];
  landed: number;
  scared: number;
}

/** Bottom centre of a tile, where things stand. */
export function tilePoint(tile: number): Point {
  return {
    x: BOARD_X + (tile % COLS) * TILE + TILE / 2,
    y: BOARD_Y + Math.floor(tile / COLS) * TILE + TILE - 2,
  };
}

function outside(pigeon: number): Point {
  return { x: pigeon % 2 ? -12 : SCENE_W + 12, y: 14 + ((pigeon * 7) % 24) };
}

interface Path {
  from: Point;
  to: Point;
  start: number;
  end: number;
  leaving: boolean;
  scared: boolean;
}

/** What the scene looks like at one tick of a wave. */
export function frameAt(wave: WaveResult, startDirty: boolean[], tick: number): Frame {
  const dirty = [...startDirty];
  const paths = new Map<number, Path>();
  let landed = 0;
  let scared = 0;

  for (const e of wave.events) {
    if (e.t > tick) break;
    if (e.type === 'drop') {
      dirty[e.tile] = true;
    } else if (e.type === 'land') {
      landed++;
    } else if (e.type === 'fly') {
      const from = paths.get(e.pigeon)?.to ?? outside(e.pigeon);
      paths.set(e.pigeon, { from, to: tilePoint(e.tile), start: e.t, end: e.arrive, leaving: false, scared: false });
    } else {
      const fled = e.type === 'flee';
      if (fled) scared++;
      const from = paths.get(e.pigeon)?.to ?? tilePoint(e.tile);
      paths.set(e.pigeon, { from, to: outside(e.pigeon), start: e.t, end: e.t + EXIT_TICKS, leaving: true, scared: fled });
    }
  }

  const pigeons: PigeonView[] = [];
  for (const [id, p] of paths) {
    const progress = Math.min(1, (tick - p.start) / (p.end - p.start));
    if (p.leaving && progress === 1) continue;
    pigeons.push({
      id,
      x: p.from.x + (p.to.x - p.from.x) * progress,
      y: p.from.y + (p.to.y - p.from.y) * progress - Math.sin(progress * Math.PI) * 10,
      flying: progress < 1,
      scared: p.scared,
      flip: p.to.x < p.from.x,
    });
  }
  pigeons.sort((a, b) => a.y - b.y);
  return { dirty, pigeons, landed, scared };
}
```

- [ ] **Step 4: Add the sprites and palettes**

`src/sprites.ts`:

```ts
/** Each letter is a colour in the palettes below. A dot is transparent. */
export const SPRITES = {
  pigeon: [
    '..........kkk..',
    '.........kdddk.',
    '.........kdrdkk',
    '.........kdddoo',
    '.........kttk..',
    '..kk....kttgk..',
    '.kddkkkkgglgk..',
    'kdddgggggllgk..',
    '.kkdggdddgggk..',
    '...kggddggggk..',
    '....kkgggggk...',
    '......kkkkk....',
    '......o..o.....',
    '.....oo.oo.....',
  ],
  wingsUp: [
    '......kk.........',
    '......kgkk.......',
    '.......kggk......',
    '..kk...kgggk.kkk.',
    '.kddkkkkgggkkdddk',
    'kdddggggggggtdrdk',
    '.kkdgggggggtttdoo',
    '...kkgggggggkkkk.',
    '.....kkkkkkk.....',
  ],
  wingsDown: [
    '..kk.........kkk.',
    '.kddkkkkkkkkkdddk',
    'kdddggggggggtdrdk',
    '.kkdggdddggtttdoo',
    '...kkgdddggggkkk.',
    '.....kdddkkkk....',
    '.....kddk........',
    '......kk.........',
  ],
  owl: [
    '.kk......kk.',
    '.kbkkkkkkbk.',
    '.kbbbbbbbbk.',
    'kbwwbbbbwwbk',
    'kwwkwbbwkwwk',
    'kbwwboobwwbk',
    'kbbbboobbbbk',
    'kbbnnnnnnbbk',
    'kbbnbnbnnbbk',
    'kbbnnbnbnbbk',
    'kbbnnnnnnbbk',
    '.kbbnnnnbbk.',
    '..kkkkkkkk..',
    '...oo..oo...',
  ],
  strips: [
    'kkkkkkkkkkkk',
    '.s..w..s..w.',
    '.w..s..w..s.',
    '.s..w..s..w.',
    '..s..w..s..w',
    '..w..s..w..s',
    '.s..w..s..w.',
    '.w..s..w..s.',
    '.....bb.....',
    '.....bb.....',
    '.....bb.....',
    '....kkkk....',
  ],
  chair: [
    'kk........',
    'knk.......',
    'knk.......',
    'kbk.......',
    'knk.......',
    'knkkkkkkk.',
    'knnnnnnnnk',
    'kbbbbbbbbk',
    'kkkkkkkkkk',
    'kbk....kbk',
    'kbk....kbk',
    'kkk....kkk',
  ],
  table: [
    '.......www........',
    '.......wwwk.......',
    '..kkkkkkkkkkkkkk..',
    '.knnnnnnnnnnnnnnk.',
    'knnnnnnnnnnnnnnnnk',
    '.kbbbbbbbbbbbbbbk.',
    '..kkkkkkkkkkkkkk..',
    '........bb........',
    '........bb........',
    '........bb........',
    '........bb........',
    '.....kkbbbbkk.....',
  ],
  droppings: [
    '...ww.......',
    '.wwwwww..w..',
    'wwwwwwwww...',
    '.wwwwwww..w.',
    '...ww..ww...',
  ],
} as const;

export type SpriteName = keyof typeof SPRITES;

export type Palette = Record<
  'k' | 'g' | 'd' | 'l' | 't' | 'o' | 'w' | 'r' | 'b' | 'n' | 's' | 'wall' | 'wallLine' | 'floorA' | 'floorB' | 'pane' | 'frame',
  string
>;

export const DAY: Palette = {
  k: '#2b2b3a', g: '#8b93a7', d: '#5d6478', l: '#c3cad8', t: '#3fa58b', o: '#f0913a', w: '#ffffff', r: '#ff5a3c',
  b: '#80523a', n: '#c99259', s: '#a9bccf',
  wall: '#e9cfa6', wallLine: '#dcbd8e', floorA: '#b9876a', floorB: '#ab7a5f', pane: '#9fd4ee', frame: '#ffffff',
};

export const DUSK: Palette = {
  k: '#160f2b', g: '#b4b3dc', d: '#7f7ab0', l: '#dcd8f5', t: '#4fc0b5', o: '#f0914f', w: '#e6e0fa', r: '#ffcf4a',
  b: '#6d4560', n: '#a8708a', s: '#8088b8',
  wall: '#4a3a70', wallLine: '#403163', floorA: '#352a58', floorB: '#2d234d', pane: '#ffc75a', frame: '#241a42',
};
```

- [ ] **Step 5: Implement drawing**

The canvas is 128 × 116 pixels and gets enlarged by CSS, so everything here is drawn in real sprite pixels. The dots beside an owl show how much scare it has left.

`src/render.ts`:

```ts
import { itemScare, type Tile } from './board';
import { COLS, ITEMS, ROWS } from './data';
import { BOARD_X, BOARD_Y, SCENE_H, SCENE_W, TILE, tilePoint, type PigeonView } from './playback';
import { DAY, DUSK, SPRITES, type Palette, type SpriteName } from './sprites';

export interface Scene {
  tiles: Tile[];
  dirty: boolean[];
  dusk: boolean;
  pigeons: PigeonView[];
  tick: number;
  /** Tiles to tint, such as the range of a deterrent. */
  highlight: number[];
  /** Tile with an outline: the one under the mouse or picked up to move. */
  cursor: number | null;
}

type Ctx = CanvasRenderingContext2D;

function sprite(ctx: Ctx, pal: Palette, name: SpriteName, centreX: number, bottomY: number, flip = false): void {
  const rows = SPRITES[name];
  const width = rows[0].length;
  const left = Math.round(centreX - width / 2);
  const top = Math.round(bottomY) - rows.length;
  rows.forEach((row, y) => {
    for (let x = 0; x < width; x++) {
      const key = row[flip ? width - 1 - x : x];
      if (key === '.') continue;
      ctx.fillStyle = pal[key as keyof Palette];
      ctx.fillRect(left + x, top + y, 1, 1);
    }
  });
}

function background(ctx: Ctx, pal: Palette): void {
  const box = (colour: string, x: number, y: number, w: number, h: number): void => {
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w, h);
  };
  box(pal.floorB, 0, 0, SCENE_W, SCENE_H);
  box(pal.wall, 0, 0, SCENE_W, BOARD_Y);
  for (let row = 0; row * 5 < BOARD_Y; row++) {
    for (let x = (row % 2) * 6; x < SCENE_W; x += 12) box(pal.wallLine, x, row * 5, 6, 1);
  }
  box(pal.frame, 46, 4, 36, 26);
  box(pal.pane, 48, 6, 15, 22);
  box(pal.pane, 65, 6, 15, 22);
  box(pal.k, 0, BOARD_Y - 1, SCENE_W, 1);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      box((row + col) % 2 ? pal.floorA : pal.floorB, BOARD_X + col * TILE, BOARD_Y + row * TILE, TILE, TILE);
    }
  }
  box(pal.k, 0, SCENE_H - 2, SCENE_W, 2);
}

export function drawScene(ctx: Ctx, scene: Scene): void {
  const pal = scene.dusk ? DUSK : DAY;
  background(ctx, pal);

  ctx.globalAlpha = 0.3;
  ctx.fillStyle = pal.t;
  for (const tile of scene.highlight) {
    ctx.fillRect(BOARD_X + (tile % COLS) * TILE, BOARD_Y + Math.floor(tile / COLS) * TILE, TILE, TILE);
  }
  ctx.globalAlpha = 1;

  scene.tiles.forEach(({ item }, i) => {
    const { x, y } = tilePoint(i);
    if (item) sprite(ctx, pal, item.kind, x, y);
    if (scene.dirty[i]) sprite(ctx, pal, 'droppings', x, y + 1);
    if (item?.kind === 'owl') {
      for (let pip = 0; pip < ITEMS.owl.scare; pip++) {
        ctx.fillStyle = pip < itemScare(item, i) ? pal.t : pal.k;
        ctx.fillRect(x + 7, y - 4 - pip * 3, 2, 2);
      }
    }
  });

  if (scene.cursor !== null) {
    ctx.strokeStyle = pal.w;
    ctx.lineWidth = 1;
    ctx.strokeRect(
      BOARD_X + (scene.cursor % COLS) * TILE + 0.5,
      BOARD_Y + Math.floor(scene.cursor / COLS) * TILE + 0.5,
      TILE - 1,
      TILE - 1,
    );
  }

  for (const p of scene.pigeons) {
    const flap = Math.floor(scene.tick / (p.scared ? 2 : 4)) % 2 === 0;
    sprite(ctx, pal, p.flying ? (flap ? 'wingsUp' : 'wingsDown') : 'pigeon', p.x, p.y, p.flip);
    if (p.scared) {
      ctx.fillStyle = pal.r;
      ctx.fillRect(Math.round(p.x), Math.round(p.y) - 17, 2, 4);
      ctx.fillRect(Math.round(p.x), Math.round(p.y) - 12, 2, 2);
    }
  }
}
```

- [ ] **Step 6: Run the tests and the type check**

Run: `npx vitest run tests/playback.test.ts tests/sprites.test.ts`
Expected: PASS, 12 tests

Run: `npx tsc --noEmit`
Expected: no output

- [ ] **Step 7: Commit**

```bash
git add src tests
git commit -m "feat: draw the balcony and play back waves" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```


---

### Task 7: Page and controls

**Files:**
- Create: `index.html`, `src/style.css`, `src/report.ts`, `src/main.ts`, `README.md`
- Test: `tests/report.test.ts`

**Interfaces:**
- Consumes: everything above
- Produces: the playable `dist/index.html`; `reportLines(report: Report): string[]`

- [ ] **Step 1: Write the failing test**

`tests/report.test.ts`:

```ts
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
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/report.test.ts`
Expected: FAIL, `../src/report` cannot be found

- [ ] **Step 3: Implement the letter**

`src/report.ts`:

```ts
import type { Report } from './game';

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** The morning letter: heading first, then one entry per paragraph. */
export function reportLines(r: Report): string[] {
  const verdict =
    r.dirtyTiles === 0
      ? 'The balcony is spotless. We have no remarks, which is unusual.'
      : r.dirtyTiles <= 4
        ? 'The condition of the balcony is acceptable. We will continue to observe.'
        : 'The condition of the balcony has been noted.';
  return [
    `Building management: incident report no. ${r.round}`,
    `${count(r.pigeons, 'pigeon', 'pigeons')} reported, ${r.scared} turned away. ${count(r.dirtyTiles, 'tile', 'tiles')} soiled.`,
    `Furniture income ${r.earned}, allowance ${r.allowance}.${r.lost > 0 ? ` Income lost to droppings: ${r.lost}.` : ''}`,
    verdict,
  ];
}
```

- [ ] **Step 4: Add the page and its styles**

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
      <canvas id="scene" width="128" height="116" role="img" aria-label="Your balcony"></canvas>
      <p id="message" aria-live="polite"></p>
      <div id="tools"></div>
      <div id="wave"></div>
      <section id="report" aria-live="polite"></section>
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
main { max-width: 536px; margin: 0 auto; padding: 8px 12px 16px; }
h1 { font-size: 16px; margin: 0; }
header { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 12px; margin-bottom: 6px; }
p { margin: 0; }
canvas { display: block; margin: 0 auto; image-rendering: pixelated; cursor: pointer; }
#message { min-height: 42px; padding: 6px 0; color: #c9c2e8; }
#tools { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; }
#wave { display: flex; gap: 6px; margin-top: 8px; }
button {
  font: inherit; color: inherit; text-align: left; padding: 6px 8px;
  background: #2f2750; border: 2px solid #4a3f78; border-radius: 0; cursor: pointer;
}
button:hover { background: #3a3162; }
button[aria-pressed='true'] { border-color: #ffc75a; }
button:disabled { opacity: 0.5; cursor: default; }
button small { display: block; color: #c9c2e8; }
#wave button { flex: 1; text-align: center; }
#wave .start { background: #ffc75a; border-color: #ffc75a; color: #241a42; }
#report:not(:empty) { margin-top: 10px; padding: 10px 12px; background: #f4ecd8; color: #2b2b3a; }
#report h2 { font-size: 14px; margin: 0 0 6px; }
#report p + p { margin-top: 6px; }
```

- [ ] **Step 5: Implement the controls**

The browser stops calling `requestAnimationFrame` while the page is hidden, and `loop` counts at most 0.1 seconds per frame. Together they pause a wave when the page is hidden, without extra code.

`src/main.ts`:

```ts
import './style.css';
import { distance, pigeonCount } from './board';
import { COLS, ITEMS, ROWS, TICKS_PER_SECOND, type ItemKind } from './data';
import { act, finishWave, newGame, scrubPrice, startWave, type Action, type GameState, type Report } from './game';
import { BOARD_X, BOARD_Y, frameAt, SCENE_H, SCENE_W, TILE, type Frame } from './playback';
import { drawScene } from './render';
import { reportLines } from './report';
import type { WaveResult } from './sim';

type Tool = ItemKind | 'move' | 'sell' | 'scrub';

const find = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = find<HTMLCanvasElement>('scene');
const ctx = canvas.getContext('2d')!;

let state: GameState = newGame(Date.now());
let tool: Tool = 'chair';
let carrying: number | null = null;
let hover: number | null = null;
let message = 'Pick something below, then click a tile. Everything nice attracts pigeons.';
let report: Report | null = null;
let wave: { result: WaveResult; tick: number; paused: boolean; speed: 1 | 2 } | null = null;
let lastTime = 0;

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

function toolButton(id: Tool, label: string, detail: string): HTMLButtonElement {
  const el = button(label, detail, () => {
    tool = id;
    carrying = null;
    refresh();
  });
  el.setAttribute('aria-pressed', String(tool === id));
  el.disabled = wave !== null;
  return el;
}

/** Rebuilds everything except the canvas. Called after each change, not each frame. */
function refresh(): void {
  find('stats').textContent = `Day ${state.round} · Money ${state.money} · Next wave: ${pigeonCount(state.tiles)} pigeons`;
  find('message').textContent = wave ? 'Dusk. They are here.' : message;

  const scrub = state.freeScrubs > 0 ? `${state.freeScrubs} free today` : `${scrubPrice(state)} per tile`;
  find('tools').replaceChildren(
    ...(Object.keys(ITEMS) as ItemKind[]).map((kind) =>
      toolButton(kind, `${ITEMS[kind].name} · ${ITEMS[kind].cost}`, ITEMS[kind].hint),
    ),
    toolButton('scrub', 'Scrub', scrub),
    toolButton('move', 'Move', 'Free'),
    toolButton('sell', 'Sell', 'Half the price back'),
  );

  if (wave) {
    const current = wave;
    find('wave').replaceChildren(
      button(current.paused ? 'Continue' : 'Pause', '', () => {
        current.paused = !current.paused;
        refresh();
      }),
      button(current.speed === 1 ? 'Double speed' : 'Normal speed', '', () => {
        current.speed = current.speed === 1 ? 2 : 1;
        refresh();
      }),
    );
  } else {
    const start = button('Let dusk fall', '', beginWave);
    start.className = 'start';
    find('wave').replaceChildren(start);
  }

  const lines = report && !wave ? reportLines(report) : [];
  find('report').replaceChildren(
    ...lines.map((line, i) => {
      const el = document.createElement(i === 0 ? 'h2' : 'p');
      el.textContent = line;
      return el;
    }),
  );
}

function beginWave(): void {
  wave = { result: startWave(state), tick: 0, paused: false, speed: 1 };
  carrying = null;
  refresh();
}

function endWave(result: WaveResult): void {
  ({ state, report } = finishWave(state, result));
  wave = null;
  message = report.dirtyTiles > 0 ? 'Morning. There is something to clean up.' : 'Morning. Nothing to clean up.';
  refresh();
}

function clickTile(tile: number): void {
  if (wave) return;
  let action: Action;
  if (tool === 'move') {
    if (carrying === null) {
      if (state.tiles[tile].item) {
        carrying = tile;
        message = 'Now click where it should go.';
      } else {
        message = 'There is nothing to move.';
      }
      refresh();
      return;
    }
    if (carrying === tile) {
      carrying = null;
      message = 'Left where it was.';
      refresh();
      return;
    }
    action = { type: 'move', from: carrying, to: tile };
  } else if (tool === 'sell' || tool === 'scrub') {
    action = { type: tool, tile };
  } else {
    action = { type: 'buy', kind: tool, tile };
  }
  const result = act(state, action);
  if (result.ok) {
    state = result.state;
    carrying = null;
    message = '';
  } else {
    message = result.reason;
  }
  refresh();
}

function tileAt(event: MouseEvent): number | null {
  const box = canvas.getBoundingClientRect();
  const col = Math.floor((((event.clientX - box.left) / box.width) * SCENE_W - BOARD_X) / TILE);
  const row = Math.floor((((event.clientY - box.top) / box.height) * SCENE_H - BOARD_Y) / TILE);
  return col >= 0 && col < COLS && row >= 0 && row < ROWS ? row * COLS + col : null;
}

/** Range of the deterrent being placed, moved or pointed at. */
function highlighted(): number[] {
  if (wave || hover === null) return [];
  const pointed = state.tiles[hover].item?.kind;
  const moved = carrying === null ? undefined : state.tiles[carrying].item?.kind;
  const kind = moved ?? pointed ?? (tool in ITEMS ? (tool as ItemKind) : undefined);
  if (!kind || ITEMS[kind].scare === 0) return [];
  const centre = hover;
  return state.tiles.map((_, i) => i).filter((i) => distance(i, centre) <= ITEMS[kind].radius);
}

/** Largest whole-number scale that fits, so the pixels stay sharp. */
function resize(): void {
  const room = find('scene').parentElement!.clientWidth - 24;
  const scale = Math.max(2, Math.min(4, Math.floor(room / SCENE_W)));
  canvas.style.width = `${SCENE_W * scale}px`;
  canvas.style.height = `${SCENE_H * scale}px`;
}

function loop(time: number): void {
  const elapsed = Math.min(0.1, (time - lastTime) / 1000);
  lastTime = time;
  if (wave && !wave.paused) {
    wave.tick += elapsed * TICKS_PER_SECOND * wave.speed;
    if (wave.tick >= wave.result.duration) endWave(wave.result);
  }
  const dirty = state.tiles.map((t) => t.dirty);
  const frame: Frame = wave
    ? frameAt(wave.result, dirty, wave.tick)
    : { dirty, pigeons: [], landed: 0, scared: 0 };
  drawScene(ctx, {
    tiles: state.tiles,
    dirty: frame.dirty,
    dusk: wave !== null,
    pigeons: frame.pigeons,
    tick: wave?.tick ?? 0,
    highlight: highlighted(),
    cursor: wave ? null : (carrying ?? hover),
  });
  requestAnimationFrame(loop);
}

canvas.addEventListener('click', (event) => {
  const tile = tileAt(event);
  if (tile !== null) clickTile(tile);
});
canvas.addEventListener('mousemove', (event) => {
  hover = tileAt(event);
});
canvas.addEventListener('mouseleave', () => {
  hover = null;
});
window.addEventListener('resize', resize);

resize();
refresh();
requestAnimationFrame(loop);
```

- [ ] **Step 6: Add the README**

`README.md`:

````markdown
# The Pigeon Problem

A small browser game about a balcony, its furniture, and the pigeons who disagree. Build by day, watch your defences hold or fail at dusk, clean up in the morning.

Stage 1 is a prototype with one question: is watching a wave fun?

## Play

```
npm install
npm run build
```

Then open `dist/index.html` with a double-click. It needs no server and no internet. Reloading starts a new game, since saving comes in stage 2.

## Develop

- `npm test` runs all tests, including 100 scripted games that check the balance.
- The numbers to tune are all in `src/data.ts`.
- Design: `docs/superpowers/specs/`. Plans: `docs/superpowers/plans/`.
````

- [ ] **Step 7: Run everything**

Run: `npm test`
Expected: PASS, 46 tests in 8 files

Run: `npm run build`
Expected: `dist/index.html` is built, about 15 kB, with no other files in `dist`

- [ ] **Step 8: Commit**

```bash
git add index.html README.md src tests
git commit -m "feat: add the playable page" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```


---

### Task 8: Playtest

**Files:**
- No code

**Interfaces:**
- Consumes: `dist/index.html` (Task 7)
- Produces: the user's decision about stage 2

- [ ] **Step 1: Look at it without opening a window**

Take headless Chrome screenshots of the day, a running wave and the morning report at 360 pixels wide. Headless Chrome lays pages out at 500 pixels or more, so put the game in a 360-pixel `<iframe>` on a wrapper page in the scratch folder. Check that nothing is cut off, pigeons are easy to see at dusk, and the letter appears.

- [ ] **Step 2: Hand it to the user**

Tell the user to open `dist/index.html` and play about ten waves, ideally beside WoW or a video. Then ask:

1. Was watching the waves fun, or did you want to do something?
2. Did you understand why a pigeon landed or fled?
3. Did you change your layout because of what you saw?

- [ ] **Step 3: Decide what comes next**

If watching was fun, plan stage 2 (the complete balcony). If it was dull, design active gadgets first, as the spec says. Merge the branch only when the user agrees.


