import './style.css';
import { BIN, CAKE, LOT, PARTY, CAFE, AT_TABLE, BOTHER, DISINFECTANT, DROPPINGS, JANITOR, NOTICE, PAY_EVERY, SPECS, TPS, WARNING, type Buildable, type Facing } from './data';
import { strength } from './strength';
import { cardOf, nextRank, rankOf, type CardId } from './cards';
import { Fingers } from './fingers';
import { hint } from './hints';
import { LEVELS, type Level } from './levels';
import { apart, finished, load, openLevels, record, save, tally, type Progress, type Store } from './progress';
import { cars, inviting } from './guests';
import { Menu } from './menu';
import { VERSION } from './version';
import { corePicture, draw, drawZoom, frame, icon, TILE, type Places, type Shown } from './render';
import { feeling } from './moods';
import { score, summary } from './score';
import { atTable, choose, reroll, clap, crumbs, disinfect, happyHour, hasCake, income, isNest, limit, finale, lostCafes, newSiege, nextFlock, party, payOf, place, price, remaining, scrub, scrubCost, scrubTime, toScrub, seconds, sell, sellPrice, standing, step, towardsTable, turn, type Building, type Siege } from './sim';
import { cooing, soundOf, Speaker } from './sound';
import type { Occasion } from './janitor';
import { Mouth } from './voices';
import { fit, pinch, type View } from './view';
import { forFingers } from './wording';
import { ZOOM_SECONDS, zoomCamera } from './zoom';

type Action = 'clap' | 'happy' | 'scrub' | 'sell' | 'turn' | 'disinfect';
type Tool = Buildable | Action;

const find = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = find<HTMLCanvasElement>('scene');
/** The game is drawn here, one dot per pixel, and enlarged afterwards. */
const picture = document.createElement('canvas');
const ctx = picture.getContext('2d')!;
const enlarged = document.createElement('canvas');
/** Width of the panels beside the picture, before they grow with the window. */
const PANEL = 450;

/** Fingers instead of a mouse. */
const touch = window.matchMedia('(pointer: coarse)');
/** Too small for the panels, so that everything is arranged differently. */
const isPhone = (): boolean => touch.matches && Math.min(window.innerWidth, window.innerHeight) <= 600;
const worded = (text: string): string => (touch.matches ? forFingers(text) : text);
let phone = false;
/** Which buttons a phone shows. */
let tab: 'build' | 'tools' = 'build';
/** The part of the picture on the screen, and the pixels per point of the screen. */
let view: View = { scale: 1, x: 0, y: 0 };
let dots = 1;

/** Even asking for the storage can fail, depending on the browser's settings. */
function storage(): Store | null {
  try {
    return VERSION.playground ? apart(window.localStorage, 'playground.') : window.localStorage;
  } catch {
    return null;
  }
}
const store = storage();
/** Kept apart from the progress, so that neither can damage the other. */
const MUTED = 'the-pigeon-problem.muted';
function wasMuted(): boolean {
  try {
    return store?.getItem(MUTED) === 'yes';
  } catch {
    return false;
  }
}
const speaker = new Speaker(wasMuted());
const loaded = load(store);
let progress: Progress = loaded.progress;
let note = loaded.note;

let siege: Siege;
let phase: 'intro' | 'running' | 'over' | 'zoom' = 'intro';
let before: HTMLCanvasElement | null = null;
let tool: Exclude<Tool, 'happy'> = 'chair';
/** Under the mouse in the item bar, and therefore explained. */
let peek: Tool | null = null;
/** What was in hand before the clap button of a phone. */
let resume: typeof tool | null = null;
/** Where a finger is on the canvas, and whether it has already done something. */
let finger: { x: number; y: number; since: number } | null = null;
let acted = false;
/** Seconds since something was picked or touched. For a while a phone explains it. */
let untouched = 0;
const EXPLAINED = 4;
/** Which way the next item faces, once the player has turned it. */
let turned: Facing | null = null;
let paused = false;
let speed = 1;
let hover: { tile: number; x: number; y: number } | null = null;
let effects: Shown[] = [];
let message = '';
let messageAge = 0;
let debt = 0;
let zoomed = 0;
let lastTime = 0;
const menu = new Menu();
document.getElementById('version')!.textContent = `v${VERSION.name}`;
const mouth = new Mouth();
/** What the janitor of this closet is saying, and since when. */
let speech: { home: number; text: string; age: number } | null = null;

const ACTIONS: Record<Action, { name: string; key: string; about: string }> = {
  clap: { name: 'Clap', key: 'C', about: 'Free. Scares every pigeon in the circle, then your hands need a moment, and a longer one each time you do it again soon. A right-click picks it as well.' },
  happy: { name: 'Happy hour', key: 'H', about: `Starts at once. For ${PARTY.lasts} seconds guests pay double, and between the flocks twice as many pigeons come. Then everybody needs a rest.` },
  scrub: { name: 'Scrub', key: 'S', about: 'Makes a dirty item clean again. You have one brush, so things wait for their turn, and whatever glows takes much longer. The ground is free: hold the button and drag. On droppings pigeons are faster and harder to scare.' },
  sell: { name: 'Sell', key: 'X', about: 'Gives half the price back.' },
  disinfect: { name: 'Disinfect', key: 'D', about: `Fills one sprinkler with disinfectant. Nothing else scares glowing pigeons. It also cleans a glowing thing in its reach every ${DISINFECTANT.every} seconds. Other pigeons mind it a little less than water.` },
  turn: { name: 'Turn', key: 'R', about: 'Turns chairs and hoses. R or the mouse wheel do it without picking this first.' },
};
/** What the player can do in this level besides building. */
const actions = (): Action[] => (Object.keys(ACTIONS) as Action[]).filter((id) => (id !== 'disinfect' || siege.level.disinfectant) && (id !== 'happy' || siege.level.happyHour));
const priceOf = (id: Tool): number => (id === 'disinfect' ? DISINFECTANT.cost : isAction(id) ? 0 : price(siege, id));
const isAction = (id: Tool): id is Action => id in ACTIONS;

function button(label: string, onClick: () => void): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  el.addEventListener('click', onClick);
  return el;
}

