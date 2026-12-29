import { CAFE, GUEST_FLEE, GUEST_WALK, MOOD, LOT, SPECS, TPS, TOO_DIRTY } from './data';
import { patience } from './moods';
import { flowField } from './paths';
import { payOf, type Building, type Siege } from './sim';

export interface Guest {
  x: number;
  y: number;
  /** Tile of the chair or café. */
  chair: number;
  mood: 'coming' | 'seated' | 'leaving';
  /** Tile of the parking lot with their car, or -1 if they came on foot. */
  lot: number;
  /** Tiles from the door or the car to the chair, and how far along it the guest is. */
  path: number[];
  at: number;
  left: boolean;
  /** Counts up. Only decides about hair and clothes. */
  look: number;
}

/** Nobody sits down on just anything, and certainly not on anything that glows. */
export const inviting = (b: Building | null): boolean =>
  (b?.kind === 'chair' || (b?.kind === 'cafe' && b.opens === 0)) && !b.overrun && !b.glows && b.sulk === 0 && b.hp >= SPECS[b.kind].hp * TOO_DIRTY;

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

/** Guests step out of their car, or appear at the upper edge of the tile with the door. */
function entrance(s: Siege, tile: number): { x: number; y: number } {
  const y = Math.floor(tile / s.level.cols);
  return { x: (tile % s.level.cols) + 0.5, y: tile === door(s) ? y : y + 0.5 };
}

const door = ({ level: { door: [x, y], cols } }: Siege): number => y * cols + x;
/** Guests who are at this chair or café, or on their way. */
const booked = (s: Siege, tile: number): Guest[] => s.guests.filter((g) => g.chair === tile && g.mood !== 'leaving');
/** Cars that are parked here. They leave with their guests. */
export const cars = (s: Siege, lot: number): Guest[] => s.guests.filter((g) => g.lot === lot);
const parked = (s: Siege, g: Guest): boolean => g.lot < 0 || (s.buildings[g.lot]?.kind === 'lot' && !s.buildings[g.lot]!.overrun);

/** Sends somebody to this seat. */
function invite(s: Siege, chair: number, lot: number): void {
  s.waited = 0;
  const target = s.buildings[chair];
  const next = flowField(s, (b) => b === target);
  const path = [lot < 0 ? door(s) : lot];
  while (path.at(-1) !== chair && next[path.at(-1)!] >= 0) path.push(next[path.at(-1)!]);
  if (path.at(-1) !== chair) return;
  s.guests.push({ ...entrance(s, path[0]), chair, lot, mood: 'coming', path, at: 0, left: false, look: s.guestCount++ });
}

/** Fills cafés: by car to the closest one with a free seat, and one guest each on foot. */
function drive(s: Siege): void {
  const { cols } = s.level;
  const cafes = s.buildings.flatMap((b, tile) => (b?.kind === 'cafe' && inviting(b) && booked(s, tile).length < CAFE.seats ? [tile] : []));
  if (cafes.length === 0) return;
  const lot = s.buildings.findIndex((b, tile) => b?.kind === 'lot' && !b.overrun && cars(s, tile).length < LOT.cars);
  if (lot >= 0) {
    const far = (tile: number): number => Math.hypot((tile % cols) - (lot % cols), Math.floor(tile / cols) - Math.floor(lot / cols));
    invite(s, cafes.reduce((best, tile) => (far(tile) < far(best) ? tile : best)), lot);
    return;
  }
  const lonely = cafes.find((tile) => booked(s, tile).every((g) => g.lot >= 0));
  if (lonely !== undefined) invite(s, lonely, -1);
}

/** Moves everyone who came for a seat. Pigeons and guests ignore each other. */
export function moveGuests(s: Siege): void {
  const { cols } = s.level;
  for (const g of s.guests) {
    const chair = s.buildings[g.chair];
    if (g.mood !== 'leaving' && !(inviting(chair) && parked(s, g))) {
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
      if (payOf(s, g.chair) === 0) chair!.timer = 0;
      chair!.seated = true;
      chair!.joy = (chair!.joy * chair!.guests + MOOD.arrives) / (chair!.guests + 1);
      if (chair!.kind === 'cafe') chair!.guests++;
      s.served++;
    }
  }
  s.guests = s.guests.filter((g) => g.at > -2);
  s.buildings.forEach((b, tile) => {
    if (b?.kind !== 'cafe') return;
    b.guests = s.guests.filter((g) => g.chair === tile && g.mood === 'seated').length;
    b.seated = b.guests > 0;
  });
  // One at a time, so that they do not come through the door as a clump.
  s.waited++;
  if (s.waited < patience(s) * TPS) return;
  if (s.level.cars) {
    drive(s);
    return;
  }
  const free = s.buildings.findIndex((b, tile) => inviting(b) && booked(s, tile).length === 0);
  if (free >= 0) invite(s, free, -1);
}
