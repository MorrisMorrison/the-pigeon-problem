import { ways } from './paths';
import { COLOURS, LOCAL, OUTFITS, type Colours } from './art';
import { balcony } from './balcony';
import { city } from './city';
import { courtyard } from './courtyard';
import { district } from './district';
import { CLOUD, AHEAD, BIN, BOTHER, CAFE, HATCH, JET, SPECS, TPS, type Buildable, type Facing, type Kind, type Side } from './data';
import { cars } from './guests';
import { gate, isWall, type Level } from './levels';
import { feeling, type Feeling } from './moods';
import type { Item } from './progress';
import { clapRadius, isFull, isHatched, isNest, party, price, scrubTime, type Building, type Effect, type Siege } from './sim';
import { reachOf } from './strength';
import { roof } from './roof';
import { speck, TILE, type Ctx } from './scenery';
import { DAY, SPRITES } from './sprites';
import type { Camera } from './zoom';

export { TILE };

const ALL = { ...SPRITES, ...LOCAL, cat: LOCAL.cushion };
export type Name = keyof typeof ALL;

/** Residents never knew another colour than that of the walls. */
const RESIDENT: Colours = { ...COLOURS, g: '#b98a68', d: '#7d4f3a', l: '#dcbd9c' };

/** Glowing pigeons, and what they leave behind. */
const GOLDEN: Colours = { ...COLOURS, g: '#ffd45e', d: '#c98a1c', l: '#fff3b0', w: '#ffe894' };
const GLOWING: Colours = { ...COLOURS, g: '#8fe05a', d: '#4f9a3a', l: '#d8ffa8', w: '#c4ff7a' };
const GLOW = '#a8ff5a';

const cache = new Map<string, HTMLCanvasElement>();

/** Drawing hundreds of pigeons pixel by pixel would be slow, so each picture is painted once. */
function picture(name: Name, flip: boolean, scale = 1, colours = COLOURS): HTMLCanvasElement {
  const key = `${name}${flip}${scale}${colours.g}${colours.u}`;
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
      ctx.fillStyle = colours[letter as keyof Colours];
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  });
  cache.set(key, canvas);
  return canvas;
}

function sprite(ctx: Ctx, name: Name, centreX: number, bottomY: number, flip = false, scale = 1, colours = COLOURS): void {
  const img = picture(name, flip, scale, colours);
  ctx.drawImage(img, Math.round(centreX - img.width / 2), Math.round(bottomY - img.height));
}

/** A picture for a button. */
export function icon(name: Name): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 18;
  canvas.height = 15;
  sprite(canvas.getContext('2d')!, name === 'cat' ? 'catNap' : name, 9, name === 'cat' ? 13 : 15);
  if (name === 'lot') for (const place of [0, 2]) car(canvas.getContext('2d')!, 9, 15, place, place);
  if (name === 'hose') nozzle(canvas.getContext('2d')!, 9, 15, 0);
  return canvas;
}

/** Size of the whole picture, and where the field starts in it, in pixels. */
export function frame({ cols, rows, margin }: Level): { width: number; height: number; left: number; top: number } {
  const { top, side, bottom } = margin ?? { top: 0, side: 0, bottom: 0 };
  return { width: (cols + 2 * side) * TILE, height: (rows + top + bottom) * TILE, left: side * TILE, top: top * TILE };
}

const backgrounds = new Map<number, HTMLCanvasElement>();

/** Floor and scenery never change, so they are painted once per level. */
function background(level: Level): HTMLCanvasElement {
  const known = backgrounds.get(level.id);
  if (known) return known;
  const { width, height, left, top } = frame(level);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(left, top);
  const edge = { top, side: left, bottom: height - top - level.rows * TILE };
  if (level.floor === 'courtyard') courtyard(ctx, level, edge);
  else if (level.floor === 'district') district(ctx, level, edge);
  else if (level.floor === 'city') city(ctx, level, edge);
  else (level.floor === 'roof' ? roof : balcony)(ctx, level.cols * TILE, level.rows * TILE, edge);
  backgrounds.set(level.id, canvas);
  return canvas;
}

/** Hides the item below it, so that a nest is easy to tell from a roost. */
function nest(ctx: Ctx, b: Building, x: number, y: number): void {
  ctx.fillStyle = '#5a2f45';
  ctx.fillRect(x - 8, y - 15, TILE, TILE);
  sprite(ctx, isHatched(b) ? 'hatched' : 'eggs', x, y);
}

