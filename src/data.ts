export const COLS = 6;
export const ROWS = 4;
export const TILE_COUNT = COLS * ROWS;

export const START_MONEY = 100;
export const ALLOWANCE = 10;
export const FREE_SCRUBS = 3;
export const SCRUB_COST = 5;

export const BASE_PIGEONS = 4;
export const BARE_ATTRACTION = 0.5;
export const DIRTY_ATTRACTION = 1;
export const STRIPS_CAP = 1;

export const TICKS_PER_SECOND = 20;
export const WAVE_TICKS = 45 * TICKS_PER_SECOND;
export const SPAWN_TICKS = 25 * TICKS_PER_SECOND;
export const FLIGHT_TICKS = 30;
export const STAY_TICKS = 6 * TICKS_PER_SECOND;
export const DROP_TICKS = 3 * TICKS_PER_SECOND;
export const EXIT_TICKS = 20;

export type ItemKind = 'chair' | 'table' | 'owl' | 'strips';

export interface ItemDef {
  name: string;
  cost: number;
  earns: number;
  attraction: number;
  scare: number;
  radius: number;
  hint: string;
}

export const ITEMS: Record<ItemKind, ItemDef> = {
  chair: { name: 'Chair', cost: 20, earns: 4, attraction: 1, scare: 0, radius: 0, hint: 'Earns 4' },
  table: { name: 'Café table', cost: 80, earns: 18, attraction: 4, scare: 0, radius: 0, hint: 'Earns 18, drops crumbs' },
  owl: { name: 'Plastic owl', cost: 30, earns: 0, attraction: 0, scare: 3, radius: 1, hint: 'Strong, wears off. Move it.' },
  strips: { name: 'Reflective strips', cost: 15, earns: 0, attraction: 0, scare: 1, radius: 2, hint: 'Weak and wide' },
};

export const PIGEON = { nerve: 2, maxLandings: 3 };
