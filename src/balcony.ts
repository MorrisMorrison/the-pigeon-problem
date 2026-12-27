import { DAY } from './sprites';

type Ctx = CanvasRenderingContext2D;

/** Colours of things far below are pale, so that the balcony stands out. */
const STREET = { ground: '#8f9a94', kerb: '#a9b2ab', road: '#6f7682', line: '#b9bfc6', leaf: '#5f8a6a', leafLight: '#7aa37f', leafDark: '#4b7058' };

/**
 * Everything around the balcony: the house behind it, the street far below and
 * the railing. The point 0, 0 is the top left corner of the floor, which is
 * width by height pixels. The margins are drawn outside of it.
 */
export function balcony(ctx: Ctx, width: number, height: number, margin: { top: number; side: number; bottom: number }): void {
  const box = (colour: string, x: number, y: number, w: number, h: number): void => {
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w, h);
  };
  const { top, side, bottom } = margin;
  const left = -side;
  const full = width + 2 * side;

  // The street, seen from above.
  box(STREET.ground, left, 0, full, height + bottom);
  const road = height + bottom - 20;
  box(STREET.kerb, left, road - 2, full, 2);
  box(STREET.road, left, road, full, 20);
  for (let x = left + 4; x < width + side; x += 18) box(STREET.line, x, road + 10, 9, 1);
  car(box, 24, road + 2, '#a65a52');
  car(box, 128, road + 2, '#5f7fa3');
  tree(box, left + 14, height - 22);
  tree(box, left + 12, height + 12);
  tree(box, width + 17, height - 30);
  tree(box, width + 19, height + 8);

  // The house. Next to the balcony one can see that it goes further down.
  const foot = 46;
  box(DAY.wall, left, -top, full, top + foot);
  for (let y = -top + 7; y < foot; y += 8) {
    for (let x = left + (((y + top) >> 3) % 2) * 12; x < width + side; x += 24) box(DAY.wallLine, x, y, 10, 1);
  }
  box('#6b7a72', left, foot, full, 3);
  pane(box, left + 7, 14, 16, 22);
  pane(box, width + side - 23, 14, 16, 22);
  box('#a65a4a', left, -top, full, 4);
  box('#83443a', left, -top + 4, full, 1);

  const middle = width / 2;
  shutters(box, 14, -38, 22, 24);
  shutters(box, width - 36, -38, 22, 24);
  door(box, middle, top);
  // A lamp on each side of the door.
  for (const x of [middle - 33, middle + 29]) {
    box(DAY.k, x, -30, 4, 2);
    box('#ffe08a', x, -28, 4, 5);
    box(DAY.k, x, -23, 4, 1);
  }

  // The balcony casts a shadow on the street.
  ctx.globalAlpha = 0.28;
  box('#1c1730', 6, foot + 3, width + 8, height - foot + 18);
  ctx.globalAlpha = 1;

  // Terracotta tiles. Two shades show where things can be placed.
  box('#c98a68', 0, 0, width, height);
  for (let y = 0; y < height; y += 16) {
    for (let x = 0; x < width; x += 16) {
      if (((x + y) / 16) % 2 === 0) box('#bf805f', x, y, 16, 16);
      box('#ad7152', x, y + 15, 16, 1);
      box('#ad7152', x + 15, y, 1, 16);
    }
  }
  ctx.globalAlpha = 0.25;
  box('#1c1730', 0, 0, width, 4);
  ctx.globalAlpha = 1;

  // Railing: seen from above on the sides, from the front below.
  for (const x of [-4, width]) {
    box(DAY.k, x, 0, 4, height + 2);
    box('#5b5f78', x + 1, 0, 1, height + 2);
  }
  box('#d8cfc0', -4, height + 10, width + 8, 5);
  box('#a89f92', -4, height + 15, width + 8, 3);
  for (let x = -4; x < width + 4; x += 5) box(DAY.k, x, height + 2, 1, 8);
  box(DAY.k, width + 3, height + 2, 1, 8);
  box(DAY.k, -4, height, width + 8, 3);
  box('#5b5f78', -3, height + 1, width + 6, 1);
  for (const x of [10, 74, 138]) flowers(box, x, height + 1);
}

type Box = (colour: string, x: number, y: number, w: number, h: number) => void;

function pane(box: Box, x: number, y: number, w: number, h: number): void {
  box(DAY.k, x - 1, y - 1, w + 2, h + 2);
  box(DAY.frame, x, y, w, h);
  box(DAY.pane, x + 2, y + 2, w - 4, h - 4);
  box('#c4e6f5', x + 3, y + 3, 2, h - 8);
  box(DAY.frame, x + w / 2 - 1, y, 2, h);
  box(DAY.frame, x, y + Math.round(h * 0.45), w, 1);
  box('#cfc3ae', x - 2, y + h + 1, w + 4, 2);
}

function shutters(box: Box, x: number, y: number, w: number, h: number): void {
  pane(box, x, y, w, h);
  for (const s of [x - 10, x + w + 2]) {
    box(DAY.k, s, y - 1, 8, h + 2);
    box('#4f8a76', s + 1, y, 6, h);
    for (let k = 2; k < h; k += 3) box('#3d6e5e', s + 1, y + k, 6, 1);
  }
}

/** Double door to the flat, with curtains. */
function door(box: Box, middle: number, top: number): void {
  const h = top - 8;
  box(DAY.k, middle - 23, -h - 1, 46, h + 1);
  box(DAY.frame, middle - 22, -h, 44, h);
  for (const x of [middle - 19, middle + 2]) {
    box('#5c7f95', x, -h + 3, 17, h - 7);
    box('#f3e3d0', x, -h + 3, 5, h - 7);
    box('#dcc8b2', x + 4, -h + 3, 1, h - 7);
    box('#8fb6ca', x + 10, -h + 6, 2, h - 16);
  }
  box('#c99259', middle - 3, -17, 1, 4);
  box('#c99259', middle + 2, -17, 1, 4);
  box('#cfc3ae', middle - 25, -2, 50, 2);
}

function flowers(box: Box, x: number, y: number): void {
  box(DAY.k, x - 1, y + 2, 30, 8);
  box('#a85a40', x, y + 3, 28, 6);
  box('#c26e50', x, y + 3, 28, 1);
  for (let i = 0; i < 9; i++) {
    box(i % 2 ? '#4f8a5f' : '#3f7450', x + i * 3, y - (i % 3), 4, 5);
    if (i % 2 === 0) box(i % 4 ? '#ffd4e0' : '#e2506a', x + i * 3 + 1, y - 1 - (i % 3), 2, 2);
  }
}

function tree(box: Box, x: number, y: number): void {
  for (const [r, colour] of [[11, STREET.leafDark], [10, STREET.leaf]] as const) {
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.round(Math.sqrt(r * r - dy * dy));
      box(colour, x - half, y + dy, half * 2, 1);
    }
  }
  for (const [dx, dy] of [[-5, -5], [1, -7], [-7, 1], [3, -1], [-2, 3], [5, 4]]) box(STREET.leafLight, x + dx, y + dy, 3, 2);
}

function car(box: Box, x: number, y: number, colour: string): void {
  box('#4a505c', x - 1, y - 1, 24, 9);
  box(colour, x, y, 22, 7);
  box('#aebfca', x + 5, y + 1, 3, 5);
  box('#aebfca', x + 15, y + 1, 2, 5);
}