/** The end of the hose, pointing where the water goes. */
function nozzle(ctx: Ctx, x: number, y: number, facing: Facing): void {
  const [dx, dy] = AHEAD[facing];
  for (const [colour, from, to, half] of [['#2b2b3a', 1, 8, 2], ['#f0913a', 2, 6, 1], ['#d8dbe6', 6, 8, 1]] as const) {
    ctx.fillStyle = colour;
    for (let k = from; k < to; k++) ctx.fillRect(x + dx * k - (dy ? half : 0), y - 5 + dy * k - (dx ? half : 0), dy ? half * 2 : 1, dx ? half * 2 : 1);
  }
}

/** One item, turned the right way, without dirt. */
function item(ctx: Ctx, kind: Exclude<Kind, 'core'>, x: number, y: number, facing: Facing): void {
  if (kind === 'chair') sprite(ctx, (['chair', 'chairFront', 'chair', 'chairBack'] as const)[facing], x, y, facing === 2);
  else sprite(ctx, kind, x, y);
  if (kind === 'hose') nozzle(ctx, x, y, facing);
}

/** One car on a parking lot, seen from above. */
function car(ctx: Ctx, x: number, y: number, place: number, look: number): void {
  const { u, U } = OUTFITS[look % OUTFITS.length];
  const [left, top] = [x - 7 + place * 5, y - 12];
  for (const [colour, dy, height] of [[u, 0, 10], [DAY.pane, 2, 2], [U, 4, 3], [DAY.k, 7, 1]] as const) {
    ctx.fillStyle = colour;
    ctx.fillRect(left, top + dy, 4, height);
  }
  ctx.fillStyle = COLOURS.y;
  ctx.fillRect(left, top, 1, 1);
  ctx.fillRect(left + 3, top, 1, 1);
}

/** Guests in front of a café. From this far away only heads and shoulders are left of them. */
function patrons(ctx: Ctx, x: number, y: number, looks: number[]): void {
  looks.forEach((look, i) => {
    const { h, f, u } = OUTFITS[look % OUTFITS.length];
    const left = x - 8 + i * 4;
    ctx.fillStyle = DAY.k;
    ctx.fillRect(left, y - 6, 4, 7);
    for (const [colour, dy, height] of [[h, -5, 1], [f, -4, 2], [u, -2, 3]] as const) {
      ctx.fillStyle = colour;
      ctx.fillRect(left + (i ? 0 : 1), y + dy, 3, height);
    }
  });
}

/** The canister of disinfectant next to a sprinkler. */
function tank(ctx: Ctx, x: number, y: number): void {
  ctx.fillStyle = DAY.k;
  ctx.fillRect(x + 3, y - 7, 5, 8);
  ctx.fillStyle = GLOW;
  ctx.fillRect(x + 4, y - 5, 3, 5);
}

function seatedGuest(ctx: Ctx, x: number, y: number, facing: Facing, look: number): void {
  const clothes = OUTFITS[look % OUTFITS.length];
  if (facing === 1) sprite(ctx, 'guestFront', x, y, false, 1, clothes);
  else if (facing === 3) {
    sprite(ctx, 'guestBack', x, y - 5, false, 1, clothes);
    sprite(ctx, 'chairBack', x, y);
  } else sprite(ctx, 'guestSide', x + (facing === 2 ? -1 : 1), y - 1, facing === 2, 1, clothes);
}

/** The janitor: grey hair, blue overalls. */
const OVERALLS: Colours = { ...OUTFITS[0], h: '#b9b9c4', u: '#4f7fb0', U: '#3c6590' };

const FACES: Record<Feeling, [colour: string, dots: [number, number][]]> = {
  happy: ['#7fe0a0', [[2, 2], [4, 2], [1, 4], [5, 4], [2, 5], [3, 5], [4, 5]]],
  content: ['#ffe08a', [[2, 2], [4, 2], [2, 4], [3, 4], [4, 4]]],
  annoyed: ['#ff7a5c', [[2, 2], [4, 2], [2, 4], [3, 4], [4, 4], [1, 5], [5, 5]]],
};

