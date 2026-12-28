import { JANITOR, SPECS, TPS } from './data';
import { flowField } from './paths';
import { isNest, sweepUp, type Building, type Siege } from './sim';

/** Occasions on which the janitor has something to say. The words are in voices.ts. */
export type Occasion = 'hired' | 'sweep' | 'nest' | 'break' | 'back' | 'closet' | 'flock' | 'won' | 'lost';

export interface Janitor {
  mood: 'waiting' | 'walking' | 'sweeping' | 'returning' | 'break';
  /** Where he is, in tiles. */
  x: number;
  y: number;
  left: boolean;
  /** Tile he is about to clean. */
  target: number;
  path: number[];
  /** Steps left of the current sweeping or break. */
  busy: number;
  /** Things cleaned since the last break. */
  done: number;
  /** What he has earned since he was last paid. */
  due: number;
}

export const newJanitor = (tile: number, cols: number): Janitor => ({
  mood: 'waiting', x: (tile % cols) + 0.5, y: Math.floor(tile / cols) + 0.5, left: false, target: -1, path: [], busy: 0, done: 0, due: 0,
});

const messy = (b: Building): boolean => b.kind !== 'core' && (b.overrun || b.glows || b.hp < SPECS[b.kind].hp * JANITOR.notices);

/** Tiles from one to the other. Empty if there is no way. */
function route(s: Siege, from: number, to: number): number[] {
  const goal = s.buildings[to];
  const next = flowField(s, (b) => b === goal);
  const path: number[] = [];
  for (let tile = from; tile !== to; tile = next[tile]) {
    if (next[tile] < 0) return [];
    path.push(next[tile]);
  }
  return path;
}

/** One step of his day. He belongs to the closet on this tile. */
export function toil(s: Siege, home: number, j: Janitor): void {
  const { cols } = s.level;
  const closet = s.buildings[home]!;
  const say = (occasion: Occasion): void => void s.effects.push({ type: 'say', occasion, home });
  const here = Math.floor(j.y) * cols + Math.floor(j.x);
  const go = (tile: number, mood: Janitor['mood']): void => {
    j.target = tile;
    j.path = route(s, here, tile);
    j.mood = mood;
  };
  const walk = (): boolean => {
    const tile = j.path[0];
    if (tile === undefined) return true;
    const [x, y] = [(tile % cols) + 0.5, Math.floor(tile / cols) + 0.5];
    const far = Math.hypot(x - j.x, y - j.y);
    const pace = JANITOR.walk / TPS;
    if (Math.abs(x - j.x) > 0.05) j.left = x < j.x;
    if (far > pace) {
      j.x += ((x - j.x) / far) * pace;
      j.y += ((y - j.y) / far) * pace;
      return false;
    }
    [j.x, j.y] = [x, y];
    j.path.shift();
    return j.path.length === 0;
  };

  switch (j.mood) {
    case 'waiting': {
      if (s.tick % 10 !== 0) return;
      // Overrun things first, his own closet before everything else, then whatever is close.
      const worth = (t: number): number => (t === home ? -1000 : 0) + (s.buildings[t]!.overrun ? 0 : 6) + Math.hypot((t % cols) + 0.5 - j.x, Math.floor(t / cols) + 0.5 - j.y);
      const taken = s.buildings.flatMap((b, t) => (b?.janitor && t !== home ? [b.janitor.target] : []));
      const [mess] = s.buildings.flatMap((b, t) => (b && messy(b) && !taken.includes(t) ? [t] : [])).sort((a, b) => worth(a) - worth(b));
      if (mess !== undefined) go(mess, 'walking');
      else if (here !== home) go(home, 'returning');
      return;
    }
    case 'walking': {
      const b = s.buildings[j.target];
      if (!b || !messy(b)) {
        j.mood = 'waiting';
        j.target = -1;
        return;
      }
      if (!walk()) return;
      j.mood = 'sweeping';
      j.busy = (isNest(b) ? JANITOR.nest : b.overrun ? JANITOR.overrun : JANITOR.sweeps) * TPS;
      say(j.target === home ? 'closet' : isNest(b) ? 'nest' : 'sweep');
      return;
    }
    case 'sweeping':
      if (--j.busy > 0) return;
      if (s.buildings[j.target]) {
        sweepUp(s, j.target);
        s.swept++;
        j.done++;
      }
      j.target = -1;
      if (j.done >= JANITOR.stamina) go(home, 'returning');
      else j.mood = 'waiting';
      return;
    case 'returning':
      if (!walk()) return;
      j.target = -1;
      if (j.done < JANITOR.stamina || closet.overrun) {
        j.mood = 'waiting';
        return;
      }
      j.done = 0;
      j.mood = 'break';
      j.busy = JANITOR.pause * TPS;
      say('break');
      return;
    case 'break':
      if (--j.busy > 0) return;
      j.mood = 'waiting';
      say('back');
  }
}
