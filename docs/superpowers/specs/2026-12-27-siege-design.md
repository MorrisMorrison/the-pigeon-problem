# The Pigeon Problem, siege version: design

Date: 2026-12-27. Status: direction approved in conversation, this document approved by the user. Two balance rules for level 1 (section 11) were adjusted afterwards, when tuning showed they contradicted each other.
Replaces the calm version (`2026-12-26-the-pigeon-problem-design.md`), which stays as a record only.

## 1. Summary

A real-time base builder in the style of "They Are Billions". Pigeons never stop coming, flocks keep growing, and in the middle sits the one thing you must not lose. Furniture earns the money that pays for the defences.

Win a level and the camera **zooms out**: the place you defended shrinks into one tile in the middle of the next, larger place, and that tile is what you protect now.

**Central tension:** money spent on furniture grows your income, money spent on defences keeps you alive, and there is never enough for both.

The prototype (`dist/siege.html`) already plays roughly like level 2.

### In scope
Five levels, the zoom-out, five pigeon types, saved progress.

### Out of scope
- A shop or upgrade menu between levels, difficulty settings, an endless mode
- Saving in the middle of a level
- Phones, music, accounts, servers, multiplayer

All numbers are starting values, to be tuned by playing and by simulated players. The rules are fixed.

## 2. How a level plays

1. The level opens with a short letter: what to protect, for how long, and what is new. Nothing moves until the player starts.
2. Single pigeons arrive all the time and become more frequent. About once a minute a flock arrives, each larger than the last. Its size and direction are shown 20 seconds ahead.
3. The player builds, scrubs, sells and claps the whole time. **Pause** and double speed are always available, and building works while paused.
4. **Won:** the protected tile is still standing when the time is up.
5. **Lost:** the protected tile is overrun. The player tries the same level again, or an earlier one. The next level opens only after a win.

### Player actions

| Action | Rule |
|---|---|
| Build | Any free tile. Costs money at once and works at once. |
| Scrub | Makes an item fully clean again for 40% of its price, at least 4 |
| Sell | Returns half the price. Not possible for the protected tile or anything overrun. |
| Turn | Turns a chair or a hose by a quarter: R, the mouse wheel or the button. Free. |
| Disinfect | From level 4. Fills one sprinkler with disinfectant for 80. |
| Clap | Free. Scares every pigeon within 1.8 tiles of the mouse, then needs 2 seconds. |

## 3. Money and dirt

- Only guests, cafés and the protected tile pay, every 4 seconds, with a visible number.
- Every chair that is at least 35% clean attracts one guest. Guests come in through the door, walk around things and sit down. A chair pays only while its guest sits.
- A chair that faces a working table pays double. New chairs turn towards a table by themselves, and so do waiting chairs when a table arrives.
- If a chair gets too dirty, its guest leaves. A new one comes once it is scrubbed. Pigeons walk past guests without a look.
- Each guest has a **mood** from 0 to 100%, shown as a face. Guests arrive at 60% and gain 3% per second.
- Every pigeon within 2.5 tiles costs 5% per second, at most five of them count. Anything overrun or contaminated within 2.5 tiles costs 5% per second, at most three. Every splat on the ground within 2.5 tiles costs 0.5% per second, at most ten.
- Noise within 3 tiles costs mood each time: sprinkler 5%, hose 8%, clapping 12%, cat's leap 10%, radio 24%. Owl, strips, planters and a napping cat are silent.
- Walls and planters shelter guests from all of this if they stand in between.
- **Reputation** decides how many guests come at the same time: between 40% and all of the 10, 14, 18, 20 or 26 a level can have. It starts at 60%, moves a little towards the mood of every guest who pays, and loses 5% for everyone who leaves in anger. The top bar shows guests present and wanted.
- From 80% on a guest pays 1.35 times as much, below 35% half. At 0% they leave, and the chair stays empty for 15 seconds.
- In levels 4 and 5 guests sit in cafés instead, see below.
- Tables pay nothing themselves but count as furniture: overrun, they are roosts too.
- A pigeon next to an item soils it. When an item is completely dirty it is **overrun** and stops working.
- Overrun furniture becomes a **roost** and sends out a pigeon every 5 seconds until scrubbed.
- Overrun defences stand idle until scrubbed. Overrun planters are gone.
- The protected tile cannot be scrubbed. It slowly recovers while no pigeon is soiling it.

