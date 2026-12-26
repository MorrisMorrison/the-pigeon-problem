import { COLS, EXIT_TICKS } from './data';
import type { WaveResult } from './sim';

export const TILE = 20;
export const BOARD_X = 4;
export const BOARD_Y = 34;
export const SCENE_W = 128;
export const SCENE_H = 116;

export interface Point {
  x: number;
  y: number;
}

export interface PigeonView extends Point {
  id: number;
  flying: boolean;
  scared: boolean;
  /** True when the pigeon faces left. */
  flip: boolean;
}

export interface Frame {
  dirty: boolean[];
  pigeons: PigeonView[];
  landed: number;
  scared: number;
}

/** Bottom centre of a tile, where things stand. */
export function tilePoint(tile: number): Point {
  return {
    x: BOARD_X + (tile % COLS) * TILE + TILE / 2,
    y: BOARD_Y + Math.floor(tile / COLS) * TILE + TILE - 2,
  };
}

function outside(pigeon: number): Point {
  return { x: pigeon % 2 ? -12 : SCENE_W + 12, y: 14 + ((pigeon * 7) % 24) };
}

interface Path {
  from: Point;
  to: Point;
  start: number;
  end: number;
  leaving: boolean;
  scared: boolean;
}

/** What the scene looks like at one tick of a wave. */
export function frameAt(wave: WaveResult, startDirty: boolean[], tick: number): Frame {
  const dirty = [...startDirty];
  const paths = new Map<number, Path>();
  let landed = 0;
  let scared = 0;

  for (const e of wave.events) {
    if (e.t > tick) break;
    if (e.type === 'drop') {
      dirty[e.tile] = true;
    } else if (e.type === 'land') {
      landed++;
    } else if (e.type === 'fly') {
      const from = paths.get(e.pigeon)?.to ?? outside(e.pigeon);
      paths.set(e.pigeon, { from, to: tilePoint(e.tile), start: e.t, end: e.arrive, leaving: false, scared: false });
    } else {
      const fled = e.type === 'flee';
      if (fled) scared++;
      const from = paths.get(e.pigeon)?.to ?? tilePoint(e.tile);
      paths.set(e.pigeon, { from, to: outside(e.pigeon), start: e.t, end: e.t + EXIT_TICKS, leaving: true, scared: fled });
    }
  }

  const pigeons: PigeonView[] = [];
  for (const [id, p] of paths) {
    const progress = Math.min(1, (tick - p.start) / (p.end - p.start));
    if (p.leaving && progress === 1) continue;
    pigeons.push({
      id,
      x: p.from.x + (p.to.x - p.from.x) * progress,
      y: p.from.y + (p.to.y - p.from.y) * progress - Math.sin(progress * Math.PI) * 10,
      flying: progress < 1,
      scared: p.scared,
      flip: p.to.x < p.from.x,
    });
  }
  pigeons.sort((a, b) => a.y - b.y);
  return { dirty, pigeons, landed, scared };
}
