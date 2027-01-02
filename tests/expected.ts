import type { Expected } from './balance';
import { BEGINNER, EXPERIENCED, ORDINARY } from './player';

/** What simulated players achieve in each level, in the order of the levels. */
export const EXPECTED: Omit<Expected, 'parts'>[] = [
  { person: BEGINNER, careful: 0.65, wins: { half: 100, careful: 100, cards: 100, person: 75 }, oneSided: 1, idle: 38 },
  { person: ORDINARY, careful: 0.35, wins: { half: 100, careful: 100, cards: 77, person: 77 }, oneSided: 0.4, idle: 28 },
  { person: ORDINARY, careful: 0.35, wins: { half: 69, careful: 100, cards: 77, person: 71 }, oneSided: 0, idle: 30 },
  { person: ORDINARY, careful: 0.35, wins: { half: 75, careful: 96, cards: 69, person: 90 }, oneSided: 0.17, idle: 30 },
  // Whoever gets this far knows that guests and defences do not belong together.
  { person: EXPERIENCED, careful: 0.35, apart: 4.5, wins: { half: 100, careful: 98, cards: 100, person: 63 }, oneSided: 0, idle: 30 },
];
