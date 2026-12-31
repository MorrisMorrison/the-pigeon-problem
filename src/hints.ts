import { feeling } from './moods';
import { closedOff, isFull, nextFlock, seconds, type Siege } from './sim';

/** One line of help at the moment it matters, mostly in the first level. */
export function hint(s: Siege): string {
  if (closedOff(s).length && s.buildings.some((b) => b?.kind === 'planter')) return 'Planters leave no way in, so pigeons fly over them, out of reach, and land angry. Open a gap.';
  const annoyed = s.buildings.some((b) => b?.seated && feeling(b.joy) === 'annoyed');
  if (s.level.id === 2 && annoyed) return 'A guest is annoyed and pays half. Planters keep pigeons and noise out of sight.';
  const count = (...kinds: string[]): number => s.buildings.filter((b) => b && kinds.includes(b.kind)).length;
  if (s.level.cars && count('cafe') === 0) return 'Guests pay. Open a café in a quiet place.';
  if (s.level.cars && count('lot') === 0) return 'Your cafés have empty seats. A parking lot brings three guests by car.';
  if (s.buildings.some((b) => b?.kind === 'bin' && !b.overrun && isFull(b))) return 'A bin is full and attracts pigeons. Scrub it to empty it, that is free.';
  if (s.level.id !== 1) return '';
  if (count('chair') === 0) return 'Guests pay. Pick the chair and put one on the balcony.';
  if (s.claps === 0 && s.pigeons.length > 0) return 'A pigeon. Press C or right-click to get ready, then click next to it to clap.';
  if (s.buildings.some((b) => b?.overrun)) return 'Something is overrun and attracts more pigeons. Pick Scrub and click it.';
  if (annoyed) return 'A guest is annoyed and pays half. Pigeons and noisy defences belong further away from the chairs.';
  if (count('table') === 0) return 'Put a table next to the chair. Guests who face a table pay double.';
  if (s.scrubs === 0 && s.dirt.reduce((sum, d) => sum + d, 0) > 12) return 'Pigeons on droppings are faster and harder to scare. Pick Scrub and drag it over the ground. That is free.';
  const next = nextFlock(s);
  const defences = count('sprinkler', 'owl', 'hose', 'strips');
  if (defences === 0 && next && next.at - seconds(s) < 40) return 'A whole flock is coming from below. A sprinkler would help.';
  if (defences < 4 && next === s.flocks.at(-1)) return 'The last flock is the largest, and the level ends with it. Have at least four defences by then.';
  return '';
}
