import { itemScare, type Tile } from './board';
import { COLS, ITEMS, ROWS } from './data';
import { BOARD_X, BOARD_Y, SCENE_H, SCENE_W, TILE, tilePoint, type PigeonView } from './playback';
import { DAY, DUSK, SPRITES, type Palette, type SpriteName } from './sprites';

export interface Scene {
  tiles: Tile[];
  dirty: boolean[];
  dusk: boolean;
  pigeons: PigeonView[];
  tick: number;
  /** Tiles to tint, such as the range of a deterrent. */
  highlight: number[];
  /** Tile with an outline: the one under the mouse or picked up to move. */
  cursor: number | null;
}

type Ctx = CanvasRenderingContext2D;

function sprite(ctx: Ctx, pal: Palette, name: SpriteName, centreX: number, bottomY: number, flip = false): void {
  const rows = SPRITES[name];
  const width = rows[0].length;
  const left = Math.round(centreX - width / 2);
  const top = Math.round(bottomY) - rows.length;
  rows.forEach((row, y) => {
    for (let x = 0; x < width; x++) {
      const key = row[flip ? width - 1 - x : x];
      if (key === '.') continue;
      ctx.fillStyle = pal[key as keyof Palette];
      ctx.fillRect(left + x, top + y, 1, 1);
    }
  });
}

function background(ctx: Ctx, pal: Palette): void {
  const box = (colour: string, x: number, y: number, w: number, h: number): void => {
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w, h);
  };
  box(pal.floorB, 0, 0, SCENE_W, SCENE_H);
  box(pal.wall, 0, 0, SCENE_W, BOARD_Y);
  for (let row = 0; row * 5 < BOARD_Y; row++) {
    for (let x = (row % 2) * 6; x < SCENE_W; x += 12) box(pal.wallLine, x, row * 5, 6, 1);
  }
  box(pal.frame, 46, 4, 36, 26);
  box(pal.pane, 48, 6, 15, 22);
  box(pal.pane, 65, 6, 15, 22);
  box(pal.k, 0, BOARD_Y - 1, SCENE_W, 1);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      box((row + col) % 2 ? pal.floorA : pal.floorB, BOARD_X + col * TILE, BOARD_Y + row * TILE, TILE, TILE);
    }
  }
  box(pal.k, 0, SCENE_H - 2, SCENE_W, 2);
}

export function drawScene(ctx: Ctx, scene: Scene): void {
  const pal = scene.dusk ? DUSK : DAY;
  background(ctx, pal);

  ctx.globalAlpha = 0.3;
  ctx.fillStyle = pal.t;
  for (const tile of scene.highlight) {
    ctx.fillRect(BOARD_X + (tile % COLS) * TILE, BOARD_Y + Math.floor(tile / COLS) * TILE, TILE, TILE);
  }
  ctx.globalAlpha = 1;

  scene.tiles.forEach(({ item }, i) => {
    const { x, y } = tilePoint(i);
    if (item) sprite(ctx, pal, item.kind, x, y);
    if (scene.dirty[i]) sprite(ctx, pal, 'droppings', x, y + 1);
    if (item?.kind === 'owl') {
      for (let pip = 0; pip < ITEMS.owl.scare; pip++) {
        ctx.fillStyle = pip < itemScare(item, i) ? pal.t : pal.k;
        ctx.fillRect(x + 7, y - 4 - pip * 3, 2, 2);
      }
    }
  });

  if (scene.cursor !== null) {
    ctx.strokeStyle = pal.w;
    ctx.lineWidth = 1;
    ctx.strokeRect(
      BOARD_X + (scene.cursor % COLS) * TILE + 0.5,
      BOARD_Y + Math.floor(scene.cursor / COLS) * TILE + 0.5,
      TILE - 1,
      TILE - 1,
    );
  }

  for (const p of scene.pigeons) {
    const flap = Math.floor(scene.tick / (p.scared ? 2 : 4)) % 2 === 0;
    sprite(ctx, pal, p.flying ? (flap ? 'wingsUp' : 'wingsDown') : 'pigeon', p.x, p.y, p.flip);
    if (p.scared) {
      ctx.fillStyle = pal.r;
      ctx.fillRect(Math.round(p.x), Math.round(p.y) - 17, 2, 4);
      ctx.fillRect(Math.round(p.x), Math.round(p.y) - 12, 2, 2);
    }
  }
}
