export const TPS = 20;

/** The core is what the level is about: breakfast first, later the place defended before. */
export type Kind = 'core' | 'cafe' | 'lot' | 'chair' | 'table' | 'strips' | 'owl' | 'sprinkler' | 'hose' | 'planter' | 'cat' | 'radio' | 'kite' | 'parasol' | 'cake' | 'bin' | 'janitor';
export type Buildable = Exclude<Kind, 'core'>;
export type Side = 'north' | 'east' | 'south' | 'west';

/** Right, down, left, up. */
export type Facing = 0 | 1 | 2 | 3;
export const AHEAD: Record<Facing, [dx: number, dy: number]> = { 0: [1, 0], 1: [0, 1], 2: [-1, 0], 3: [0, -1] };

export interface Spec {
  name: string;
  /** What it does, for the info panel. */
  about: string;
  cost: number;
  /** How much dirt it can take before it is overrun. */
  hp: number;
  /** Overrun furniture becomes a roost, and only furniture counts for cleanliness. */
  furniture: boolean;
  /** Can be turned. */
  turns: boolean;
  /** Money every PAY_EVERY seconds. */
  pay: number;
  /** Range in tiles. 0 means it does not defend. */
  radius: number;
  /** Nerve taken per hit. */
  hit: number;
  /** Seconds between hits. */
  every: number;
  /** How much of their mood guests nearby lose each time it works. */
  noise: number;
  /** Every one that already stands makes the next one this much more expensive. */
  rise: number;
  /** At most this many times the number of the level may stand at once. 0 means as many as there is money for. */
  most: number;
}

const plain = { furniture: false, turns: false, pay: 0, radius: 0, hit: 0, every: 0, noise: 0, rise: 0, most: 0 };

export const SPECS: Record<Kind, Spec> = {
  core: { ...plain, name: 'Core', about: '', cost: 0, hp: 200, pay: 4 },
  cafe: { ...plain, name: 'Café', about: 'Seats four guests who pay. One comes on foot, the others need a parking lot. Guests like it quiet. Takes a while to open.', cost: 190, rise: 70, hp: 120, furniture: true },
  lot: { ...plain, name: 'Parking lot', about: 'Brings three guests by car to the closest café with free seats. Noise does not matter here, but pigeons love parked cars and soil them faster.', cost: 120, rise: 40, hp: 80, furniture: true },
  chair: { ...plain, name: 'Chair', about: 'A guest sits down and pays. Facing a table, they order twice as much. In peace and quiet they get generous.', cost: 30, rise: 4, hp: 40, pay: 2, furniture: true, turns: true },
  table: { ...plain, name: 'Table', about: 'Pays nothing by itself, but doubles every chair that faces it.', cost: 30, rise: 4, hp: 60, furniture: true },
  strips: { ...plain, name: 'Strips', about: 'Flutter in the wind. Pigeons close by walk at half speed.', cost: 20, rise: 2, hp: 40, radius: 2.5 },
  owl: { ...plain, name: 'Plastic owl', about: 'Stares. Unsettles every pigeon close by, all the time.', cost: 45, rise: 3, hp: 60, radius: 1.9, hit: 3, every: 0.5 },
  sprinkler: { ...plain, name: 'Sprinkler', about: 'Long range, but only one pigeon at a time.', cost: 50, rise: 3, hp: 45, radius: 4, hit: 5, every: 0.5, noise: 0.05 },
  hose: { ...plain, name: 'Garden hose', about: 'Sprays everyone in a straight line. Turn it towards the crowd.', cost: 80, hp: 50, radius: 5, hit: 8, every: 0.6, turns: true, noise: 0.08, most: 2 },
  planter: { ...plain, name: 'Planter', about: 'Blocks the way, the view and the noise. Pigeons walk around it, however far that is, so you can build a labyrinth. Leave a way in: if there is none, they fly.', cost: 8, hp: 100 },
  cat: { ...plain, name: 'Cat', about: 'Naps, then leaps into the thickest crowd, scares up to six pigeons there and naps again.', cost: 110, hp: 60, radius: 5, hit: 15, every: 5, noise: 0.1, most: 1 },
  radio: { ...plain, name: 'Radio', about: 'Scares a whole crowd at once with the shipping forecast.', cost: 170, hp: 60, radius: 3, hit: 8, every: 2.5, noise: 0.24, most: 1 },
  kite: { ...plain, name: 'Kite', about: 'Looks like a falcon from below. Silent, reaches far, and goes for gulls first.', cost: 120, hp: 50, radius: 6, hit: 12, every: 1, most: 2 },
  parasol: { ...plain, name: 'Parasol', about: 'Guests close to it keep their food. Gulls cannot see what is underneath.', cost: 35, rise: 5, hp: 60, radius: 1.6, furniture: true },
  cake: { ...plain, name: 'Cake counter', about: 'Guests close to it pay 40% more. They also drop three times the crumbs. A second counter does not add to it.', cost: 150, rise: 150, hp: 60, radius: 2, furniture: true },
  bin: { ...plain, name: 'Bin', about: 'Takes all the crumbs of the guests close to it, so they attract nobody. Scrub it for free before it is full: a full one attracts pigeons itself.', cost: 45, rise: 35, hp: 60, radius: 2.5, furniture: true },
  janitor: { ...plain, name: 'Janitor', about: 'Walks around and cleans what is dirty, free of charge. Takes a share of everything you earn, and breaks in his closet.', cost: 60, hp: 60, most: 0.5 },
};