## 4. Items

| Item | Cost | What it does | From level |
|---|---|---|---|
| Chair | 30 | A guest pays 2 every 4 s, 4 at a table | 1 |
| Table | 30 | Doubles every chair that faces it | 1 |
| Strips | 20 | Pigeons within 2.5 tiles walk at half speed | 1 |
| Plastic owl | 45 | Short range, unsettles all pigeons close by | 1 |
| Sprinkler | 50 | Long range, one pigeon at a time | 1 |
| Garden hose | 80 | Sprays everyone in a straight line of 5 tiles, in the direction it is turned | 1 |
| Cat | 110 | Naps for 5 s, then runs into the thickest crowd within 5 tiles, scares up to six pigeons there and goes back to nap. Jumps over walls. | 2 |
| Planter | 8 | Blocks the way. Pigeons walk around it, however long the detour is. See labyrinths in section 5. | 2 |
| Radio | 170 | Scares a whole crowd every 2.5 s | 3 |
| Disinfectant | +80 on a sprinkler | Section 5, glowing pigeons. That sprinkler hits 20% less hard. | 4 |

Cats and radios are limited to the number of the level, hoses to twice that.

Once available, an item stays available in all later levels.

## 5. Pigeons

They could fly. They prefer to walk, 1.35 tiles per second. Each has some nerve; when it is used up, the pigeon flies away. No pigeon is ever hurt.

| Type | What is special | From level |
|---|---|---|
| Regular | Walks to the nearest working item and soils it | 1 |
| Fat | Slow, 5.4 times the nerve, soils 3 times as fast | 2 |
| Builder | Ignores working items if there is a roost, and carries twigs to it | 3 |
| Resident | Hatched here. As a regular pigeon, but with twice the nerve. | 3 |
| Glowing | Leaves radioactive droppings | 4 |

### Labyrinths
- As long as there is a way without planters, pigeons take it, however long it is. Every tile of it is time for the defences.
- At an edge with planters they come in through the gaps.
- While a planter is in hand, dots show the way from each side, including the planter about to be placed.
- If planters leave no way to what must not fall or to any furniture, pigeons fly there: straight, 1.5 times as fast, out of reach of everything but kites, and once landed they soil it twice as fast. Defences may be closed in, that is what a labyrinth is made of.
- Whoever walks past a planter leaves a tenth of its dirt on it, so a labyrinth needs cleaning.

### Nests
- Three deliveries turn a roost into a **nest**. After 30 seconds the eggs hatch.
- A hatched nest sends out a resident every 4 seconds, on top of the roost's own pigeons.
- Scrubbing works on a nest at any time but costs the item's full price instead of 40%. The eggs are taken in by the building management, which is not pleased.
- Without roosts, builders behave like regular pigeons. Keeping furniture clean is therefore the defence against nests.
- Only overrun furniture is a roost. Overrun defences attract no builders.
- After its delivery a builder behaves like a regular pigeon. A finished nest takes no more twigs.
- Builders walk around working items. To a roost behind planters they do not go at all.

### Radioactive droppings
- When a glowing pigeon soils an item, the item becomes **contaminated**: it keeps getting dirtier by 1 per second after the pigeon has left.
- Scrubbing ends this. So does a sprinkler with disinfectant, for one contaminated item in range every 3 seconds, free of charge. It also takes off glowing pigeons' nerve twice as fast.
- Nobody sits on a contaminated chair.
- Disinfectant stays in a sprinkler when it is scrubbed, and half its price comes back when it is sold.
- The protected tile can be contaminated as well, and only disinfectant helps there. Level 4 therefore announces the first glowing pigeon a full minute ahead.

## 6. Levels

| | Place | Protects | Minutes | Pigeons come from | New |
|---|---|---|---|---|---|
| 1 | Balcony, 11 × 7 tiles | Breakfast | 4 | The railing side only | Chair, table, strips, owl, sprinkler, hose, clap, scrub |
| 2 | Roof terrace, 19 × 13 | The balcony | 6 | All sides | Planter, cat, fat pigeons |
| 3 | Courtyard, 23 × 15 | The terrace | 7 | Four gateways between walls | Radio, builders, nests, fixed walls |
| 4 | District, 27 × 17 | The courtyard and three cafés | 8 | All sides | Glowing pigeons, disinfectant |
| 5 | City, 31 × 19 | The district | 10 | All sides at once | Nothing new, but everything together, and one enormous last flock |

