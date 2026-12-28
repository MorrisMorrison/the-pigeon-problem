import { GUEST_FLEE, GUEST_WALK, MOOD, SPECS, TPS, TOO_DIRTY } from './data';
import { crowd } from './moods';
import { flowField } from './paths';
import type { Building, Siege } from './sim';

export interface Guest {
  x: number;
  y: number;
  /** Tile of the chair. */
  chair: number;
  mood: 'coming' | 'seated' | 'leaving';
  /** Tiles from the door to the chair, and how far along it the guest is. */
  path: number[];
  at: number;
  left: boolean;
  /** Counts up. Only decides about hair and clothes. */
  look: number;
}

/** Nobody sits down on just anything, and certainly not on anything that glows. */
export const inviting = (b: Building | null): boolean =>
  b?.kind === 'chair' && !b.overrun && !b.glows && b.sulk === 0 && b.hp >= SPECS.chair.hp * TOO_DIRTY;

/** Walks towards a point. True once it is reached. */
function walk(g: Guest, x: number, y: number, speed: number): boolean {
  const far = Math.hypot(x - g.x, y - g.y);
  const step = speed / TPS;
  if (Math.abs(x - g.x) > 0.05) g.left = x < g.x;
  if (far <= step) {
    g.x = x;
    g.y = y;
    return true;
  }
  g.x += ((x - g.x) / far) * step;
  g.y += ((y - g.y) / far) * step;
  return false;
}

/** Guests appear in the middle of a café, or at the upper edge of the tile with the door. */
function entrance(s: Siege, tile: number): { x: number; y: number } {
  const y = Math.floor(tile / s.level.cols);
  return { x: (tile % s.level.cols) + 0.5, y: s.cafes.includes(tile) ? y + 0.5 : y };
}

function invite(s: Siege, chair: number): void {
  const { cols } = s.level;
  const target = s.buildings[chair];
  const next = flowField(s, (b) => b === target);
  const steps = (from: number): number => {
    let count = 0;
    for (let tile = from; tile !== chair && next[tile] >= 0; tile = next[tile]) count++;
    return count;
  };
  const cafes = s.cafes.filter((tile) => !s.buildings[tile]!.overrun).sort((a, b) => steps(a) - steps(b));
  const path = [cafes[0] ?? s.level.door[1] * cols + s.level.door[0]];
  while (path.at(-1) !== chair && next[path.at(-1)!] >= 0) path.push(next[path.at(-1)!]);
  if (path.at(-1) !== chair) return;
  s.guests.push({ ...entrance(s, path[0]), chair, mood: 'coming', path, at: 0, left: false, look: s.guestCount++ });
}

/** Moves everyone who came for a seat. Pigeons and guests ignore each other. */
export function moveGuests(s: Siege): void {
  const { cols } = s.level;
  for (const g of s.guests) {
    const chair = s.buildings[g.chair];
    if (g.mood !== 'leaving' && !inviting(chair)) {
      g.mood = 'leaving';
      if (chair) chair.seated = false;
    }
    if (g.mood === 'seated') continue;
    const leaving = g.mood === 'leaving';
    const tile = g.path[g.at];
    const home = tile === undefined;
    const { x, y } = home ? entrance(s, g.path[0]) : { x: (tile % cols) + 0.5, y: Math.floor(tile / cols) + 0.5 };
    if (!walk(g, x, y, leaving ? GUEST_FLEE : GUEST_WALK)) continue;
    if (leaving) {
      if (home) g.at = -2;
      else g.at--;
    } else if (g.at < g.path.length - 1) g.at++;
    else {
      g.mood = 'seated';
      chair!.seated = true;
      chair!.joy = MOOD.arrives;
      s.served++;
      chair!.timer = 0;
    }
  }
  s.guests = s.guests.filter((g) => g.at > -2);
  // One at a time, so that they do not come through the door as a clump.
  if (s.tick % (TPS / 2) !== 0 || s.guests.filter((g) => g.mood !== 'leaving').length >= crowd(s)) return;
  const free = s.buildings.findIndex((b, tile) => inviting(b) && !s.guests.some((g) => g.chair === tile && g.mood !== 'leaving'));
  if (free >= 0) invite(s, free);
}