/**
 * Walking pigeons soil the ground: how often per second, how many splats fit on a tile, and what each does
 * for whoever walks there: they are faster, and feel so much at home that everything scares them less.
 */
export const DROPPINGS = { rate: 0.08, most: 3, faster: 0.12, calmer: 0.12 };
/** For levels with cafés: seats, what each guest pays, seconds until a new one opens, and what the ones that were there first earn without any guest. */
export const CAFE = { seats: 4, pay: 4, opens: 15, regulars: 3 };
/** Cars on a parking lot, and how much faster pigeons soil it than anything else. */
export const LOT = { cars: 3, soils: 1.5 };
/** What guests near a cake counter pay and drop, compared with others. */
export const CAKE = { pays: 1.4, crumbs: 3 };
/** Holds what one guest drops in so many seconds. A full one attracts as many pigeons as so many guests. The janitor empties it from `notices` on. */
export const BIN = { holds: 150, overflow: 8, notices: 0.7 };
/** Seconds a happy hour lasts, and until the next one may start. Meanwhile guests pay more, and more pigeons come between the flocks. */
export const PARTY = { lasts: 20, every: 120, pays: 2, pigeons: 2 };
/** Pigeons near strips walk this much slower. */
export const SLOW = 0.5;
/** Pigeons fly over planters that leave no way in. So much faster than they walk, and strips do not slow them. */
export const HOP = 1.5;
/** Being shut out annoys them: they soil whatever they flew to so many times faster. */
export const ANGRY = 2;
/** The share of its dirt that a pigeon leaves on planters it only walks past. */
export const BRUSHES = 0.1;
/** What cards bring: the cloud of a cat (hits twice a second), the stare of an owl, pigeons that lost their way, wet ones, and guests who clap along. Times in seconds. */
export const CLOUD = { lasts: 5, radius: 1.8, hit: 3 };
export const STARE = { every: 2, most: 3, lasts: 1.2 };
export const GIDDY = { lasts: 2, rests: 8 };
export const WET = 3;
export const PANIC_REACH = 1.3;
export const OVATION = { reach: 5, radius: 1.6, hit: 5 };
/** What a fat and a golden pigeon drop, times the number of the level. */
export const DROPS = { fat: 4, golden: 40 };
/** Half the width of the hose's jet, in tiles. */
export const JET = 0.7;
/** How far around itself a cat scares, and how fast it runs. */
export const POUNCE = 1.8;
export const CAT_RUN = 6;
/** One leap scares at most this many pigeons, the closest first. */
export const CAT_MOST = 6;

