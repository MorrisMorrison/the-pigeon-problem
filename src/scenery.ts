import { DAY } from './sprites';

export const TILE = 16;

export type Ctx = CanvasRenderingContext2D;
/** Width of the scenery around the field, in pixels. */
export interface Edge {
  top: number;
  side: number;
  bottom: number;
}

/** Colours of things far below are pale, so that the place itself stands out. */
export const STREET = { ground: '#8f9a94', kerb: '#a9b2ab', road: '#6f7682', line: '#b9bfc6', leaf: '#5f8a6a', leafLight: '#7aa37f', leafDark: '#4b7058' };

/** Same pattern every time, without storing it. */
export function speck(n: number): number {
  // Mixed twice, because a single multiplication lines the specks up.
  let v = Math.imul(n ^ 0x5bd1e995, 0x9e3779b1);
  v = Math.imul(v ^ (v >>> 15), 0x85ebca6b);
  return ((v ^ (v >>> 13)) >>> 0) / 4294967296;
}

export const brush = (ctx: Ctx): Box => (colour, x, y, w, h) => {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w, h);
};

export type Box = (colour: string, x: number, y: number, w: number, h: number) => void;

export function pane(box: Box, x: number, y: number, w: number, h: number): void {
  box(DAY.k, x - 1, y - 1, w + 2, h + 2);
  box(DAY.frame, x, y, w, h);
  box(DAY.pane, x + 2, y + 2, w - 4, h - 4);
  box('#c4e6f5', x + 3, y + 3, 2, h - 8);
  box(DAY.frame, x + w / 2 - 1, y, 2, h);
  box(DAY.frame, x, y + Math.round(h * 0.45), w, 1);
  box('#cfc3ae', x - 2, y + h + 1, w + 4, 2);
}

export function shutters(box: Box, x: number, y: number, w: number, h: number): void {
  pane(box, x, y, w, h);
  for (const s of [x - 10, x + w + 2]) {
    box(DAY.k, s, y - 1, 8, h + 2);
    box('#4f8a76', s + 1, y, 6, h);
    for (let k = 2; k < h; k += 3) box('#3d6e5e', s + 1, y + k, 6, 1);
  }
}

export function tree(box: Box, x: number, y: number): void {
  for (const [r, colour] of [[11, STREET.leafDark], [10, STREET.leaf]] as const) {
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.round(Math.sqrt(r * r - dy * dy));
      box(colour, x - half, y + dy, half * 2, 1);
    }
  }
  for (const [dx, dy] of [[-5, -5], [1, -7], [-7, 1], [3, -1], [-2, 3], [5, 4]]) box(STREET.leafLight, x + dx, y + dy, 3, 2);
}

export function car(box: Box, x: number, y: number, colour: string): void {
  box('#4a505c', x - 1, y - 1, 24, 9);
  box(colour, x, y, 22, 7);
  box('#aebfca', x + 5, y + 1, 3, 5);
  box('#aebfca', x + 15, y + 1, 2, 5);
}

/** Roof tiles seen from above. */
export function tiles(box: Box, x: number, y: number, w: number, h: number): void {
  box('#a65a4a', x, y, w, h);
  for (let r = 0; r * 6 < h; r++) {
    if (r * 6 + 5 < h) box('#83443a', x, y + r * 6 + 5, w, 1);
    for (let c = (r % 2) * 4; c < w; c += 8) box('#94503f', x + c, y + r * 6, 1, Math.min(5, h - r * 6));
  }
}

export function chimney(box: Box, x: number, y: number): void {
  box(DAY.k, x - 1, y - 1, 14, 16);
  box('#b5654a', x, y, 12, 14);
  box('#8c4a37', x, y + 6, 12, 8);
  for (const r of [8, 11]) box('#6d382b', x, y + r, 12, 1);
  box('#d8cfc0', x, y, 12, 2);
  box(DAY.k, x + 2, y + 2, 3, 3);
  box(DAY.k, x + 7, y + 2, 3, 3);
}
