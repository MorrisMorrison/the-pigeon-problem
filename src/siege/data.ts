export const COLS = 19;
export const ROWS = 13;
export const TILES = COLS * ROWS;
export const CENTRE = 6 * COLS + 9;
export const TPS = 20;

export type Kind = 'breakfast' | 'chair' | 'table' | 'planter' | 'owl' | 'sprinkler' | 'radio';
export type Buildable = Exclude<Kind, 'breakfast'>;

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
  breakfast: { ...plain, name: 'Breakfast', hint: '', cost: 0, hp: 200, pay: 4 },
  chair: { ...plain, name: 'Chair', hint: 'Pays 2 every 4 s', cost: 30, hp: 40, pay: 2 },
  table: { ...plain, name: 'Café table', hint: 'Pays 6 every 4 s', cost: 100, hp: 60, pay: 6 },
  planter: { ...plain, name: 'Planter', hint: 'Blocks the way', cost: 8, hp: 100 },
  owl: { ...plain, name: 'Plastic owl', hint: 'Unsettles all close by', cost: 45, hp: 60, radius: 1.9, hit: 2, every: 0.5, all: true },
  sprinkler: { ...plain, name: 'Sprinkler', hint: 'Long range, one at a time', cost: 60, hp: 45, radius: 4, hit: 5, every: 0.5 },
  radio: { ...plain, name: 'Radio', hint: 'Scares a whole crowd', cost: 170, hp: 60, radius: 3.6, hit: 10, every: 2.5, all: true },
};

export const START_MONEY = 130;
export const PAY_EVERY = 4;

export const NERVE = 10;
export const FAT_NERVE = 45;
export const WALK = 1.1;
export const FAT_WALK = 0.7;
export const FLEE = 9;
/** Dirt per second on whatever the pigeon stands next to. */
export const SOIL = 3;
export const FAT_SOIL = 9;

/** An overrun piece of furniture sends out a pigeon this often. */
export const ROOST_EVERY = 5;
export const SCRUB_SHARE = 0.4;

export const CLAP_RADIUS = 1.8;
export const CLAP_HIT = 10;
export const CLAP_EVERY = 2;

/** Brunch lasts seven minutes. One second is one minute on the clock. */
export const END = 420;
export const FIRST_PIGEON = 4;
export const WARNING = 20;
export type Side = 'north' | 'east' | 'south' | 'west';
export const FLOCKS: { at: number; size: number; sides: number }[] = [
  { at: 60, size: 14, sides: 1 },
  { at: 120, size: 35, sides: 1 },
  { at: 180, size: 70, sides: 1 },
  { at: 240, size: 120, sides: 2 },
  { at: 300, size: 190, sides: 2 },
  { at: 360, size: 320, sides: 4 },
];

/** Single pigeons per second between the flocks. */
export const trickle = (seconds: number): number => (seconds < FIRST_PIGEON ? 0 : 0.25 + seconds / 140);
