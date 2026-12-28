import type { Occasion } from './janitor';

/**
 * What the janitor says. To give a line a voice, put a recording into src/voices/
 * and name it like the occasion and the number of the line, counted from 1:
 * hired-1.mp3, sweep-3.ogg and so on. Lines without a recording are only shown.
 */
export const LINES: Record<Occasion, string[]> = {
  hired: ['I was told there would be a chair.', 'Fine. But I do not do ceilings.'],
  sweep: ['Again?', 'I cleaned this yesterday.', 'They do this on purpose.', 'Nobody look at me.', 'It is always this one.'],
  nest: ['That is a nest. That costs extra. It does not, but it should.', 'Eggs. Of course there are eggs.'],
  break: ['Ehne roochen.'],
  back: ['Right.', 'It did not clean itself, then.'],
  closet: ['My closet. My own closet.', 'This is personal now.'],
  flock: ['I hear wings. I hear overtime.', 'I am not paid enough for this one.'],
  won: ['Clean. Take a picture, it will not last.', 'I am going home.'],
  lost: ['I would like it noted that I warned you.', 'I am keeping the broom.'],
};

/** Occasions that come up all the time, and how likely he is to comment. */
const CHANCE: Partial<Record<Occasion, number>> = { sweep: 0.35, back: 0.6, flock: 0.6 };
/** Said every time, even if he has only just finished talking. */
const ALWAYS: Occasion[] = ['break', 'won', 'lost'];
/** Seconds of silence between two remarks. */
export const SILENCE = 9;

const files = import.meta.glob<string>('./voices/*.{mp3,ogg,wav,m4a}', { eager: true, query: '?inline', import: 'default' });
const recordings = new Map(Object.entries(files).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ''), url]));

export interface Remark {
  text: string;
  /** Address of the recording, if there is one. */
  voice?: string;
}

/** Picks a line, never the same one twice in a row if there are others. Null if he keeps it to himself. The last argument is there for tests. */
export class Mouth {
  private last = '';
  private quiet = -Infinity;

  say(occasion: Occasion, now: number, random: () => number = Math.random): Remark | null {
    if (!ALWAYS.includes(occasion) && (now < this.quiet || random() > (CHANCE[occasion] ?? 1))) return null;
    const all = LINES[occasion].map((text, i) => ({ text, id: `${occasion}-${i + 1}` }));
    const choice = all.length > 1 ? all.filter(({ id }) => id !== this.last) : all;
    const { text, id } = choice[Math.floor(random() * choice.length)];
    this.last = id;
    this.quiet = now + SILENCE;
    return { text, voice: recordings.get(id) };
  }
}
