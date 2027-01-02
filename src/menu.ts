import { TPS } from './data';
import { LEVELS, type Level } from './levels';
import { CHANGES, CREDITS } from './news';
import { finished, openLevels, type Progress } from './progress';
import { draw, frame, icon } from './render';
import { newSiege, step, type Siege } from './sim';
import { VERSION } from './version';

/** Five by seven dots for every letter of the title. */
const LETTERS: Record<string, string[]> = {
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  G: ['.####', '#....', '#....', '#..##', '#...#', '#...#', '.####'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  N: ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
};

/** The title in two lines, with two pigeons that have already moved in. */
function title(): HTMLCanvasElement {
  const lines = ['THE PIGEON', 'PROBLEM'];
  const el = document.createElement('canvas');
  const wide = Math.max(...lines.map((l) => l.length)) * 6 + 1;
  el.width = wide;
  el.height = 34;
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', 'The Pigeon Problem');
  const ctx = el.getContext('2d')!;
  lines.forEach((line, n) => {
    const left = Math.floor((wide - line.length * 6) / 2);
    const top = 9 + n * 13;
    for (const [dx, dy, colour] of [[1, 1, '#120e22'], [0, 0, n ? '#ffc75a' : '#f4ecd8']] as const) {
      ctx.fillStyle = colour;
      [...line].forEach((c, i) => LETTERS[c]?.forEach((row, y) => [...row].forEach((dot, x) => dot === '#' && ctx.fillRect(left + i * 6 + x + dx, top + y + dy, 1, 1))));
    }
  });
  const bird = icon('walkA');
  for (const [x, y] of [[24, 9], [44, 9]]) ctx.drawImage(bird, x - Math.floor(bird.width / 2), y - bird.height);
  return el;
}

/** A quiet corner of the city that nobody has to defend. */
function stroll(): Siege {
  const s = newSiege({ ...LEVELS[4], trickle: [1.6, 0], gangs: { every: 999, size: 0, grows: 0 }, end: Infinity, flocks: [], special: [], notices: [], startMoney: 0 }, 7);
  s.tick = 20 * TPS;
  return s;
}

export interface Choices {
  progress: Progress;
  /** A level is being played and waits behind the menu. */
  running: boolean;
  muted: boolean;
  resume: () => void;
  play: (level: Level) => void;
  letter: () => void;
  /** Returns whether it is off now. */
  sound: () => boolean;
}

const HELP: [string, string][] = [
  ['The job', 'Get rid of every flock. The last one is the largest, and once it is gone you have won. If the pigeons soil what you defend completely, it is lost.'],
  ['Earn', 'Guests sit on chairs and pay, twice as much at a table. Later they come by car and sit in cafés. Happy guests pay more and bring others.'],
  ['Defend', 'Spend the money on sprinklers, owls and more. Pigeons, dirt and noise close to guests spoil their mood.'],
  ['Clean', 'On droppings pigeons are faster and harder to scare, and a soiled item stops working. Scrub both, or hire a janitor from the second level on.'],
  ['Clap', 'Free, and it scares every pigeon in the circle. Hands get sore, so the wait grows if you clap a lot.'],
];
const KEYS: [string, string][] = [['1 to 9, 0, P, J, K, B', 'pick an item'], ['C', 'clap'], ['H', 'happy hour'], ['S', 'scrub'], ['D', 'disinfect'], ['X', 'sell'], ['R or wheel', 'turn'], ['Space', 'pause'], ['F', 'speed: 1x, 2x, 4x'], ['M', 'sound'], ['V', 'full screen'], ['Esc', 'menu']];

/** Covers the whole page. The game behind it stands still. */
export class Menu {
  open = false;
  private readonly root = document.getElementById('menu')!;
  private readonly page = document.querySelector('main')!;
  private readonly scene = document.createElement('canvas');
  private readonly body = document.createElement('div');
  private readonly siege = stroll();
  private choices!: Choices;
  private debt = 0;

  constructor() {
    const { width, height } = frame(this.siege.level);
    this.scene.width = width;
    this.scene.height = height;
    this.scene.setAttribute('aria-hidden', 'true');
    this.root.append(this.scene, this.body);
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  show(choices: Choices): void {
    this.choices = choices;
    this.open = true;
    this.root.hidden = false;
    this.page.inert = true;
    this.main();
  }

  hide(): void {
    this.open = false;
    this.root.hidden = true;
    this.page.inert = false;
  }

  draw(elapsed: number, time: number): void {
    const s = this.siege;
    this.debt += elapsed;
    while (this.debt >= 1 / TPS) {
      this.debt -= 1 / TPS;
      step(s);
      // Nothing is ever lost or won here.
      s.buildings[s.core]!.hp = 200;
      s.effects.length = 0;
      if (s.tick > 400 * TPS) s.tick = 20 * TPS;
      for (const p of s.pigeons) if (p.soiling && s.rng() < 0.01) p.fleeing = true;
    }
    draw(this.scene.getContext('2d')!, { siege: s, effects: [], hover: null, tool: 'chair', facing: 0, warning: null, time, before: null });
  }

  /** Whole pixels, and large enough to cover the window. */
  private resize(): void {
    const dots = window.devicePixelRatio || 1;
    const scale = Math.ceil(Math.max((innerWidth * dots) / this.scene.width, (innerHeight * dots) / this.scene.height));
    this.scene.style.width = `${(this.scene.width * scale) / dots}px`;
  }

  private add(parent: HTMLElement, tag: string, text: string, className = ''): HTMLElement {
    const el = document.createElement(tag);
    el.textContent = text;
    el.className = className;
    parent.append(el);
    return el;
  }

  private button(parent: HTMLElement, text: string, onClick: () => void, className = ''): HTMLButtonElement {
    const el = this.add(parent, 'button', text, className) as HTMLButtonElement;
    el.type = 'button';
    el.addEventListener('click', onClick);
    return el;
  }

  private main(): void {
    const { progress, running, resume, play, letter } = this.choices;
    const open = openLevels(progress);
    const newest = open.at(-1)!;
    this.body.replaceChildren(title());
    this.add(this.body, 'p', 'Breakfast is served. They have noticed.', 'tagline');
    if (VERSION.playground) this.add(this.body, 'p', 'This is the playground. Being tried out: a layout for phones, and cards that change your defences during a level. Progress here is separate from the real game.', 'fine');
    const column = this.add(this.body, 'div', '', 'choices');
    const start = running
      ? this.button(column, 'Back to the game', resume, 'first')
      : this.button(column, newest.id === 1 ? 'Start' : finished(progress) ? `Play ${newest.name.toLowerCase()} again` : `Continue with ${newest.name.toLowerCase()}`, () => play(newest), 'first');
    // Two in a row, so that everything fits into a low window.
    const pairs = this.add(column, 'div', '', 'pairs');
    this.button(pairs, 'How to play', () => this.help());
    const sound = this.button(pairs, '', () => label(this.choices.sound()));
    const label = (muted: boolean): string => (sound.textContent = muted ? 'Sound is off' : 'Sound is on');
    label(this.choices.muted);
    this.button(pairs, 'Changelog', () => this.changelog());
    this.button(pairs, 'Credits', () => this.credits());
    if (finished(progress) && !running) this.button(column, 'Read the last letter', letter);

    const levels = this.add(this.body, 'section', '', 'levels');
    for (const level of LEVELS) {
      const best = progress[level.id];
      const el = this.button(levels, '', () => play(level));
      this.add(el, 'b', String(level.id));
      this.add(el, 'span', level.name);
      this.add(el, 'small', best ? (best.score === undefined ? 'Won' : `Best ${best.score}`) : open.includes(level) ? 'Not won yet' : 'Locked');
      el.disabled = !open.includes(level);
    }
    if (running) this.add(this.body, 'p', 'Choosing a level here gives up the one you are playing.', 'fine');
    this.add(this.body, 'p', `Version ${VERSION.name}${VERSION.date && ` of ${VERSION.date}`}. An early prototype. No pigeon is ever hurt. Your progress stays in this browser.`, 'fine');
    this.add(this.body, 'p', 'On a phone, hold it sideways to see more.', 'fine touch');
    start.focus({ preventScroll: true });
  }

  /** A page of the menu with a way back. Returns the panel to fill. */
  private sheet(): HTMLElement {
    this.body.replaceChildren(title());
    const panel = this.add(this.body, 'section', '', 'help panel');
    const column = this.add(this.body, 'div', '', 'choices');
    this.button(column, 'Back', () => this.main(), 'first').focus({ preventScroll: true });
    return panel;
  }

  private credits(): void {
    const panel = this.sheet();
    this.add(panel, 'h2', 'Credits');
    for (const line of CREDITS) this.add(panel, 'p', line, 'credit');
  }

  private changelog(): void {
    const panel = this.sheet();
    this.add(panel, 'h2', 'Changelog');
    const list = this.add(panel, 'dl', '');
    for (const { version, news } of CHANGES) {
      this.add(list, 'dt', `v${version}`);
      const entry = this.add(list, 'dd', '');
      for (const line of news) this.add(entry, 'p', line);
    }
  }

  private help(): void {
    const panel = this.sheet();
    const list = this.add(panel, 'dl', '');
    for (const [name, text] of HELP) {
      this.add(list, 'dt', name);
      this.add(list, 'dd', text);
    }
    this.add(panel, 'p', 'Slide a finger over the picture to aim, and let go to build. Slide off the picture to change your mind. Two fingers zoom and move it. Tap the line of text for a longer explanation.', 'touch');
    const keys = this.add(panel, 'p', '', 'keys');
    for (const [key, text] of KEYS) {
      const one = this.add(keys, 'span', '');
      this.add(one, 'kbd', key);
      one.append(` ${text}`);
    }
  }
}