/** Adds a small element with a text. */
function add(parent: HTMLElement, tag: string, text: string, className = ''): HTMLElement {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = className;
  parent.append(el);
  return el;
}

function pick(next: Tool): void {
  // Nothing to aim at, so what was picked before stays in hand.
  if (next === 'happy') {
    if (phase !== 'running') return;
    const problem = happyHour(siege);
    speaker.play(problem ? 'refuse' : 'party');
    message = problem ?? '';
    messageAge = 0;
    return;
  }
  tool = next;
  resume = null;
  turned = null;
  message = '';
  untouched = 0;
  if (touch.matches) hover = null;
  controls();
}

function slot(id: Tool, key: string): HTMLButtonElement {
  const el = button('', () => pick(id));
  el.className = 'slot';
  el.dataset.tool = id;
  el.setAttribute('aria-pressed', String(tool === id));
  add(el, 'kbd', key);
  el.append(icon(id));
  add(el, 'span', isAction(id) ? ACTIONS[id].name : SPECS[id].name.replace('Plastic owl', 'Owl').replace('Garden hose', 'Hose').replace('Cake counter', 'Cake'));
  add(el, 'b', priceOf(id) ? String(priceOf(id)) : '');
  el.addEventListener('pointerenter', () => (peek = id));
  el.addEventListener('pointerleave', () => (peek = null));
  return el;
}

/** Clapping is urgent. Afterwards the item from before is in hand again. */
function readyToClap(): void {
  const held: typeof tool = tool;
  if (held === 'clap') return pick(resume ?? siege.level.items[0]);
  pick('clap');
  resume = held as typeof resume;
}

/** The few buttons a thumb always finds. */
function thumbs(): void {
  const clapping = button('Clap', readyToClap);
  clapping.id = 'clap';
  clapping.setAttribute('aria-pressed', String(tool === 'clap'));
  const turning = button('Turn', () => rotate(1));
  turning.id = 'turn';
  find('thumbs').replaceChildren(clapping, turning, button(paused ? 'Go on' : 'Pause', togglePause), button('Menu', showMenu));
  find('tabs').replaceChildren(...(['build', 'tools'] as const).map((name) => {
    const el = button(name === 'build' ? 'Build' : 'Tools', () => {
      tab = name;
      controls();
    });
    el.setAttribute('aria-pressed', String(tab === name));
    return el;
  }));
}

/** Rebuilds the buttons. Only called when a choice changes, so that no click gets lost. */
/** Digits in the order of the items. Some have a letter, because ten digits are not enough in the city. */
const keyOf = (id: Buildable): string => ({ parasol: 'P', janitor: 'J', cake: 'K', bin: 'B' } as Partial<Record<Buildable, string>>)[id] ?? '1234567890'[siege.level.items.indexOf(id)];

function controls(): void {
  peek = null;
  const { items } = siege.level;
  const extra = (label: string, onClick: () => void): HTMLButtonElement => {
    const el = button(label, onClick);
    el.className = 'extra';
    return el;
  };
  if (phone) thumbs();
  const groups: [string, HTMLButtonElement[]][] = phone && tab === 'tools' ? [
    ['Actions', [
      ...actions().filter((id) => id !== 'clap' && id !== 'turn').map((id) => slot(id, ACTIONS[id].key)),
      extra(`Speed ${speed}x`, faster),
      extra(speaker.muted ? 'Sound off' : 'Sound on', toggleSound),
      ...(document.fullscreenEnabled ? [extra(document.fullscreenElement ? 'Leave full screen' : 'Full screen', fullScreen)] : []),
    ]],
  ] : [
    ['Guests', items.filter((id) => SPECS[id].furniture).map((id) => slot(id, keyOf(id)))],
    ['Defence', items.filter((id) => !SPECS[id].furniture).map((id) => slot(id, keyOf(id)))],
    ...(phone ? [] : [['Actions', actions().map((id) => slot(id, ACTIONS[id].key))] as [string, HTMLButtonElement[]]]),
  ];
  find('tools').replaceChildren(
    ...groups.map(([title, slots]) => {
      const group = document.createElement('section');
      group.className = 'group panel';
      add(group, 'small', title);
      add(group, 'div', '').append(...slots);
      return group;
    }),
  );
  const inForce = siege.cards.length ? [phone ? extra(`Cards: ${siege.cards.length}`, notices) : button(`Cards: ${siege.cards.length}`, notices)] : [];
  find('wave').classList.toggle('six', inForce.length > 0);
  find('wave').replaceChildren(
    button(paused ? 'Continue (space)' : 'Pause (space)', togglePause),
    button(`Speed ${speed}x (F)`, faster),
    button(speaker.muted ? 'Sound is off (M)' : 'Sound is on (M)', toggleSound),
    button(document.fullscreenElement ? 'Leave full screen (V)' : 'Full screen (V)', fullScreen),
    button('Menu (Esc)', showMenu),
    ...inForce,
  );
  if (phone && tab === 'tools') find('tools').querySelector('.group > div')!.append(...inForce);
}

/** The game waits behind the menu, exactly as it was. */
function showMenu(): void {
  if (phase === 'zoom') return;
  const go = (then: () => void) => () => {
    menu.hide();
    then();
  };
  speaker.hush();
  menu.show({
    progress,
    running: phase === 'running',
    muted: speaker.muted,
    resume: go(() => {}),
    play: (level) => go(() => open(level))(),
    letter: go(() => {
      open(LEVELS.at(-1)!);
      farewell();
    }),
    sound: () => {
      toggleSound();
      return speaker.muted;
    },
  });
}

/** The janitor says something, if he feels like it. */
function say(occasion: Occasion, home: number): void {
  const remark = mouth.say(occasion, performance.now() / 1000);
  if (!remark) return;
  speech = { home, text: remark.text, age: 0 };
  if (remark.voice) speaker.speak(remark.voice);
}

