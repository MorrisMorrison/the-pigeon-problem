import type { Breed, Kind } from './data';
import type { Level } from './levels';
import type { Rng } from './rng';

/** What cards change. Everything that starts at 1 is multiplied, everything that starts at 0 is added. */
export const PLAIN = {
  /** Nerve that everything takes, and dirt that everything collects. */
  scare: 1, dirt: 1,
  /** More pigeons per spray. */
  targets: 0,
  /** More pigeons per leap of a cat, and whether it leaves a cloud. */
  leap: 0, tuna: 0,
  /** Whether owls freeze pigeons. */
  stare: 0,
  /** Speed near strips, and whether pigeons lose their way there. */
  strips: 1, disco: 0,
  clapReach: 0, ovation: 0,
  /** Dirt that planters collect, and nerve per second they take from whoever walks past. */
  planterDirt: 1, cactus: 0,
  /** How much slower wet pigeons walk, and how much more easily they scare. */
  wetSlow: 0, wetScare: 0,
  /** Nerve that a fleeing pigeon takes from those next to it. */
  panic: 0,
  /** Share of fat pigeons, whether they drop money, and golden pigeons per flock. */
  fat: 1, fatMoney: 0, golden: 0,
};
/** How much better an item gets: further reach is added, hits and the time between them are multiplied. */
export interface Boost { radius?: number; hit?: number; every?: number }
export type Mods = typeof PLAIN & { items: Partial<Record<Kind, Boost>> };

export interface Rank {
  /** A transformation has a name of its own. */
  name?: string;
  text: string;
  mods?: Partial<typeof PLAIN>;
  /** Better values for what the card is about. */
  boost?: Boost;
}

export interface Card {
  name: string;
  /** Deals make things harder first. */
  deal?: boolean;
  /** Only where this can be built, and more often once it stands. */
  item?: Kind;
  /** Only where such pigeons come. */
  breed?: Breed;
  /** One after the other. */
  ranks: Rank[];
}

export const CARDS = {
  nozzle: {
    name: 'Extra nozzle', item: 'sprinkler',
    ranks: [
      { text: 'Sprinklers hit 2 pigeons at once.', mods: { targets: 1 } },
      { text: 'Sprinklers hit 3 pigeons at once.', mods: { targets: 1 } },
      { name: 'Lawn storm', text: 'Sprinklers hit everybody in reach at once.', mods: { targets: 1000 } },
    ],
  },
  cat: {
    name: 'Cat food', item: 'cat',
    ranks: [
      { text: 'Cats nap 30% shorter and scare 4 more pigeons per leap.', boost: { every: 0.7 }, mods: { leap: 4 } },
      { text: 'Another 30% shorter, another 4 more pigeons.', boost: { every: 0.7 }, mods: { leap: 4 } },
      { name: 'Bad tuna', text: 'Every leap leaves a cloud behind. Nobody stays in it for long.', mods: { tuna: 1 } },
    ],
  },
  owl: {
    name: 'Evil eye', item: 'owl',
    ranks: [
      { text: 'Owls reach 0.4 tiles further and scare 50% more.', boost: { radius: 0.4, hit: 1.5 } },
      { text: 'Another 0.4 tiles and another 50%.', boost: { radius: 0.4, hit: 1.5 } },
      { name: 'Head turns', text: 'Every 2 seconds owls stare 3 pigeons stiff.', mods: { stare: 1 } },
    ],
  },
  strips: {
    name: 'Longer strips', item: 'strips',
    ranks: [
      { text: 'Pigeons near strips walk another 20% slower.', mods: { strips: 0.8 } },
      { text: 'And another 20% slower.', mods: { strips: 0.8 } },
      { name: 'Disco', text: 'Pigeons near strips forget where they were going and walk back for a while.', mods: { disco: 1 } },
    ],
  },
  hands: {
    name: 'Big hands',
    ranks: [
      { text: 'Clapping reaches 0.4 tiles further.', mods: { clapReach: 0.4 } },
      { text: 'Another 0.4 tiles.', mods: { clapReach: 0.4 } },
      { name: 'Standing ovation', text: 'Guests close to where you clap join in and scare pigeons around them.', mods: { ovation: 1 } },
    ],
  },
  planter: {
    name: 'Hardy plants', item: 'planter',
    ranks: [
      { text: 'Planters get dirty 40% slower.', mods: { planterDirt: 0.6 } },
      { text: 'Another 40% slower.', mods: { planterDirt: 0.6 } },
      { name: 'Cactus', text: 'Planters scare everybody who walks past.', mods: { cactus: 3 } },
    ],
  },
  wet: {
    name: 'Wet feathers',
    ranks: [
      { text: 'Water makes pigeons 15% slower and 15% easier to scare for 3 seconds.', mods: { wetSlow: 0.15, wetScare: 0.15 } },
      { text: 'Now 30% slower and 30% easier.', mods: { wetSlow: 0.15, wetScare: 0.15 } },
      { name: 'Soaked', text: 'Now 50% slower and 50% easier.', mods: { wetSlow: 0.2, wetScare: 0.2 } },
    ],
  },
  panic: {
    name: 'Mass panic',
    ranks: [
      { text: 'A pigeon that flees scares those next to it a little.', mods: { panic: 1 } },
      { text: 'Twice as much.', mods: { panic: 1 } },
      { name: 'Stampede', text: 'Twice as much again. One may start an avalanche.', mods: { panic: 2 } },
    ],
  },
  scare: {
    name: 'Bad reputation',
    ranks: [
      { text: 'Everything scares pigeons 15% more.', mods: { scare: 1.15 } },
      { text: 'Another 15%.', mods: { scare: 1.15 } },
      { text: 'Another 15%.', mods: { scare: 1.15 } },
    ],
  },
  varnish: {
    name: 'Fresh varnish',
    ranks: [
      { text: 'Everything gets dirty 20% slower.', mods: { dirt: 0.8 } },
      { text: 'Another 20%.', mods: { dirt: 0.8 } },
      { text: 'Another 20%.', mods: { dirt: 0.8 } },
    ],
  },
  fat: { name: 'Fat season', deal: true, breed: 'fat', ranks: [{ text: 'Twice as many fat pigeons, but each drops money when it flees.', mods: { fat: 2, fatMoney: 1 } }] },
  golden: { name: 'Golden pigeon', deal: true, ranks: [{ text: 'One comes with every flock. It is fast, and worth a lot if you scare it.', mods: { golden: 1 } }] },
  rush: { name: 'Rush hour', deal: true, ranks: [{ text: 'The next flock is 50% larger. After it you choose twice.' }] },
} satisfies Record<string, Card>;
export type CardId = keyof typeof CARDS;
export const cardOf = (id: CardId): Card => CARDS[id];
const IDS = Object.keys(CARDS) as CardId[];

