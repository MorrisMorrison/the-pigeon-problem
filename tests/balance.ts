import { describe, expect, it } from 'vitest';
import type { Level } from '../src/levels';
import { seconds } from '../src/sim';
import { APART, greedy, play, playAs, type Person, type Style } from './player';

/** Enough where the answer is clear, and for everything that is close. */
const FEW = 12;
const MANY = 24;

export interface Expected {
  person: Person;
  /** Share for furniture of somebody who is careful with it. */
  careful: number;
  /** How far guests and defences are kept apart, if they are. */
  apart?: number;
  /**
   * How many games out of 100 are usually won, measured with 48 games each: by putting half the money
   * into furniture, by being careful with it, with random cards, and at the speed of a person.
   * After changing the balance on purpose, measure again and write the new shares here.
   */
  wins: { half: number; careful: number; cards: number; person: number };
  /** At most this share is won with only furniture or only defences. */
  oneSided: number;
  /** Seconds that somebody who does nothing has at least. */
  idle: number;
  /** Checks that run in this file. Files run at the same time, so long levels have several. */
  parts?: ('economy' | 'people' | 'mistakes')[];
}

interface Game { won: boolean; earned: number; seconds: number }
type Games = Game[];
const wins = (games: Games): number => games.filter(({ won }) => won).length;
const share = (games: Games): number => wins(games) / games.length;
const earned = (games: Games): number => games.reduce((sum, game) => sum + game.earned, 0) / games.length;

/** Checks a level with simulated players. Nothing is carried over from earlier levels. */
export function balance(level: Level, { person, careful, apart, wins: usual, oneSided, idle, parts = ['economy', 'people', 'mistakes'] }: Expected): void {
  // The same player with the same seed always plays the same game, so nobody has to play it twice.
  const played = new Map<string, Game>();
  const games = (style: Style, count = FEW): Games => Array.from({ length: count }, (_, i) => {
    const key = `${i} ${JSON.stringify({ ...style, apart: style.apart ?? APART })}`;
    const game = played.get(key) ?? summed(play(level, i + 1, style));
    played.set(key, game);
    return game;
  });
  const summed = (s: ReturnType<typeof play>): Game => ({ won: s.outcome === 'won', earned: s.earned, seconds: seconds(s) });
  const half: Style = { furniture: 0.5, claps: true, apart };

  /** Fails only if fewer games are won than bad luck explains: three standard deviations. */
  const wonAsUsual = (percent: number, find: (count: number) => Games): void => {
    const count = percent >= 95 ? FEW : MANY;
    const p = Math.min(0.97, percent / 100);
    const least = Math.floor(count * p - 3 * Math.sqrt(count * p * (1 - p)));
    const won = wins(find(count));
    expect(won, `won ${won} of ${count}, usually ${percent}%`).toBeGreaterThanOrEqual(least);
  };

  describe.runIf(parts.includes('economy'))(`${level.name}: economy`, { timeout: 400000 }, () => {
    it('is usually won by investing in furniture and defending it', () => {
      wonAsUsual(usual.half, (count) => games(half, count));
      wonAsUsual(usual.careful, (count) => games({ ...half, furniture: careful }, count));
    });

    it.runIf(level.id > 1)('pays off to keep guests and defences apart', () => {
      expect(earned(games({ ...half, apart: 4.5 }, MANY))).toBeGreaterThan(earned(games({ ...half, apart: APART }, MANY)));
    });

    // Nothing limits the number of guests, so pushing them must pay, and overdoing it must not.
    it.runIf(level.id > 1)('rewards pushing the economy, but not beyond what the defences can take', () => {
      expect(earned(games(half))).toBeGreaterThan(1.2 * earned(games({ ...half, furniture: 0.2 })));
      expect(share(games({ ...half, furniture: 0.8 }))).toBeLessThan(0.2);
    });

    it.runIf(level.items.includes('bin'))('makes cake, bins and happy hours worth it together, but cake without bins a risk', () => {
      const all = games({ ...half, extras: ['cake', 'bin', 'party'] });
      expect(earned(all)).toBeGreaterThan(1.05 * earned(games(half)));
      expect(share(all)).toBeGreaterThanOrEqual(0.4);
      if (level.id === 4) expect(earned(games({ ...half, extras: ['cake'] }))).toBeLessThan(earned(games(half)));
    });
  });

  describe.runIf(parts.includes('people'))(`${level.name}: people`, { timeout: 400000 }, () => {
    it('stays fair whatever cards somebody picks', () => {
      wonAsUsual(usual.cards, (count) => games({ ...half, cards: 'random' }, count));
    });

    it('can be won at the speed of a person', () => {
      wonAsUsual(usual.person, (count) => Array.from({ length: count }, (_, i) => summed(playAs(person, level, i + 1))));
    });
  });

  describe.runIf(parts.includes('mistakes'))(`${level.name}: mistakes`, { timeout: 400000 }, () => {
    it('does not reward clapping, filling every seat and only then thinking of defences', () => {
      const found = Array.from({ length: FEW }, (_, i) => greedy(level, i + 1));
      if (level.id > 1) expect(share(found.map(({ s }) => summed(s)))).toBeLessThan(0.3);
      // Two friends once covered the courtyard with two hundred.
      expect(Math.max(...found.map(({ defences }) => defences))).toBeLessThan(90);
    });

    it.runIf(level.cars)('leaves nobody rich who only claps and invites guests', () => {
      const found = Array.from({ length: FEW }, (_, i) => greedy(level, i + 1, false));
      // A friend once had 1282 to spare after 141 seconds.
      expect(Math.max(...found.map(({ hoard }) => hoard))).toBeLessThan(300);
      expect(wins(found.map(({ s }) => summed(s)))).toBe(0);
    });

    // Friends used to ignore all dirt and win.
    it.runIf(level.id > 1)('punishes never scrubbing, and planters without a way in', () => {
      const clean = games(half, MANY);
      const dirty = games({ ...half, dirty: true }, MANY);
      expect(share(games({ ...half, closed: true }))).toBeLessThanOrEqual(share(clean) - 0.25);
      // In the city, enough defences keep most dirt away, so there it only costs some money.
      if (level.id < 5) expect(share(dirty)).toBeLessThanOrEqual(share(clean) - 0.25);
      expect(earned(dirty)).toBeLessThan(earned(clean));
    });

    it('is never won by clapping alone', () => {
      expect(wins(games({ furniture: 0, claps: true, builds: false }))).toBe(0);
    });

    it('does not reward only furniture or only defences, except in the first level', () => {
      expect(share(games({ furniture: 2, claps: true }))).toBeLessThanOrEqual(oneSided);
      expect(share(games({ furniture: 0, claps: true }))).toBeLessThanOrEqual(oneSided);
    });

    it('gives a player who does nothing some time to understand', () => {
      for (const game of games({ furniture: 0, claps: false, builds: false })) expect(game.seconds).toBeGreaterThan(idle);
    });
  });
}
