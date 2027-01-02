import { createRng, type Rng } from './rng';
import { combine, draw, GROWTH, nextRank, offers, REROLLS, RUSH, type CardId, type Mods } from './cards';
import * as D from './data';
import { AHEAD, BIRDS, SPECS, TPS, type Breed, type Buildable, type Facing, type Kind, type Side } from './data';
import { moveGuests, type Guest } from './guests';
import { newJanitor, toil, type Janitor, type Occasion } from './janitor';
import { feel, generosity, noise, recommend, shaded, type Bother } from './moods';
import { EDGE, gate, isWall, type Level } from './levels';
import { reachOf, strength, type Strength } from './strength';
import { flowField, isPrey, reached, sealed } from './paths';

export interface Building {
  kind: Kind;
  hp: number;
  /** Overrun: does not work until scrubbed. Furniture becomes a roost. */
  overrun: boolean;
  timer: number;
  /** Twigs brought to this roost. With TWIGS of them it is a nest. */
  twigs: number;
  /** Steps since it became a nest. */
  nestAge: number;
  facing: Facing;
  /** Soiled by a glowing pigeon: gets dirtier by itself. */
  glows: boolean;
  /** A sprinkler with disinfectant, and the steps since it last cleaned something. */
  treated: boolean;
  cleaned: number;
  /** A guest sits here. Only then a chair pays. */
  seated: boolean;
  /** How many sit in this café. They share one mood. */
  guests: number;
  /** What is in a bin, in seconds of one guest's crumbs. */
  fill: number;
  /** Steps until a new café opens. */
  opens: number;
  /** Mood of the guest from 0 to 1, and what spoils it. */
  joy: number;
  bother: Bother | null;
  /** Steps until somebody dares to sit here again. */
  sulk: number;
  /** Where the cat is, seen from its cushion, and where it runs to. */
  cat: { mood: 'nap' | 'out' | 'back'; x: number; y: number; toX: number; toY: number } | null;
  /** Lives in his closet. */
  janitor: Janitor | null;
}

export interface Pigeon {
  x: number;
  y: number;
  /** Fixed personal offset, so a crowd does not stand in one spot. */
  ox: number;
  oy: number;
  nerve: number;
  breed: Breed;
  fleeing: boolean;
  soiling: boolean;
  left: boolean;
  /** A gull that got what it came for. */
  loot?: boolean;
  /** The tile it flies to because nobody can walk there. In the air nothing but a kite reaches it. */
  aim?: number;
  aloft?: boolean;
  /** Steps until it is dry, can move again, knows its way again, and can lose it again. */
  wet?: number;
  stiff?: number;
  giddy?: number;
  sober?: number;
  /** The last tiles it came from, to walk back on. */
  trail?: number[];
}

/** Things that happened this step and only matter for the picture. */
export type Effect =
  | { type: 'pay'; tile: number; amount: number }
  | { type: 'water'; tile: number; x: number; y: number }
  | { type: 'clean'; from: number; tile: number }
  | { type: 'swoop'; tile: number; x: number; y: number }
  | { type: 'snatch'; tile: number }
  | { type: 'jet'; tile: number; facing: Facing }
  | { type: 'loot'; amount: number; x: number; y: number }
  | { type: 'cloud'; x: number; y: number }
  | { type: 'ring'; by: 'clap' | 'cat' | 'radio'; x: number; y: number; radius: number }
  | { type: 'overrun'; tile: number }
  | { type: 'wage'; amount: number; x: number; y: number }
  | { type: 'say'; occasion: Occasion; home: number };

export interface Siege {
  level: Level;
  /** Cards the player has chosen, what they change together, and which ones there is a choice between right now. Time stands still until then. */
  cards: CardId[];
  mods: Mods;
  offer: CardId[] | null;
  /** Seconds at which there will be a choice, and what decides about the cards. */
  offers: number[];
  deck: Rng;
  /** How often one may still ask for others, choices still due after this one, and the choice that brings two. */
  rerolls: number;
  again: number;
  double: number;
  /** Left behind by cats, until the given step. */
  clouds: { x: number; y: number; until: number }[];
  /** Tile that must not be lost. */
  core: number;
  /** Tiles of the cafés that were there first. If all are overrun at once, the level is lost. */
  cafes: number[];
  /** What the core pays, higher if the place before was left clean. */
  corePay: number;
  tick: number;
  money: number;
  buildings: (Building | null)[];
  /** Splats on the ground, per tile. */
  dirt: Uint8Array;
  pigeons: Pigeon[];
  guests: Guest[];
  guestCount: number;
  outcome: 'playing' | 'won' | 'lost';
  clapReady: number;
  /** Step in which the happy hour ends, and from which on there can be another. */
  partyUntil: number;
  partyReady: number;
  /** Where the last small group came from. */
  gangFrom?: Side;
  /** Seconds that sore hands add to the wait between claps. */
  sore: number;
  scared: number;
  claps: number;
  /** For the summary: money from guests, cafés and the protected tile, guests who sat down, things overrun and things scrubbed. */
  earned: number;
  served: number;
  overruns: number;
  scrubs: number;
  /** What the player wants scrubbed, in this order, what was paid for it, and the steps spent on the first one. */
  brush: { tile: number; cost: number }[];
  brushed: number;
  /** Things the janitor cleaned, and what he got for it. */
  swept: number;
  wages: number;
  /** What people say about the place, from 0 to 1. */
  fame: number;
  /** Steps since the last guest was on their way. */
  waited: number;
  /** Moods of all paying guests added up, and how often one paid. */
  joys: number;
  visits: number;
  /** What was loud since guests were asked last. */
  noises: { x: number; y: number; loud: number }[];
  flocks: { at: number; size: number; sides: Side[] }[];
  effects: Effect[];
  rng: Rng;
  spawnDebt: number;
  /** Next tile on the way to the closest target. Null means it must be worked out again. */
  flow: Flow | null;
}

interface Flow {
  /** To whatever still works. */
  work: Int16Array;
  /** To roosts that still need twigs. Null if there are none. */
  roosts: Int16Array | null;
  /** To what must not fall and to furniture. */
  prey: Int16Array;
  /** Tiles that can be walked to from outside, and prey that cannot. */
  outside: Uint8Array;
  sealed: number[];
}

