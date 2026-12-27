import { expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { BROKEN_KEY, KEY, load, openLevels, parse, record, save, type Store } from '../src/progress';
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

it('survives saving and loading', () => {
  const store = memory();
  const progress = record({}, won());
  expect(save(store, progress)).toBe(true);
  expect(load(store)).toEqual({ progress, note: '' });
  expect(progress[1].place).toContainEqual([3, 'chair', 1, 0]);
});

it('still reads saves from before chairs could be turned', () => {
  expect(parse('{"version":1,"best":{"1":{"clean":1,"place":[[3,"chair",1]]}}}')).not.toBeNull();
  expect(parse('{"version":1,"best":{"1":{"clean":1,"place":[[3,"chair",1,7]]}}}')).toBeNull();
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
  '{"version":1,"best":{"9":{"clean":1,"place":[]}}}',
  '{"version":1,"best":{"1":{"clean":2,"place":[]}}}',
  '{"version":1,"best":{"1":{"clean":1,"place":[[999,"chair",1]]}}}',
  '{"version":1,"best":{"1":{"clean":1,"place":[[1,"toString",1]]}}}',
  '{"version":1,"best":{"1":null}}',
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
