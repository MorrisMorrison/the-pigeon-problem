import { ANNOYED, BOTHER, FAME, HAPPY, MOOD, SULK, TPS } from './data';
import { isWall } from './levels';
import type { Siege } from './sim';
import { reachOf } from './strength';

/** What spoils a visit the most right now. */
export type Bother = 'pigeons' | 'noise' | 'dirt';

/** Whether a parasol hides what is on this tile from gulls. */
export function shaded(s: Siege, tile: number): boolean {
  const { cols } = s.level;
  return s.buildings.some((b, t) => b?.kind === 'parasol' && !b.overrun && Math.hypot((t % cols) - (tile % cols), Math.floor(t / cols) - Math.floor(tile / cols)) <= reachOf(s, 'parasol'));
}

/** A visit is judged this many times per second. */
const EVERY = TPS / 4;

export type Feeling = 'happy' | 'content' | 'annoyed';
export const feeling = (joy: number): Feeling => (joy >= HAPPY.from ? 'happy' : joy < ANNOYED.below ? 'annoyed' : 'content');
/** What a guest in this mood pays, compared with the usual. */
export const generosity = (joy: number): number => ({ happy: HAPPY.pays, content: 1, annoyed: ANNOYED.pays })[feeling(joy)];

/** Whether a wall or a planter stands between two points. What is on their own tiles does not count. */
export function sheltered(s: Siege, x0: number, y0: number, x1: number, y1: number): boolean {
  const { cols, rows } = s.level;
  // Pigeons may still be outside the field.
  const tile = (x: number, y: number): number => (x < 0 || y < 0 || x >= cols || y >= rows ? -1 : Math.floor(y) * cols + Math.floor(x));
  const ends = [tile(x0, y0), tile(x1, y1)];
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 5);
  for (let i = 1; i < steps; i++) {
    const t = tile(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps);
    if (t >= 0 && !ends.includes(t) && (isWall(s.level, t) || s.buildings[t]?.kind === 'planter')) return true;
  }
  return false;
}

/** Something loud happened. Guests nearby hear it when they are asked next. */
export function noise(s: Siege, x: number, y: number, loud: number): void {
  if (loud > 0) s.noises.push({ x, y, loud });
}

/** Lets every seated guest feel what goes on around them. Who has had enough leaves, and word gets around for a while. */
export function feel(s: Siege): void {
  if (s.tick % EVERY !== 0) return;
  const { cols } = s.level;
  const noises = s.noises.splice(0);
  const dirty = s.buildings.flatMap((b, t) => (b && (b.overrun || b.glows) ? [{ x: (t % cols) + 0.5, y: Math.floor(t / cols) + 0.5 }] : []));
  const splats = Array.from(s.dirt).flatMap((n, t) => Array<{ x: number; y: number }>(n).fill({ x: (t % cols) + 0.5, y: Math.floor(t / cols) + 0.5 }));
  s.buildings.forEach((b, t) => {
    if (b?.kind !== 'chair' && b?.kind !== 'cafe') return;
    b.sulk = Math.max(0, b.sulk - EVERY);
    if (!b.seated) return;
    const [x, y] = [(t % cols) + 0.5, Math.floor(t / cols) + 0.5];
    const near = <T extends { x: number; y: number }>(things: T[], reach: number, most = Infinity): T[] => {
      const found: T[] = [];
      for (const it of things) {
        if (found.length >= most) break;
        if (Math.hypot(it.x - x, it.y - y) <= reach && !sheltered(s, it.x, it.y, x, y)) found.push(it);
      }
      return found;
    };
    const share = EVERY / TPS;
    const loss: Record<Bother, number> = {
      pigeons: near(s.pigeons.filter((p) => !p.fleeing), BOTHER.reach, BOTHER.mostPigeons).length * BOTHER.pigeon * share,
      dirt: near(dirty, BOTHER.reach, BOTHER.mostDirt).length * BOTHER.dirt * share + near(splats, BOTHER.reach, BOTHER.mostSplats).length * BOTHER.splat * share,
      noise: near(noises, BOTHER.noiseReach).reduce((sum, { loud }) => sum + loud, 0),
    };
    const worst = (Object.keys(loss) as Bother[]).sort((p, q) => loss[q] - loss[p])[0];
    b.bother = loss[worst] > 0 ? worst : null;
    b.joy = Math.min(1, b.joy + MOOD.recovers * share - loss.pigeons - loss.dirt - loss.noise);
    if (b.joy > 0) return;
    b.joy = 0;
    b.sulk = SULK * TPS;
    s.fame = Math.max(0, s.fame - FAME.anger);
  });
}

/** Seconds until the next guest comes, if there is a free seat. */
export const patience = (s: Siege): number => FAME.waits[1] + (FAME.waits[0] - FAME.waits[1]) * s.fame;

/** A guest pays, and tells others how it was. */
export function recommend(s: Siege, joy: number): void {
  s.joys += joy;
  s.visits++;
  s.fame += (joy - s.fame) * FAME.payment;
}

/** Average mood over all payments so far, from 0 to 1. */
export const satisfaction = (s: Siege): number => (s.visits ? s.joys / s.visits : 0);
