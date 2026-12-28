# Siege Stage D (The City): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The fifth and last level, the city, with a closing letter; and beforehand a reputation that keeps the economy in check, limits for the strongest defences, and quieter sounds.

**Architecture:** Reputation is one number in the simulation, fed by the moods of paying guests, and it caps how many guests come. Limits are one number per item, multiplied by the number of the level. The city is one table entry plus its scenery; the closing letter reads the stored best scores.

**Tech Stack:** TypeScript 7, Vite 8 with vite-plugin-singlefile, Vitest 5, Canvas 2D, Web Audio. No game engine, no runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-27-siege-design.md`, stage D

All code below was run in a scratch copy before this plan was written: type check and 159 tests passed. The city, its last flock, winning, the last letter and small windows were tried in headless Chrome. With 311 pigeons the game ran at 90 frames per second and needed 1.1 ms of work per frame.

## Global Constraints

- Project folder: `C:\Users\Morris Morrison\projects\the-pigeon-problem`. All paths are relative to it.
- Work on the local branch `siege-city`, cut from `guest-moods`.
- Contains only: reputation, limits, quieter sounds, level 5, the last letter.
- Levels already won stay won, and old saves still load.
- The build is one HTML file that opens with a double-click. No server, account or internet.
- Fixed steps of 1/20 second. The same level, seed and actions always give the same result.
- `data`, `levels`, `rng`, `paths`, `guests`, `moods`, `sim`, `score`, `progress`, `zoom` and `hints` never touch the page, the clock or `Math.random`.
- Pixel art is scaled by whole numbers, except during the camera move and in very narrow windows.
- Game text is in English and completely serious. No pigeon is ever hurt.
- This is the user's gaming PC: do not start dev servers or open windows. `npm test` and `npm run build` are fine.
- Do not create a GitHub repository without the user's OK.

## How to use the diffs

Each `diff` block applies with `git apply` to the state the previous step left behind. Save it to a file outside the project first. Lines without a sign show where the change belongs.

## Rules this plan settles

They are written into the spec together with this plan.

- Every level has a largest number of guests at the same time: 10, 14, 18, 20 and 26. How many of them come depends on the reputation, from 40% to all of them.
- Reputation starts at 60%. Every payment moves it a little towards the mood of the guest who paid. Everyone who leaves in anger costs 5%.
- Cats and radios: as many as the number of the level. Hoses: twice as many. Everything else is only limited by money.
- Payments are silent. Water, the cat, the radio and cooing are much quieter and rarer.
- The city has no cafés and no new rule. It is lost if the district is overrun.
- The last letter shows the best score of every level and their sum. Once all levels are won, it can be read again from the start card.

What this does to the money an attentive player earns when investing half of it and keeping guests and defences apart:

| Level | Before | After |
|---|---|---|
| 2 | about 16,800 | about 6,000 |
| 3 | about 30,200 | about 9,400 |
| 4 | about 56,600 | about 17,700 with room for 24 guests, less with the 20 used now |

---

### Task 1: Reputation, limits and quieter sounds

**Files:**
- Modify: `index.html`
- Modify: `src/data.ts`
- Modify: `src/guests.ts`
- Modify: `src/levels.ts`
- Modify: `src/main.ts`
- Modify: `src/moods.ts`
- Modify: `src/sim.ts`
- Modify: `src/sound.ts`
- Modify: `tests/moods.test.ts`
- Modify: `tests/player.ts`
- Modify: `tests/sim.test.ts`
- Modify: `tests/sound.test.ts`

**Interfaces:**
- Consumes: the code on `guest-moods`
- Produces: `Level.guests: number`, `Siege.fame`, `crowd(s): number`, `recommend(s, joy)`; `Spec.most`, `limit(s, kind)`, `standing(s, kind)`; `soundOf(effect): Sound | null`; `FAME`

- [ ] **Step 0: Branch**

```bash
git switch -c siege-city guest-moods
```

- [ ] **Step 1: Write the failing test**

````diff
diff --git a/tests/moods.test.ts b/tests/moods.test.ts
--- a/tests/moods.test.ts
+++ b/tests/moods.test.ts
@@ -1,7 +1,7 @@
 import { describe, expect, it } from 'vitest';
 import { BOTHER, MOOD, SULK, TPS } from '../src/data';
 import { LEVELS } from '../src/levels';
-import { feeling, noise, satisfaction, sheltered } from '../src/moods';
+import { crowd, feeling, noise, satisfaction, sheltered } from '../src/moods';
 import { clap, newSiege, payOf, place, scrub, step, type Siege } from '../src/sim';
 
 const ROOF = LEVELS[1];
@@ -109,3 +109,27 @@ it('keeps a guest who is seated while the chair is scrubbed', () => {
   expect(scrub(s, chair)).toBeNull();
   expect(payOf(s, chair)).toBeGreaterThan(0);
 });
+
+describe('reputation', () => {
+  it('limits how many guests come, and grows with their mood', () => {
+    const { s } = visit();
+    const before = crowd(s);
+    expect(before).toBeLessThan(ROOF.guests);
+    s.money = 1e5;
+    for (let x = 1; x < 18; x++) for (const y of [1, 11]) place(s, 'chair', at(x, y));
+    run(s, 40);
+    expect(s.guests.length).toBeLessThanOrEqual(crowd(s));
+    expect(crowd(s)).toBeGreaterThan(before);
+    run(s, 120);
+    expect(crowd(s)).toBe(ROOF.guests);
+    expect(s.guests).toHaveLength(ROOF.guests);
+  });
+
+  it('suffers from everyone who leaves in anger', () => {
+    const { s } = visit();
+    const { fame } = s;
+    noise(s, 5.5, 3.5, 5);
+    run(s, 0.3);
+    expect(s.fame).toBeLessThan(fame);
+  });
+});
diff --git a/tests/sim.test.ts b/tests/sim.test.ts
--- a/tests/sim.test.ts
+++ b/tests/sim.test.ts
@@ -120,6 +120,17 @@ describe('siege', () => {
     expect(s.pigeons.map((p) => p.nerve)).toEqual([37, 37, 37, 45]);
   });
 
+  it('allows only so many cats, more in later levels', () => {
+    const s = start(ROOF, 1);
+    s.money = 10000;
+    expect(place(s, 'cat', 1)).toBeNull();
+    expect(place(s, 'cat', 2)).toBeNull();
+    expect(place(s, 'cat', 3)).toMatch(/only 2/);
+    expect(sell(s, 1)).toBeNull();
+    expect(place(s, 'cat', 3)).toBeNull();
+    expect(place(s, 'sprinkler', 4)).toBeNull();
+  });
+
   it('lets the cat scare no more than six pigeons per leap', () => {
     const s = start(ROOF, 1);
     s.spawnDebt = -1000;
diff --git a/tests/sound.test.ts b/tests/sound.test.ts
--- a/tests/sound.test.ts
+++ b/tests/sound.test.ts
@@ -1,8 +1,8 @@
 import { expect, it } from 'vitest';
 import { cooing, soundOf, Speaker } from '../src/sound';
 
-it('gives everything that happens its own sound', () => {
-  expect(soundOf({ type: 'pay', tile: 1, amount: 4 })).toBe('coin');
+it('gives everything that happens its own sound, except for payments', () => {
+  expect(soundOf({ type: 'pay', tile: 1, amount: 4 })).toBeNull();
   expect(soundOf({ type: 'ring', by: 'clap', x: 0, y: 0, radius: 1 })).toBe('clap');
   expect(soundOf({ type: 'ring', by: 'cat', x: 0, y: 0, radius: 1 })).toBe('meow');
   expect(soundOf({ type: 'ring', by: 'radio', x: 0, y: 0, radius: 1 })).toBe('radio');
````

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/moods.test.ts tests/sim.test.ts tests/sound.test.ts`
Expected: FAIL, 4 tests about reputation, limits and sounds

