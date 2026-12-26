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