/** Puts the speech bubble above his head. */
function bubble(elapsed: number): void {
  const el = find('bubble');
  const janitor = speech && siege.buildings[speech.home]?.janitor;
  if (speech) speech.age += elapsed;
  if (!speech || !janitor || phase === 'zoom' || speech.age > 1.5 + speech.text.length * 0.06) {
    speech = null;
    el.hidden = true;
    return;
  }
  const { left, top } = frame(siege.level);
  el.hidden = false;
  write('bubble', speech.text);
  el.style.left = `${(left + janitor.x * TILE - view.x) * view.scale}px`;
  el.style.top = `${(top + janitor.y * TILE - 9 - view.y) * view.scale}px`;
}

function toggleSound(): void {
  speaker.muted = !speaker.muted;
  speaker.hush();
  speaker.wake();
  try {
    store?.setItem(MUTED, speaker.muted ? 'yes' : 'no');
  } catch {
    // Then it is forgotten when the page closes.
  }
  controls();
}

/** Normal, double, four times, and back to normal. */
function faster(): void {
  speed = speed === 4 ? 1 : speed * 2;
  controls();
}

function togglePause(): void {
  if (phase !== 'running' || siege.offer) return;
  // The list of notices covers the game, so it goes away when the game goes on.
  if (find('card').querySelector('.notes')) find('card').replaceChildren();
  paused = !paused;
  controls();
}

function card(title: string, lines: (string | HTMLElement)[], buttons: [label: string, onClick: () => void][]): void {
  const heading = document.createElement('h2');
  heading.textContent = title;
  const texts = lines.map((line) => {
    if (typeof line !== 'string') return line;
    const p = document.createElement('p');
    p.textContent = line;
    return p;
  });
  find('card').replaceChildren(heading, ...texts, ...buttons.map(([label, onClick]) => button(label, onClick)));
}

/** A choice does not take clicks right away, because it appears while somebody is busy. */
const HESITATE = 0.7;
let offered = 0;

/** Three cards to choose from. The game waits. */
function offer(): void {
  fingers.forget();
  offered = performance.now();
  speaker.play('party');
  propose();
}

function propose(): void {
  card('Building management has three proposals.', [siege.again ? 'You may choose twice.' : 'Your choice counts until the end of this level. Word gets around, so more pigeons will come.'], []);
  const list = add(find('card'), 'div', '', 'proposals');
  siege.offer!.forEach((id, i) => {
    const { name, deal, ranks } = cardOf(id);
    const rank = rankOf(siege.cards, id);
    const next = ranks[rank];
    const el = button('', () => accept(i));
    if (deal) el.classList.add('deal');
    if (next.name) el.classList.add('rare');
    add(el, 'b', `${phone ? '' : `${i + 1}. `}${next.name ?? name}`);
    add(el, 'small', deal ? 'A deal' : `${next.name ? `${name}, ` : ''}${'★'.repeat(rank + 1)}${'☆'.repeat(ranks.length - rank - 1)}`);
    add(el, 'span', next.text);
    list.append(el);
  });
  if (siege.rerolls > 0) find('card').append(button(phone ? 'Show me others (once)' : 'Show me others (O), once per level', others));
}

function others(): void {
  if (!reroll(siege)) return;
  speaker.play('turn');
  offered = performance.now();
  propose();
}

function accept(i: number): void {
  const id = siege.offer?.[i];
  if (!id || performance.now() - offered < HESITATE * 1000) return;
  const { name } = nextRank(siege.cards, id)!;
  choose(siege, id);
  find('card').replaceChildren();
  speaker.play(name ? 'won' : 'build');
  message = `${name ?? cardOf(id).name}: in force from now on.`;
  messageAge = 0;
  debt = 0;
  timeline();
  controls();
  if (siege.offer) offer();
}

/** What has been put into force so far. */
function notices(): void {
  // Opened twice, it would take its own pause for the one to go back to.
  if (phase !== 'running' || siege.offer || find('card').childElementCount) return;
  const before = paused;
  paused = true;
  controls();
  card('In force until the end of this level', [notes()], [['Go on', () => {
    paused = before;
    find('card').replaceChildren();
    controls();
  }]]);
}

/** A transformed card goes by its new name. */
const titleOf = (id: CardId): string => cardOf(id).ranks[rankOf(siege.cards, id) - 1]?.name ?? cardOf(id).name;

function notes(): HTMLElement {
  const list = document.createElement('div');
  list.className = 'notes';
  for (const id of new Set(siege.cards)) {
    const held = cardOf(id).ranks.slice(0, rankOf(siege.cards, id));
    const one = add(list, 'p', '');
    add(one, 'b', `${titleOf(id)} ${cardOf(id).deal ? '' : '★'.repeat(held.length)}`);
    one.append(` ${held.map(({ text }) => text).join(' ')}`);
  }
  return list;
}

/** Everything about a level except its letter. */
function prepare(level: Level): void {
  siege = newSiege(level, Date.now(), progress[level.id - 1]?.clean ?? 0, VERSION.playground);
  before = corePicture(LEVELS, level.id, places());
  paused = false;
  speed = 1;
  effects = [];
  debt = 0;
  message = '';
  speech = null;
  speaker.hush();
  hover = null;
  fingers.forget();
  tool = level.items[0];
  resume = null;
  tab = 'build';
  turned = null;
  picture.width = frame(level).width;
  picture.height = frame(level).height;
  phone = isPhone();
  view = { scale: 0, x: 0, y: 0 };
  controls();
  resize();
  timeline();
}

const places = (): Places => Object.fromEntries(Object.entries(progress).map(([id, best]) => [id, best.place]));

function open(level: Level): void {
  prepare(level);
  letter();
}

function letter(): void {
  phase = 'intro';
  const { level } = siege;
  const carried = progress[level.id - 1];
  const lines = [...level.intro];
  if (carried) lines.push(`You left it ${percent(carried.clean)} clean, so it pays ${siege.corePay} every ${PAY_EVERY} seconds.`);
  lines.push('You can build while the game is paused. Closing the page in the middle of a level starts it over.');
  if (siege.offers.length) lines.push('Being tried out: after every flock but the last you choose one of three cards. Take the same one three times and it turns into something else.');
  if (phone && window.innerHeight > window.innerWidth) lines.push('Turn your phone sideways to see more.');
  if (note) lines.push(note);
  card(`${level.id}. ${level.name}`, lines, [
    ['Begin', () => {
      phase = 'running';
      note = '';
      find('card').replaceChildren();
    }],
    ...(finished(progress) ? [['The last letter', farewell] as [string, () => void]] : []),
    ['Menu', showMenu],
  ]);
}

