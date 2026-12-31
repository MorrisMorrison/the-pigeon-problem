import { describe, expect, it } from 'vitest';
import type { Level } from '../src/levels';
import { seconds } from '../src/sim';
import { greedy, play, playAs, type Person, type Style } from './player';

const GAMES = 12;

/**
 * Checks how many of 12 games simulated players win. The first level forgives a
 * beginner everything except doing nothing. Later ones expect an ordinary
 * person who balances. Nothing is carried over from earlier levels.
 * Each level has its own test file, so that they run at the same time.
 */
export function balance(level: Level, { person, people, oneSided, idle, furniture = 0.65, apart, part }: { person: Person; people: number; oneSided: number; idle: number; furniture?: number; apart?: number; part?: 'investing' | 'rest' }): void {
  const games = (style: Style) => Array.from({ length: GAMES }, (_, i) => play(level, i + 1, style));
  const wins = (style: Style): number => games(style).filter((s) => s.outcome === 'won').length;

  describe(level.name, { timeout: 240000 }, () => {
    if (part !== 'rest') it('is usually won by investing in furniture and defending it', () => {
      expect(wins({ furniture: 0.5, claps: true, apart })).toBeGreaterThanOrEqual(9);
      expect(wins({ furniture, claps: true, apart })).toBeGreaterThanOrEqual(7);
    });

    if (part === 'investing') return;

    it('pays off to keep guests and defences apart', () => {
      const earned = (apart: number): number =>
        [1, 2, 3, 4].reduce((sum, seed) => sum + play(level, seed, { furniture: 0.5, claps: true, apart }).earned, 0);
      expect(earned(4.5)).toBeGreaterThan(earned(2.2));
    });

    it('does not reward clapping, filling every seat and only then thinking of defences', () => {
      const found = Array.from({ length: GAMES }, (_, i) => greedy(level, i + 1));
      expect(found.filter(({ s }) => s.outcome === 'won').length).toBeLessThanOrEqual(level.id === 1 ? GAMES : 6);
      // Two friends once covered the courtyard with two hundred.
      expect(Math.max(...found.map(({ defences }) => defences))).toBeLessThan(90);
    });

    it.runIf(level.cars)('leaves nobody rich who only claps and invites guests', () => {
      const found = Array.from({ length: GAMES }, (_, i) => greedy(level, i + 1, false));
      // A friend once had 1282 to spare after 141 seconds.
      expect(Math.max(...found.map(({ hoard }) => hoard))).toBeLessThan(300);
      expect(found.filter(({ s }) => s.outcome === 'won')).toHaveLength(0);
    });

    // Nothing limits the number of guests, so pushing them must pay, and overdoing it must not.
    it.runIf(level.id > 1)('rewards pushing the economy, but not beyond what the defences can take', () => {
      const pushed = (furniture: number) => games({ furniture, claps: true, apart });
      const earned = (found: ReturnType<typeof pushed>): number => found.reduce((sum, s) => sum + s.earned, 0);
      expect(earned(pushed(0.5))).toBeGreaterThan(1.2 * earned(pushed(0.2)));
      expect(pushed(0.8).filter((s) => s.outcome === 'won').length).toBeLessThanOrEqual(2);
    });

    it.runIf(level.items.includes('bin'))('makes cake, bins and happy hours worth it together, but cake without bins a risk', () => {
      const found = (extras: Style['extras']) => games({ furniture: 0.5, claps: true, apart, extras });
      const earned = (extras: Style['extras']): number => found(extras).reduce((sum, s) => sum + s.earned, 0);
      const plain = earned(undefined);
      const all = found(['cake', 'bin', 'party']);
      expect(all.reduce((sum, s) => sum + s.earned, 0)).toBeGreaterThan(1.1 * plain);
      expect(all.filter((s) => s.outcome === 'won').length).toBeGreaterThanOrEqual(6);
      if (level.id === 4) expect(earned(['cake'])).toBeLessThan(plain);
    });

    it('stays fair whatever cards somebody picks', () => {
      expect(wins({ furniture: 0.5, claps: true, apart, cards: 'random' })).toBeGreaterThanOrEqual(8);
    });

    it('can be won at the speed of a person', () => {
      const won = Array.from({ length: GAMES }, (_, i) => playAs(person, level, i + 1)).filter((s) => s.outcome === 'won');
      expect(won.length).toBeGreaterThanOrEqual(people);
    });

    // Friends used to ignore all dirt and win.
    it.runIf(level.id > 1)('punishes never scrubbing, and planters without a way in', () => {
      const plain = { furniture: 0.5, claps: true, apart };
      const careful = games(plain);
      const dirty = games({ ...plain, dirty: true });
      const won = (found: typeof careful): number => found.filter((s) => s.outcome === 'won').length;
      const earned = (found: typeof careful): number => found.reduce((sum, s) => sum + s.earned, 0);
      expect(won(games({ ...plain, closed: true }))).toBeLessThanOrEqual(won(careful) - 3);
      // In the city, enough defences keep most dirt away, so there it mostly costs money.
      if (level.id < 5) expect(won(dirty)).toBeLessThanOrEqual(won(careful) - 3);
      expect(earned(dirty)).toBeLessThan(0.95 * earned(careful));
    });

    it('is never won by clapping alone', () => {
      expect(wins({ furniture: 0, claps: true, builds: false })).toBe(0);
    });

    it('does not reward only furniture or only defences, except in the first level', () => {
      expect(wins({ furniture: 2, claps: true })).toBeLessThanOrEqual(oneSided);
      expect(wins({ furniture: 0, claps: true })).toBeLessThanOrEqual(oneSided);
    });

    it('gives a player who does nothing some time to understand', () => {
      for (const s of games({ furniture: 0, claps: false, builds: false })) expect(seconds(s)).toBeGreaterThan(idle);
    });
  });
}
