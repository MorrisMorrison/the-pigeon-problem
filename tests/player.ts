import { SPECS, TPS, type Buildable, type Facing } from '../src/data';
import { isWall, type Level } from '../src/levels';
import { shaded } from '../src/moods';
import { createRng } from '../src/rng';
import { ahead, clap, disinfect, limit, newSiege, nextFlock, place, scrub, scrubCost, seconds, standing, step, type Siege } from '../src/sim';

export interface Style {
  /** Share of all spending that goes into furniture. */
  furniture: number;
  claps: boolean;
  /** False: never builds anything. */
  builds?: boolean;
  /** Tiles between the middle, where the guests are, and the closest defence. */
  apart?: number;
}

export interface Person {
  /** Seconds before the first action, and between actions. Only one thing is done at a time. */
  pace: number;
  /** How far a clap can miss, in tiles. */
  miss: number;
  /** Chairs around each table. */
  chairs: number;
  /** Nobody looks after more defences than this. */
  most: number;
  /** Closest and furthest defence from what must not fall, in tiles. */
  ring: [number, number];
  /** Furthest table from the middle. */
  cosy: number;
}

/** Reads every hint first and is still looking for the right button. */
export const BEGINNER: Person = { pace: 3, miss: 1, chairs: 2, most: 30, ring: [1.5, 4], cosy: 3.5 };
/** Knows the buttons, but has two eyes and one mouse. */
export const ORDINARY: Person = { pace: 1.5, miss: 0.6, chairs: 3, most: 30, ring: [1.5, 4], cosy: 3.5 };
/** As quick as the ordinary one, but has learned to keep guests and defences apart. */
export const EXPERIENCED: Person = { ...ORDINARY, most: 40, ring: [4, 6.5], cosy: 2.5 };

const DIR = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] } as const;
const FACINGS: Facing[] = [0, 1, 2, 3];

/** What a player looks at when choosing a place. */
class Ground {
  constructor(readonly s: Siege) {}
  free = (t: number): boolean => t >= 0 && !this.s.buildings[t] && !isWall(this.s.level, t);
  around = (t: number): number[] => FACINGS.map((f) => ahead(this.s.level, t, f));
  far(t: number): number {
    const { cols, centre } = this.s.level;
    return Math.hypot((t % cols) - centre[0], Math.floor(t / cols) - centre[1]);
  }
  /** Distance to the closest place that must not fall: the middle or a café. */
  away(t: number): number {
    const { cols } = this.s.level;
    return Math.min(...[this.s.core, ...this.s.cafes].map((p) => Math.hypot((t % cols) - (p % cols), Math.floor(t / cols) - Math.floor(p / cols))));
  }
  /** Things that glow and can be scrubbed. Only disinfectant helps the protected tile. */
  glowing = (): number => this.s.buildings.findIndex((b, t) => b?.glows && t !== this.s.core && b.kind !== 'planter' && this.s.money >= scrubCost(b));
  /** The sprinkler closest to the middle that is still without disinfectant, once glowing pigeons are announced. */
  upgrade(most: number): number | undefined {
    const { level, buildings } = this.s;
    const from = level.special.find((x) => x.breed === 'glowing')?.from ?? Infinity;
    if (!level.disinfectant || seconds(this.s) < from - 60 || buildings.filter((b) => b?.treated).length >= most) return undefined;
    return buildings.flatMap((b, t) => (b?.kind === 'sprinkler' && !b.treated && !b.overrun ? [t] : [])).sort((a, b) => this.far(a) - this.far(b))[0];
  }
  /** Seats for the tables there are, or else a new table with room around it. */
  furniture(chairs: number, choose: (tiles: number[]) => number | undefined, reach = Infinity): [Buildable, number] | undefined {
    const tiles = this.s.buildings.map((_, t) => t);
    for (const t of tiles) {
      if (this.s.buildings[t]?.kind !== 'table') continue;
      const sides = this.around(t);
      const seat = sides.find(this.free);
      if (seat !== undefined && sides.filter((n) => this.s.buildings[n]?.kind === 'chair').length < chairs) return ['chair', seat];
    }
    const { level } = this.s;
    const gulls = level.special.find((x) => x.breed === 'gull')?.from ?? Infinity;
    // Nobody buys a parasol before they have heard of gulls.
    if (level.items.includes('parasol') && seconds(this.s) > gulls - 45) {
      const bare = tiles.find((t) => this.s.buildings[t]?.kind === 'chair' && !shaded(this.s, t));
      const spot = bare === undefined ? undefined : tiles.find((t) => this.free(t) && Math.hypot((t % level.cols) - (bare % level.cols), Math.floor(t / level.cols) - Math.floor(bare / level.cols)) <= 1.5);
      if (spot !== undefined) return ['parasol', spot];
    }
    const table = choose(tiles.filter((t) => this.free(t) && this.far(t) <= reach && this.around(t).filter(this.free).length >= Math.min(3, chairs + 1)));
    return table === undefined ? undefined : ['table', table];
  }
  /** Towards the edge the next flock comes from, or away from the middle. */
  outwards(t: number): Facing {
    const { cols, centre } = this.s.level;
    const side = nextFlock(this.s)?.sides[0];
    const [dx, dy] = side ? DIR[side] : [(t % cols) - centre[0], Math.floor(t / cols) - centre[1]];
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy >= 0 ? 1 : 3;
  }
}