const percent = (share: number): string => `${Math.floor(share * 100)}%`;

/** The numbers of a finished level. Only a win is scored. */
function results(won: boolean): HTMLElement {
  const table = document.createElement('dl');
  for (const { label, value, points } of summary(siege)) {
    add(table, 'dt', label);
    add(table, 'dd', value);
    if (won) add(table, 'dd', points === undefined ? '' : `${points < 0 ? '−' : '+'}${Math.abs(points)}`);
  }
  table.className = won ? 'scored' : '';
  return table;
}

function finish(): void {
  phase = 'over';
  speaker.play(siege.outcome === 'won' ? 'won' : 'lost');
  const home = siege.buildings.findIndex((b) => b?.janitor);
  if (home >= 0) say(siege.outcome === 'won' ? 'won' : 'lost', home);
  const { level } = siege;
  const again: [string, () => void] = [siege.outcome === 'won' ? 'Play it again' : 'Try again', () => open(level)];
  if (siege.outcome === 'lost') {
    card(`${clock()}. ${lostCafes(siege) ? 'All three cafés have' : `${level.core} has`} been lost.`, [level.lost, results(false), ...inHindsight()], [again, ['Menu', showMenu]]);
    return;
  }
  const before = progress[level.id]?.score;
  const points = score(siege);
  progress = record(progress, siege);
  const total = document.createElement('p');
  total.className = 'score';
  add(total, 'span', 'Score');
  add(total, 'b', String(points));
  const best = before === undefined ? 'Your first score here.' : points > before ? `A new best. Before: ${before}.` : `Your best is ${before}.`;
  const lines = [level.won, results(true), total, best, ...inHindsight()];
  if (!save(store, progress)) lines.push('This browser did not store your progress.');
  const next = LEVELS.find((l) => l.id === level.id + 1);
  card(`${clock()}. ${level.name} has been defended.`, lines, next ? [['Zoom out', () => zoomTo(next)], again] : [['Read the last letter', farewell], again]);
}

const inHindsight = (): string[] => (siege.cards.length ? [`In force: ${[...new Set(siege.cards)].map(titleOf).join(', ')}.`] : []);