/** How a guest feels, above their head. */
function face(ctx: Ctx, x: number, y: number, joy: number): void {
  const [colour, dots] = FACES[feeling(joy)];
  const [left, top] = [x - 3, y - 24];
  ctx.fillStyle = DAY.k;
  ctx.fillRect(left, top - 1, 7, 9);
  ctx.fillRect(left - 1, top, 9, 7);
  ctx.fillStyle = colour;
  ctx.fillRect(left + 1, top, 5, 7);
  ctx.fillRect(left, top + 1, 7, 5);
  ctx.fillStyle = DAY.k;
  for (const [dx, dy] of dots) ctx.fillRect(left + dx, top + dy, 1, 1);
}

/** A pale area on the floor. */
function zone(ctx: Ctx, x: number, y: number, radius: number, colour: string, strength: number): void {
  const r = Math.round(radius * TILE);
  ctx.globalAlpha = strength;
  ctx.fillStyle = colour;
  for (let dy = -r; dy < r; dy++) {
    const half = Math.round(Math.sqrt(r * r - dy * dy));
    ctx.fillRect(Math.round(x * TILE) - half, Math.round(y * TILE) + dy, half * 2, 1);
  }
  ctx.globalAlpha = 1;
}

/** Where the water of a hose goes: left, top, width and height in pixels. */
function jet(tile: number, cols: number, facing: Facing, half: number, reach: number): [number, number, number, number] {
  const [dx, dy] = AHEAD[facing];
  const x = (tile % cols) * TILE + 8;
  const y = Math.floor(tile / cols) * TILE + 8;
  const long = (reach + 0.5) * TILE;
  if (dx) return [dx > 0 ? x + 8 : x - long, y - half, long - 8, half * 2];
  return [x - half, dy > 0 ? y + 8 : y - long, half * 2, long - 8];
}

function building(ctx: Ctx, kind: Kind, x: number, y: number, share: number, overrun: boolean, blink: boolean, facing: Facing = 0, glows = false): void {
  if (overrun) {
    ctx.fillStyle = blink ? '#7c3b52' : '#92465f';
    ctx.fillRect(x - 8, y - 15, TILE, TILE);
  }
  if (kind !== 'core') item(ctx, kind, x, y, facing);
  const dirt = glows ? GLOWING : COLOURS;
  if (share < 0.7 || glows) sprite(ctx, 'droppings', x - 1, y + 1, false, 1, dirt);
  if (share < 0.35) sprite(ctx, 'droppings', x + 1, y - 6, true, 1, dirt);
}

/** Places already defended, by level id. Needed to draw the core of the level after. */
export type Places = Record<number, Item[] | undefined>;

/** The defended place, full size: a level without pigeons. Its own core contains the place before it. */
function placePicture(level: Level, items: Item[], before: HTMLCanvasElement | null): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const { width, height, left, top } = frame(level);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(background(level), 0, 0);
  ctx.translate(left, top);
  for (const [tile, kind, share, facing] of items) {
    const x = (tile % level.cols) * TILE + TILE / 2;
    const y = Math.floor(tile / level.cols) * TILE + TILE - 1;
    if (kind === 'core') core(ctx, x - TILE / 2, y - TILE + 1, before);
    building(ctx, kind, x, y, share, share === 0, false, facing);
    if (kind === 'cat') sprite(ctx, 'catNap', x, y - 2);
  }
  return canvas;
}

