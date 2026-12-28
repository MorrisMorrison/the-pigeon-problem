import type { Building, Siege } from './sim';
import { isWall } from './levels';

function neighbours(tile: number, cols: number, tiles: number): number[] {
  const out: number[] = [];
  if (tile % cols > 0) out.push(tile - 1);
  if (tile % cols < cols - 1) out.push(tile + 1);
  if (tile >= cols) out.push(tile - cols);
  if (tile < tiles - cols) out.push(tile + cols);
  return out;
}

export const works = (b: Building): boolean => !b.overrun && b.kind !== 'planter';

/**
 * Cheapest way from every tile to the closest target, by default whatever still
 * works. Walking through anything else that stands there costs as much as a
 * detour of 10 tiles. Nobody walks through walls. With a goal, the way leads
 * to that tile, whatever is on it.
 */
export function flowField({ buildings, level }: Pick<Siege, 'buildings' | 'level'>, isTarget = works, goal = -1): Int16Array {
  const { cols } = level;
  const tiles = buildings.length;
  const cost = new Float64Array(tiles).fill(Infinity);
  const next = new Int16Array(tiles).fill(-1);
  const open: number[] = [];
  buildings.forEach((b, i) => {
    if (goal >= 0 ? i === goal : b && isTarget(b)) {
      cost[i] = 0;
      open.push(i);
    }
  });
  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[best]]) best = i;
    const tile = open.splice(best, 1)[0];
    const there = buildings[tile];
    const step = there && !there.overrun && tile !== goal && !isTarget(there) ? 11 : 1;
    for (const n of neighbours(tile, cols, tiles)) {
      if (isWall(level, n)) continue;
      if (cost[tile] + step < cost[n]) {
        if (cost[n] === Infinity) open.push(n);
        cost[n] = cost[tile] + step;
        next[n] = tile;
      }
    }
  }
  return next;
}