/** The end of the game, with the best score of every level. */
function farewell(): void {
  const { levels, total } = tally(progress);
  const table = document.createElement('dl');
  for (const { name, score: points } of levels) {
    add(table, 'dt', name);
    add(table, 'dd', points === undefined ? 'won' : String(points));
  }
  const sum = document.createElement('p');
  sum.className = 'score';
  add(sum, 'span', 'Total');
  add(sum, 'b', String(total));
  card('To whom it may concern', [
    'It began with one breakfast on one balcony. The pigeons have since been asked to leave a roof terrace, a courtyard, a district and a city. All of them left in good health, and most of them left something behind.',
    'Building management thanks you for your service and considers the pigeon problem solved. The pigeons have been informed. They have asked where you will be having breakfast tomorrow.',
    table,
    sum,
  ], [['Back to the menu', showMenu]]);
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

/** Marks every flock of the level on the line of the day. */
/** Where on the line the last flock is. */
const FINALE = 0.88;

function timeline(): void {
  const { level: { end }, flocks } = siege;
  find('line').querySelectorAll('span').forEach((el) => el.remove());
  for (const { at, size } of flocks) add(find('line'), 'span', String(size)).style.left = `${(at / end) * FINALE * 100}%`;
}

/** Changing only what is different keeps the page quiet. */
function write(id: string, text: string): void {
  if (find(id).textContent !== text) find(id).textContent = text;
}

const colour = (share: number): string => (share > 0.5 ? '#7fe0a0' : share > 0.25 ? '#ffc75a' : '#ff5a3c');

/** Guests who are here or on their way. */
const present = (): number => siege.guests.filter((g) => g.mood !== 'leaving').length;

type Row = [label: string, value: string];

/** What the info panel says about something that could be built or done. */
function describe(id: Tool): { title: string; about: string; rows: Row[]; tip: string } {
  if (isAction(id)) return { title: ACTIONS[id].name, about: ACTIONS[id].about, rows: priceOf(id) ? [['Price', String(priceOf(id))]] : [], tip: '' };
  const { name, about, rise, pay, turns } = SPECS[id];
  const { radius: reach, hit, every, noise } = strength(siege, id);
  const radius = Number(reach.toFixed(1));
  const rows: Row[] = [['Price', String(price(siege, id))]];
  if (rise) rows.push(['Each further one', `+${rise}`]);
  if (id === 'janitor') rows.push(['Wage', `${percent(JANITOR.wage)} of your income`]);
  if (pay) rows.push(['Pays', `${pay} every ${PAY_EVERY} s`], ['At a table', `${pay * AT_TABLE} every ${PAY_EVERY} s`]);
  if (id === 'cafe') rows.push(['Each guest pays', `${CAFE.pay} every ${PAY_EVERY} s`], ['Opens after', `${CAFE.opens} s`]);
  if (id === 'cake') rows.push(['Guests pay', `+${percent(CAKE.pays - 1)}`], ['Crumbs', `${CAKE.crumbs} times as many`]);
  if (id === 'bin') rows.push(['Is full after', `${BIN.holds / 8} s with 8 guests`]);
  if (id === 'lot') rows.push(['Brings', `${LOT.cars} guests`]);
  if (radius) rows.push(['Reach', `${radius} tiles`]);
  if (hit) rows.push(['Works', `every ${Number(every.toFixed(1))} s`]);
  if (limit(siege, id) < Infinity) rows.push(['Allowed here', `${standing(siege, id)} of ${limit(siege, id)}`]);
  if (noise) rows.push(['Annoys guests', `within ${BOTHER.noiseReach} tiles`]);
  return { title: name, about, rows, tip: turns ? 'R or the mouse wheel turns it.' : '' };
}

/** What it says about something that is already there. */
function inspect(b: Building, tile: number): ReturnType<typeof describe> {
  const spec = SPECS[b.kind];
  const share = Math.max(0, b.hp) / spec.hp;
  if (b.kind === 'core') {
    return { title: siege.level.core, about: 'If this is overrun, the level is lost. It recovers by itself once it is left alone.', rows: [['Clean', percent(share)], ['Pays', `${siege.corePay} every ${PAY_EVERY} s`], ...(b.glows ? [['Glows', 'cannot recover'] as Row] : [])], tip: '' };
  }
  if (isNest(b)) {
    return { title: 'A nest', about: 'Building management takes in the eggs and is not pleased.', rows: [['Clearing it', `costs ${scrubCost(b)}, takes ${scrubTime(b)} s`]], tip: '' };
  }
  const rows: Row[] = [['Clean', b.overrun ? 'overrun' : percent(share)]];
  if (b.glows) rows.push(['Glows', 'gets dirtier by itself']);
  if (toScrub(siege, tile)) rows.push(['Scrubbing', siege.brush[0].tile === tile ? 'right now' : 'waiting for the brush']);
  else if (share < 1) rows.push(['Scrubbing', `costs ${scrubCost(b)}, takes ${scrubTime(b)} s`]);
  if (b.kind === 'chair') {
    rows.push(['Guest', b.seated ? 'seated' : inviting(b) ? 'on the way' : b.sulk > 0 ? 'left in anger' : 'refuses to sit here']);
    if (b.seated) rows.push(['Mood', `${feeling(b.joy)}, ${percent(b.joy)}`]);
    if (b.seated && b.bother) rows.push(['Bothered by', b.bother]);
    if (b.seated) rows.push(['Pays', `${payOf(siege, tile)} every ${PAY_EVERY} s`]);
    if (hasCake(siege, tile)) rows.push(['Cake', `pays +${percent(CAKE.pays - 1)}, ${CAKE.crumbs} times the crumbs`]);
    if (!atTable(siege, tile, b.facing)) return { title: spec.name, about: 'Turn it towards a table and it pays double.', rows, tip: '' };
  }
  if (b.kind === 'cafe' && b.opens > 0) rows.push(['Opens in', `${Math.ceil(b.opens / TPS)} s`]);
  else if (b.kind === 'cafe') {
    rows.push(['Guests', b.sulk > 0 ? 'left in anger' : `${b.guests} of ${CAFE.seats}`]);
    if (b.seated) rows.push(['Mood', `${feeling(b.joy)}, ${percent(b.joy)}`]);
    if (b.seated && b.bother) rows.push(['Bothered by', b.bother]);
    rows.push(['Pays', `${payOf(siege, tile)} every ${PAY_EVERY} s`]);
  }
  if (b.kind === 'bin' && !b.overrun) rows.push(['Full', percent(b.fill / BIN.holds)], ['Emptying', toScrub(siege, tile) ? 'on the list' : `free, takes ${scrubTime(b)} s`]);
  if (b.kind === 'cafe' && hasCake(siege, tile)) rows.push(['Cake', `pays +${percent(CAKE.pays - 1)}, ${CAKE.crumbs} times the crumbs`]);
  if (b.kind === 'lot') rows.push(['Cars', `${cars(siege, tile).length} of ${LOT.cars}`]);
  if (siege.cafes.includes(tile)) return { title: spec.name, about: `Was here before you. If all ${siege.cafes.length} of these are overrun at once, the level is lost.`, rows, tip: '' };
  if (!b.overrun) rows.push(['Sells for', String(sellPrice(siege, b))]);
  if (b.treated) rows.push(['Disinfectant', 'yes']);
  return { title: spec.name, about: spec.about, rows, tip: '' };
}

let shownInfo = '';
/** Shows it in the panel, and returns the same in one line for phones. */
function info(): string {
  const b = hover && siege.buildings[hover.tile];
  const splats = hover ? siege.dirt[hover.tile] : 0;
  const ground = { title: 'Droppings', about: 'Pigeons feel at home here. Scrubbing the ground is free: hold the button and drag.', rows: [['Pigeons walk', `+${percent(splats * DROPPINGS.faster)}`], ['Harder to scare', `+${percent(splats * DROPPINGS.calmer)}`]] as Row[], tip: '' };
  const one = peek ? describe(peek) : b ? inspect(b, hover!.tile) : splats && tool === 'scrub' ? ground : describe(tool);
  const text = { ...one, about: worded(one.about), tip: worded(one.tip) };
  // The rest is in the longer explanation.
  const short = text.rows.filter(([label]) => label !== 'Each further one' && label !== 'Annoys guests' && label !== 'Allowed here');
  const line = `${text.title}: ${short.length ? short.map(([label, value]) => `${label.toLowerCase()} ${value}`).join(' · ') : text.about}`;
  const key = JSON.stringify(text);
  if (key === shownInfo) return line;
  shownInfo = key;
  const panel = find('info');
  panel.replaceChildren();
  add(panel, 'h3', text.title);
  add(panel, 'p', text.about);
  for (const [label, value] of text.rows) {
    const row = add(panel, 'div', '');
    add(row, 'span', label);
    add(row, 'b', value);
  }
  if (text.tip) add(panel, 'p', text.tip, 'tip');
  return line;
}

function status(): void {
  const { level } = siege;
  const now = seconds(siege);
  const next = nextFlock(siege);
  const wait = next ? Math.ceil(next.at - now) : 0;
  const flock = next
    ? wait <= WARNING
      ? `${next.size} from the ${next.sides.length === 4 ? 'whole sky' : next.sides.join(' and ')} in ${wait} s`
      : `next flock in ${wait} s`
    : `last flock, ${remaining(siege)} left`;
  const share = Math.max(0, siege.buildings[siege.core]!.hp) / SPECS.core.hp;
  write('money', String(siege.money));
  write('income', `+${income(siege).toFixed(1)}/s`);
  const extra = Math.round(crumbs(siege) * 60);
  write('guests', `${present()} guest${present() === 1 ? '' : 's'}${extra ? ` · +${extra} pigeon${extra === 1 ? '' : 's'}/min` : ''}`);
  find('guests').title = `Crumbs attract pigeons: every guest brings a few more. Reputation ${percent(siege.fame)}: the better it is, the sooner free seats are taken.`;
  write('clock', phone ? flock : `${level.name} · ${clock()} · ${flock}`);
  const open = siege.cafes.filter((tile) => !siege.buildings[tile]!.overrun).length;
  write('core', `${level.core} ${Math.ceil(share * 100)}%${siege.cafes.length ? ` · ${open} of ${siege.cafes.length} cafés` : ''}`);
  find('left').style.width = `${share * 100}%`;
  find('left').style.background = colour(share);
  // The rest of the line belongs to the last flock and fills while it gets smaller.
  const beaten = finale(siege) ? 1 - Math.min(1, remaining(siege) / siege.flocks.at(-1)!.size) : 0;
  find('passed').style.width = `calc(${(Math.min(1, now / level.end) * FINALE + beaten * (1 - FINALE)) * 100}% - 2px)`;
  find('line').querySelectorAll('span').forEach((el, i) => el.classList.toggle('past', level.flocks[i].at <= now));

  const notice = level.notices?.find(({ at }) => at <= now && now < at + NOTICE)?.text;
  const news = notice ?? (next && wait <= WARNING ? `Building management reports ${next.size} pigeons approaching. Please remain seated.` : finale(siege) ? 'This is the last flock. Nobody else is coming.' : '');
  const line = info();
  const report = phase !== 'running' ? 'Building management wishes you a pleasant stay.' : message || (siege.offer ? 'Building management is waiting for your answer.' : '') || (phone && (finger || untouched < EXPLAINED) ? line : '') || (paused ? 'Paused. You can still build.' : party(siege) ? `Happy hour for another ${Math.ceil((siege.partyUntil - siege.tick) / TPS)} seconds. The pigeons have heard.` : worded(hint(siege)) || news) || (phone ? line : 'Building management has nothing to report.');
  write('message', report);
  for (const el of find('tools').querySelectorAll<HTMLElement>('.slot')) {
    const id = el.dataset.tool as Tool;
    el.classList.toggle('poor', siege.money < priceOf(id) || (!isAction(id) && standing(siege, id) >= limit(siege, id)));
    if (!isAction(id) && el.lastElementChild!.textContent !== String(priceOf(id))) el.lastElementChild!.textContent = String(priceOf(id));
    if (id !== 'clap' && id !== 'happy') continue;
    const left = ((id === 'clap' ? siege.clapReady : party(siege) ? siege.partyUntil : siege.partyReady) - siege.tick) / TPS;
    if (id === 'happy') el.setAttribute('aria-pressed', String(party(siege)));
    const text = left > 0 ? (id === 'clap' ? `${left.toFixed(1)} s` : `${Math.ceil(left)} s`) : 'ready';
    if (el.lastElementChild!.textContent !== text) el.lastElementChild!.textContent = text;
  }
  if (!phone) return;
  const tools = find('tools');
  tools.classList.toggle('more', tools.scrollTop + tools.clientHeight < tools.scrollHeight - 6);
  const rest = (siege.clapReady - siege.tick) / TPS;
  write('clap', rest > 0 ? `Clap ${rest.toFixed(1)}` : 'Clap');
  find('clap').classList.toggle('poor', rest > 0);
  const b = hover && siege.buildings[hover.tile];
  find('turn').classList.toggle('poor', !(b ? SPECS[b.kind].turns : !isAction(tool) && SPECS[tool].turns));
}

/** Which way the item in hand would face on the tile under the mouse. */
function facing(): Facing {
  if (turned !== null) return turned;
  if (tool === 'chair') return (hover && towardsTable(siege, hover.tile)) ?? 0;
  // The first pigeons come from below.
  return tool === 'hose' ? 1 : 0;
}

/** Turns what is under the mouse, or else what is in hand. False if there is nothing to turn. */
function rotate(by: 1 | -1): boolean {
  if (phase !== 'running') return false;
  untouched = 0;
  const b = hover && siege.buildings[hover.tile];
  if (b && SPECS[b.kind].turns) {
    turn(siege, hover!.tile, by);
    speaker.play('turn');
    return true;
  }
  if (isAction(tool) || !SPECS[tool].turns) return false;
  turned = ((facing() + by + 4) % 4) as Facing;
  return true;
}

/** Where on the canvas. */
function onCanvas(event: PointerEvent): { x: number; y: number } {
  const box = canvas.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}

function point(at: { x: number; y: number }): typeof hover {
  const { cols, rows } = siege.level;
  // A finger may leave the canvas while it is down.
  if (at.x < 0 || at.y < 0 || at.x >= canvas.width / dots || at.y >= canvas.height / dots) return null;
  const { left, top } = frame(siege.level);
  const x = (at.x / view.scale + view.x - left) / TILE;
  const y = (at.y / view.scale + view.y - top) / TILE;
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
  const { tile } = hover;
  const problem =
    tool === 'scrub' ? scrub(siege, tile)
    : tool === 'sell' ? sell(siege, tile)
    : tool === 'turn' ? turn(siege, tile)
    : tool === 'disinfect' ? disinfect(siege, tile)
    : place(siege, tool, tile, facing());
  if (!dragging || !problem) speaker.play(problem ? 'refuse' : tool === 'scrub' || tool === 'sell' || tool === 'turn' ? tool : tool === 'disinfect' ? 'clean' : 'build');
  // The next chair finds its table by itself again. A hose keeps its direction.
  if (tool === 'chair' && !problem) turned = null;
  if (dragging) return;
  message = problem ?? '';
  messageAge = 0;
}

/** These do not wait until the finger is lifted. */
const atOnce = (): boolean => tool === 'clap' || tool === 'planter' || tool === 'scrub';

const fingers = new Fingers({
  aim(at) {
    const previous = hover?.tile;
    hover = point(at);
    finger = { ...at, since: finger?.since ?? performance.now() };
    if (acted && tool !== 'clap' && hover?.tile !== previous) use(true);
  },
  hold() {
    if (!atOnce() || !hover || phase !== 'running') return;
    if (tool !== 'clap') {
      acted = true;
      if (tool === 'scrub' || !siege.buildings[hover.tile]) use(false);
      return;
    }
    acted = !paused && siege.tick >= siege.clapReady;
    use(false);
    if (acted && resume) pick(resume);
  },
  drop(at) {
    hover = point(at);
    // Touching what is there explains it instead of complaining that there is no room.
    if (!acted && hover && (isAction(tool) || !siege.buildings[hover.tile])) {
      const clapped = tool === 'clap' && !paused && siege.tick >= siege.clapReady;
      use(false);
      if (clapped && resume) pick(resume);
    }
    if (isAction(tool) || !hover || !siege.buildings[hover.tile]) hover = null;
    finger = null;
    acted = false;
    untouched = 0;
  },
  cancel() {
    hover = null;
    finger = null;
    acted = false;
  },
  pinch(factor, from, to) {
    if (phase !== 'zoom') view = pinch(view, factor, from, to, picture, screenSize());
  },
});
const screenSize = () => ({ width: canvas.width / dots, height: canvas.height / dots });

for (const type of ['pointerup', 'pointercancel'] as const) {
  canvas.addEventListener(type, (event) => {
    if (event.pointerType === 'mouse') return;
    if (type === 'pointerup') fingers.lift(event.pointerId, onCanvas(event));
    else fingers.forget();
  });
}
find('message').addEventListener('click', () => document.body.classList.toggle('explained'));
find('info').addEventListener('click', () => document.body.classList.remove('explained'));
// Safari zooms the whole page otherwise.
document.addEventListener('gesturestart', (event) => event.preventDefault());

for (const type of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(type, () => speaker.wake(), true);
canvas.addEventListener('pointerdown', (event) => {
  if (phase === 'zoom') {
    zoomed = ZOOM_SECONDS;
    return;
  }
  document.body.classList.remove('explained');
  if (event.pointerType !== 'mouse') {
    fingers.press(event.pointerId, onCanvas(event), performance.now() / 1000);
    return;
  }
  hover = point(onCanvas(event));
  if (event.button === 0) use(false);
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse') {
    fingers.move(event.pointerId, onCanvas(event));
    return;
  }
  const previous = hover?.tile;
  hover = point(onCanvas(event));
  if (event.buttons === 1 && hover?.tile !== previous) use(true);
});
canvas.addEventListener('pointerleave', (event) => {
  if (event.pointerType === 'mouse') hover = null;
});
canvas.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  // Holding a finger down counts as a right-click.
  if (!touch.matches) pick('clap');
});
canvas.addEventListener('wheel', (event) => {
  if (rotate(event.deltaY > 0 ? 1 : -1)) event.preventDefault();
}, { passive: false });
window.addEventListener('keydown', (event) => {
  // Leaves the browser's own shortcuts alone, such as reloading.
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === 'Escape') {
    if (!menu.open) showMenu();
    else if (phase === 'running') menu.hide();
    return;
  }
  if (menu.open) return;
  if (event.code === 'Space') {
    if (phase !== 'running') return;
    event.preventDefault();
    if (!event.repeat) togglePause();
    return;
  }
  const key = event.key.toUpperCase();
  if (siege.offer && '123'.includes(key)) {
    accept(Number(key) - 1);
    return;
  }
  if (siege.offer && key === 'O') {
    others();
    return;
  }
  if (key === 'R' && rotate(1)) return;
  if (key === 'F') {
    if (!event.repeat) faster();
    return;
  }
  if (key === 'V') {
    if (!event.repeat) fullScreen();
    return;
  }
  if (key === 'M') {
    if (!event.repeat) toggleSound();
    return;
  }
  const chosen = siege.level.items.find((id) => keyOf(id) === key) ?? actions().find((id) => ACTIONS[id].key === key);
  if (chosen) pick(chosen);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !paused && !menu.open) togglePause();
});

