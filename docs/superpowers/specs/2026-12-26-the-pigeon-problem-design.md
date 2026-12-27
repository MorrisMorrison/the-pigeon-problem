# The Pigeon Problem: design

Date: 2026-12-26. Status: design approved in conversation, spec approved by the user.

**Replaced on 2026-12-27** by the siege version, `2026-12-27-siege-design.md`. Kept as a record.

## 1. Summary

A small browser game that mixes base building and tower defense. You furnish a balcony, defend it against pigeons, then zoom out to defend the whole house. You build in calm by day, and at dusk you start a wave and watch whether your layout holds.

**Central tension:** everything you build earns money and also attracts more pigeons.

It is meant to be played beside something else (queue times, a video), so nothing happens until the player starts a wave.

### In scope
- Stage 1: rough balcony, to test whether watching a wave is fun
- Stage 2: complete balcony
- Stage 3: house, with the zoom and the gravity rule

### Out of scope
- District and city. The idea: driven-off pigeons move next door in the district; in the city, people matter too, because some feed the pigeons.
- Active gadgets or any player action during a wave. Reconsidered after stage 1.
- Income or attacks while away, accounts, servers, multiplayer.

All numbers below are starting values, to be tuned by playing and simulation. The rules are fixed.

## 2. One round

1. **Day (build):** no time limit. Buy, move, sell, clean, and deal with nests. A forecast shows how many pigeons of each type are coming.
2. **Dusk (wave):** the player presses start. It lasts about 45 seconds. Controls: pause and double speed, nothing else.
3. **Morning after:** a wave report, then payout, then back to building.

## 3. Balcony

The grid is 6 × 4 tiles. Each tile holds at most one item. Spikes are the exception: they are attached to a tile and can share it with an item.

### Furniture and plants

| Item | Cost | Earns per round | Attraction |
|---|---|---|---|
| Chair | 20 | 4 | 1 |
| Herb box (plant) | 35 | 7 | 2 |
| Café table | 80 | 18 | 4 |

The player starts with 100 money. Items sell for half their price. Moving anything is free.

### Payout
- An item pays only if its tile has no droppings, twigs or nest. Section 5 lists the one exception, mutated plants.
- The building management pays an allowance of 10 every round regardless, so the player always has some income.

### Wave size
- Pigeons per wave = 4 + half the total attraction (rounded down) + residents.
- Pigeon types unlock by total attraction: builder at 8, fat at 16, glowing at 24.
- Waves grow with what is built, never with the round number. A struggling player can sell items to get easier waves.

## 4. Pigeons

| Type | Nerve | Behaviour |
|---|---|---|
| Regular | 2 | Goes for attractive tiles, leaves one dropping per landing |
| Builder | 2 | Brings one piece of nest material, prefers tiles that already have some |
| Fat | 4 | Ignores reflective strips, dirties its tile and one neighbouring tile |
| Glowing | 3 | Leaves radioactive droppings |
| Resident | 2 | Hatched here, ignores everything except sprinklers and spikes |

### Behaviour in a wave
1. The pigeon picks a tile at random, weighted by attraction. Bare tiles count as 0.5 and dirty tiles get +1. Tiles with deterrents are less likely, but never impossible.
2. When it is about to land, add up the scare values covering that tile. If the total reaches its nerve, it flees and leaves the wave.
3. Otherwise it lands, stays about 6 seconds, leaves its mess and picks another tile. After three landings it leaves.
4. All remaining pigeons leave when the wave ends.

## 5. What pigeons leave behind

### Droppings
- A dirty tile earns nothing and attracts more pigeons.
- Scrubbing is free for 3 tiles per round, then costs 5 per tile.

### Radioactive droppings
- They replace normal droppings on the same tile.
- Any left when the next wave starts spread to one random neighbouring tile.
- A plant on a radioactive tile is **mutated**: it earns double, despite the dirty tile. Cleaning the tile by any means ends the mutation.

### Nests and eggs

| State | How it happens | Options |
|---|---|---|
| Loose material | 1 or 2 deliveries on a tile | Clear for free |
| Nest | 3 deliveries | Remove for 25 |
| Eggs | The nest survives another wave | Leave them, or swap in plaster eggs for 10. Removal is not allowed. |
| Hatched | Eggs are left through one more wave | Two residents join each of the next 5 waves. The nest is empty again and can be removed. |
| Guard pair | Eggs were swapped | Adds scare 2 on neighbouring tiles. Leaves one dropping on a neighbouring tile per wave. Can be sent away for 25. |

There are never more than 6 residents. Material can be anything: twigs, cable ties, the player's herbs, or stolen spikes.

## 6. Deterrents

| Deterrent | Cost | Effect | Weakness |
|---|---|---|---|
| Plastic owl | 30 | Scare 3 within 1 tile | Loses 1 scare per wave on the same tile. Restored by moving to a tile it has not used in the last 2 waves. |
| Reflective strips | 15 | Scare 1 within 2 tiles. Several strips do not add up, but they do add to other deterrents. | Ignored by fat pigeons |
| Spikes | 15 | Nothing can land on the tile | An item sharing the tile earns half. A builder choosing this tile has a 25% chance to steal the spikes and use them as nest material. |
| Sprinkler | 120 | Drives off a landing pigeon within 2 tiles, whatever its nerve | 5 bursts per wave. A fat pigeon only gives up that landing and tries again elsewhere. |
| Camera | 150 | Sprinklers within 3 tiles save water for pigeons nothing else would stop | Does nothing without a sprinkler |

