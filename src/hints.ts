import { nextFlock, seconds, type Siege } from './sim';

/** One line of help at the moment it matters. Only in the first level. */
export function hint(s: Siege): string {
  if (s.level.id !== 1) return '';
  const has = (kind: string): boolean => s.buildings.some((b) => b?.kind === kind);
  if (!has('chair')) return 'Chairs pay. Pick the chair and put one next to your breakfast.';
  if (s.claps === 0 && s.pigeons.length > 0) return 'A pigeon. Right-click to get ready, then click next to it to clap.';
  if (s.buildings.some((b) => b?.overrun)) return 'Something is overrun and attracts more pigeons. Pick Scrub and click it.';
  const next = nextFlock(s);
  if (!has('sprinkler') && next && next.at - seconds(s) < 40) return 'A whole flock is coming from below. A sprinkler would help.';
  const sprinklers = s.buildings.filter((b) => b?.kind === 'sprinkler').length;
  if (sprinklers < 3 && next === s.flocks.at(-1)) return 'The last flock is the largest. Have at least three sprinklers by then.';
  return '';
}
