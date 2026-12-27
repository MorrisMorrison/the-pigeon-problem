import '../style.css';
import './style.css';
import { CENTRE, COLS, END, ROWS, SPECS, WARNING, type Buildable } from './data';
import { draw, HEIGHT, STEP, WIDTH, type Shown } from './render';
import { clap, income, newSiege, nextFlock, place, scrub, scrubCost, seconds, step, type Siege } from './sim';

type Tool = Buildable | 'clap' | 'scrub';
const TOOLS: Tool[] = ['clap', 'chair', 'table', 'sprinkler', 'owl', 'planter', 'radio', 'scrub'];

const find = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = find<HTMLCanvasElement>('scene');
const ctx = canvas.getContext('2d')!;

let siege: Siege;
let phase: 'intro' | 'running' | 'over';
let tool: Tool = 'table';
let paused = false;
let speed = 1;
let hover: { tile: number; x: number; y: number } | null = null;
let effects: Shown[] = [];
let message = '';
let messageAge = 0;
let debt = 0;
let lastTime = 0;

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
  find('tools').replaceChildren(
    ...TOOLS.map((id, i) => {
      const [name, hint] =
        id === 'clap' ? ['Clap', 'Free. Scares all in the circle']
        : id === 'scrub' ? ['Scrub', 'Repairs a dirty item']
        : [`${SPECS[id].name} · ${SPECS[id].cost}`, SPECS[id].hint];
      const el = button(`${i + 1} ${name}`, hint, () => pick(id));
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

function card(title: string, lines: string[], label: string, onClick: () => void): void {
  const heading = document.createElement('h2');
  heading.textContent = title;
  const texts = lines.map((line) => {
    const p = document.createElement('p');
    p.textContent = line;
    return p;
  });
  find('card').replaceChildren(heading, ...texts, button(label, '', onClick));
}

function begin(): void {
  siege = newSiege(Date.now());
  phase = 'intro';
  paused = false;
  effects = [];
  debt = 0;
  message = '';
  card(
    'Sunday, 08:00. Breakfast is served.',
    [
      'Protect your breakfast until 15:00. The pigeons have been informed.',
      'Chairs and tables bring paying guests. That money buys your defences, and you will not last without it.',
      'Furniture that gets overrun becomes a roost and sends out more pigeons. Scrub it to win it back.',
      'You can keep building while the game is paused.',
    ],
    'Sit down',
    () => {
      phase = 'running';
      find('card').replaceChildren();
    },
  );
  controls();
}

function finish(): void {
  phase = 'over';
  const won = siege.outcome === 'won';
  card(
    won ? '15:00. Brunch is over.' : `${clock()}. Breakfast has been lost.`,
    [
      `${siege.scared} pigeons were persuaded to leave.`,
      won
        ? 'Building management congratulates you, and reminds you that next Sunday is also a Sunday.'
        : 'Building management regrets the croissant.',
    ],
    'Next Sunday',
    begin,
  );
}

function clock(): string {
  const minutes = 8 * 60 + Math.floor(seconds(siege));
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function status(): void {
  const next = nextFlock(siege);
  const wait = next ? Math.ceil(next.at - seconds(siege)) : 0;
  const flock = next
    ? wait <= WARNING
      ? `${next.size} from the ${next.sides.length === 4 ? 'whole sky' : next.sides.join(' and ')} in ${wait} s`
      : `Next flock in ${wait} s`
    : `Hold out ${Math.ceil(END - seconds(siege))} s`;
  const breakfast = Math.ceil((siege.buildings[CENTRE]!.hp / SPECS.breakfast.hp) * 100);
  const text = `${clock()} · Money ${siege.money} (+${income(siege).toFixed(1)}/s) · Breakfast ${breakfast}% · ${flock}`;
  if (find('stats').textContent !== text) find('stats').textContent = text;

  const under = hover && siege.buildings[hover.tile];
  const about =
    under && under.kind !== 'breakfast' && under.hp < SPECS[under.kind].hp
      ? `${SPECS[under.kind].name}: scrubbing costs ${scrubCost(under.kind)}.`
      : '';
  const line = message || about || (paused ? 'Paused. You can still build.' : '');
  if (find('message').textContent !== line) find('message').textContent = line;
  for (const el of find('tools').children as HTMLCollectionOf<HTMLElement>) {
    const id = el.dataset.tool as Tool;
    el.style.opacity = id !== 'clap' && id !== 'scrub' && siege.money < SPECS[id].cost ? '0.5' : '1';
  }
}

function point(event: PointerEvent): typeof hover {
  const box = canvas.getBoundingClientRect();
  const x = ((event.clientX - box.left) / box.width) * COLS;
  const y = ((event.clientY - box.top) / box.height) * ROWS;
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { tile: Math.floor(y) * COLS + Math.floor(x), x, y };
}

function use(dragging: boolean): void {
  if (!hover || phase !== 'running') return;
  if (tool === 'clap') {
    if (!paused) clap(siege, hover.x, hover.y);
    return;
  }
  // Dragging is for rows of planters and for scrubbing, and skips what does not fit.
  if (dragging && tool !== 'planter' && tool !== 'scrub') return;
  const problem = tool === 'scrub' ? scrub(siege, hover.tile) : place(siege, tool, hover.tile);
  if (dragging) return;
  message = problem ?? '';
  messageAge = 0;
}

canvas.addEventListener('pointerdown', (event) => {
  hover = point(event);
  if (event.button === 0) use(false);
});
canvas.addEventListener('pointermove', (event) => {
  const before = hover?.tile;
  hover = point(event);
  if (event.buttons === 1 && hover?.tile !== before) use(true);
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
  const chosen = TOOLS[Number(event.key) - 1];
  if (chosen) pick(chosen);
});

function resize(): void {
  const room = find('stage').clientWidth;
  // Below one full step there is no sharp size left, so a narrow window just shrinks it.
  const scale = Math.min(3, Math.floor(room / WIDTH)) || room / WIDTH;
  canvas.style.width = `${WIDTH * scale}px`;
  canvas.style.height = `${HEIGHT * scale}px`;
}
window.addEventListener('resize', resize);

function loop(time: number): void {
  const elapsed = Math.min(0.1, (time - lastTime) / 1000);
  lastTime = time;
  messageAge += elapsed;
  if (messageAge > 3) message = '';
  if (phase === 'running' && !paused) {
    debt += elapsed * speed;
    while (debt >= STEP) {
      debt -= STEP;
      step(siege);
    }
    effects.push(...siege.effects.splice(0).map((effect) => ({ effect, age: 0 })));
    for (const shown of effects) shown.age += elapsed;
    effects = effects.filter((shown) => shown.age < 1.2);
    if (siege.outcome !== 'playing') finish();
  }
  const next = nextFlock(siege);
  const warning = phase === 'running' && next && next.at - seconds(siege) <= WARNING ? next.sides : [];
  draw(ctx, { siege, effects, hover: phase === 'running' ? hover : null, tool, warning, time: time / 1000 });
  status();
  requestAnimationFrame(loop);
}

begin();
resize();
requestAnimationFrame(loop);
