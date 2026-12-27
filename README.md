# The Pigeon Problem

A small browser game about a breakfast, its furniture, and the pigeons who disagree. Build, clap and hold out. Win, and the camera zooms out: the place you defended becomes one tile of a larger one.

So far there are three levels: the balcony, the roof terrace and the courtyard.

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
