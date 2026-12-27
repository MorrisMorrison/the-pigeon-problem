import './style.css';
import { SPECS, TPS, WARNING, type Buildable } from './data';
import { hint } from './hints';
import { LEVELS, type Level } from './levels';
import { load, openLevels, record, save, type Progress, type Store } from './progress';
import { corePicture, draw, drawZoom, frame, TILE, type Places, type Shown } from './render';
import { clap, cleanliness, income, isNest, newSiege, nextFlock, place, scrub, scrubCost, seconds, sell, step, type Siege } from './sim';
import { sharpScale, ZOOM_SECONDS, zoomCamera } from './zoom';

type Tool = Buildable | 'clap' | 'scrub' | 'sell';

const find = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = find<HTMLCanvasElement>('scene');
const ctx = canvas.getContext('2d')!;

/** Even asking for the storage can fail, depending on the browser's settings. */
function storage(): Store | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
const store = storage();
const loaded = load(store);
let progress: Progress = loaded.progress;
let note = loaded.note;

let siege: Siege;
let phase: 'intro' | 'running' | 'over' | 'zoom' = 'intro';
let before: HTMLCanvasElement | null = null;
let tool: Tool = 'chair';
let paused = false;
let speed = 1;
let hover: { tile: number; x: number; y: number } | null = null;
let effects: Shown[] = [];
let message = '';
let messageAge = 0;
let debt = 0;
let zoomed = 0;
let lastTime = 0;

const tools = (): Tool[] => ['clap', ...siege.level.items, 'scrub', 'sell'];

function button(label: string, detail: string, onClick: () => void): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  if (detail) {
    const small = document.createElement('small');
    small.textContent = detail;
    el.append(small);
  }
  el.addEventListener('click', onClick);
  return el;
}

function pick(next: Tool): void {
  tool = next;
  message = '';
  controls();
}

/** Rebuilds the buttons. Only called when a choice changes, so that no click gets lost. */
function controls(): void {
  const texts: Record<'clap' | 'scrub' | 'sell', [string, string]> = {
    clap: ['Clap', 'Free. Scares all in the circle'],
    scrub: ['Scrub', 'Makes a dirty item clean'],
    sell: ['Sell', 'Half the price back'],
  };
  find('tools').replaceChildren(
    ...tools().map((id, i) => {
      const [name, detail] =
        id === 'clap' || id === 'scrub' || id === 'sell' ? texts[id] : [`${SPECS[id].name} · ${SPECS[id].cost}`, SPECS[id].hint];
      const el = button(`${i + 1} ${name}`, detail, () => pick(id));
      el.dataset.tool = id;
      el.setAttribute('aria-pressed', String(tool === id));
      return el;
    }),
  );
  find('wave').replaceChildren(
    button(paused ? 'Continue (space)' : 'Pause (space)', '', togglePause),
    button(speed === 1 ? 'Double speed' : 'Normal speed', '', () => {
      speed = 3 - speed;
      controls();
    }),
  );
}

function togglePause(): void {
  if (phase !== 'running') return;
  paused = !paused;
  controls();
}

function card(title: string, lines: string[], buttons: [label: string, onClick: () => void][]): void {
  const heading = document.createElement('h2');
  heading.textContent = title;
  const texts = lines.map((line) => {
    const p = document.createElement('p');
    p.textContent = line;
    return p;
  });
  find('card').replaceChildren(heading, ...texts, ...buttons.map(([label, onClick]) => button(label, '', onClick)));
}

/** Everything about a level except its letter. */
function prepare(level: Level): void {
  siege = newSiege(level, Date.now(), progress[level.id - 1]?.clean ?? 0);
  before = corePicture(LEVELS, level.id, places());
  paused = false;
  speed = 1;
  effects = [];
  debt = 0;
  message = '';
  hover = null;
  tool = 'chair';
  canvas.width = frame(level).width;
  canvas.height = frame(level).height;
  resize();
  controls();
}

const places = (): Places => Object.fromEntries(Object.entries(progress).map(([id, best]) => [id, best.place]));

