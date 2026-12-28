import { isWall, type Level } from './levels';
import { brush, chimney, speck, TILE, tiles, tree, type Box, type Ctx, type Edge } from './scenery';
import { DAY } from './sprites';

/** Four rows of houses with streets between them, and a paved square around the courtyard. */
export function district(ctx: Ctx, level: Level, edge: Edge): void {
  const box = brush(ctx);
  const width = level.cols * TILE;
  const height = level.rows * TILE;
  pavement(box, width, height, edge);
  // Streets run through the gateways. The lines are flat, because anything can be built on them.
  for (const c of [5, 21]) road(box, c * TILE - 6, -edge.top, 28, height + edge.top + edge.bottom, false);
  for (const r of [3, 13]) road(box, -edge.side, r * TILE - 6, width + 2 * edge.side, 28, true);
  for (const c of [5, 21]) for (const r of [3, 13]) box('#6f7682', c * TILE - 4, r * TILE - 4, 24, 24);
  square(ctx, box, level);
  for (const c of [5, 21]) for (const r of [6, 10]) crossing(box, c * TILE - 4, r * TILE + 2);
  for (const [x, y] of [[150, 52], [262, 214], [86, 130], [342, 130]]) manhole(box, x, y);
  for (const [c, r, w, h] of blocks(level)) house(ctx, box, level, edge, c, r, w, h);
}

export function pavement(box: Box, width: number, height: number, { top, side, bottom }: Edge): void {
  box('#a3aaa0', -side, -top, width + 2 * side, height + top + bottom);
  for (let y = -top; y < height + bottom; y += 8) {
    box('#969d93', -side, y + 7, width + 2 * side, 1);
    for (let x = -side + ((y >> 3) & 1) * 8; x < width + side; x += 16) box('#969d93', x, y, 1, 7);
  }
}

export function road(box: Box, x: number, y: number, w: number, h: number, across: boolean): void {
  box('#c3c8bf', x, y, w, h);
  if (across) box('#6f7682', x, y + 2, w, h - 4);
  else box('#6f7682', x + 2, y, w - 4, h);
  for (let k = 4; k < (across ? w : h); k += 16) {
    if (across) box('#b9bfc6', x + k, y + h / 2, 7, 1);
    else box('#b9bfc6', x + w / 2, y + k, 1, 7);
  }
}

export function crossing(box: Box, x: number, y: number): void {
  for (let k = 0; k < 24; k += 6) box('#d5d9d6', x + k + 1, y, 3, 11);
}

function manhole(box: Box, x: number, y: number): void {
  box('#5b6067', x, y + 1, 8, 6);
  box('#5b6067', x + 1, y, 6, 8);
  for (let k = 2; k < 7; k += 2) box('#7f858d', x + 1, y + k, 6, 1);
}

/** Pale rings of stone around the middle. */
function square(ctx: Ctx, box: Box, { centre }: Level): void {
  const [cx, cy] = [centre[0] * TILE + 8, centre[1] * TILE + 8];
  for (const [r, colour] of [[46, '#8f8a7c'], [44, '#c9bfa6'], [32, '#b8ad93'], [30, '#cfc6ae']] as const) {
    for (let dy = -r; dy < r; dy++) {
      const half = Math.round(Math.sqrt(r * r - dy * dy));
      box(colour, cx - half, cy + dy, half * 2, 1);
    }
  }
  ctx.globalAlpha = 0.4;
  for (let i = 0; i < 60; i++) {
    const [a, d] = [speck(i * 3 + 1) * Math.PI * 2, 10 + speck(i * 5 + 2) * 32];
    box('#8f8a7c', Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d), 3, 1);
  }
  ctx.globalAlpha = 1;
}

/** The walls of the level as rectangles: column, row, width and height. */
export function blocks(level: Level): [number, number, number, number][] {
  const { cols, rows } = level;
  const wall = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < cols && r < rows && isWall(level, r * cols + c);
  const found: [number, number, number, number][] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!wall(c, r) || wall(c - 1, r) || wall(c, r - 1)) continue;
      let [w, h] = [1, 1];
      while (wall(c + w, r)) w++;
      while (wall(c, r + h)) h++;
      found.push([c, r, w, h]);
    }
  }
  return found;
}

/** A roof seen from above, and the front if it faces the player. Houses at the edge go on outside the picture. */
function house(ctx: Ctx, box: Box, { cols, rows }: Level, edge: Edge, c: number, r: number, w: number, h: number): void {
  const left = c * TILE - (c === 0 ? edge.side : 0);
  const right = (c + w) * TILE + (c + w === cols ? edge.side : 0);
  const top = r * TILE - (r === 0 ? edge.top : 0);
  const ends = r + h === rows;
  const bottom = (r + h) * TILE + (ends ? edge.bottom : 0);
  const front = ends ? 0 : 13;
  ctx.globalAlpha = 0.25;
  box('#1c1730', left, bottom, right - left, 3);
  if (c + w < cols) box('#1c1730', right, top + 3, 3, bottom - top);
  ctx.globalAlpha = 1;
  tiles(box, left, top, right - left, bottom - top - front);
  box('#c9775a', left, Math.round((top + bottom - front) / 2), right - left, 1);
  box('#d8cfc0', left, bottom - front - 2, right - left, ends ? 0 : 2);
  if (ends) box('#d8cfc0', left, top, right - left, 2);
  if (front) {
    box([DAY.wall, '#d9b8a0', '#c9d0c0'][(c + r) % 3], left, bottom - front, right - left, front);
    for (let x = left + 4; x + 7 <= right - 2; x += 12) {
      box(DAY.k, x, bottom - front + 2, 7, 8);
      box(DAY.pane, x + 1, bottom - front + 3, 5, 6);
      box(DAY.frame, x + 3, bottom - front + 3, 1, 6);
    }
    box('#8a7a68', left, bottom - 1, right - left, 1);
  }
  // Every house keeps something on its roof.
  if (w > 4) {
    chimney(box, left + 8, top + 5);
    tree(box, right - 16, top + 14);
  } else if (w > 2) chimney(box, c === 0 ? left + 10 : right - 22, top + 3);
}
