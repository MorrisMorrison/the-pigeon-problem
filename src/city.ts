import { blocks, crossing, pavement, road } from './district';
import type { Level } from './levels';
import { brush, speck, TILE, tree, type Box, type Ctx, type Edge } from './scenery';
import { DAY } from './sprites';

/** Towers of the city: front, its shaded lines, and the roof. */
const TOWERS = [['#8d97a8', '#7a8496', '#a9b2c0'], ['#b59a86', '#a08672', '#cbb5a4'], ['#7f8f8c', '#6d7d7a', '#9dacaa'], ['#a88f9c', '#947b88', '#c2adb8']] as const;

/** Wide avenues between towers, and a park around the district. */
export function city(ctx: Ctx, level: Level, edge: Edge): void {
  const box = brush(ctx);
  const width = level.cols * TILE;
  const height = level.rows * TILE;
  pavement(box, width, height, edge);
  const down = [4, 26];
  const across = [2, 16];
  for (const c of down) road(box, c * TILE - 6, -edge.top, 28, height + edge.top + edge.bottom, false);
  for (const r of across) road(box, -edge.side, r * TILE + 2, width + 2 * edge.side, 28, true);
  for (const c of down) for (const r of across) box('#6f7682', c * TILE - 4, r * TILE + 4, 24, 24);
  for (const c of down) for (const r of [6, 12]) crossing(box, c * TILE - 4, r * TILE + 2);
  park(box, level);
  for (const [c, r, w, h] of blocks(level)) tower(ctx, box, level, edge, c, r, w, h);
}

/** Lawn, paths and flowers. All of it is flat, because anything can be built there. */
function park(box: Box, { centre }: Level): void {
  const [cx, cy] = [centre[0] * TILE + 8, centre[1] * TILE + 8];
  const [w, h] = [11 * TILE, 9 * TILE];
  const [x, y] = [cx - w / 2, cy - h / 2];
  box('#c9bfa6', x - 3, y - 3, w + 6, h + 6);
  box('#86a878', x, y, w, h);
  for (let r = 0; r * 8 < h; r += 2) box('#7fa071', x, y + r * 8, w, 8);
  for (let i = 0; i < 130; i++) {
    const [fx, fy] = [x + 2 + Math.floor(speck(i * 7 + 1) * (w - 5)), y + 2 + Math.floor(speck(i * 11 + 5) * (h - 4))];
    box(i % 9 === 0 ? '#f0d9e0' : i % 9 === 1 ? '#f2e3a0' : '#74966a', fx, fy, i % 9 < 2 ? 1 : 2, 1);
  }
  box('#cfc6ae', cx - 6, y, 12, h);
  box('#cfc6ae', x, cy - 6, w, 12);
  for (const [r, colour] of [[34, '#b8ad93'], [32, '#cfc6ae']] as const) {
    for (let dy = -r; dy < r; dy++) {
      const half = Math.round(Math.sqrt(r * r - dy * dy));
      box(colour, cx - half, cy + dy, half * 2, 1);
    }
  }
}

/** Taller than the houses of the district: more front, less roof. Towers at the edge go on outside the picture. */
function tower(ctx: Ctx, box: Box, { cols, rows }: Level, edge: Edge, c: number, r: number, w: number, h: number): void {
  const [front, line, roof] = TOWERS[(c + r) % TOWERS.length];
  const left = c * TILE - (c === 0 ? edge.side : 0);
  const right = (c + w) * TILE + (c + w === cols ? edge.side : 0);
  const top = r * TILE - (r === 0 ? edge.top : 0);
  const ends = r + h === rows;
  const bottom = (r + h) * TILE + (ends ? edge.bottom : 0);
  const high = ends ? 0 : 20;
  ctx.globalAlpha = 0.28;
  box('#1c1730', left, bottom, right - left, 4);
  if (c + w < cols) box('#1c1730', right, top + 4, 5, bottom - top);
  ctx.globalAlpha = 1;
  // The roof, with a low wall around it.
  box('#d8d3c8', left, top, right - left, bottom - top - high);
  box(roof, left + 2, top + 2, right - left - 4, bottom - top - high - 4);
  const n = c * 31 + r;
  if (bottom - top - high > 20) {
    const x = left + 8 + Math.floor(speck(n) * 8);
    if (n % 3 === 0) tree(box, x + 10, top + 16);
    else {
      box(DAY.k, x - 1, top + 6, 14, 12);
      box('#c4cad2', x, top + 7, 12, 10);
      for (let k = 2; k < 10; k += 2) box('#8a93a0', x + 1, top + 7 + k, 10, 1);
    }
  }
  if (!high) return;
  box(front, left, bottom - high, right - left, high);
  for (let y = 0; y < 3; y++) {
    box(line, left, bottom - high + 5 + y * 6, right - left, 1);
    for (let x = left + 3, k = 0; x + 4 <= right - 2; x += 6, k++) box(speck(n * 17 + y * 7 + k) > 0.7 ? '#ffe08a' : '#c4e6f5', x, bottom - high + 1 + y * 6, 4, 3);
  }
  box('#4a505c', left, bottom - 1, right - left, 1);
}