function open(level: Level): void {
  prepare(level);
  letter();
}

function letter(): void {
  phase = 'intro';
  const { level } = siege;
  const others = openLevels(progress).filter((l) => l !== level);
  const carried = progress[level.id - 1];
  const lines = [...level.intro];
  if (carried) lines.push(`You left it ${percent(carried.clean)} clean, so it pays ${siege.corePay} every 4 seconds.`);
  lines.push('You can build while the game is paused. Closing the page in the middle of a level starts it over.');
  if (note) lines.push(note);
  card(`${level.id}. ${level.name}`, lines, [
    ['Begin', () => {
      phase = 'running';
      note = '';
      find('card').replaceChildren();
    }],
    ...others.map((l): [string, () => void] => [`Go to ${l.id}. ${l.name}`, () => open(l)]),
  ]);
}

const percent = (share: number): string => `${Math.floor(share * 100)}%`;

function finish(): void {
  phase = 'over';
  const { level } = siege;
  const again: [string, () => void] = [siege.outcome === 'won' ? 'Play it again' : 'Try again', () => open(level)];
  const left = `${siege.scared} pigeons were persuaded to leave.`;
  if (siege.outcome === 'lost') {
    card(`${clock()}. ${level.core} has been lost.`, [left, level.lost], [again]);
    return;
  }
  progress = record(progress, siege);
  const lines = [`${left} You kept the place ${percent(cleanliness(siege))} clean.`, level.won];
  if (!save(store, progress)) lines.push('This browser did not store your progress.');
  const next = LEVELS.find((l) => l.id === level.id + 1);
  if (!next) lines.push('That is as far as the building goes for now.');
  card(`${clock()}. ${level.name} has been defended.`, lines, next ? [['Zoom out', () => zoomTo(next)], again] : [again]);
}

function zoomTo(level: Level): void {
  prepare(level);
  find('card').replaceChildren();
  zoomed = 0;
  phase = 'zoom';
}

function clock(): string {
  const minutes = 8 * 60 + Math.floor(seconds(siege));
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function status(): void {
  const { level } = siege;
  const next = nextFlock(siege);
  const wait = next ? Math.ceil(next.at - seconds(siege)) : 0;
  const flock = next
    ? wait <= WARNING
      ? `${next.size} from the ${next.sides.length === 4 ? 'whole sky' : next.sides.join(' and ')} in ${wait} s`
      : `Next flock in ${wait} s`
    : `Hold out ${Math.ceil(level.end - seconds(siege))} s`;
  const clean = Math.ceil((siege.buildings[siege.core]!.hp / SPECS.core.hp) * 100);
  const text = `${clock()} · Money ${siege.money} (+${income(siege).toFixed(1)}/s) · ${level.core} ${clean}% · ${flock}`;
  if (find('stats').textContent !== text) find('stats').textContent = text;

  const under = hover && siege.buildings[hover.tile];
  const about =
    under && under.kind !== 'core' && under.hp < SPECS[under.kind].hp
      ? isNest(under)
        ? `A nest. Clearing it costs ${scrubCost(under)}. Building management takes in the eggs and is not pleased.`
        : `${SPECS[under.kind].name}: scrubbing costs ${scrubCost(under)}.`
      : '';
  const line = phase !== 'running' ? '' : message || about || hint(siege) || (paused ? 'Paused. You can still build.' : '');
  if (find('message').textContent !== line) find('message').textContent = line;
  for (const el of find('tools').children as HTMLCollectionOf<HTMLElement>) {
    const cost = SPECS[el.dataset.tool as Buildable]?.cost ?? 0;
    el.style.opacity = siege.money < cost ? '0.5' : '1';
  }
}

function point(event: PointerEvent): typeof hover {
  const { cols, rows } = siege.level;
  const box = canvas.getBoundingClientRect();
  const { left, top } = frame(siege.level);
  const x = (((event.clientX - box.left) / box.width) * canvas.width - left) / TILE;
  const y = (((event.clientY - box.top) / box.height) * canvas.height - top) / TILE;
  if (x < 0 || y < 0 || x >= cols || y >= rows) return null;
  return { tile: Math.floor(y) * cols + Math.floor(x), x, y };
}

function use(dragging: boolean): void {
  if (!hover || phase !== 'running') return;
  if (tool === 'clap') {
    if (!paused) clap(siege, hover.x, hover.y);
    return;
  }
  // Dragging is for rows of planters and for scrubbing, and skips what does not fit.
  if (dragging && tool !== 'planter' && tool !== 'scrub') return;
  const problem =
    tool === 'scrub' ? scrub(siege, hover.tile) : tool === 'sell' ? sell(siege, hover.tile) : place(siege, tool, hover.tile);
  if (dragging) return;
  message = problem ?? '';
  messageAge = 0;
}

canvas.addEventListener('pointerdown', (event) => {
  if (phase === 'zoom') {
    zoomed = ZOOM_SECONDS;
    return;
  }
  hover = point(event);
  if (event.button === 0) use(false);
});
canvas.addEventListener('pointermove', (event) => {
  const previous = hover?.tile;
  hover = point(event);
  if (event.buttons === 1 && hover?.tile !== previous) use(true);
});
canvas.addEventListener('pointerleave', () => {
  hover = null;
});
canvas.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  pick('clap');
});
window.addEventListener('keydown', (event) => {
  if (event.code === 'Space') {
    if (phase !== 'running') return;
    event.preventDefault();
    if (!event.repeat) togglePause();
    return;
  }
  const chosen = tools()[Number(event.key) - 1];
  if (chosen) pick(chosen);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !paused) togglePause();
});

