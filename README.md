# The Pigeon Problem

A small browser game about a balcony, its furniture, and the pigeons who disagree. Build by day, watch your defences hold or fail at dusk, clean up in the morning.

Stage 1 is a prototype with one question: is watching a wave fun?

## Play

```
npm install
npm run build
```

Then open `dist/index.html` with a double-click. It needs no server and no internet. Reloading starts a new game, since saving comes in stage 2.

`dist/siege.html` is a second prototype: the same pigeons in real time, never stopping, with growing flocks and a breakfast to protect. Its numbers are in `src/siege/data.ts`.

## Develop

- `npm test` runs all tests, including 100 scripted games that check the balance.
- The numbers to tune are all in `src/data.ts`.
- Design: `docs/superpowers/specs/`. Plans: `docs/superpowers/plans/`.
