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
  /** Scenery around the field, in tiles. Must come to whole pixels. Nothing can be built there. */
  margin?: { top: number; side: number; bottom: number };
  /** Guests sit in cafés and come by car, instead of on chairs. */
  cars?: boolean;
  /** Column and row of cafés that are there from the start. If all of them are overrun at once, the level is lost. */
  cafes?: [number, number][];
  /** Column and row where guests on foot come in. */
  door: [number, number];
  /** Column and row of the core. */
  centre: [number, number];
  /** Second in which the last flock arrives. The level is won once that one is gone. One second is one minute on the clock. */
  end: number;
  /** Every guest drops crumbs, which attract so many more pigeons per second. There can be as many guests as there are seats, so this is what they cost. */
  crumbs: number;
  startMoney: number;
  items: Buildable[];
  /** Where pigeons can come from. */
  sides: Side[];
  /** Single pigeons per second: at the start, and added per minute. */
  trickle: [number, number];
  /** Small groups between the flocks: seconds between them, their size at the start and what is added per minute. */
  gangs: { every: number; size: number; grows: number };
  /** Special pigeons: from this second on, this share of all arrivals. */
  special: { breed: Breed; from: number; share: number }[];
  flocks: Flock[];
  /** Guests can be invited to a happy hour. */
  happyHour?: boolean;
  /** Sprinklers can be upgraded. */
  disinfectant?: boolean;
  /** Announcements: from this second on, for NOTICE seconds. */
  notices?: { at: number; text: string }[];
  floor: 'balcony' | 'roof' | 'courtyard' | 'district' | 'city';
  /** One text per row, # is a wall. Pigeons enter through the gaps at the edge. Without it there are no walls. */
  walls?: string[];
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
    margin: { top: 3, side: 4.5, bottom: 3 },
    door: [5, 0],
    centre: [5, 2],
    end: 240,
    crumbs: 0.015,
    startMoney: 230,
    items: ['chair', 'table', 'strips', 'owl', 'sprinkler', 'hose'],
    sides: ['south'],
    trickle: [0.019, 0.085],
    gangs: { every: 14, size: 1.3, grows: 0.23 },
    special: [],
    flocks: [
      { at: 60, size: 6, sides: 1 },
      { at: 120, size: 15, sides: 1 },
      { at: 180, size: 27, sides: 1 },
      { at: 240, size: 51, sides: 1 },
    ],
    floor: 'balcony',
    intro: [
      'Breakfast is served on the balcony. The last flock is expected at 12:00. Once it is gone, the balcony is yours. The pigeons have been informed.',
      'Every clean chair brings a guest, and guests pay. Facing a table they order twice as much. That money buys your defences. Guests also drop crumbs: the more of them, the more pigeons.',
      'Guests want peace. Left alone they pay more, but pigeons and noisy defences close by annoy them until they leave.',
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
    margin: { top: 1.5, side: 2, bottom: 0.5 },
    door: [9, 0],
    centre: [9, 6],
    end: 360,
    crumbs: 0.015,
    startMoney: 600,
    items: ['chair', 'table', 'strips', 'owl', 'sprinkler', 'hose', 'planter', 'cat', 'janitor'],
    happyHour: true,
    sides: ['north', 'east', 'south', 'west'],
    trickle: [0.07, 0.049],
    gangs: { every: 7, size: 2.1, grows: 0.175 },
    special: [{ breed: 'fat', from: 150, share: 0.08 }],
    flocks: [
      { at: 60, size: 12, sides: 1 },
      { at: 120, size: 25, sides: 1 },
      { at: 180, size: 40, sides: 1 },
      { at: 240, size: 56, sides: 2 },
      { at: 300, size: 79, sides: 2 },
      { at: 360, size: 137, sides: 4 },
    ],
    floor: 'roof',
    intro: [
      'Your balcony is now one small part of the roof terrace. The last flock is expected at 14:00.',
      'New: planters block the way, the view and the noise. Pigeons walk around them, so you can build a labyrinth. Leave them a way in, or they fly. A cat has moved in as well. It mostly naps.',
      'New: a janitor cleans for you. He takes a small share of what you earn and has opinions.',
      'Also new: happy hour. For 20 seconds guests pay double, and between the flocks twice as many pigeons come. Choose the moment well.',
      'Up here they come from all sides. Some of them have been eating well.',
    ],
    won: 'The roof terrace is yours. Building management is reviewing its opinion of you.',
    lost: 'Building management has seen the balcony and prefers not to comment.',
  },
  {
    id: 3,
    name: 'The courtyard',
    core: 'Terrace',
    cols: 23,
    rows: 15,
    margin: { top: 2, side: 2.5, bottom: 1 },
    door: [5, 0],
    centre: [11, 7],
    end: 420,
    crumbs: 0.012,
    startMoney: 720,
    items: ['chair', 'table', 'strips', 'owl', 'sprinkler', 'hose', 'planter', 'cat', 'radio', 'janitor', 'cake', 'bin'],
    happyHour: true,
    sides: ['north', 'east', 'south', 'west'],
    trickle: [0.096, 0.05],
    gangs: { every: 7, size: 1.9, grows: 0.12 },
    special: [
      { breed: 'fat', from: 150, share: 0.08 },
      { breed: 'builder', from: 60, share: 0.25 },
    ],
    flocks: [
      { at: 60, size: 11, sides: 1 },
      { at: 120, size: 24, sides: 1 },
      { at: 180, size: 36, sides: 1 },
      { at: 240, size: 50, sides: 2 },
      { at: 300, size: 69, sides: 2 },
      { at: 360, size: 97, sides: 4 },
      { at: 420, size: 168, sides: 4 },
    ],
    floor: 'courtyard',
    walls: [
      '####...################',
      '#.....................#',
      '#.....................#',
      '#.....###......###.....',
      '#.....#..........#.....',
      '#.....#..........#.....',
      '#.....................#',
      '#.....................#',
      '#.....................#',
      '.....#..........#.....#',
      '.....#..........#.....#',
      '.....###......###.....#',
      '#.....................#',
      '#.....................#',
      '################...####',
    ],
    intro: [
      'Your roof terrace now overlooks the courtyard. The last flock is expected at 15:00. There are four gateways, and nobody has a key.',
      'New: a radio scares a whole crowd at once. Planters can make the way in as long as you like, but if you close it, they fly.',
      'Also new: at a cake counter guests spend more and drop far more crumbs. A bin takes crumbs away, as long as somebody empties it.',
      'Some pigeons carry twigs. They take them to anything overrun that used to pay you. Three twigs make a nest, and the eggs hatch after 30 seconds. Scrub early: clearing a nest costs the full price.',
    ],
    won: 'The courtyard is yours. Building management has started to greet you first.',
    lost: 'Building management has received a change of address from several hundred pigeons.',
  },
  {
    id: 4,
    name: 'The district',
    core: 'Courtyard',
    cols: 27,
    rows: 17,
    margin: { top: 1, side: 1, bottom: 1 },
    cars: true,
    cafes: [[7, 4], [19, 4], [13, 13]],
    door: [13, 0],
    centre: [13, 8],
    end: 480,
    crumbs: 0.02,
    startMoney: 680,
    items: ['cafe', 'lot', 'strips', 'owl', 'sprinkler', 'hose', 'planter', 'cat', 'radio', 'janitor', 'cake', 'bin'],
    happyHour: true,
    sides: ['north', 'east', 'south', 'west'],
    trickle: [0.023, 0.011],
    gangs: { every: 6.5, size: 1.3, grows: 0.14 },
    special: [
      { breed: 'fat', from: 60, share: 0.08 },
      { breed: 'builder', from: 60, share: 0.2 },
      { breed: 'glowing', from: 120, share: 0.2 },
    ],
    disinfectant: true,
    notices: [
      { at: 55, text: 'Building management has noticed a faint glow above the power station. It is expected here in about a minute. Only sprinklers with disinfectant will help.' },
      { at: 120, text: 'The first glowing pigeons are here. They mind nothing but disinfectant, not even clapping. What they soil keeps getting dirtier until it is scrubbed.' },
    ],
    flocks: [
      { at: 60, size: 11, sides: 1 },
      { at: 120, size: 22, sides: 1 },
      { at: 180, size: 31, sides: 1 },
      { at: 240, size: 42, sides: 2 },
      { at: 300, size: 55, sides: 2 },
      { at: 360, size: 71, sides: 2 },
      { at: 420, size: 95, sides: 4 },
      { at: 480, size: 182, sides: 4 },
    ],
    floor: 'district',
    walls: [
      '####...#####...#####...####',
      '####...#####...#####...####',
      '...........................',
      '...........................',
      '...........................',
      '####....##.......##....####',
      '####....##.......##....####',
      '...........................',
      '...........................',
      '...........................',
      '####....##.......##....####',
      '####....##.......##....####',
      '...........................',
      '...........................',
      '...........................',
      '####...#####...#####...####',
      '####...#####...#####...####',
    ],
    intro: [
      'The courtyard is now one address in the district. The last flock is expected at 16:00.',
      'New: three cafés have asked for your help. If all three are overrun at the same moment, the level is lost.',
      'Chairs are a thing of the past. A café seats four guests, but most of them come by car. A parking lot brings three. You can build more of both.',
      'Café guests drop more crumbs than anybody before them. There is no limit to how many you invite. Building management advises against finding out.',
    ],
    won: 'The district is yours. Building management has asked whether you also do cities.',
    lost: 'Building management has moved to another district.',
  },
  {
    id: 5,
    name: 'The city',
    core: 'District',
    cols: 31,
    rows: 19,
    margin: { top: 1, side: 1, bottom: 1 },
    cars: true,
    door: [15, 0],
    centre: [15, 9],
    end: 600,
    crumbs: 0.07,
    startMoney: 2000,
    items: ['cafe', 'lot', 'strips', 'owl', 'sprinkler', 'hose', 'planter', 'cat', 'radio', 'kite', 'parasol', 'janitor', 'cake', 'bin'],
    happyHour: true,
    disinfectant: true,
    sides: ['north', 'east', 'south', 'west'],
    trickle: [0.023, 0.023],
    gangs: { every: 6, size: 1.1, grows: 0.24 },
    special: [
      { breed: 'fat', from: 30, share: 0.1 },
      { breed: 'builder', from: 60, share: 0.2 },
      { breed: 'glowing', from: 90, share: 0.2 },
      { breed: 'gull', from: 210, share: 0.11 },
    ],
    notices: [
      { at: 30, text: 'Building management has noticed the glow again. It is expected here in about a minute. Have disinfectant ready.' },
      { at: 165, text: 'Gulls have been seen at the harbour. They fly over walls and take food from guests. Parasols and kites are recommended.' },
      { at: 210, text: 'The first gulls are here. Guests under a parasol keep their food.' },
      { at: 500, text: 'Building management has counted the last flock twice. Both times it lost count.' },
    ],
    flocks: [
      { at: 60, size: 14, sides: 2 },
      { at: 120, size: 24, sides: 2 },
      { at: 180, size: 34, sides: 2 },
      { at: 240, size: 42, sides: 4 },
      { at: 300, size: 53, sides: 4 },
      { at: 360, size: 64, sides: 4 },
      { at: 420, size: 80, sides: 4 },
      { at: 480, size: 101, sides: 4 },
      { at: 540, size: 129, sides: 4 },
      { at: 600, size: 231, sides: 4 },
    ],
    floor: 'city',
    walls: [
      '###...###..###...###..###...###',
      '###...###..###...###..###...###',
      '...............................',
      '...............................',
      '###...###.............###...###',
      '###...###.............###...###',
      '...............................',
      '...............................',
      '...............................',
      '...............................',
      '...............................',
      '...............................',
      '...............................',
      '###...###.............###...###',
      '###...###.............###...###',
      '...............................',
      '...............................',
      '###...###..###...###..###...###',
      '###...###..###...###..###...###',
    ],
    intro: [
      'The district is now one address in the city. The last flock is expected at 18:00. Once it is gone, building management will consider the matter closed.',
      'New: gulls. They fly over everything, straight to your guests, and leave with the food. A parasol hides guests from them, and a kite shaped like a falcon scares them first.',
      'Apart from that there is only everything you know, from all sides at once.',
    ],
    won: 'The city is yours. Below are the figures. A letter is waiting as well.',
    lost: 'Building management has left the city. The pigeons have kept the letterhead.',
  },
];

/** The tile at a place along a side. */
export const EDGE: Record<Side, (level: Level, i: number) => number> = {
  north: (_, i) => i,
  south: ({ cols, rows }, i) => (rows - 1) * cols + i,
  west: ({ cols }, i) => i * cols,
  east: ({ cols }, i) => i * cols + cols - 1,
};

export const isWall = ({ walls, cols }: Level, tile: number): boolean => walls?.[Math.floor(tile / cols)][tile % cols] === '#';

/** Where one can get in on this side, as columns (north, south) or rows (west, east). */
export function gate(level: Level, side: Side): number[] {
  const length = side === 'north' || side === 'south' ? level.cols : level.rows;
  return Array.from({ length }, (_, i) => i).filter((i) => !isWall(level, EDGE[side](level, i)));
}

/** Ten digits are not enough in the city, so some items have a letter. */
const LETTERS: Partial<Record<Buildable, string>> = { parasol: 'P', janitor: 'J', cake: 'K', bin: 'B' };
/** The key that picks an item in this level. */
export const keyIn = (level: Level, id: Buildable): string => LETTERS[id] ?? '1234567890'[level.items.indexOf(id)];
