import { describe, expect, it } from 'vitest';
import { emptyBoard } from '../src/board';
import { frameAt, tilePoint } from '../src/playback';
import { simulateWave, type WaveResult } from '../src/sim';

const clean = Array.from({ length: 24 }, () => false);

const wave: WaveResult = {
  events: [
    { t: 10, type: 'fly', pigeon: 0, tile: 8, arrive: 40 },
    { t: 40, type: 'land', pigeon: 0, tile: 8 },
    { t: 100, type: 'drop', pigeon: 0, tile: 8 },
    { t: 160, type: 'leave', pigeon: 0, tile: 8 },
  ],
  dirty: clean.map((_, i) => i === 8),
  pigeons: 1,
  scared: 0,
  duration: 180,
};

describe('frameAt', () => {
  it('shows nothing before the first pigeon and after the last', () => {
    expect(frameAt(wave, clean, 5).pigeons).toEqual([]);
    expect(frameAt(wave, clean, 180).pigeons).toEqual([]);
  });
  it('flies a pigeon in and sits it on its tile', () => {
    expect(frameAt(wave, clean, 25).pigeons[0].flying).toBe(true);
    const [sitting] = frameAt(wave, clean, 50).pigeons;
    expect(sitting.flying).toBe(false);
    expect(sitting.x).toBeCloseTo(tilePoint(8).x);
    expect(sitting.y).toBeCloseTo(tilePoint(8).y);
  });
  it('shows a dropping only once it has fallen', () => {
    expect(frameAt(wave, clean, 99).dirty[8]).toBe(false);
    expect(frameAt(wave, clean, 100).dirty[8]).toBe(true);
  });
  it('ends on the same dirt as the simulation, with no pigeons left', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const real = simulateWave(emptyBoard(), seed);
      const last = frameAt(real, clean, real.duration);
      expect(last.dirty).toEqual(real.dirty);
      expect(last.pigeons).toEqual([]);
    }
  });
});