/** Facing a table multiplies what a chair pays. */
export const AT_TABLE = 2;
/** Guests leave a chair that is less clean than this. */
export const TOO_DIRTY = 0.35;
/** Moods go from 0 to 1. This is how guests arrive, and what they regain per second. */
export const MOOD = { arrives: 0.6, recovers: 0.03 };
export const HAPPY = { from: 0.8, pays: 1.35 };
export const ANNOYED = { below: 0.35, pays: 0.5 };
/** What costs guests their mood per second, within reach. Noise is part of each item. */
export const BOTHER = { reach: 2.5, pigeon: 0.05, mostPigeons: 5, dirt: 0.05, mostDirt: 3, splat: 0.005, mostSplats: 10, noiseReach: 3, clap: 0.12 };
/** What people say about the place, from 0 to 1. It decides how soon a free seat is taken: seconds between guests at the best and at the worst. */
export const FAME = { start: 0.6, payment: 0.04, anger: 0.05, waits: [0.5, 3] };
/** How much of their mood it costs guests to lose their food to a gull. */
export const SNATCH = 0.4;
/** Seconds a chair stays empty after somebody left it in anger. */
export const SULK = 15;
export const GUEST_WALK = 2.5;
export const GUEST_FLEE = 4;

export const PAY_EVERY = 5;
/** What a perfectly clean earlier place adds to the pay of the core. */
export const CLEAN_BONUS = 4;

export type Breed = 'regular' | 'fat' | 'builder' | 'resident' | 'glowing' | 'gull' | 'golden';

export interface Bird {
  /** How much it can take before it flies away. */
  nerve: number;
  /** Tiles per second. */
  walk: number;
  /** Dirt per second on whatever it stands next to. */
  soil: number;
}

const regular: Bird = { nerve: 10, walk: 1.35, soil: 3.6 };

export const BIRDS: Record<Breed, Bird> = {
  regular,
  fat: { nerve: 54, walk: 0.85, soil: 11 },
  /** Carries a twig to a roost, if there is one. */
  builder: regular,
  /** Hatched here. */
  resident: { ...regular, nerve: 20 },
  /** Whatever it soils keeps glowing, and only disinfectant scares it. */
  glowing: regular,
  /** Flies over everything to a guest and takes their food. Without a guest in sight it behaves like a pigeon. */
  /** Only comes with a card. */
  golden: { nerve: 30, walk: 2.4, soil: 2 },
  gull: { nerve: 60, walk: 2.5, soil: 5 },
};
export const FLEE = 9;
/** Dirt per second on anything that glows. */
export const GLOW = 1;

/** An upgrade for one sprinkler. */
export const DISINFECTANT = {
  cost: 50,
  /** That sprinkler hits this much less hard, but glowing pigeons so many times harder. Nothing else scares those at all. */
  weaker: 0.8,
  glowing: 3,
  /** Cleans one glowing thing in its reach every so many seconds. */
  every: 3,
};

/** An overrun piece of furniture sends out a pigeon this often. */
export const ROOST_EVERY = 5;
/** So many deliveries turn a roost into a nest. */
export const TWIGS = 3;
/** Seconds until the eggs of a nest hatch, and between residents afterwards. */
export const HATCH = 30;
export const RESIDENT_EVERY = 4;
export const SCRUB_SHARE = 0.4;
/** Seconds it takes to scrub something by hand, one after the other. Anything that glows takes `glowing` seconds longer. */
export const SCRUB = { ground: 0.2, item: 1.5, overrun: 3, nest: 6, glowing: 2.5 };
export const SELL_SHARE = 0.5;

export const CLAP_RADIUS = 1.8;
export const CLAP_HIT = 10;
/** Seconds between claps. Every clap makes hands sorer and adds a second, up to a limit. They recover slowly. */
export const CLAP_EVERY = 2;
export const SORE = { most: 8, recovers: 0.12 };

/** Things he cleans are dirtier than `notices`. Times in seconds, stamina in things cleaned before a break, wage as a share of the income. */
export const JANITOR = { wage: 0.05, payday: 10, walk: 2.5, notices: 0.6, floor: 0.4, floorCounts: 0.2, sweeps: 1.5, overrun: 3, nest: 6, stamina: 6, pause: 15 };

/** The first single pigeon does not come earlier than this. */
export const FIRST_PIGEON = 4;
export const WARNING = 20;
/** Seconds an announcement stays. */
export const NOTICE = 15;