- **Level 1 teaches the game.** It is small and forgiving. One-line hints appear when they matter: guests pay, a table doubles it, clap at the first pigeon, a sprinkler before the first flock, scrub what is overrun, four defences before the last flock.
- **Level 3** has fixed walls that nothing can cross and nobody can build on, so narrow passages can be closed. Water, music and clapping reach over walls, and frightened pigeons fly over them.
- **Level 4** is lost if the courtyard is overrun, or if all three cafés are overrun at the same moment. A single café can be won back by scrubbing for 76. Overrun, a café is a roost like any other furniture.
- **Level 5** is a park between towers. By now the player is expected to keep guests and defences apart. It is lost if the district is overrun. It adds **gulls**: they fly over everything to the closest guest, take the food, which costs that guest 40% of their mood, and leave. Without a guest in reach they behave like pigeons. A **parasol** (35) hides guests within 1.6 tiles from them. A **kite** (120, at most two) is silent, reaches 6 tiles and goes for gulls first.
- After level 5 the game is finished, with a closing letter that lists the best score of every level and their sum. It can be read again from the start card and the menu. All levels stay replayable.

### Changes after the first public version (2026-12-28)

These replace what the sections above say.

- From level 4 on there are no chairs and tables. A **café** (190, each further one 70 more) seats four guests who pay 4 each every 5 seconds, multiplied by their shared mood. It opens 15 seconds after it was built. One guest per café comes on foot. A **parking lot** (120, each further one 40 more) brings three to the closest café with free seats; pigeons soil it 1.5 times as fast, and without it its guests leave. The three cafés of level 4 also pay 3 by themselves, cannot be sold, and only they decide whether the level is lost.
- **There is no limit to the number of guests**, only to seats. Instead every seated guest drops crumbs, which attract more pigeons per second (`crumbs` in `src/levels.ts`, more in later levels). The top bar shows guests and the pigeons they attract. This is what makes putting everything into guests a bad idea: a friend had 1282 coins to spare after 141 seconds in the first version.
- **Cake counter** (150, each further one 150 more, from level 3): guests within 2 tiles pay 40% more and drop three times the crumbs. Several do not add up.
- **Bin** (45, each further one 35 more, from level 3): takes all crumbs of guests within 2.5 tiles. It is full after 150 seconds of one guest's crumbs, and then attracts as many pigeons as eight guests. Scrubbing empties it for free in 1.5 seconds; the janitor does it from 70% on. Overrun, bins and cake counters are roosts like any other furniture.
- **Happy hour** (H, from level 2): for 20 seconds guests pay double, and twice as many pigeons come between the flocks and because of crumbs. It can start every 120 seconds, not without guests and not once the last flock is there.
- **Reputation** no longer decides how many guests come, but how soon a free seat is taken: every 0.5 seconds at 100%, every 3 seconds at 0%.
- Scrubbing by hand takes time, one thing after the other: 0.2 s for the ground, 1.5 s for something dirty, 3 s overrun, 6 s for a nest, and 2.5 s more if it glows. Things come before the ground. It is paid when it is put on the list, and paid back if somebody else was faster.
- Guests pay every 5 seconds. Every further chair, table, strip, owl, sprinkler and parasol costs more than the one before.
- Clapping makes hands sore: every clap adds a second to the wait, up to 8, and one second is recovered in about 8.
- Between flocks small groups arrive together and unannounced, larger over time. From the roof terrace on one comes every 6 to 7 seconds, never twice in a row from the same side, so that one clap cannot deal with all of them. At the start of a level about twice as many pigeons come between flocks as in the first public version, where a player had 958 coins after 96 seconds in the courtyard and nothing to do. The early flocks are about twice as large as well, the last ones 10 to 25% larger.
- To make up for it, levels 2 to 4 start with more money (600, 720, 680), and sprinklers spray every 0.5 seconds.
- A level ends with its last flock, the largest. From then on nobody else comes, and the level is won once all of them are gone.
- **Droppings:** walking pigeons soil the ground at random, up to three splats per tile. Each makes whoever walks there 12% faster and 12% harder to scare. Scrubbing the ground is free and cleans a tile with its four neighbours.
- **Glowing pigeons** can only be scared by sprinklers with disinfectant, which cost 50 and go for them first. Strips still slow them down.
- **Janitor** (60, from level 2, two from level 4): walks to what is overrun, glowing or less than 60% clean, then to droppings, and cleans it for free. After six things he takes a break of 15 seconds in his closet. Droppings count as a fifth of a thing. Every 10 seconds he gets 5% of what was earned. His remarks are in `src/voices.ts`, recordings go into `src/voices/`.
- Balance is also tested with a greedy player who claps, fills every seat and only then builds defences. This one may win at most half of the games from level 2 on.