/** Breakfast in level 1. Later the whole place before it, shrunk into one tile with a frame and a flag. */
function core(ctx: Ctx, left: number, top: number, before: HTMLCanvasElement | null): void {
  if (!before) {
    sprite(ctx, 'breakfast', left + TILE / 2, top + TILE - 1);
    return;
  }
  // Whole pixels, so that picture and frame meet.
  const height = Math.round((TILE * before.height) / before.width);
  const y = top + Math.round((TILE - height) / 2);
  const zoom = ctx.getTransform().a;
  ctx.imageSmoothingEnabled = zoom * TILE < before.width;
  ctx.drawImage(before, left, y, TILE, height);
  ctx.imageSmoothingEnabled = false;
  ctx.strokeStyle = DAY.w;
  ctx.lineWidth = 1 / zoom;
  ctx.strokeRect(left + 0.5 / zoom, y - 0.5 / zoom, TILE - 1 / zoom, height + 1 / zoom);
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
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(background(level), 0, 0);
  ctx.translate(frame(level).left, frame(level).top);
  core(ctx, level.centre[0] * TILE, level.centre[1] * TILE, before);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** One small arrow in the middle of every entrance on that side, pointing the way the next flock will walk. It fades in and drifts a little. */
function arrows(ctx: Ctx, level: Level, side: Side, strength: number, time: number): void {
  const open = gate(level, side);
  const drift = Math.round(Math.sin(time * 2) + 1);
  ctx.globalAlpha = 0.65 * strength;
  for (const first of open.filter((i) => !open.includes(i - 1))) {
    let last = first;
    while (open.includes(last + 1)) last++;
    const along = Math.round(((first + last + 1) / 2) * TILE);
    // Its tip lies this far inside, and each step back from the tip makes it wider. The dark edge comes first.
    for (const [colour, edge] of [[DAY.k, 1], ['#fff3d6', 0]] as const) {
      ctx.fillStyle = colour;
      for (let back = 0; back < 5; back++) {
        for (const beside of [-back, back]) {
          const [x, y] = {
            north: [along + beside, 9 + drift - back],
            south: [along + beside, level.rows * TILE - 10 - drift + back],
            west: [9 + drift - back, along + beside],
            east: [level.cols * TILE - 10 - drift + back, along + beside],
          }[side];
          ctx.fillRect(x - edge, y - edge, 2 + 2 * edge, 2 + 2 * edge);
        }
      }
    }
  }
  ctx.globalAlpha = 1;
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
  tool: Buildable | 'clap' | 'scrub' | 'sell' | 'turn' | 'disinfect';
  /** Which way a new item would face. */
  facing: Facing;
  warning: { sides: Side[]; age: number } | null;
  time: number;
  /** See corePicture. */
  before: HTMLCanvasElement | null;
}

function range(ctx: Ctx, x: number, y: number, radius: number, colour: string): void {
  // The browser's own circles have soft edges, which look smeared once enlarged.
  ctx.fillStyle = colour;
  const cx = Math.round(x * TILE);
  const cy = Math.round(y * TILE);
  const r = Math.round(radius * TILE);
  for (let a = 0; a <= r * Math.SQRT1_2 + 0.5; a++) {
    const b = Math.round(Math.sqrt(r * r - a * a));
    for (const [dx, dy] of [[a, b], [b, a], [-a, b], [-b, a], [a, -b], [b, -a], [-a, -b], [-b, -a]]) ctx.fillRect(cx + dx, cy + dy, 1, 1);
  }
}

/** A straight line of whole pixels. */
function line(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, colour: string): void {
  ctx.fillStyle = colour;
  const steps = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= steps; i++) {
    ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), 1, 1);
  }
}

/** Digits of 3 by 5 pixels, row by row. */
const GLYPHS: Record<string, string> = {
  '+': '....#.###.#....', '-': '......###......', 0: '####.##.##.####', 1: '.#.##..#..#.###', 2: '###..#####..###', 3: '###..####..####', 4: '#.##.####..#..#',
  5: '####..###..####', 6: '####..####.####', 7: '###..#..#.#..#.', 8: '####.#####.####', 9: '####.####..####',
};

/** Browser fonts smear at this size, so numbers are drawn by hand, with a dark edge. */
function number(ctx: Ctx, text: string, centreX: number, top: number, colour: string): void {
  const left = Math.round(centreX - (text.length * 4 - 1) / 2);
  for (const [tint, edge] of [[DAY.k, 1], [colour, 0]] as const) {
    ctx.fillStyle = tint;
    [...text].forEach((letter, i) => {
      [...GLYPHS[letter]].forEach((dot, k) => {
        if (dot === '#') ctx.fillRect(left + i * 4 + (k % 3) - edge, Math.round(top) + Math.floor(k / 3) - edge, 1 + 2 * edge, 1 + 2 * edge);
      });
    });
  }
}

function bar(ctx: Ctx, x: number, y: number, share: number, colour: string): void {
  ctx.fillStyle = DAY.k;
  ctx.fillRect(x - 7, y - 15, 14, 3);
  ctx.fillStyle = colour;
  ctx.fillRect(x - 6, y - 14, Math.ceil(12 * share), 1);
}

