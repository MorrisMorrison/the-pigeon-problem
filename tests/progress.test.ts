import { expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { apart, BROKEN_KEY, finished, KEY, load, openLevels, parse, record, save, tally, type Store } from '../src/progress';
import { newSiege, place } from '../src/sim';

const memory = (start: Record<string, string> = {}): Store & { data: Record<string, string> } => {
  const data = { ...start };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
};
const refusing: Store = {
  getItem: () => { throw new Error('no'); },
  setItem: () => { throw new Error('no'); },
};
const won = (chairShare = 1) => {
  const s = newSiege(LEVELS[0], 1);
  place(s, 'chair', 3);
  s.buildings[3]!.hp *= chairShare;
  return s;
};

it('keeps the playground apart from the game', () => {
  const store = memory();
  save(store, record({}, won()));
  const playground = apart(store, 'playground.');
  expect(load(playground).progress).toEqual({});
  save(playground, record({}, won(0.5)));
  expect(load(playground).progress).not.toEqual(load(store).progress);
  expect(Object.keys(store.data)).toHaveLength(2);
});

it('survives saving and loading', () => {
  const store = memory();
  const progress = record({}, won());
  expect(save(store, progress)).toBe(true);
  expect(load(store)).toEqual({ progress, note: '' });
  expect(progress[1].place).toContainEqual([3, 'chair', 1, 0]);
});

it('still reads saves from before chairs could be turned', () => {
  expect(parse('{"version":1,"best":{"1":{"clean":1,"place":[[3,"chair",1]]}}}')?.progress[1].place).toHaveLength(1);
});

it('opens a level only after the one before it was won', () => {
  expect(openLevels({}).map((l) => l.id)).toEqual([1]);
  expect(openLevels(record({}, won())).map((l) => l.id)).toEqual([1, 2]);
});

it('keeps the better of two results', () => {
  const good = record({}, won(1));
  expect(record(good, won(0.5))).toBe(good);
  expect(record(record({}, won(0.5)), won(1))).toEqual(good);
});

it('sets damaged data aside and starts over', () => {
  const store = memory({ [KEY]: '{"version":1,"best":' });
  const { progress, note } = load(store);
  expect(progress).toEqual({});
  expect(note).toMatch(/set aside/);
  expect(store.data[BROKEN_KEY]).toBe('{"version":1,"best":');
});

it.each([
  'null', '[]', '{"version":2,"best":{}}', '{"version":1}',
])('does not accept %s', (text) => {
  expect(parse(text)).toBeNull();
});

it('stays playable if the browser refuses to store anything', () => {
  for (const store of [refusing, null]) {
    expect(load(store).progress).toEqual({});
    expect(load(store).note).toMatch(/does not store/);
    expect(save(store, {})).toBe(false);
  }
});

it('keeps the highest score even if the place was cleaner another time', () => {
  const clean = record({}, won());
  const rich = won(0.5);
  rich.earned = 5000;
  const both = record(clean, rich);
  expect(both[1].score).toBeGreaterThan(5000);
  expect(both[1].clean).toBe(clean[1].clean);
  expect(both[1].place).toEqual(clean[1].place);
  expect(record(both, won())).toBe(both);
});

it('adds a score to a save from before there were scores, and refuses a broken one', () => {
  const old = parse('{"version":1,"best":{"1":{"clean":1,"place":[]}}}')!.progress;
  expect(old[1].score).toBeUndefined();
  expect(record(old, won(0.5))[1].score).toBeGreaterThan(0);
  expect(parse('{"version":1,"best":{"1":{"clean":1,"place":[],"score":"many"}}}')).toEqual({ progress: {}, lost: 1 });
});

it('adds up the best scores for the last letter', () => {
  const place: [] = [];
  const progress = { 1: { clean: 1, place, score: 3000 }, 2: { clean: 1, place }, 3: { clean: 1, place, score: 500 } };
  expect(tally(progress).total).toBe(3500);
  expect(tally(progress).levels[1]).toEqual({ name: LEVELS[1].name, score: undefined });
  expect(finished(progress)).toBe(false);
  expect(finished(Object.fromEntries(LEVELS.map((l) => [l.id, { clean: 1, place }])))).toBe(true);
});

it('keeps a win even if items in its picture are unknown', () => {
  for (const item of ['[999,"chair",1]', '[1,"toString",1]', '[1,"fountain",1]', '[3,"chair",1,7]', 'null']) {
    const text = `{"version":1,"best":{"1":{"clean":0.5,"score":7,"place":[[3,"chair",1],${item}]},"2":{"clean":1,"place":[]}}}`;
    expect(parse(text), item).toEqual({ progress: { 1: { clean: 0.5, score: 7, place: [[3, 'chair', 1]] }, 2: { clean: 1, place: [] } }, lost: 0 });
  }
});

it('loses only the levels that cannot be read, and sets the whole save aside once', () => {
  const text = '{"version":1,"best":{"1":{"clean":1,"place":[]},"2":{"clean":2,"place":[]},"3":null,"9":{"clean":1,"place":[]}}}';
  const store = memory({ [KEY]: text });
  const { progress, note } = load(store);
  expect(Object.keys(progress)).toEqual(['1']);
  expect(note).toMatch(/everything else/);
  store.data[KEY] = 'worse';
  load(store);
  expect(store.data[BROKEN_KEY]).toBe(text);
});