/**
 * Fills the window. On a wide one the picture takes the full height and everything
 * else goes beside it, on others it goes below.
 */
function resize(): void {
  const middle = find('middle');
  const [wide, high] = [window.innerWidth, window.innerHeight];
  dots = window.devicePixelRatio || 1;
  const { classList } = document.body;
  if (phone !== isPhone() || phone !== classList.contains('phone')) {
    phone = isPhone();
    classList.toggle('phone', phone);
    controls();
  }
  const sideways = phone && wide > high;
  classList.toggle('sideways', sideways);
  const beside = !phone && wide >= 1000 && wide > high * 1.35;
  classList.toggle('beside', beside);
  // At 940 the longest panels just fit. Their icons grow in whole pixels of the screen.
  // Sharper than this is not visible on a phone, but takes time.
  if (phone) dots = Math.min(2, dots);
  const panels = beside ? Math.max(0.78, Math.min(high / 940, wide / 1800)) : 1;
  document.body.style.setProperty('--panels', String(panels));
  for (const [name, size] of [['--icon', phone ? 1.5 : 2], ['--coin', phone ? 2 : 3]] as const) {
    document.body.style.setProperty(name, `${Math.max(1, Math.round(size * panels * dots)) / (panels * dots)}px`);
  }
  if (phone) {
    // What the picture does not need, the buttons get.
    const side = Math.max(236, Math.min(340, wide - 20 - ((high - 10) * picture.width) / picture.height));
    document.body.style.setProperty('--side', `${side}px`);
    const { clientWidth, clientHeight } = find('stage');
    show(clientWidth, clientHeight);
    return;
  }
  const room = high - middle.getBoundingClientRect().top - window.scrollY - 10;
  const scale = beside
    ? Math.min((wide - 34 - PANEL * panels) / picture.width, room / picture.height)
    : Math.min(3, (document.documentElement.clientWidth - 24) / picture.width, Math.max(640, high - 390) / picture.height);
  show(picture.width * scale, picture.height * scale);
}

