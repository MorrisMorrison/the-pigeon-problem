import { pigeonCount, scareMap, tileAttraction, type Tile } from './board';
import {
  DROP_TICKS, EXIT_TICKS, FLIGHT_TICKS, PIGEON, SPAWN_TICKS, STAY_TICKS, WAVE_TICKS,
} from './data';
import { createRng, pickWeighted } from './rng';

export type WaveEvent =
  | { t: number; type: 'fly'; pigeon: number; tile: number; arrive: number }
  | { t: number; type: 'land'; pigeon: number; tile: number }
  | { t: number; type: 'drop'; pigeon: number; tile: number }
  | { t: number; type: 'flee'; pigeon: number; tile: number }
  | { t: number; type: 'leave'; pigeon: number; tile: number };

export interface WaveResult {
  events: WaveEvent[];
  /** Which tiles are dirty when the wave ends. */
  dirty: boolean[];
  pigeons: number;
  scared: number;
  /** Tick at which the last pigeon is out of sight. */
  duration: number;
}

interface Pigeon {
  id: number;
  state: 'waiting' | 'flying' | 'sitting' | 'gone';
  /** Tick of the next state change. */
  next: number;
  tile: number;
  landings: number;
}

export function simulateWave(tiles: Tile[], seed: number): WaveResult {
  const rng = createRng(seed);
  const scare = scareMap(tiles);
  const live = tiles.map((t) => ({ ...t }));
  const events: WaveEvent[] = [];
  let scared = 0;

  const flock: Pigeon[] = Array.from({ length: pigeonCount(tiles) }, (_, id) => ({
    id,
    state: 'waiting',
    next: Math.floor(rng() * SPAWN_TICKS),
    tile: -1,
    landings: 0,
  }));

  const chooseTile = (p: Pigeon): number => {
    const taken = new Set(
      flock.filter((o) => o.id !== p.id && (o.state === 'flying' || o.state === 'sitting')).map((o) => o.tile),
    );
    return pickWeighted(
      rng,
      live.map((t, i) => (taken.has(i) || i === p.tile ? 0 : tileAttraction(t) / (1 + scare[i]))),
    );
  };

  const takeOff = (p: Pigeon, t: number): void => {
    const from = p.tile;
    const target = p.landings < PIGEON.maxLandings ? chooseTile(p) : -1;
    if (target === -1) {
      if (from !== -1) events.push({ t, type: 'leave', pigeon: p.id, tile: from });
      p.state = 'gone';
      return;
    }
    p.tile = target;
    p.state = 'flying';
    p.next = t + FLIGHT_TICKS;
    events.push({ t, type: 'fly', pigeon: p.id, tile: target, arrive: p.next });
  };

  for (let t = 0; t < WAVE_TICKS; t++) {
    for (const p of flock) {
      if (p.state === 'sitting' && t === p.next - STAY_TICKS + DROP_TICKS) {
        live[p.tile].dirty = true;
        events.push({ t, type: 'drop', pigeon: p.id, tile: p.tile });
      }
      if (p.state === 'gone' || t !== p.next) continue;
      if (p.state !== 'flying') {
        takeOff(p, t);
      } else if (scare[p.tile] >= PIGEON.nerve) {
        scared++;
        p.state = 'gone';
        events.push({ t, type: 'flee', pigeon: p.id, tile: p.tile });
      } else {
        p.state = 'sitting';
        p.landings++;
        p.next = t + STAY_TICKS;
        events.push({ t, type: 'land', pigeon: p.id, tile: p.tile });
      }
    }
  }
  for (const p of flock) {
    if (p.state === 'gone') continue;
    events.push({ t: WAVE_TICKS, type: 'leave', pigeon: p.id, tile: p.tile });
  }

  const lastTick = events.length ? events[events.length - 1].t : 0;
  return {
    events,
    dirty: live.map((t) => t.dirty),
    pigeons: flock.length,
    scared,
    duration: lastTick + EXIT_TICKS,
  };
}
