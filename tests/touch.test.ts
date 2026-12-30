import { describe, expect, it } from 'vitest';
import hints from '../src/hints.ts?raw';
import main from '../src/main.ts?raw';
import { Fingers, PATIENCE } from '../src/fingers';
import { FOR_FINGERS } from '../src/wording';
import { fit, pinch, settle } from '../src/view';

const picture = { width: 400, height: 200 };
const screen = { width: 400, height: 400 };

describe('the view', () => {
  it('shows the whole picture in the middle', () => {
    expect(fit(picture, screen)).toEqual({ scale: 1, x: 0, y: -100 });
  });

  it('never gets smaller than that, larger than useful, or past the edge', () => {
    expect(settle({ scale: 0.1, x: 50, y: 50 }, picture, screen)).toEqual({ scale: 1, x: 0, y: -100 });
    expect(settle({ scale: 50, x: 0, y: 0 }, picture, screen).scale).toBe(3);
    const { scale, x, y } = settle({ scale: 2.5, x: 9999, y: -9999 }, picture, screen);
    expect([scale, x, y]).toEqual([2.5, 400 - 160, 0]);
  });

  it('keeps what is under the fingers there', () => {
    const start = settle({ scale: 2.5, x: 100, y: 10 }, picture, screen);
    const next = pinch(start, 1.1, { x: 200, y: 200 }, { x: 180, y: 190 }, picture, screen);
    expect(next.scale).toBeCloseTo(2.75);
    expect(next.x + 180 / next.scale).toBeCloseTo(start.x + 200 / start.scale);
    expect(next.y + 190 / next.scale).toBeCloseTo(start.y + 200 / start.scale);
  });
});

it('replaces only texts that exist', () => {
  const source = main + hints;
  for (const [mouse] of FOR_FINGERS) expect(source).toContain(mouse);
});

describe('fingers', () => {
  const at = (x: number, y = 0) => ({ x, y });
  const hands = () => {
    const log: string[] = [];
    const fingers = new Fingers({
      aim: ({ x }) => log.push(`aim ${x}`),
      hold: ({ x }) => log.push(`hold ${x}`),
      drop: ({ x }) => log.push(`drop ${x}`),
      cancel: () => log.push('cancel'),
      pinch: (factor, from, to) => log.push(`pinch ${factor} ${from.x} ${to.x}`),
    });
    return { log, fingers };
  };

  it('act at once on a short tap', () => {
    const { log, fingers } = hands();
    fingers.press(1, at(5), 0);
    fingers.lift(1, at(5));
    expect(log).toEqual(['aim 5', 'hold 5', 'drop 5']);
  });

  it('aim while one rests and slides', () => {
    const { log, fingers } = hands();
    fingers.press(1, at(5), 0);
    fingers.wait(PATIENCE / 2);
    fingers.wait(PATIENCE);
    fingers.wait(1);
    fingers.move(1, at(9));
    fingers.lift(1, at(9));
    expect(log).toEqual(['aim 5', 'hold 5', 'aim 9', 'drop 9']);
  });

  it('do nothing but zoom when there are two, until all are gone', () => {
    const { log, fingers } = hands();
    fingers.press(1, at(0), 0);
    fingers.press(2, at(100), 0.05);
    fingers.wait(1);
    fingers.move(2, at(200));
    fingers.lift(2, at(200));
    fingers.move(1, at(50));
    fingers.lift(1, at(50));
    expect(log).toEqual(['aim 0', 'cancel', 'pinch 2 50 100']);
    fingers.press(3, at(1), 2);
    fingers.lift(3, at(1));
    expect(log.slice(3)).toEqual(['aim 1', 'hold 1', 'drop 1']);
  });

  it('let go when the browser takes over', () => {
    const { log, fingers } = hands();
    fingers.press(1, at(0), 0);
    fingers.forget();
    fingers.lift(1, at(0));
    expect(log).toEqual(['aim 0', 'cancel']);
  });
});
