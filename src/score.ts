import { satisfaction } from './moods';
import { cleanliness, type Siege } from './sim';

/** Points per pigeon, per coin earned, for a spotless place, for guests in the best of moods, and for each time something is overrun. */
export const POINTS = { pigeon: 5, money: 1, clean: 1000, joy: 1000, overrun: -50 };

export interface Line {
  label: string;
  value: string;
  /** Left out if it is only there to be admired. */
  points?: number;
}

/** What happened in a level, one line per number. */
export function summary(s: Siege): Line[] {
  const clean = Math.floor(cleanliness(s) * 100) / 100;
  const joy = Math.floor(satisfaction(s) * 100) / 100;
  return [
    { label: 'Pigeons persuaded to leave', value: String(s.scared), points: s.scared * POINTS.pigeon },
    { label: 'Money earned', value: String(s.earned), points: s.earned * POINTS.money },
    { label: 'Kept clean', value: `${Math.round(clean * 100)}%`, points: Math.round(clean * POINTS.clean) },
    { label: 'Guests satisfied', value: `${Math.round(joy * 100)}%`, points: Math.round(joy * POINTS.joy) },
    // Adding 0 turns -0 into 0.
    { label: 'Times something was overrun', value: String(s.overruns), points: s.overruns * POINTS.overrun + 0 },
    { label: 'Guests served', value: String(s.served) },
    { label: 'Claps', value: String(s.claps) },
    { label: 'Things scrubbed', value: String(s.scrubs) },
    ...(s.wages || s.swept ? [{ label: 'Cleaned by the janitor', value: `${s.swept} for ${s.wages}` }] : []),
  ];
}

export const score = (s: Siege): number => Math.max(0, summary(s).reduce((sum, { points }) => sum + (points ?? 0), 0));
