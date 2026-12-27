import { CENTRE, COLS, SPECS, TILES, TPS, type Buildable } from '../src/siege/data';
import { clap, newSiege, nextFlock, place, scrub, scrubCost, seconds, step, type Siege } from '../src/siege/sim';

export interface Style {
  /** Share of all spending that goes into furniture. */
  furniture: number;
  claps: boolean;
  /** False: never builds anything. */
  builds?: boolean;
}

const dx = (t: number): number => (t % COLS) - (CENTRE % COLS);
const dy = (t: number): number => Math.floor(t / COLS) - Math.floor(CENTRE / COLS);
const far = (t: number): number => Math.hypot(dx(t), dy(t));
const byDistance = Array.from({ length: TILES }, (_, i) => i).sort((a, b) => far(a) - far(b));
const DIR = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] } as const;

/** Acts twice a second, like an attentive but unimaginative person. Returns the finished game. */
export function play(seed: number, style: Style, until = Infinity): Siege {
  const s = newSiege(seed);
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
        (b, i) => b && i !== CENTRE && b.kind !== 'planter' && b.hp < SPECS[b.kind].hp * 0.35 && s.money >= scrubCost(b.kind),
      );
      if (dirty >= 0) scrub(s, dirty);
      const nice = spentNice < style.furniture * (spentAll + 1);
      const poor = seconds(s) < 25;
      const defences: Buildable[] = ['sprinkler', 'sprinkler', 'owl', 'radio'];
      const kind: Buildable = nice ? (poor && s.money < 100 && spentNice === 0 ? 'chair' : 'table') : defences[wish % 4];
      if (style.builds !== false && s.money >= SPECS[kind].cost) {
        const side = nextFlock(s)?.sides[0];
        const [sx, sy] = side ? DIR[side] : [0, 0];
        const spot = nice
          ? byDistance.find((t) => !s.buildings[t])
          : byDistance.find((t) => !s.buildings[t] && far(t) >= 2.2 && (wish % 2 === 0 || dx(t) * sx + dy(t) * sy > 0.7 * far(t)));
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