/** Plays like a person: slowly, one thing at a time, with a rough idea of where things go. */
export function playAs({ pace, miss, chairs, most, ring, cosy }: Person, level: Level, seed: number): Siege {
  const s = newSiege(level, seed);
  const ground = new Ground(s);
  const rng = createRng(seed + 1000);
  const any = (tiles: number[]): number | undefined => tiles[Math.floor(rng() * tiles.length)];
  const defences = (['sprinkler', 'owl', 'strips', 'hose', 'sprinkler', 'cat', 'radio', 'kite'] as Buildable[]).filter((k) => level.items.includes(k));
  let nice = 0;
  let defended = 0;
  const act = (): void => {
    const bird = s.pigeons.find((p) => p.soiling && !p.fleeing);
    if (bird && clap(s, bird.x + (rng() * 2 - 1) * miss, bird.y + (rng() * 2 - 1) * miss)) return;
    const dirty = s.buildings.findIndex((b) => b?.overrun && s.money >= scrubCost(b));
    if (dirty >= 0) {
      scrub(s, dirty);
      return;
    }
    const glowing = ground.glowing();
    if (glowing >= 0) {
      scrub(s, glowing);
      return;
    }
    const sprinkler = ground.upgrade(2);
    if (sprinkler !== undefined) {
      disinfect(s, sprinkler);
      return;
    }
    // A table with two chairs first, then as much for defences as for furniture.
    if (nice < 100 || nice <= defended) {
      const wish = ground.furniture(chairs, any, cosy);
      if (wish && place(s, ...wish) === null) nice += SPECS[wish[0]].cost;
      // Once the middle is full of furniture, the rest of the money goes into defences.
      if (wish) return;
    }
    if (s.buildings.filter((b) => b && defences.includes(b.kind as Buildable)).length >= most) return;
    while (standing(s, defences[0]) >= limit(s, defences[0])) defences.push(defences.shift()!);
    const kind = defences[0];
    const tile = any(s.buildings.map((_, t) => t).filter((t) => ground.free(t) && ground.away(t) >= ring[0] && ground.away(t) <= ring[1]));
    if (tile === undefined || place(s, kind, tile, ground.outwards(tile)) !== null) return;
    defended += SPECS[kind].cost;
    defences.push(defences.shift()!);
  };
  while (s.outcome === 'playing') {
    if (s.tick > 0 && s.tick % (pace * TPS) === 0) act();
    step(s);
    s.effects.length = 0;
  }
  return s;
}

/** Acts twice a second, like an attentive but unimaginative person. Returns the finished game. */
export function play(level: Level, seed: number, style: Style, until = Infinity): Siege {
  const s = newSiege(level, seed);
  const ground = new Ground(s);
  const nearest = (tiles: number[]): number | undefined => tiles.sort((a, b) => ground.far(a) - ground.far(b))[0];
  const { cols, centre } = level;
  const defences = (['sprinkler', 'sprinkler', 'strips', 'owl', 'cat', 'radio', 'kite'] as Buildable[]).filter((k) => level.items.includes(k));
  let spentNice = 0;
  let spentAll = 0;
  let wish = 0;
  while (s.outcome === 'playing' && seconds(s) < until) {
    if (s.tick % (TPS / 2) === 0) {
      if (style.claps) {
        const close = s.pigeons.filter((p) => p.soiling && !p.fleeing);
        if (close.length) clap(s, close[0].x, close[0].y);
      }
      const dirty = s.buildings.findIndex(
        (b, i) => b && i !== s.core && b.kind !== 'planter' && b.hp < SPECS[b.kind].hp * 0.35 && s.money >= scrubCost(b),
      );
      if (dirty >= 0) scrub(s, dirty);
      else if (ground.glowing() >= 0) scrub(s, ground.glowing());
      const sprinkler = ground.upgrade(3);
      if (sprinkler !== undefined && style.builds !== false) disinfect(s, sprinkler);
      while (standing(s, defences[wish % defences.length]) >= limit(s, defences[wish % defences.length])) wish++;
      const nice = spentNice < style.furniture * (spentAll + 1);
      if (style.builds !== false && nice) {
        const next = ground.furniture(3, nearest);
        if (next && place(s, ...next) === null) {
          spentAll += SPECS[next[0]].cost;
          spentNice += SPECS[next[0]].cost;
        }
      } else if (style.builds !== false && s.money >= SPECS[defences[wish % defences.length]].cost) {
        const kind = defences[wish % defences.length];
        const side = nextFlock(s)?.sides[0];
        const [sx, sy] = side ? DIR[side] : [0, 0];
        const facing = (t: number): boolean =>
          wish % 2 === 0 || ((t % cols) - centre[0]) * sx + (Math.floor(t / cols) - centre[1]) * sy > 0.7 * ground.far(t);
        const spot = nearest(s.buildings.map((_, t) => t).filter((t) => ground.free(t) && ground.far(t) >= (style.apart ?? 2.2) && facing(t)));
        if (spot !== undefined) {
          place(s, kind, spot);
          spentAll += SPECS[kind].cost;
          wish++;
        }
      }
    }
    step(s);
    s.effects.length = 0;
  }
  return s;
}
