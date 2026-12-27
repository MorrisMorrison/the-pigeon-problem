import { CLAP_RADIUS, SPECS, type Buildable, type Kind, type Side } from './data';
import type { Level } from './levels';
import type { Item } from './progress';
import type { Effect, Siege } from './sim';
import { DAY, SPRITES, type Palette } from './sprites';
import type { Camera } from './zoom';

export const TILE = 16;

/** Small enough that two hundred of them still read as a crowd. */
export const LOCAL = {
  walkA: ['.....kk..', '....kddk.', '.k..kdroo', 'kdkkkttk.', '.kdgggtk.', '..kgddgk.', '...kggk..', '...o..o..'],
  walkB: ['.....kk..', '....kddk.', '.k..kdroo', 'kdkkkttk.', '.kdgggtk.', '..kgddgk.', '...kggk..', '....oo...'],
  flyA: ['..kk.......', '..kggk.....', '.k.kggkkk..', 'kdkkgggdrk.', '.kdggggtkoo', '...kkkkk...'],
  flyB: ['.k.....kkk.', 'kdkkkkkddrk', '.kdgggggtoo', '..kgddkkk..', '..kdk......', '...k.......'],
  breakfast: [
    '...s..s.......', '..s..s........', '...s..s..nnn..', '.wwwwww.nbnbn.', '.wbbbbwwnnnnn.', '.wwwwwww.nnn..',
    '.wwwwww.......', '..wwww..wwwww.', 'kkkkkkkkkkkkkk', 'krwrwrwrwrwrwk', 'kwrwrwrwrwrwrk', 'kkkkkkkkkkkkkk', '.kb........bk.', '.kk........kk.',
  ],
  planter: [
    '...t...t..t...', '.t.tt.tt.tt.t.', '.tttttttttttt.', 'tttktttttkttt.', '.tttttktttttt.', 'kkkkkkkkkkkkkk',
    'knnnnnnnnnnnnk', 'kbbbbbbbbbbbbk', 'kbbbbbbbbbbbbk', 'kkkkkkkkkkkkkk',
  ],
  sprinkler: [
    '....sssss...', '...s..s..s..', '......k.....', '...kkkkkkk..', '..koooooook.', '...kkkkkkk..', '.....kk.....',
    '.....kk.....', '....kttk....', '...kttttk...', '..kttttttk..', '..kkkkkkkk..',
  ],
  radio: [
    '..........s...', '.........s....', '........s.....', '.kkkkkkkkkkkk.', 'krrrrrrrrrrrrk', 'krkkkkrrwwwwrk',
    'krkddkrrwkwwrk', 'krkddkrrrrrrrk', 'krkkkkrrorrork', 'krrrrrrrrrrrrk', '.kkkkkkkkkkkk.', '..kk......kk..',
  ],
} as const;

const ALL = { ...SPRITES, ...LOCAL };
type Name = keyof typeof ALL;
type Ctx = CanvasRenderingContext2D;

const cache = new Map<string, HTMLCanvasElement>();

/** Drawing hundreds of pigeons pixel by pixel would be slow, so each picture is painted once. */
function picture(name: Name, flip: boolean, scale = 1): HTMLCanvasElement {
  const key = `${name}${flip}${scale}`;
  const known = cache.get(key);
  if (known) return known;
  const rows: readonly string[] = ALL[name];
  const canvas = document.createElement('canvas');
  const width = rows[0].length;
  canvas.width = width * scale;
  canvas.height = rows.length * scale;
  const ctx = canvas.getContext('2d')!;
  rows.forEach((line, y) => {
    for (let x = 0; x < width; x++) {
      const letter = line[flip ? width - 1 - x : x];
      if (letter === '.') continue;
      ctx.fillStyle = DAY[letter as keyof Palette];
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  });
  cache.set(key, canvas);
  return canvas;
}

function sprite(ctx: Ctx, name: Name, centreX: number, bottomY: number, flip = false, scale = 1): void {
  const img = picture(name, flip, scale);
  ctx.drawImage(img, Math.round(centreX - img.width / 2), Math.round(bottomY - img.height));
}

/** Same speckles every time, without storing them. */
const speck = (n: number): number => ((n * 2654435761) >>> 0) / 4294967296;

function floor(ctx: Ctx, level: Level): void {
  const roof = level.floor === 'roof';
  const [light, dark] = roof ? ['#c4b08c', '#bca883'] : [DAY.floorA, DAY.floorB];
  // One light sheet with dark tiles on top, so that no gaps show while the camera moves.
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, level.cols * TILE, level.rows * TILE);
  ctx.fillStyle = dark;
  for (let i = 0; i < level.cols * level.rows; i++) {
    const x = (i % level.cols) * TILE;
    const y = Math.floor(i / level.cols) * TILE;
    if (((x + y) / TILE) % 2 === 0) ctx.fillRect(x, y, TILE, TILE);
  }
  if (roof) ctx.fillStyle = '#a8946f';
  for (let i = 0; roof && i < level.cols * level.rows; i++) {
    const x = (i % level.cols) * TILE;
    const y = Math.floor(i / level.cols) * TILE;
    for (let k = 1; k <= 4; k++) {
      ctx.fillRect(x + Math.floor(speck(i * 9 + k) * TILE), y + Math.floor(speck(i * 7 + k * 31) * TILE), 1, 1);
    }
  }
  if (roof) return;
  // The railing, on the side the pigeons come from.
  const bottom = level.rows * TILE;
  ctx.fillStyle = DAY.k;
  ctx.fillRect(0, bottom - 5, level.cols * TILE, 1);
  ctx.fillRect(0, bottom - 1, level.cols * TILE, 1);
  for (let x = 1; x < level.cols * TILE; x += 4) ctx.fillRect(x, bottom - 5, 1, 5);
}