/** Sets the size of the canvas in points of the screen. Only a new size or a new picture ends a zoom. */
function show(width: number, height: number): void {
  const [across, down] = [Math.round(width * dots), Math.round(height * dots)];
  if (canvas.width === across && canvas.height === down && view.scale) return;
  canvas.width = across;
  canvas.height = down;
  canvas.style.width = `${canvas.width / dots}px`;
  canvas.style.height = `${canvas.height / dots}px`;
  view = fit(picture, screenSize());
}

/**
 * Brings the picture to the size of the screen. Whole steps first, then smoothly down
 * to what fits, so that all pixels look equally large at any size.
 */
function enlarge(): void {
  const [large, screen] = [enlarged.getContext('2d')!, canvas.getContext('2d')!];
  const { width, height } = screenSize();
  const fine = view.scale * dots;
  const whole = Math.ceil(fine - 0.001);
  // Only the dots that are on the screen.
  const [x, y] = [Math.max(0, Math.floor(view.x)), Math.max(0, Math.floor(view.y))];
  const across = Math.min(picture.width, Math.ceil(view.x + width / view.scale)) - x;
  const down = Math.min(picture.height, Math.ceil(view.y + height / view.scale)) - y;
  if (enlarged.width !== across * whole || enlarged.height !== down * whole) {
    enlarged.width = across * whole;
    enlarged.height = down * whole;
  }
  large.imageSmoothingEnabled = false;
  large.drawImage(picture, x, y, across, down, 0, 0, enlarged.width, enlarged.height);
  screen.imageSmoothingQuality = 'high';
  if (!phone && across === picture.width && down === picture.height) {
    screen.drawImage(enlarged, 0, 0, canvas.width, canvas.height);
    return;
  }
  screen.fillStyle = '#1c1730';
  screen.fillRect(0, 0, canvas.width, canvas.height);
  screen.drawImage(enlarged, (x - view.x) * fine, (y - view.y) * fine, across * fine, down * fine);
}

