import {
  BARE_ATTRACTION, BASE_PIGEONS, COLS, DIRTY_ATTRACTION, ITEMS, STRIPS_CAP, TILE_COUNT, type ItemKind,
} from './data';

export interface Item {
  kind: ItemKind;
  /** The tile this item stood on in each past wave, oldest first. */
  history: number[];
}

export interface Tile {
  item: Item | null;
  dirty: boolean;
}

export function emptyBoard(): Tile[] {
  return Array.from({ length: TILE_COUNT }, () => ({ item: null, dirty: false }));
}

/** Distance in tiles, with diagonals counting as 1. */
export function distance(a: number, b: number): number {
  const dx = Math.abs((a % COLS) - (b % COLS));
  const dy = Math.abs(Math.floor(a / COLS) - Math.floor(b / COLS));
  return Math.max(dx, dy);
}

/** Waves spent on this tile, forgotten once the item has been elsewhere for 2 waves in a row. */
export function wear(item: Item, tile: number): number {
  let count = 0;
  let away = 0;
  for (let i = item.history.length - 1; i >= 0; i--) {
    if (item.history[i] === tile) {
      count++;
      away = 0;
    } else if (++away === 2) {
      break;
    }
  }
  return count;
}

/** Scare value an item has left when standing on the given tile. */
export function itemScare(item: Item, tile: number): number {
  const base = ITEMS[item.kind].scare;
  return item.kind === 'owl' ? Math.max(0, base - wear(item, tile)) : base;
}

/** Total scare value covering each tile. */
export function scareMap(tiles: Tile[]): number[] {
  const sources = tiles.flatMap(({ item }, tile) =>
    item && ITEMS[item.kind].scare > 0
      ? [{ tile, kind: item.kind, radius: ITEMS[item.kind].radius, scare: itemScare(item, tile) }]
      : [],
  );
  return tiles.map((_, target) => {
    let owls = 0;
    let strips = 0;
    for (const source of sources) {
      if (distance(source.tile, target) > source.radius) continue;
      if (source.kind === 'strips') strips += source.scare;
      else owls += source.scare;
    }
    return owls + Math.min(STRIPS_CAP, strips);
  });
}

export function tileAttraction(tile: Tile): number {
  const base = tile.item ? ITEMS[tile.item.kind].attraction : 0;
  return Math.max(BARE_ATTRACTION, base) + (tile.dirty ? DIRTY_ATTRACTION : 0);
}

export function pigeonCount(tiles: Tile[]): number {
  const total = tiles.reduce((sum, t) => sum + (t.item ? ITEMS[t.item.kind].attraction : 0), 0);
  return BASE_PIGEONS + Math.floor(total / 2);
}