function building(ctx: Ctx, kind: Kind, x: number, y: number, share: number, overrun: boolean, blink: boolean): void {
  if (overrun) {
    ctx.fillStyle = blink ? '#7c3b52' : '#92465f';
    ctx.fillRect(x - 8, y - 15, TILE, TILE);
  }
  if (kind !== 'core') sprite(ctx, kind, x, y);
  if (share < 0.7) sprite(ctx, 'droppings', x - 1, y + 1);
  if (share < 0.35) sprite(ctx, 'droppings', x + 1, y - 6, true);
}

/** Places already defended, by level id. Needed to draw the core of the level after. */
export type Places = Record<number, Item[] | undefined>;

/** The defended place, full size: a level without pigeons. Its own core contains the place before it. */
function placePicture(level: Level, items: Item[], before: HTMLCanvasElement | null): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = level.cols * TILE;
  canvas.height = level.rows * TILE;
  const ctx = canvas.getContext('2d')!;
  floor(ctx, level);
  for (const [tile, kind, share] of items) {
    const x = (tile % level.cols) * TILE + TILE / 2;
    const y = Math.floor(tile / level.cols) * TILE + TILE - 1;
    if (kind === 'core') core(ctx, x - TILE / 2, y - TILE + 1, before);
    building(ctx, kind, x, y, share, share === 0, false);
  }
  return canvas;
}

/** Breakfast in level 1. Later the whole place before it, shrunk into one tile with a frame and a flag. */
function core(ctx: Ctx, left: number, top: number, before: HTMLCanvasElement | null): void {
  if (!before) {
    sprite(ctx, 'breakfast', left + TILE / 2, top + TILE - 1);
    return;
  }
  const height = (TILE * before.height) / before.width;
  const y = top + (TILE - height) / 2;
  const zoom = ctx.getTransform().a;
  ctx.imageSmoothingEnabled = zoom * TILE < before.width;
  ctx.drawImage(before, left, y, TILE, height);
  ctx.imageSmoothingEnabled = false;
  ctx.strokeStyle = DAY.w;
  ctx.lineWidth = 1 / zoom;
  ctx.strokeRect(left + 0.5 / zoom, Math.round(y) - 0.5 / zoom, TILE - 1 / zoom, Math.round(height) + 1 / zoom);
  // The flag would cover the picture while it is large.
  if (zoom > 1.5) return;
  ctx.fillStyle = DAY.k;
  ctx.fillRect(left + 7, top - 6, 1, 9);
  ctx.fillStyle = DAY.r;
  ctx.fillRect(left + 8, top - 6, 6, 4);
}

/** What the core of the given level looks like. Null means breakfast. */
export function corePicture(levels: Level[], id: number, places: Places): HTMLCanvasElement | null {
  const level = levels.find((l) => l.id === id - 1);
  if (!level) return null;
  return placePicture(level, places[level.id] ?? [], corePicture(levels, level.id, places));
}

/** One picture of the camera move: the new, empty level with the defended place in its core. */
export function drawZoom(ctx: Ctx, level: Level, before: HTMLCanvasElement | null, camera: Camera): void {
  ctx.fillStyle = '#1c1730';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(camera.scale, 0, 0, camera.scale, camera.x, camera.y);
  floor(ctx, level);
  core(ctx, level.centre[0] * TILE, level.centre[1] * TILE, before);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

export interface Shown {
  effect: Effect;
  age: number;
}

export interface View {
  siege: Siege;
  effects: Shown[];
  /** Tile under the mouse, and the exact point in tiles. */
  hover: { tile: number; x: number; y: number } | null;
  tool: Buildable | 'clap' | 'scrub' | 'sell';
  warning: Side[];
  time: number;
  /** See corePicture. */
  before: HTMLCanvasElement | null;
}

function range(ctx: Ctx, x: number, y: number, radius: number, colour: string): void {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x * TILE, y * TILE, radius * TILE, 0, Math.PI * 2);
  ctx.stroke();
}