function resize(): void {
  // Large windows show more, but never larger than three times. The controls need about 210 pixels.
  const height = Math.max(640, window.innerHeight - 210);
  const room = Math.min(3, find('stage').clientWidth / canvas.width, height / canvas.height);
  const scale = sharpScale(room, window.devicePixelRatio);
  canvas.style.width = `${canvas.width * scale}px`;
  canvas.style.height = `${canvas.height * scale}px`;
}
window.addEventListener('resize', resize);

function loop(time: number): void {
  const elapsed = Math.min(0.1, (time - lastTime) / 1000);
  lastTime = time;
  messageAge += elapsed;
  if (messageAge > 3) message = '';
  if (phase === 'zoom') {
    zoomed += elapsed;
    if (zoomed >= ZOOM_SECONDS) letter();
  }
  if (phase === 'running' && !paused) {
    debt += elapsed * speed;
    while (debt >= 1 / TPS) {
      debt -= 1 / TPS;
      step(siege);
    }
    effects.push(...siege.effects.splice(0).map((effect) => ({ effect, age: 0 })));
    for (const shown of effects) shown.age += elapsed;
    effects = effects.filter((shown) => shown.age < 1.2);
    if (siege.outcome !== 'playing') finish();
  }
  // After a win everyone left on the board flies off.
  if (phase === 'over' && siege.outcome === 'won') leave(elapsed);
  if (phase === 'zoom') {
    const [col, row] = siege.level.centre;
    const { left, top } = frame(siege.level);
    const core = { x: left + (col + 0.5) * TILE, y: top + (row + 0.5) * TILE };
    drawZoom(ctx, siege.level, before, zoomCamera(zoomed / ZOOM_SECONDS, canvas.width, canvas.height, TILE, core));
  } else {
    const next = nextFlock(siege);
    const warning = phase === 'running' && next && next.at - seconds(siege) <= WARNING ? next.sides : [];
    draw(ctx, { siege, effects, hover: phase === 'running' ? hover : null, tool, warning, time: time / 1000, before });
  }
  status();
  requestAnimationFrame(loop);
}

function leave(elapsed: number): void {
  siege.tick++;
  for (const p of siege.pigeons) {
    p.fleeing = true;
    p.x += (p.left ? -4 : 4) * elapsed;
    p.y -= 7 * elapsed;
  }
}

open(openLevels(progress).at(-1)!);
requestAnimationFrame(loop);
