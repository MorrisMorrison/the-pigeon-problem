import { expect, it } from 'vitest';
import { sharpScale, zoomCamera } from '../src/zoom';

const core = { x: 152, y: 104 };
const off = { x: 40, y: 30 };

it('enlarges by whole pixels of the screen, whatever the display scaling', () => {
  for (const ratio of [1, 1.25, 1.5, 2]) {
    const onScreen = sharpScale(3.8, ratio) * ratio;
    expect(onScreen).toBeCloseTo(Math.round(onScreen));
    expect(onScreen).toBeLessThanOrEqual(3.8 * ratio);
  }
  expect(sharpScale(0.7, 1)).toBeCloseTo(0.7);
});

it('starts with the core tile filling the width, in the middle', () => {
  const c = zoomCamera(0, 304, 208, 16, off);
  expect(16 * c.scale).toBeCloseTo(304);
  expect(off.x * c.scale + c.x).toBeCloseTo(152);
  expect(off.y * c.scale + c.y).toBeCloseTo(104);
});

it('ends with the whole level at normal size', () => {
  for (const point of [core, off]) {
    const c = zoomCamera(1, 304, 208, 16, point);
    expect([c.scale, c.x, c.y].map((n) => Math.round(n * 1e6) / 1e6 + 0)).toEqual([1, 0, 0]);
  }
});

it('only ever zooms out', () => {
  const scales = Array.from({ length: 21 }, (_, i) => zoomCamera(i / 20, 304, 208, 16, core).scale);
  for (let i = 1; i < scales.length; i++) expect(scales[i]).toBeLessThan(scales[i - 1]);
});
