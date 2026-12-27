import { GUEST_FLEE, GUEST_WALK, SPECS, TPS, TOO_DIRTY } from './data';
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

/** Nobody sits down on just anything. */
export const inviting = (b: Building | null): boolean =>
  b?.kind === 'chair' && !b.overrun && b.hp >= SPECS.chair.hp * TOO_DIRTY;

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

function invite(s: Siege, chair: number): void {
  const { cols, door } = s.level;
  const target = s.buildings[chair];
  const next = flowField(s, (b) => b === target);
  const path = [door[1] * cols + door[0]];
  while (path.at(-1) !== chair && next[path.at(-1)!] >= 0) path.push(next[path.at(-1)!]);
  if (path.at(-1) !== chair) return;
  s.guests.push({ x: door[0] + 0.5, y: door[1], chair, mood: 'coming', path, at: 0, left: false, look: s.guestCount++ });
}

/** Moves everyone who came for a seat. Pigeons and guests ignore each other. */
export function moveGuests(s: Siege): void {
  const { cols, door } = s.level;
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
    const x = home ? door[0] + 0.5 : (tile % cols) + 0.5;
    const y = home ? door[1] : Math.floor(tile / cols) + 0.5;
    if (!walk(g, x, y, leaving ? GUEST_FLEE : GUEST_WALK)) continue;
    if (leaving) {
      if (home) g.at = -2;
      else g.at--;
    } else if (g.at < g.path.length - 1) g.at++;
    else {
      g.mood = 'seated';
      chair!.seated = true;
      chair!.timer = 0;
    }
  }
  s.guests = s.guests.filter((g) => g.at > -2);
  // One at a time, so that they do not come through the door as a clump.
  if (s.tick % (TPS / 2) !== 0) return;
  const free = s.buildings.findIndex((b, tile) => inviting(b) && !s.guests.some((g) => g.chair === tile && g.mood !== 'leaving'));
  if (free >= 0) invite(s, free);
}
