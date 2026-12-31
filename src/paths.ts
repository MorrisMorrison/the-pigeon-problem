import type { Building, Siege } from './sim';
import { SPECS, type Side } from './data';
import { EDGE, gate, isWall } from './levels';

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
 * to that tile, whatever is on it. With shut, planters are as good as walls.
 */
export function flowField({ buildings, level }: Pick<Siege, 'buildings' | 'level'>, isTarget = works, goal = -1, shut = false): Int16Array {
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
    // Whoever stands on a planter finds the way off it, but nobody gets across.
    if (shut && there?.kind === 'planter' && tile !== goal) continue;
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

/** What pigeons are after: what must not fall, and everything guests use. */
export const isPrey = (b: Building): boolean => !b.overrun && (b.kind === 'core' || SPECS[b.kind].furniture);

/** Every tile that can be walked to from outside without crossing a planter. */
export function reached({ buildings, level }: Pick<Siege, 'buildings' | 'level'>): Uint8Array {
  const found = new Uint8Array(buildings.length);
  const open: number[] = [];
  const visit = (tile: number): void => {
    if (found[tile] || isWall(level, tile) || buildings[tile]?.kind === 'planter') return;
    found[tile] = 1;
    open.push(tile);
  };
  for (const side of level.sides) for (const i of gate(level, side)) visit(EDGE[side](level, i));
  while (open.length) for (const n of neighbours(open.pop()!, level.cols, buildings.length)) visit(n);
  return found;
}

/** Prey that planters close off completely. Pigeons do not walk there, they fly. */
export const sealed = (s: Pick<Siege, 'buildings' | 'level'>, outside = reached(s)): number[] => s.buildings.flatMap((b, t) => (b && isPrey(b) && !outside[t] ? [t] : []));

/** The way from the middle of each open side to the core, for the picture. With a planter added on that tile, if there is one. */
export function ways(s: Pick<Siege, 'buildings' | 'level' | 'core'>, planter = -1): { ways: number[][]; closed: number[] } {
  const buildings = [...s.buildings];
  if (planter >= 0 && !buildings[planter] && !isWall(s.level, planter)) buildings[planter] = { kind: 'planter', overrun: false } as Building;
  const plan = { buildings, level: s.level };
  const outside = reached(plan);
  const next = flowField(plan, (b) => b.kind === 'core', -1, true);
  const from = (side: Side): number[] => {
    const entries = gate(s.level, side).map((i) => EDGE[side](s.level, i)).filter((t) => outside[t] && next[t] >= 0);
    const way: number[] = [];
    for (let t = entries[Math.floor(entries.length / 2)] ?? -1; t >= 0 && t !== s.core; t = next[t]) way.push(t);
    return way;
  };
  return { ways: s.level.sides.map(from).filter((w) => w.length > 0), closed: sealed(plan, outside) };
}