- [ ] **Step 3: Implement**

````diff
diff --git a/index.html b/index.html
--- a/index.html
+++ b/index.html
@@ -8,7 +8,7 @@
   <body>
     <main>
       <header class="panel">
-        <div id="purse"><div><b id="money"></b> <span id="income"></span><small>Money</small></div></div>
+        <div id="purse"><div><b id="money"></b> <span id="income"></span><small id="guests"></small></div></div>
         <div id="day"><div id="line"><i id="passed"></i></div><small id="clock"></small></div>
         <div id="health"><small id="core"></small><div class="meter"><i id="left"></i></div></div>
       </header>
diff --git a/src/data.ts b/src/data.ts
--- a/src/data.ts
+++ b/src/data.ts
@@ -30,9 +30,11 @@ export interface Spec {
   every: number;
   /** How much of their mood guests nearby lose each time it works. */
   noise: number;
+  /** At most this many times the number of the level may stand at once. 0 means as many as there is money for. */
+  most: number;
 }
 
-const plain = { furniture: false, turns: false, pay: 0, radius: 0, hit: 0, every: 0, noise: 0 };
+const plain = { furniture: false, turns: false, pay: 0, radius: 0, hit: 0, every: 0, noise: 0, most: 0 };
 
 export const SPECS: Record<Kind, Spec> = {
   core: { ...plain, name: 'Core', about: '', cost: 0, hp: 200, pay: 4 },
@@ -43,10 +45,10 @@ export const SPECS: Record<Kind, Spec> = {
   strips: { ...plain, name: 'Strips', about: 'Flutter in the wind. Pigeons close by walk at half speed.', cost: 20, hp: 40, radius: 2.5 },
   owl: { ...plain, name: 'Plastic owl', about: 'Stares. Unsettles every pigeon close by, all the time.', cost: 45, hp: 60, radius: 1.9, hit: 3, every: 0.5 },
   sprinkler: { ...plain, name: 'Sprinkler', about: 'Long range, but only one pigeon at a time.', cost: 50, hp: 45, radius: 4, hit: 5, every: 0.5, noise: 0.05 },
-  hose: { ...plain, name: 'Garden hose', about: 'Sprays everyone in a straight line. Turn it towards the crowd.', cost: 80, hp: 50, radius: 5, hit: 8, every: 0.6, turns: true, noise: 0.08 },
+  hose: { ...plain, name: 'Garden hose', about: 'Sprays everyone in a straight line. Turn it towards the crowd.', cost: 80, hp: 50, radius: 5, hit: 8, every: 0.6, turns: true, noise: 0.08, most: 2 },
   planter: { ...plain, name: 'Planter', about: 'Blocks the way, the view and the noise. Pigeons walk around it, and guests behind it have their peace.', cost: 8, hp: 100 },
-  cat: { ...plain, name: 'Cat', about: 'Naps, then leaps into the thickest crowd, scares up to six pigeons there and naps again.', cost: 110, hp: 60, radius: 5, hit: 15, every: 5, noise: 0.1 },
-  radio: { ...plain, name: 'Radio', about: 'Scares a whole crowd at once with the shipping forecast.', cost: 170, hp: 60, radius: 3, hit: 8, every: 2.5, noise: 0.24 },
+  cat: { ...plain, name: 'Cat', about: 'Naps, then leaps into the thickest crowd, scares up to six pigeons there and naps again.', cost: 110, hp: 60, radius: 5, hit: 15, every: 5, noise: 0.1, most: 1 },
+  radio: { ...plain, name: 'Radio', about: 'Scares a whole crowd at once with the shipping forecast.', cost: 170, hp: 60, radius: 3, hit: 8, every: 2.5, noise: 0.24, most: 1 },
 };
 
 /** Pigeons near strips walk this much slower. */
@@ -69,6 +71,8 @@ export const HAPPY = { from: 0.8, pays: 1.5 };
 export const ANNOYED = { below: 0.35, pays: 0.5 };
 /** What costs guests their mood per second, within reach. Noise is part of each item. */
 export const BOTHER = { reach: 2.5, pigeon: 0.05, mostPigeons: 5, dirt: 0.05, mostDirt: 3, noiseReach: 3, clap: 0.12 };
+/** What people say about the place, from 0 to 1. It decides how many of the guests a level could have really come. */
+export const FAME = { start: 0.6, least: 0.4, payment: 0.04, anger: 0.05 };
 /** Seconds a chair stays empty after somebody left it in anger. */
 export const SULK = 15;
 export const GUEST_WALK = 2.5;
diff --git a/src/guests.ts b/src/guests.ts
--- a/src/guests.ts
+++ b/src/guests.ts
@@ -1,4 +1,5 @@
 import { GUEST_FLEE, GUEST_WALK, MOOD, SPECS, TPS, TOO_DIRTY } from './data';
+import { crowd } from './moods';
 import { flowField } from './paths';
 import type { Building, Siege } from './sim';
 
@@ -86,7 +87,7 @@ export function moveGuests(s: Siege): void {
   }
   s.guests = s.guests.filter((g) => g.at > -2);
   // One at a time, so that they do not come through the door as a clump.
-  if (s.tick % (TPS / 2) !== 0) return;
+  if (s.tick % (TPS / 2) !== 0 || s.guests.filter((g) => g.mood !== 'leaving').length >= crowd(s)) return;
   const free = s.buildings.findIndex((b, tile) => inviting(b) && !s.guests.some((g) => g.chair === tile && g.mood !== 'leaving'));
   if (free >= 0) invite(s, free);
 }
