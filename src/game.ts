import { emptyBoard, type Tile } from './board';
import { ALLOWANCE, FREE_SCRUBS, ITEMS, SCRUB_COST, START_MONEY, type ItemKind } from './data';
import { nextSeed } from './rng';
import { simulateWave, type WaveResult } from './sim';

export interface GameState {
  tiles: Tile[];
  money: number;
  round: number;
  seed: number;
  freeScrubs: number;
}

export type Action =
  | { type: 'buy'; kind: ItemKind; tile: number }
  | { type: 'move'; from: number; to: number }
  | { type: 'sell'; tile: number }
  | { type: 'scrub'; tile: number };

export type ActionResult = { ok: true; state: GameState } | { ok: false; reason: string };

export interface Report {
  round: number;
  pigeons: number;
  scared: number;
  dirtyTiles: number;
  /** Money from furniture on clean tiles. */
  earned: number;
  /** Money missed because furniture was dirty. */
  lost: number;
  allowance: number;
}

const HISTORY_LENGTH = 12;

export function newGame(seed: number): GameState {
  return { tiles: emptyBoard(), money: START_MONEY, round: 1, seed: seed >>> 0, freeScrubs: FREE_SCRUBS };
}

export function sellPrice(kind: ItemKind): number {
  return Math.floor(ITEMS[kind].cost / 2);
}

export function scrubPrice(state: GameState): number {
  return state.freeScrubs > 0 ? 0 : SCRUB_COST;
}

function withTiles(state: GameState, changes: Record<number, Partial<Tile>>): Tile[] {
  return state.tiles.map((t, i) => (changes[i] ? { ...t, ...changes[i] } : t));
}

const fail = (reason: string): ActionResult => ({ ok: false, reason });

/** Applies one daytime action. The given state is never changed. */
export function act(state: GameState, action: Action): ActionResult {
  switch (action.type) {
    case 'buy': {
      const tile = state.tiles[action.tile];
      const { cost } = ITEMS[action.kind];
      if (!tile) return fail('There is no such tile.');
      if (tile.item) return fail('That tile is taken.');
      if (state.money < cost) return fail('Not enough money.');
      const item = { kind: action.kind, history: [] };
      return {
        ok: true,
        state: { ...state, money: state.money - cost, tiles: withTiles(state, { [action.tile]: { item } }) },
      };
    }
    case 'move': {
      const item = state.tiles[action.from]?.item;
      const target = state.tiles[action.to];
      if (!item) return fail('There is nothing to move.');
      if (!target) return fail('There is no such tile.');
      if (target.item) return fail('That tile is taken.');
      return {
        ok: true,
        state: { ...state, tiles: withTiles(state, { [action.from]: { item: null }, [action.to]: { item } }) },
      };
    }
    case 'sell': {
      const item = state.tiles[action.tile]?.item;
      if (!item) return fail('There is nothing to sell.');
      return {
        ok: true,
        state: {
          ...state,
          money: state.money + sellPrice(item.kind),
          tiles: withTiles(state, { [action.tile]: { item: null } }),
        },
      };
    }
    case 'scrub': {
      if (!state.tiles[action.tile]?.dirty) return fail('That tile is clean.');
      const price = scrubPrice(state);
      if (state.money < price) return fail('Not enough money.');
      return {
        ok: true,
        state: {
          ...state,
          money: state.money - price,
          freeScrubs: Math.max(0, state.freeScrubs - 1),
          tiles: withTiles(state, { [action.tile]: { dirty: false } }),
        },
      };
    }
  }
}

export function startWave(state: GameState): WaveResult {
  return simulateWave(state.tiles, state.seed);
}

/** Applies a finished wave: mess, payout, wear on deterrents, and the next day. */
export function finishWave(state: GameState, wave: WaveResult): { state: GameState; report: Report } {
  let earned = 0;
  let lost = 0;
  const tiles = state.tiles.map((t, i): Tile => {
    const dirty = wave.dirty[i];
    if (!t.item) return { item: null, dirty };
    if (dirty) lost += ITEMS[t.item.kind].earns;
    else earned += ITEMS[t.item.kind].earns;
    return { item: { ...t.item, history: [...t.item.history, i].slice(-HISTORY_LENGTH) }, dirty };
  });
  return {
    state: {
      tiles,
      money: state.money + earned + ALLOWANCE,
      round: state.round + 1,
      seed: nextSeed(state.seed),
      freeScrubs: FREE_SCRUBS,
    },
    report: {
      round: state.round,
      pigeons: wave.pigeons,
      scared: wave.scared,
      dirtyTiles: wave.dirty.filter(Boolean).length,
      earned,
      lost,
      allowance: ALLOWANCE,
    },
  };
}
