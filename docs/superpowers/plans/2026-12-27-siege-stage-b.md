# Siege Stage B (The Courtyard): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A third level, the courtyard, with fixed walls, four gateways, a radio, builder pigeons and nests.

**Architecture:** The level stays one table entry, now with an optional wall map. Pigeon types become a table, so that stage C can add glowing ones. Builders follow a second flow field that leads to roosts; everything else keeps following the existing one.

**Tech Stack:** TypeScript 7, Vite 8 with vite-plugin-singlefile, Vitest 5, Canvas 2D. No game engine, no runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-27-siege-design.md`, stage B

All code below was run in a scratch copy before this plan was written: type check, tests and build passed. Nests, winning, the zoom from level 2 and the largest flock (421 pigeons, 122 frames per second, 1 ms of work per frame) were tried in headless Chrome. Levels 1 and 2 gave exactly the same 24 simulated games before and after.

## Global Constraints

- Project folder: `C:\Users\Morris Morrison\projects\the-pigeon-problem`. All paths are relative to it.
- Work on the local branch `siege-courtyard`, cut from `siege-levels`.
- Stage B contains only: level 3, radio, walls and gateways, builders, nests, residents. No glowing pigeons, disinfectant or cafés.
- Levels 1 and 2 keep their rules and difficulty.
- The build is one HTML file that opens with a double-click. No server, account or internet.
- Fixed steps of 1/20 second. The same level, seed and actions always give the same result.
- `data`, `levels`, `rng`, `sim`, `progress`, `zoom` and `hints` never touch the page, the clock or `Math.random`.
- Pixel art is scaled by whole numbers, except during the camera move and in very narrow windows.
- Game text is in English and completely serious. No pigeon is ever hurt.
- This is the user's gaming PC: do not start dev servers or open windows. `npm test` and `npm run build` are fine.
- Do not create a GitHub repository without the user's OK.

## How to use the diffs

Each `diff` block applies with `git apply` to the state the previous step left behind. Save it to a file outside the project first. Lines without a sign show where the change belongs.

## Rules this plan settles

The spec leaves these open. They are written into it together with this plan.

- Only overrun furniture is a roost. Overrun defences attract no builders.
- After its delivery a builder has no twig left and behaves like a regular pigeon.
- Builders walk around working items. Only if a roost is completely enclosed do they soil their way through.
- A finished nest takes no more twigs, so builders move on to the next roost.
- The first resident leaves the nest at the moment the eggs hatch.
- Water, music and clapping reach over walls. Frightened pigeons fly over them.

## File Structure

| File | What changes |
|---|---|
| `src/data.ts` | Table of pigeon types, radio, numbers for nests |
| `src/levels.ts` | Level 3, wall map, `isWall`, `gate`; `special` replaces `fat` |
| `src/sim.ts` | Walls, gateways, builders, nests, residents |
| `src/render.ts` | Cobbles, walls, radio, twigs, nests, residents |
| `src/main.ts` | The text for a nest under the mouse |
| `tests/player.ts`, `tests/balance.test.ts` | The simulated player knows walls and the radio |
| `README.md` | Three levels |

---

### Task 1: Pigeon types as a table

**Files:**
- Modify: `src/data.ts`, `src/levels.ts`, `src/sim.ts`, `src/render.ts`
- Test: `tests/sim.test.ts`

**Interfaces:**
- Consumes: the code on `siege-levels`
- Produces: `type Breed`, `BIRDS: Record<Breed, Bird>` with `nerve`, `walk`, `soil`; `Pigeon.breed` instead of `Pigeon.fat`; `Level.special: { breed, from, share }[]` instead of `Level.fat`

Nothing changes for the player.

- [ ] **Step 0: Branch**

```bash
git switch -c siege-courtyard siege-levels
```

- [ ] **Step 1: Write the failing test**

```diff
diff --git a/tests/sim.test.ts b/tests/sim.test.ts
--- a/tests/sim.test.ts
+++ b/tests/sim.test.ts
@@ -1,5 +1,5 @@
 import { describe, expect, it } from 'vitest';
-import { SPECS, TPS } from '../src/data';
+import { BIRDS, SPECS, TPS, type Breed } from '../src/data';
 import { LEVELS } from '../src/levels';
 import { clap, cleanliness, flowField, income, newSiege as start, nextFlock, place, scrub, sell, step, type Siege } from '../src/sim';
 
@@ -12,8 +12,8 @@ const START_MONEY = ROOF.startMoney;
 const run = (s: Siege, secs: number): void => {
   for (let i = 0; i < secs * TPS; i++) step(s);
 };
