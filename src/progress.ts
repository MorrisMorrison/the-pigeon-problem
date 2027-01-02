import { SPECS, type Facing, type Kind } from './data';
import { LEVELS, type Level } from './levels';
import { score } from './score';
import { cleanliness, type Siege } from './sim';

/** One item of a defended place, kept for its picture: tile, kind, how clean from 0 to 1, and where it faces. Older saves lack the last. */
export type Item = [tile: number, kind: Kind, clean: number, facing?: Facing];
export interface Best {
  clean: number;
  place: Item[];
  /** Highest score, not always from the same game as the cleanest place. Older saves lack it. */
  score?: number;
}
/** Best result per level id. A level without an entry has not been won. */
export type Progress = Record<number, Best>;

/** The part of localStorage that is needed, so tests can pass their own. */
export type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** The same storage under other names, so that the playground and the game leave each other alone. */
export const apart = (store: Store, prefix: string): Store => ({
  getItem: (key) => store.getItem(prefix + key),
  setItem: (key, value) => store.setItem(prefix + key, value),
});

export const KEY = 'the-pigeon-problem';
export const BROKEN_KEY = 'the-pigeon-problem.broken';

const isShare = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= 1;

const isItem = (item: unknown, level: Level): item is Item =>
  Array.isArray(item) &&
  Number.isInteger(item[0]) && item[0] >= 0 && item[0] < level.cols * level.rows &&
  typeof item[1] === 'string' && Object.hasOwn(SPECS, item[1]) &&
  isShare(item[2]) &&
  (item[3] === undefined || [0, 1, 2, 3].includes(item[3]));

/** A win stays a win, even if its picture shows items that no longer exist. Those are left out. */
function readBest(value: unknown, level: Level): Best | null {
  const { clean, place, score } = (value ?? {}) as Partial<Best>;
  if (!isShare(clean) || (score !== undefined && !(Number.isInteger(score) && score >= 0))) return null;
  return { clean, place: Array.isArray(place) ? place.filter((item) => isItem(item, level)) : [], ...(score === undefined ? {} : { score }) };
}

/** Null if the text is not a save at all. Levels that cannot be read are left out and counted. */
export function parse(text: string): { progress: Progress; lost: number } | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  const { version, best } = (data ?? {}) as { version?: unknown; best?: unknown };
  if (version !== 1 || typeof best !== 'object' || best === null) return null;
  const progress: Progress = {};
  let lost = 0;
  for (const [id, value] of Object.entries(best)) {
    const level = LEVELS.find((l) => String(l.id) === id);
    const read = level && readBest(value, level);
    if (read) progress[level.id] = read;
    else lost++;
  }
  return { progress, lost };
}

/** Damaged data is set aside, never thrown away. What was set aside first stays. */
export function load(store: Store | null): { progress: Progress; note: string } {
  const refused = 'This browser does not store anything here, so progress is lost when you close the page.';
  if (!store) return { progress: {}, note: refused };
  try {
    const text = store.getItem(KEY);
    if (text === null) return { progress: {}, note: '' };
    const found = parse(text);
    if (found && !found.lost) return { progress: found.progress, note: '' };
    if (store.getItem(BROKEN_KEY) === null) store.setItem(BROKEN_KEY, text);
    if (found) return { progress: found.progress, note: 'Part of your saved progress could not be read. It was set aside, and everything else is still here.' };
    return { progress: {}, note: 'Your saved progress could not be read. It was set aside, and the game starts from the beginning.' };
  } catch {
    return { progress: {}, note: refused };
  }
}

/** False if the browser refused. */
export function save(store: Store | null, progress: Progress): boolean {
  try {
    if (!store) return false;
    store.setItem(KEY, JSON.stringify({ version: 1, best: progress }));
    return true;
  } catch {
    return false;
  }
}

/** Progress after a win. The cleanest place and the highest score are kept separately. */
export function record(progress: Progress, s: Siege): Progress {
  const clean = cleanliness(s);
  const before = progress[s.level.id];
  const best = Math.max(score(s), before?.score ?? 0);
  if (before && before.clean >= clean) return best === before.score ? progress : { ...progress, [s.level.id]: { ...before, score: best } };
  const place = s.buildings.flatMap((b, tile): Item[] =>
    b ? [[tile, b.kind, Math.max(0, b.hp) / SPECS[b.kind].hp, b.facing]] : [],
  );
  return { ...progress, [s.level.id]: { clean, place, score: best } };
}

/** Best score of every level, and their sum. A level won before there were scores has none. */
export function tally(progress: Progress): { levels: { name: string; score?: number }[]; total: number } {
  const levels = LEVELS.map(({ id, name }) => ({ name, score: progress[id]?.score }));
  return { levels, total: levels.reduce((sum, { score }) => sum + (score ?? 0), 0) };
}

export const finished = (progress: Progress): boolean => LEVELS.every(({ id }) => progress[id] !== undefined);

/** A level is open if it is the first or the one before it has been won. */
export const openLevels = (progress: Progress): Level[] =>
  LEVELS.filter((level) => level.id === 1 || progress[level.id - 1] !== undefined);