### Main menu

The game starts with a menu: continue, how to play, sound, and all five levels with their best scores. Esc or a button opens it at any time except during the zoom, and the game waits behind it. Credits and a changelog of the last five versions have their own buttons; both texts are in `src/news.ts`.

## 7. Zooming out

1. When the time is up, all remaining pigeons fly away.
2. The camera pulls back for about 3 seconds. The defended place, exactly as it was built, shrinks into the middle tile of the next level. A click skips this.
3. The next level is otherwise empty and starts with its own fixed amount of money.
4. The middle tile keeps showing a small picture of what the player built, with a flag so that it is easy to find.

### Cleanliness
- At the moment of the win, cleanliness is how clean all furniture and the protected tile are together, from 0 to 100%. Overrun furniture counts as 0. Defences do not count.
- In the next level the middle tile pays 4 every 4 seconds, plus up to 4 more in step with that cleanliness.
- Playing a level again can only improve its stored cleanliness, never lower it. Its picture is replaced together with it.
- **Every level can be won with 0% carried over.** Cleanliness is a head start, never a requirement.

### Summary and score
- Every level ends with a summary: pigeons persuaded to leave, money earned, cleanliness, how satisfied guests were on average, how often something was overrun, guests served, claps, things scrubbed.
- A win is scored: 5 points per pigeon, 1 per money earned (selling does not count), up to 1000 for cleanliness, up to 1000 for satisfied guests, minus 50 each time something is overrun, never below 0. A lost level shows the numbers without points.
- The highest score of each level is remembered, separately from the cleanest place, and shown next to the new one.

## 8. Look and tone

- Pixel art with 16-pixel tiles, scaled by whole numbers except while the camera moves. If the window is too small for that, the picture shrinks.
- Everything inside the picture, numbers and circles included, is drawn in whole pixels, and display scaling in Windows is taken into account.
- Each place is surrounded by scenery that cannot be built on. Balcony: the house with its door, the railing, the street below. Roof terrace: chimneys, solar panels, the stairs, a low wall. Courtyard: the four houses around it. Decoration inside the field is flat, because anything can be built there.
- The top bar shows money, the day with every flock marked on it, and the state of the protected tile. The item bar shows pictures and prices in three groups. A panel explains whatever is picked or under the mouse. It sits beside the picture, or below it in narrow windows.
- Keys: 1 to 9 pick items, C, S, X, R and D clap, scrub, sell, turn and disinfect, space pauses, M turns the sound off and on, right-click picks clapping.
- Sounds are made by the game itself, without sound files: cooing that grows with the crowd, wings and two notes when a flock arrives, clapping, water, the cat, the radio, building, scrubbing, winning and losing. Payments are silent, and everything that happens all the time is quiet and rare, so that nothing gets on the player's nerves. Whether the sound is off is remembered.
- Large windows show the picture at up to three times its size.
- Each place has its own floor and edges: balcony tiles and railing, roof gravel, courtyard cobbles, streets, city blocks.
- Overrun items stand on purple. Radioactive things glow green. A small pale arrow at each entrance shows where the next flock comes from.
- Completely serious about a silly problem, in letters from the building management. Text is in English.
- For a desktop window of 700 pixels or wider. Mouse alone is enough.

## 9. Saving

- Stored in the browser: levels won, best cleanliness, picture and highest score for each. Nothing is saved during a level, and the game says so when a level starts.
- If the stored data cannot be read, it is kept under a separate key, the player is told, and the game starts at level 1.
- If the browser refuses to store anything, the game stays playable and shows a short warning.
- A level pauses by itself when its tab is hidden.

