import { describe, expect, it } from 'vitest';
import { emptyBoard } from '../src/board';
import { EXIT_TICKS, WAVE_TICKS } from '../src/data';
import { simulateWave } from '../src/sim';

const seeds = Array.from({ length: 50 }, (_, i) => i + 1);

describe('simulateWave', () => {
  it('gives the same wave for the same board and seed', () => {
    expect(simulateWave(emptyBoard(), 42)).toEqual(simulateWave(emptyBoard(), 42));
  });
  it('does not change the board it was given', () => {
    const board = emptyBoard();
    simulateWave(board, 42);
    expect(board).toEqual(emptyBoard());
  });
  it('dirties exactly the tiles that got a dropping, and keeps old dirt', () => {
    const board = emptyBoard();
    board[23].dirty = true;
    const wave = simulateWave(board, 3);
    const dropped = new Set(wave.events.filter((e) => e.type === 'drop').map((e) => e.tile));
    wave.dirty.forEach((d, i) => expect(d).toBe(i === 23 || dropped.has(i)));
  });
  it('lets no pigeon land where the scare value reaches its nerve', () => {
    const board = emptyBoard();
    board[7].item = { kind: 'owl', history: [] };
    const guarded = [0, 1, 2, 6, 7, 8, 12, 13, 14];
    for (const seed of seeds) {
      const landings = simulateWave(board, seed).events.filter((e) => e.type === 'land');
      for (const e of landings) expect(guarded).not.toContain(e.tile);
    }
  });
  it('lands each pigeon at most 3 times and sends every pigeon away', () => {
    for (const seed of seeds) {
      const { events, pigeons } = simulateWave(emptyBoard(), seed);
      for (let id = 0; id < pigeons; id++) {
        const own = events.filter((e) => e.pigeon === id);
        expect(own.filter((e) => e.type === 'land').length).toBeLessThanOrEqual(3);
        expect(['flee', 'leave']).toContain(own[own.length - 1].type);
      }
    }
  });
  it('never puts two pigeons on one tile', () => {
    for (const seed of seeds) {
      const sitting = new Map<number, number>();
      for (const e of simulateWave(emptyBoard(), seed).events) {
        for (const [tile, id] of sitting) if (id === e.pigeon && e.type !== 'drop') sitting.delete(tile);
        if (e.type !== 'land') continue;
        expect(sitting.has(e.tile)).toBe(false);
        sitting.set(e.tile, e.pigeon);
      }
    }
  });
  it('lists events in order and ends within 45 seconds', () => {
    for (const seed of seeds) {
      const { events, duration } = simulateWave(emptyBoard(), seed);
      for (let i = 1; i < events.length; i++) expect(events[i].t).toBeGreaterThanOrEqual(events[i - 1].t);
      expect(duration).toBeLessThanOrEqual(WAVE_TICKS + EXIT_TICKS);
    }
  });
});