-const pigeonAt = (s: Siege, x: number, y: number, fat = false): void => {
-  s.pigeons.push({ x, y, ox: 0, oy: 0, nerve: fat ? 45 : 10, fat, fleeing: false, soiling: false, left: false });
+const pigeonAt = (s: Siege, x: number, y: number, breed: Breed = 'regular'): void => {
+  s.pigeons.push({ x, y, ox: 0, oy: 0, nerve: BIRDS[breed].nerve, breed, fleeing: false, soiling: false, left: false });
 };
 
 describe('siege', () => {
@@ -80,12 +80,12 @@ describe('siege', () => {
     run(s, 2);
     expect(s.scared).toBe(1);
     pigeonAt(s, 15, 10);
-    pigeonAt(s, 15, 10, true);
+    pigeonAt(s, 15, 10, 'fat');
     expect(clap(s, 15, 10)).toBe(true);
     expect(s.scared).toBe(2);
     expect(clap(s, 15, 10)).toBe(false);
     run(s, 2);
-    expect(s.pigeons.filter((p) => !p.fat)).toHaveLength(0);
+    expect(s.pigeons.filter((p) => p.breed !== 'fat')).toHaveLength(0);
   });
 
   it('is lost when the core is overrun', () => {
@@ -155,6 +155,6 @@ describe('siege', () => {
       }
     }
     expect(seen.size).toBeGreaterThan(200);
-    expect([...seen].some((p) => p.fat)).toBe(false);
+    expect([...seen].every((p) => p.breed === 'regular')).toBe(true);
   });
 });
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/sim.test.ts`
Expected: FAIL, 4 failed and 9 passed

- [ ] **Step 3: Implement**

```diff
diff --git a/src/data.ts b/src/data.ts
--- a/src/data.ts
+++ b/src/data.ts
@@ -38,14 +38,24 @@ export const PAY_EVERY = 4;
 /** What a perfectly clean earlier place adds to the pay of the core. */
 export const CLEAN_BONUS = 4;
 
-export const NERVE = 10;
-export const FAT_NERVE = 45;
-export const WALK = 1.1;
-export const FAT_WALK = 0.7;
+export type Breed = 'regular' | 'fat';
+
+export interface Bird {
+  /** How much it can take before it flies away. */
+  nerve: number;
+  /** Tiles per second. */
+  walk: number;
+  /** Dirt per second on whatever it stands next to. */
+  soil: number;
+}
+
+const regular: Bird = { nerve: 10, walk: 1.1, soil: 3 };
+
+export const BIRDS: Record<Breed, Bird> = {
+  regular,
+  fat: { nerve: 45, walk: 0.7, soil: 9 },
+};
 export const FLEE = 9;
-/** Dirt per second on whatever the pigeon stands next to. */
-export const SOIL = 3;
-export const FAT_SOIL = 9;
 
 /** An overrun piece of furniture sends out a pigeon this often. */
 export const ROOST_EVERY = 5;
diff --git a/src/levels.ts b/src/levels.ts
--- a/src/levels.ts
+++ b/src/levels.ts
@@ -1,4 +1,4 @@
-import type { Buildable, Side } from './data';
+import type { Breed, Buildable, Side } from './data';
 
 export interface Flock {
   at: number;
@@ -25,8 +25,8 @@ export interface Level {
   sides: Side[];
   /** Single pigeons per second: at the start, and added per minute. */
   trickle: [number, number];
-  /** From this second on, this share of pigeons is fat. */
-  fat: { from: number; share: number } | null;
+  /** Special pigeons: from this second on, this share of all arrivals. */
+  special: { breed: Breed; from: number; share: number }[];
   flocks: Flock[];
   floor: 'balcony' | 'roof';
   intro: string[];
@@ -47,7 +47,7 @@ export const LEVELS: Level[] = [
     items: ['chair', 'sprinkler'],
     sides: ['south'],
     trickle: [0.06, 0.25],
-    fat: null,
+    special: [],
     flocks: [
       { at: 60, size: 6, sides: 1 },
       { at: 120, size: 20, sides: 1 },
@@ -74,7 +74,7 @@ export const LEVELS: Level[] = [
     items: ['chair', 'table', 'sprinkler', 'owl', 'planter'],
     sides: ['north', 'east', 'south', 'west'],
     trickle: [0.25, 0.4],
-    fat: { from: 150, share: 0.08 },
+    special: [{ breed: 'fat', from: 150, share: 0.08 }],
     flocks: [
       { at: 60, size: 14, sides: 1 },
       { at: 120, size: 35, sides: 1 },
diff --git a/src/render.ts b/src/render.ts
--- a/src/render.ts
+++ b/src/render.ts
@@ -214,7 +214,7 @@ export function draw(ctx: Ctx, { siege, effects, hover, tool, warning, time, bef
     const y = p.y * TILE + 4;
     const beat = Math.floor((siege.tick + p.ox * 40) / (p.fleeing ? 2 : 4)) % 2 === 0;
     // While it soils something it bobs up and down.
-    sprite(ctx, p.fleeing ? (beat ? 'flyA' : 'flyB') : beat ? 'walkA' : 'walkB', x, y + (p.soiling && beat ? 1 : 0), p.left, p.fat ? 2 : 1);
+    sprite(ctx, p.fleeing ? (beat ? 'flyA' : 'flyB') : beat ? 'walkA' : 'walkB', x, y + (p.soiling && beat ? 1 : 0), p.left, p.breed === 'fat' ? 2 : 1);
   }
 
   for (const { effect, age } of effects) {
diff --git a/src/sim.ts b/src/sim.ts
--- a/src/sim.ts
+++ b/src/sim.ts
@@ -1,6 +1,6 @@
 import { createRng, type Rng } from './rng';
 import * as D from './data';
-import { SPECS, TPS, type Buildable, type Kind, type Side } from './data';
+import { BIRDS, SPECS, TPS, type Breed, type Buildable, type Kind, type Side } from './data';
 import type { Level } from './levels';
 
 export interface Building {
@@ -18,7 +18,7 @@ export interface Pigeon {
   ox: number;
   oy: number;
   nerve: number;
-  fat: boolean;
+  breed: Breed;
   fleeing: boolean;
   soiling: boolean;
   left: boolean;
@@ -197,34 +197,35 @@ export function flowField(buildings: (Building | null)[], cols: number): Int16Ar
   return next;
 }
 
-function spawn(s: Siege, side: Side, back: number, fat: boolean): void {
+function spawn(s: Siege, side: Side, back: number, breed: Breed): void {
   const { cols, rows } = s.level;
   const along = s.rng();
   const x = side === 'west' ? -0.5 - back : side === 'east' ? cols + 0.5 + back : along * cols;
   const y = side === 'north' ? -0.5 - back : side === 'south' ? rows + 0.5 + back : along * rows;
-  addPigeon(s, x, y, fat);
+  addPigeon(s, x, y, breed);
 }
 
-function addPigeon(s: Siege, x: number, y: number, fat: boolean): void {
+function addPigeon(s: Siege, x: number, y: number, breed: Breed): void {
   s.pigeons.push({
     x, y, ox: (s.rng() - 0.5) * 0.7, oy: (s.rng() - 0.5) * 0.7,
-    nerve: fat ? D.FAT_NERVE : D.NERVE, fat, fleeing: false, soiling: false, left: false,
+    nerve: BIRDS[breed].nerve, breed, fleeing: false, soiling: false, left: false,
   });
 }
 
 function arrivals(s: Siege): void {
   const now = seconds(s);
-  const { trickle, fat, sides } = s.level;
+  const { trickle, sides } = s.level;
+  const special = s.level.special.filter((x) => now >= x.from);
   if (now >= D.FIRST_PIGEON) s.spawnDebt += (trickle[0] + (trickle[1] * now) / 60) / TPS;
   while (s.spawnDebt >= 1) {
     s.spawnDebt--;
-    spawn(s, sides[Math.floor(s.rng() * sides.length)], 0, fat !== null && now >= fat.from && s.rng() < fat.share);
+    spawn(s, sides[Math.floor(s.rng() * sides.length)], 0, special.find((x) => s.rng() < x.share)?.breed ?? 'regular');
   }
   for (const flock of s.flocks) {
     if (s.tick !== flock.at * TPS) continue;
-    const every = fat && now >= fat.from ? Math.round(1 / fat.share) : Infinity;
     for (let i = 0; i < flock.size; i++) {
-      spawn(s, flock.sides[i % flock.sides.length], s.rng() * 7, (i + 1) % every === 0);
+      const breed = special.find((x) => (i + 1) % Math.round(1 / x.share) === 0)?.breed ?? 'regular';
+      spawn(s, flock.sides[i % flock.sides.length], s.rng() * 7, breed);
     }
   }
 }
@@ -251,7 +252,7 @@ function movePigeon(s: Siege, p: Pigeon, flow: Int16Array): void {
   const { cols, rows } = s.level;
   const col = (tile: number): number => tile % cols;
   const row = (tile: number): number => Math.floor(tile / cols);
-  const speed = p.fat ? D.FAT_WALK : D.WALK;
+  const { walk: speed, soil } = BIRDS[p.breed];
   const c = Math.floor(p.x);
   const r = Math.floor(p.y);
   if (c < 0 || c >= cols || r < 0 || r >= rows) {
@@ -267,7 +268,7 @@ function movePigeon(s: Siege, p: Pigeon, flow: Int16Array): void {
   if (b && !b.overrun) {
     p.soiling = true;
     p.left = target === here ? p.left : col(target) + 0.5 < p.x;
-    b.hp -= (p.fat ? D.FAT_SOIL : D.SOIL) / TPS;
+    b.hp -= soil / TPS;
     // Step up close instead of stopping in the middle of the neighbouring tile.
     if (target !== here && Math.hypot(col(target) + 0.5 - p.x, row(target) + 0.5 - p.y) > 0.9) {
       moveTo(p, col(target) + 0.5, row(target) + 0.5, speed);
@@ -285,7 +286,7 @@ function work(s: Siege, b: Building, tile: number): void {
   if (b.overrun) {
     if (spec.pay > 0 && b.timer >= D.ROOST_EVERY * TPS) {
       b.timer = 0;
-      addPigeon(s, x, y, false);
+      addPigeon(s, x, y, 'regular');
     }
     return;
   }
```

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run tests/sim.test.ts`
Expected: PASS, 13 tests

Run: `npx tsc --noEmit`
Expected: no output

- [ ] **Step 5: Commit**

```bash
git add src/data.ts src/levels.ts src/render.ts src/sim.ts tests/sim.test.ts
git commit -m "refactor: describe pigeon types in a table" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 2: Walls, gateways, the radio and level 3

**Files:**
- Modify: `src/data.ts`, `src/levels.ts`, `src/sim.ts`, `src/render.ts`
- Test: `tests/levels.test.ts`, `tests/sim.test.ts`

**Interfaces:**
- Consumes: `Breed`, `Level.special`
- Produces: `Level.walls?: string[]`, `isWall(level, tile): boolean`, `gate(level, side): number[]`; `flowField(s: Pick<Siege, 'buildings' | 'level'>): Int16Array`; `SPECS.radio`

Pigeons enter only through gaps in the edge. In levels without walls every edge tile is a gap, so levels 1 and 2 stay as they are.

- [ ] **Step 1: Write the failing test**

```diff
diff --git a/tests/levels.test.ts b/tests/levels.test.ts
--- a/tests/levels.test.ts
+++ b/tests/levels.test.ts
@@ -1,5 +1,6 @@
 import { expect, it } from 'vitest';
-import { LEVELS } from '../src/levels';
+import { gate, isWall, LEVELS } from '../src/levels';
+import { flowField, newSiege } from '../src/sim';
 
 it('numbers the levels 1, 2, ... in order', () => {
   expect(LEVELS.map((l) => l.id)).toEqual(LEVELS.map((_, i) => i + 1));
@@ -14,6 +15,16 @@ it.each(LEVELS)('$name makes sense', (level) => {
   // The last flock needs time to arrive and matter.
   expect(times.at(-1)!).toBeLessThanOrEqual(level.end - 45);
   for (const flock of level.flocks) expect(flock.sides).toBeLessThanOrEqual(level.sides.length);
+  for (const side of level.sides) expect(gate(level, side).length).toBeGreaterThan(0);
+});
+
+it.each(LEVELS.filter((l) => l.walls))('$name has walls of the right size that lock nothing in', (level) => {
+  expect(level.walls!.map((row) => row.length)).toEqual(Array(level.rows).fill(level.cols));
+  const s = newSiege(level, 1);
+  const flow = flowField(s);
+  flow.forEach((next, tile) => {
+    if (tile !== s.core) expect(next >= 0).toBe(!isWall(level, tile));
+  });
 });
 
 it('never takes an item away again', () => {
diff --git a/tests/sim.test.ts b/tests/sim.test.ts
--- a/tests/sim.test.ts
+++ b/tests/sim.test.ts
@@ -1,9 +1,9 @@
 import { describe, expect, it } from 'vitest';
 import { BIRDS, SPECS, TPS, type Breed } from '../src/data';
-import { LEVELS } from '../src/levels';
+import { isWall, LEVELS } from '../src/levels';
 import { clap, cleanliness, flowField, income, newSiege as start, nextFlock, place, scrub, sell, step, type Siege } from '../src/sim';
 
-const [BALCONY, ROOF] = LEVELS;
+const [BALCONY, ROOF, COURTYARD] = LEVELS;
 const COLS = ROOF.cols;
 const newSiege = (seed: number): Siege => start(ROOF, seed);
 const CENTRE = newSiege(1).core;
@@ -12,6 +12,13 @@ const START_MONEY = ROOF.startMoney;
 const run = (s: Siege, secs: number): void => {
   for (let i = 0; i < secs * TPS; i++) step(s);
 };
+/** As run, but the core never falls. */
+const hold = (s: Siege, secs: number): void => {
+  for (let i = 0; i < secs * TPS; i++) {
+    s.buildings[s.core]!.hp = SPECS.core.hp;
+    step(s);
+  }
+};
 const pigeonAt = (s: Siege, x: number, y: number, breed: Breed = 'regular'): void => {
   s.pigeons.push({ x, y, ox: 0, oy: 0, nerve: BIRDS[breed].nerve, breed, fleeing: false, soiling: false, left: false });
 };
@@ -47,10 +54,10 @@ describe('siege', () => {
     const s = newSiege(1);
     s.money = 1000;
     place(s, 'planter', CENTRE - 2);
-    let flow = flowField(s.buildings, COLS);
+    let flow = flowField(s);
     expect(flow[CENTRE - 3]).not.toBe(CENTRE - 2);
     for (const d of [-1, 1, -COLS, COLS]) place(s, 'planter', CENTRE + d);
-    flow = flowField(s.buildings, COLS);
+    flow = flowField(s);
     expect([-1, 1, -COLS, COLS].map((d) => flow[CENTRE + d])).toEqual(Array(4).fill(CENTRE));
   });
 
@@ -158,3 +165,47 @@ describe('siege', () => {
     expect([...seen].every((p) => p.breed === 'regular')).toBe(true);
   });
 });
+
+describe('courtyard', () => {
+  /** Column and row to tile. */
+  const at = (col: number, row: number): number => row * COURTYARD.cols + col;
+  /** Nobody arrives by themselves, and there is money for everything. */
+  const quiet = (): Siege => {
+    const s = start(COURTYARD, 1);
+    s.spawnDebt = -1000;
+    s.money = 1000;
+    return s;
+  };
+  it('does not allow building on a wall', () => {
+    const s = quiet();
+    expect(place(s, 'planter', at(0, 0))).toMatch(/wall/);
+    expect(s.money).toBe(1000);
+  });
+
+  it('keeps walking pigeons out of the walls', () => {
+    const s = start(COURTYARD, 4);
+    let steps = 0;
+    for (let i = 0; i < 135 * TPS; i++) {
+      hold(s, 1 / TPS);
+      for (const p of s.pigeons) {
+        const [c, r] = [Math.floor(p.x), Math.floor(p.y)];
+        if (p.fleeing || c < 0 || r < 0 || c >= COURTYARD.cols || r >= COURTYARD.rows) continue;
+        steps++;
+        if (isWall(COURTYARD, at(c, r))) throw new Error(`pigeon in the wall at ${c}, ${r}`);
+      }
+    }
+    expect(steps).toBeGreaterThan(1000);
+  });
+
+  it('scares a whole crowd with a radio, but not all the time', () => {
+    const s = quiet();
+    place(s, 'radio', at(3, 7));
+    for (let i = 0; i < 3; i++) pigeonAt(s, 3.5, 5.5);
+    run(s, 2.5);
+    expect(s.pigeons.map((p) => p.nerve)).toEqual(Array(3).fill(BIRDS.regular.nerve - SPECS.radio.hit));
+    run(s, 2.4);
+    expect(s.scared).toBe(0);
+    run(s, 0.1);
+    expect(s.scared).toBe(3);
+  });
+});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/levels.test.ts tests/sim.test.ts`
Expected: FAIL, 6 failed and 14 passed

- [ ] **Step 3: Implement**

```diff
diff --git a/src/data.ts b/src/data.ts
--- a/src/data.ts
+++ b/src/data.ts
@@ -1,7 +1,7 @@
 export const TPS = 20;
 
 /** The core is what the level is about: breakfast first, later the place defended before. */
-export type Kind = 'core' | 'chair' | 'table' | 'planter' | 'owl' | 'sprinkler';
+export type Kind = 'core' | 'chair' | 'table' | 'planter' | 'owl' | 'sprinkler' | 'radio';
 export type Buildable = Exclude<Kind, 'core'>;
 export type Side = 'north' | 'east' | 'south' | 'west';
 
@@ -32,6 +32,7 @@ export const SPECS: Record<Kind, Spec> = {
   planter: { ...plain, name: 'Planter', hint: 'Blocks the way', cost: 8, hp: 100 },
   owl: { ...plain, name: 'Plastic owl', hint: 'Unsettles all close by', cost: 45, hp: 60, radius: 1.9, hit: 2, every: 0.5, all: true },
   sprinkler: { ...plain, name: 'Sprinkler', hint: 'Long range, one at a time', cost: 60, hp: 45, radius: 4, hit: 5, every: 0.5 },
+  radio: { ...plain, name: 'Radio', hint: 'Scares a whole crowd', cost: 170, hp: 60, radius: 3, hit: 8, every: 2.5, all: true },
 };
 
 export const PAY_EVERY = 4;
diff --git a/src/levels.ts b/src/levels.ts
--- a/src/levels.ts
+++ b/src/levels.ts
@@ -28,7 +28,9 @@ export interface Level {
   /** Special pigeons: from this second on, this share of all arrivals. */
   special: { breed: Breed; from: number; share: number }[];
   flocks: Flock[];
-  floor: 'balcony' | 'roof';
+  floor: 'balcony' | 'roof' | 'courtyard';
+  /** One text per row, # is a wall. Pigeons enter through the gaps at the edge. Without it there are no walls. */
+  walls?: string[];
   intro: string[];
   won: string;
   lost: string;
@@ -91,4 +93,66 @@ export const LEVELS: Level[] = [
     won: 'The roof terrace is yours. Building management is reviewing its opinion of you.',
     lost: 'Building management has seen the balcony and prefers not to comment.',
   },
+  {
+    id: 3,
+    name: 'The courtyard',
+    core: 'Terrace',
+    cols: 23,
+    rows: 15,
+    centre: [11, 7],
+    end: 420,
+    startMoney: 180,
+    items: ['chair', 'table', 'sprinkler', 'owl', 'planter', 'radio'],
+    sides: ['north', 'east', 'south', 'west'],
+    trickle: [0.25, 0.3],
+    special: [{ breed: 'fat', from: 150, share: 0.08 }],
+    flocks: [
+      { at: 60, size: 12, sides: 1 },
+      { at: 120, size: 30, sides: 1 },
+      { at: 180, size: 55, sides: 1 },
+      { at: 240, size: 100, sides: 2 },
+      { at: 300, size: 180, sides: 2 },
+      { at: 360, size: 400, sides: 4 },
+    ],
+    floor: 'courtyard',
+    walls: [
+      '####...################',
+      '#.....................#',
+      '#.....................#',
+      '#.....###......###.....',
+      '#.....#..........#.....',
+      '#.....#..........#.....',
+      '#.....................#',
+      '#.....................#',
+      '#.....................#',
+      '.....#..........#.....#',
+      '.....#..........#.....#',
+      '.....###......###.....#',
+      '#.....................#',
+      '#.....................#',
+      '################...####',
+    ],
+    intro: [
+      'Your roof terrace now overlooks the courtyard. Defend it until 15:00. There are four gateways, and nobody has a key.',
+      'New: a radio scares a whole crowd at once. Planters can close a gateway for a while.',
+      'Some pigeons carry twigs. They take them to anything overrun that used to pay you. Three twigs make a nest, and the eggs hatch after 30 seconds. Scrub early: clearing a nest costs the full price.',
+    ],
+    won: 'The courtyard is yours. Building management has started to greet you first.',
+    lost: 'Building management has received a change of address from several hundred pigeons.',
+  },
 ];
+
+const EDGE: Record<Side, (level: Level, i: number) => number> = {
+  north: (_, i) => i,
+  south: ({ cols, rows }, i) => (rows - 1) * cols + i,
+  west: ({ cols }, i) => i * cols,
+  east: ({ cols }, i) => i * cols + cols - 1,
+};
+
+export const isWall = ({ walls, cols }: Level, tile: number): boolean => walls?.[Math.floor(tile / cols)][tile % cols] === '#';
+
+/** Where one can get in on this side, as columns (north, south) or rows (west, east). */
+export function gate(level: Level, side: Side): number[] {
+  const length = side === 'north' || side === 'south' ? level.cols : level.rows;
+  return Array.from({ length }, (_, i) => i).filter((i) => !isWall(level, EDGE[side](level, i)));
+}
diff --git a/src/render.ts b/src/render.ts
--- a/src/render.ts
+++ b/src/render.ts
@@ -25,6 +25,10 @@ export const LOCAL = {
     '....sssss...', '...s..s..s..', '......k.....', '...kkkkkkk..', '..koooooook.', '...kkkkkkk..', '.....kk.....',
     '.....kk.....', '....kttk....', '...kttttk...', '..kttttttk..', '..kkkkkkkk..',
   ],
+  radio: [
+    '..........s...', '.........s....', '........s.....', '.kkkkkkkkkkkk.', 'krrrrrrrrrrrrk', 'krkkkkrrwwwwrk',
+    'krkddkrrwkwwrk', 'krkddkrrrrrrrk', 'krkkkkrrorrork', 'krrrrrrrrrrrrk', '.kkkkkkkkkkkk.', '..kk......kk..',
+  ],
 } as const;
 
 const ALL = { ...SPRITES, ...LOCAL };
diff --git a/src/sim.ts b/src/sim.ts
--- a/src/sim.ts
+++ b/src/sim.ts
@@ -1,7 +1,7 @@
 import { createRng, type Rng } from './rng';
 import * as D from './data';
 import { BIRDS, SPECS, TPS, type Breed, type Buildable, type Kind, type Side } from './data';
-import type { Level } from './levels';
+import { gate, isWall, type Level } from './levels';
 
 export interface Building {
   kind: Kind;
@@ -97,6 +97,7 @@ export const nextFlock = (s: Siege): Siege['flocks'][number] | undefined => s.fl
 
 /** Each returns null if it worked, otherwise the reason it did not. */
 export function place(s: Siege, kind: Buildable, tile: number): string | null {
+  if (isWall(s.level, tile)) return 'That is a wall.';
   if (s.buildings[tile]) return 'Something is already there.';
   if (s.money < SPECS[kind].cost) return `Not enough money. ${SPECS[kind].name} costs ${SPECS[kind].cost}.`;
   s.money -= SPECS[kind].cost;
@@ -168,9 +169,11 @@ function neighbours(tile: number, cols: number, tiles: number): number[] {
 
 /**
  * Cheapest way from every tile to the closest working thing. Planters are not
- * a target, but walking through one costs as much as a detour of 10 tiles.
+ * a target, but walking through one costs as much as a detour of 10
+ * tiles. Nobody walks through walls.
  */
-export function flowField(buildings: (Building | null)[], cols: number): Int16Array {
+export function flowField({ buildings, level }: Pick<Siege, 'buildings' | 'level'>): Int16Array {
+  const { cols } = level;
   const tiles = buildings.length;
   const cost = new Float64Array(tiles).fill(Infinity);
   const next = new Int16Array(tiles).fill(-1);
@@ -187,6 +190,7 @@ export function flowField(buildings: (Building | null)[], cols: number): Int16Ar
     const tile = open.splice(best, 1)[0];
     const step = buildings[tile]?.kind === 'planter' ? 11 : 1;
     for (const n of neighbours(tile, cols, tiles)) {
+      if (isWall(level, n)) continue;
       if (cost[tile] + step < cost[n]) {
         if (cost[n] === Infinity) open.push(n);
         cost[n] = cost[tile] + step;
@@ -199,9 +203,11 @@ export function flowField(buildings: (Building | null)[], cols: number): Int16Ar
 
 function spawn(s: Siege, side: Side, back: number, breed: Breed): void {
   const { cols, rows } = s.level;
-  const along = s.rng();
-  const x = side === 'west' ? -0.5 - back : side === 'east' ? cols + 0.5 + back : along * cols;
-  const y = side === 'north' ? -0.5 - back : side === 'south' ? rows + 0.5 + back : along * rows;
+  const open = gate(s.level, side);
+  const spot = s.rng() * open.length;
+  const along = open[Math.floor(spot)] + (spot % 1);
+  const x = side === 'west' ? -0.5 - back : side === 'east' ? cols + 0.5 + back : along;
+  const y = side === 'north' ? -0.5 - back : side === 'south' ? rows + 0.5 + back : along;
   addPigeon(s, x, y, breed);
 }
 
@@ -297,7 +303,10 @@ function work(s: Siege, b: Building, tile: number): void {
   }
   if (spec.radius === 0 || b.timer < spec.every * TPS) return;
   if (spec.all) {
-    if (hitAll(s, x, y, spec.radius, spec.hit)) b.timer = 0;
+    if (!hitAll(s, x, y, spec.radius, spec.hit)) return;
+    b.timer = 0;
+    // The owl works all the time, so a ring for each hit would only flicker.
+    if (b.kind === 'radio') s.effects.push({ type: 'ring', x, y, radius: spec.radius });
     return;
   }
   let nearest: Pigeon | null = null;
@@ -321,7 +330,7 @@ export function step(s: Siege): void {
   if (s.outcome !== 'playing') return;
   s.tick++;
   arrivals(s);
-  s.flow ??= flowField(s.buildings, s.level.cols);
+  s.flow ??= flowField(s);
   const before = s.buildings[s.core]!.hp;
   for (const p of s.pigeons) movePigeon(s, p, s.flow);
   s.pigeons = s.pigeons.filter((p) => !p.fleeing || p.y > -2);
```

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run tests/levels.test.ts tests/sim.test.ts`
Expected: PASS, 22 tests

Run: `npx tsc --noEmit`
Expected: no output

- [ ] **Step 5: Commit**

```bash
git add src/data.ts src/levels.ts src/render.ts src/sim.ts tests/levels.test.ts tests/sim.test.ts
git commit -m "feat: add the courtyard with walls, gateways and the radio" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 3: Builders and nests

**Files:**
- Modify: `src/data.ts`, `src/levels.ts`, `src/sim.ts`, `src/main.ts`, `tests/player.ts`
- Test: `tests/sim.test.ts`

**Interfaces:**
- Consumes: `flowField`, `BIRDS`, `LEVELS[2]`
- Produces: `Building.twigs`, `Building.nestAge`, `isNest(b)`, `isHatched(b)`; `scrubCost(b: Building)` instead of `scrubCost(kind)`; `flowField(s, isTarget?)`; `TWIGS`, `HATCH`, `RESIDENT_EVERY`

- [ ] **Step 1: Write the failing test**

```diff
diff --git a/tests/sim.test.ts b/tests/sim.test.ts
--- a/tests/sim.test.ts
+++ b/tests/sim.test.ts
@@ -1,7 +1,7 @@
 import { describe, expect, it } from 'vitest';
 import { BIRDS, SPECS, TPS, type Breed } from '../src/data';
 import { isWall, LEVELS } from '../src/levels';
-import { clap, cleanliness, flowField, income, newSiege as start, nextFlock, place, scrub, sell, step, type Siege } from '../src/sim';
+import { clap, cleanliness, flowField, income, isHatched, isNest, newSiege as start, nextFlock, place, scrub, scrubCost, sell, step, type Siege } from '../src/sim';
 
 const [BALCONY, ROOF, COURTYARD] = LEVELS;
 const COLS = ROOF.cols;
@@ -176,6 +176,12 @@ describe('courtyard', () => {
     s.money = 1000;
     return s;
   };
+  const roost = (s: Siege, tile: number, twigs = 0): void => {
+    place(s, 'chair', tile);
+    Object.assign(s.buildings[tile]!, { hp: 0, overrun: true, twigs });
+    s.flow = null;
+  };
+
   it('does not allow building on a wall', () => {
     const s = quiet();
     expect(place(s, 'planter', at(0, 0))).toMatch(/wall/);
@@ -197,6 +203,57 @@ describe('courtyard', () => {
     expect(steps).toBeGreaterThan(1000);
   });
 
+  it('lets builders pass working items and build a nest with three twigs', () => {
+    const s = quiet();
+    roost(s, at(3, 7));
+    place(s, 'chair', at(9, 7));
+    for (let i = 1; i <= 3; i++) {
+      pigeonAt(s, 8.5, 8.5, 'builder');
+      s.buildings[at(3, 7)]!.timer = 0;
+      run(s, 4);
+      expect(s.buildings[at(9, 7)]!.hp).toBe(SPECS.chair.hp);
+      expect(s.pigeons[0].breed).toBe('builder');
+      run(s, 2);
+      expect(s.buildings[at(3, 7)]!.twigs).toBe(i);
+      expect(s.pigeons.some((p) => p.breed === 'builder')).toBe(false);
+      s.pigeons = [];
+    }
+    expect(isNest(s.buildings[at(3, 7)]!)).toBe(true);
+  });
+
+  it('treats builders like regular pigeons while there is no roost', () => {
+    const s = quiet();
+    place(s, 'chair', at(3, 7));
+    pigeonAt(s, 4.4, 7.5, 'builder');
+    run(s, 1);
+    expect(s.buildings[at(3, 7)]!.hp).toBeLessThan(SPECS.chair.hp);
+  });
+
+  it('hatches a nest after 30 seconds, then sends a resident every 4', () => {
+    const s = quiet();
+    roost(s, at(3, 7), 3);
+    const residents = (): number => s.pigeons.filter((p) => p.breed === 'resident').length;
+    run(s, 29.9);
+    expect([isHatched(s.buildings[at(3, 7)]!), residents()]).toEqual([false, 0]);
+    run(s, 0.1);
+    expect([isHatched(s.buildings[at(3, 7)]!), residents()]).toEqual([true, 1]);
+    expect(s.pigeons.at(-1)!.nerve).toBe(20);
+    run(s, 4);
+    expect(residents()).toBe(2);
+  });
+
+  it('charges the full price for clearing a nest, and starts afresh', () => {
+    const s = quiet();
+    const tile = at(3, 7);
+    roost(s, tile, 2);
+    expect(scrubCost(s.buildings[tile]!)).toBe(12);
+    s.buildings[tile]!.twigs = 3;
+    const { money } = s;
+    expect(scrub(s, tile)).toBeNull();
+    expect(s.money).toBe(money - SPECS.chair.cost);
+    expect(s.buildings[tile]).toMatchObject({ overrun: false, twigs: 0, nestAge: 0 });
+  });
+
   it('scares a whole crowd with a radio, but not all the time', () => {
     const s = quiet();
     place(s, 'radio', at(3, 7));
@@ -208,4 +265,13 @@ describe('courtyard', () => {
     run(s, 0.1);
     expect(s.scared).toBe(3);
   });
+
+  it('sends builders only once they are announced', () => {
+    const s = start(COURTYARD, 1);
+    const breeds = (): Set<Breed> => new Set(s.pigeons.map((p) => p.breed));
+    hold(s, 59);
+    expect(breeds()).toEqual(new Set(['regular']));
+    hold(s, 1);
+    expect(breeds()).toContain('builder');
+  });
 });
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/sim.test.ts`
Expected: FAIL, 5 failed and 16 passed

- [ ] **Step 3: Implement**

```diff
diff --git a/src/data.ts b/src/data.ts
--- a/src/data.ts
+++ b/src/data.ts
@@ -39,7 +39,7 @@ export const PAY_EVERY = 4;
 /** What a perfectly clean earlier place adds to the pay of the core. */
 export const CLEAN_BONUS = 4;
 
-export type Breed = 'regular' | 'fat';
+export type Breed = 'regular' | 'fat' | 'builder' | 'resident';
 
 export interface Bird {
   /** How much it can take before it flies away. */
@@ -55,11 +55,20 @@ const regular: Bird = { nerve: 10, walk: 1.1, soil: 3 };
 export const BIRDS: Record<Breed, Bird> = {
   regular,
   fat: { nerve: 45, walk: 0.7, soil: 9 },
+  /** Carries a twig to a roost, if there is one. */
+  builder: regular,
+  /** Hatched here. */
+  resident: { ...regular, nerve: 20 },
 };
 export const FLEE = 9;
 
 /** An overrun piece of furniture sends out a pigeon this often. */
 export const ROOST_EVERY = 5;
+/** So many deliveries turn a roost into a nest. */
+export const TWIGS = 3;
+/** Seconds until the eggs of a nest hatch, and between residents afterwards. */
+export const HATCH = 30;
+export const RESIDENT_EVERY = 4;
 export const SCRUB_SHARE = 0.4;
 export const SELL_SHARE = 0.5;
 
diff --git a/src/levels.ts b/src/levels.ts
--- a/src/levels.ts
+++ b/src/levels.ts
@@ -105,7 +105,10 @@ export const LEVELS: Level[] = [
     items: ['chair', 'table', 'sprinkler', 'owl', 'planter', 'radio'],
     sides: ['north', 'east', 'south', 'west'],
     trickle: [0.25, 0.3],
-    special: [{ breed: 'fat', from: 150, share: 0.08 }],
+    special: [
+      { breed: 'fat', from: 150, share: 0.08 },
+      { breed: 'builder', from: 60, share: 0.25 },
+    ],
     flocks: [
       { at: 60, size: 12, sides: 1 },
       { at: 120, size: 30, sides: 1 },
diff --git a/src/main.ts b/src/main.ts
--- a/src/main.ts
+++ b/src/main.ts
@@ -194,7 +194,7 @@ function status(): void {
   const under = hover && siege.buildings[hover.tile];
   const about =
     under && under.kind !== 'core' && under.hp < SPECS[under.kind].hp
-      ? `${SPECS[under.kind].name}: scrubbing costs ${scrubCost(under.kind)}.`
+      ? `${SPECS[under.kind].name}: scrubbing costs ${scrubCost(under)}.`
       : '';
   const line = phase !== 'running' ? '' : message || about || hint(siege) || (paused ? 'Paused. You can still build.' : '');
   if (find('message').textContent !== line) find('message').textContent = line;
diff --git a/src/sim.ts b/src/sim.ts
--- a/src/sim.ts
+++ b/src/sim.ts
@@ -9,6 +9,10 @@ export interface Building {
   /** Overrun: does not work until scrubbed. Furniture becomes a roost. */
   overrun: boolean;
   timer: number;
+  /** Twigs brought to this roost. With TWIGS of them it is a nest. */
+  twigs: number;
+  /** Steps since it became a nest. */
+  nestAge: number;
 }
 
 export interface Pigeon {
@@ -50,13 +54,25 @@ export interface Siege {
   rng: Rng;
   spawnDebt: number;
   /** Next tile on the way to the closest target. Null means it must be worked out again. */
-  flow: Int16Array | null;
+  flow: Flow | null;
 }
 
-const build = (kind: Kind): Building => ({ kind, hp: SPECS[kind].hp, overrun: false, timer: 0 });
+interface Flow {
+  /** To whatever still works. */
+  work: Int16Array;
+  /** To roosts that still need twigs. Null if there are none. */
+  roosts: Int16Array | null;
+}
+
+const build = (kind: Kind): Building => ({ kind, hp: SPECS[kind].hp, overrun: false, timer: 0, twigs: 0, nestAge: 0 });
 
 export const seconds = (s: Siege): number => s.tick / TPS;
-export const scrubCost = (kind: Kind): number => Math.max(4, Math.round(SPECS[kind].cost * D.SCRUB_SHARE));
+export const isNest = (b: Building): boolean => b.twigs >= D.TWIGS;
+export const isHatched = (b: Building): boolean => isNest(b) && b.nestAge >= D.HATCH * TPS;
+const isRoost = (b: Building): boolean => b.overrun && SPECS[b.kind].pay > 0;
+/** A nest costs the full price. */
+export const scrubCost = (b: Building): number =>
+  Math.max(4, Math.round(SPECS[b.kind].cost * (isNest(b) ? 1 : D.SCRUB_SHARE)));
 
 /** Cleanliness of the place defended before, from 0 to 1. */
 export function newSiege(level: Level, seed: number, cleanliness = 0): Siege {
@@ -111,7 +127,7 @@ export function scrub(s: Siege, tile: number): string | null {
   if (!b) return 'Nothing to scrub here.';
   if (b.kind === 'core') return `${s.level.core} recovers by itself once it is left alone.`;
   if (b.hp >= SPECS[b.kind].hp) return 'That is clean.';
-  const cost = scrubCost(b.kind);
+  const cost = scrubCost(b);
   if (s.money < cost) return `Not enough money. Scrubbing this costs ${cost}.`;
   s.money -= cost;
   s.buildings[tile] = build(b.kind);
@@ -167,19 +183,22 @@ function neighbours(tile: number, cols: number, tiles: number): number[] {
   return out;
 }
 
+const works = (b: Building): boolean => !b.overrun && b.kind !== 'planter';
+const needsTwigs = (b: Building): boolean => isRoost(b) && !isNest(b);
+
 /**
- * Cheapest way from every tile to the closest working thing. Planters are not
- * a target, but walking through one costs as much as a detour of 10
- * tiles. Nobody walks through walls.
+ * Cheapest way from every tile to the closest target, by default whatever still
+ * works. Walking through anything else that stands there costs as much as a
+ * detour of 10 tiles. Nobody walks through walls.
  */
-export function flowField({ buildings, level }: Pick<Siege, 'buildings' | 'level'>): Int16Array {
+export function flowField({ buildings, level }: Pick<Siege, 'buildings' | 'level'>, isTarget = works): Int16Array {
   const { cols } = level;
   const tiles = buildings.length;
   const cost = new Float64Array(tiles).fill(Infinity);
   const next = new Int16Array(tiles).fill(-1);
   const open: number[] = [];
   buildings.forEach((b, i) => {
-    if (b && !b.overrun && b.kind !== 'planter') {
+    if (b && isTarget(b)) {
       cost[i] = 0;
       open.push(i);
     }
@@ -188,7 +207,8 @@ export function flowField({ buildings, level }: Pick<Siege, 'buildings' | 'level
     let best = 0;
     for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[best]]) best = i;
     const tile = open.splice(best, 1)[0];
-    const step = buildings[tile]?.kind === 'planter' ? 11 : 1;
+    const there = buildings[tile];
+    const step = there && !there.overrun && !isTarget(there) ? 11 : 1;
     for (const n of neighbours(tile, cols, tiles)) {
       if (isWall(level, n)) continue;
       if (cost[tile] + step < cost[n]) {
@@ -248,7 +268,7 @@ function moveTo(p: Pigeon, x: number, y: number, speed: number): void {
   }
 }
 
-function movePigeon(s: Siege, p: Pigeon, flow: Int16Array): void {
+function movePigeon(s: Siege, p: Pigeon, flow: Flow): void {
   if (p.fleeing) {
     p.x += ((p.left ? -1 : 1) * D.FLEE * 0.5) / TPS;
     p.y -= D.FLEE / TPS;
@@ -267,8 +287,15 @@ function movePigeon(s: Siege, p: Pigeon, flow: Int16Array): void {
   }
   const here = r * cols + c;
   const under = s.buildings[here];
+  if (p.breed === 'builder' && under && needsTwigs(under)) {
+    // Its work is done. From now on it is a pigeon like any other.
+    p.breed = 'regular';
+    under.twigs++;
+    if (isNest(under)) s.flow = null;
+  }
+  const way = p.breed === 'builder' && flow.roosts ? flow.roosts : flow.work;
   // Something may have been built right on top of it.
-  const target = under && !under.overrun ? here : flow[here];
+  const target = under && !under.overrun ? here : way[here];
   if (target < 0) return;
   const b = s.buildings[target];
   if (b && !b.overrun) {
@@ -290,10 +317,13 @@ function work(s: Siege, b: Building, tile: number): void {
   const y = Math.floor(tile / s.level.cols) + 0.5;
   b.timer++;
   if (b.overrun) {
-    if (spec.pay > 0 && b.timer >= D.ROOST_EVERY * TPS) {
+    if (isRoost(b) && b.timer >= D.ROOST_EVERY * TPS) {
       b.timer = 0;
       addPigeon(s, x, y, 'regular');
     }
+    if (!isNest(b)) return;
+    b.nestAge++;
+    if (isHatched(b) && (b.nestAge - D.HATCH * TPS) % (D.RESIDENT_EVERY * TPS) === 0) addPigeon(s, x, y, 'resident');
     return;
   }
   if (spec.pay > 0 && b.timer >= D.PAY_EVERY * TPS) {
@@ -330,9 +360,12 @@ export function step(s: Siege): void {
   if (s.outcome !== 'playing') return;
   s.tick++;
   arrivals(s);
-  s.flow ??= flowField(s);
+  const flow = (s.flow ??= {
+    work: flowField(s),
+    roosts: s.buildings.some((b) => b && needsTwigs(b)) ? flowField(s, needsTwigs) : null,
+  });
   const before = s.buildings[s.core]!.hp;
-  for (const p of s.pigeons) movePigeon(s, p, s.flow);
+  for (const p of s.pigeons) movePigeon(s, p, flow);
   s.pigeons = s.pigeons.filter((p) => !p.fleeing || p.y > -2);
   s.buildings.forEach((b, tile) => {
     if (!b) return;
diff --git a/tests/player.ts b/tests/player.ts
--- a/tests/player.ts
+++ b/tests/player.ts
@@ -31,7 +31,7 @@ export function play(level: Level, seed: number, style: Style, until = Infinity)
         if (close.length) clap(s, close[0].x, close[0].y);
       }
       const dirty = s.buildings.findIndex(
-        (b, i) => b && i !== s.core && b.kind !== 'planter' && b.hp < SPECS[b.kind].hp * 0.35 && s.money >= scrubCost(b.kind),
+        (b, i) => b && i !== s.core && b.kind !== 'planter' && b.hp < SPECS[b.kind].hp * 0.35 && s.money >= scrubCost(b),
       );
       if (dirty >= 0) scrub(s, dirty);
       const nice = spentNice < style.furniture * (spentAll + 1);
```

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run tests/sim.test.ts`
Expected: PASS, 21 tests

Run: `npx tsc --noEmit`
Expected: no output

- [ ] **Step 5: Commit**

```bash
git add src/data.ts src/levels.ts src/main.ts src/sim.ts tests/player.ts tests/sim.test.ts
git commit -m "feat: add builder pigeons and nests" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 4: Balance of the courtyard

**Files:**
- Test: `tests/player.ts`, `tests/balance.test.ts`

**Interfaces:**
- Consumes: `isWall`, `LEVELS[2]`, `SPECS.radio`
- Produces: nothing new

- [ ] **Step 1: Teach the simulated player walls and the radio, and add level 3**

```diff
diff --git a/tests/balance.test.ts b/tests/balance.test.ts
--- a/tests/balance.test.ts
+++ b/tests/balance.test.ts
@@ -9,6 +9,7 @@ const GAMES = 12;
 const EXPECTED = [
   { level: LEVELS[0], mixed: 9, oneSided: 4, idle: 40 },
   { level: LEVELS[1], mixed: 9, oneSided: 0, idle: 30 },
+  { level: LEVELS[2], mixed: 9, oneSided: 0, idle: 30 },
 ];
 
 describe.each(EXPECTED)('$level.name', ({ level, mixed, oneSided, idle }) => {
diff --git a/tests/player.ts b/tests/player.ts
--- a/tests/player.ts
+++ b/tests/player.ts
@@ -1,5 +1,5 @@
 import { SPECS, TPS, type Buildable } from '../src/data';
-import type { Level } from '../src/levels';
+import { isWall, type Level } from '../src/levels';
 import { clap, newSiege, nextFlock, place, scrub, scrubCost, seconds, step, type Siege } from '../src/sim';
 
 export interface Style {
@@ -19,7 +19,7 @@ export function play(level: Level, seed: number, style: Style, until = Infinity)
   const dy = (t: number): number => Math.floor(t / level.cols) - level.centre[1];
   const far = (t: number): number => Math.hypot(dx(t), dy(t));
   const byDistance = s.buildings.map((_, i) => i).sort((a, b) => far(a) - far(b));
-  const defences = (['sprinkler', 'sprinkler', 'owl'] as Buildable[]).filter((k) => level.items.includes(k));
+  const defences = (['sprinkler', 'sprinkler', 'owl', 'radio'] as Buildable[]).filter((k) => level.items.includes(k));
   const best: Buildable = level.items.includes('table') ? 'table' : 'chair';
   let spentNice = 0;
   let spentAll = 0;
@@ -40,7 +40,7 @@ export function play(level: Level, seed: number, style: Style, until = Infinity)
         const side = nextFlock(s)?.sides[0];
         const [sx, sy] = side ? DIR[side] : [0, 0];
         const facing = (t: number): boolean => wish % 2 === 0 || dx(t) * sx + dy(t) * sy > 0.7 * far(t);
-        const spot = byDistance.find((t) => !s.buildings[t] && (nice || (far(t) >= 2.2 && facing(t))));
+        const spot = byDistance.find((t) => !s.buildings[t] && !isWall(level, t) && (nice || (far(t) >= 2.2 && facing(t))));
         if (spot !== undefined) {
           place(s, kind, spot);
           spentAll += SPECS[kind].cost;
```

- [ ] **Step 2: Run it**

Run: `npx vitest run tests/balance.test.ts`
Expected: PASS, 9 tests, in a few seconds

If it fails after a change in `src/levels.ts`, tune the flock sizes there, not the test. When this plan was written, 24 games per style gave:

| Style | Won |
|---|---|
| Half the money into furniture | 19 |
| 65% into furniture | 24 |
| 35% into furniture | 0 |
| Only furniture, only defences, or without clapping | 0 |

A player who does nothing loses after about 37 seconds. The two winning styles see one or two nests per game on average.

- [ ] **Step 3: Commit**

```bash
git add tests/balance.test.ts tests/player.ts
git commit -m "test: check the balance of the courtyard" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 5: Draw the courtyard

**Files:**
- Modify: `src/render.ts`, `src/main.ts`, `README.md`

**Interfaces:**
- Consumes: `isNest`, `isHatched`, `isWall`, `gate`, `HATCH`
- Produces: nothing new

This also closes a thin gap between the shrunken place and its frame, which showed during the camera move.

- [ ] **Step 1: Implement**

```diff
diff --git a/README.md b/README.md
--- a/README.md
+++ b/README.md
@@ -2,7 +2,7 @@
 
 A small browser game about a breakfast, its furniture, and the pigeons who disagree. Build, clap and hold out. Win, and the camera zooms out: the place you defended becomes one tile of a larger one.
 
-So far there are two levels: the balcony and the roof terrace.
+So far there are three levels: the balcony, the roof terrace and the courtyard.
 
 ## Play
 
diff --git a/src/main.ts b/src/main.ts
--- a/src/main.ts
+++ b/src/main.ts
@@ -4,7 +4,7 @@ import { hint } from './hints';
 import { LEVELS, type Level } from './levels';
 import { load, openLevels, record, save, type Progress, type Store } from './progress';
 import { corePicture, draw, drawZoom, TILE, type Places, type Shown } from './render';
-import { clap, cleanliness, income, newSiege, nextFlock, place, scrub, scrubCost, seconds, sell, step, type Siege } from './sim';
+import { clap, cleanliness, income, isNest, newSiege, nextFlock, place, scrub, scrubCost, seconds, sell, step, type Siege } from './sim';
 import { ZOOM_SECONDS, zoomCamera } from './zoom';
 
 type Tool = Buildable | 'clap' | 'scrub' | 'sell';
@@ -194,7 +194,9 @@ function status(): void {
   const under = hover && siege.buildings[hover.tile];
   const about =
     under && under.kind !== 'core' && under.hp < SPECS[under.kind].hp
-      ? `${SPECS[under.kind].name}: scrubbing costs ${scrubCost(under)}.`
+      ? isNest(under)
+        ? `A nest. Clearing it costs ${scrubCost(under)}. Building management takes in the eggs and is not pleased.`
+        : `${SPECS[under.kind].name}: scrubbing costs ${scrubCost(under)}.`
       : '';
   const line = phase !== 'running' ? '' : message || about || hint(siege) || (paused ? 'Paused. You can still build.' : '');
   if (find('message').textContent !== line) find('message').textContent = line;
diff --git a/src/render.ts b/src/render.ts
--- a/src/render.ts
+++ b/src/render.ts
@@ -1,7 +1,7 @@
-import { CLAP_RADIUS, SPECS, type Buildable, type Kind, type Side } from './data';
-import type { Level } from './levels';
+import { CLAP_RADIUS, HATCH, SPECS, TPS, type Buildable, type Kind, type Side } from './data';
+import { gate, isWall, type Level } from './levels';
 import type { Item } from './progress';
-import type { Effect, Siege } from './sim';
+import { isHatched, isNest, type Building, type Effect, type Siege } from './sim';
 import { DAY, SPRITES, type Palette } from './sprites';
 import type { Camera } from './zoom';
 
@@ -29,17 +29,29 @@ export const LOCAL = {
     '..........s...', '.........s....', '........s.....', '.kkkkkkkkkkkk.', 'krrrrrrrrrrrrk', 'krkkkkrrwwwwrk',
     'krkddkrrwkwwrk', 'krkddkrrrrrrrk', 'krkkkkrrorrork', 'krrrrrrrrrrrrk', '.kkkkkkkkkkkk.', '..kk......kk..',
   ],
+  twigs: ['...n....b.....', '.b..bn.n..n...', '..nbbnbbnbb.b.', 'bbnnbbnnbbnnb.'],
+  eggs: [
+    '..ww..........', '.wwww..ww..ww.', '.wwwwlwwwwlwww', 'wwwwwlwwwwlwww', 'bwwwwlwwwwlwwb', 'nbnnbbnnbbnnbn', 'bnbbnnbbnnbbnb',
+    'nbnnbbnnbbnnbn', '.nbbnnbbnnbbn.', '..bnbbnbbnbb..',
+  ],
+  hatched: [
+    '..kk......kk..', '.kllk....kllk.', '.klrloo..klrlo', '.kllk.....kllk', '.kllkk...kkllk', 'nbnnbbnnbbnnbn', 'bnbbnnbbnnbbnb',
+    'nbnnbbnnbbnnbn', '.nbbnnbbnnbbn.', '..bnbbnbbnbb..',
+  ],
 } as const;
 
 const ALL = { ...SPRITES, ...LOCAL };
 type Name = keyof typeof ALL;
 type Ctx = CanvasRenderingContext2D;
 
+/** Residents never knew another colour than that of the walls. */
+const RESIDENT: Palette = { ...DAY, g: '#b98a68', d: '#7d4f3a', l: '#dcbd9c' };
+
 const cache = new Map<string, HTMLCanvasElement>();
 
 /** Drawing hundreds of pigeons pixel by pixel would be slow, so each picture is painted once. */
-function picture(name: Name, flip: boolean, scale = 1): HTMLCanvasElement {
-  const key = `${name}${flip}${scale}`;
+function picture(name: Name, flip: boolean, scale = 1, colours = DAY): HTMLCanvasElement {
+  const key = `${name}${flip}${scale}${colours.g}`;
   const known = cache.get(key);
   if (known) return known;
   const rows: readonly string[] = ALL[name];
@@ -52,7 +64,7 @@ function picture(name: Name, flip: boolean, scale = 1): HTMLCanvasElement {
     for (let x = 0; x < width; x++) {
       const letter = line[flip ? width - 1 - x : x];
       if (letter === '.') continue;
-      ctx.fillStyle = DAY[letter as keyof Palette];
+      ctx.fillStyle = colours[letter as keyof Palette];
       ctx.fillRect(x * scale, y * scale, scale, scale);
     }
   });
@@ -60,8 +72,8 @@ function picture(name: Name, flip: boolean, scale = 1): HTMLCanvasElement {
   return canvas;
 }
 
-function sprite(ctx: Ctx, name: Name, centreX: number, bottomY: number, flip = false, scale = 1): void {
-  const img = picture(name, flip, scale);
+function sprite(ctx: Ctx, name: Name, centreX: number, bottomY: number, flip = false, scale = 1, colours = DAY): void {
+  const img = picture(name, flip, scale, colours);
   ctx.drawImage(img, Math.round(centreX - img.width / 2), Math.round(bottomY - img.height));
 }
 
@@ -70,7 +82,11 @@ const speck = (n: number): number => ((n * 2654435761) >>> 0) / 4294967296;
 
 function floor(ctx: Ctx, level: Level): void {
   const roof = level.floor === 'roof';
-  const [light, dark] = roof ? ['#c4b08c', '#bca883'] : [DAY.floorA, DAY.floorB];
+  const [light, dark] = {
+    balcony: [DAY.floorA, DAY.floorB],
+    roof: ['#c4b08c', '#bca883'],
+    courtyard: ['#9aa08f', '#939988'],
+  }[level.floor];
   // One light sheet with dark tiles on top, so that no gaps show while the camera moves.
   ctx.fillStyle = light;
   ctx.fillRect(0, 0, level.cols * TILE, level.rows * TILE);
@@ -88,7 +104,8 @@ function floor(ctx: Ctx, level: Level): void {
       ctx.fillRect(x + Math.floor(speck(i * 9 + k) * TILE), y + Math.floor(speck(i * 7 + k * 31) * TILE), 1, 1);
     }
   }
-  if (roof) return;
+  if (level.floor === 'courtyard') cobbles(ctx, level);
+  if (level.floor !== 'balcony') return;
   // The railing, on the side the pigeons come from.
   const bottom = level.rows * TILE;
   ctx.fillStyle = DAY.k;
@@ -97,6 +114,37 @@ function floor(ctx: Ctx, level: Level): void {
   for (let x = 1; x < level.cols * TILE; x += 4) ctx.fillRect(x, bottom - 5, 1, 5);
 }
 
+function cobbles(ctx: Ctx, level: Level): void {
+  for (let i = 0; i < level.cols * level.rows; i++) {
+    const x = (i % level.cols) * TILE;
+    const y = Math.floor(i / level.cols) * TILE;
+    if (!isWall(level, i)) {
+      ctx.fillStyle = '#868c7b';
+      for (let k = 0; k < 4; k++) ctx.fillRect(x + ((k * 8 + (k > 1 ? 4 : 0)) % TILE), y + 3 + (k >> 1) * 8, 5, 1);
+      continue;
+    }
+    // Seen from above, with bricks where the wall faces the player.
+    ctx.fillStyle = '#b5654a';
+    ctx.fillRect(x, y, TILE, TILE);
+    const below = i + level.cols;
+    if (below < level.cols * level.rows && isWall(level, below)) continue;
+    ctx.fillStyle = '#8c4a37';
+    ctx.fillRect(x, y + 7, TILE, 9);
+    ctx.fillStyle = '#6d382b';
+    for (let k = 0; k < 3; k++) {
+      ctx.fillRect(x, y + 7 + k * 3, TILE, 1);
+      ctx.fillRect(x + (k % 2 ? 4 : 11), y + 7 + k * 3, 1, 3);
+    }
+  }
+}
+
+/** Hides the item below it, so that a nest is easy to tell from a roost. */
+function nest(ctx: Ctx, b: Building, x: number, y: number): void {
+  ctx.fillStyle = '#5a2f45';
+  ctx.fillRect(x - 8, y - 15, TILE, TILE);
+  sprite(ctx, isHatched(b) ? 'hatched' : 'eggs', x, y);
+}
+
 function building(ctx: Ctx, kind: Kind, x: number, y: number, share: number, overrun: boolean, blink: boolean): void {
   if (overrun) {
     ctx.fillStyle = blink ? '#7c3b52' : '#92465f';
@@ -132,15 +180,16 @@ function core(ctx: Ctx, left: number, top: number, before: HTMLCanvasElement | n
     sprite(ctx, 'breakfast', left + TILE / 2, top + TILE - 1);
     return;
   }
-  const height = (TILE * before.height) / before.width;
-  const y = top + (TILE - height) / 2;
+  // Whole pixels, so that picture and frame meet.
+  const height = Math.round((TILE * before.height) / before.width);
+  const y = top + Math.round((TILE - height) / 2);
   const zoom = ctx.getTransform().a;
   ctx.imageSmoothingEnabled = zoom * TILE < before.width;
   ctx.drawImage(before, left, y, TILE, height);
   ctx.imageSmoothingEnabled = false;
   ctx.strokeStyle = DAY.w;
   ctx.lineWidth = 1 / zoom;
-  ctx.strokeRect(left + 0.5 / zoom, Math.round(y) - 0.5 / zoom, TILE - 1 / zoom, Math.round(height) + 1 / zoom);
+  ctx.strokeRect(left + 0.5 / zoom, y - 0.5 / zoom, TILE - 1 / zoom, height + 1 / zoom);
   // The flag would cover the picture while it is large.
   if (zoom > 1.5) return;
   ctx.fillStyle = DAY.k;
@@ -191,6 +240,13 @@ function range(ctx: Ctx, x: number, y: number, radius: number, colour: string):
   ctx.stroke();
 }
 
+function bar(ctx: Ctx, x: number, y: number, share: number, colour: string): void {
+  ctx.fillStyle = DAY.k;
+  ctx.fillRect(x - 7, y - 15, 14, 3);
+  ctx.fillStyle = colour;
+  ctx.fillRect(x - 6, y - 14, Math.ceil(12 * share), 1);
+}
+
 export function draw(ctx: Ctx, { siege, effects, hover, tool, warning, time, before }: View): void {
   const pal = DAY;
   const { cols, rows } = siege.level;
@@ -204,13 +260,13 @@ export function draw(ctx: Ctx, { siege, effects, hover, tool, warning, time, bef
     const y = Math.floor(i / cols) * TILE + TILE - 1;
     const share = b.hp / SPECS[b.kind].hp;
     if (b.kind === 'core') core(ctx, x - TILE / 2, y - TILE + 1, before);
-    building(ctx, b.kind, x, y, share, b.overrun, Math.floor(time * 2) % 2 === 1);
-    if (share < 1) {
-      ctx.fillStyle = pal.k;
-      ctx.fillRect(x - 7, y - 15, 14, 3);
-      ctx.fillStyle = share > 0.5 ? '#7fe0a0' : share > 0.25 ? '#ffc75a' : '#ff5a3c';
-      ctx.fillRect(x - 6, y - 14, Math.ceil(12 * share), 1);
-    }
+    if (isNest(b)) nest(ctx, b, x, y);
+    else building(ctx, b.kind, x, y, share, b.overrun, Math.floor(time * 2) % 2 === 1);
+    // Two twigs mean that the next one makes a nest.
+    for (let k = 0; k < b.twigs && !isNest(b); k++) sprite(ctx, 'twigs', x, y - k * 4, k === 1);
+    // A nest shows how close its eggs are to hatching.
+    if (isNest(b) && !isHatched(b)) bar(ctx, x, y, b.nestAge / (HATCH * TPS), '#ffffff');
+    else if (share < 1 && !isNest(b)) bar(ctx, x, y, share, share > 0.5 ? '#7fe0a0' : share > 0.25 ? '#ffc75a' : '#ff5a3c');
   });
 
   for (const p of siege.pigeons) {
@@ -218,7 +274,13 @@ export function draw(ctx: Ctx, { siege, effects, hover, tool, warning, time, bef
     const y = p.y * TILE + 4;
     const beat = Math.floor((siege.tick + p.ox * 40) / (p.fleeing ? 2 : 4)) % 2 === 0;
     // While it soils something it bobs up and down.
-    sprite(ctx, p.fleeing ? (beat ? 'flyA' : 'flyB') : beat ? 'walkA' : 'walkB', x, y + (p.soiling && beat ? 1 : 0), p.left, p.breed === 'fat' ? 2 : 1);
+    const name = p.fleeing ? (beat ? 'flyA' : 'flyB') : beat ? 'walkA' : 'walkB';
+    sprite(ctx, name, x, y + (p.soiling && beat ? 1 : 0), p.left, p.breed === 'fat' ? 2 : 1, p.breed === 'resident' ? RESIDENT : DAY);
+    if (p.breed === 'builder' && !p.fleeing) {
+      ctx.fillStyle = pal.b;
+      ctx.fillRect(Math.round(x) + (p.left ? -7 : 2), Math.round(y) - 5, 5, 1);
+      ctx.fillRect(Math.round(x) + (p.left ? -6 : 5), Math.round(y) - 6, 1, 1);
+    }
   }
 
   for (const { effect, age } of effects) {
@@ -249,10 +311,12 @@ export function draw(ctx: Ctx, { siege, effects, hover, tool, warning, time, bef
   if (warning.length && Math.floor(time * 3) % 2 === 0) {
     ctx.fillStyle = '#ff5a3c';
     for (const side of warning) {
-      if (side === 'north') ctx.fillRect(0, 0, width, 3);
-      if (side === 'south') ctx.fillRect(0, height - 3, width, 3);
-      if (side === 'west') ctx.fillRect(0, 0, 3, height);
-      if (side === 'east') ctx.fillRect(width - 3, 0, 3, height);
+      for (const i of gate(siege.level, side)) {
+        if (side === 'north') ctx.fillRect(i * TILE, 0, TILE, 3);
+        if (side === 'south') ctx.fillRect(i * TILE, height - 3, TILE, 3);
+        if (side === 'west') ctx.fillRect(0, i * TILE, 3, TILE);
+        if (side === 'east') ctx.fillRect(width - 3, i * TILE, 3, TILE);
+      }
     }
   }
 
@@ -265,7 +329,7 @@ export function draw(ctx: Ctx, { siege, effects, hover, tool, warning, time, bef
     range(ctx, hover.x, hover.y, CLAP_RADIUS, siege.tick >= siege.clapReady ? '#ffffff' : '#6b5a50');
     return;
   }
-  if (tool !== 'scrub' && tool !== 'sell' && !there) {
+  if (tool !== 'scrub' && tool !== 'sell' && !there && !isWall(siege.level, hover.tile)) {
     ctx.globalAlpha = siege.money >= SPECS[tool].cost ? 0.7 : 0.25;
     sprite(ctx, tool, x * TILE + 8, y * TILE + 15);
     ctx.globalAlpha = 1;
```

- [ ] **Step 2: Run all tests**

Run: `npm test`
Expected: PASS, 79 tests in 8 files

- [ ] **Step 3: Build**

Run: `npm run build`
Expected: one file, `dist/index.html`, about 29 kB

- [ ] **Step 4: Commit**

```bash
git add README.md src/main.ts src/render.ts
git commit -m "feat: draw the courtyard, its nests and its walls" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

- [ ] **Step 5: Try it in headless Chrome**

Without opening a window, store wins for levels 1 and 2 in `localStorage` under `the-pigeon-problem`, reload, and check with real clicks:

1. Level 3 opens with its letter. The page reports no errors and requests nothing from the network.
2. Building on a wall is refused with "That is a wall."
3. Doing nothing loses the level, and "Try again" starts it over.
4. Winning level 2 zooms out into the courtyard, with the terrace in the middle.

- [ ] **Step 6: Hand it to the user**

Give them the command that opens `dist/index.html`. Ask whether nests are noticed in time, whether closing gateways is worth it, and whether the level is fair. Stage B is done when they have played it.
