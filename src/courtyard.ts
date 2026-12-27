import { isWall, type Level } from './levels';
import { brush, chimney, pane, speck, TILE, tiles, type Box, type Ctx, type Edge } from './scenery';
import { DAY } from './sprites';

/** The courtyard between four houses. The outer walls of the level are the houses, the inner ones are garden walls. */
export function courtyard(ctx: Ctx, level: Level, { top, side, bottom }: Edge): void {
  const box = brush(ctx);
  const { cols, rows } = level;
  const width = cols * TILE;
  const height = rows * TILE;
  const wall = (c: number, r: number): boolean => isWall(level, r * cols + c);

  // Cobbles everywhere first, so that the gateways are paved as well.
  box('#9aa08f', -side, -top, width + 2 * side, height + top + bottom);
  for (let r = Math.floor(-top / TILE); r < rows + bottom / TILE; r++) {
    for (let c = -side / TILE; c < cols + side / TILE; c++) {
      const [x, y] = [c * TILE, r * TILE];
      if ((c + r) % 2 === 0) box('#939988', x, y, TILE, TILE);
      for (let k = 0; k < 4; k++) box('#868c7b', x + ((k * 8 + (k > 1 ? 4 : 0)) % TILE), y + 3 + (k >> 1) * 8, 5, 1);
    }
  }
  yard(ctx, box, level);

  // Houses to the left, right and front are seen from above.
  for (let r = 0; r < rows; r++) {
    if (wall(0, r)) tiles(box, -side, r * TILE, side + TILE, TILE);
    if (wall(cols - 1, r)) tiles(box, width - TILE, r * TILE, side + TILE, TILE);
  }
  for (let c = 0; c < cols; c++) if (wall(c, rows - 1)) tiles(box, c * TILE, height - TILE, TILE, bottom + TILE);
  for (const x of [-side, width]) tiles(box, x, height - TILE, side, bottom + TILE);
  gutters(box, level);

  // The house at the back shows its front.
  box(DAY.wall, -side, -top, width + 2 * side, top);
  for (let c = 0; c < cols; c++) if (wall(c, 0)) box(DAY.wall, c * TILE, 0, TILE, TILE);
  for (let y = -top + 9; y < 12; y += 8) {
    for (let x = -side + ((y >> 3) & 1) * 12; x < width + side; x += 24) if (y < 0 || (x >= 0 && x < width && wall(Math.floor(x / TILE), 0))) box(DAY.wallLine, x, y, 6, 1);
  }
  box('#a65a4a', -side, -top, width + 2 * side, 4);
  box('#83443a', -side, -top + 4, width + 2 * side, 1);
  for (let c = 0; c < cols; c++) {
    if (!wall(c, 0)) continue;
    box('#8a7a68', c * TILE, 12, TILE, 4);
    ctx.globalAlpha = 0.25;
    box('#1c1730', c * TILE, 16, TILE, 4);
    ctx.globalAlpha = 1;
  }
  for (const c of [1, 9, 12, 15, 18, 21]) pane(box, c * TILE - 2, -20, 18, 22);
  laundry(box, 10 * TILE + 4, -9, 28);
  laundry(box, 16 * TILE + 4, -9, 28);
  arch(box, level);

  chimney(box, -26, 40);
  chimney(box, -26, 196);
  chimney(box, width + 12, 120);
  chimney(box, width + 12, 200);
  gardenWalls(ctx, box, level);
}

