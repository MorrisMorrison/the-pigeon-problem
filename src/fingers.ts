type Point = { x: number; y: number };

/** What the fingers on the picture mean. */
export interface Gestures {
  /** One finger is there and shows where something would happen. */
  aim(at: Point): void;
  /** It has not become two fingers in time, so whatever does not need aiming happens now. */
  hold(at: Point): void;
  /** The finger was lifted. */
  drop(at: Point): void;
  /** Nothing should happen after all. */
  cancel(): void;
  /** Two fingers have moved: their middle from one point to another, and their distance by a factor. */
  pinch(factor: number, from: Point, to: Point): void;
}

/** Seconds in which a second finger can still follow the first. */
export const PATIENCE = 0.09;

/** Tells one finger, which plays, from two, which move the picture. */
export class Fingers {
  private down = new Map<number, Point>();
  private mode: 'none' | 'waiting' | 'playing' | 'pinching' = 'none';
  private since = 0;

  constructor(private readonly on: Gestures) {}

  press(id: number, at: Point, now: number): void {
    this.down.set(id, at);
    if (this.down.size === 1) {
      this.mode = 'waiting';
      this.since = now;
      this.on.aim(at);
    } else if (this.mode !== 'pinching') {
      this.mode = 'pinching';
      this.on.cancel();
    }
  }

  move(id: number, at: Point): void {
    if (!this.down.has(id)) return;
    const before = this.pair();
    this.down.set(id, at);
    if (this.mode === 'pinching') {
      const after = this.pair();
      if (before && after) this.on.pinch(after.apart / before.apart, before.middle, after.middle);
    } else if (this.mode !== 'none') this.on.aim(at);
  }

  /** To be called all the time, because a finger that rests sends no events. */
  wait(now: number): void {
    if (this.mode !== 'waiting' || now - this.since < PATIENCE) return;
    this.mode = 'playing';
    this.on.hold([...this.down.values()][0]);
  }

  lift(id: number, at: Point): void {
    if (!this.down.delete(id)) return;
    if (this.mode === 'waiting') this.on.hold(at);
    if (this.mode === 'waiting' || this.mode === 'playing') this.on.drop(at);
    // After two fingers, the one that is left does not play.
    if (!this.down.size || this.mode !== 'pinching') this.mode = 'none';
  }

  /** The browser took the fingers away, or the game did. */
  forget(): void {
    if (this.mode === 'waiting' || this.mode === 'playing') this.on.cancel();
    this.down.clear();
    this.mode = 'none';
  }

  private pair(): { middle: Point; apart: number } | null {
    const [a, b] = [...this.down.values()];
    return b ? { middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, apart: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) } : null;
  }
}
