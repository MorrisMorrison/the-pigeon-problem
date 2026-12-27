# Siege Stage C (The District): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fourth level, the district, with three cafés, glowing pigeons and disinfectant, and a summary with a score at the end of every level.

**Architecture:** The level stays one table entry, now with cafés, announcements and a switch for disinfectant. Cafés are ordinary items that stand there from the start. Glowing is a flag on an item, set by one new pigeon type. The summary reads a few counters in the simulation; how points are worked out lives in its own small file.

**Tech Stack:** TypeScript 7, Vite 8 with vite-plugin-singlefile, Vitest 5, Canvas 2D. No game engine, no runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-27-siege-design.md`, stage C

All code below was run in a scratch copy before this plan was written: type check, 131 tests and build passed. The district, disinfecting with real keys and clicks, winning, losing, the zoom from level 3 and old saves were tried in headless Chrome. With 217 pigeons the game ran at 89 frames per second and needed 0.7 ms of work per frame.

## Global Constraints

- Project folder: `C:\Users\Morris Morrison\projects\the-pigeon-problem`. All paths are relative to it.
- Work on the local branch `siege-district`, cut from `guests-and-items`.
- Contains only: level 4, cafés, glowing pigeons, disinfectant, the summary with its score. No level 5, no sound.
- Levels 1 to 3 keep their rules and difficulty. Levels already won stay won, and saves without a score still load.
- The build is one HTML file that opens with a double-click. No server, account or internet.
- Fixed steps of 1/20 second. The same level, seed and actions always give the same result.
- `data`, `levels`, `rng`, `paths`, `guests`, `sim`, `score`, `progress`, `zoom` and `hints` never touch the page, the clock or `Math.random`.
- Pixel art is scaled by whole numbers, except during the camera move and in very narrow windows.
- Game text is in English and completely serious. No pigeon is ever hurt.
- This is the user's gaming PC: do not start dev servers or open windows. `npm test` and `npm run build` are fine.
- Do not create a GitHub repository without the user's OK.

## How to use the diffs

Each `diff` block applies with `git apply` to the state the previous step left behind. Save it to a file outside the project first. Lines without a sign show where the change belongs.

## Rules this plan settles

The spec left these open. They are written into it together with this plan.

- In the district, guests come out of the closest café that works and leave through the same one. Without a working café they come from the edge.
- A café counts as a table: chairs that face it pay double.
- An overrun café is a roost like any other furniture, and builders can nest in it.
- Nobody sits on a chair that glows.
- Disinfectant stays in a sprinkler when it is scrubbed, and half its price comes back when it is sold.
- Score: 5 points per pigeon that left, 1 per money earned, up to 1000 for cleanliness, minus 50 each time something is overrun, never below 0. Money from selling does not count.
- Only a win is scored. A lost level shows the same numbers without points.
- The highest score and the cleanest place are remembered separately.

## File Structure

| File | What changes |
|---|---|
| `src/data.ts` | Café, glowing pigeons, disinfectant |
| `src/levels.ts` | Level 4; `cafes`, `disinfectant`, `notices` |
| `src/sim.ts` | Cafés and the second way to lose, glow, `disinfect`, counters |
| `src/guests.ts` | Guests from cafés, no guests on glowing chairs |
| `src/score.ts` (new) | Lines of the summary and the score |
| `src/progress.ts` | Best score per level |
| `src/district.ts` (new) | Streets, houses and the square |
| `src/art.ts`, `src/render.ts` | Café, bottle, glow, canister, cleaning |
| `src/main.ts`, `src/style.css` | Disinfect button and D key, announcements, state of the cafés, summary |
| `tests/player.ts`, `tests/balance*.ts` | Simulated players that scrub what glows, use disinfectant and defend cafés |

---

### Task 1: The district and its cafés

**Files:**
- Modify: `src/art.ts`
- Modify: `src/data.ts`
- Modify: `src/guests.ts`
- Modify: `src/levels.ts`
- Modify: `src/main.ts`
- Modify: `src/sim.ts`
- Modify: `tests/levels.test.ts`
- Modify: `tests/sim.test.ts`

**Interfaces:**
- Consumes: the code on `guests-and-items`
- Produces: `Level.cafes?: [number, number][]`, `Siege.cafes: number[]`, `SPECS.cafe`, `lostCafes(s): boolean`; `Buildable` excludes `'cafe'`

- [ ] **Step 0: Branch**

```bash
git switch -c siege-district guests-and-items
```

- [ ] **Step 1: Write the failing test**

````diff
diff --git a/tests/levels.test.ts b/tests/levels.test.ts
--- a/tests/levels.test.ts
+++ b/tests/levels.test.ts
@@ -24,7 +24,7 @@ it.each(LEVELS.filter((l) => l.walls))('$name has walls of the right size that l
   const s = newSiege(level, 1);
   const flow = flowField(s);
   flow.forEach((next, tile) => {
-    if (tile !== s.core) expect(next >= 0).toBe(!isWall(level, tile));
+    if (!s.buildings[tile]) expect(next >= 0).toBe(!isWall(level, tile));
   });
 });
 
diff --git a/tests/sim.test.ts b/tests/sim.test.ts
--- a/tests/sim.test.ts
+++ b/tests/sim.test.ts
@@ -2,9 +2,9 @@ import { describe, expect, it } from 'vitest';
 import { BIRDS, SPECS, TPS, type Breed } from '../src/data';
 import { isWall, LEVELS } from '../src/levels';
 import { flowField } from '../src/paths';
-import { clap, cleanliness, income, isHatched, isNest, newSiege as start, nextFlock, place, scrub, scrubCost, sell, step, turn, type Siege } from '../src/sim';
+import { clap, cleanliness, income, isHatched, isNest, lostCafes, newSiege as start, nextFlock, payOf, place, scrub, scrubCost, sell, step, turn, type Siege } from '../src/sim';
 
-const [BALCONY, ROOF, COURTYARD] = LEVELS;
+const [BALCONY, ROOF, COURTYARD, DISTRICT] = LEVELS;
 const COLS = ROOF.cols;
 const newSiege = (seed: number): Siege => start(ROOF, seed);
 const CENTRE = newSiege(1).core;
@@ -370,3 +370,56 @@ describe('courtyard', () => {
     expect(breeds()).toContain('builder');
   });
 });
+
+describe('district', () => {
+  const quiet = (): Siege => {
+    const s = start(DISTRICT, 1);
+    s.spawnDebt = -1000;
+    s.money = 1000;
+    return s;
+  };
+  const ruin = (s: Siege, tile: number): void => {
+    Object.assign(s.buildings[tile]!, { hp: 0, overrun: true });
+    s.flow = null;
+  };
+
+  it('starts with three cafés that pay, and that cannot be sold', () => {
+    const s = quiet();
+    expect(s.cafes).toHaveLength(3);
+    expect(income(s)).toBe((SPECS.core.pay + 3 * SPECS.cafe.pay) / 4);
+    expect(sell(s, s.cafes[0])).toMatch(/not for sale/);
+  });
+
+  it('is lost when all cafés are overrun at the same moment, but not before', () => {
+    const s = quiet();
+    ruin(s, s.cafes[0]);
+    ruin(s, s.cafes[1]);
+    step(s);
+    expect(s.outcome).toBe('playing');
+    expect(scrubCost(s.buildings[s.cafes[0]]!)).toBe(60);
+    expect(scrub(s, s.cafes[0])).toBeNull();
+    ruin(s, s.cafes[2]);
+    step(s);
+    expect(s.outcome).toBe('playing');
+    ruin(s, s.cafes[0]);
+    step(s);
+    expect(s.outcome).toBe('lost');
+    expect(lostCafes(s)).toBe(true);
+  });
+
+  it('treats a café as a table, and lets guests come out of the closest one', () => {
+    const s = quiet();
+    const [near] = s.cafes;
+    place(s, 'chair', near + 1);
+    expect(s.buildings[near + 1]!.facing).toBe(2);
+    run(s, 0.5);
+    expect(Math.floor(s.guests[0].x) + Math.floor(s.guests[0].y) * DISTRICT.cols).toBe(near);
+    run(s, 3);
+    expect(payOf(s, near + 1)).toBe(4);
+    ruin(s, near);
+    expect(payOf(s, near + 1)).toBe(2);
+    s.guests = [];
+    run(s, 0.5);
+    expect(s.cafes.slice(1)).toContain(s.guests[0].path[0]);
+  });
+});
````

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/levels.test.ts tests/sim.test.ts`
Expected: FAIL, 3 tests of the district

- [ ] **Step 3: Implement**

````diff
diff --git a/src/art.ts b/src/art.ts
--- a/src/art.ts
+++ b/src/art.ts
@@ -56,6 +56,10 @@ export const LOCAL = {
     '....kkkkkk....', '..kkwwwwwwkk..', '.kwwwkkwwwwwk.', 'kwwwkobowwwwwk', 'kwwwwkkwwwkwwk', '.kvwwwwwwwwvk.', '..kkvvvvvvkk..',
     '....kkkkkk....', '......kk......', '......kk......', '....kkkkkk....',
   ],
+  cafe: [
+    '.kkkkkkkkkkkkkk.', 'krrwwrrwwrrwwrrk', 'krrwwrrwwrrwwrrk', 'krrwwrrwwrrwwrrk', 'kRRvvRRvvRRvvRRk', '.kkkkkkkkkkkkkk.', '.knnnnnnnnnnnnk.', '.knkkkknnkkkknk.',
+    '.knkssknnkyyknk.', '.knkssknnkyyknk.', '.knksoknnkkkknk.', '.knkssknnnnnnnk.', '.kbkssktttttbbk.', '.kkkkkkkkkkkkkk.',
+  ],
   hose: ['...kkkkkkk...', '..keeeeeeek..', '.keekkkkkeek.', '.kek.....kek.', '.kek.....kek.', '.keekkkkkeek.', '..keeeeeeek..', '...kkkkkkk...', '..kk.....kk..'],
   cushion: ['.kkkkkkkkkkkk.', 'krrrrrrrrrrrrk', 'krrRrrrrrRrrrk', '.kkkkkkkkkkkk.'],
   catNap: ['..k..k........', '.kckkck.......', '.kccccck......', '.kkcckck..kk..', '.kcoocckkkkCk.', '..kccccccccCCk', '..kcCccCccCcck', '..kccccccccck.'],
diff --git a/src/data.ts b/src/data.ts
--- a/src/data.ts
+++ b/src/data.ts
@@ -1,8 +1,8 @@
 export const TPS = 20;
 
 /** The core is what the level is about: breakfast first, later the place defended before. */
-export type Kind = 'core' | 'chair' | 'table' | 'strips' | 'owl' | 'sprinkler' | 'hose' | 'planter' | 'cat' | 'radio';
-export type Buildable = Exclude<Kind, 'core'>;
+export type Kind = 'core' | 'cafe' | 'chair' | 'table' | 'strips' | 'owl' | 'sprinkler' | 'hose' | 'planter' | 'cat' | 'radio';
+export type Buildable = Exclude<Kind, 'core' | 'cafe'>;
 export type Side = 'north' | 'east' | 'south' | 'west';
 
 /** Right, down, left, up. */