"Within 1 tile" includes diagonals. Without a camera, a sprinkler fires at every pigeon that tries to land in its range, even one an owl would have scared.

### Specializations
One per device, bought for 80. Switching costs 40.

| Device | Option A | Option B |
|---|---|---|
| Sprinkler | **Disinfectant:** a burst also cleans all radioactive droppings in range, which ends mutations there. Fat pigeons ignore half of its bursts. | **High pressure:** hits up to 3 pigeons near the target and drives fat ones out of the wave. Each shot uses 2 bursts of water. |
| Owl | **Moving head:** wears off only every second wave | **Hooting:** covers 2 tiles instead of 1 |

## 7. Finishing the balcony

The house unlocks after three waves in a row in which both are true:
- at least 80% of tiles (20 of 24) are clean when the wave ends, before scrubbing
- the items placed could earn at least 120 per round if everything were clean. That takes a total attraction of about 27, so every pigeon type has appeared by then.

The second condition stops an empty balcony from passing. Clean means no droppings, material or nest. A guard pair's nest does not count as dirt, but its droppings do.

## 8. House

The camera zooms out and the balcony becomes one tile of a facade, 6 wide and 8 high. The rounds, pigeons and deterrents carry over.

### Gravity
At the end of a wave, each dropping also dirties up to 3 tiles directly below it. An awning in the way stops it.

| House item | Role |
|---|---|
| Window | Part of the facade. Earns when clean. |
| Window box (plant) | Earns well and attracts pigeons, like a herb box |
| Awning | Catches droppings from above. After 3 it is full and lets everything through until cleaned. |
| Gutter | On the roof edge. Sends droppings from its tile sideways to a downpipe column of the player's choice. |

### The balcony within the house
- Each round it pays the average of its last three payouts.
- The player can zoom back in to change it and play balcony waves. Those results update the average.
- It cannot be lost or damaged from the house level.

The house is finished by the same goal as the balcony, with its own income threshold. After that the player can keep playing. House prices and thresholds are set at the start of stage 3, once the balcony has been tuned.

## 9. Look and tone

- **Pixel art** with 20-pixel tiles, scaled by whole numbers so it stays sharp.
- **Day palette** for building, **dusk palette** for waves, using the same sprites. Ordinary pigeons are brightened at dusk so they stay visible. Radioactive things glow.
- Droppings are white or green blobs: funny, not disgusting.
- **Tone:** completely serious about a silly problem. Wave reports, letters from the building management, an official form for plaster eggs. The text is in English.
- Deterrence only. No pigeon is ever hurt.

## 10. Playing beside something else

- Usable from 360 pixels wide: grid on top, shop below.
- Mouse only is enough. No fast reactions.
- Sound is off by default.
- A running wave pauses when the page is hidden. Losing focus alone does not pause it, so it can be watched beside a game.

## 11. Technical design

TypeScript, built with Vite into **one HTML file** that opens with a double-click. No server, account or internet connection. The scene is drawn on a canvas; menus are normal HTML. No game engine.

| Unit | Responsibility | Depends on |
|---|---|---|
| `data` | Tables for items, pigeons, deterrents, prices and thresholds | nothing |
| `sim` | Wave simulation: state + seed in, result + event list out. No drawing, no clock. | `data` |
| `game` | Rounds, money, cleaning, nests, goals, stages. Applies player actions and rejects invalid ones. | `data`, `sim` |
| `save` | Store, load, export, import, upgrade old saves | `game` state type |
| `render` | Draws state and wave events, palettes, zoom | `data`, `game` state (read only) |
| `ui` | Shop, forecast, report, letters, controls | `game` |

The simulation runs in fixed steps of 1/20 second. The same state and seed always give the same wave, at any speed.

### Saving
- Saved in the browser's local storage after every action by day, with a version number.
- The seed is stored before the wave starts. Closing mid-wave returns to just before that wave, and replaying the same layout gives the same result.
- Export and import as text. An import is checked completely before it replaces anything.
- If a save cannot be read, it is kept under a separate key and the player is told, with the choice to import a backup or start over.
- If the browser refuses to store data, the game stays playable and shows a warning that suggests exporting.

## 12. Testing

- **Unit tests** for each rule in sections 3 to 8, and for saving, including damaged and old saves.
- **Repeatability:** the same state and seed give the same events.
- **Balance simulation:** scripted players run thousands of rounds and check that
  - no reachable state is stuck: from the worst one, a sensible player gets back to a clean balcony
  - no layout with a single deterrent type meets the balcony goal
  - a sensible player finishes the balcony in roughly 25 to 40 rounds
- **By hand:** the built file in a 360-pixel window, and whether it is fun.

## 13. Stages

| Stage | Contents | Done when |
|---|---|---|
| 1. Prototype | Balcony grid, chair and café table, regular pigeon, owl, strips, droppings, payout, dusk wave. Simple sprites, no saving. | The user has played about ten waves and says whether watching is fun |
| 2. Balcony | Everything in sections 3 to 7, saving, final sprites, letters and reports | The balcony can be finished and the balance checks pass |
| 3. House | Section 8 with the zoom | The house can be finished |

If watching is dull after stage 1, active gadgets are designed next, before stage 2. Each stage gets its own implementation plan.
