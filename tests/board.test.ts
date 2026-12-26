import { describe, expect, it } from 'vitest';
import { distance, emptyBoard, pigeonCount, scareMap, tileAttraction, wear } from '../src/board';
import type { ItemKind } from '../src/data';

const item = (kind: ItemKind, history: number[] = []) => ({ kind, history });

describe('distance', () => {
  it('counts diagonals as 1 and does not wrap around the edge', () => {
    expect(distance(0, 7)).toBe(1);
    expect(distance(5, 6)).toBe(5);
  });
});

describe('wear', () => {
  it('grows with each wave on the same tile', () => {
    expect(wear(item('owl', [3, 3]), 3)).toBe(2);
  });
  it('is zero on a tile the item has not used', () => {
    expect(wear(item('owl', [3, 3]), 4)).toBe(0);
  });
  it('is remembered after one wave elsewhere and forgotten after two', () => {
    expect(wear(item('owl', [3, 3, 4]), 3)).toBe(2);
    expect(wear(item('owl', [3, 3, 4, 4]), 3)).toBe(0);
  });
});

describe('scareMap', () => {
  it('gives a fresh owl 3 on its own and neighbouring tiles only', () => {
    const board = emptyBoard();
    board[0].item = item('owl');
    const scare = scareMap(board);
    expect([scare[0], scare[1], scare[6], scare[7]]).toEqual([3, 3, 3, 3]);
    expect(scare[2]).toBe(0);
  });
  it('never drops an owl below 0', () => {
    const board = emptyBoard();
    board[0].item = item('owl', [0, 0, 0, 0, 0]);
    expect(scareMap(board)[0]).toBe(0);
  });
  it('does not stack strips with each other, but adds them to an owl', () => {
    const board = emptyBoard();
    board[0].item = item('strips');
    board[1].item = item('strips');
    expect(scareMap(board)[2]).toBe(1);
    board[6].item = item('owl', [6, 6]);
    expect(scareMap(board)[7]).toBe(2);
  });
});

describe('attraction', () => {
  it('counts bare tiles as 0.5 and adds 1 for dirt', () => {
    expect(tileAttraction({ item: null, dirty: false })).toBe(0.5);
    expect(tileAttraction({ item: null, dirty: true })).toBe(1.5);
    expect(tileAttraction({ item: item('table'), dirty: true })).toBe(5);
  });
  it('brings 4 pigeons plus half the total attraction, rounded down', () => {
    const board = emptyBoard();
    expect(pigeonCount(board)).toBe(4);
    board[0].item = item('table');
    board[1].item = item('chair');
    expect(pigeonCount(board)).toBe(6);
  });
});