export function draw(ctx: Ctx, { siege, effects, hover, tool, warning, time, before }: View): void {
  const pal = DAY;
  const { cols, rows } = siege.level;
  const width = cols * TILE;
  const height = rows * TILE;
  floor(ctx, siege.level);

  siege.buildings.forEach((b, i) => {
    if (!b) return;
    const x = (i % cols) * TILE + TILE / 2;
    const y = Math.floor(i / cols) * TILE + TILE - 1;
    const share = b.hp / SPECS[b.kind].hp;
    if (b.kind === 'core') core(ctx, x - TILE / 2, y - TILE + 1, before);
    building(ctx, b.kind, x, y, share, b.overrun, Math.floor(time * 2) % 2 === 1);
    if (share < 1) {
      ctx.fillStyle = pal.k;
      ctx.fillRect(x - 7, y - 15, 14, 3);
      ctx.fillStyle = share > 0.5 ? '#7fe0a0' : share > 0.25 ? '#ffc75a' : '#ff5a3c';
      ctx.fillRect(x - 6, y - 14, Math.ceil(12 * share), 1);
    }
  });

  for (const p of siege.pigeons) {
    const x = p.x * TILE;
    const y = p.y * TILE + 4;
    const beat = Math.floor((siege.tick + p.ox * 40) / (p.fleeing ? 2 : 4)) % 2 === 0;
    // While it soils something it bobs up and down.
    sprite(ctx, p.fleeing ? (beat ? 'flyA' : 'flyB') : beat ? 'walkA' : 'walkB', x, y + (p.soiling && beat ? 1 : 0), p.left, p.breed === 'fat' ? 2 : 1);
  }

  for (const { effect, age } of effects) {
    if (effect.type === 'pay') {
      ctx.globalAlpha = Math.max(0, 1 - age / 1.2);
      ctx.font = '8px monospace';
      ctx.textAlign = 'center';
      const x = (effect.tile % cols) * TILE + TILE / 2;
      const y = Math.floor(effect.tile / cols) * TILE + 2 - age * 8;
      ctx.fillStyle = pal.k;
      ctx.fillText(`+${effect.amount}`, x + 1, y + 1);
      ctx.fillStyle = '#ffe08a';
      ctx.fillText(`+${effect.amount}`, x, y);
    } else if (effect.type === 'water' && age < 0.15) {
      ctx.strokeStyle = '#bfe8ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo((effect.tile % cols) * TILE + 8, Math.floor(effect.tile / cols) * TILE + 5);
      ctx.lineTo(effect.x * TILE, effect.y * TILE);
      ctx.stroke();
    } else if (effect.type === 'ring' && age < 0.35) {
      ctx.globalAlpha = 1 - age / 0.35;
      range(ctx, effect.x, effect.y, effect.radius * Math.min(1, 0.3 + age * 3), '#ffffff');
    }
    ctx.globalAlpha = 1;
  }

  if (warning.length && Math.floor(time * 3) % 2 === 0) {
    ctx.fillStyle = '#ff5a3c';
    for (const side of warning) {
      if (side === 'north') ctx.fillRect(0, 0, width, 3);
      if (side === 'south') ctx.fillRect(0, height - 3, width, 3);
      if (side === 'west') ctx.fillRect(0, 0, 3, height);
      if (side === 'east') ctx.fillRect(width - 3, 0, 3, height);
    }
  }

  if (!hover) return;
  const x = hover.tile % cols;
  const y = Math.floor(hover.tile / cols);
  const there = siege.buildings[hover.tile];
  if (there && SPECS[there.kind].radius) range(ctx, x + 0.5, y + 0.5, SPECS[there.kind].radius, '#ffffff');
  if (tool === 'clap') {
    range(ctx, hover.x, hover.y, CLAP_RADIUS, siege.tick >= siege.clapReady ? '#ffffff' : '#6b5a50');
    return;
  }
  if (tool !== 'scrub' && tool !== 'sell' && !there) {
    ctx.globalAlpha = siege.money >= SPECS[tool].cost ? 0.7 : 0.25;
    sprite(ctx, tool, x * TILE + 8, y * TILE + 15);
    ctx.globalAlpha = 1;
    if (SPECS[tool].radius) range(ctx, x + 0.5, y + 0.5, SPECS[tool].radius, '#ffffff');
  }
  ctx.strokeStyle = '#ffffff';
  ctx.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, TILE - 1);
}
