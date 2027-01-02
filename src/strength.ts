import { SPECS, type Kind, type Spec } from './data';
import type { Siege } from './sim';

export type Strength = Pick<Spec, 'radius' | 'hit' | 'every' | 'noise'>;

/** How far something reaches with all cards counted in, in tiles. */
export const reachOf = (s: Siege, kind: Kind): number => SPECS[kind].radius + (s.mods.items[kind]?.radius ?? 0);

/** What something can do with all cards counted in. Ask this instead of the table, or a card only works here and there. */
export function strength(s: Siege, kind: Kind): Strength {
  const { hit, every, noise } = SPECS[kind];
  const more = s.mods.items[kind];
  return { radius: reachOf(s, kind), hit: hit * (more?.hit ?? 1) * s.mods.scare, every: every * (more?.every ?? 1), noise };
}