/** So many to choose from, and so often per level one can ask for others. */
export const CHOICES = 3;
export const REROLLS = 1;
/** Seconds after a flock until there is a choice. By then the worst is over. */
export const OFFERED = 30;
/** Every card makes all pigeons still to come so many times more. */
export const GROWTH = 1.08;
export const RUSH = 1.5;

/** When there is a choice in this level: after every flock but the last one. */
export const offers = (level: Level): number[] => level.flocks.slice(0, -1).map(({ at }) => at + OFFERED);

export const rankOf = (held: CardId[], id: CardId): number => held.filter((x) => x === id).length;
/** What taking this card would bring now, or null if there is nothing left. */
export const nextRank = (held: CardId[], id: CardId): Rank | null => cardOf(id).ranks[rankOf(held, id)] ?? null;

/** Everything held together. A card held twice counts with its first two ranks. */
export function combine(held: CardId[]): Mods {
  const mods: Mods = { ...PLAIN, items: {} };
  held.forEach((id, i) => {
    const { item, ranks } = cardOf(id);
    const { mods: more = {}, boost } = ranks[rankOf(held.slice(0, i), id)];
    if (item && boost) {
      const { radius = 0, hit = 1, every = 1 } = mods.items[item] ?? {};
      mods.items[item] = { radius: radius + (boost.radius ?? 0), hit: hit * (boost.hit ?? 1), every: every * (boost.every ?? 1) };
    }
    for (const [key, value] of Object.entries(more) as [keyof typeof PLAIN, number][]) {
      if (PLAIN[key] === 1) mods[key] *= value;
      else mods[key] += value;
    }
  });
  return mods;
}

/** Three different ones that lead somewhere, at most one of them a deal. What stands already or is held already comes up more often. */
export function draw(level: Level, held: CardId[], standing: Set<Kind>, last: boolean, rng: Rng, not: CardId[] = []): CardId[] {
  const suits = (id: CardId): boolean => {
    const { item, breed } = cardOf(id);
    if (!nextRank(held, id) || not.includes(id) || (id === 'rush' && last)) return false;
    return (!item || level.items.some((x) => x === item)) && (!breed || level.special.some((x) => x.breed === breed));
  };
  const weight = (id: CardId): number => {
    const { item } = cardOf(id);
    return (item && !standing.has(item) ? 0.4 : 1) * (held.includes(id) ? 2 : 1);
  };
  let deck = IDS.filter(suits);
  const found: CardId[] = [];
  while (found.length < CHOICES && deck.length) {
    let spot = rng() * deck.reduce((sum, id) => sum + weight(id), 0);
    const id = deck.find((x) => (spot -= weight(x)) < 0) ?? deck[deck.length - 1];
    found.push(id);
    deck = deck.filter((x) => x !== id && !(cardOf(id).deal && cardOf(x).deal));
  }
  return found;
}
