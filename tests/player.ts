import { BIN, CAFE, LOT, SPECS, TPS, type Buildable, type Facing } from '../src/data';
import { isWall, type Level } from '../src/levels';
import { shaded } from '../src/moods';
import { nextRank, type CardId } from '../src/cards';
import { createRng } from '../src/rng';
import { ahead, choose, clap, crumbs, disinfect, happyHour, income, limit, newSiege, nextFlock, place, price, scrub, scrubCost, seconds, standing, toScrub, step, type Siege } from '../src/sim';

/** How far from the centre defences start, unless a style says something else. */
export const APART = 2.2;

export interface Style {
  /** Share of all spending that goes into furniture. */
  furniture: number;
  claps: boolean;
  /** False: never builds anything. */
  builds?: boolean;
  /** Which extras for the economy to use. */
  extras?: ('cake' | 'bin' | 'party' | 'nonstop')[];
  /** Tiles between the middle, where the guests are, and the closest defence. */
  apart?: number;
  /** Plays with cards: a certain one as often as possible, or whatever comes. */
  cards?: CardId | 'random' | 'none';
  /** Never scrubs anything, neither things nor the ground. */
  dirty?: boolean;
  /** Closes the middle off with a ring of planters. */
  closed?: boolean;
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

/** Returns what it cost, or 0 if it did not work. */
function buy(s: Siege, kind: Buildable, tile: number, facing?: Facing): number {
  const cost = price(s, kind);
  return place(s, kind, tile, facing) === null ? cost : 0;
}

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
  glowing = (): number => this.s.buildings.findIndex((b, t) => b?.glows && !toScrub(this.s, t) && t !== this.s.core && b.kind !== 'planter' && this.s.money >= scrubCost(b));
  /** The sprinkler closest to the middle that is still without disinfectant, once glowing pigeons are announced. */
  upgrade(most: number): number | undefined {
    const { level, buildings } = this.s;
    const sprinklers = buildings.filter((b) => b?.kind === 'sprinkler').length;
    const from = level.special.find((x) => x.breed === 'glowing')?.from ?? Infinity;
    if (!level.disinfectant || seconds(this.s) < from - 60 || buildings.filter((b) => b?.treated).length >= Math.max(most, sprinklers * 0.5)) return undefined;
    return buildings.flatMap((b, t) => (b?.kind === 'sprinkler' && !b.treated && !b.overrun ? [t] : [])).sort((a, b) => this.far(a) - this.far(b))[0];
  }
  /** Seats for the tables there are, or else a new table with room around it. */
  furniture(chairs: number, choose: (tiles: number[]) => number | undefined, reach = Infinity): [Buildable, number] | undefined {
    const tiles = this.s.buildings.map((_, t) => t);
    if (this.s.level.cars) return this.town(choose, reach);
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
  /** Parking for the seats there are, or else a new café, until there is room for everybody who could come. Lots go a little further out, where the noise is. */
  town(choose: (tiles: number[]) => number | undefined, reach = Infinity): [Buildable, number] | undefined {
    const { s } = this;
    const [cafes, lots] = [standing(s, 'cafe'), standing(s, 'lot')];
    const gulls = s.level.special.find((x) => x.breed === 'gull')?.from ?? Infinity;
    if (s.level.items.includes('parasol') && seconds(s) > gulls - 45) {
      const bare = s.buildings.findIndex((b, t) => b?.kind === 'cafe' && !shaded(s, t));
      const spot = bare < 0 ? undefined : this.around(bare).find(this.free);
      if (spot !== undefined) return ['parasol', spot];
    }
    const lot = lots * LOT.cars + cafes < cafes * CAFE.seats;
    const spots = s.buildings.map((_, t) => t).filter((t) => this.free(t) && this.around(t).filter(this.free).length >= 2);
    const tile = lot ? choose(spots.filter((t) => this.far(t) >= 2 && this.far(t) <= reach + 1.5)) : choose(spots.filter((t) => this.far(t) <= reach));
    return tile === undefined ? undefined : [lot ? 'lot' : 'cafe', tile];
  }
  /** A glowing pigeon where no disinfectant reaches: treat the closest sprinkler, or put a new one there. True if there is one, even without the money for it. */
  respond(): boolean {
    const { s } = this;
    if (!s.level.disinfectant) return false;
    const { cols } = s.level;
    const far = (p: { x: number; y: number }, t: number): number => Math.hypot((t % cols) + 0.5 - p.x, Math.floor(t / cols) + 0.5 - p.y);
    const reach = SPECS.sprinkler.radius - 0.5;
    const sprinklers = s.buildings.flatMap((b, t) => (b?.kind === 'sprinkler' && !b.overrun ? [t] : []));
    const bird = s.pigeons.find((p) => p.breed === 'glowing' && p.soiling && !p.fleeing && !sprinklers.some((t) => s.buildings[t]!.treated && far(p, t) <= reach));
    if (!bird) return false;
    const close = sprinklers.filter((t) => far(bird, t) <= reach).sort((a, b) => far(bird, a) - far(bird, b))[0];
    if (close !== undefined) {
      disinfect(s, close);
      return true;
    }
    const spot = s.buildings.map((_, t) => t).filter((t) => this.free(t) && far(bird, t) >= 1.2 && far(bird, t) <= reach).sort((a, b) => this.far(a) - this.far(b))[0];
    if (spot !== undefined) place(s, 'sprinkler', spot);
    return spot !== undefined;
  }
  /** Cake where most guests sit, bins where crumbs are, emptied in time, and happy hours in quiet moments, or nonstop. One of each for every eight guests. */
  extras(use: NonNullable<Style['extras']>): void {
    const { s } = this;
    const { cols, items } = s.level;
    const seated = s.buildings.flatMap((b, t) => (b?.seated ? [{ t, n: Math.max(1, b.guests) }] : []));
    const guests = seated.reduce((sum, { n }) => sum + n, 0);
    // A good moment is one without a flock on its way and without many pigeons around.
    const quiet = (nextFlock(s)?.at ?? 0) - seconds(s) > 25 && s.pigeons.length < 12;
    if (guests >= 6 && (use.includes('nonstop') || (use.includes('party') && quiet))) happyHour(s);
    const full = s.buildings.findIndex((b, t) => b?.kind === 'bin' && !b.overrun && b.fill >= BIN.holds * 0.75 && !toScrub(s, t));
    if (full >= 0) scrub(s, full);
    for (const kind of ['bin', 'cake'] as const) {
      if (!use.includes(kind) || !items.includes(kind) || standing(s, kind) >= Math.floor(guests / 8) || s.money < price(s, kind)) continue;
      if (kind === 'bin' && crumbs(s) * 60 < 4) continue;
      const far = (a: number, b: number): number => Math.hypot((a % cols) - (b % cols), Math.floor(a / cols) - Math.floor(b / cols));
      const reached = (t: number): number => seated.reduce((sum, g) => sum + (far(t, g.t) <= SPECS[kind].radius && !s.buildings.some((b, x) => b?.kind === kind && far(x, g.t) <= SPECS[kind].radius) ? g.n : 0), 0);
      const best = s.buildings.map((_, t) => t).filter(this.free).map((t) => ({ t, n: reached(t) })).sort((a, b) => b.n - a.n)[0];
      if (best && best.n >= 4) place(s, kind, best.t);
    }
  }
  /** Wipes the worst spot of the ground, the closer to the middle the better. */
  wipe(): void {
    if (this.s.brush.length > 3) return;
    let worst = -1;
    let most = 0;
    this.s.dirt.forEach((splats, t) => {
      const worth = splats ? splats * 4 - this.far(t) + 40 : 0;
      if (worth <= most) return;
      most = worth;
      worst = t;
    });
    if (worst >= 0) scrub(this.s, worst);
  }
  /** The next tile that needs a planter. */
  hedge(): number | undefined {
    const { cols, centre } = this.s.level;
    return this.s.buildings.map((_, t) => t).find((t) => this.free(t) && Math.max(Math.abs((t % cols) - centre[0]), Math.abs(Math.floor(t / cols) - centre[1])) === 3);
  }
  /** The closest free tile that is at least this far from the middle. */
  nearest(apart: number): number | undefined {
    return this.s.buildings.map((_, t) => t).filter((t) => this.free(t) && this.far(t) >= apart).sort((a, b) => this.far(a) - this.far(b))[0];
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
    const before = s.money;
    if (ground.respond() && s.money < before) return;
    const dirty = s.buildings.findIndex((b, t) => b?.overrun && !toScrub(s, t) && s.money >= scrubCost(b));
    if (dirty >= 0) {
      scrub(s, dirty);
      return;
    }
    // Somebody to clean up, once the place earns something.
    if (level.items.includes('janitor') && income(s) >= 2.5 && standing(s, 'janitor') < limit(s, 'janitor')) {
      const closet = ground.nearest(1.5);
      if (closet !== undefined && place(s, 'janitor', closet) === null) return;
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
      if (wish) nice += buy(s, ...wish);
      // Once the middle is full of furniture, the rest of the money goes into defences.
      if (wish) return;
    }
    if (s.buildings.filter((b) => b && defences.includes(b.kind as Buildable)).length >= most) {
      ground.wipe();
      return;
    }
    while (standing(s, defences[0]) >= limit(s, defences[0])) defences.push(defences.shift()!);
    const kind = defences[0];
    const tile = any(s.buildings.map((_, t) => t).filter((t) => ground.free(t) && ground.away(t) >= ring[0] && ground.away(t) <= ring[1]));
    const paid = tile === undefined ? 0 : buy(s, kind, tile, ground.outwards(tile));
    if (!paid) {
      // Nothing affordable, so there is time to clean.
      ground.wipe();
      return;
    }
    defended += paid;
    defences.push(defences.shift()!);
  };
  while (s.outcome === 'playing' && seconds(s) < level.end + 300) {
    if (s.tick > 0 && s.tick % (pace * TPS) === 0) act();
    step(s);
    s.effects.length = 0;
  }
  return s;
}

/** Defences within 3 tiles. */
function standingNear(s: Siege, tile: number): number {
  const { cols } = s.level;
  return s.buildings.filter((b, t) => b && SPECS[b.kind].radius > 0 && Math.hypot((t % cols) - (tile % cols), Math.floor(t / cols) - Math.floor(tile / cols)) <= 3).length;
}

/** Acts twice a second, like an attentive but unimaginative person. Returns the finished game. */
export function play(level: Level, seed: number, style: Style, until = level.end + 300): Siege {
  const s = newSiege(level, seed, 0, style.cards !== undefined);
  const ground = new Ground(s);
  const nearest = (tiles: number[]): number | undefined => tiles.sort((a, b) => ground.far(a) - ground.far(b))[0];
  const { cols, centre } = level;
  const defences = (['sprinkler', 'sprinkler', 'strips', 'owl', 'cat', 'radio', 'kite'] as Buildable[]).filter((k) => level.items.includes(k));
  let spentNice = 0;
  let spentAll = 0;
  let spentPlanters = 0;
  let wish = 0;
  while (s.outcome === 'playing' && seconds(s) < until) {
    if (s.offer) {
      const [first] = s.offer;
      const wish = style.cards;
      if (wish === 'none') s.offer = null;
      else if (!wish || wish === 'random' || !nextRank(s.cards, wish)) choose(s, first);
      else {
        s.offer = [wish];
        choose(s, wish);
      }
    }
    if (s.tick % (TPS / 2) === 0) {
      if (style.claps) {
        const close = s.pigeons.filter((p) => p.soiling && !p.fleeing);
        if (close.length) clap(s, close[0].x, close[0].y);
      }
      // Saves up for disinfectant when it is needed.
      const urgent = style.builds !== false && ground.respond();
      const dirty = s.buildings.findIndex(
        (b, i) => b && i !== s.core && !toScrub(s, i) && b.kind !== 'planter' && b.hp < SPECS[b.kind].hp * 0.35 && s.money >= scrubCost(b),
      );
      if (style.dirty) {
        // Lets everything rot.
      } else if (dirty >= 0) scrub(s, dirty);
      else if (ground.glowing() >= 0) scrub(s, ground.glowing());
      if (style.closed && spentPlanters < 0.3 * (spentAll + 200)) {
        const spot = ground.hedge();
        if (spot !== undefined) spentPlanters += buy(s, 'planter', spot);
      }
      if (!style.dirty && style.claps && style.builds !== false && s.tick % (2 * TPS) === 0) ground.wipe();
      if (style.extras) ground.extras(style.extras);
      const sprinkler = ground.upgrade(3);
      if (sprinkler !== undefined && style.builds !== false) disinfect(s, sprinkler);
      while (standing(s, defences[wish % defences.length]) >= limit(s, defences[wish % defences.length])) wish++;
      // Once there is room for everybody, the rest goes into defences.
      const next = spentNice < style.furniture * (spentAll + 1) ? ground.furniture(3, nearest) : undefined;
      if (urgent) {
        // Nothing else is worth the money now.
      } else if (style.builds !== false && next) {
        const paid = buy(s, ...next);
        spentAll += paid;
        spentNice += paid;
      } else if (style.builds !== false && s.money >= price(s, defences[wish % defences.length])) {
        const kind = defences[wish % defences.length];
        const side = nextFlock(s)?.sides[0];
        const [sx, sy] = side ? DIR[side] : [0, 0];
        const facing = (t: number): boolean =>
          wish % 2 === 0 || ((t % cols) - centre[0]) * sx + (Math.floor(t / cols) - centre[1]) * sy > 0.7 * ground.far(t);
        // Cafés that must not fall need defences as well, so there every second one goes to whatever is closest to them.
        const spread = s.cafes.length > 0 && wish % 2 === 0;
        const spots = s.buildings.map((_, t) => t).filter((t) => ground.free(t) && (spread ? ground.away(t) : ground.far(t)) >= (style.apart ?? APART) && facing(t));
        const spot = spread ? spots.sort((a, b) => ground.away(a) - ground.away(b) || standingNear(s, a) - standingNear(s, b))[0] : nearest(spots);
        if (spot !== undefined) {
          spentAll += buy(s, kind, spot);
          wish++;
        }
      }
    }
    step(s);
    s.effects.length = 0;
  }
  return s;
}

/** What greedy players leave behind: the finished game, and how their wealth grew. */
export interface Greed {
  s: Siege;
  /** Most defences standing at once. */
  defences: number;
  /** Seconds until as many seats are there as the first public version allowed guests. */
  seated: number;
  /** Most money that lay around unused in the first 150 seconds. */
  hoard: number;
}

/**
 * How two friends broke the first public version: clap where it hurts the most, as often as possible,
 * put everything into guests, and once all of them sit, cover the map with sprinklers.
 * A third one had so much money by then that the sprinklers could wait: that one does not defend at all.
 */
export function greedy(level: Level, seed: number, defends = true): Greed {
  const enough = [10, 14, 18, 20, 26][level.id - 1];
  const seats = (): number => (level.cars ? Math.min(standing(s, 'cafe') * CAFE.seats, standing(s, 'lot') * LOT.cars + standing(s, 'cafe')) : chairs());
  const s = newSiege(level, seed);
  const ground = new Ground(s);
  const nearest = (tiles: number[]): number | undefined => tiles.sort((a, b) => ground.far(a) - ground.far(b))[0];
  const chairs = (): number => s.buildings.filter((b) => b?.kind === 'chair').length;
  let defences = 0;
  let seated = Infinity;
  let hoard = 0;
  while (s.outcome === 'playing' && seconds(s) < level.end + 300) {
    if (s.tick % 5 === 0) {
      const close = s.pigeons.filter((p) => !p.fleeing && p.x > 0 && p.y > 0 && p.x < level.cols && p.y < level.rows).sort((a, b) => Number(b.soiling) - Number(a.soiling)).slice(0, 40);
      const crowd = (p: { x: number; y: number }): number => close.filter((q) => Math.hypot(p.x - q.x, p.y - q.y) <= 1.8).length;
      const best = close.sort((a, b) => crowd(b) - crowd(a))[0];
      if (best && (best.soiling || crowd(best) > 2)) clap(s, best.x, best.y);
      const dirty = s.buildings.findIndex((b, i) => b && i !== s.core && !toScrub(s, i) && b.kind !== 'planter' && b.hp < SPECS[b.kind].hp * 0.5 && s.money >= scrubCost(b));
      if (dirty >= 0) scrub(s, dirty);
      const wish = !defends || seats() < enough ? ground.furniture(3, nearest) : undefined;
      if (wish) place(s, ...wish);
      if (seconds(s) <= 150 && seconds(s) > 5) hoard = Math.max(hoard, s.money - (wish ? price(s, wish[0]) : 0));
      if (defends && !wish) {
        seated = Math.min(seated, seconds(s));
        const free = s.buildings.map((_, t) => t).filter((t) => ground.free(t) && ground.away(t) >= 4.2);
        const spot = nearest(free);
        if (spot !== undefined) place(s, 'sprinkler', spot);
      }
      defences = Math.max(defences, standing(s, 'sprinkler'));
    }
    step(s);
    s.effects.length = 0;
  }
  return { s, defences, seated, hoard };
}
