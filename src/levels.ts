import type { Breed, Buildable, Side } from './data';

export interface Flock {
  at: number;
  size: number;
  /** From how many of the level's sides it comes at once. */
  sides: number;
}

export interface Level {
  /** Counts from 1. Also the key in the saved progress. */
  id: number;
  name: string;
  /** What is defended, as in "Breakfast 80%". */
  core: string;
  cols: number;
  rows: number;
  /** Column and row of the core. */
  centre: [number, number];
  /** Seconds to hold out. One second is one minute on the clock. */
  end: number;
  startMoney: number;
  items: Buildable[];
  /** Where pigeons can come from. */
  sides: Side[];
  /** Single pigeons per second: at the start, and added per minute. */
  trickle: [number, number];
  /** Special pigeons: from this second on, this share of all arrivals. */
  special: { breed: Breed; from: number; share: number }[];
  flocks: Flock[];
  floor: 'balcony' | 'roof';
  intro: string[];
  won: string;
  lost: string;
}

export const LEVELS: Level[] = [
  {
    id: 1,
    name: 'The balcony',
    core: 'Breakfast',
    cols: 11,
    rows: 7,
    centre: [5, 2],
    end: 240,
    startMoney: 90,
    items: ['chair', 'sprinkler'],
    sides: ['south'],
    trickle: [0.06, 0.25],
    special: [],
    flocks: [
      { at: 60, size: 6, sides: 1 },
      { at: 120, size: 20, sides: 1 },
      { at: 180, size: 190, sides: 1 },
    ],
    floor: 'balcony',
    intro: [
      'Breakfast is served on the balcony. Defend it until 12:00. The pigeons have been informed.',
      'Chairs bring paying guests. That money buys sprinklers.',
      'Anything that gets overrun stops working, and an overrun chair sends out more pigeons. Scrub it to win it back.',
    ],
    won: 'The balcony is yours. Building management notes that you also have a roof.',
    lost: 'Building management regrets the croissant.',
  },
  {
    id: 2,
    name: 'The roof terrace',
    core: 'Balcony',
    cols: 19,
    rows: 13,
    centre: [9, 6],
    end: 360,
    startMoney: 130,
    items: ['chair', 'table', 'sprinkler', 'owl', 'planter'],
    sides: ['north', 'east', 'south', 'west'],
    trickle: [0.25, 0.4],
    special: [{ breed: 'fat', from: 150, share: 0.08 }],
    flocks: [
      { at: 60, size: 14, sides: 1 },
      { at: 120, size: 35, sides: 1 },
      { at: 180, size: 65, sides: 1 },
      { at: 240, size: 110, sides: 2 },
      { at: 300, size: 200, sides: 4 },
    ],
    floor: 'roof',
    intro: [
      'Your balcony is now one small part of the roof terrace. Defend it until 14:00.',
      'New: café tables pay more than chairs, owls unsettle everyone close by, and planters block the way.',
      'Up here they come from all sides. Some of them have been eating well.',
    ],
    won: 'The roof terrace is yours. Building management is reviewing its opinion of you.',
    lost: 'Building management has seen the balcony and prefers not to comment.',
  },
];
