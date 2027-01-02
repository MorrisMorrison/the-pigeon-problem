# The Pigeon Problem

A small browser game about a breakfast, its furniture, and the pigeons who disagree. Build, clap and hold out. Win, and the camera zooms out: the place you defended becomes one tile of a larger one.

There are five levels: the balcony, the roof terrace, the courtyard, the district and the city. Each ends once its last flock is gone, with a summary and a score.

Guests sit on clean chairs and pay, twice as much when the chair faces a table. Pigeons and noisy defences close by spoil their mood, peace and quiet makes them generous. In the district and the city there are cafés instead of chairs: each seats four, and parking lots bring the guests. There can be as many guests as there are seats, but everyone drops crumbs, and those attract more pigeons. Bins take crumbs away until they are full, a cake counter makes guests pay more and drop more, and a happy hour (H) doubles for 20 seconds what guests pay and how many pigeons come between the flocks. Keys 1 to 9, 0, P, J, K and B pick items, C claps, S scrubs, X sells, D disinfects, R or the mouse wheel turns, space pauses, F changes the speed, V fills the screen, M turns the sound off and on, Esc opens the menu.

Every further item of a kind costs more, and hands that clap all the time get sore. Pigeons leave droppings on their way, which bother guests, and on which pigeons are faster and harder to scare. They walk around planters however far that is, so you can build a labyrinth, but if you leave them no way in, they fly. Scrubbing the ground is free, but there is only one brush: things are cleaned one after the other, and whatever glows takes much longer. From the second level on a janitor does it for 5% of the income. Glowing pigeons mind nothing but sprinklers with disinfectant. He can be given a voice: see `src/voices/README.md`.

In the city there are also gulls. They fly over every wall and steal food from guests, unless a parasol hides them or a kite is faster.

## Play

In the browser: https://morrismorrison.github.io/the-pigeon-problem/

On phones the picture and the buttons share one screen: slide a finger to aim, let go to build, zoom with two fingers. Sideways shows more.

The branch `playground` is published at https://morrismorrison.github.io/the-pigeon-problem/playground/ with its own saved progress. It is for ideas that may never make it into the game. Right now: after every flock, a choice between three random cards (`src/cards.ts`) that upgrade defences or change the pigeons until the end of the level. To build it that way from another branch, set `PLAYGROUND=yes`.

This is an early prototype. To build it yourself:

```
npm install
npm run build
```

Then open `dist/index.html` with a double-click. It needs no server and no internet. Won levels are remembered by the browser.

## Develop

- `npm run test:quick` checks the rules in a few seconds.
- `npm test` runs all tests, including simulated players that check the balance, which takes some minutes. How often they should win is in `tests/expected.ts`.
- The version number in the menu and above the picture is the number of commits. It is set when the game is built.
- With every release, add an entry to the changelog in `src/news.ts`. The credits are there as well.
- Items and pigeons are in `src/data.ts`, levels in `src/levels.ts`, pictures in `src/art.ts`.
- Design: `docs/superpowers/specs/`. Plans: `docs/superpowers/plans/`.