/** Every way through the level, until something is built or falls. */
function flowOf(s: Siege): Flow {
  if (s.flow) return s.flow;
  const outside = reached(s);
  return (s.flow = {
    work: flowField(s, undefined, -1, true),
    roosts: s.buildings.some((b) => b && needsTwigs(b)) ? flowField(s, needsTwigs, -1, true) : null,
    prey: flowField(s, isPrey, -1, true),
    outside,
    sealed: sealed(s, outside),
  });
}
export const closedOff = (s: Siege): number[] => flowOf(s).sealed;

const build = (kind: Kind, facing: Facing = 0): Building => ({
  kind, hp: SPECS[kind].hp, overrun: false, timer: 0, twigs: 0, nestAge: 0, facing, glows: false, treated: false, cleaned: 0, seated: false, guests: 0, fill: 0, opens: 0, joy: 0, bother: null, sulk: 0,
  cat: kind === 'cat' ? { mood: 'nap', x: 0, y: 0, toX: 0, toY: 0 } : null,
  janitor: null,
});

export const seconds = (s: Siege): number => s.tick / TPS;
export const isNest = (b: Building): boolean => b.twigs >= D.TWIGS;
export const isHatched = (b: Building): boolean => isNest(b) && b.nestAge >= D.HATCH * TPS;
const isRoost = (b: Building): boolean => b.overrun && SPECS[b.kind].furniture;
/** A nest costs the full price. */
export const scrubCost = (b: Building): number =>
  Math.max(4, Math.round(SPECS[b.kind].cost * (isNest(b) ? 1 : D.SCRUB_SHARE)));