diff --git a/src/levels.ts b/src/levels.ts
--- a/src/levels.ts
+++ b/src/levels.ts
@@ -25,6 +25,8 @@ export interface Level {
   centre: [number, number];
   /** Seconds to hold out. One second is one minute on the clock. */
   end: number;
+  /** Guests at the same time if everybody speaks well of the place. */
+  guests: number;
   startMoney: number;
   items: Buildable[];
   /** Where pigeons can come from. */
@@ -57,6 +59,7 @@ export const LEVELS: Level[] = [
     door: [5, 0],
     centre: [5, 2],
     end: 240,
+    guests: 10,
     startMoney: 150,
     items: ['chair', 'table', 'strips', 'owl', 'sprinkler', 'hose'],
     sides: ['south'],
@@ -87,6 +90,7 @@ export const LEVELS: Level[] = [
     door: [9, 0],
     centre: [9, 6],
     end: 360,
+    guests: 14,
     startMoney: 200,
     items: ['chair', 'table', 'strips', 'owl', 'sprinkler', 'hose', 'planter', 'cat'],
     sides: ['north', 'east', 'south', 'west'],
@@ -118,6 +122,7 @@ export const LEVELS: Level[] = [
     door: [5, 0],
     centre: [11, 7],
     end: 420,
+    guests: 18,
     startMoney: 280,
     items: ['chair', 'table', 'strips', 'owl', 'sprinkler', 'hose', 'planter', 'cat', 'radio'],
     sides: ['north', 'east', 'south', 'west'],
@@ -171,6 +176,7 @@ export const LEVELS: Level[] = [
     door: [13, 0],
     centre: [13, 8],
     end: 480,
+    guests: 20,
     startMoney: 400,
     items: ['chair', 'table', 'strips', 'owl', 'sprinkler', 'hose', 'planter', 'cat', 'radio'],
     sides: ['north', 'east', 'south', 'west'],
diff --git a/src/main.ts b/src/main.ts
--- a/src/main.ts
+++ b/src/main.ts
@@ -5,9 +5,9 @@ import { LEVELS, type Level } from './levels';
 import { load, openLevels, record, save, type Progress, type Store } from './progress';
 import { inviting } from './guests';
 import { corePicture, draw, drawZoom, frame, icon, TILE, type Places, type Shown } from './render';
-import { feeling } from './moods';
+import { crowd, feeling } from './moods';
 import { score, summary } from './score';
-import { atTable, clap, disinfect, income, isNest, lostCafes, newSiege, nextFlock, payOf, place, scrub, scrubCost, seconds, sell, sellPrice, step, towardsTable, turn, type Building, type Siege } from './sim';
+import { atTable, clap, disinfect, income, isNest, limit, lostCafes, newSiege, nextFlock, payOf, place, scrub, scrubCost, seconds, sell, sellPrice, standing, step, towardsTable, turn, type Building, type Siege } from './sim';
 import { cooing, soundOf, Speaker } from './sound';
 import { sharpScale, ZOOM_SECONDS, zoomCamera } from './zoom';
 
@@ -285,6 +285,7 @@ function describe(id: Tool): { title: string; about: string; rows: Row[]; tip: s
   if (pay) rows.push(['Pays', `${pay} every ${PAY_EVERY} s`], ['At a table', `${pay * AT_TABLE} every ${PAY_EVERY} s`]);
   if (radius) rows.push(['Reach', `${radius} tiles`]);
   if (hit) rows.push(['Works', `every ${every} s`]);
+  if (limit(siege, id) < Infinity) rows.push(['Allowed here', `${standing(siege, id)} of ${limit(siege, id)}`]);
   if (noise) rows.push(['Annoys guests', `within ${BOTHER.noiseReach} tiles`]);
   return { title: name, about, rows, tip: turns ? 'R or the mouse wheel turns it.' : '' };
 }
@@ -303,7 +304,7 @@ function inspect(b: Building, tile: number): ReturnType<typeof describe> {
   if (b.glows) rows.push(['Glows', 'gets dirtier by itself']);
   if (share < 1) rows.push(['Scrubbing costs', String(scrubCost(b))]);
   if (b.kind === 'chair') {
-    rows.push(['Guest', b.seated ? 'seated' : inviting(b) ? 'on the way' : b.sulk > 0 ? 'left in anger' : 'refuses to sit here']);
+    rows.push(['Guest', b.seated ? 'seated' : inviting(b) ? (siege.guests.some((g) => g.chair === tile && g.mood === 'coming') ? 'on the way' : 'nobody left to come') : b.sulk > 0 ? 'left in anger' : 'refuses to sit here']);
     if (b.seated) rows.push(['Mood', `${feeling(b.joy)}, ${percent(b.joy)}`]);
     if (b.seated && b.bother) rows.push(['Bothered by', b.bother]);
     if (b.seated) rows.push(['Pays', `${payOf(siege, tile)} every ${PAY_EVERY} s`]);
@@ -347,6 +348,7 @@ function status(): void {
   const share = Math.max(0, siege.buildings[siege.core]!.hp) / SPECS.core.hp;
   write('money', String(siege.money));
   write('income', `+${income(siege).toFixed(1)}/s`);
+  write('guests', `${siege.guests.filter((g) => g.mood !== 'leaving').length} of ${crowd(siege)} guests`);
   write('clock', `${level.name} · ${clock()} · ${flock}`);
   const open = siege.cafes.filter((tile) => !siege.buildings[tile]!.overrun).length;
   write('core', `${level.core} ${Math.ceil(share * 100)}%${siege.cafes.length ? ` · ${open} of ${siege.cafes.length} cafés` : ''}`);
@@ -360,7 +362,7 @@ function status(): void {
   write('message', phase === 'running' ? message || (paused ? 'Paused. You can still build.' : hint(siege) || news) : 'Building management wishes you a pleasant stay.');
   for (const el of find('tools').querySelectorAll<HTMLElement>('.slot')) {
     const id = el.dataset.tool as Tool;
-    el.classList.toggle('poor', siege.money < priceOf(id));
+    el.classList.toggle('poor', siege.money < priceOf(id) || (!isAction(id) && standing(siege, id) >= limit(siege, id)));
     if (id !== 'clap') continue;
     const left = (siege.clapReady - siege.tick) / TPS;
     const text = left > 0 ? `${Math.min(CLAP_EVERY, left).toFixed(1)} s` : 'ready';
@@ -501,7 +503,10 @@ function loop(time: number): void {
     }
     if (nextFlock(siege) !== next) speaker.play('flock');
     if (Math.random() < cooing(siege.pigeons.length) * elapsed) speaker.play('coo');
-    for (const effect of siege.effects) speaker.play(soundOf(effect));
+    for (const effect of siege.effects) {
+      const sound = soundOf(effect);
+      if (sound) speaker.play(sound);
+    }
     effects.push(...siege.effects.splice(0).map((effect) => ({ effect, age: 0 })));
     for (const shown of effects) shown.age += elapsed;
     effects = effects.filter((shown) => shown.age < 1.2);
diff --git a/src/moods.ts b/src/moods.ts
--- a/src/moods.ts
+++ b/src/moods.ts
@@ -1,4 +1,4 @@
-import { ANNOYED, BOTHER, HAPPY, MOOD, SULK, TPS } from './data';
+import { ANNOYED, BOTHER, FAME, HAPPY, MOOD, SULK, TPS } from './data';
 import { isWall } from './levels';
 import type { Siege } from './sim';
 
@@ -63,8 +63,19 @@ export function feel(s: Siege): void {
     if (b.joy > 0) return;
     b.joy = 0;
     b.sulk = SULK * TPS;
+    s.fame = Math.max(0, s.fame - FAME.anger);
   });
 }
 
+/** How many guests want to be here at the same time. */
+export const crowd = (s: Siege): number => Math.round(s.level.guests * (FAME.least + (1 - FAME.least) * s.fame));
+
+/** A guest pays, and tells others how it was. */
+export function recommend(s: Siege, joy: number): void {
+  s.joys += joy;
+  s.visits++;
+  s.fame += (joy - s.fame) * FAME.payment;
+}
+
 /** Average mood over all payments so far, from 0 to 1. */
 export const satisfaction = (s: Siege): number => (s.visits ? s.joys / s.visits : 0);
diff --git a/src/sim.ts b/src/sim.ts
--- a/src/sim.ts
+++ b/src/sim.ts
@@ -2,7 +2,7 @@ import { createRng, type Rng } from './rng';
 import * as D from './data';
 import { AHEAD, BIRDS, SPECS, TPS, type Breed, type Buildable, type Facing, type Kind, type Side } from './data';
 import { moveGuests, type Guest } from './guests';
-import { feel, generosity, noise, type Bother } from './moods';
+import { feel, generosity, noise, recommend, type Bother } from './moods';
 import { gate, isWall, type Level } from './levels';
 import { flowField } from './paths';
 
@@ -79,6 +79,8 @@ export interface Siege {
   overruns: number;
   scrubs: number;
   /** Moods of all paying guests added up, and how often one paid. */
+  /** What people say about the place, from 0 to 1. */
+  fame: number;
   joys: number;
   visits: number;
   /** What was loud since guests were asked last. */
@@ -127,7 +129,7 @@ export function newSiege(level: Level, seed: number, cleanliness = 0): Siege {
   return {
     level, core, cafes, corePay: SPECS.core.pay + Math.round(D.CLEAN_BONUS * cleanliness),
     tick: 0, money: level.startMoney, buildings, pigeons: [], guests: [], guestCount: 0, outcome: 'playing', clapReady: 0, scared: 0, claps: 0,
-    earned: 0, served: 0, overruns: 0, scrubs: 0, joys: 0, visits: 0, noises: [],
+    earned: 0, served: 0, overruns: 0, scrubs: 0, fame: D.FAME.start, joys: 0, visits: 0, noises: [],
     flocks, effects: [], rng, spawnDebt: 0, flow: null,
   };
 }
@@ -176,10 +178,15 @@ export function cleanliness(s: Siege): number {
 
 export const nextFlock = (s: Siege): Siege['flocks'][number] | undefined => s.flocks.find((f) => f.at > seconds(s));
 
+/** How many of a kind may stand at once. */
+export const limit = (s: Siege, kind: Kind): number => SPECS[kind].most * s.level.id || Infinity;
+export const standing = (s: Siege, kind: Kind): number => s.buildings.filter((b) => b?.kind === kind).length;
+
 /** Each returns null if it worked, otherwise the reason it did not. Without a facing, chairs turn towards a table. */
 export function place(s: Siege, kind: Buildable, tile: number, facing?: Facing): string | null {
   if (isWall(s.level, tile)) return 'That is a wall.';
   if (s.buildings[tile]) return 'Something is already there.';
+  if (standing(s, kind) >= limit(s, kind)) return `Building management allows only ${limit(s, kind)} of these here.`;
   if (s.money < SPECS[kind].cost) return `Not enough money. ${SPECS[kind].name} costs ${SPECS[kind].cost}.`;
   s.money -= SPECS[kind].cost;
   s.buildings[tile] = build(kind, facing ?? (kind === 'chair' ? towardsTable(s, tile) : undefined));
@@ -393,10 +400,7 @@ function work(s: Siege, b: Building, tile: number): void {
     const amount = payOf(s, tile);
     s.money += amount;
     s.earned += amount;
-    if (b.seated) {
-      s.joys += b.joy;
-      s.visits++;
-    }
+    if (b.seated) recommend(s, b.joy);
     s.effects.push({ type: 'pay', tile, amount });
   }
   if (b.treated) clean(s, b, tile);
diff --git a/src/sound.ts b/src/sound.ts
--- a/src/sound.ts
+++ b/src/sound.ts
@@ -1,23 +1,23 @@
 import type { Effect } from './sim';
 
 export type Sound =
-  | 'coo' | 'flock' | 'clap' | 'water' | 'jet' | 'coin' | 'clean' | 'meow' | 'radio' | 'overrun'
+  | 'coo' | 'flock' | 'clap' | 'water' | 'jet' | 'clean' | 'meow' | 'radio' | 'overrun'
   | 'build' | 'scrub' | 'sell' | 'turn' | 'refuse' | 'won' | 'lost';
 
-/** Which sound something that happened makes. */
-export function soundOf(effect: Effect): Sound {
+/** Which sound something that happened makes. Guests pay all the time, so that stays silent. */
+export function soundOf(effect: Effect): Sound | null {
   switch (effect.type) {
-    case 'pay': return 'coin';
+    case 'pay': return null;
     case 'ring': return ({ clap: 'clap', cat: 'meow', radio: 'radio' } as const)[effect.by];
     default: return effect.type;
   }
 }
 
 /** Seconds before the same sound may be heard again. Forty sprinklers would otherwise be one long hiss. */
-const GAP: Partial<Record<Sound, number>> = { coin: 0.35, water: 0.12, jet: 0.4, meow: 0.9, radio: 1.2, overrun: 0.3, coo: 0.25, clean: 0.3, scrub: 0.12 };
+const GAP: Partial<Record<Sound, number>> = { water: 0.7, jet: 1.5, meow: 2.5, radio: 4, overrun: 0.6, coo: 1.2, clean: 1, scrub: 0.12 };
 
 /** How often a pigeon is heard, per second. */
-export const cooing = (pigeons: number): number => (pigeons === 0 ? 0 : Math.min(1.6, 0.15 + pigeons / 50));
+export const cooing = (pigeons: number): number => (pigeons === 0 ? 0 : Math.min(0.4, 0.06 + pigeons / 250));
 
 /** A tone that slides through the given pitches and fades out. */
 function tone(ctx: BaseAudioContext, out: AudioNode, at: number, pitches: number[], length: number, volume: number, type: OscillatorType = 'sine', wobble = 0): void {
@@ -75,8 +75,8 @@ export function make(ctx: BaseAudioContext, out: AudioNode, sound: Sound, t: num
   const vary = 0.9 + Math.random() * 0.2;
   switch (sound) {
     case 'coo':
-      tone(ctx, out, t, [330 * vary, 390 * vary], 0.22, 0.14, 'sine', 24);
-      tone(ctx, out, t + 0.24, [400 * vary, 450 * vary, 360 * vary], 0.5, 0.2, 'sine', 24);
+      tone(ctx, out, t, [330 * vary, 390 * vary], 0.22, 0.07, 'sine', 24);
+      tone(ctx, out, t + 0.24, [400 * vary, 450 * vary, 360 * vary], 0.5, 0.1, 'sine', 24);
       break;
     case 'flock':
       for (let k = 0; k < 9; k++) rush(ctx, out, t + k * 0.09, 700 + k * 40, 0.08, 0.35, 0.8);
@@ -87,21 +87,17 @@ export function make(ctx: BaseAudioContext, out: AudioNode, sound: Sound, t: num
       rush(ctx, out, t, 1500 * vary, 0.03, 0.8);
       rush(ctx, out, t + 0.02, 1100 * vary, 0.13, 1.1);
       break;
-    case 'water': rush(ctx, out, t, 4200 * vary, 0.09, 0.12, 0.7); break;
-    case 'jet': rush(ctx, out, t, 1800 * vary, 0.35, 0.3, 0.5); break;
-    case 'coin':
-      tone(ctx, out, t, [988, 988], 0.07, 0.05, 'triangle');
-      tone(ctx, out, t + 0.06, [1319, 1319], 0.2, 0.05, 'triangle');
-      break;
+    case 'water': rush(ctx, out, t, 2600 * vary, 0.12, 0.04, 0.7); break;
+    case 'jet': rush(ctx, out, t, 1300 * vary, 0.35, 0.1, 0.5); break;
     case 'clean':
       for (let k = 0; k < 4; k++) tone(ctx, out, t + k * 0.06, [600 + k * 160, 900 + k * 160], 0.07, 0.08);
       break;
-    case 'meow': tone(ctx, out, t, [520 * vary, 840 * vary, 760 * vary, 430 * vary], 0.45, 0.1, 'sawtooth'); break;
+    case 'meow': tone(ctx, out, t, [520 * vary, 840 * vary, 760 * vary, 430 * vary], 0.4, 0.06, 'triangle'); break;
     case 'radio':
-      rush(ctx, out, t, 1400, 0.5, 0.2, 3);
-      for (let k = 0; k < 4; k++) tone(ctx, out, t + k * 0.11, [190 + (k % 2) * 60, 170 + (k % 3) * 40], 0.1, 0.1, 'square');
+      rush(ctx, out, t, 1400, 0.5, 0.07, 3);
+      for (let k = 0; k < 4; k++) tone(ctx, out, t + k * 0.11, [190 + (k % 2) * 60, 170 + (k % 3) * 40], 0.1, 0.04, 'triangle');
       break;
-    case 'overrun': tone(ctx, out, t, [330, 110], 0.5, 0.22, 'triangle'); break;
+    case 'overrun': tone(ctx, out, t, [330, 110], 0.5, 0.12, 'triangle'); break;
     case 'build':
       tone(ctx, out, t, [220, 130], 0.1, 0.35, 'triangle');
       rush(ctx, out, t, 900, 0.05, 0.3);
diff --git a/tests/player.ts b/tests/player.ts
--- a/tests/player.ts
+++ b/tests/player.ts
@@ -1,7 +1,7 @@
 import { SPECS, TPS, type Buildable, type Facing } from '../src/data';
 import { isWall, type Level } from '../src/levels';
 import { createRng } from '../src/rng';
-import { ahead, clap, disinfect, newSiege, nextFlock, place, scrub, scrubCost, seconds, step, type Siege } from '../src/sim';
+import { ahead, clap, disinfect, limit, newSiege, nextFlock, place, scrub, scrubCost, seconds, standing, step, type Siege } from '../src/sim';
 
 export interface Style {
   /** Share of all spending that goes into furniture. */
@@ -111,6 +111,7 @@ export function playAs({ pace, miss, chairs, most }: Person, level: Level, seed:
       if (wish) return;
     }
     if (s.buildings.filter((b) => b && defences.includes(b.kind as Buildable)).length >= most) return;
+    while (standing(s, defences[0]) >= limit(s, defences[0])) defences.push(defences.shift()!);
     const kind = defences[0];
     const tile = any(s.buildings.map((_, t) => t).filter((t) => ground.free(t) && ground.away(t) >= 1.5 && ground.away(t) <= 4));
     if (tile === undefined || place(s, kind, tile, ground.outwards(tile)) !== null) return;
@@ -148,6 +149,7 @@ export function play(level: Level, seed: number, style: Style, until = Infinity)
       else if (ground.glowing() >= 0) scrub(s, ground.glowing());
       const sprinkler = ground.upgrade(3);
       if (sprinkler !== undefined && style.builds !== false) disinfect(s, sprinkler);
+      while (standing(s, defences[wish % defences.length]) >= limit(s, defences[wish % defences.length])) wish++;
       const nice = spentNice < style.furniture * (spentAll + 1);
       if (style.builds !== false && nice) {
         const next = ground.furniture(3, nearest);
````

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run tests/moods.test.ts tests/sim.test.ts tests/sound.test.ts`
Expected: PASS, 50 tests

Run: `npx tsc --noEmit`
Expected: no output

- [ ] **Step 5: Commit**

```bash
git add index.html src/data.ts src/guests.ts src/levels.ts src/main.ts src/moods.ts src/sim.ts src/sound.ts tests/moods.test.ts tests/player.ts tests/sim.test.ts tests/sound.test.ts
git commit -m "feat: let the reputation decide how many guests come, limit cats, hoses and radios, and quiet the sounds" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 2: The city

**Files:**
- Modify: `src/levels.ts`
- Create: `tests/balance-city.test.ts`
- Modify: `tests/balance.ts`
- Modify: `tests/player.ts`

**Interfaces:**
- Consumes: `Level.guests`, `limit`
- Produces: `LEVELS[4]`, floor `'city'`, `EXPERIENCED`, `Person.ring`, `Person.cosy`, `balance(level, { ..., apart? })`

Until task 3 the level has the balcony's floor.

- [ ] **Step 1: Add the level and the person who has learned from the earlier ones**

````diff
diff --git a/src/levels.ts b/src/levels.ts
--- a/src/levels.ts
+++ b/src/levels.ts
@@ -40,7 +40,7 @@ export interface Level {
   disinfectant?: boolean;
   /** Announcements: from this second on, for NOTICE seconds. */
   notices?: { at: number; text: string }[];
-  floor: 'balcony' | 'roof' | 'courtyard' | 'district';
+  floor: 'balcony' | 'roof' | 'courtyard' | 'district' | 'city';
   /** One text per row, # is a wall. Pigeons enter through the gaps at the edge. Without it there are no walls. */
   walls?: string[];
   intro: string[];
@@ -227,6 +227,71 @@ export const LEVELS: Level[] = [
     won: 'The district is yours. Building management has asked whether you also do cities.',
     lost: 'Building management has moved to another district.',
   },
+  {
+    id: 5,
+    name: 'The city',
+    core: 'District',
+    cols: 31,
+    rows: 19,
+    margin: { top: 1, side: 1, bottom: 1 },
+    door: [15, 0],
+    centre: [15, 9],
+    end: 600,
+    guests: 26,
+    startMoney: 600,
+    items: ['chair', 'table', 'strips', 'owl', 'sprinkler', 'hose', 'planter', 'cat', 'radio'],
+    disinfectant: true,
+    sides: ['north', 'east', 'south', 'west'],
+    trickle: [0.2, 0.25],
+    special: [
+      { breed: 'fat', from: 30, share: 0.1 },
+      { breed: 'builder', from: 60, share: 0.2 },
+      { breed: 'glowing', from: 90, share: 0.2 },
+    ],
+    notices: [
+      { at: 30, text: 'Building management has noticed the glow again. It is expected here in about a minute.' },
+      { at: 500, text: 'Building management has counted the last flock twice. Both times it lost count.' },
+    ],
+    flocks: [
+      { at: 60, size: 10, sides: 2 },
+      { at: 120, size: 18, sides: 2 },
+      { at: 180, size: 30, sides: 2 },
+      { at: 240, size: 45, sides: 4 },
+      { at: 300, size: 60, sides: 4 },
+      { at: 360, size: 80, sides: 4 },
+      { at: 420, size: 105, sides: 4 },
+      { at: 480, size: 135, sides: 4 },
+      { at: 540, size: 300, sides: 4 },
+    ],
+    floor: 'city',
+    walls: [
+      '###...###..###...###..###...###',
+      '###...###..###...###..###...###',
+      '...............................',
+      '...............................',
+      '###...###.............###...###',
+      '###...###.............###...###',
+      '...............................',
+      '...............................',
+      '...............................',
+      '...............................',
+      '...............................',
+      '...............................',
+      '...............................',
+      '###...###.............###...###',
+      '###...###.............###...###',
+      '...............................',
+      '...............................',
+      '###...###..###...###..###...###',
+      '###...###..###...###..###...###',
+    ],
+    intro: [
+      'The district is now one address in the city. Defend it until 18:00. After that, building management will consider the matter closed.',
+      'There is nothing new. There is only everything, from all sides at once.',
+    ],
+    won: 'The city is yours. Below are the figures. A letter is waiting as well.',
+    lost: 'Building management has left the city. The pigeons have kept the letterhead.',
+  },
 ];
 
 const EDGE: Record<Side, (level: Level, i: number) => number> = {
diff --git a/tests/balance-city.test.ts b/tests/balance-city.test.ts
new file mode 100644
--- /dev/null
+++ b/tests/balance-city.test.ts
@@ -0,0 +1,6 @@
+import { LEVELS } from '../src/levels';
+import { balance } from './balance';
+import { EXPERIENCED } from './player';
+
+// Whoever gets this far knows that guests and defences do not belong together.
+balance(LEVELS[4], { person: EXPERIENCED, people: 9, oneSided: 0, idle: 30, furniture: 0.35, apart: 4.5 });
diff --git a/tests/balance.ts b/tests/balance.ts
--- a/tests/balance.ts
+++ b/tests/balance.ts
@@ -11,14 +11,14 @@ const GAMES = 12;
  * person who balances. Nothing is carried over from earlier levels.
  * Each level has its own test file, so that they run at the same time.
  */
-export function balance(level: Level, { person, people, oneSided, idle, furniture = 0.65 }: { person: Person; people: number; oneSided: number; idle: number; furniture?: number }): void {
+export function balance(level: Level, { person, people, oneSided, idle, furniture = 0.65, apart }: { person: Person; people: number; oneSided: number; idle: number; furniture?: number; apart?: number }): void {
   const games = (style: Style) => Array.from({ length: GAMES }, (_, i) => play(level, i + 1, style));
   const wins = (style: Style): number => games(style).filter((s) => s.outcome === 'won').length;
 
   describe(level.name, { timeout: 60000 }, () => {
     it('is usually won by investing in furniture and defending it', () => {
-      expect(wins({ furniture: 0.5, claps: true })).toBeGreaterThanOrEqual(9);
-      expect(wins({ furniture, claps: true })).toBeGreaterThanOrEqual(9);
+      expect(wins({ furniture: 0.5, claps: true, apart })).toBeGreaterThanOrEqual(9);
+      expect(wins({ furniture, claps: true, apart })).toBeGreaterThanOrEqual(9);
     });
 
     it('pays off to keep guests and defences apart', () => {
diff --git a/tests/player.ts b/tests/player.ts
--- a/tests/player.ts
+++ b/tests/player.ts
@@ -22,12 +22,18 @@ export interface Person {
   chairs: number;
   /** Nobody looks after more defences than this. */
   most: number;
+  /** Closest and furthest defence from what must not fall, in tiles. */
+  ring: [number, number];
+  /** Furthest table from the middle. */
+  cosy: number;
 }
 
 /** Reads every hint first and is still looking for the right button. */
-export const BEGINNER: Person = { pace: 3, miss: 1, chairs: 2, most: 30 };
+export const BEGINNER: Person = { pace: 3, miss: 1, chairs: 2, most: 30, ring: [1.5, 4], cosy: 3.5 };
 /** Knows the buttons, but has two eyes and one mouse. */
-export const ORDINARY: Person = { pace: 1.5, miss: 0.6, chairs: 3, most: 30 };
+export const ORDINARY: Person = { pace: 1.5, miss: 0.6, chairs: 3, most: 30, ring: [1.5, 4], cosy: 3.5 };
+/** As quick as the ordinary one, but has learned to keep guests and defences apart. */
+export const EXPERIENCED: Person = { ...ORDINARY, most: 40, ring: [4, 6.5], cosy: 2.5 };
 
 const DIR = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] } as const;
 const FACINGS: Facing[] = [0, 1, 2, 3];
@@ -77,7 +83,7 @@ class Ground {
 }
 
 /** Plays like a person: slowly, one thing at a time, with a rough idea of where things go. */
-export function playAs({ pace, miss, chairs, most }: Person, level: Level, seed: number): Siege {
+export function playAs({ pace, miss, chairs, most, ring, cosy }: Person, level: Level, seed: number): Siege {
   const s = newSiege(level, seed);
   const ground = new Ground(s);
   const rng = createRng(seed + 1000);
@@ -105,7 +111,7 @@ export function playAs({ pace, miss, chairs, most }: Person, level: Level, seed:
     }
     // A table with two chairs first, then as much for defences as for furniture.
     if (nice < 100 || nice <= defended) {
-      const wish = ground.furniture(chairs, any, 3.5);
+      const wish = ground.furniture(chairs, any, cosy);
       if (wish && place(s, ...wish) === null) nice += SPECS[wish[0]].cost;
       // Once the middle is full of furniture, the rest of the money goes into defences.
       if (wish) return;
@@ -113,7 +119,7 @@ export function playAs({ pace, miss, chairs, most }: Person, level: Level, seed:
     if (s.buildings.filter((b) => b && defences.includes(b.kind as Buildable)).length >= most) return;
     while (standing(s, defences[0]) >= limit(s, defences[0])) defences.push(defences.shift()!);
     const kind = defences[0];
-    const tile = any(s.buildings.map((_, t) => t).filter((t) => ground.free(t) && ground.away(t) >= 1.5 && ground.away(t) <= 4));
+    const tile = any(s.buildings.map((_, t) => t).filter((t) => ground.free(t) && ground.away(t) >= ring[0] && ground.away(t) <= ring[1]));
     if (tile === undefined || place(s, kind, tile, ground.outwards(tile)) !== null) return;
     defended += SPECS[kind].cost;
     defences.push(defences.shift()!);
````

- [ ] **Step 2: Run it**

Run: `npx vitest run tests/levels.test.ts tests/balance-city.test.ts`
Expected: PASS, 16 tests, in about a minute

If it fails after a change in `src/levels.ts`, tune the flock sizes there, not the test. When this plan was written, the experienced person won 12 of 12 games, and 3 of 6 with 30 instead of 40 defences. Every lost game ended with the last flock.

- [ ] **Step 3: Commit**

```bash
git add src/levels.ts tests/balance-city.test.ts tests/balance.ts tests/player.ts
git commit -m "feat: add the city" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

---

### Task 3: Draw the city, and the last letter

**Files:**
- Modify: `README.md`
- Create: `src/city.ts`
- Modify: `src/district.ts`
- Modify: `src/main.ts`
- Modify: `src/progress.ts`
- Modify: `src/render.ts`
- Create: `tests/balance-city-investing.test.ts`
- Modify: `tests/balance-city.test.ts`
- Modify: `tests/balance.ts`
- Modify: `tests/progress.test.ts`

**Interfaces:**
- Consumes: `LEVELS[4]`, `Best.score`; `blocks`, `road`, `pavement`, `crossing` from `src/district.ts`, now exported
- Produces: `city(ctx, level, edge)`, `tally(progress)`, `finished(progress): boolean`

The balance of the city moves into two files that run at the same time.

- [ ] **Step 1: Write the failing test**

````diff
diff --git a/tests/balance-city-investing.test.ts b/tests/balance-city-investing.test.ts
new file mode 100644
--- /dev/null
+++ b/tests/balance-city-investing.test.ts
@@ -0,0 +1,7 @@
+import { LEVELS } from '../src/levels';
+import { balance } from './balance';
+import { EXPERIENCED } from './player';
+
+// Whoever gets this far knows that guests and defences do not belong together.
+// The longest level by far, so its checks are shared between two files that run at the same time.
+balance(LEVELS[4], { person: EXPERIENCED, people: 9, oneSided: 0, idle: 30, furniture: 0.35, apart: 4.5, part: 'investing' });
diff --git a/tests/balance-city.test.ts b/tests/balance-city.test.ts
--- a/tests/balance-city.test.ts
+++ b/tests/balance-city.test.ts
@@ -3,4 +3,5 @@ import { balance } from './balance';
 import { EXPERIENCED } from './player';
 
 // Whoever gets this far knows that guests and defences do not belong together.
-balance(LEVELS[4], { person: EXPERIENCED, people: 9, oneSided: 0, idle: 30, furniture: 0.35, apart: 4.5 });
+// The longest level by far, so its checks are shared between two files that run at the same time.
+balance(LEVELS[4], { person: EXPERIENCED, people: 9, oneSided: 0, idle: 30, furniture: 0.35, apart: 4.5, part: 'rest' });
diff --git a/tests/progress.test.ts b/tests/progress.test.ts
--- a/tests/progress.test.ts
+++ b/tests/progress.test.ts
@@ -1,6 +1,6 @@
 import { expect, it } from 'vitest';
 import { LEVELS } from '../src/levels';
-import { BROKEN_KEY, KEY, load, openLevels, parse, record, save, type Store } from '../src/progress';
+import { BROKEN_KEY, finished, KEY, load, openLevels, parse, record, save, tally, type Store } from '../src/progress';
 import { newSiege, place } from '../src/sim';
 
 const memory = (start: Record<string, string> = {}): Store & { data: Record<string, string> } => {
@@ -86,3 +86,12 @@ it('adds a score to a save from before there were scores, and refuses a broken o
   expect(record(old, won(0.5))[1].score).toBeGreaterThan(0);
   expect(parse('{"version":1,"best":{"1":{"clean":1,"place":[],"score":"many"}}}')).toBeNull();
 });
+
+it('adds up the best scores for the last letter', () => {
+  const place: [] = [];
+  const progress = { 1: { clean: 1, place, score: 3000 }, 2: { clean: 1, place }, 3: { clean: 1, place, score: 500 } };
+  expect(tally(progress).total).toBe(3500);
+  expect(tally(progress).levels[1]).toEqual({ name: LEVELS[1].name, score: undefined });
+  expect(finished(progress)).toBe(false);
+  expect(finished(Object.fromEntries(LEVELS.map((l) => [l.id, { clean: 1, place }])))).toBe(true);
+});
````

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/progress.test.ts`
Expected: FAIL, the new progress test, because `tally` does not exist

- [ ] **Step 3: Implement**

````diff
diff --git a/README.md b/README.md
--- a/README.md
+++ b/README.md
@@ -2,7 +2,7 @@
 
 A small browser game about a breakfast, its furniture, and the pigeons who disagree. Build, clap and hold out. Win, and the camera zooms out: the place you defended becomes one tile of a larger one.
 
-So far there are four levels: the balcony, the roof terrace, the courtyard and the district. Each ends with a summary and a score.
+There are five levels: the balcony, the roof terrace, the courtyard, the district and the city. Each ends with a summary and a score.
 
 Guests sit on clean chairs and pay, twice as much when the chair faces a table. Pigeons and noisy defences close by spoil their mood, peace and quiet makes them generous. Keys 1 to 9 pick items, C claps, S scrubs, X sells, D disinfects, R or the mouse wheel turns, space pauses, M turns the sound off and on.
 
diff --git a/src/city.ts b/src/city.ts
new file mode 100644
--- /dev/null
+++ b/src/city.ts
@@ -0,0 +1,80 @@
+import { blocks, crossing, pavement, road } from './district';
+import type { Level } from './levels';
+import { brush, speck, TILE, tree, type Box, type Ctx, type Edge } from './scenery';
+import { DAY } from './sprites';
+
+/** Towers of the city: front, its shaded lines, and the roof. */
+const TOWERS = [['#8d97a8', '#7a8496', '#a9b2c0'], ['#b59a86', '#a08672', '#cbb5a4'], ['#7f8f8c', '#6d7d7a', '#9dacaa'], ['#a88f9c', '#947b88', '#c2adb8']] as const;
+
+/** Wide avenues between towers, and a park around the district. */
+export function city(ctx: Ctx, level: Level, edge: Edge): void {
+  const box = brush(ctx);
+  const width = level.cols * TILE;
+  const height = level.rows * TILE;
+  pavement(box, width, height, edge);
+  const down = [4, 26];
+  const across = [2, 16];
+  for (const c of down) road(box, c * TILE - 6, -edge.top, 28, height + edge.top + edge.bottom, false);
+  for (const r of across) road(box, -edge.side, r * TILE + 2, width + 2 * edge.side, 28, true);
+  for (const c of down) for (const r of across) box('#6f7682', c * TILE - 4, r * TILE + 4, 24, 24);
+  for (const c of down) for (const r of [6, 12]) crossing(box, c * TILE - 4, r * TILE + 2);
+  park(box, level);
+  for (const [c, r, w, h] of blocks(level)) tower(ctx, box, level, edge, c, r, w, h);
+}
+
+/** Lawn, paths and flowers. All of it is flat, because anything can be built there. */
+function park(box: Box, { centre }: Level): void {
+  const [cx, cy] = [centre[0] * TILE + 8, centre[1] * TILE + 8];
+  const [w, h] = [11 * TILE, 9 * TILE];
+  const [x, y] = [cx - w / 2, cy - h / 2];
+  box('#c9bfa6', x - 3, y - 3, w + 6, h + 6);
+  box('#86a878', x, y, w, h);
+  for (let r = 0; r * 8 < h; r += 2) box('#7fa071', x, y + r * 8, w, 8);
+  for (let i = 0; i < 130; i++) {
+    const [fx, fy] = [x + 2 + Math.floor(speck(i * 7 + 1) * (w - 5)), y + 2 + Math.floor(speck(i * 11 + 5) * (h - 4))];
+    box(i % 9 === 0 ? '#f0d9e0' : i % 9 === 1 ? '#f2e3a0' : '#74966a', fx, fy, i % 9 < 2 ? 1 : 2, 1);
+  }
+  box('#cfc6ae', cx - 6, y, 12, h);
+  box('#cfc6ae', x, cy - 6, w, 12);
+  for (const [r, colour] of [[34, '#b8ad93'], [32, '#cfc6ae']] as const) {
+    for (let dy = -r; dy < r; dy++) {
+      const half = Math.round(Math.sqrt(r * r - dy * dy));
+      box(colour, cx - half, cy + dy, half * 2, 1);
+    }
+  }
+}
+
+/** Taller than the houses of the district: more front, less roof. Towers at the edge go on outside the picture. */
+function tower(ctx: Ctx, box: Box, { cols, rows }: Level, edge: Edge, c: number, r: number, w: number, h: number): void {
+  const [front, line, roof] = TOWERS[(c + r) % TOWERS.length];
+  const left = c * TILE - (c === 0 ? edge.side : 0);
+  const right = (c + w) * TILE + (c + w === cols ? edge.side : 0);
+  const top = r * TILE - (r === 0 ? edge.top : 0);
+  const ends = r + h === rows;
+  const bottom = (r + h) * TILE + (ends ? edge.bottom : 0);
+  const high = ends ? 0 : 20;
+  ctx.globalAlpha = 0.28;
+  box('#1c1730', left, bottom, right - left, 4);
+  if (c + w < cols) box('#1c1730', right, top + 4, 5, bottom - top);
+  ctx.globalAlpha = 1;
+  // The roof, with a low wall around it.
+  box('#d8d3c8', left, top, right - left, bottom - top - high);
+  box(roof, left + 2, top + 2, right - left - 4, bottom - top - high - 4);
+  const n = c * 31 + r;
+  if (bottom - top - high > 20) {
+    const x = left + 8 + Math.floor(speck(n) * 8);
+    if (n % 3 === 0) tree(box, x + 10, top + 16);
+    else {
+      box(DAY.k, x - 1, top + 6, 14, 12);
+      box('#c4cad2', x, top + 7, 12, 10);
+      for (let k = 2; k < 10; k += 2) box('#8a93a0', x + 1, top + 7 + k, 10, 1);
+    }
+  }
+  if (!high) return;
+  box(front, left, bottom - high, right - left, high);
+  for (let y = 0; y < 3; y++) {
+    box(line, left, bottom - high + 5 + y * 6, right - left, 1);
+    for (let x = left + 3, k = 0; x + 4 <= right - 2; x += 6, k++) box(speck(n * 17 + y * 7 + k) > 0.7 ? '#ffe08a' : '#c4e6f5', x, bottom - high + 1 + y * 6, 4, 3);
+  }
+  box('#4a505c', left, bottom - 1, right - left, 1);
+}
diff --git a/src/district.ts b/src/district.ts
--- a/src/district.ts
+++ b/src/district.ts
@@ -18,7 +18,7 @@ export function district(ctx: Ctx, level: Level, edge: Edge): void {
   for (const [c, r, w, h] of blocks(level)) house(ctx, box, level, edge, c, r, w, h);
 }
 
-function pavement(box: Box, width: number, height: number, { top, side, bottom }: Edge): void {
+export function pavement(box: Box, width: number, height: number, { top, side, bottom }: Edge): void {
   box('#a3aaa0', -side, -top, width + 2 * side, height + top + bottom);
   for (let y = -top; y < height + bottom; y += 8) {
     box('#969d93', -side, y + 7, width + 2 * side, 1);
@@ -26,7 +26,7 @@ function pavement(box: Box, width: number, height: number, { top, side, bottom }
   }
 }
 
-function road(box: Box, x: number, y: number, w: number, h: number, across: boolean): void {
+export function road(box: Box, x: number, y: number, w: number, h: number, across: boolean): void {
   box('#c3c8bf', x, y, w, h);
   if (across) box('#6f7682', x, y + 2, w, h - 4);
   else box('#6f7682', x + 2, y, w - 4, h);
@@ -36,7 +36,7 @@ function road(box: Box, x: number, y: number, w: number, h: number, across: bool
   }
 }
 
-function crossing(box: Box, x: number, y: number): void {
+export function crossing(box: Box, x: number, y: number): void {
   for (let k = 0; k < 24; k += 6) box('#d5d9d6', x + k + 1, y, 3, 11);
 }
 
@@ -64,7 +64,7 @@ function square(ctx: Ctx, box: Box, { centre }: Level): void {
 }
 
 /** The walls of the level as rectangles: column, row, width and height. */
-function blocks(level: Level): [number, number, number, number][] {
+export function blocks(level: Level): [number, number, number, number][] {
   const { cols, rows } = level;
   const wall = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < cols && r < rows && isWall(level, r * cols + c);
   const found: [number, number, number, number][] = [];
diff --git a/src/main.ts b/src/main.ts
--- a/src/main.ts
+++ b/src/main.ts
@@ -2,7 +2,7 @@ import './style.css';
 import { AT_TABLE, BOTHER, CLAP_EVERY, DISINFECTANT, NOTICE, PAY_EVERY, SPECS, TPS, WARNING, type Buildable, type Facing } from './data';
 import { hint } from './hints';
 import { LEVELS, type Level } from './levels';
-import { load, openLevels, record, save, type Progress, type Store } from './progress';
+import { finished, load, openLevels, record, save, tally, type Progress, type Store } from './progress';
 import { inviting } from './guests';
 import { corePicture, draw, drawZoom, frame, icon, TILE, type Places, type Shown } from './render';
 import { crowd, feeling } from './moods';
@@ -207,6 +207,7 @@ function letter(): void {
       note = '';
       find('card').replaceChildren();
     }],
+    ...(finished(progress) ? [['The last letter', farewell] as [string, () => void]] : []),
     ...others.map((l): [string, () => void] => [`Go to ${l.id}. ${l.name}`, () => open(l)]),
   ]);
 }
@@ -245,8 +246,27 @@ function finish(): void {
   const lines = [level.won, results(true), total, best];
   if (!save(store, progress)) lines.push('This browser did not store your progress.');
   const next = LEVELS.find((l) => l.id === level.id + 1);
-  if (!next) lines.push('That is as far as the building goes for now.');
-  card(`${clock()}. ${level.name} has been defended.`, lines, next ? [['Zoom out', () => zoomTo(next)], again] : [again]);
+  card(`${clock()}. ${level.name} has been defended.`, lines, next ? [['Zoom out', () => zoomTo(next)], again] : [['Read the last letter', farewell], again]);
+}
+
+/** The end of the game, with the best score of every level. */
+function farewell(): void {
+  const { levels, total } = tally(progress);
+  const table = document.createElement('dl');
+  for (const { name, score: points } of levels) {
+    add(table, 'dt', name);
+    add(table, 'dd', points === undefined ? 'won' : String(points));
+  }
+  const sum = document.createElement('p');
+  sum.className = 'score';
+  add(sum, 'span', 'Total');
+  add(sum, 'b', String(total));
+  card('To whom it may concern', [
+    'It began with one breakfast on one balcony. The pigeons have since been asked to leave a roof terrace, a courtyard, a district and a city. All of them left in good health, and most of them left something behind.',
+    'Building management thanks you for your service and considers the pigeon problem solved. The pigeons have been informed. They have asked where you will be having breakfast tomorrow.',
+    table,
+    sum,
+  ], LEVELS.map((l): [string, () => void] => [`Play ${l.id}. ${l.name}`, () => open(l)]));
 }
 
 function zoomTo(level: Level): void {
diff --git a/src/progress.ts b/src/progress.ts
--- a/src/progress.ts
+++ b/src/progress.ts
@@ -97,6 +97,14 @@ export function record(progress: Progress, s: Siege): Progress {
   return { ...progress, [s.level.id]: { clean, place, score: best } };
 }
 
+/** Best score of every level, and their sum. A level won before there were scores has none. */
+export function tally(progress: Progress): { levels: { name: string; score?: number }[]; total: number } {
+  const levels = LEVELS.map(({ id, name }) => ({ name, score: progress[id]?.score }));
+  return { levels, total: levels.reduce((sum, { score }) => sum + (score ?? 0), 0) };
+}
+
+export const finished = (progress: Progress): boolean => LEVELS.every(({ id }) => progress[id] !== undefined);
+
 /** A level is open if it is the first or the one before it has been won. */
 export const openLevels = (progress: Progress): Level[] =>
   LEVELS.filter((level) => level.id === 1 || progress[level.id - 1] !== undefined);
diff --git a/src/render.ts b/src/render.ts
--- a/src/render.ts
+++ b/src/render.ts
@@ -1,5 +1,6 @@
 import { COLOURS, LOCAL, OUTFITS, type Colours } from './art';
 import { balcony } from './balcony';
+import { city } from './city';
 import { courtyard } from './courtyard';
 import { district } from './district';
 import { AHEAD, BOTHER, CLAP_RADIUS, HATCH, JET, SPECS, TPS, type Buildable, type Facing, type Kind, type Side } from './data';
@@ -85,6 +86,7 @@ function background(level: Level): HTMLCanvasElement {
   const edge = { top, side: left, bottom: height - top - level.rows * TILE };
   if (level.floor === 'courtyard') courtyard(ctx, level, edge);
   else if (level.floor === 'district') district(ctx, level, edge);
+  else if (level.floor === 'city') city(ctx, level, edge);
   else (level.floor === 'roof' ? roof : balcony)(ctx, level.cols * TILE, level.rows * TILE, edge);
   backgrounds.set(level.id, canvas);
   return canvas;
diff --git a/tests/balance.ts b/tests/balance.ts
--- a/tests/balance.ts
+++ b/tests/balance.ts
@@ -11,16 +11,18 @@ const GAMES = 12;
  * person who balances. Nothing is carried over from earlier levels.
  * Each level has its own test file, so that they run at the same time.
  */
-export function balance(level: Level, { person, people, oneSided, idle, furniture = 0.65, apart }: { person: Person; people: number; oneSided: number; idle: number; furniture?: number; apart?: number }): void {
+export function balance(level: Level, { person, people, oneSided, idle, furniture = 0.65, apart, part }: { person: Person; people: number; oneSided: number; idle: number; furniture?: number; apart?: number; part?: 'investing' | 'rest' }): void {
   const games = (style: Style) => Array.from({ length: GAMES }, (_, i) => play(level, i + 1, style));
   const wins = (style: Style): number => games(style).filter((s) => s.outcome === 'won').length;
 
   describe(level.name, { timeout: 60000 }, () => {
-    it('is usually won by investing in furniture and defending it', () => {
+    if (part !== 'rest') it('is usually won by investing in furniture and defending it', () => {
       expect(wins({ furniture: 0.5, claps: true, apart })).toBeGreaterThanOrEqual(9);
       expect(wins({ furniture, claps: true, apart })).toBeGreaterThanOrEqual(9);
     });
 
+    if (part === 'investing') return;
+
     it('pays off to keep guests and defences apart', () => {
       const earned = (apart: number): number =>
         [1, 2, 3, 4].reduce((sum, seed) => sum + play(level, seed, { furniture: 0.5, claps: true, apart }).earned, 0);
````

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run tests/progress.test.ts`
Expected: PASS, 18 tests

Run: `npx tsc --noEmit`
Expected: no output

- [ ] **Step 5: Commit**

```bash
git add README.md src/city.ts src/district.ts src/main.ts src/progress.ts src/render.ts tests/balance-city-investing.test.ts tests/balance-city.test.ts tests/balance.ts tests/progress.test.ts
git commit -m "feat: draw the city and end the game with a last letter" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

- [ ] **Step 6: Run everything and build**

Run: `npm test`
Expected: PASS, 159 tests

Run: `npm run build`
Expected: one file, `dist/index.html`

- [ ] **Step 7: Try it in headless Chrome**

Without opening a window, store wins for levels 1 to 4 in `localStorage` under `the-pigeon-problem`, reload, and check with real clicks and keys:

1. Level 5 opens with its letter. The page reports no errors and requests nothing from the network.
2. A sixth cat is refused in the city, a second one on the balcony is not offered at all.
3. The top bar shows how many guests are there and how many want to come.
4. Winning leads to the last letter with all scores and their sum, and every level can be played again from there.

- [ ] **Step 8: Hand it to the user**

Give them the command that opens `dist/index.html`. Ask whether the last flock feels like a finale, whether the limits are right, and whether the sounds can stay on now. Stage D is done when they have finished the game.