@@ -34,6 +34,8 @@ const plain = { furniture: false, turns: false, pay: 0, radius: 0, hit: 0, every
 
 export const SPECS: Record<Kind, Spec> = {
   core: { ...plain, name: 'Core', about: '', cost: 0, hp: 200, pay: 4 },
+  /** Stands there from the start. The price only decides what scrubbing costs. */
+  cafe: { ...plain, name: 'Café', about: 'Pays by itself, sends out guests and counts as a table for chairs next to it. If all cafés are overrun at once, the level is lost.', cost: 150, hp: 120, pay: 6, furniture: true },
   chair: { ...plain, name: 'Chair', about: 'A guest sits down and pays. Facing a table, they order twice as much.', cost: 30, hp: 40, pay: 2, furniture: true, turns: true },
   table: { ...plain, name: 'Table', about: 'Pays nothing by itself, but doubles every chair that faces it.', cost: 30, hp: 60, furniture: true },
   strips: { ...plain, name: 'Strips', about: 'Flutter in the wind. Pigeons close by walk at half speed.', cost: 20, hp: 40, radius: 2.5 },
diff --git a/src/guests.ts b/src/guests.ts
--- a/src/guests.ts
+++ b/src/guests.ts
@@ -35,19 +35,31 @@ function walk(g: Guest, x: number, y: number, speed: number): boolean {
   return false;
 }
 
+/** Guests appear in the middle of a café, or at the upper edge of the tile with the door. */
+function entrance(s: Siege, tile: number): { x: number; y: number } {
+  const y = Math.floor(tile / s.level.cols);
+  return { x: (tile % s.level.cols) + 0.5, y: s.cafes.includes(tile) ? y + 0.5 : y };
+}
+
 function invite(s: Siege, chair: number): void {
-  const { cols, door } = s.level;
+  const { cols } = s.level;
   const target = s.buildings[chair];
   const next = flowField(s, (b) => b === target);
-  const path = [door[1] * cols + door[0]];
+  const steps = (from: number): number => {
+    let count = 0;
+    for (let tile = from; tile !== chair && next[tile] >= 0; tile = next[tile]) count++;
+    return count;
+  };
+  const cafes = s.cafes.filter((tile) => !s.buildings[tile]!.overrun).sort((a, b) => steps(a) - steps(b));
+  const path = [cafes[0] ?? s.level.door[1] * cols + s.level.door[0]];
   while (path.at(-1) !== chair && next[path.at(-1)!] >= 0) path.push(next[path.at(-1)!]);
   if (path.at(-1) !== chair) return;
-  s.guests.push({ x: door[0] + 0.5, y: door[1], chair, mood: 'coming', path, at: 0, left: false, look: s.guestCount++ });
+  s.guests.push({ ...entrance(s, path[0]), chair, mood: 'coming', path, at: 0, left: false, look: s.guestCount++ });
 }
 
 /** Moves everyone who came for a seat. Pigeons and guests ignore each other. */
 export function moveGuests(s: Siege): void {
-  const { cols, door } = s.level;
+  const { cols } = s.level;
   for (const g of s.guests) {
     const chair = s.buildings[g.chair];
     if (g.mood !== 'leaving' && !inviting(chair)) {
@@ -58,8 +70,7 @@ export function moveGuests(s: Siege): void {
     const leaving = g.mood === 'leaving';
     const tile = g.path[g.at];
     const home = tile === undefined;
-    const x = home ? door[0] + 0.5 : (tile % cols) + 0.5;
-    const y = home ? door[1] : Math.floor(tile / cols) + 0.5;
+    const { x, y } = home ? entrance(s, g.path[0]) : { x: (tile % cols) + 0.5, y: Math.floor(tile / cols) + 0.5 };
     if (!walk(g, x, y, leaving ? GUEST_FLEE : GUEST_WALK)) continue;
     if (leaving) {
       if (home) g.at = -2;
diff --git a/src/levels.ts b/src/levels.ts
--- a/src/levels.ts
+++ b/src/levels.ts
@@ -17,7 +17,9 @@ export interface Level {
   rows: number;
   /** Scenery around the field, in tiles. Must come to whole pixels. Nothing can be built there. */
   margin?: { top: number; side: number; bottom: number };
-  /** Column and row where guests come in. */
+  /** Column and row of cafés that are there from the start. Guests come from the closest one that works. */
+  cafes?: [number, number][];
+  /** Column and row where guests come in if there is no café. */
   door: [number, number];
   /** Column and row of the core. */
   centre: [number, number];
@@ -32,7 +34,7 @@ export interface Level {
   /** Special pigeons: from this second on, this share of all arrivals. */
   special: { breed: Breed; from: number; share: number }[];
   flocks: Flock[];
-  floor: 'balcony' | 'roof' | 'courtyard';
+  floor: 'balcony' | 'roof' | 'courtyard' | 'district';
   /** One text per row, # is a wall. Pigeons enter through the gaps at the edge. Without it there are no walls. */
   walls?: string[];
   intro: string[];
@@ -153,6 +155,61 @@ export const LEVELS: Level[] = [
     won: 'The courtyard is yours. Building management has started to greet you first.',
     lost: 'Building management has received a change of address from several hundred pigeons.',
   },
+  {
+    id: 4,
+    name: 'The district',
+    core: 'Courtyard',
+    cols: 27,
+    rows: 17,
+    margin: { top: 1, side: 1, bottom: 1 },
+    cafes: [[7, 4], [19, 4], [13, 13]],
+    door: [13, 0],
+    centre: [13, 8],
+    end: 480,
+    startMoney: 350,
+    items: ['chair', 'table', 'strips', 'owl', 'sprinkler', 'hose', 'planter', 'cat', 'radio'],
+    sides: ['north', 'east', 'south', 'west'],
+    trickle: [0.2, 0.25],
+    special: [
+      { breed: 'fat', from: 60, share: 0.08 },
+      { breed: 'builder', from: 60, share: 0.2 },
+    ],
+    flocks: [
+      { at: 60, size: 10, sides: 1 },
+      { at: 120, size: 20, sides: 1 },
+      { at: 180, size: 35, sides: 1 },
+      { at: 240, size: 55, sides: 2 },
+      { at: 300, size: 80, sides: 2 },
+      { at: 360, size: 120, sides: 2 },
+      { at: 420, size: 220, sides: 4 },
+    ],
+    floor: 'district',
+    walls: [
+      '####...#####...#####...####',
+      '####...#####...#####...####',
+      '...........................',
+      '...........................',
+      '...........................',
+      '####....##.......##....####',
+      '####....##.......##....####',
+      '...........................',
+      '...........................',
+      '...........................',
+      '####....##.......##....####',
+      '####....##.......##....####',
+      '...........................',
+      '...........................',
+      '...........................',
+      '####...#####...#####...####',
+      '####...#####...#####...####',
+    ],
+    intro: [
+      'The courtyard is now one address in the district. Defend it until 16:00.',
+      'New: three cafés have asked for your help. They pay by themselves, and chairs next to them count as seated at a table. If all three are overrun at the same moment, the level is lost.',
+    ],
+    won: 'The district is yours. Building management has asked whether you also do cities.',
+    lost: 'Building management has moved to another district.',
+  },
 ];
 
 const EDGE: Record<Side, (level: Level, i: number) => number> = {
diff --git a/src/main.ts b/src/main.ts
--- a/src/main.ts
+++ b/src/main.ts
@@ -5,7 +5,7 @@ import { LEVELS, type Level } from './levels';
 import { load, openLevels, record, save, type Progress, type Store } from './progress';
 import { inviting } from './guests';
 import { corePicture, draw, drawZoom, frame, icon, TILE, type Places, type Shown } from './render';
-import { atTable, clap, cleanliness, income, isNest, newSiege, nextFlock, payOf, place, scrub, scrubCost, seconds, sell, step, towardsTable, turn, type Building, type Siege } from './sim';
+import { atTable, clap, cleanliness, income, isNest, lostCafes, newSiege, nextFlock, payOf, place, scrub, scrubCost, seconds, sell, step, towardsTable, turn, type Building, type Siege } from './sim';
 import { sharpScale, ZOOM_SECONDS, zoomCamera } from './zoom';
 
 type Action = 'clap' | 'scrub' | 'sell' | 'turn';
@@ -189,7 +189,7 @@ function finish(): void {
   const again: [string, () => void] = [siege.outcome === 'won' ? 'Play it again' : 'Try again', () => open(level)];
   const left = `${siege.scared} pigeons were persuaded to leave.`;
   if (siege.outcome === 'lost') {
-    card(`${clock()}. ${level.core} has been lost.`, [left, level.lost], [again]);
+    card(`${clock()}. ${lostCafes(siege) ? 'All three cafés have' : `${level.core} has`} been lost.`, [left, level.lost], [again]);
     return;
   }
   progress = record(progress, siege);
@@ -256,7 +256,8 @@ function inspect(b: Building, tile: number): ReturnType<typeof describe> {
     if (b.seated) rows.push(['Pays', `${payOf(siege, tile)} every ${PAY_EVERY} s`]);
     if (!atTable(siege, tile, b.facing)) return { title: spec.name, about: 'Turn it towards a table and it pays double.', rows, tip: '' };
   }
-  if (!b.overrun) rows.push(['Sells for', String(Math.floor(spec.cost * SELL_SHARE))]);
+  if (b.kind === 'cafe') rows.push(['Pays', `${payOf(siege, tile)} every ${PAY_EVERY} s`]);
+  else if (!b.overrun) rows.push(['Sells for', String(Math.floor(spec.cost * SELL_SHARE))]);
   return { title: spec.name, about: spec.about, rows, tip: '' };
 }
 
@@ -293,7 +294,8 @@ function status(): void {
   write('money', String(siege.money));
   write('income', `+${income(siege).toFixed(1)}/s`);
   write('clock', `${level.name} · ${clock()} · ${flock}`);
-  write('core', `${level.core} ${Math.ceil(share * 100)}%`);
+  const open = siege.cafes.filter((tile) => !siege.buildings[tile]!.overrun).length;
+  write('core', `${level.core} ${Math.ceil(share * 100)}%${siege.cafes.length ? ` · ${open} of ${siege.cafes.length} cafés` : ''}`);
   find('left').style.width = `${share * 100}%`;
   find('left').style.background = colour(share);
   find('passed').style.width = `calc(${Math.min(1, now / level.end) * 100}% - 2px)`;
diff --git a/src/sim.ts b/src/sim.ts
--- a/src/sim.ts
+++ b/src/sim.ts
@@ -47,6 +47,8 @@ export interface Siege {
   level: Level;
   /** Tile that must not be lost. */
   core: number;
+  /** Tiles of the cafés. If all are overrun at once, the level is lost. */
+  cafes: number[];
   /** What the core pays, higher if the place before was left clean. */
   corePay: number;
   tick: number;
@@ -93,13 +95,15 @@ export function newSiege(level: Level, seed: number, cleanliness = 0): Siege {
   const core = level.centre[1] * level.cols + level.centre[0];
   const buildings: (Building | null)[] = Array(level.cols * level.rows).fill(null);
   buildings[core] = build('core');
+  const cafes = (level.cafes ?? []).map(([x, y]) => y * level.cols + x);
+  for (const tile of cafes) buildings[tile] = build('cafe');
   const flocks = level.flocks.map(({ at, size, sides }) => {
     const pool = [...level.sides];
     const chosen = Array.from({ length: sides }, () => pool.splice(Math.floor(rng() * pool.length), 1)[0]);
     return { at, size, sides: chosen };
   });
   return {
-    level, core, corePay: SPECS.core.pay + Math.round(D.CLEAN_BONUS * cleanliness),
+    level, core, cafes, corePay: SPECS.core.pay + Math.round(D.CLEAN_BONUS * cleanliness),
     tick: 0, money: level.startMoney, buildings, pigeons: [], guests: [], guestCount: 0, outcome: 'playing', clapReady: 0, scared: 0, claps: 0,
     flocks, effects: [], rng, spawnDebt: 0, flow: null,
   };
@@ -113,7 +117,10 @@ export function ahead({ cols, rows }: Level, tile: number, facing: Facing): numb
 }
 
 const FACINGS: Facing[] = [0, 1, 2, 3];
-const workingTable = (s: Siege, tile: number): boolean => s.buildings[tile]?.kind === 'table' && !s.buildings[tile].overrun;
+const workingTable = (s: Siege, tile: number): boolean => {
+  const b = s.buildings[tile];
+  return (b?.kind === 'table' || b?.kind === 'cafe') && !b.overrun;
+};
 /** Whether a chair on this tile, turned like this, faces a table that works. */
 export const atTable = (s: Siege, tile: number, facing: Facing): boolean => workingTable(s, ahead(s.level, tile, facing));
 /** Which way a chair on this tile turns by itself. */
@@ -124,6 +131,7 @@ export function payOf(s: Siege, tile: number): number {
   const b = s.buildings[tile];
   if (!b || b.overrun) return 0;
   if (b.kind === 'core') return s.corePay;
+  if (b.kind === 'cafe') return SPECS.cafe.pay;
   if (!b.seated) return 0;
   return SPECS[b.kind].pay * (atTable(s, tile, b.facing) ? D.AT_TABLE : 1);
 }
@@ -189,7 +197,7 @@ export function scrub(s: Siege, tile: number): string | null {
 export function sell(s: Siege, tile: number): string | null {
   const b = s.buildings[tile];
   if (!b) return 'Nothing to sell here.';
-  if (b.kind === 'core') return 'This is not for sale.';
+  if (b.kind === 'core' || b.kind === 'cafe') return 'This is not for sale.';
   if (b.overrun) return 'Nobody buys it in this state. Scrub it first.';
   s.money += Math.floor(SPECS[b.kind].cost * D.SELL_SHARE);
   s.buildings[tile] = null;
@@ -206,6 +214,9 @@ export function clap(s: Siege, x: number, y: number): boolean {
   return true;
 }
 
+/** Whether the cafés are why a level is lost. */
+export const lostCafes = (s: Siege): boolean => s.cafes.length > 0 && s.cafes.every((tile) => s.buildings[tile]!.overrun);
+
 function unsettle(s: Siege, p: Pigeon, amount: number): void {
   p.nerve -= amount;
   if (p.nerve <= 0 && !p.fleeing) {
@@ -458,7 +469,7 @@ export function step(s: Siege): void {
   });
   moveGuests(s);
   const core = s.buildings[s.core]!;
-  if (core.overrun) s.outcome = 'lost';
+  if (core.overrun || lostCafes(s)) s.outcome = 'lost';
   else if (seconds(s) >= s.level.end) s.outcome = 'won';
   else if (core.hp === before) core.hp = Math.min(SPECS.core.hp, core.hp + 1 / TPS);
 }
````

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run tests/levels.test.ts tests/sim.test.ts`
Expected: PASS, 37 tests

Run: `npx tsc --noEmit`
Expected: no output

- [ ] **Step 5: Commit**

```bash
git add src/art.ts src/data.ts src/guests.ts src/levels.ts src/main.ts src/sim.ts tests/levels.test.ts tests/sim.test.ts
git commit -m "feat: add the district with three cafés" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

Until task 5 the level has the balcony's floor.

---

### Task 2: Glowing pigeons

**Files:**
- Modify: `src/data.ts`
- Modify: `src/guests.ts`
- Modify: `src/levels.ts`
- Modify: `src/main.ts`
- Modify: `src/sim.ts`
- Modify: `tests/sim.test.ts`

**Interfaces:**
- Consumes: `LEVELS[3]`, `Siege.cafes`
- Produces: `Building.glows`, breed `'glowing'`, `GLOW`, `NOTICE`, `Level.notices?: { at, text }[]`

- [ ] **Step 1: Write the failing test**

````diff
diff --git a/tests/sim.test.ts b/tests/sim.test.ts
--- a/tests/sim.test.ts
+++ b/tests/sim.test.ts
@@ -422,4 +422,38 @@ describe('district', () => {
     run(s, 0.5);
     expect(s.cafes.slice(1)).toContain(s.guests[0].path[0]);
   });
+
+  it('keeps things glowing after a glowing pigeon has left, until they are scrubbed', () => {
+    const s = quiet();
+    const tile = s.cafes[0] + 1;
+    place(s, 'chair', tile);
+    run(s, 4);
+    expect(s.buildings[tile]!.seated).toBe(true);
+    pigeonAt(s, (tile % DISTRICT.cols) + 0.5, Math.floor(tile / DISTRICT.cols) + 0.5, 'glowing');
+    step(s);
+    s.pigeons = [];
+    const { hp } = s.buildings[tile]!;
+    run(s, 10);
+    expect(s.buildings[tile]!.hp).toBeCloseTo(hp - 10);
+    expect(s.buildings[tile]!.seated).toBe(false);
+    expect(scrub(s, tile)).toBeNull();
+    run(s, 5);
+    expect(s.buildings[tile]).toMatchObject({ hp: SPECS.chair.hp, glows: false, seated: true });
+  });
+
+  it('does not let the courtyard recover while it glows', () => {
+    const s = quiet();
+    Object.assign(s.buildings[s.core]!, { hp: 100, glows: true });
+    run(s, 10);
+    expect(s.buildings[s.core]!.hp).toBeCloseTo(90);
+    s.buildings[s.core]!.glows = false;
+    run(s, 10);
+    expect(s.buildings[s.core]!.hp).toBeCloseTo(100);
+  });
+
+  it('announces glowing pigeons a full minute ahead', () => {
+    const { special, notices } = DISTRICT;
+    const from = special.find((x) => x.breed === 'glowing')!.from;
+    expect(notices!.some((n) => n.at <= from - 60 && /glow/.test(n.text))).toBe(true);
+  });
 });
````

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/sim.test.ts`
Expected: FAIL, 3 tests about glowing

- [ ] **Step 3: Implement**

````diff
diff --git a/src/data.ts b/src/data.ts
--- a/src/data.ts
+++ b/src/data.ts
@@ -66,7 +66,7 @@ export const PAY_EVERY = 4;
 /** What a perfectly clean earlier place adds to the pay of the core. */
 export const CLEAN_BONUS = 4;
 
-export type Breed = 'regular' | 'fat' | 'builder' | 'resident';
+export type Breed = 'regular' | 'fat' | 'builder' | 'resident' | 'glowing';
 
 export interface Bird {
   /** How much it can take before it flies away. */
@@ -86,8 +86,12 @@ export const BIRDS: Record<Breed, Bird> = {
   builder: regular,
   /** Hatched here. */
   resident: { ...regular, nerve: 20 },
+  /** Whatever it soils keeps glowing. */
+  glowing: regular,
 };
 export const FLEE = 9;
+/** Dirt per second on anything that glows. */
+export const GLOW = 1;
 
 /** An overrun piece of furniture sends out a pigeon this often. */
 export const ROOST_EVERY = 5;
@@ -106,3 +110,5 @@ export const CLAP_EVERY = 2;
 /** The first single pigeon does not come earlier than this. */
 export const FIRST_PIGEON = 4;
 export const WARNING = 20;
+/** Seconds an announcement stays. */
+export const NOTICE = 15;
diff --git a/src/guests.ts b/src/guests.ts
--- a/src/guests.ts
+++ b/src/guests.ts
@@ -16,9 +16,9 @@ export interface Guest {
   look: number;
 }
 
-/** Nobody sits down on just anything. */
+/** Nobody sits down on just anything, and certainly not on anything that glows. */
 export const inviting = (b: Building | null): boolean =>
-  b?.kind === 'chair' && !b.overrun && b.hp >= SPECS.chair.hp * TOO_DIRTY;
+  b?.kind === 'chair' && !b.overrun && !b.glows && b.hp >= SPECS.chair.hp * TOO_DIRTY;
 
 /** Walks towards a point. True once it is reached. */
 function walk(g: Guest, x: number, y: number, speed: number): boolean {
diff --git a/src/levels.ts b/src/levels.ts
--- a/src/levels.ts
+++ b/src/levels.ts
@@ -34,6 +34,8 @@ export interface Level {
   /** Special pigeons: from this second on, this share of all arrivals. */
   special: { breed: Breed; from: number; share: number }[];
   flocks: Flock[];
+  /** Announcements: from this second on, for NOTICE seconds. */
+  notices?: { at: number; text: string }[];
   floor: 'balcony' | 'roof' | 'courtyard' | 'district';
   /** One text per row, # is a wall. Pigeons enter through the gaps at the edge. Without it there are no walls. */
   walls?: string[];
@@ -173,6 +175,11 @@ export const LEVELS: Level[] = [
     special: [
       { breed: 'fat', from: 60, share: 0.08 },
       { breed: 'builder', from: 60, share: 0.2 },
+      { breed: 'glowing', from: 120, share: 0.2 },
+    ],
+    notices: [
+      { at: 55, text: 'Building management has noticed a faint glow above the power station. It is expected here in about a minute.' },
+      { at: 120, text: 'The first glowing pigeons are here. What they soil keeps getting dirtier until it is scrubbed.' },
     ],
     flocks: [
       { at: 60, size: 10, sides: 1 },
diff --git a/src/main.ts b/src/main.ts
--- a/src/main.ts
+++ b/src/main.ts
@@ -1,5 +1,5 @@
 import './style.css';
-import { AT_TABLE, CLAP_EVERY, PAY_EVERY, SELL_SHARE, SPECS, TPS, WARNING, type Buildable, type Facing } from './data';
+import { AT_TABLE, CLAP_EVERY, NOTICE, PAY_EVERY, SELL_SHARE, SPECS, TPS, WARNING, type Buildable, type Facing } from './data';
 import { hint } from './hints';
 import { LEVELS, type Level } from './levels';
 import { load, openLevels, record, save, type Progress, type Store } from './progress';
@@ -244,12 +244,13 @@ function inspect(b: Building, tile: number): ReturnType<typeof describe> {
   const spec = SPECS[b.kind];
   const share = Math.max(0, b.hp) / spec.hp;
   if (b.kind === 'core') {
-    return { title: siege.level.core, about: 'If this is overrun, the level is lost. It recovers by itself once it is left alone.', rows: [['Clean', percent(share)], ['Pays', `${siege.corePay} every ${PAY_EVERY} s`]], tip: '' };
+    return { title: siege.level.core, about: 'If this is overrun, the level is lost. It recovers by itself once it is left alone.', rows: [['Clean', percent(share)], ['Pays', `${siege.corePay} every ${PAY_EVERY} s`], ...(b.glows ? [['Glows', 'cannot recover'] as Row] : [])], tip: '' };
   }
   if (isNest(b)) {
     return { title: 'A nest', about: 'Building management takes in the eggs and is not pleased.', rows: [['Clearing it costs', String(scrubCost(b))]], tip: '' };
   }
   const rows: Row[] = [['Clean', b.overrun ? 'overrun' : percent(share)]];
+  if (b.glows) rows.push(['Glows', 'gets dirtier by itself']);
   if (share < 1) rows.push(['Scrubbing costs', String(scrubCost(b))]);
   if (b.kind === 'chair') {
     rows.push(['Guest', b.seated ? 'seated' : inviting(b) ? 'on the way' : 'refuses to sit here']);
@@ -301,7 +302,8 @@ function status(): void {
   find('passed').style.width = `calc(${Math.min(1, now / level.end) * 100}% - 2px)`;
   find('line').querySelectorAll('span').forEach((el, i) => el.classList.toggle('past', level.flocks[i].at <= now));
 
-  const news = next && wait <= WARNING ? `Building management reports ${next.size} pigeons approaching. Please remain seated.` : 'Building management has nothing to report.';
+  const notice = level.notices?.find(({ at }) => at <= now && now < at + NOTICE)?.text;
+  const news = notice ?? (next && wait <= WARNING ? `Building management reports ${next.size} pigeons approaching. Please remain seated.` : 'Building management has nothing to report.');
   write('message', phase === 'running' ? message || (paused ? 'Paused. You can still build.' : hint(siege) || news) : 'Building management wishes you a pleasant stay.');
   for (const el of find('tools').querySelectorAll<HTMLElement>('.slot')) {
     const id = el.dataset.tool as Tool;
diff --git a/src/sim.ts b/src/sim.ts
--- a/src/sim.ts
+++ b/src/sim.ts
@@ -16,6 +16,8 @@ export interface Building {
   /** Steps since it became a nest. */
   nestAge: number;
   facing: Facing;
+  /** Soiled by a glowing pigeon: gets dirtier by itself. */
+  glows: boolean;
   /** A guest sits here. Only then a chair pays. */
   seated: boolean;
   /** Where the cat is, seen from its cushion, and where it runs to. */
@@ -77,7 +79,7 @@ interface Flow {
 }
 
 const build = (kind: Kind, facing: Facing = 0): Building => ({
-  kind, hp: SPECS[kind].hp, overrun: false, timer: 0, twigs: 0, nestAge: 0, facing, seated: false,
+  kind, hp: SPECS[kind].hp, overrun: false, timer: 0, twigs: 0, nestAge: 0, facing, glows: false, seated: false,
   cat: kind === 'cat' ? { mood: 'nap', x: 0, y: 0, toX: 0, toY: 0 } : null,
 });
 
@@ -320,6 +322,7 @@ function movePigeon(s: Siege, p: Pigeon, flow: Flow, strips: [x: number, y: numb
     p.soiling = true;
     p.left = target === here ? p.left : col(target) + 0.5 < p.x;
     b.hp -= soil / TPS;
+    if (p.breed === 'glowing') b.glows = true;
     // Step up close instead of stopping in the middle of the neighbouring tile.
     if (target !== here && Math.hypot(col(target) + 0.5 - p.x, row(target) + 0.5 - p.y) > 0.9) {
       moveTo(p, col(target) + 0.5, row(target) + 0.5, speed);
@@ -453,6 +456,7 @@ export function step(s: Siege): void {
   s.pigeons = s.pigeons.filter((p) => !p.fleeing || p.y > sky);
   s.buildings.forEach((b, tile) => {
     if (!b) return;
+    if (b.glows && !b.overrun) b.hp -= D.GLOW / TPS;
     if (!b.overrun && b.hp <= 0) {
       s.flow = null;
       s.effects.push({ type: 'overrun', tile });
````

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run tests/sim.test.ts`
Expected: PASS, 32 tests

Run: `npx tsc --noEmit`
Expected: no output

- [ ] **Step 5: Commit**

```bash
git add src/data.ts src/guests.ts src/levels.ts src/main.ts src/sim.ts tests/sim.test.ts
git commit -m "feat: add glowing pigeons" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 3: Disinfectant

**Files:**
- Modify: `src/art.ts`
- Modify: `src/data.ts`
- Modify: `src/levels.ts`
- Modify: `src/main.ts`
- Modify: `src/render.ts`
- Modify: `src/sim.ts`
- Modify: `tests/sim.test.ts`

**Interfaces:**
- Consumes: `Building.glows`
- Produces: `disinfect(s, tile): string | null`, `sellPrice(b): number`, `Building.treated`, `Building.cleaned`, `DISINFECTANT`, `Level.disinfectant?: boolean`, effect `{ type: 'clean', from, tile }`

- [ ] **Step 1: Write the failing test**

````diff
diff --git a/tests/sim.test.ts b/tests/sim.test.ts
--- a/tests/sim.test.ts
+++ b/tests/sim.test.ts
@@ -2,7 +2,7 @@ import { describe, expect, it } from 'vitest';
 import { BIRDS, SPECS, TPS, type Breed } from '../src/data';
 import { isWall, LEVELS } from '../src/levels';
 import { flowField } from '../src/paths';
-import { clap, cleanliness, income, isHatched, isNest, lostCafes, newSiege as start, nextFlock, payOf, place, scrub, scrubCost, sell, step, turn, type Siege } from '../src/sim';
+import { clap, cleanliness, disinfect, income, isHatched, isNest, lostCafes, newSiege as start, nextFlock, payOf, place, scrub, scrubCost, sell, step, turn, type Siege } from '../src/sim';
 
 const [BALCONY, ROOF, COURTYARD, DISTRICT] = LEVELS;
 const COLS = ROOF.cols;
@@ -456,4 +456,60 @@ describe('district', () => {
     const from = special.find((x) => x.breed === 'glowing')!.from;
     expect(notices!.some((n) => n.at <= from - 60 && /glow/.test(n.text))).toBe(true);
   });
+
+  it('upgrades only a clean enough sprinkler, only once and only where there is disinfectant', () => {
+    const s = quiet();
+    const tile = s.core + 2;
+    expect(disinfect(s, tile)).toMatch(/sprinkler/);
+    place(s, 'sprinkler', tile);
+    s.buildings[tile]!.overrun = true;
+    expect(disinfect(s, tile)).toMatch(/Scrub/);
+    scrub(s, tile);
+    s.buildings[tile]!.overrun = false;
+    s.money = 79;
+    expect(disinfect(s, tile)).toMatch(/Not enough/);
+    s.money = 200;
+    expect(disinfect(s, tile)).toBeNull();
+    expect(s.money).toBe(120);
+    expect(disinfect(s, tile)).toMatch(/already/);
+    s.buildings[tile]!.hp = 5;
+    scrub(s, tile);
+    expect(s.buildings[tile]!.treated).toBe(true);
+    const { money } = s;
+    sell(s, tile);
+    expect(s.money).toBe(money + (SPECS.sprinkler.cost + 80) / 2);
+    const early = start(COURTYARD, 1);
+    early.money = 1000;
+    place(early, 'sprinkler', early.core + 2);
+    expect(disinfect(early, early.core + 2)).toMatch(/no disinfectant/);
+  });
+
+  it('cleans one glowing thing in reach every 3 seconds, the courtyard included', () => {
+    const s = quiet();
+    const tile = s.core + 2;
+    place(s, 'sprinkler', tile);
+    disinfect(s, tile);
+    place(s, 'planter', tile + 1);
+    for (const t of [s.core, tile + 1, s.cafes[0]]) s.buildings[t]!.glows = true;
+    const glowing = (): number => s.buildings.filter((b) => b?.glows).length;
+    run(s, 3);
+    expect(glowing()).toBe(2);
+    run(s, 3);
+    expect(glowing()).toBe(1);
+    run(s, 6);
+    expect(s.buildings[s.cafes[0]]!.glows).toBe(true);
+  });
+
+  it('scares glowing pigeons twice as fast, and others a little less', () => {
+    const nerves = (breed: Breed): number => {
+      const s = quiet();
+      place(s, 'sprinkler', s.core + 2);
+      disinfect(s, s.core + 2);
+      pigeonAt(s, 17.5, 8.5, breed);
+      run(s, 0.5);
+      return BIRDS[breed].nerve - s.pigeons[0].nerve;
+    };
+    expect(nerves('regular')).toBeCloseTo(4);
+    expect(nerves('glowing')).toBeCloseTo(8);
+  });
 });
````

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/sim.test.ts`
Expected: FAIL, 3 tests about disinfectant

- [ ] **Step 3: Implement**

````diff
diff --git a/src/art.ts b/src/art.ts
--- a/src/art.ts
+++ b/src/art.ts
@@ -74,5 +74,6 @@ export const LOCAL = {
   clap: ['.....k..k.....', '..w.kfkkfk.w..', '...kfkffkfk...', '.wkfkffffkfkw.', '..kfffffffffk.', '..kffffffffFk.', '..kfffffffFk..', '...kffffFFk...', '....kkkkkk....', '....kuuuuk....', '....kkkkkk....'],
   scrub: ['..........kk..', '.........knnk.', '........knnk..', '.......knnk...', '......knnk....', '..kkkknnk.....', '.kbnnnnk......', '.kkkkkkkk.....', '.kwwswwswk....', '..kwswwswwk...', '..kwwkwwkwk...', '...kk.kk.kk...'],
   sell: ['.kkkkkk.......', '.kyyyyykk.....', '.kykkyyyYk....', '.kykkyyyyYk...', '.kyyyykkyyYk..', '.kyyykyyyyyYk.', '..kyyykkyyyyYk', '...kyyyykyyYk.', '....kykkyyYk..', '.....kyyyYk...', '......kyYk....', '.......kk.....'],
+  disinfect: ['.....kkkk...', '.....kwwk...', '...kkkkkk...', '..kyk.......', '..kkkkkkkk..', '.kvvvvvvvvk.', '.kvwwwwwwvk.', '.kvwttttwvk.', '.kvwtwwtwvk.', '.kvwttttwvk.', '.kvwwwwwwvk.', '.kvvvvvvvvk.', '..kkkkkkkk..'],
   turn: ['....kkkkk..k..', '...kwwwwwkkwk.', '..kwwkkkwwwwk.', '.kwwk...kwwwk.', '.kwk...kwwwwk.', '.kwk....kkkkk.', '.kwk..........', '.kwwk....kwk..', '..kwwkkkkwwk..', '...kwwwwwwk...', '....kkkkkk....'],
 } as const;
diff --git a/src/data.ts b/src/data.ts
--- a/src/data.ts
+++ b/src/data.ts
@@ -93,6 +93,16 @@ export const FLEE = 9;
 /** Dirt per second on anything that glows. */
 export const GLOW = 1;
 
+/** An upgrade for one sprinkler. */
+export const DISINFECTANT = {
+  cost: 80,
+  /** That sprinkler hits this much less hard, but glowing pigeons so many times harder. */
+  weaker: 0.8,
+  glowing: 2,
+  /** Cleans one glowing thing in its reach every so many seconds. */
+  every: 3,
+};
+
 /** An overrun piece of furniture sends out a pigeon this often. */
 export const ROOST_EVERY = 5;
 /** So many deliveries turn a roost into a nest. */
diff --git a/src/levels.ts b/src/levels.ts
--- a/src/levels.ts
+++ b/src/levels.ts
@@ -34,6 +34,8 @@ export interface Level {
   /** Special pigeons: from this second on, this share of all arrivals. */
   special: { breed: Breed; from: number; share: number }[];
   flocks: Flock[];
+  /** Sprinklers can be upgraded. */
+  disinfectant?: boolean;
   /** Announcements: from this second on, for NOTICE seconds. */
   notices?: { at: number; text: string }[];
   floor: 'balcony' | 'roof' | 'courtyard' | 'district';
@@ -177,9 +179,10 @@ export const LEVELS: Level[] = [
       { breed: 'builder', from: 60, share: 0.2 },
       { breed: 'glowing', from: 120, share: 0.2 },
     ],
+    disinfectant: true,
     notices: [
       { at: 55, text: 'Building management has noticed a faint glow above the power station. It is expected here in about a minute.' },
-      { at: 120, text: 'The first glowing pigeons are here. What they soil keeps getting dirtier until it is scrubbed.' },
+      { at: 120, text: 'The first glowing pigeons are here. What they soil keeps getting dirtier until it is scrubbed. Disinfectant in a sprinkler does it for you.' },
     ],
     flocks: [
       { at: 60, size: 10, sides: 1 },
diff --git a/src/main.ts b/src/main.ts
--- a/src/main.ts
+++ b/src/main.ts
@@ -1,14 +1,14 @@
 import './style.css';
-import { AT_TABLE, CLAP_EVERY, NOTICE, PAY_EVERY, SELL_SHARE, SPECS, TPS, WARNING, type Buildable, type Facing } from './data';
+import { AT_TABLE, CLAP_EVERY, DISINFECTANT, NOTICE, PAY_EVERY, SPECS, TPS, WARNING, type Buildable, type Facing } from './data';
 import { hint } from './hints';
 import { LEVELS, type Level } from './levels';
 import { load, openLevels, record, save, type Progress, type Store } from './progress';
 import { inviting } from './guests';
 import { corePicture, draw, drawZoom, frame, icon, TILE, type Places, type Shown } from './render';
-import { atTable, clap, cleanliness, income, isNest, lostCafes, newSiege, nextFlock, payOf, place, scrub, scrubCost, seconds, sell, step, towardsTable, turn, type Building, type Siege } from './sim';
+import { atTable, clap, cleanliness, disinfect, income, isNest, lostCafes, newSiege, nextFlock, payOf, place, scrub, scrubCost, seconds, sell, sellPrice, step, towardsTable, turn, type Building, type Siege } from './sim';
 import { sharpScale, ZOOM_SECONDS, zoomCamera } from './zoom';
 
-type Action = 'clap' | 'scrub' | 'sell' | 'turn';
+type Action = 'clap' | 'scrub' | 'sell' | 'turn' | 'disinfect';
 type Tool = Buildable | Action;
 
 const find = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
@@ -50,8 +50,12 @@ const ACTIONS: Record<Action, { name: string; key: string; about: string }> = {
   clap: { name: 'Clap', key: 'C', about: 'Free. Scares every pigeon in the circle, then your hands need a moment. A right-click picks it as well.' },
   scrub: { name: 'Scrub', key: 'S', about: 'Makes a dirty item clean again. Hold the button to scrub several.' },
   sell: { name: 'Sell', key: 'X', about: 'Gives half the price back.' },
+  disinfect: { name: 'Disinfect', key: 'D', about: `Fills one sprinkler with disinfectant. It then cleans a glowing thing in its reach every ${DISINFECTANT.every} seconds, and glowing pigeons hate it. Others mind it a little less than water.` },
   turn: { name: 'Turn', key: 'R', about: 'Turns chairs and hoses. R or the mouse wheel do it without picking this first.' },
 };
+/** What the player can do in this level besides building. */
+const actions = (): Action[] => (Object.keys(ACTIONS) as Action[]).filter((id) => id !== 'disinfect' || siege.level.disinfectant);
+const priceOf = (id: Tool): number => (id === 'disinfect' ? DISINFECTANT.cost : isAction(id) ? 0 : SPECS[id].cost);
 const isAction = (id: Tool): id is Action => id in ACTIONS;
 
 function button(label: string, onClick: () => void): HTMLButtonElement {
@@ -86,7 +90,7 @@ function slot(id: Tool, key: string): HTMLButtonElement {
   add(el, 'kbd', key);
   el.append(icon(id));
   add(el, 'span', isAction(id) ? ACTIONS[id].name : SPECS[id].name.replace('Plastic owl', 'Owl').replace('Garden hose', 'Hose'));
-  add(el, 'b', isAction(id) ? '' : String(SPECS[id].cost));
+  add(el, 'b', priceOf(id) ? String(priceOf(id)) : '');
   el.addEventListener('pointerenter', () => (peek = id));
   el.addEventListener('pointerleave', () => (peek = null));
   return el;
@@ -99,7 +103,7 @@ function controls(): void {
   const groups: [string, HTMLButtonElement[]][] = [
     ['Guests', items.filter((id) => SPECS[id].furniture).map((id) => slot(id, String(items.indexOf(id) + 1)))],
     ['Defence', items.filter((id) => !SPECS[id].furniture).map((id) => slot(id, String(items.indexOf(id) + 1)))],
-    ['Actions', (Object.keys(ACTIONS) as Action[]).map((id) => slot(id, ACTIONS[id].key))],
+    ['Actions', actions().map((id) => slot(id, ACTIONS[id].key))],
   ];
   find('tools').replaceChildren(
     ...groups.map(([title, slots]) => {
@@ -230,7 +234,7 @@ type Row = [label: string, value: string];
 
 /** What the info panel says about something that could be built or done. */
 function describe(id: Tool): { title: string; about: string; rows: Row[]; tip: string } {
-  if (isAction(id)) return { title: ACTIONS[id].name, about: ACTIONS[id].about, rows: [], tip: '' };
+  if (isAction(id)) return { title: ACTIONS[id].name, about: ACTIONS[id].about, rows: priceOf(id) ? [['Price', String(priceOf(id))]] : [], tip: '' };
   const { name, about, cost, pay, radius, every, hit, turns } = SPECS[id];
   const rows: Row[] = [['Price', String(cost)]];
   if (pay) rows.push(['Pays', `${pay} every ${PAY_EVERY} s`], ['At a table', `${pay * AT_TABLE} every ${PAY_EVERY} s`]);
@@ -258,7 +262,8 @@ function inspect(b: Building, tile: number): ReturnType<typeof describe> {
     if (!atTable(siege, tile, b.facing)) return { title: spec.name, about: 'Turn it towards a table and it pays double.', rows, tip: '' };
   }
   if (b.kind === 'cafe') rows.push(['Pays', `${payOf(siege, tile)} every ${PAY_EVERY} s`]);
-  else if (!b.overrun) rows.push(['Sells for', String(Math.floor(spec.cost * SELL_SHARE))]);
+  else if (!b.overrun) rows.push(['Sells for', String(sellPrice(b))]);
+  if (b.treated) rows.push(['Disinfectant', 'yes']);
   return { title: spec.name, about: spec.about, rows, tip: '' };
 }
 
@@ -307,7 +312,7 @@ function status(): void {
   write('message', phase === 'running' ? message || (paused ? 'Paused. You can still build.' : hint(siege) || news) : 'Building management wishes you a pleasant stay.');
   for (const el of find('tools').querySelectorAll<HTMLElement>('.slot')) {
     const id = el.dataset.tool as Tool;
-    if (!isAction(id)) el.classList.toggle('poor', siege.money < SPECS[id].cost);
+    el.classList.toggle('poor', siege.money < priceOf(id));
     if (id !== 'clap') continue;
     const left = (siege.clapReady - siege.tick) / TPS;
     const text = left > 0 ? `${Math.min(CLAP_EVERY, left).toFixed(1)} s` : 'ready';
@@ -360,6 +365,7 @@ function use(dragging: boolean): void {
     tool === 'scrub' ? scrub(siege, tile)
     : tool === 'sell' ? sell(siege, tile)
     : tool === 'turn' ? turn(siege, tile)
+    : tool === 'disinfect' ? disinfect(siege, tile)
     : place(siege, tool, tile, facing());
   // The next chair finds its table by itself again. A hose keeps its direction.
   if (tool === 'chair' && !problem) turned = null;
@@ -402,7 +408,7 @@ window.addEventListener('keydown', (event) => {
   }
   const key = event.key.toUpperCase();
   if (key === 'R' && rotate(1)) return;
-  const chosen = siege.level.items[Number(key) - 1] ?? (Object.keys(ACTIONS) as Action[]).find((id) => ACTIONS[id].key === key);
+  const chosen = siege.level.items[Number(key) - 1] ?? actions().find((id) => ACTIONS[id].key === key);
   if (chosen) pick(chosen);
 });
 document.addEventListener('visibilitychange', () => {
diff --git a/src/render.ts b/src/render.ts
--- a/src/render.ts
+++ b/src/render.ts
@@ -222,7 +222,7 @@ export interface View {
   effects: Shown[];
   /** Tile under the mouse, and the exact point in tiles. */
   hover: { tile: number; x: number; y: number } | null;
-  tool: Buildable | 'clap' | 'scrub' | 'sell' | 'turn';
+  tool: Buildable | 'clap' | 'scrub' | 'sell' | 'turn' | 'disinfect';
   /** Which way a new item would face. */
   facing: Facing;
   warning: Side[];
@@ -390,7 +390,7 @@ export function draw(ctx: Ctx, { siege, effects, hover, tool, facing, warning, t
     range(ctx, hover.x, hover.y, CLAP_RADIUS, siege.tick >= siege.clapReady ? '#ffffff' : '#6b5a50');
     return;
   }
-  if (tool !== 'scrub' && tool !== 'sell' && tool !== 'turn' && !there && !isWall(siege.level, hover.tile)) {
+  if (tool !== 'scrub' && tool !== 'sell' && tool !== 'turn' && tool !== 'disinfect' && !there && !isWall(siege.level, hover.tile)) {
     ctx.globalAlpha = siege.money >= SPECS[tool].cost ? 0.7 : 0.25;
     item(ctx, tool, x * TILE + 8, y * TILE + 15, facing);
     if (tool === 'cat') sprite(ctx, 'catNap', x * TILE + 8, y * TILE + 13);
diff --git a/src/sim.ts b/src/sim.ts
--- a/src/sim.ts
+++ b/src/sim.ts
@@ -18,6 +18,9 @@ export interface Building {
   facing: Facing;
   /** Soiled by a glowing pigeon: gets dirtier by itself. */
   glows: boolean;
+  /** A sprinkler with disinfectant, and the steps since it last cleaned something. */
+  treated: boolean;
+  cleaned: number;
   /** A guest sits here. Only then a chair pays. */
   seated: boolean;
   /** Where the cat is, seen from its cushion, and where it runs to. */
@@ -41,6 +44,7 @@ export interface Pigeon {
 export type Effect =
   | { type: 'pay'; tile: number; amount: number }
   | { type: 'water'; tile: number; x: number; y: number }
+  | { type: 'clean'; from: number; tile: number }
   | { type: 'jet'; tile: number; facing: Facing }
   | { type: 'ring'; x: number; y: number; radius: number }
   | { type: 'overrun'; tile: number };
@@ -79,7 +83,7 @@ interface Flow {
 }
 
 const build = (kind: Kind, facing: Facing = 0): Building => ({
-  kind, hp: SPECS[kind].hp, overrun: false, timer: 0, twigs: 0, nestAge: 0, facing, glows: false, seated: false,
+  kind, hp: SPECS[kind].hp, overrun: false, timer: 0, twigs: 0, nestAge: 0, facing, glows: false, treated: false, cleaned: 0, seated: false,
   cat: kind === 'cat' ? { mood: 'nap', x: 0, y: 0, toX: 0, toY: 0 } : null,
 });
 
@@ -191,17 +195,34 @@ export function scrub(s: Siege, tile: number): string | null {
   const cost = scrubCost(b);
   if (s.money < cost) return `Not enough money. Scrubbing this costs ${cost}.`;
   s.money -= cost;
-  s.buildings[tile] = build(b.kind, b.facing);
+  s.buildings[tile] = { ...build(b.kind, b.facing), treated: b.treated };
   s.flow = null;
   return null;
 }
 
+export const sellPrice = (b: Building): number =>
+  Math.floor((SPECS[b.kind].cost + (b.treated ? D.DISINFECTANT.cost : 0)) * D.SELL_SHARE);
+
+/** Fills a sprinkler with disinfectant. */
+export function disinfect(s: Siege, tile: number): string | null {
+  const b = s.buildings[tile];
+  const { cost } = D.DISINFECTANT;
+  if (!s.level.disinfectant) return 'There is no disinfectant here.';
+  if (b?.kind !== 'sprinkler') return 'Disinfectant goes into a sprinkler.';
+  if (b.overrun) return 'Scrub it first.';
+  if (b.treated) return 'This one already has disinfectant.';
+  if (s.money < cost) return `Not enough money. Disinfectant costs ${cost}.`;
+  s.money -= cost;
+  b.treated = true;
+  return null;
+}
+
 export function sell(s: Siege, tile: number): string | null {
   const b = s.buildings[tile];
   if (!b) return 'Nothing to sell here.';
   if (b.kind === 'core' || b.kind === 'cafe') return 'This is not for sale.';
   if (b.overrun) return 'Nobody buys it in this state. Scrub it first.';
-  s.money += Math.floor(SPECS[b.kind].cost * D.SELL_SHARE);
+  s.money += sellPrice(b);
   s.buildings[tile] = null;
   s.flow = null;
   return null;
@@ -353,6 +374,7 @@ function work(s: Siege, b: Building, tile: number): void {
     s.money += amount;
     s.effects.push({ type: 'pay', tile, amount });
   }
+  if (b.treated) clean(s, b, tile);
   if (b.cat) {
     prowl(s, b, b.cat, x, y);
     return;
@@ -392,11 +414,27 @@ function work(s: Siege, b: Building, tile: number): void {
   }
   if (nearest) {
     b.timer = 0;
-    unsettle(s, nearest, spec.hit);
+    const { weaker, glowing } = D.DISINFECTANT;
+    unsettle(s, nearest, b.treated ? spec.hit * weaker * (nearest.breed === 'glowing' ? glowing : 1) : spec.hit);
     s.effects.push({ type: 'water', tile, x: nearest.x, y: nearest.y });
   }
 }
 
+/** Ends the glow of the closest thing in reach, now and then. */
+function clean(s: Siege, b: Building, tile: number): void {
+  b.cleaned++;
+  if (b.cleaned < D.DISINFECTANT.every * TPS) return;
+  const { cols } = s.level;
+  const far = (t: number): number => Math.hypot((t % cols) - (tile % cols), Math.floor(t / cols) - Math.floor(tile / cols));
+  const [closest] = s.buildings
+    .flatMap((x, t) => (x?.glows && !x.overrun && far(t) <= SPECS.sprinkler.radius ? [t] : []))
+    .sort((p, q) => far(p) - far(q));
+  if (closest === undefined) return;
+  b.cleaned = 0;
+  s.buildings[closest]!.glows = false;
+  s.effects.push({ type: 'clean', from: tile, tile: closest });
+}
+
 /** The cat naps, runs to where the most pigeons are, scares them and walks back. */
 function prowl(s: Siege, b: Building, cat: NonNullable<Building['cat']>, x: number, y: number): void {
   const { radius, hit, every } = SPECS.cat;
````

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run tests/sim.test.ts`
Expected: PASS, 35 tests

Run: `npx tsc --noEmit`
Expected: no output

- [ ] **Step 5: Commit**

```bash
git add src/art.ts src/data.ts src/levels.ts src/main.ts src/render.ts src/sim.ts tests/sim.test.ts
git commit -m "feat: add disinfectant" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 4: Balance of the district

**Files:**
- Modify: `src/levels.ts`
- Create: `tests/balance-district.test.ts`
- Modify: `tests/balance.ts`
- Modify: `tests/player.ts`

**Interfaces:**
- Consumes: `disinfect`, `Siege.cafes`, `LEVELS[3]`
- Produces: `Person.most`, `balance(level, { ..., furniture? })`

The simulated person used to stop building once the middle was full and sat on its money. It now spends the rest on defences, but never looks after more than 30 of them.

- [ ] **Step 1: Teach the simulated players, add the level, soften its flocks**

````diff
diff --git a/src/levels.ts b/src/levels.ts
--- a/src/levels.ts
+++ b/src/levels.ts
@@ -170,7 +170,7 @@ export const LEVELS: Level[] = [
     door: [13, 0],
     centre: [13, 8],
     end: 480,
-    startMoney: 350,
+    startMoney: 400,
     items: ['chair', 'table', 'strips', 'owl', 'sprinkler', 'hose', 'planter', 'cat', 'radio'],
     sides: ['north', 'east', 'south', 'west'],
     trickle: [0.2, 0.25],
@@ -185,13 +185,13 @@ export const LEVELS: Level[] = [
       { at: 120, text: 'The first glowing pigeons are here. What they soil keeps getting dirtier until it is scrubbed. Disinfectant in a sprinkler does it for you.' },
     ],
     flocks: [
-      { at: 60, size: 10, sides: 1 },
-      { at: 120, size: 20, sides: 1 },
-      { at: 180, size: 35, sides: 1 },
-      { at: 240, size: 55, sides: 2 },
-      { at: 300, size: 80, sides: 2 },
-      { at: 360, size: 120, sides: 2 },
-      { at: 420, size: 220, sides: 4 },
+      { at: 60, size: 8, sides: 1 },
+      { at: 120, size: 18, sides: 1 },
+      { at: 180, size: 32, sides: 1 },
+      { at: 240, size: 50, sides: 2 },
+      { at: 300, size: 75, sides: 2 },
+      { at: 360, size: 110, sides: 2 },
+      { at: 420, size: 200, sides: 4 },
     ],
     floor: 'district',
     walls: [
diff --git a/tests/balance-district.test.ts b/tests/balance-district.test.ts
new file mode 100644
--- /dev/null
+++ b/tests/balance-district.test.ts
@@ -0,0 +1,6 @@
+import { LEVELS } from '../src/levels';
+import { balance } from './balance';
+import { ORDINARY } from './player';
+
+// Three cafés and a courtyard need more defences than one place, so less may go into furniture.
+balance(LEVELS[3], { person: ORDINARY, people: 8, oneSided: 0, idle: 30, furniture: 0.35 });
diff --git a/tests/balance.ts b/tests/balance.ts
--- a/tests/balance.ts
+++ b/tests/balance.ts
@@ -11,14 +11,14 @@ const GAMES = 12;
  * person who balances. Nothing is carried over from earlier levels.
  * Each level has its own test file, so that they run at the same time.
  */
-export function balance(level: Level, { person, people, oneSided, idle }: { person: Person; people: number; oneSided: number; idle: number }): void {
+export function balance(level: Level, { person, people, oneSided, idle, furniture = 0.65 }: { person: Person; people: number; oneSided: number; idle: number; furniture?: number }): void {
   const games = (style: Style) => Array.from({ length: GAMES }, (_, i) => play(level, i + 1, style));
   const wins = (style: Style): number => games(style).filter((s) => s.outcome === 'won').length;
 
   describe(level.name, { timeout: 60000 }, () => {
     it('is usually won by investing in furniture and defending it', () => {
       expect(wins({ furniture: 0.5, claps: true })).toBeGreaterThanOrEqual(9);
-      expect(wins({ furniture: 0.65, claps: true })).toBeGreaterThanOrEqual(9);
+      expect(wins({ furniture, claps: true })).toBeGreaterThanOrEqual(9);
     });
 
     it('can be won at the speed of a person', () => {
diff --git a/tests/player.ts b/tests/player.ts
--- a/tests/player.ts
+++ b/tests/player.ts
@@ -1,7 +1,7 @@
 import { SPECS, TPS, type Buildable, type Facing } from '../src/data';
 import { isWall, type Level } from '../src/levels';
 import { createRng } from '../src/rng';
-import { ahead, clap, newSiege, nextFlock, place, scrub, scrubCost, seconds, step, type Siege } from '../src/sim';
+import { ahead, clap, disinfect, newSiege, nextFlock, place, scrub, scrubCost, seconds, step, type Siege } from '../src/sim';
 
 export interface Style {
   /** Share of all spending that goes into furniture. */
@@ -18,12 +18,14 @@ export interface Person {
   miss: number;
   /** Chairs around each table. */
   chairs: number;
+  /** Nobody looks after more defences than this. */
+  most: number;
 }
 
 /** Reads every hint first and is still looking for the right button. */
-export const BEGINNER: Person = { pace: 3, miss: 1, chairs: 2 };
+export const BEGINNER: Person = { pace: 3, miss: 1, chairs: 2, most: 30 };
 /** Knows the buttons, but has two eyes and one mouse. */
-export const ORDINARY: Person = { pace: 1.5, miss: 0.6, chairs: 3 };
+export const ORDINARY: Person = { pace: 1.5, miss: 0.6, chairs: 3, most: 30 };
 
 const DIR = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] } as const;
 const FACINGS: Facing[] = [0, 1, 2, 3];
@@ -37,6 +39,20 @@ class Ground {
     const { cols, centre } = this.s.level;
     return Math.hypot((t % cols) - centre[0], Math.floor(t / cols) - centre[1]);
   }
+  /** Distance to the closest place that must not fall: the middle or a café. */
+  away(t: number): number {
+    const { cols } = this.s.level;
+    return Math.min(...[this.s.core, ...this.s.cafes].map((p) => Math.hypot((t % cols) - (p % cols), Math.floor(t / cols) - Math.floor(p / cols))));
+  }
+  /** Things that glow and can be scrubbed. Only disinfectant helps the protected tile. */
+  glowing = (): number => this.s.buildings.findIndex((b, t) => b?.glows && t !== this.s.core && b.kind !== 'planter' && this.s.money >= scrubCost(b));
+  /** The sprinkler closest to the middle that is still without disinfectant, once glowing pigeons are announced. */
+  upgrade(most: number): number | undefined {
+    const { level, buildings } = this.s;
+    const from = level.special.find((x) => x.breed === 'glowing')?.from ?? Infinity;
+    if (!level.disinfectant || seconds(this.s) < from - 60 || buildings.filter((b) => b?.treated).length >= most) return undefined;
+    return buildings.flatMap((b, t) => (b?.kind === 'sprinkler' && !b.treated && !b.overrun ? [t] : [])).sort((a, b) => this.far(a) - this.far(b))[0];
+  }
   /** Seats for the tables there are, or else a new table with room around it. */
   furniture(chairs: number, choose: (tiles: number[]) => number | undefined, reach = Infinity): [Buildable, number] | undefined {
     const tiles = this.s.buildings.map((_, t) => t);
@@ -59,7 +75,7 @@ class Ground {
 }
 
 /** Plays like a person: slowly, one thing at a time, with a rough idea of where things go. */
-export function playAs({ pace, miss, chairs }: Person, level: Level, seed: number): Siege {
+export function playAs({ pace, miss, chairs, most }: Person, level: Level, seed: number): Siege {
   const s = newSiege(level, seed);
   const ground = new Ground(s);
   const rng = createRng(seed + 1000);
@@ -75,14 +91,26 @@ export function playAs({ pace, miss, chairs }: Person, level: Level, seed: numbe
       scrub(s, dirty);
       return;
     }
+    const glowing = ground.glowing();
+    if (glowing >= 0) {
+      scrub(s, glowing);
+      return;
+    }
+    const sprinkler = ground.upgrade(2);
+    if (sprinkler !== undefined) {
+      disinfect(s, sprinkler);
+      return;
+    }
     // A table with two chairs first, then as much for defences as for furniture.
     if (nice < 100 || nice <= defended) {
       const wish = ground.furniture(chairs, any, 3.5);
       if (wish && place(s, ...wish) === null) nice += SPECS[wish[0]].cost;
-      return;
+      // Once the middle is full of furniture, the rest of the money goes into defences.
+      if (wish) return;
     }
+    if (s.buildings.filter((b) => b && defences.includes(b.kind as Buildable)).length >= most) return;
     const kind = defences[0];
-    const tile = any(s.buildings.map((_, t) => t).filter((t) => ground.free(t) && ground.far(t) >= 1.5 && ground.far(t) <= 4));
+    const tile = any(s.buildings.map((_, t) => t).filter((t) => ground.free(t) && ground.away(t) >= 1.5 && ground.away(t) <= 4));
     if (tile === undefined || place(s, kind, tile, ground.outwards(tile)) !== null) return;
     defended += SPECS[kind].cost;
     defences.push(defences.shift()!);
@@ -115,6 +143,9 @@ export function play(level: Level, seed: number, style: Style, until = Infinity)
         (b, i) => b && i !== s.core && b.kind !== 'planter' && b.hp < SPECS[b.kind].hp * 0.35 && s.money >= scrubCost(b),
       );
       if (dirty >= 0) scrub(s, dirty);
+      else if (ground.glowing() >= 0) scrub(s, ground.glowing());
+      const sprinkler = ground.upgrade(3);
+      if (sprinkler !== undefined && style.builds !== false) disinfect(s, sprinkler);
       const nice = spentNice < style.furniture * (spentAll + 1);
       if (style.builds !== false && nice) {
         const next = ground.furniture(3, nearest);
````

- [ ] **Step 2: Run it**

Run: `npx vitest run tests/balance`
Expected: PASS, 20 tests in 4 files, in about half a minute

If it fails after a change in `src/levels.ts`, tune the flock sizes there, not the test.

- [ ] **Step 3: Commit**

```bash
git add src/levels.ts tests/balance-district.test.ts tests/balance.ts tests/player.ts
git commit -m "test: balance the district" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 5: Draw the district and the glow

**Files:**
- Create: `src/district.ts`
- Modify: `src/render.ts`

**Interfaces:**
- Consumes: `isWall`, `Building.glows`, `Building.treated`, the effect `clean`
- Produces: `district(ctx, level, edge)`

- [ ] **Step 1: Implement**

````diff
diff --git a/src/district.ts b/src/district.ts
new file mode 100644
--- /dev/null
+++ b/src/district.ts
@@ -0,0 +1,113 @@
+import { isWall, type Level } from './levels';
+import { brush, chimney, speck, TILE, tiles, tree, type Box, type Ctx, type Edge } from './scenery';
+import { DAY } from './sprites';
+
+/** Four rows of houses with streets between them, and a paved square around the courtyard. */
+export function district(ctx: Ctx, level: Level, edge: Edge): void {
+  const box = brush(ctx);
+  const width = level.cols * TILE;
+  const height = level.rows * TILE;
+  pavement(box, width, height, edge);
+  // Streets run through the gateways. The lines are flat, because anything can be built on them.
+  for (const c of [5, 21]) road(box, c * TILE - 6, -edge.top, 28, height + edge.top + edge.bottom, false);
+  for (const r of [3, 13]) road(box, -edge.side, r * TILE - 6, width + 2 * edge.side, 28, true);
+  for (const c of [5, 21]) for (const r of [3, 13]) box('#6f7682', c * TILE - 4, r * TILE - 4, 24, 24);
+  square(ctx, box, level);
+  for (const c of [5, 21]) for (const r of [6, 10]) crossing(box, c * TILE - 4, r * TILE + 2);
+  for (const [x, y] of [[150, 52], [262, 214], [86, 130], [342, 130]]) manhole(box, x, y);
+  for (const [c, r, w, h] of blocks(level)) house(ctx, box, level, edge, c, r, w, h);
+}
+
+function pavement(box: Box, width: number, height: number, { top, side, bottom }: Edge): void {
+  box('#a3aaa0', -side, -top, width + 2 * side, height + top + bottom);
+  for (let y = -top; y < height + bottom; y += 8) {
+    box('#969d93', -side, y + 7, width + 2 * side, 1);
+    for (let x = -side + ((y >> 3) & 1) * 8; x < width + side; x += 16) box('#969d93', x, y, 1, 7);
+  }
+}
+
+function road(box: Box, x: number, y: number, w: number, h: number, across: boolean): void {
+  box('#c3c8bf', x, y, w, h);
+  if (across) box('#6f7682', x, y + 2, w, h - 4);
+  else box('#6f7682', x + 2, y, w - 4, h);
+  for (let k = 4; k < (across ? w : h); k += 16) {
+    if (across) box('#b9bfc6', x + k, y + h / 2, 7, 1);
+    else box('#b9bfc6', x + w / 2, y + k, 1, 7);
+  }
+}
+
+function crossing(box: Box, x: number, y: number): void {
+  for (let k = 0; k < 24; k += 6) box('#d5d9d6', x + k + 1, y, 3, 11);
+}
+
+function manhole(box: Box, x: number, y: number): void {
+  box('#5b6067', x, y + 1, 8, 6);
+  box('#5b6067', x + 1, y, 6, 8);
+  for (let k = 2; k < 7; k += 2) box('#7f858d', x + 1, y + k, 6, 1);
+}
+
+/** Pale rings of stone around the middle. */
+function square(ctx: Ctx, box: Box, { centre }: Level): void {
+  const [cx, cy] = [centre[0] * TILE + 8, centre[1] * TILE + 8];
+  for (const [r, colour] of [[46, '#8f8a7c'], [44, '#c9bfa6'], [32, '#b8ad93'], [30, '#cfc6ae']] as const) {
+    for (let dy = -r; dy < r; dy++) {
+      const half = Math.round(Math.sqrt(r * r - dy * dy));
+      box(colour, cx - half, cy + dy, half * 2, 1);
+    }
+  }
+  ctx.globalAlpha = 0.4;
+  for (let i = 0; i < 60; i++) {
+    const [a, d] = [speck(i * 3 + 1) * Math.PI * 2, 10 + speck(i * 5 + 2) * 32];
+    box('#8f8a7c', Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d), 3, 1);
+  }
+  ctx.globalAlpha = 1;
+}
+
+/** The walls of the level as rectangles: column, row, width and height. */
+function blocks(level: Level): [number, number, number, number][] {
+  const { cols, rows } = level;
+  const wall = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < cols && r < rows && isWall(level, r * cols + c);
+  const found: [number, number, number, number][] = [];
+  for (let r = 0; r < rows; r++) {
+    for (let c = 0; c < cols; c++) {
+      if (!wall(c, r) || wall(c - 1, r) || wall(c, r - 1)) continue;
+      let [w, h] = [1, 1];
+      while (wall(c + w, r)) w++;
+      while (wall(c, r + h)) h++;
+      found.push([c, r, w, h]);
+    }
+  }
+  return found;
+}
+
+/** A roof seen from above, and the front if it faces the player. Houses at the edge go on outside the picture. */
+function house(ctx: Ctx, box: Box, { cols, rows }: Level, edge: Edge, c: number, r: number, w: number, h: number): void {
+  const left = c * TILE - (c === 0 ? edge.side : 0);
+  const right = (c + w) * TILE + (c + w === cols ? edge.side : 0);
+  const top = r * TILE - (r === 0 ? edge.top : 0);
+  const ends = r + h === rows;
+  const bottom = (r + h) * TILE + (ends ? edge.bottom : 0);
+  const front = ends ? 0 : 13;
+  ctx.globalAlpha = 0.25;
+  box('#1c1730', left, bottom, right - left, 3);
+  if (c + w < cols) box('#1c1730', right, top + 3, 3, bottom - top);
+  ctx.globalAlpha = 1;
+  tiles(box, left, top, right - left, bottom - top - front);
+  box('#c9775a', left, Math.round((top + bottom - front) / 2), right - left, 1);
+  box('#d8cfc0', left, bottom - front - 2, right - left, ends ? 0 : 2);
+  if (ends) box('#d8cfc0', left, top, right - left, 2);
+  if (front) {
+    box([DAY.wall, '#d9b8a0', '#c9d0c0'][(c + r) % 3], left, bottom - front, right - left, front);
+    for (let x = left + 4; x + 7 <= right - 2; x += 12) {
+      box(DAY.k, x, bottom - front + 2, 7, 8);
+      box(DAY.pane, x + 1, bottom - front + 3, 5, 6);
+      box(DAY.frame, x + 3, bottom - front + 3, 1, 6);
+    }
+    box('#8a7a68', left, bottom - 1, right - left, 1);
+  }
+  // Every house keeps something on its roof.
+  if (w > 4) {
+    chimney(box, left + 8, top + 5);
+    tree(box, right - 16, top + 14);
+  } else if (w > 2) chimney(box, c === 0 ? left + 10 : right - 22, top + 3);
+}
diff --git a/src/render.ts b/src/render.ts
--- a/src/render.ts
+++ b/src/render.ts
@@ -1,6 +1,7 @@
 import { COLOURS, LOCAL, OUTFITS, type Colours } from './art';
 import { balcony } from './balcony';
 import { courtyard } from './courtyard';
+import { district } from './district';
 import { AHEAD, CLAP_RADIUS, HATCH, JET, SPECS, TPS, type Buildable, type Facing, type Kind, type Side } from './data';
 import { gate, isWall, type Level } from './levels';
 import type { Item } from './progress';
@@ -18,6 +19,10 @@ export type Name = keyof typeof ALL;
 /** Residents never knew another colour than that of the walls. */
 const RESIDENT: Colours = { ...COLOURS, g: '#b98a68', d: '#7d4f3a', l: '#dcbd9c' };
 
+/** Glowing pigeons, and what they leave behind. */
+const GLOWING: Colours = { ...COLOURS, g: '#8fe05a', d: '#4f9a3a', l: '#d8ffa8', w: '#c4ff7a' };
+const GLOW = '#a8ff5a';
+
 const cache = new Map<string, HTMLCanvasElement>();
 
 /** Drawing hundreds of pigeons pixel by pixel would be slow, so each picture is painted once. */
@@ -78,6 +83,7 @@ function background(level: Level): HTMLCanvasElement {
   ctx.translate(left, top);
   const edge = { top, side: left, bottom: height - top - level.rows * TILE };
   if (level.floor === 'courtyard') courtyard(ctx, level, edge);
+  else if (level.floor === 'district') district(ctx, level, edge);
   else (level.floor === 'roof' ? roof : balcony)(ctx, level.cols * TILE, level.rows * TILE, edge);
   backgrounds.set(level.id, canvas);
   return canvas;
@@ -106,6 +112,14 @@ function item(ctx: Ctx, kind: Exclude<Kind, 'core'>, x: number, y: number, facin
   if (kind === 'hose') nozzle(ctx, x, y, facing);
 }
 
+/** The canister of disinfectant next to a sprinkler. */
+function tank(ctx: Ctx, x: number, y: number): void {
+  ctx.fillStyle = DAY.k;
+  ctx.fillRect(x + 3, y - 7, 5, 8);
+  ctx.fillStyle = GLOW;
+  ctx.fillRect(x + 4, y - 5, 3, 5);
+}
+
 function seatedGuest(ctx: Ctx, x: number, y: number, facing: Facing, look: number): void {
   const clothes = OUTFITS[look % OUTFITS.length];
   if (facing === 1) sprite(ctx, 'guestFront', x, y, false, 1, clothes);
@@ -137,14 +151,15 @@ function jet(tile: number, cols: number, facing: Facing, half: number): [number,
   return [x - half, dy > 0 ? y + 8 : y - long, half * 2, long - 8];
 }
 
-function building(ctx: Ctx, kind: Kind, x: number, y: number, share: number, overrun: boolean, blink: boolean, facing: Facing = 0): void {
+function building(ctx: Ctx, kind: Kind, x: number, y: number, share: number, overrun: boolean, blink: boolean, facing: Facing = 0, glows = false): void {
   if (overrun) {
     ctx.fillStyle = blink ? '#7c3b52' : '#92465f';
     ctx.fillRect(x - 8, y - 15, TILE, TILE);
   }
   if (kind !== 'core') item(ctx, kind, x, y, facing);
-  if (share < 0.7) sprite(ctx, 'droppings', x - 1, y + 1);
-  if (share < 0.35) sprite(ctx, 'droppings', x + 1, y - 6, true);
+  const dirt = glows ? GLOWING : COLOURS;
+  if (share < 0.7 || glows) sprite(ctx, 'droppings', x - 1, y + 1, false, 1, dirt);
+  if (share < 0.35) sprite(ctx, 'droppings', x + 1, y - 6, true, 1, dirt);
 }
 
 /** Places already defended, by level id. Needed to draw the core of the level after. */
@@ -291,6 +306,9 @@ export function draw(ctx: Ctx, { siege, effects, hover, tool, facing, warning, t
   siege.buildings.forEach((b, i) => {
     if (b?.kind === 'strips' && !b.overrun) zone(ctx, (i % cols) + 0.5, Math.floor(i / cols) + 0.5, SPECS.strips.radius, '#bfe8ff', 0.12);
   });
+  siege.buildings.forEach((b, i) => {
+    if (b?.glows) zone(ctx, (i % cols) + 0.5, Math.floor(i / cols) + 0.5, 0.8, GLOW, 0.3 + 0.12 * Math.sin(time * 4));
+  });
   const looks = new Map(siege.guests.filter((g) => g.mood === 'seated').map((g) => [g.chair, g.look]));
 
   siege.buildings.forEach((b, i) => {
@@ -300,7 +318,8 @@ export function draw(ctx: Ctx, { siege, effects, hover, tool, facing, warning, t
     const share = b.hp / SPECS[b.kind].hp;
     if (b.kind === 'core') core(ctx, x - TILE / 2, y - TILE + 1, before);
     if (isNest(b)) nest(ctx, b, x, y);
-    else building(ctx, b.kind, x, y, share, b.overrun, Math.floor(time * 2) % 2 === 1, b.facing);
+    else building(ctx, b.kind, x, y, share, b.overrun, Math.floor(time * 2) % 2 === 1, b.facing, b.glows);
+    if (b.treated) tank(ctx, x, y);
     if (b.seated && looks.has(i)) seatedGuest(ctx, x, y, b.facing, looks.get(i)!);
     if (b.cat?.mood === 'nap' && !b.overrun) sprite(ctx, 'catNap', x, y - 2);
     // Two twigs mean that the next one makes a nest.
@@ -321,10 +340,11 @@ export function draw(ctx: Ctx, { siege, effects, hover, tool, facing, warning, t
     const y = p.y * TILE + 4;
     // Over the street they fly. On the floor they walk, because that is ruder.
     const flies = p.fleeing || p.y > rows || p.y < 0 || p.x < 0 || p.x > cols;
+    if (p.breed === 'glowing') zone(ctx, p.x, p.y, 0.45, GLOW, 0.25);
     const beat = Math.floor((siege.tick + p.ox * 40) / (flies ? 2 : 4)) % 2 === 0;
     // While it soils something it bobs up and down.
     const name = flies ? (beat ? 'flyA' : 'flyB') : beat ? 'walkA' : 'walkB';
-    sprite(ctx, name, x, y + (p.soiling && beat ? 1 : 0), p.left, p.breed === 'fat' ? 2 : 1, p.breed === 'resident' ? RESIDENT : COLOURS);
+    sprite(ctx, name, x, y + (p.soiling && beat ? 1 : 0), p.left, p.breed === 'fat' ? 2 : 1, p.breed === 'resident' ? RESIDENT : p.breed === 'glowing' ? GLOWING : COLOURS);
     if (p.breed === 'builder' && !flies) {
       ctx.fillStyle = pal.b;
       ctx.fillRect(Math.round(x) + (p.left ? -7 : 2), Math.round(y) - 5, 5, 1);
@@ -346,7 +366,11 @@ export function draw(ctx: Ctx, { siege, effects, hover, tool, facing, warning, t
       const y = Math.floor(effect.tile / cols) * TILE - 5 - age * 8;
       number(ctx, `+${effect.amount}`, x, y, '#ffe08a');
     } else if (effect.type === 'water' && age < 0.15) {
-      line(ctx, (effect.tile % cols) * TILE + 8, Math.floor(effect.tile / cols) * TILE + 5, effect.x * TILE, effect.y * TILE, '#bfe8ff');
+      line(ctx, (effect.tile % cols) * TILE + 8, Math.floor(effect.tile / cols) * TILE + 5, effect.x * TILE, effect.y * TILE, siege.buildings[effect.tile]?.treated ? GLOW : '#bfe8ff');
+    } else if (effect.type === 'clean' && age < 0.5) {
+      const [x, y] = [(effect.tile % cols) + 0.5, Math.floor(effect.tile / cols) + 0.5];
+      line(ctx, (effect.from % cols) * TILE + 8, Math.floor(effect.from / cols) * TILE + 5, x * TILE, y * TILE, '#ffffff');
+      range(ctx, x, y, 0.4 + age, '#ffffff');
     } else if (effect.type === 'jet' && age < 0.3) {
       const [left, top, wide, high] = jet(effect.tile, cols, effect.facing, Math.round(JET * TILE));
       for (let k = 0; k < 46; k++) {
````

- [ ] **Step 2: Type check and build**

Run: `npx tsc --noEmit`
Expected: no output

Run: `npm run build`
Expected: one file, `dist/index.html`

- [ ] **Step 3: Commit**

```bash
git add src/district.ts src/render.ts
git commit -m "feat: draw the district, the glow and the disinfectant" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 6: Summary and score

**Files:**
- Modify: `README.md`
- Modify: `src/guests.ts`
- Modify: `src/main.ts`
- Modify: `src/progress.ts`
- Create: `src/score.ts`
- Modify: `src/sim.ts`
- Modify: `src/style.css`
- Modify: `tests/progress.test.ts`
- Create: `tests/score.test.ts`

**Interfaces:**
- Consumes: `cleanliness(s)`
- Produces: `summary(s): Line[]`, `score(s): number`, `POINTS`; `Siege.earned`, `served`, `overruns`, `scrubs`; `Best.score?: number`

- [ ] **Step 1: Write the failing test**

````diff
diff --git a/tests/progress.test.ts b/tests/progress.test.ts
--- a/tests/progress.test.ts
+++ b/tests/progress.test.ts
@@ -68,3 +68,21 @@ it('stays playable if the browser refuses to store anything', () => {
     expect(save(store, {})).toBe(false);
   }
 });
+
+it('keeps the highest score even if the place was cleaner another time', () => {
+  const clean = record({}, won());
+  const rich = won(0.5);
+  rich.earned = 5000;
+  const both = record(clean, rich);
+  expect(both[1].score).toBeGreaterThan(5000);
+  expect(both[1].clean).toBe(clean[1].clean);
+  expect(both[1].place).toEqual(clean[1].place);
+  expect(record(both, won())).toBe(both);
+});
+
+it('adds a score to a save from before there were scores, and refuses a broken one', () => {
+  const old = parse('{"version":1,"best":{"1":{"clean":1,"place":[]}}}')!;
+  expect(old[1].score).toBeUndefined();
+  expect(record(old, won(0.5))[1].score).toBeGreaterThan(0);
+  expect(parse('{"version":1,"best":{"1":{"clean":1,"place":[],"score":"many"}}}')).toBeNull();
+});
diff --git a/tests/score.test.ts b/tests/score.test.ts
new file mode 100644
--- /dev/null
+++ b/tests/score.test.ts
@@ -0,0 +1,34 @@
+import { expect, it } from 'vitest';
+import { LEVELS } from '../src/levels';
+import { score, summary } from '../src/score';
+import { newSiege, place, scrub, sell, step } from '../src/sim';
+
+const value = (s: Parameters<typeof summary>[0], label: string) => summary(s).find((l) => l.label === label)!.value;
+
+it('adds up pigeons, money and cleanliness, and takes points off for everything overrun', () => {
+  const s = newSiege(LEVELS[0], 1);
+  Object.assign(s, { scared: 100, earned: 400 });
+  expect(score(s)).toBe(500 + 400 + 1000);
+  s.overruns = 2;
+  expect(score(s)).toBe(1800);
+  Object.assign(s, { scared: 0, earned: 0, overruns: 99 });
+  expect(score(s)).toBe(0);
+});
+
+it('counts guests, scrubbing and what is overrun, but not money from selling', () => {
+  const s = newSiege(LEVELS[0], 1);
+  s.spawnDebt = -1000;
+  s.money = 1000;
+  place(s, 'chair', 3);
+  place(s, 'owl', 5);
+  sell(s, 5);
+  expect(s.earned).toBe(0);
+  for (let i = 0; i < 200; i++) step(s);
+  expect(s.earned).toBeGreaterThan(0);
+  expect(value(s, 'Guests served')).toBe('1');
+  s.buildings[3]!.hp = 0;
+  step(s);
+  scrub(s, 3);
+  expect(value(s, 'Times something was overrun')).toBe('1');
+  expect(value(s, 'Things scrubbed')).toBe('1');
+});
````

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/progress.test.ts tests/score.test.ts`
Expected: FAIL, 2 new progress tests, and `../src/score` cannot be found

- [ ] **Step 3: Implement**

````diff
diff --git a/README.md b/README.md
--- a/README.md
+++ b/README.md
@@ -2,9 +2,9 @@
 
 A small browser game about a breakfast, its furniture, and the pigeons who disagree. Build, clap and hold out. Win, and the camera zooms out: the place you defended becomes one tile of a larger one.
 
-So far there are three levels: the balcony, the roof terrace and the courtyard.
+So far there are four levels: the balcony, the roof terrace, the courtyard and the district. Each ends with a summary and a score.
 
-Guests sit on clean chairs and pay, twice as much when the chair faces a table. Keys 1 to 9 pick items, C claps, S scrubs, X sells, R or the mouse wheel turns, space pauses.
+Guests sit on clean chairs and pay, twice as much when the chair faces a table. Keys 1 to 9 pick items, C claps, S scrubs, X sells, D disinfects, R or the mouse wheel turns, space pauses.
 
 ## Play
 
diff --git a/src/guests.ts b/src/guests.ts
--- a/src/guests.ts
+++ b/src/guests.ts
@@ -79,6 +79,7 @@ export function moveGuests(s: Siege): void {
     else {
       g.mood = 'seated';
       chair!.seated = true;
+      s.served++;
       chair!.timer = 0;
     }
   }
diff --git a/src/main.ts b/src/main.ts
--- a/src/main.ts
+++ b/src/main.ts
@@ -5,7 +5,8 @@ import { LEVELS, type Level } from './levels';
 import { load, openLevels, record, save, type Progress, type Store } from './progress';
 import { inviting } from './guests';
 import { corePicture, draw, drawZoom, frame, icon, TILE, type Places, type Shown } from './render';
-import { atTable, clap, cleanliness, disinfect, income, isNest, lostCafes, newSiege, nextFlock, payOf, place, scrub, scrubCost, seconds, sell, sellPrice, step, towardsTable, turn, type Building, type Siege } from './sim';
+import { score, summary } from './score';
+import { atTable, clap, disinfect, income, isNest, lostCafes, newSiege, nextFlock, payOf, place, scrub, scrubCost, seconds, sell, sellPrice, step, towardsTable, turn, type Building, type Siege } from './sim';
 import { sharpScale, ZOOM_SECONDS, zoomCamera } from './zoom';
 
 type Action = 'clap' | 'scrub' | 'sell' | 'turn' | 'disinfect';
@@ -129,10 +130,11 @@ function togglePause(): void {
   controls();
 }
 
-function card(title: string, lines: string[], buttons: [label: string, onClick: () => void][]): void {
+function card(title: string, lines: (string | HTMLElement)[], buttons: [label: string, onClick: () => void][]): void {
   const heading = document.createElement('h2');
   heading.textContent = title;
   const texts = lines.map((line) => {
+    if (typeof line !== 'string') return line;
     const p = document.createElement('p');
     p.textContent = line;
     return p;
@@ -187,17 +189,35 @@ function letter(): void {
 
 const percent = (share: number): string => `${Math.floor(share * 100)}%`;
 
+/** The numbers of a finished level. Only a win is scored. */
+function results(won: boolean): HTMLElement {
+  const table = document.createElement('dl');
+  for (const { label, value, points } of summary(siege)) {
+    add(table, 'dt', label);
+    add(table, 'dd', value);
+    if (won) add(table, 'dd', points === undefined ? '' : `${points < 0 ? '−' : '+'}${Math.abs(points)}`);
+  }
+  table.className = won ? 'scored' : '';
+  return table;
+}
+
 function finish(): void {
   phase = 'over';
   const { level } = siege;
   const again: [string, () => void] = [siege.outcome === 'won' ? 'Play it again' : 'Try again', () => open(level)];
-  const left = `${siege.scared} pigeons were persuaded to leave.`;
   if (siege.outcome === 'lost') {
-    card(`${clock()}. ${lostCafes(siege) ? 'All three cafés have' : `${level.core} has`} been lost.`, [left, level.lost], [again]);
+    card(`${clock()}. ${lostCafes(siege) ? 'All three cafés have' : `${level.core} has`} been lost.`, [level.lost, results(false)], [again]);
     return;
   }
+  const before = progress[level.id]?.score;
+  const points = score(siege);
   progress = record(progress, siege);
-  const lines = [`${left} You kept the place ${percent(cleanliness(siege))} clean.`, level.won];
+  const total = document.createElement('p');
+  total.className = 'score';
+  add(total, 'span', 'Score');
+  add(total, 'b', String(points));
+  const best = before === undefined ? 'Your first score here.' : points > before ? `A new best. Before: ${before}.` : `Your best is ${before}.`;
+  const lines = [level.won, results(true), total, best];
   if (!save(store, progress)) lines.push('This browser did not store your progress.');
   const next = LEVELS.find((l) => l.id === level.id + 1);
   if (!next) lines.push('That is as far as the building goes for now.');
@@ -295,7 +315,7 @@ function status(): void {
     ? wait <= WARNING
       ? `${next.size} from the ${next.sides.length === 4 ? 'whole sky' : next.sides.join(' and ')} in ${wait} s`
       : `next flock in ${wait} s`
-    : `hold out ${Math.ceil(level.end - now)} s`;
+    : `hold out ${Math.max(0, Math.ceil(level.end - now))} s`;
   const share = Math.max(0, siege.buildings[siege.core]!.hp) / SPECS.core.hp;
   write('money', String(siege.money));
   write('income', `+${income(siege).toFixed(1)}/s`);
diff --git a/src/progress.ts b/src/progress.ts
--- a/src/progress.ts
+++ b/src/progress.ts
@@ -1,5 +1,6 @@
 import { SPECS, type Facing, type Kind } from './data';
 import { LEVELS, type Level } from './levels';
+import { score } from './score';
 import { cleanliness, type Siege } from './sim';
 
 /** One item of a defended place, kept for its picture: tile, kind, how clean from 0 to 1, and where it faces. Older saves lack the last. */
@@ -7,6 +8,8 @@ export type Item = [tile: number, kind: Kind, clean: number, facing?: Facing];
 export interface Best {
   clean: number;
   place: Item[];
+  /** Highest score, not always from the same game as the cleanest place. Older saves lack it. */
+  score?: number;
 }
 /** Best result per level id. A level without an entry has not been won. */
 export type Progress = Record<number, Best>;
@@ -20,9 +23,10 @@ export const BROKEN_KEY = 'the-pigeon-problem.broken';
 const isShare = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= 1;
 
 function isBest(value: unknown, level: Level): value is Best {
-  const { clean, place } = (value ?? {}) as Partial<Best>;
+  const { clean, place, score } = (value ?? {}) as Partial<Best>;
   return (
     isShare(clean) &&
+    (score === undefined || (Number.isInteger(score) && score >= 0)) &&
     Array.isArray(place) &&
     place.every(
       (item) =>
@@ -81,15 +85,16 @@ export function save(store: Store | null, progress: Progress): boolean {
   }
 }
 
-/** Progress after a win. A worse result than before changes nothing. */
+/** Progress after a win. The cleanest place and the highest score are kept separately. */
 export function record(progress: Progress, s: Siege): Progress {
   const clean = cleanliness(s);
   const before = progress[s.level.id];
-  if (before && before.clean >= clean) return progress;
+  const best = Math.max(score(s), before?.score ?? 0);
+  if (before && before.clean >= clean) return best === before.score ? progress : { ...progress, [s.level.id]: { ...before, score: best } };
   const place = s.buildings.flatMap((b, tile): Item[] =>
     b ? [[tile, b.kind, Math.max(0, b.hp) / SPECS[b.kind].hp, b.facing]] : [],
   );
-  return { ...progress, [s.level.id]: { clean, place } };
+  return { ...progress, [s.level.id]: { clean, place, score: best } };
 }
 
 /** A level is open if it is the first or the one before it has been won. */
diff --git a/src/score.ts b/src/score.ts
new file mode 100644
--- /dev/null
+++ b/src/score.ts
@@ -0,0 +1,28 @@
+import { cleanliness, type Siege } from './sim';
+
+/** Points per pigeon, per coin earned, for a spotless place, and for each time something is overrun. */
+export const POINTS = { pigeon: 5, money: 1, clean: 1000, overrun: -50 };
+
+export interface Line {
+  label: string;
+  value: string;
+  /** Left out if it is only there to be admired. */
+  points?: number;
+}
+
+/** What happened in a level, one line per number. */
+export function summary(s: Siege): Line[] {
+  const clean = Math.floor(cleanliness(s) * 100) / 100;
+  return [
+    { label: 'Pigeons persuaded to leave', value: String(s.scared), points: s.scared * POINTS.pigeon },
+    { label: 'Money earned', value: String(s.earned), points: s.earned * POINTS.money },
+    { label: 'Kept clean', value: `${Math.round(clean * 100)}%`, points: Math.round(clean * POINTS.clean) },
+    // Adding 0 turns -0 into 0.
+    { label: 'Times something was overrun', value: String(s.overruns), points: s.overruns * POINTS.overrun + 0 },
+    { label: 'Guests served', value: String(s.served) },
+    { label: 'Claps', value: String(s.claps) },
+    { label: 'Things scrubbed', value: String(s.scrubs) },
+  ];
+}
+
+export const score = (s: Siege): number => Math.max(0, summary(s).reduce((sum, { points }) => sum + (points ?? 0), 0));
diff --git a/src/sim.ts b/src/sim.ts
--- a/src/sim.ts
+++ b/src/sim.ts
@@ -67,6 +67,11 @@ export interface Siege {
   clapReady: number;
   scared: number;
   claps: number;
+  /** For the summary: money from guests, cafés and the protected tile, guests who sat down, things overrun and things scrubbed. */
+  earned: number;
+  served: number;
+  overruns: number;
+  scrubs: number;
   flocks: { at: number; size: number; sides: Side[] }[];
   effects: Effect[];
   rng: Rng;
@@ -111,6 +116,7 @@ export function newSiege(level: Level, seed: number, cleanliness = 0): Siege {
   return {
     level, core, cafes, corePay: SPECS.core.pay + Math.round(D.CLEAN_BONUS * cleanliness),
     tick: 0, money: level.startMoney, buildings, pigeons: [], guests: [], guestCount: 0, outcome: 'playing', clapReady: 0, scared: 0, claps: 0,
+    earned: 0, served: 0, overruns: 0, scrubs: 0,
     flocks, effects: [], rng, spawnDebt: 0, flow: null,
   };
 }
@@ -195,6 +201,7 @@ export function scrub(s: Siege, tile: number): string | null {
   const cost = scrubCost(b);
   if (s.money < cost) return `Not enough money. Scrubbing this costs ${cost}.`;
   s.money -= cost;
+  s.scrubs++;
   s.buildings[tile] = { ...build(b.kind, b.facing), treated: b.treated };
   s.flow = null;
   return null;
@@ -372,6 +379,7 @@ function work(s: Siege, b: Building, tile: number): void {
     b.timer = 0;
     const amount = payOf(s, tile);
     s.money += amount;
+    s.earned += amount;
     s.effects.push({ type: 'pay', tile, amount });
   }
   if (b.treated) clean(s, b, tile);
@@ -496,6 +504,7 @@ export function step(s: Siege): void {
     if (!b) return;
     if (b.glows && !b.overrun) b.hp -= D.GLOW / TPS;
     if (!b.overrun && b.hp <= 0) {
+      s.overruns++;
       s.flow = null;
       s.effects.push({ type: 'overrun', tile });
       if (b.kind === 'planter') {
diff --git a/src/style.css b/src/style.css
--- a/src/style.css
+++ b/src/style.css
@@ -63,6 +63,12 @@ button:focus-visible { outline: 2px solid #ffffff; outline-offset: 1px; }
 #card:empty { display: none; }
 #card h2 { font-size: 15px; margin: 0 0 8px; }
 #card p + p { margin-top: 6px; }
+#card dl { display: grid; grid-template-columns: 1fr auto; gap: 3px 14px; margin: 10px 0 0; padding: 8px 0; border: solid #b9a985; border-width: 1px 0; }
+#card dl.scored { grid-template-columns: 1fr auto auto; }
+#card dd { margin: 0; text-align: right; font-weight: bold; }
+#card .scored dd + dd { min-width: 48px; color: #6b4a86; }
+#card .score { display: flex; justify-content: space-between; align-items: baseline; }
+#card .score b { font-size: 22px; }
 #card button { margin-top: 8px; width: 100%; text-align: center; background: #e4d8ba; border-color: #2b2b3a; color: #241a42; }
 #card button:first-of-type { margin-top: 12px; background: #ffc75a; }
 @media (max-width: 760px) {
````

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run tests/progress.test.ts tests/score.test.ts`
Expected: PASS, 19 tests

Run: `npx tsc --noEmit`
Expected: no output

- [ ] **Step 5: Commit**

```bash
git add README.md src/guests.ts src/main.ts src/progress.ts src/score.ts src/sim.ts src/style.css tests/progress.test.ts tests/score.test.ts
git commit -m "feat: end every level with a summary and a score" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

- [ ] **Step 6: Run everything and build**

Run: `npm test`
Expected: PASS, 131 tests

Run: `npm run build`
Expected: one file, `dist/index.html`, about 62 kB

- [ ] **Step 7: Try it in headless Chrome**

Without opening a window, store wins for levels 1 to 3 (without a score) in `localStorage` under `the-pigeon-problem`, reload, and check with real clicks and keys:

1. Level 4 opens with its letter. The page reports no errors and requests nothing from the network.
2. D and a click fill a sprinkler. A second click is refused.
3. Winning shows the numbers, the points and the score. A weaker second win leaves the best score alone.
4. Losing all three cafés says so and shows the numbers without points.
5. Winning level 3 zooms out into the district.

- [ ] **Step 8: Hand it to the user**

Give them the command that opens `dist/index.html`. Ask whether glowing things are noticed in time, whether three cafés are too many to watch, and whether the score makes them want to play a level again. Stage C is done when they have played it.
