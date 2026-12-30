import type { Level } from './levels';
import type { Rng } from './rng';

/** What cards change. Everything that starts at 1 is multiplied, everything that starts at 0 is added. */
export const PLAIN = {
  /** What guests pay, what they drop, and how much any noise bothers them. */
  pay: 1, crumbs: 1, noise: 1,
  sprinklerReach: 0, sprinklerNoise: 1,
  owlReach: 0, owlPrice: 1,
  /** How fast pigeons walk near strips, compared with otherwise, and what strips cost. */
  strips: 1, stripsPrice: 1,
  /** Seconds to scrub, how fast hands recover, tiles and seconds added to a clap. */
  scrub: 1, hands: 1, clapReach: 0, clapWait: 0,
  /** Cats allowed on top, and how long they nap. */
  cats: 0, nap: 1,
  /** Nerve of fat pigeons, and the sizes of flocks still to come and of groups between them. */
  fat: 1, flocks: 1, gangs: 1,
  furniturePrice: 1, defencePrice: 1,
  /** How fast pigeons soil it. */
  furnitureDirt: 1, defenceDirt: 1,
  /** The janitor's breaks and wage. */
  breaks: 1, wage: 1,
  /** Paid once, as a share of the money the level starts with. */
  grant: 0,
};
export type Mods = typeof PLAIN;

export interface Card {
  name: string;
  good: string;
  bad: string;
  mods: Partial<Mods>;
  /** Where it makes sense. Everywhere if missing. */
  suits?: (level: Level) => boolean;
}

export const CARDS = {
  water: { name: 'Water pressure', good: 'Sprinklers reach 1 tile further.', bad: 'They annoy guests 25% more.', mods: { sprinklerReach: 1, sprinklerNoise: 1.25 } },
  buffet: { name: 'All you can eat', good: 'Guests pay 25% more.', bad: 'They drop two and a half times the crumbs.', mods: { pay: 1.25, crumbs: 2.5 } },
  gloves: { name: 'Thick gloves', good: 'Your hands recover twice as fast after clapping.', bad: 'Scrubbing takes half as long again.', mods: { hands: 2, scrub: 1.5 } },
  hands: { name: 'Big hands', good: 'A clap reaches 0.7 tiles further.', bad: 'You wait 1 second longer between claps.', mods: { clapReach: 0.7, clapWait: 1 } },
  owls: { name: 'Stern owls', good: 'Owls reach 0.8 tiles further.', bad: 'They cost 50% more.', mods: { owlReach: 0.8, owlPrice: 1.5 } },
  strips: { name: 'Longer strips', good: 'Pigeons near strips walk a third slower still.', bad: 'Strips cost twice as much.', mods: { strips: 0.67, stripsPrice: 2 } },
  earplugs: { name: 'Free earplugs', good: 'Noise bothers guests 30% less.', bad: 'They pay 15% less.', mods: { noise: 0.7, pay: 0.85 } },
  grant: { name: 'A small grant', good: 'Half of what this level started with, paid at once.', bad: 'From now on everything costs 15% more.', mods: { grant: 0.5, furniturePrice: 1.15, defencePrice: 1.15 } },
  bulk: { name: 'Bulk discount', good: 'Defences cost 20% less.', bad: 'Pigeons soil them 50% faster.', mods: { defencePrice: 0.8, defenceDirt: 1.5 } },
  varnish: { name: 'Fresh varnish', good: 'Furniture gets dirty 30% slower.', bad: 'It costs 25% more.', mods: { furnitureDirt: 0.7, furniturePrice: 1.25 } },
  quiet: { name: 'Quiet hours', good: 'Groups between the flocks are 40% smaller.', bad: 'Flocks are 10% larger.', mods: { gangs: 0.6, flocks: 1.1 } },
  cats: { name: 'Another cat', good: 'One more cat is allowed.', bad: 'Cats nap 30% longer.', mods: { cats: 1, nap: 1.3 }, suits: (l) => l.items.includes('cat') },
  diet: { name: 'Diet bread', good: 'Fat pigeons scare 40% more easily.', bad: 'Flocks are 8% larger.', mods: { fat: 0.6, flocks: 1.08 }, suits: (l) => l.special.some((x) => x.breed === 'fat') },
  coffee: { name: 'Coffee for the janitor', good: 'His breaks are a third as long.', bad: 'His wage doubles.', mods: { breaks: 0.33, wage: 2 }, suits: (l) => l.items.includes('janitor') },
} satisfies Record<string, Card>;
export type CardId = keyof typeof CARDS;
export const cardOf = (id: CardId): Card => CARDS[id];

/** So many to choose from. */
export const CHOICES = 3;
/** Seconds after every second flock until there is a choice. By then the worst is over. */
export const OFFERED = 30;

/** When there is a choice in this level: after every second flock, but not after the last one. */
export const offers = (level: Level): number[] => level.flocks.flatMap(({ at }, i) => (i % 2 === 1 && i < level.flocks.length - 1 ? [at + OFFERED] : []));

export function combine(held: CardId[]): Mods {
  const mods = { ...PLAIN };
  for (const id of held) for (const [key, value] of Object.entries(cardOf(id).mods) as [keyof Mods, number][]) {
    if (PLAIN[key] === 1) mods[key] *= value;
    else mods[key] += value;
  }
  return mods;
}

/** Different ones that suit the level and that nobody holds yet. */
export function draw(level: Level, held: CardId[], rng: Rng): CardId[] {
  const deck = (Object.keys(CARDS) as CardId[]).filter((id) => !held.includes(id) && (cardOf(id).suits?.(level) ?? true));
  return Array.from({ length: Math.min(CHOICES, deck.length) }, () => deck.splice(Math.floor(rng() * deck.length), 1)[0]);
}