/** Width of the magnifying glass in points of the screen, and points per dot in it. */
const LOUPE = { size: 112, scale: 3 };

/** Shows beside a resting finger what is under it. */
function magnify(): void {
  const el = find<HTMLCanvasElement>('loupe');
  const shown = finger && hover && phase === 'running' && tool !== 'clap' && view.scale < LOUPE.scale * 0.8 && performance.now() - finger.since > 130;
  el.hidden = !shown;
  if (!shown || !finger) return;
  const { size, scale } = LOUPE;
  if (el.width !== size * 2) el.width = el.height = size * 2;
  const { width } = screenSize();
  const above = finger.y > size + 40;
  const x = above ? finger.x : finger.x + (finger.x > width / 2 ? -1 : 1) * (size / 2 + 50);
  el.style.left = `${Math.max(0, Math.min(width - size, x - size / 2))}px`;
  el.style.top = `${above ? finger.y - size - 36 : Math.max(0, finger.y - size / 2)}px`;
  const glass = el.getContext('2d')!;
  glass.imageSmoothingEnabled = false;
  glass.fillStyle = '#1c1730';
  glass.fillRect(0, 0, el.width, el.height);
  const seen = size / scale;
  glass.drawImage(picture, finger.x / view.scale + view.x - seen / 2, finger.y / view.scale + view.y - seen / 2, seen, seen, 0, 0, el.width, el.height);
}

function fullScreen(): void {
  // Some browsers refuse. Then the window simply stays as it is.
  if (document.fullscreenElement) void document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
document.addEventListener('fullscreenchange', controls);
window.addEventListener('resize', resize);
// It gets its final height only once it is filled.
const sizes = new ResizeObserver(resize);
sizes.observe(document.querySelector('header')!);
sizes.observe(find('stage'));

function loop(time: number): void {
  const elapsed = Math.min(0.1, (time - lastTime) / 1000);
  lastTime = time;
  if (menu.open) {
    menu.draw(elapsed, time / 1000);
    requestAnimationFrame(loop);
    return;
  }
  fingers.wait(time / 1000);
  untouched += elapsed;
  // What was touched last stays marked for a while, so that it can be turned.
  if (touch.matches && !finger && untouched > EXPLAINED) hover = null;
  messageAge += elapsed;
  if (messageAge > 3) message = '';
  if (phase === 'zoom') {
    zoomed += elapsed;
    if (zoomed >= ZOOM_SECONDS) letter();
  }
  if (phase === 'running' && !paused && !siege.offer) {
    debt += elapsed * speed;
    const next = nextFlock(siege);
    while (debt >= 1 / TPS) {
      debt -= 1 / TPS;
      step(siege);
      if (siege.offer) {
        debt = 0;
        offer();
        break;
      }
    }
    if (nextFlock(siege) !== next) speaker.play('flock');
    for (const effect of siege.effects) if (effect.type === 'say') say(effect.occasion, effect.home);
    if (Math.random() < cooing(siege.pigeons.length) * elapsed) speaker.play('coo');
    for (const effect of siege.effects) {
      const sound = soundOf(effect);
      if (sound) speaker.play(sound);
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
    drawZoom(ctx, siege.level, before, zoomCamera(zoomed / ZOOM_SECONDS, picture.width, picture.height, TILE, core));
  } else {
    const next = nextFlock(siege);
    const age = next ? seconds(siege) - (next.at - WARNING) : -1;
    const warning = phase === 'running' && next && age >= 0 ? { sides: next.sides, age } : null;
    draw(ctx, { siege, effects, hover: phase === 'running' ? hover : null, tool, facing: facing(), warning, time: time / 1000, before });
  }
  enlarge();
  magnify();
  status();
  bubble(paused ? 0 : elapsed);
  requestAnimationFrame(loop);
}

function coin(): HTMLCanvasElement {
  const small = document.createElement('canvas');
  small.width = 9;
  small.height = 9;
  small.getContext('2d')!.drawImage(icon('coin'), -5, -6);
  return small;
}

function leave(elapsed: number): void {
  siege.tick++;
  for (const p of siege.pigeons) {
    p.fleeing = true;
    p.x += (p.left ? -4 : 4) * elapsed;
    p.y -= 7 * elapsed;
  }
}

find('purse').prepend(coin());
open(openLevels(progress).at(-1)!);
showMenu();
requestAnimationFrame(loop);
