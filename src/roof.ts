import { brush, chimney, speck, STREET, TILE, tiles, tree, type Box, type Ctx, type Edge } from './scenery';
import { DAY } from './sprites';

/** The roof terrace: wooden boards in the middle, gravel around them, and what else lives on a roof along the edges. */
export function roof(ctx: Ctx, width: number, height: number, { top, side, bottom }: Edge): void {
  const box = brush(ctx);
  const left = -side;
  const right = width + side;

  // The street on both sides, far below, and the neighbour's roof behind it.
  box(STREET.road, left, -top, side * 2 + width, top + height + bottom);
  for (const x of [left, right - 9]) {
    box(STREET.kerb, x, -top, 9, top + height + bottom);
    box(STREET.ground, x + 1, -top, 7, top + height + bottom);
  }
  for (const y of [10, 78, 150]) {
    tree(box, left + 1, y);
    tree(box, right - 2, y + 24);
  }

  // The roof reaches a little beyond the field.
  const strip = 19;
  const wall = { x: -strip, y: -top, w: width + 2 * strip, h: height + top + 3 };
  gravel(box, wall.x, wall.y, wall.w, wall.h);

  // Two shades of gravel show where things can be placed.
  for (let i = 0; i < (width * height) / TILE ** 2; i++) {
    const x = i % (width / TILE);
    const y = Math.floor(i / (width / TILE));
    if ((x + y) % 2 === 0) {
      ctx.globalAlpha = 0.07;
      box('#3a2a18', x * TILE, y * TILE, TILE, TILE);
      ctx.globalAlpha = 1;
    }
  }
  boards(box, 4 * TILE, 2 * TILE, width - 8 * TILE, height - 4 * TILE);

  // Low wall around the edge.
  for (const x of [wall.x - 4, wall.x + wall.w]) {
    box(DAY.k, x, wall.y, 4, wall.h + 1);
    box('#e4dac8', x + 1, wall.y, 2, wall.h);
  }
  box('#e4dac8', wall.x - 4, height + 1, wall.w + 8, 3);
  box(DAY.k, wall.x - 4, height + 4, wall.w + 8, 1);
  box('#b5654a', wall.x - 4, height + 5, wall.w + 8, bottom - 5);

  // Along the back: the way up, chimneys and an aerial.
  tiles(box, wall.x, -top, wall.w, 7);
  box(DAY.k, wall.x, -top + 7, wall.w, 1);
  stairs(box, width / 2 - 24, -top);
  chimney(box, 36, -17);
  chimney(box, 52, -17);
  chimney(box, width - 62, -17);
  aerial(box, 100, -3);
  aerial(box, width - 90, -3);

  // On the sides: ventilation, a water butt and solar panels.
  vent(box, -17, 24);
  vent(box, -17, 42);
  panel(box, -17, 120);
  panel(box, -17, 146);
  panel(box, width + 2, 34);
  panel(box, width + 2, 60);
  vent(box, width + 2, 130);
  vent(box, width + 2, 170);
  chimney(box, -15, 84);
  chimney(box, width + 4, 98);
}

function gravel(box: Box, x: number, y: number, w: number, h: number): void {
  box('#c4b08c', x, y, w, h);
  for (let i = 0; i < (w * h) / 55; i++) {
    box(i % 3 ? '#a8946f' : '#d9c8a6', x + Math.floor(speck(i * 9 + 1) * w), y + Math.floor(speck(i * 7 + 31) * h), 1, 1);
  }
}

/** Boards are half a tile high, and their two shades keep the tiles countable. */
function boards(box: Box, x0: number, y0: number, w: number, h: number): void {
  box('#7a5238', x0 - 2, y0 - 2, w + 4, h + 4);
  for (let y = 0; y < h; y += 8) {
    for (let x = 0; x < w; x += TILE) {
      const light = (x / TILE + Math.floor(y / TILE)) % 2 === 0;
      box(light ? '#b98d63' : '#ae8259', x0 + x, y0 + y, TILE, 7);
      box(light ? '#a97e56' : '#9f744d', x0 + x + 3, y0 + y + 3, 7, 1);
    }
    box('#8d6544', x0, y0 + y + 7, w, 1);
    for (let x = ((y / 8) % 2) * 24 + 23; x < w; x += 48) box('#8d6544', x0 + x, y0 + y, 1, 7);
  }
}

function stairs(box: Box, x: number, y: number): void {
  box(DAY.k, x - 1, y, 50, 24);
  box(DAY.wall, x, y, 48, 23);
  box(DAY.wallLine, x + 3, y + 10, 8, 1);
  box(DAY.wallLine, x + 36, y + 15, 8, 1);
  box('#a65a4a', x - 3, y, 54, 4);
  box('#83443a', x - 3, y + 4, 54, 1);
  box(DAY.k, x + 16, y + 7, 16, 16);
  box('#4f8a76', x + 17, y + 8, 14, 15);
  box('#3d6e5e', x + 19, y + 10, 10, 5);
  box('#ffe08a', x + 28, y + 17, 1, 2);
}

function aerial(box: Box, x: number, y: number): void {
  box(DAY.k, x, y - 18, 1, 18);
  for (const [k, half] of [[17, 6], [13, 5], [9, 4]]) box(DAY.k, x - half, y - k, half * 2 + 1, 1);
}

function vent(box: Box, x: number, y: number): void {
  box(DAY.k, x, y, 15, 13);
  box('#c9ced6', x + 1, y + 1, 13, 11);
  for (let k = 0; k < 4; k++) box('#8b93a7', x + 3, y + 3 + k * 2, 9, 1);
}

function panel(box: Box, x: number, y: number): void {
  box(DAY.k, x, y, 15, 23);
  box('#34517a', x + 1, y + 1, 13, 21);
  for (const k of [5, 10]) box('#5f86b5', x + k, y + 1, 1, 21);
  for (const k of [6, 11, 16]) box('#5f86b5', x + 1, y + k, 13, 1);
}
