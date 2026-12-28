import { expect, it } from 'vitest';
import { cooing, soundOf, Speaker } from '../src/sound';

it('gives everything that happens its own sound, except for payments', () => {
  expect(soundOf({ type: 'pay', tile: 1, amount: 4 })).toBeNull();
  expect(soundOf({ type: 'ring', by: 'clap', x: 0, y: 0, radius: 1 })).toBe('clap');
  expect(soundOf({ type: 'ring', by: 'cat', x: 0, y: 0, radius: 1 })).toBe('meow');
  expect(soundOf({ type: 'ring', by: 'radio', x: 0, y: 0, radius: 1 })).toBe('radio');
  expect(soundOf({ type: 'overrun', tile: 1 })).toBe('overrun');
});

it('coos more with more pigeons, but not endlessly', () => {
  expect(cooing(0)).toBe(0);
  expect(cooing(40)).toBeGreaterThan(cooing(5));
  expect(cooing(5000)).toBe(cooing(500));
});

it('stays quiet instead of failing where there is no sound', () => {
  const speaker = new Speaker(false);
  speaker.wake();
  expect(() => speaker.play('coo')).not.toThrow();
});
