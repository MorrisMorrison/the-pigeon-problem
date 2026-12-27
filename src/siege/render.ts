import { DAY, SPRITES, type Palette } from '../sprites';
import { CLAP_RADIUS, COLS, ROWS, SPECS, TPS, type Kind, type Side } from './data';
import type { Effect, Siege } from './sim';

export const TILE = 16;
export const WIDTH = COLS * TILE;
export const HEIGHT = ROWS * TILE;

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
    '..........k.', '.........k..', '........k...', '.kkkkkkkkkk.', 'krrrrrrrrrrk', 'krkkkrrwwwrk', 'kkdddkrwkwrk',
    'kkdkdkrwwwrk', 'kkdddkrrrrrk', 'krkkkrokokrk', 'krrrrrrrrrrk', '.kkkkkkkkkk.',
  ],
} as const;

const ALL = { ...SPRITES, ...LOCAL };
type Name = keyof typeof ALL;
type Ctx = CanvasRenderingContext2D;

const NAMES: Record<Kind, Name> = {
  breakfast: 'breakfast', chair: 'chair', table: 'table', planter: 'planter', owl: 'owl', sprinkler: 'sprinkler', radio: 'radio',
};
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

export interface Shown {
  effect: Effect;
  age: number;
}

export interface View {
  siege: Siege;
  effects: Shown[];
  /** Tile under the mouse and what would be built there. */
  hover: { tile: number; x: number; y: number } | null;
  tool: Kind | 'clap' | 'scrub';
  warning: Side[];
  time: number;
}

function range(ctx: Ctx, x: number, y: number, radius: number, colour: string): void {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x * TILE, y * TILE, radius * TILE, 0, Math.PI * 2);
  ctx.stroke();
}

export function draw(ctx: Ctx, { siege, effects, hover, tool, warning, time }: View): void {
  const pal = DAY;
  for (let i = 0; i < COLS * ROWS; i++) {
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    ctx.fillStyle = (c + r) % 2 ? pal.floorA : pal.floorB;
    ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
  }

  siege.buildings.forEach((b, i) => {
    if (!b) return;
    const x = (i % COLS) * TILE + TILE / 2;
    const y = Math.floor(i / COLS) * TILE + TILE - 1;
    if (b.overrun) {
      ctx.fillStyle = Math.floor(time * 2) % 2 ? '#7c3b52' : '#92465f';
      ctx.fillRect(x - 8, y - 15, TILE, TILE);
    }
    sprite(ctx, NAMES[b.kind], x, y);
    const share = b.hp / SPECS[b.kind].hp;
    if (share < 0.7) sprite(ctx, 'droppings', x - 1, y + 1);
    if (share < 0.35) sprite(ctx, 'droppings', x + 1, y - 6, true);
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
    sprite(ctx, p.fleeing ? (beat ? 'flyA' : 'flyB') : beat ? 'walkA' : 'walkB', x, y + (p.soiling && beat ? 1 : 0), p.left, p.fat ? 2 : 1);
  }

  for (const { effect, age } of effects) {
    if (effect.type === 'pay') {
      ctx.globalAlpha = Math.max(0, 1 - age / 1.2);
      ctx.font = '8px monospace';
      ctx.textAlign = 'center';
      const x = (effect.tile % COLS) * TILE + TILE / 2;
      const y = Math.floor(effect.tile / COLS) * TILE + 2 - age * 8;
      ctx.fillStyle = pal.k;
      ctx.fillText(`+${effect.amount}`, x + 1, y + 1);
      ctx.fillStyle = '#ffe08a';
      ctx.fillText(`+${effect.amount}`, x, y);
    } else if (effect.type === 'water' && age < 0.15) {
      ctx.strokeStyle = '#bfe8ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo((effect.tile % COLS) * TILE + 8, Math.floor(effect.tile / COLS) * TILE + 5);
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
      if (side === 'north') ctx.fillRect(0, 0, WIDTH, 3);
      if (side === 'south') ctx.fillRect(0, HEIGHT - 3, WIDTH, 3);
      if (side === 'west') ctx.fillRect(0, 0, 3, HEIGHT);
      if (side === 'east') ctx.fillRect(WIDTH - 3, 0, 3, HEIGHT);
    }
  }

  if (!hover) return;
  const x = hover.tile % COLS;
  const y = Math.floor(hover.tile / COLS);
  const there = siege.buildings[hover.tile];
  if (there && SPECS[there.kind].radius) range(ctx, x + 0.5, y + 0.5, SPECS[there.kind].radius, '#ffffff');
  if (tool === 'clap') {
    range(ctx, hover.x, hover.y, CLAP_RADIUS, siege.tick >= siege.clapReady ? '#ffffff' : '#6b5a50');
    return;
  }
  if (tool !== 'scrub' && !there) {
    ctx.globalAlpha = siege.money >= SPECS[tool].cost ? 0.7 : 0.25;
    sprite(ctx, NAMES[tool], x * TILE + 8, y * TILE + 15);
    ctx.globalAlpha = 1;
    if (SPECS[tool].radius) range(ctx, x + 0.5, y + 0.5, SPECS[tool].radius, '#ffffff');
  }
  ctx.strokeStyle = '#ffffff';
  ctx.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, TILE - 1);
}

export const STEP = 1 / TPS;
