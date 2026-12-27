import { SPECS, TPS, type Buildable } from '../src/data';
import { isWall, type Level } from '../src/levels';
import { clap, newSiege, nextFlock, place, scrub, scrubCost, seconds, step, type Siege } from '../src/sim';

export interface Style {
  /** Share of all spending that goes into furniture. */
  furniture: number;
  claps: boolean;
  /** False: never builds anything. */
  builds?: boolean;
}

const DIR = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] } as const;

/** Acts twice a second, like an attentive but unimaginative person. Returns the finished game. */
export function play(level: Level, seed: number, style: Style, until = Infinity): Siege {
  const s = newSiege(level, seed);
  const dx = (t: number): number => (t % level.cols) - level.centre[0];
  const dy = (t: number): number => Math.floor(t / level.cols) - level.centre[1];
  const far = (t: number): number => Math.hypot(dx(t), dy(t));
  const byDistance = s.buildings.map((_, i) => i).sort((a, b) => far(a) - far(b));
  const defences = (['sprinkler', 'sprinkler', 'owl', 'radio'] as Buildable[]).filter((k) => level.items.includes(k));
  const best: Buildable = level.items.includes('table') ? 'table' : 'chair';
  let spentNice = 0;
  let spentAll = 0;
  let wish = 0;
  while (s.outcome === 'playing' && seconds(s) < until) {
    if (s.tick % (TPS / 2) === 0) {
      if (style.claps) {
        const close = s.pigeons.filter((p) => p.soiling && !p.fleeing);
        if (close.length) clap(s, close[0].x, close[0].y);
      }
      const dirty = s.buildings.findIndex(
        (b, i) => b && i !== s.core && b.kind !== 'planter' && b.hp < SPECS[b.kind].hp * 0.35 && s.money >= scrubCost(b),
      );
      if (dirty >= 0) scrub(s, dirty);
      const nice = spentNice < style.furniture * (spentAll + 1);
      const kind = nice ? best : defences[wish % defences.length];
      if (style.builds !== false && s.money >= SPECS[kind].cost) {
        const side = nextFlock(s)?.sides[0];
        const [sx, sy] = side ? DIR[side] : [0, 0];
        const facing = (t: number): boolean => wish % 2 === 0 || dx(t) * sx + dy(t) * sy > 0.7 * far(t);
        const spot = byDistance.find((t) => !s.buildings[t] && !isWall(level, t) && (nice || (far(t) >= 2.2 && facing(t))));
        if (spot !== undefined) {
          place(s, kind, spot);
          spentAll += SPECS[kind].cost;
          if (nice) spentNice += SPECS[kind].cost;
          else wish++;
        }
      }
    }
    step(s);
    s.effects.length = 0;
  }
  return s;
}