## 10. Technical design

TypeScript and Vite, one HTML file, opened with a double-click. No server, no internet, no game engine. It grows out of the prototype in `src/siege/`.

| Unit | Responsibility | Depends on |
|---|---|---|
| `data` | Items, pigeons and shared numbers | nothing |
| `levels` | One table entry per level: size, walls, entrances, flocks, items, start money, texts | `data` |
| `sim` | A running level: state, player actions, fixed steps of 1/20 s. No drawing, no clock. | `data`, `levels` |
| `strength` | What a defence can do with all cards counted in: reach, hit, speed, noise | `data`, `sim` state |
| `cards` | The cards, and which are offered | `data`, `levels` |
| `paths` | Ways through a level, around planters | `data`, `sim` state |
| `guests`, `janitor` | How guests and the janitor move and decide | `sim` state |
| `moods` | How guests feel, and what bothers them | `sim` state, `levels` |
| `score` | Lines of the summary, points | `sim` state (read only) |
| `progress` | Unlocked levels, cleanliness, pictures; loading and saving | `levels` |
| `render` | Draws a level and its effects | `sim` state (read only) |
| `sound` | Makes and plays the sounds | `sim` effects (read only) |
| `zoom` | The camera move between two levels | `render` |
| `main` | Page, tools, letters, input, frame loop | all of the above |

The same level, seed and actions always give the same result. New levels should need a new table entry, not new code, unless they bring a new rule.

When this version is built, the calm version's page and code are removed from this branch. They remain in the branch `stage-1-prototype`.

## 11. Testing

- **Unit tests** for each rule in sections 2 to 7, and for saving, including damaged data.
- **Repeatability:** the same seed and actions give the same level.
- **Simulated players**, for every level, with 0% carried over:
  - an attentive player who invests first wins most games
  - a slow person (one action every 3 seconds, imprecise) wins level 1 almost always, an ordinary one (every 1.5 seconds) wins most games of the later levels. The city expects an experienced one, who is as quick as the ordinary one but keeps guests and defences apart. These set the difficulty: the first real player could not win a balcony tuned for the attentive one.
  - keeping guests and defences apart earns more than mixing them, from level 2 on
  - only furniture or only defences wins at most 40% of the games in level 2, 17% in level 4 and none in levels 3 and 5. Level 1 forgives both.
  - doing nothing leaves at least 30 seconds, and 40 in level 1
  - clapping alone never wins
  - how often each kind of player usually wins was measured with 48 games and is in `tests/expected.ts`. A test fails if fewer are won than bad luck explains.
- **Speed:** the largest flock should run at 60 frames per second. No test checks that.
- **By hand:** whether it is fun, whether level 1 explains itself, and whether losing feels fair.

## 12. Stages

| Stage | Contents | Done when |
|---|---|---|
| A | Levels 1 and 2, zoom-out, cleanliness, selling, saving | The user has played both and wants more |
| B | Level 3 with walls, builders and nests | It passes its checks and the user has played it |
| C | Level 4 with cafés, glowing pigeons and disinfectant; summary and score | The same |
| D | Level 5, closing letter, final polish | The game can be finished from start to end |

Each stage gets its own plan. What playing stage A shows may change the later ones.

## Next, not built yet

- More depth for the economy: café upgrades (more seats, or fewer guests who pay more and hate noise) and regulars who pay more the longer they sit undisturbed.
- Being tried out in the playground: 30 seconds after every flock but the last, time stops and the player picks one of three cards (`src/cards.ts`). They last until the end of the level.
  - Upgrades have three ranks and no downside. The third rank usually turns them into something else: sprinklers that hit everybody, cats that leave a cloud, owls that freeze pigeons, strips that send them back, guests who clap along, planters that sting.
  - Some work together with everything: wet pigeons are slower and easier to scare, and fleeing ones scare their neighbours.
  - Deals make things harder first: fat pigeons that drop money, a golden pigeon with every flock, a larger flock for two choices.
  - Every card makes all pigeons still to come 8% more. At most one deal per choice, items that stand already come up more often, and once per level one can ask for other cards.
- If that is fun: a whole run through all five levels that keeps the cards, and ends when a level is lost.