/** Flat things on the ground only, because anything can be built on top of them. */
function yard(ctx: Ctx, box: Box, { centre }: Level): void {
  const [cx, cy] = [centre[0] * TILE + TILE / 2, centre[1] * TILE + TILE / 2];
  ctx.globalAlpha = 0.45;
  for (const [r, colour] of [[42, '#7d8373'], [40, '#b9b7a4']] as const) {
    for (let dy = -r; dy < r; dy++) {
      const half = Math.round(Math.sqrt(r * r - dy * dy));
      box(colour, cx - half, cy + dy, half * 2, 1);
    }
  }
  ctx.globalAlpha = 1;
  // Hopscotch, drawn in chalk.
  for (const [x, y] of [[0, 0], [8, 0], [4, 8], [0, 16], [8, 16], [4, 24]]) {
    ctx.strokeStyle = '#d9ddcf';
    ctx.lineWidth = 1;
    ctx.strokeRect(300.5 + x, 180.5 + y, 8, 8);
  }
  for (const [x, y] of [[60, 190], [262, 36]]) {
    box('#5b6057', x, y, 12, 10);
    for (let k = 1; k < 5; k++) box('#3d423c', x + 1, y + k * 2 - 1, 10, 1);
  }
  // Moss and leaves.
  for (let i = 0; i < 90; i++) {
    const x = 18 + Math.floor(speck(i * 11 + 3) * 330);
    const y = 18 + Math.floor(speck(i * 5 + 17) * 204);
    box(i % 4 ? '#7f9670' : '#c08a4a', x, y, 2, 1);
  }
}

/** Edge of the roofs, on every side of a house that faces the yard. */
function gutters(box: Box, level: Level): void {
  const { cols, rows } = level;
  const width = cols * TILE;
  const y = (rows - 1) * TILE;
  for (let r = 1; r < rows - 1; r++) {
    if (isWall(level, r * cols)) box('#d8cfc0', TILE - 3, r * TILE, 3, TILE);
    if (isWall(level, r * cols + cols - 1)) box('#d8cfc0', width - TILE, r * TILE, 3, TILE);
  }
  for (let c = 1; c < cols - 1; c++) if (isWall(level, (rows - 1) * cols + c)) box('#d8cfc0', c * TILE, y, TILE, 3);
}

/** The way through the house at the back. */
function arch(box: Box, level: Level): void {
  const open = Array.from({ length: level.cols }, (_, c) => c).filter((c) => !isWall(level, c));
  const x = open[0] * TILE;
  const w = open.length * TILE;
  box('#cfc3ae', x - 3, -21, w + 6, 21);
  box('#cfc3ae', x - 3, 0, 3, 16);
  box('#cfc3ae', x + w, 0, 3, 16);
  for (let k = 0; k < 5; k++) box('#3a3644', x + [10, 6, 3, 1, 0][k], -18 + k, w - 2 * [10, 6, 3, 1, 0][k], 1);
  box('#3a3644', x, -13, w, 13);
  box('#57525c', x, -5, w, 5);
}

function laundry(box: Box, x: number, y: number, w: number): void {
  box('#8a7a68', x, y, w, 1);
  ['#e2506a', '#ffffff', '#5f86b5', '#ffe08a'].forEach((colour, i) => box(colour, x + 2 + i * 6, y + 1, 5, i % 2 ? 7 : 5));
}

function gardenWalls(ctx: Ctx, box: Box, level: Level): void {
  const { cols, rows } = level;
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      const tile = r * cols + c;
      if (!isWall(level, tile)) continue;
      const [x, y] = [c * TILE, r * TILE];
      // Seen from above, with bricks where the wall faces the player.
      box('#c9775a', x, y, TILE, TILE);
      box('#d98d6f', x + 2, y + 2, TILE - 4, 2);
      if (!isWall(level, tile + cols)) {
        box('#8c4a37', x, y + 7, TILE, 9);
        for (let k = 0; k < 3; k++) {
          box('#6d382b', x, y + 7 + k * 3, TILE, 1);
          box('#6d382b', x + (k % 2 ? 4 : 11), y + 7 + k * 3, 1, 3);
        }
        ctx.globalAlpha = 0.25;
        box('#1c1730', x, y + TILE, TILE, 3);
        ctx.globalAlpha = 1;
      }
      // Ivy on every other piece.
      if (tile % 2) continue;
      for (let k = 0; k < 9; k++) {
        box(k % 3 ? '#4f8a5f' : '#6fa876', x + Math.floor(speck(tile * 13 + k) * 13), y + 1 + Math.floor(speck(tile * 7 + k * 5) * 11), 3, 2);
      }
    }
  }
}