/** Cleanliness of the place defended before, from 0 to 1. With cards there is a choice after every flock. */
export function newSiege(level: Level, seed: number, cleanliness = 0, cards = false): Siege {
  const rng = createRng(seed);
  const core = level.centre[1] * level.cols + level.centre[0];
  const buildings: (Building | null)[] = Array(level.cols * level.rows).fill(null);
  buildings[core] = build('core');
  const cafes = (level.cafes ?? []).map(([x, y]) => y * level.cols + x);
  for (const tile of cafes) buildings[tile] = build('cafe');
  const flocks = level.flocks.map(({ at, size, sides }) => {
    const pool = [...level.sides];
    const chosen = Array.from({ length: sides }, () => pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    return { at, size, sides: chosen };
  });
  return {
    cards: [], mods: combine([]), offer: null, offers: cards ? offers(level) : [], deck: createRng(seed + 77777), rerolls: REROLLS, again: 0, double: -1, clouds: [],
    level, core, cafes, corePay: SPECS.core.pay + Math.round(D.CLEAN_BONUS * cleanliness),
    tick: 0, money: level.startMoney, buildings, pigeons: [], guests: [], guestCount: 0, outcome: 'playing', clapReady: 0, partyUntil: 0, partyReady: 0, sore: 0, scared: 0, claps: 0,
    earned: 0, served: 0, overruns: 0, scrubs: 0, brush: [], brushed: 0, swept: 0, wages: 0, fame: D.FAME.start, waited: D.FAME.waits[1] * TPS, joys: 0, visits: 0, noises: [],
    dirt: new Uint8Array(buildings.length), flocks, effects: [], rng, spawnDebt: 0, flow: null,
  };
}

/** Puts a card into force. */
export function take(s: Siege, id: CardId): void {
  if (!nextRank(s.cards, id)) return;
  s.cards.push(id);
  s.mods = combine(s.cards);
  for (const f of s.flocks) if (f.at > seconds(s)) f.size = Math.round(f.size * GROWTH);
  const next = nextFlock(s);
  if (id !== 'rush' || !next) return;
  next.size = Math.round(next.size * RUSH);
  s.double = s.offers.find((at) => at > next.at) ?? -1;
}

/** Takes one of the cards on offer, and time goes on. */
export function choose(s: Siege, id: CardId): boolean {
  if (!s.offer?.includes(id)) return false;
  s.offer = null;
  take(s, id);
  if (s.again > 0) {
    s.again--;
    s.offer = propose(s);
  }
  return true;
}

function propose(s: Siege, not: CardId[] = []): CardId[] | null {
  const standing = new Set(s.buildings.flatMap((b) => (b ? [b.kind] : [])));
  const found = draw(s.level, s.cards, standing, !s.offers.some((at) => at > seconds(s)), s.deck, not);
  return found.length ? found : null;
}

/** Asks for other cards. */
export function reroll(s: Siege): boolean {
  if (!s.offer || s.rerolls <= 0) return false;
  const others = propose(s, s.offer);
  if (!others) return false;
  s.rerolls--;
  s.offer = others;
  return true;
}

export const clapRadius = (s: Siege): number => D.CLAP_RADIUS + s.mods.clapReach;

/** The tile in front of something, or -1 at the edge. */
export function ahead({ cols, rows }: Level, tile: number, facing: Facing): number {
  const x = (tile % cols) + AHEAD[facing][0];
  const y = Math.floor(tile / cols) + AHEAD[facing][1];
  return x < 0 || y < 0 || x >= cols || y >= rows ? -1 : y * cols + x;
}

const FACINGS: Facing[] = [0, 1, 2, 3];
const workingTable = (s: Siege, tile: number): boolean => {
  const b = s.buildings[tile];
  return b?.kind === 'table' && !b.overrun;
};
/** Whether a chair on this tile, turned like this, faces a table that works. */
export const atTable = (s: Siege, tile: number, facing: Facing): boolean => workingTable(s, ahead(s.level, tile, facing));
/** Which way a chair on this tile turns by itself. */
export const towardsTable = (s: Siege, tile: number): Facing | undefined => FACINGS.find((f) => atTable(s, tile, f));

/** Whether one of these works close enough to this tile. */
function within(s: Siege, tile: number, kind: 'cake' | 'bin', suits: (b: Building) => boolean = () => true): number {
  const { cols } = s.level;
  let best = -1;
  let range = reachOf(s, kind);
  s.buildings.forEach((b, t) => {
    if (b?.kind !== kind || b.overrun || !suits(b)) return;
    const far = Math.hypot((t % cols) - (tile % cols), Math.floor(t / cols) - Math.floor(tile / cols));
    if (far > range || (far === range && best >= 0)) return;
    range = far;
    best = t;
  });
  return best;
}
export const hasCake = (s: Siege, tile: number): boolean => within(s, tile, 'cake') >= 0;
export const isFull = (b: Building): boolean => b.fill >= D.BIN.holds;
export const party = (s: Siege): boolean => s.tick < s.partyUntil;

/** Twice the money from guests for a while, and twice the pigeons between the flocks. */
export function happyHour(s: Siege): string | null {
  if (!s.level.happyHour) return 'Building management does not allow a happy hour here.';
  if (party(s)) return 'It is happy hour already.';
  if (s.tick < s.partyReady) return `Everybody needs a rest. The next one can start in ${Math.ceil((s.partyReady - s.tick) / TPS)} s.`;
  if (finale(s)) return 'The last flock is here. Nobody is in the mood.';
  if (!s.buildings.some((b) => b?.seated)) return 'A happy hour needs guests.';
  s.partyUntil = s.tick + D.PARTY.lasts * TPS;
  s.partyReady = s.tick + D.PARTY.every * TPS;
  return null;
}

/** What a building on this tile earns every PAY_EVERY seconds right now. */
export function payOf(s: Siege, tile: number): number {
  const b = s.buildings[tile];
  if (!b || b.overrun) return 0;
  if (b.kind === 'core') return s.corePay;
  if (b.kind === 'cafe') return (s.cafes.includes(tile) ? D.CAFE.regulars : 0) + Math.round(b.guests * D.CAFE.pay * generosity(b.joy) * extra(s, tile));
  if (!b.seated) return 0;
  return Math.round(SPECS[b.kind].pay * (atTable(s, tile, b.facing) ? D.AT_TABLE : 1) * generosity(b.joy) * extra(s, tile));
}
/** Cake and happy hour make guests spend more. */
const extra = (s: Siege, tile: number): number => (hasCake(s, tile) ? D.CAKE.pays : 1) * (party(s) ? D.PARTY.pays : 1);

/** Money per second from everything that still works. */
export const income = (s: Siege): number => s.buildings.reduce((sum, _, tile) => sum + payOf(s, tile), 0) / D.PAY_EVERY;

/** How clean the core and all furniture are together, from 0 to 1. Defences do not count. */
export function cleanliness(s: Siege): number {
  let clean = 0;
  let total = 0;
  for (const b of s.buildings) {
    if (!b || !(b.kind === 'core' || SPECS[b.kind].furniture)) continue;
    clean += Math.max(0, b.hp);
    total += SPECS[b.kind].hp;
  }
  return clean / total;
}

export const nextFlock = (s: Siege): Siege['flocks'][number] | undefined => s.flocks.find((f) => f.at > seconds(s));

/** How many of a kind may stand at once. */
export const limit = (s: Siege, kind: Kind): number => (SPECS[kind].most ? Math.max(1, Math.floor(SPECS[kind].most * s.level.id)) : Infinity);
export const standing = (s: Siege, kind: Kind): number => s.buildings.filter((b) => b?.kind === kind).length;
/** What the next one costs. Cafés that were there first do not make it more expensive. */
export const price = (s: Siege, kind: Kind): number => priceAfter(kind, standing(s, kind) - (kind === 'cafe' ? s.cafes.length : 0));
const priceAfter = (kind: Kind, others: number): number => SPECS[kind].cost + SPECS[kind].rise * others;

/** The level ends with its last flock: from then on nobody else joins, and it is won once all of them are gone. */
export const finale = (s: Siege): boolean => seconds(s) >= s.level.end;
export const remaining = (s: Siege): number => s.pigeons.filter((p) => !p.fleeing).length;

/** Each returns null if it worked, otherwise the reason it did not. Without a facing, chairs turn towards a table. */
export function place(s: Siege, kind: Buildable, tile: number, facing?: Facing): string | null {
  if (isWall(s.level, tile)) return 'That is a wall.';
  if (s.buildings[tile]) return 'Something is already there.';
  if (standing(s, kind) >= limit(s, kind)) return `Building management allows only ${limit(s, kind)} of these here.`;
  const cost = price(s, kind);
  if (s.money < cost) return `Not enough money. ${SPECS[kind].name} costs ${cost}.`;
  s.money -= cost;
  s.dirt[tile] = 0;
  s.buildings[tile] = build(kind, facing ?? (kind === 'chair' ? towardsTable(s, tile) : undefined));
  if (kind === 'cafe') s.buildings[tile]!.opens = D.CAFE.opens * TPS;
  if (kind === 'janitor') {
    s.buildings[tile]!.janitor = newJanitor(tile, s.level.cols);
    s.effects.push({ type: 'say', occasion: 'hired', home: tile });
  }
  if (kind === 'table') {
    // Chairs that were waiting for a table turn towards it.
    for (const f of FACINGS) {
      const next = ahead(s.level, tile, f);
      const chair = s.buildings[next];
      if (chair?.kind === 'chair' && !atTable(s, next, chair.facing)) chair.facing = ((f + 2) % 4) as Facing;
    }
  }
  s.flow = null;
  return null;
}

/** Turns something by a quarter, clockwise unless told otherwise. */
export function turn(s: Siege, tile: number, by: 1 | -1 = 1): string | null {
  const b = s.buildings[tile];
  if (!b) return 'Nothing to turn here.';
  if (!SPECS[b.kind].turns) return `${b.kind === 'core' ? s.level.core : SPECS[b.kind].name} looks the same from all sides.`;
  b.facing = ((b.facing + by + 4) % 4) as Facing;
  return null;
}

export const toScrub = (s: Siege, tile: number): boolean => s.brush.some((x) => x.tile === tile);

/** Seconds it takes to scrub this tile. */
export function scrubTime(b: Building | null): number {
  if (!b) return D.SCRUB.ground;
  return (isNest(b) ? D.SCRUB.nest : b.overrun ? D.SCRUB.overrun : D.SCRUB.item) + (b.glows ? D.SCRUB.glowing : 0);
}

/** This tile and its neighbours: the ground is cleaned one brush wide. */
const brushWide = (s: Siege, tile: number): number[] => [tile, ...FACINGS.map((f) => ahead(s.level, tile, f))].filter((t) => t >= 0);

/** Pays for it and puts it on the list. There is only one brush, so everything else has to wait. */
export function scrub(s: Siege, tile: number): string | null {
  const b = s.buildings[tile];
  if (toScrub(s, tile)) return 'Already on the list. There is only one brush.';
  if (!b) {
    if (!brushWide(s, tile).some((t) => s.dirt[t] > 0)) return 'Nothing to scrub here.';
    s.brush.push({ tile, cost: 0 });
    return null;
  }
  if (b.kind === 'core') return `${s.level.core} recovers by itself once it is left alone.`;
  if (b.hp >= SPECS[b.kind].hp && b.fill === 0) return b.kind === 'bin' ? 'That is empty.' : 'That is clean.';
  // Emptying a bin costs only time.
  const cost = b.hp >= SPECS[b.kind].hp ? 0 : scrubCost(b);
  if (s.money < cost) return `Not enough money. Scrubbing this costs ${cost}.`;
  s.money -= cost;
  // Furniture and defences come before the ground, but nothing is left half done.
  const ground = s.brush.findIndex((x, i) => i > 0 && !s.buildings[x.tile]);
  s.brush.splice(ground < 0 ? s.brush.length : ground, 0, { tile, cost });
  return null;
}

/** Works on the list. What somebody else has cleaned meanwhile, or what is gone, costs nothing. */
function brush(s: Siege): void {
  while (s.brush.length > 0) {
    const { tile, cost } = s.brush[0];
    const b = s.buildings[tile];
    // Something that was scrubbed for money and is gone does not become ground.
    const ground = !b && cost === 0;
    const needed = b ? b.hp < SPECS[b.kind].hp || b.fill > 0 : ground && brushWide(s, tile).some((t) => s.dirt[t] > 0);
    if (needed && ++s.brushed < scrubTime(b) * TPS) return;
    if (!needed) s.money += cost;
    else {
      if (ground) wipe(s, tile);
      else sweepUp(s, tile);
      s.scrubs++;
    }
    s.brush.shift();
    s.brushed = 0;
    if (needed) return;
  }
}

/** Cleans the ground, one brush wide: this tile and its neighbours. False if it was clean. */
export function wipe(s: Siege, tile: number): boolean {
  let any = false;
  for (const t of brushWide(s, tile)) {
    if (s.dirt[t] === 0) continue;
    s.dirt[t] = 0;
    any = true;
  }
  return any;
}

/** Makes something as good as new. Whoever sits, naps or works there stays, and everything else about it does, too. */
export function sweepUp(s: Siege, tile: number): void {
  const b = s.buildings[tile]!;
  // Until now the timer counted towards the next pigeon.
  if (b.overrun) b.timer = 0;
  Object.assign(b, { hp: SPECS[b.kind].hp, overrun: false, twigs: 0, nestAge: 0, glows: false, fill: 0 });
  s.flow = null;
}

/** Half of what the last one of its kind did cost. */
export const sellPrice = (s: Siege, b: Building): number =>
  Math.floor((priceAfter(b.kind, standing(s, b.kind) - 1 - (b.kind === 'cafe' ? s.cafes.length : 0)) + (b.treated ? D.DISINFECTANT.cost : 0)) * D.SELL_SHARE);

/** Fills a sprinkler with disinfectant. */
export function disinfect(s: Siege, tile: number): string | null {
  const b = s.buildings[tile];
  const { cost } = D.DISINFECTANT;
  if (!s.level.disinfectant) return 'There is no disinfectant here.';
  if (b?.kind !== 'sprinkler') return 'Disinfectant goes into a sprinkler.';
  if (b.overrun) return 'Scrub it first.';
  if (b.treated) return 'This one already has disinfectant.';
  if (s.money < cost) return `Not enough money. Disinfectant costs ${cost}.`;
  s.money -= cost;
  b.treated = true;
  return null;
}

export function sell(s: Siege, tile: number): string | null {
  const b = s.buildings[tile];
  if (!b) return 'Nothing to sell here.';
  if (b.kind === 'core' || s.cafes.includes(tile)) return 'This is not for sale.';
  if (b.overrun) return 'Nobody buys it in this state. Scrub it first.';
  if (toScrub(s, tile)) return 'It is about to be scrubbed.';
  s.money += sellPrice(s, b);
  s.buildings[tile] = null;
  s.flow = null;
  return null;
}

export function clap(s: Siege, x: number, y: number): boolean {
  if (s.tick < s.clapReady) return false;
  s.claps++;
  s.clapReady = s.tick + Math.round((D.CLAP_EVERY + s.sore) * TPS);
  s.sore = Math.min(D.SORE.most, s.sore + 1);
  s.effects.push({ type: 'ring', by: 'clap', x, y, radius: clapRadius(s) });
  hitAll(s, x, y, clapRadius(s), D.CLAP_HIT * s.mods.scare);
  noise(s, x, y, D.BOTHER.clap);
  if (s.mods.ovation) applaud(s, x, y);
  return true;
}

/** Guests nearby clap along. */
function applaud(s: Siege, x: number, y: number): void {
  s.buildings.forEach((b, t) => {
    const [gx, gy] = [(t % s.level.cols) + 0.5, Math.floor(t / s.level.cols) + 0.5];
    if (!b?.seated || Math.hypot(gx - x, gy - y) > D.OVATION.reach) return;
    hitAll(s, gx, gy, D.OVATION.radius, D.OVATION.hit * s.mods.scare);
    s.effects.push({ type: 'ring', by: 'clap', x: gx, y: gy, radius: D.OVATION.radius });
  });
}

/** Whether the cafés are why a level is lost. */
export const lostCafes = (s: Siege): boolean => s.cafes.length > 0 && s.cafes.every((tile) => s.buildings[tile]!.overrun);

/** Whether it can be scared at all: glowing pigeons mind nothing but disinfectant, and those flying over planters are out of reach. */
const minds = (p: Pigeon, treated = false, high = false): boolean => !p.fleeing && (high || !p.aloft) && (treated || p.breed !== 'glowing');

/** Splats under a pigeon. Outside there are none. */
function splats({ level: { cols, rows }, dirt }: Siege, { x, y }: Pigeon): number {
  return x < 0 || y < 0 || x >= cols || y >= rows ? 0 : dirt[Math.floor(y) * cols + Math.floor(x)];
}

const isWet = (s: Siege, p: Pigeon): boolean => (p.wet ?? 0) > s.tick;
/** Water hits it. */
function splash(s: Siege, p: Pigeon, amount: number): void {
  unsettle(s, p, amount);
  if (s.mods.wetSlow) p.wet = s.tick + D.WET * TPS;
}

function unsettle(s: Siege, p: Pigeon, amount: number): void {
  p.nerve -= amount * (1 - splats(s, p) * D.DROPPINGS.calmer) * (isWet(s, p) ? 1 + s.mods.wetScare : 1);
  if (p.nerve <= 0 && !p.fleeing) {
    p.fleeing = true;
    p.soiling = false;
    s.scared++;
    const drops = p.breed === 'golden' ? D.DROPS.golden : p.breed === 'fat' && s.mods.fatMoney ? D.DROPS.fat : 0;
    if (drops) {
      const amount = drops * s.level.id;
      s.money += amount;
      s.earned += amount;
      s.effects.push({ type: 'loot', amount, x: p.x, y: p.y });
    }
    // Those who flee because of it may scare others in turn.
    if (s.mods.panic) hitAll(s, p.x, p.y, D.PANIC_REACH, s.mods.panic);
  }
}

function hitAll(s: Siege, x: number, y: number, radius: number, amount: number): boolean {
  let any = false;
  for (const p of s.pigeons) {
    if (!minds(p) || Math.hypot(p.x - x, p.y - y) > radius) continue;
    unsettle(s, p, amount);
    any = true;
  }
  return any;
}

const needsTwigs = (b: Building): boolean => isRoost(b) && !isNest(b);

function spawn(s: Siege, side: Side, back: number, breed: Breed): void {
  const { cols, rows } = s.level;
  const all = gate(s.level, side);
  // They land in front of the gaps between planters, if there are any.
  const { outside, prey } = flowOf(s);
  const gaps = all.filter((i) => outside[EDGE[side](s.level, i)] && prey[EDGE[side](s.level, i)] >= 0);
  const open = gaps.length ? gaps : all;
  const spot = s.rng() * open.length;
  const along = open[Math.floor(spot)] + (spot % 1);
  const x = side === 'west' ? -0.5 - back : side === 'east' ? cols + 0.5 + back : along;
  const y = side === 'north' ? -0.5 - back : side === 'south' ? rows + 0.5 + back : along;
  addPigeon(s, x, y, breed);
}

function addPigeon(s: Siege, x: number, y: number, breed: Breed): void {
  s.pigeons.push({
    x, y, ox: (s.rng() - 0.5) * 0.7, oy: (s.rng() - 0.5) * 0.7,
    nerve: BIRDS[breed].nerve, breed, fleeing: false, soiling: false, left: false,
  });
}

/** Where crumbs end up: on the ground or in which bin. Counted in guests who drop them. */
function litter(s: Siege): { loose: number; bins: Map<number, number> } {
  const bins = new Map<number, number>();
  let loose = 0;
  s.buildings.forEach((b, tile) => {
    if (!b) return;
    if (b.kind === 'bin' && !b.overrun && isFull(b)) loose += D.BIN.overflow;
    const guests = Math.max(b.guests, Number(b.seated));
    if (guests === 0) return;
    const amount = guests * (hasCake(s, tile) ? D.CAKE.crumbs : 1);
    const bin = within(s, tile, 'bin', (x) => !isFull(x));
    if (bin < 0) loose += amount;
    else bins.set(bin, (bins.get(bin) ?? 0) + amount);
  });
  return { loose, bins };
}

/** Pigeons per second that only come because of what seated guests drop. */
export const crumbs = (s: Siege): number => litter(s).loose * s.level.crumbs * (party(s) ? D.PARTY.pigeons : 1);

function arrivals(s: Siege): void {
  const now = seconds(s);
  const { trickle, sides, gangs } = s.level;
  const special = s.level.special.filter((x) => now >= x.from).map((x) => (x.breed === 'fat' ? { ...x, share: x.share * s.mods.fat } : x));
  const breed = (i: number): Breed => special.find((x) => (i + 1) % Math.round(1 / x.share) === 0)?.breed ?? 'regular';
  const more = party(s) ? D.PARTY.pigeons : 1;
  if (now >= D.FIRST_PIGEON && !finale(s)) s.spawnDebt += ((trickle[0] + (trickle[1] * now) / 60) * more + crumbs(s)) / TPS;
  // A few friends who arrive together, unannounced, between the flocks.
  if (!finale(s) && s.spawnDebt > -10 && s.tick > 0 && s.tick % (gangs.every * TPS) === 0) {
    // Never twice in a row from the same side, so that one clap cannot wait for them.
    const others = sides.length > 1 ? sides.filter((x) => x !== s.gangFrom) : sides;
    const side = others[Math.floor(s.rng() * others.length)];
    s.gangFrom = side;
    const size = Math.round((gangs.size + (gangs.grows * now) / 60) * more * GROWTH ** s.cards.length);
    for (let i = 0; i < size; i++) spawn(s, side, s.rng() * 2, breed(i + Math.floor(now)));
  }
  while (s.spawnDebt >= 1 && !finale(s)) {
    s.spawnDebt--;
    spawn(s, sides[Math.floor(s.rng() * sides.length)], 0, special.find((x) => s.rng() < x.share)?.breed ?? 'regular');
  }
  for (const flock of s.flocks) {
    if (s.tick !== flock.at * TPS) continue;
    for (let i = 0; i < flock.size; i++) spawn(s, flock.sides[i % flock.sides.length], s.rng() * 7, breed(i));
    for (let i = 0; i < s.mods.golden; i++) spawn(s, flock.sides[0], 3, 'golden');
    const home = s.buildings.findIndex((b) => b?.janitor);
    if (home >= 0) s.effects.push({ type: 'say', occasion: 'flock', home });
  }
}

function moveTo(p: Pigeon, x: number, y: number, speed: number): void {
  const dx = x - p.x;
  const dy = y - p.y;
  const far = Math.hypot(dx, dy);
  if (Math.abs(dx) > 0.05) p.left = dx < 0;
  const step = Math.min(far, speed / TPS);
  if (far > 0) {
    p.x += (dx / far) * step;
    p.y += (dy / far) * step;
  }
}

/** Flies straight to the closest guest without a parasol. False if there is none. */
function raid(s: Siege, p: Pigeon, exposed: number[]): boolean {
  const { cols } = s.level;
  const far = (t: number): number => Math.hypot((t % cols) + 0.5 - p.x, Math.floor(t / cols) + 0.5 - p.y);
  let target = -1;
  for (const t of exposed) if (s.buildings[t]!.seated && (target < 0 || far(t) < far(target))) target = t;
  if (target < 0) return false;
  if (far(target) > 0.3) {
    moveTo(p, (target % cols) + 0.5, Math.floor(target / cols) + 0.5, BIRDS.gull.walk);
    return true;
  }
  const host = s.buildings[target]!;
  host.joy -= D.SNATCH / Math.max(1, host.guests);
  p.loot = true;
  p.fleeing = true;
  s.effects.push({ type: 'snatch', tile: target });
  return true;
}

/** Dirt on whatever a pigeon has reached. */
function soil(s: Siege, p: Pigeon, b: Building): void {
  p.soiling = true;
  b.hp -= (BIRDS[p.breed].soil * (b.kind === 'lot' ? D.LOT.soils : 1) * (p.aim === undefined ? 1 : D.ANGRY) * s.mods.dirt) / TPS;
  if (p.breed === 'glowing') b.glows = true;
}

/** Where a pigeon has to fly because planters are in the way, or -1 if it can walk. */
function overPlanters(s: Siege, p: Pigeon, here: number, { outside, prey, sealed: shut }: Flow): number {
  const b = s.buildings[here];
  if (b && isPrey(b)) return -1;
  const all = shut.length && outside[here] ? shut : prey[here] < 0 ? s.buildings.flatMap((x, t) => (x && isPrey(x) ? [t] : [])) : [];
  const { cols } = s.level;
  const far = (t: number): number => Math.hypot((t % cols) + 0.5 - p.x, Math.floor(t / cols) + 0.5 - p.y);
  return all.reduce((best, t) => (best < 0 || far(t) < far(best) ? t : best), -1);
}

/** Near strips it loses its way now and then, and walks back where it came from. True while it does. */
function dance(s: Siege, p: Pigeon, here: number, near: boolean, speed: number): boolean {
  const trail = (p.trail ??= []);
  if (near && s.tick >= (p.sober ?? 0)) {
    p.giddy = s.tick + D.GIDDY.lasts * TPS;
    p.sober = p.giddy + D.GIDDY.rests * TPS;
  }
  if ((p.giddy ?? 0) <= s.tick) {
    if (trail.at(-1) !== here) trail.push(here);
    if (trail.length > 12) trail.shift();
    return false;
  }
  while (trail.at(-1) === here) trail.pop();
  const back = trail.at(-1);
  if (back !== undefined) moveTo(p, (back % s.level.cols) + 0.5 + p.ox, Math.floor(back / s.level.cols) + 0.5 + p.oy, speed);
  return true;
}

function movePigeon(s: Siege, p: Pigeon, flow: Flow, strips: [x: number, y: number][], exposed: number[]): void {
  if (p.fleeing) {
    p.x += ((p.left ? -1 : 1) * D.FLEE * 0.5) / TPS;
    p.y -= D.FLEE / TPS;
    return;
  }
  p.soiling = false;
  if ((p.stiff ?? 0) > s.tick) return;
  if (p.breed === 'gull' && raid(s, p, exposed)) return;
  const { cols, rows } = s.level;
  const col = (tile: number): number => tile % cols;
  const row = (tile: number): number => Math.floor(tile / cols);
  const { walk } = BIRDS[p.breed];
  if (p.aim !== undefined) {
    const b = s.buildings[p.aim];
    const [x, y] = [col(p.aim) + 0.5, row(p.aim) + 0.5];
    p.aloft = !!b && !b.overrun && Math.hypot(x - p.x, y - p.y) > 0.8;
    if (!b || b.overrun) p.aim = undefined;
    else if (p.aloft) return moveTo(p, x, y, walk * D.HOP);
    else return soil(s, p, b);
  }
  const c = Math.floor(p.x);
  const r = Math.floor(p.y);
  const outside = c < 0 || c >= cols || r < 0 || r >= rows;
  const reach = reachOf(s, 'strips');
  const near = strips.some(([x, y]) => Math.hypot(p.x - x, p.y - y) <= reach);
  const speed = walk * (isWet(s, p) ? 1 - s.mods.wetSlow : 1) * (1 + splats(s, p) * D.DROPPINGS.faster) * (near ? D.SLOW * s.mods.strips : 1);
  if (outside) {
    moveTo(p, Math.min(cols - 0.5, Math.max(0.5, p.x)), Math.min(rows - 0.5, Math.max(0.5, p.y)), speed);
    return;
  }
  const here = r * cols + c;
  const under = s.buildings[here];
  const over = overPlanters(s, p, here, flow);
  if (over >= 0) {
    p.aim = over;
    p.aloft = true;
    return;
  }
  if (s.mods.disco && dance(s, p, here, near, speed)) return;
  // Whoever walks past planters leaves something on them.
  let pricked = false;
  for (const t of [here - 1, here + 1, here - cols, here + cols]) {
    const b = s.buildings[t];
    if (b?.kind !== 'planter' || Math.abs((t % cols) - c) > 1) continue;
    b.hp -= (BIRDS[p.breed].soil * D.BRUSHES * s.mods.dirt * s.mods.planterDirt) / TPS;
    pricked = true;
  }
  if (pricked && s.mods.cactus && minds(p)) unsettle(s, p, (s.mods.cactus * s.mods.scare) / TPS);
  if (p.fleeing) return;
  if (!under && s.dirt[here] < D.DROPPINGS.most && s.rng() < D.DROPPINGS.rate / TPS) s.dirt[here]++;
  if (p.breed === 'builder' && under && needsTwigs(under)) {
    // Its work is done. From now on it is a pigeon like any other.
    p.breed = 'regular';
    under.twigs++;
    if (isNest(under)) s.flow = null;
  }
  const way = p.breed === 'builder' && flow.roosts && flow.roosts[here] >= 0 ? flow.roosts : flow.work;
  // Something may have been built right on top of it.
  const target = under && !under.overrun && under.kind !== 'planter' ? here : way[here];
  if (target < 0) return;
  const b = s.buildings[target];
  if (b && !b.overrun) {
    p.left = target === here ? p.left : col(target) + 0.5 < p.x;
    soil(s, p, b);
    // Step up close instead of stopping in the middle of the neighbouring tile.
    if (target !== here && Math.hypot(col(target) + 0.5 - p.x, row(target) + 0.5 - p.y) > 0.9) {
      moveTo(p, col(target) + 0.5, row(target) + 0.5, speed);
    }
    return;
  }
  moveTo(p, col(target) + 0.5 + p.ox, row(target) + 0.5 + p.oy, speed);
}

function work(s: Siege, b: Building, tile: number): void {
  const x = (tile % s.level.cols) + 0.5;
  const y = Math.floor(tile / s.level.cols) + 0.5;
  b.timer++;
  if (b.opens > 0 && !b.overrun) b.opens--;
  if (b.janitor) {
    pay(s, b.janitor);
    toil(s, tile, b.janitor);
  }
  if (b.overrun) {
    lure(s, b, x, y);
    return;
  }
  if (payOf(s, tile) > 0 && b.timer >= D.PAY_EVERY * TPS) payday(s, b, tile);
  if (b.treated) clean(s, b, tile);
  if (b.cat) prowl(s, b, b.cat, x, y);
  const attack = ATTACKS[b.kind];
  if (!attack) return;
  const power = strength(s, b.kind);
  if (b.timer < power.every * TPS || !attack(s, b, { x, y, tile }, power)) return;
  b.timer = 0;
  noise(s, x, y, power.noise);
}

/** Roosts call for more pigeons, and nests hatch some. */
function lure(s: Siege, b: Building, x: number, y: number): void {
  // Once the last flock is here, nobody calls for more.
  if (finale(s)) return;
  if (isRoost(b) && b.timer >= D.ROOST_EVERY * TPS) {
    b.timer = 0;
    addPigeon(s, x, y, 'regular');
  }
  if (!isNest(b)) return;
  b.nestAge++;
  if (isHatched(b) && (b.nestAge - D.HATCH * TPS) % (D.RESIDENT_EVERY * TPS) === 0) addPigeon(s, x, y, 'resident');
}

function payday(s: Siege, b: Building, tile: number): void {
  b.timer = 0;
  const amount = payOf(s, tile);
  s.money += amount;
  s.earned += amount;
  for (const x of s.buildings) if (x?.janitor) x.janitor.due += amount * D.JANITOR.wage;
  // Everyone in a café tells others about it.
  for (let i = 0; i < Math.max(b.guests, Number(b.seated)); i++) recommend(s, b.joy);
  s.effects.push({ type: 'pay', tile, amount });
}

/** One attack, as soon as it is ready again. True if it found somebody: then it makes its noise and has to get ready once more. */
type Attack = (s: Siege, b: Building, at: { x: number; y: number; tile: number }, power: Strength) => boolean;

/** How everything that defends does it. What is not in here just stands there. */
const ATTACKS: Partial<Record<Kind, Attack>> = {
  // The owl works all the time, so a ring for each hit would only flicker.
  owl: (s, _, { x, y, tile }, { radius, hit }) => {
    if (s.mods.stare) stare(s, x, y, radius, tile);
    return hitAll(s, x, y, radius, hit);
  },
  radio: (s, _, { x, y }, { radius, hit }) => {
    if (!hitAll(s, x, y, radius, hit)) return false;
    s.effects.push({ type: 'ring', by: 'radio', x, y, radius });
    return true;
  },
  hose: (s, b, { x, y, tile }, { radius, hit }) => {
    const [dx, dy] = AHEAD[b.facing];
    let any = false;
    for (const p of s.pigeons) {
      const along = (p.x - x) * dx + (p.y - y) * dy;
      const beside = Math.abs((p.x - x) * dy) + Math.abs((p.y - y) * dx);
      if (!minds(p) || along < 0 || along > radius + 0.5 || beside > D.JET) continue;
      splash(s, p, hit);
      any = true;
    }
    if (any) s.effects.push({ type: 'jet', tile, facing: b.facing });
    return any;
  },
  kite: (s, _, { x, y, tile }, { radius, hit }) => {
    const [nearest] = closest(s, x, y, radius, 'gull', (p) => minds(p, false, true));
    if (!nearest) return false;
    unsettle(s, nearest, hit);
    s.effects.push({ type: 'swoop', tile, x: nearest.x, y: nearest.y });
    return true;
  },
  sprinkler: (s, b, { x, y, tile }, { radius, hit }) => {
    const near = closest(s, x, y, radius, 'glowing', (p) => minds(p, b.treated));
    const { weaker, glowing } = D.DISINFECTANT;
    for (const p of near.slice(0, 1 + s.mods.targets)) {
      // The one before may have scared it off already.
      if (p.fleeing) continue;
      splash(s, p, b.treated ? hit * weaker * (p.breed === 'glowing' ? glowing : 1) : hit);
      s.effects.push({ type: 'water', tile, x: p.x, y: p.y });
    }
    return near.length > 0;
  },
};

/** Everybody in reach, closest first, but all of the breed it is meant for before anybody else. */
function closest(s: Siege, x: number, y: number, radius: number, first: Breed, suits: (p: Pigeon) => boolean): Pigeon[] {
  const near: { p: Pigeon; order: number }[] = [];
  for (const p of s.pigeons) {
    const far = suits(p) ? Math.hypot(p.x - x, p.y - y) : Infinity;
    if (far <= radius) near.push({ p, order: p.breed === first ? far - 100 : far });
  }
  return near.sort((a, b) => a.order - b.order).map(({ p }) => p);
}

/** Pigeons it looks at cannot move for a moment. Owls next to each other take turns. */
function stare(s: Siege, x: number, y: number, radius: number, tile: number): void {
  if (Math.floor(s.tick / (SPECS.owl.every * TPS) + tile) % (D.STARE.every / SPECS.owl.every)) return;
  const near = s.pigeons.filter((p) => minds(p) && (p.stiff ?? 0) <= s.tick && Math.hypot(p.x - x, p.y - y) <= radius);
  for (const p of near.slice(0, D.STARE.most)) p.stiff = s.tick + D.STARE.lasts * TPS;
}

/** He takes his share of what came in since the last payday, so there is always enough for it. */
function pay(s: Siege, j: Janitor): void {
  if (s.tick % (D.JANITOR.payday * TPS) !== 0) return;
  const amount = Math.min(s.money, Math.floor(j.due));
  if (amount <= 0) return;
  j.due -= amount;
  s.money -= amount;
  s.wages += amount;
  s.effects.push({ type: 'wage', amount, x: j.x, y: j.y });
}

/** Ends the glow of the closest thing in reach, now and then. */
function clean(s: Siege, b: Building, tile: number): void {
  b.cleaned++;
  if (b.cleaned < D.DISINFECTANT.every * TPS) return;
  const { cols } = s.level;
  const far = (t: number): number => Math.hypot((t % cols) - (tile % cols), Math.floor(t / cols) - Math.floor(tile / cols));
  const [closest] = s.buildings
    .flatMap((x, t) => (x?.glows && !x.overrun && far(t) <= reachOf(s, 'sprinkler') ? [t] : []))
    .sort((p, q) => far(p) - far(q));
  if (closest === undefined) {
    // Searching the whole map in every step would be slow.
    b.cleaned -= TPS / 4;
    return;
  }
  b.cleaned = 0;
  s.buildings[closest]!.glows = false;
  s.effects.push({ type: 'clean', from: tile, tile: closest });
}

/** The cat naps, runs to where the most pigeons are, scares them and walks back. */
function prowl(s: Siege, b: Building, cat: NonNullable<Building['cat']>, x: number, y: number): void {
  const { radius, every, hit, noise: loud } = strength(s, 'cat');
  if (cat.mood === 'nap') {
    if (b.timer < every * TPS) return;
    const near = s.pigeons.filter((p) => minds(p) && Math.hypot(p.x - x, p.y - y) <= radius);
    // Comparing everyone with everyone would be slow, and the first thirty are a good enough guess.
    const crowd = (p: Pigeon): number => near.filter((q) => Math.hypot(p.x - q.x, p.y - q.y) <= D.POUNCE).length;
    let most = 0;
    for (const p of near.slice(0, 30)) {
      const size = crowd(p);
      if (size > most) {
        most = size;
        cat.toX = p.x - x;
        cat.toY = p.y - y;
      }
    }
    if (most > 0) cat.mood = 'out';
    return;
  }
  const out = cat.mood === 'out';
  const [dx, dy] = out ? [cat.toX - cat.x, cat.toY - cat.y] : [-cat.x, -cat.y];
  const far = Math.hypot(dx, dy);
  const pace = (out ? D.CAT_RUN : D.CAT_RUN / 2) / TPS;
  if (far > pace) {
    cat.x += (dx / far) * pace;
    cat.y += (dy / far) * pace;
    return;
  }
  cat.x += dx;
  cat.y += dy;
  if (out) {
    const far = (p: Pigeon): number => Math.hypot(p.x - x - cat.x, p.y - y - cat.y);
    s.pigeons
      .filter((p) => minds(p) && far(p) <= D.POUNCE)
      .sort((p, q) => far(p) - far(q))
      .slice(0, D.CAT_MOST + s.mods.leap)
      .forEach((p) => unsettle(s, p, hit));
    if (s.mods.tuna) {
      s.clouds.push({ x: x + cat.x, y: y + cat.y, until: s.tick + D.CLOUD.lasts * TPS });
      s.effects.push({ type: 'cloud', x: x + cat.x, y: y + cat.y });
    }
    s.effects.push({ type: 'ring', by: 'cat', x: x + cat.x, y: y + cat.y, radius: D.POUNCE });
    noise(s, x + cat.x, y + cat.y, loud);
    cat.mood = 'back';
  } else {
    cat.mood = 'nap';
    b.timer = 0;
  }
}

/** Moves the game on by 1/20 second. Changes the given state: hundreds of pigeons are too many to copy. */
export function step(s: Siege): void {
  if (s.outcome !== 'playing' || s.offer) return;
  s.tick++;
  s.sore = Math.max(0, s.sore - D.SORE.recovers / TPS);
  arrivals(s);
  for (const [tile, amount] of litter(s).bins) s.buildings[tile]!.fill = Math.min(D.BIN.holds, s.buildings[tile]!.fill + amount / TPS);
  const flow = flowOf(s);
  const before = s.buildings[s.core]!.hp;
  const strips = s.buildings.flatMap((b, tile): [number, number][] =>
    b?.kind === 'strips' && !b.overrun ? [[(tile % s.level.cols) + 0.5, Math.floor(tile / s.level.cols) + 0.5]] : [],
  );
  const exposed = s.pigeons.some((p) => p.breed === 'gull') ? s.buildings.flatMap((b, tile) => (b?.seated && !shaded(s, tile) ? [tile] : [])) : [];
  for (const p of s.pigeons) movePigeon(s, p, flow, strips, exposed);
  const sky = -2 - (s.level.margin?.top ?? 0);
  s.pigeons = s.pigeons.filter((p) => !p.fleeing || p.y > sky);
  s.buildings.forEach((b, tile) => {
    if (!b) return;
    if (b.glows && !b.overrun) b.hp -= D.GLOW / TPS;
    if (!b.overrun && b.hp <= 0) {
      s.overruns++;
      s.flow = null;
      s.effects.push({ type: 'overrun', tile });
      if (b.kind === 'planter') {
        s.buildings[tile] = null;
        return;
      }
      b.hp = 0;
      b.overrun = true;
      b.timer = 0;
      if (b.cat) b.cat = { mood: 'nap', x: 0, y: 0, toX: 0, toY: 0 };
    }
    work(s, b, tile);
  });
  s.clouds = s.clouds.filter((c) => c.until > s.tick);
  if (s.tick % (TPS / 2) === 0) for (const { x, y } of s.clouds) hitAll(s, x, y, D.CLOUD.radius, D.CLOUD.hit * s.mods.scare);
  brush(s);
  feel(s);
  moveGuests(s);
  const core = s.buildings[s.core]!;
  if (core.overrun || lostCafes(s)) s.outcome = 'lost';
  else if (finale(s) && remaining(s) === 0) s.outcome = 'won';
  else if (core.hp === before) core.hp = Math.min(SPECS.core.hp, core.hp + 1 / TPS);
  if (s.outcome === 'playing' && s.offers.some((at) => at * TPS === s.tick)) {
    s.offer = propose(s);
    s.again = Number(s.double * TPS === s.tick);
  }
}
