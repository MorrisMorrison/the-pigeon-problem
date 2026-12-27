export const TPS = 20;

/** The core is what the level is about: breakfast first, later the place defended before. */
export type Kind = 'core' | 'chair' | 'table' | 'planter' | 'owl' | 'sprinkler' | 'radio';
export type Buildable = Exclude<Kind, 'core'>;
export type Side = 'north' | 'east' | 'south' | 'west';

export interface Spec {
  name: string;
  hint: string;
  cost: number;
  /** How much dirt it can take before it is overrun. */
  hp: number;
  /** Money every PAY_EVERY seconds. */
  pay: number;
  /** Range in tiles. 0 means it does not defend. */
  radius: number;
  /** Nerve taken per hit. */
  hit: number;
  /** Seconds between hits. */
  every: number;
  /** Hits every pigeon in range instead of the nearest one. */
  all: boolean;
}

const plain = { pay: 0, radius: 0, hit: 0, every: 0, all: false };

export const SPECS: Record<Kind, Spec> = {
  core: { ...plain, name: 'Core', hint: '', cost: 0, hp: 200, pay: 4 },
  chair: { ...plain, name: 'Chair', hint: 'Pays 2 every 4 s', cost: 30, hp: 40, pay: 2 },
  table: { ...plain, name: 'Café table', hint: 'Pays 6 every 4 s', cost: 100, hp: 60, pay: 6 },
  planter: { ...plain, name: 'Planter', hint: 'Blocks the way', cost: 8, hp: 100 },
  owl: { ...plain, name: 'Plastic owl', hint: 'Unsettles all close by', cost: 45, hp: 60, radius: 1.9, hit: 2, every: 0.5, all: true },
  sprinkler: { ...plain, name: 'Sprinkler', hint: 'Long range, one at a time', cost: 60, hp: 45, radius: 4, hit: 5, every: 0.5 },
  radio: { ...plain, name: 'Radio', hint: 'Scares a whole crowd', cost: 170, hp: 60, radius: 3, hit: 8, every: 2.5, all: true },
};

export const PAY_EVERY = 4;
/** What a perfectly clean earlier place adds to the pay of the core. */
export const CLEAN_BONUS = 4;

export type Breed = 'regular' | 'fat' | 'builder' | 'resident';

export interface Bird {
  /** How much it can take before it flies away. */
  nerve: number;
  /** Tiles per second. */
  walk: number;
  /** Dirt per second on whatever it stands next to. */
  soil: number;
}

const regular: Bird = { nerve: 10, walk: 1.1, soil: 3 };

export const BIRDS: Record<Breed, Bird> = {
  regular,
  fat: { nerve: 45, walk: 0.7, soil: 9 },
  /** Carries a twig to a roost, if there is one. */
  builder: regular,
  /** Hatched here. */
  resident: { ...regular, nerve: 20 },
};
export const FLEE = 9;

/** An overrun piece of furniture sends out a pigeon this often. */
export const ROOST_EVERY = 5;
/** So many deliveries turn a roost into a nest. */
export const TWIGS = 3;
/** Seconds until the eggs of a nest hatch, and between residents afterwards. */
export const HATCH = 30;
export const RESIDENT_EVERY = 4;
export const SCRUB_SHARE = 0.4;
export const SELL_SHARE = 0.5;

export const CLAP_RADIUS = 1.8;
export const CLAP_HIT = 10;
export const CLAP_EVERY = 2;

/** The first single pigeon does not come earlier than this. */
export const FIRST_PIGEON = 4;
export const WARNING = 20;
