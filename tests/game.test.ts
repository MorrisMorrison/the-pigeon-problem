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