export function draw(ctx: Ctx, { siege, effects, hover, tool, facing, warning, time, before }: View): void {
  const pal = DAY;
  const { cols, rows } = siege.level;
  const { left, top } = frame(siege.level);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(background(siege.level), 0, 0);
  ctx.translate(left, top);

  siege.buildings.forEach((b, i) => {
    if (b?.kind === 'strips' && !b.overrun) zone(ctx, (i % cols) + 0.5, Math.floor(i / cols) + 0.5, reachOf(siege, 'strips'), '#bfe8ff', 0.12);
  });
  siege.buildings.forEach((b, i) => {
    if (b?.glows) zone(ctx, (i % cols) + 0.5, Math.floor(i / cols) + 0.5, 0.8, GLOW, 0.3 + 0.12 * Math.sin(time * 4));
  });
  siege.dirt.forEach((splats, i) => {
    if (siege.buildings[i]) return;
    for (let k = 0; k < splats; k++) {
      const x = (i % cols) * TILE + 2 + Math.floor(speck(i * 5 + k * 131) * 10);
      const y = Math.floor(i / cols) * TILE + 2 + Math.floor(speck(i * 9 + k * 57) * 10);
      ctx.fillStyle = '#f3f1ea';
      ctx.fillRect(x, y, 3, 2);
      ctx.fillRect(x + 1, y - 1, 1, 4);
      ctx.fillStyle = '#6f7466';
      ctx.fillRect(x + 1, y, 1, 1);
    }
  });
  const looks = new Map(siege.guests.filter((g) => g.mood === 'seated').map((g) => [g.chair, g.look]));

  siege.buildings.forEach((b, i) => {
    if (!b) return;
    const x = (i % cols) * TILE + TILE / 2;
    const y = Math.floor(i / cols) * TILE + TILE - 1;
    const share = b.hp / SPECS[b.kind].hp;
    if (b.kind === 'core') core(ctx, x - TILE / 2, y - TILE + 1, before);
    if (isNest(b)) nest(ctx, b, x, y);
    else {
      // Not open yet, so it is still a little see-through.
      if (b.opens > 0) ctx.globalAlpha = 0.55;
      building(ctx, b.kind, x, y, share, b.overrun, Math.floor(time * 2) % 2 === 1, b.facing, b.glows);
      if (b.kind === 'bin' && !b.overrun && isFull(b)) sprite(ctx, 'binFull', x, y);
      ctx.globalAlpha = 1;
    }
    if (b.kind === 'lot' && !isNest(b)) cars(siege, i).forEach((g, place) => car(ctx, x, y, place, g.look));
    if (b.kind === 'cafe' && b.seated) patrons(ctx, x, y, siege.guests.filter((g) => g.chair === i && g.mood === 'seated').map((g) => g.look));
    if (b.treated) tank(ctx, x, y);
    if (b.kind === 'chair' && b.seated && looks.has(i)) seatedGuest(ctx, x, y, b.facing, looks.get(i)!);
    if (b.cat?.mood === 'nap' && !b.overrun) sprite(ctx, 'catNap', x, y - 2);
    // Two twigs mean that the next one makes a nest.
    for (let k = 0; k < b.twigs && !isNest(b); k++) sprite(ctx, 'twigs', x, y - k * 4, k === 1);
    // A nest shows how close its eggs are to hatching.
    if (isNest(b) && !isHatched(b)) bar(ctx, x, y, b.nestAge / (HATCH * TPS), '#ffffff');
    else if (b.opens > 0 && !b.overrun) bar(ctx, x, y, 1 - b.opens / (CAFE.opens * TPS), '#ffffff');
    else if (b.kind === 'bin' && !b.overrun && share === 1 && b.fill > 0) bar(ctx, x, y, b.fill / BIN.holds, isFull(b) && Math.floor(time * 3) % 2 ? '#ff5a3c' : '#bfa8ff');
    else if (share < 1 && !isNest(b)) bar(ctx, x, y, share, share > 0.5 ? '#7fe0a0' : share > 0.25 ? '#ffc75a' : '#ff5a3c');
  });

  siege.buildings.forEach((b, i) => {
    if (b?.seated) face(ctx, (i % cols) * TILE + TILE / 2, Math.floor(i / cols) * TILE + TILE - 1, b.joy);
  });

  // After a win the clock stands still, but wings and legs do not.
  const beats = siege.outcome === 'playing' ? siege.tick : Math.floor(time * TPS);
  for (const g of siege.guests) {
    if (g.mood === 'seated') continue;
    const beat = Math.floor((beats + g.look * 3) / (g.mood === 'leaving' ? 2 : 4)) % 2 === 0;
    sprite(ctx, beat ? 'guestA' : 'guestB', g.x * TILE, g.y * TILE + 6, g.left, 1, OUTFITS[g.look % OUTFITS.length]);
  }

  for (const p of siege.pigeons) {
    const x = p.x * TILE;
    const y = p.y * TILE + 4;
    if (p.breed === 'gull') {
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#1c1730';
      ctx.fillRect(Math.round(x) - 4, Math.round(y) + 1, 8, 2);
      ctx.globalAlpha = 1;
      const up = Math.floor((beats + p.ox * 40) / 5) % 2 === 0;
      sprite(ctx, up ? 'gullA' : 'gullB', x, y - 6, p.left);
      if (p.loot) {
        ctx.fillStyle = pal.k;
        ctx.fillRect(Math.round(x) - 3, Math.round(y) - 6, 6, 4);
        ctx.fillStyle = '#e8a04c';
        ctx.fillRect(Math.round(x) - 2, Math.round(y) - 5, 4, 2);
      }
      continue;
    }
    // Over the street they fly. On the floor they walk, because that is ruder.
    const flies = p.fleeing || p.aloft || p.y > rows || p.y < 0 || p.x < 0 || p.x > cols;
    if (p.aloft) {
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#1c1730';
      ctx.fillRect(Math.round(x) - 3, Math.round(y) + 1, 6, 2);
      ctx.globalAlpha = 1;
    }
    if (p.breed === 'glowing') zone(ctx, p.x, p.y, 0.45, GLOW, 0.25);
    const beat = Math.floor((beats + p.ox * 40) / (flies ? 2 : 4)) % 2 === 0;
    // While it soils something it bobs up and down.
    const name = flies ? (beat ? 'flyA' : 'flyB') : beat ? 'walkA' : 'walkB';
    sprite(ctx, name, x, y + (p.soiling && beat ? 1 : 0) - (p.aloft ? 7 : 0), p.left, p.breed === 'fat' ? 2 : 1, p.breed === 'golden' ? GOLDEN : p.breed === 'resident' ? RESIDENT : p.breed === 'glowing' ? GLOWING : COLOURS);
    if (!p.fleeing && (p.wet ?? 0) > siege.tick) {
      ctx.fillStyle = '#8fd8ff';
      ctx.fillRect(Math.round(x) - 4, Math.round(y) - 9 + (beat ? 0 : 1), 1, 2);
      ctx.fillRect(Math.round(x) + 3, Math.round(y) - 7 - (beat ? 0 : 1), 1, 2);
    }
    if (!p.fleeing && (p.stiff ?? 0) > siege.tick) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(x), Math.round(y) - 15, 1, 3);
      ctx.fillRect(Math.round(x), Math.round(y) - 11, 1, 1);
    } else if (!p.fleeing && (p.giddy ?? 0) > siege.tick) {
      ctx.fillStyle = ['#ffd45e', '#ff7a8a', '#8fc7ff'][Math.floor(siege.tick / 4) % 3];
      for (const turn of [0, Math.PI]) ctx.fillRect(Math.round(x + Math.cos(siege.tick / 4 + turn) * 5), Math.round(y - 12 + Math.sin(siege.tick / 4 + turn) * 2), 2, 2);
    }
    if (p.breed === 'builder' && !flies) {
      ctx.fillStyle = pal.b;
      ctx.fillRect(Math.round(x) + (p.left ? -7 : 2), Math.round(y) - 5, 5, 1);
      ctx.fillRect(Math.round(x) + (p.left ? -6 : 5), Math.round(y) - 6, 1, 1);
    }
  }

  for (const b of siege.buildings) {
    if (!b?.janitor) continue;
    const { x, y, left: west, mood } = b.janitor;
    const [px, py] = [Math.round(x * TILE), Math.round(y * TILE) + 6];
    const walks = mood === 'walking' || mood === 'returning';
    sprite(ctx, walks && Math.floor(siege.tick / 4) % 2 ? 'guestA' : 'guestB', px, py, west, 1, OVERALLS);
    if (mood === 'break') sprite(ctx, 'cup', px + 5, py - 3);
    else sprite(ctx, 'broom', px + (west ? -6 : 6) + (mood === 'sweeping' ? (Math.floor(siege.tick / 4) % 3) - 1 : 0), py + 1, west);
  }

  siege.buildings.forEach((b, i) => {
    if (!b?.cat || b.cat.mood === 'nap') return;
    const { x, y, toX, mood } = b.cat;
    const right = mood === 'out' ? toX > x : x < 0;
    sprite(ctx, Math.floor(siege.tick / 2) % 2 ? 'catRunA' : 'catRunB', ((i % cols) + 0.5 + x) * TILE, (Math.floor(i / cols) + 0.5 + y) * TILE + 6, !right);
  });

  // Strings of lights along the upper and lower edge.
  if (party(siege)) {
    for (let x = 4; x < cols * TILE; x += 8) {
      ctx.fillStyle = ['#ffd45e', '#ff7a8a', '#7fe0a0', '#8fc7ff'][(x / 4 + Math.floor(time * 3) * 2) % 8 >> 1];
      const sag = Math.round(Math.abs(Math.sin((x / 64) * Math.PI)) * 4);
      for (const y of [1, rows * TILE - 8]) ctx.fillRect(x, y + sag, 3, 3);
    }
  }
  // The brush on what is being scrubbed, and a pale one on everything that waits.
  siege.brush.forEach(({ tile }, i) => {
    if (i > 0 && !siege.buildings[tile]) return;
    const [x, y] = [(tile % cols) * TILE + 8, Math.floor(tile / cols) * TILE + 14];
    ctx.globalAlpha = i ? 0.5 : 1;
    sprite(ctx, 'scrub', x + (i ? 0 : (Math.floor(siege.tick / 3) % 3) - 1), y);
    ctx.globalAlpha = 1;
    if (i === 0 && siege.buildings[tile]) bar(ctx, x, y + 1, siege.brushed / (scrubTime(siege.buildings[tile]) * TPS), '#bfe8ff');
  });

  for (const cloud of siege.clouds) {
    // Puffs that drift about and thin out towards the end.
    const left = (cloud.until - siege.tick) / (CLOUD.lasts * TPS);
    ctx.globalAlpha = 0.5 * Math.min(1, left * 3);
    for (let k = 0; k < 30; k++) {
      const [turn, far] = [speck(k * 5) * Math.PI * 2 + time * (k % 2 ? 0.5 : -0.4), Math.sqrt(speck(k * 9 + 2)) * CLOUD.radius * TILE * 0.85];
      const size = 6 + Math.floor(speck(k * 3 + 1) * 7);
      ctx.fillStyle = k % 3 ? '#a8c45a' : '#7f9a3c';
      ctx.fillRect(Math.round(cloud.x * TILE + Math.cos(turn) * far - size / 2), Math.round(cloud.y * TILE + Math.sin(turn) * far - size / 2), size, size - 1);
    }
    ctx.globalAlpha = 1;
  }

  for (const { effect, age } of effects) {
    if (effect.type === 'pay') {
      ctx.globalAlpha = Math.min(1, Math.max(0, (1.2 - age) / 0.3));
      const x = (effect.tile % cols) * TILE + TILE / 2;
      const y = Math.floor(effect.tile / cols) * TILE - 5 - age * 8;
      number(ctx, `+${effect.amount}`, x, y, '#ffe08a');
    } else if (effect.type === 'wage') {
      ctx.globalAlpha = Math.min(1, Math.max(0, (1.2 - age) / 0.3));
      number(ctx, `-${effect.amount}`, Math.round(effect.x * TILE), Math.round(effect.y * TILE) - 10 - age * 8, '#ff9a86');
    } else if (effect.type === 'loot') {
      ctx.globalAlpha = Math.min(1, Math.max(0, (1.2 - age) / 0.3));
      number(ctx, `+${effect.amount}`, Math.round(effect.x * TILE), Math.round(effect.y * TILE) - 10 - age * 12, '#ffd45e');
    } else if (effect.type === 'water' && age < 0.15) {
      line(ctx, (effect.tile % cols) * TILE + 8, Math.floor(effect.tile / cols) * TILE + 5, effect.x * TILE, effect.y * TILE, siege.buildings[effect.tile]?.treated ? GLOW : '#bfe8ff');
    } else if (effect.type === 'clean' && age < 0.5) {
      const [x, y] = [(effect.tile % cols) + 0.5, Math.floor(effect.tile / cols) + 0.5];
      line(ctx, (effect.from % cols) * TILE + 8, Math.floor(effect.from / cols) * TILE + 5, x * TILE, y * TILE, '#ffffff');
      range(ctx, x, y, 0.4 + age, '#ffffff');
    } else if (effect.type === 'swoop' && age < 0.25) {
      // The falcon dives and is back before anyone has looked twice.
      const [x, y] = [(effect.tile % cols) * TILE + 8, Math.floor(effect.tile / cols) * TILE + 5];
      const way = 1 - Math.abs(age / 0.125 - 1);
      sprite(ctx, 'kite', x + (effect.x * TILE - x) * way, y + (effect.y * TILE - y) * way + 8);
    } else if (effect.type === 'jet' && age < 0.3) {
      const [left, top, wide, high] = jet(effect.tile, cols, effect.facing, Math.round(JET * TILE), reachOf(siege, 'hose'));
      for (let k = 0; k < 46; k++) {
        ctx.fillStyle = k % 3 ? '#bfe8ff' : '#ffffff';
        const [a, b] = [speck(k * 3 + Math.floor(age * 20) * 101), speck(k * 7 + 5)];
        ctx.fillRect(Math.floor(left + a * wide), Math.floor(top + b * high), wide > high ? 4 : 1, wide > high ? 1 : 4);
      }
    } else if (effect.type === 'ring' && age < 0.35) {
      ctx.globalAlpha = 1 - age / 0.35;
      range(ctx, effect.x, effect.y, effect.radius * Math.min(1, 0.3 + age * 3), '#ffffff');
    }
    ctx.globalAlpha = 1;
  }

  if (warning) for (const side of warning.sides) arrows(ctx, siege.level, side, Math.min(1, warning.age / 2), time);

  if (tool === 'planter') footpaths(ctx, siege, hover?.tile ?? -1, time);
  if (!hover) return;
  const x = hover.tile % cols;
  const y = Math.floor(hover.tile / cols);
  const there = siege.buildings[hover.tile];
  const reach = (kind: Kind, way: Facing): void => {
    if (SPECS[kind].noise && kind !== 'cat') range(ctx, x + 0.5, y + 0.5, BOTHER.noiseReach, '#ff9a5c');
    if (kind === 'hose') {
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#bfe8ff';
      ctx.fillRect(...jet(hover.tile, cols, way, Math.round(JET * TILE), reachOf(siege, 'hose')));
      ctx.globalAlpha = 1;
    } else if (SPECS[kind].radius) range(ctx, x + 0.5, y + 0.5, reachOf(siege, kind), '#ffffff');
  };
  if (there) reach(there.kind, there.facing);
  if (tool === 'clap') {
    range(ctx, hover.x, hover.y, clapRadius(siege), siege.tick >= siege.clapReady ? '#ffffff' : '#6b5a50');
    return;
  }
  if (tool !== 'scrub' && tool !== 'sell' && tool !== 'turn' && tool !== 'disinfect' && !there && !isWall(siege.level, hover.tile)) {
    ctx.globalAlpha = siege.money >= price(siege, tool) ? 0.7 : 0.25;
    item(ctx, tool, x * TILE + 8, y * TILE + 15, facing);
    if (tool === 'cat') sprite(ctx, 'catNap', x * TILE + 8, y * TILE + 13);
    ctx.globalAlpha = 1;
    reach(tool, facing);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#ffffff';
  ctx.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, TILE - 1);
}

let known = { key: '', plan: { ways: [] as number[][], closed: [] as number[] } };

/** The ways pigeons would walk to the core if a planter stood on this tile as well, and what they could only fly to. */
function footpaths(ctx: CanvasRenderingContext2D, siege: Siege, tile: number, time: number): void {
  const { cols } = siege.level;
  const key = `${siege.level.id} ${tile} ${siege.buildings.map((b) => (b ? b.kind[0] + b.kind[1] + Number(b.overrun) : '')).join()}`;
  if (key !== known.key) known = { key, plan: ways(siege, tile) };
  const { ways: found, closed } = known.plan;
  ctx.fillStyle = '#ffe08a';
  for (const way of found) way.forEach((t, i) => {
    // The dots wander towards the core.
    ctx.globalAlpha = (i - Math.floor(time * 6)) % 4 === 0 ? 1 : 0.45;
    ctx.fillRect((t % cols) * TILE + 7, Math.floor(t / cols) * TILE + 7, 3, 3);
  });
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#ff5a3c';
  for (const t of closed) ctx.strokeRect((t % cols) * TILE + 0.5, Math.floor(t / cols) * TILE + 0.5, TILE - 1, TILE - 1);
}
