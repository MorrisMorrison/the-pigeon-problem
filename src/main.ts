import './style.css';
import { distance, pigeonCount } from './board';
import { COLS, ITEMS, ROWS, TICKS_PER_SECOND, type ItemKind } from './data';
import { act, finishWave, newGame, scrubPrice, startWave, type Action, type GameState, type Report } from './game';
import { BOARD_X, BOARD_Y, frameAt, SCENE_H, SCENE_W, TILE, type Frame } from './playback';
import { drawScene } from './render';
import { reportLines } from './report';
import type { WaveResult } from './sim';

type Tool = ItemKind | 'move' | 'sell' | 'scrub';

const find = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = find<HTMLCanvasElement>('scene');
const ctx = canvas.getContext('2d')!;

let state: GameState = newGame(Date.now());
let tool: Tool = 'chair';
let carrying: number | null = null;
let hover: number | null = null;
let message = 'Pick something below, then click a tile. Everything nice attracts pigeons.';
let report: Report | null = null;
let wave: { result: WaveResult; tick: number; paused: boolean; speed: 1 | 2 } | null = null;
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

function toolButton(id: Tool, label: string, detail: string): HTMLButtonElement {
  const el = button(label, detail, () => {
    tool = id;
    carrying = null;
    refresh();
  });
  el.setAttribute('aria-pressed', String(tool === id));
  el.disabled = wave !== null;
  return el;
}

/** Rebuilds everything except the canvas. Called after each change, not each frame. */
function refresh(): void {
  find('stats').textContent = `Day ${state.round} · Money ${state.money} · Next wave: ${pigeonCount(state.tiles)} pigeons`;
  find('message').textContent = wave ? 'Dusk. They are here.' : message;

  const scrub = state.freeScrubs > 0 ? `${state.freeScrubs} free today` : `${scrubPrice(state)} per tile`;
  find('tools').replaceChildren(
    ...(Object.keys(ITEMS) as ItemKind[]).map((kind) =>
      toolButton(kind, `${ITEMS[kind].name} · ${ITEMS[kind].cost}`, ITEMS[kind].hint),
    ),
    toolButton('scrub', 'Scrub', scrub),
    toolButton('move', 'Move', 'Free'),
    toolButton('sell', 'Sell', 'Half the price back'),
  );

  if (wave) {
    const current = wave;
    find('wave').replaceChildren(
      button(current.paused ? 'Continue' : 'Pause', '', () => {
        current.paused = !current.paused;
        refresh();
      }),
      button(current.speed === 1 ? 'Double speed' : 'Normal speed', '', () => {
        current.speed = current.speed === 1 ? 2 : 1;
        refresh();
      }),
    );
  } else {
    const start = button('Let dusk fall', '', beginWave);
    start.className = 'start';
    find('wave').replaceChildren(start);
  }

  const lines = report && !wave ? reportLines(report) : [];
  find('report').replaceChildren(
    ...lines.map((line, i) => {
      const el = document.createElement(i === 0 ? 'h2' : 'p');
      el.textContent = line;
      return el;
    }),
  );
}

function beginWave(): void {
  wave = { result: startWave(state), tick: 0, paused: false, speed: 1 };
  carrying = null;
  refresh();
}

function endWave(result: WaveResult): void {
  ({ state, report } = finishWave(state, result));
  wave = null;
  message = report.dirtyTiles > 0 ? 'Morning. There is something to clean up.' : 'Morning. Nothing to clean up.';
  refresh();
}

function clickTile(tile: number): void {
  if (wave) return;
  let action: Action;
  if (tool === 'move') {
    if (carrying === null) {
      if (state.tiles[tile].item) {
        carrying = tile;
        message = 'Now click where it should go.';
      } else {
        message = 'There is nothing to move.';
      }
      refresh();
      return;
    }
    if (carrying === tile) {
      carrying = null;
      message = 'Left where it was.';
      refresh();
      return;
    }
    action = { type: 'move', from: carrying, to: tile };
  } else if (tool === 'sell' || tool === 'scrub') {
    action = { type: tool, tile };
  } else {
    action = { type: 'buy', kind: tool, tile };
  }
  const result = act(state, action);
  if (result.ok) {
    state = result.state;
    carrying = null;
    message = '';
  } else {
    message = result.reason;
  }
  refresh();
}

function tileAt(event: MouseEvent): number | null {
  const box = canvas.getBoundingClientRect();
  const col = Math.floor((((event.clientX - box.left) / box.width) * SCENE_W - BOARD_X) / TILE);
  const row = Math.floor((((event.clientY - box.top) / box.height) * SCENE_H - BOARD_Y) / TILE);
  return col >= 0 && col < COLS && row >= 0 && row < ROWS ? row * COLS + col : null;
}

/** Range of the deterrent being placed, moved or pointed at. */
function highlighted(): number[] {
  if (wave || hover === null) return [];
  const pointed = state.tiles[hover].item?.kind;
  const moved = carrying === null ? undefined : state.tiles[carrying].item?.kind;
  const kind = moved ?? pointed ?? (tool in ITEMS ? (tool as ItemKind) : undefined);
  if (!kind || ITEMS[kind].scare === 0) return [];
  const centre = hover;
  return state.tiles.map((_, i) => i).filter((i) => distance(i, centre) <= ITEMS[kind].radius);
}

/** Largest whole-number scale that fits, so the pixels stay sharp. */
function resize(): void {
  const room = find('scene').parentElement!.clientWidth - 24;
  const scale = Math.max(2, Math.min(4, Math.floor(room / SCENE_W)));
  canvas.style.width = `${SCENE_W * scale}px`;
  canvas.style.height = `${SCENE_H * scale}px`;
}

function loop(time: number): void {
  const elapsed = Math.min(0.1, (time - lastTime) / 1000);
  lastTime = time;
  if (wave && !wave.paused) {
    wave.tick += elapsed * TICKS_PER_SECOND * wave.speed;
    if (wave.tick >= wave.result.duration) endWave(wave.result);
  }
  const dirty = state.tiles.map((t) => t.dirty);
  const frame: Frame = wave
    ? frameAt(wave.result, dirty, wave.tick)
    : { dirty, pigeons: [], landed: 0, scared: 0 };
  drawScene(ctx, {
    tiles: state.tiles,
    dirty: frame.dirty,
    dusk: wave !== null,
    pigeons: frame.pigeons,
    tick: wave?.tick ?? 0,
    highlight: highlighted(),
    cursor: wave ? null : (carrying ?? hover),
  });
  requestAnimationFrame(loop);
}

canvas.addEventListener('click', (event) => {
  const tile = tileAt(event);
  if (tile !== null) clickTile(tile);
});
canvas.addEventListener('mousemove', (event) => {
  hover = tileAt(event);
});
canvas.addEventListener('mouseleave', () => {
  hover = null;
});
window.addEventListener('resize', resize);

resize();
refresh();
requestAnimationFrame(loop);
