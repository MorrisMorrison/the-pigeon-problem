import type { Effect } from './sim';

export type Sound =
  | 'coo' | 'flock' | 'clap' | 'water' | 'jet' | 'clean' | 'meow' | 'radio' | 'overrun' | 'snatch'
  | 'party' | 'build' | 'scrub' | 'sell' | 'turn' | 'refuse' | 'won' | 'lost' | 'cloud' | 'loot';

/** Which sound something that happened makes. Guests pay all the time, so that stays silent. */
export function soundOf(effect: Effect): Sound | null {
  switch (effect.type) {
    case 'pay':
    case 'swoop':
    case 'wage':
    case 'say': return null;
    case 'ring': return ({ clap: 'clap', cat: 'meow', radio: 'radio' } as const)[effect.by];
    default: return effect.type;
  }
}

/** Seconds before the same sound may be heard again. Forty sprinklers would otherwise be one long hiss. */
const GAP: Partial<Record<Sound, number>> = { clap: 0.1, cloud: 0.5, loot: 0.15, water: 0.7, jet: 1.5, meow: 2.5, radio: 4, overrun: 0.6, coo: 1.2, clean: 1, snatch: 1, scrub: 0.12 };

/** How often a pigeon is heard, per second. */
export const cooing = (pigeons: number): number => (pigeons === 0 ? 0 : Math.min(0.4, 0.06 + pigeons / 250));

/** A tone that slides through the given pitches and fades out. */
function tone(ctx: BaseAudioContext, out: AudioNode, at: number, pitches: number[], length: number, volume: number, type: OscillatorType = 'sine', wobble = 0): void {
  const voice = ctx.createOscillator();
  const gain = ctx.createGain();
  voice.type = type;
  voice.frequency.setValueAtTime(pitches[0], at);
  pitches.slice(1).forEach((pitch, i) => voice.frequency.linearRampToValueAtTime(pitch, at + (length * (i + 1)) / (pitches.length - 1)));
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(volume, at + Math.min(0.03, length / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  voice.connect(gain);
  if (wobble) {
    // The rolling r in a pigeon's coo.
    const roll = ctx.createOscillator();
    const depth = ctx.createGain();
    const shake = ctx.createGain();
    roll.frequency.value = wobble;
    depth.gain.value = 0.4;
    shake.gain.value = 0.6;
    roll.connect(depth).connect(shake.gain);
    gain.connect(shake).connect(out);
    roll.start(at);
    roll.stop(at + length);
  } else gain.connect(out);
  voice.start(at);
  voice.stop(at + length);
}

let hiss: AudioBuffer | null = null;

/** Noise through a filter: water, wings, hands and brushes. */
function rush(ctx: BaseAudioContext, out: AudioNode, at: number, pitch: number, length: number, volume: number, width = 1): void {
  if (hiss?.sampleRate !== ctx.sampleRate) {
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.buffer = hiss;
  filter.type = 'bandpass';
  filter.frequency.value = pitch;
  filter.Q.value = width;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(volume, at + Math.min(0.01, length / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(filter).connect(gain).connect(out);
  source.start(at, Math.random() * 0.5, length);
}

/** Every sound is made up on the spot, so the game stays a single file. */
export function make(ctx: BaseAudioContext, out: AudioNode, sound: Sound, t: number): void {
  const vary = 0.9 + Math.random() * 0.2;
  switch (sound) {
    case 'coo':
      tone(ctx, out, t, [330 * vary, 390 * vary], 0.22, 0.07, 'sine', 24);
      tone(ctx, out, t + 0.24, [400 * vary, 450 * vary, 360 * vary], 0.5, 0.1, 'sine', 24);
      break;
    case 'flock':
      for (let k = 0; k < 9; k++) rush(ctx, out, t + k * 0.09, 700 + k * 40, 0.08, 0.35, 0.8);
      tone(ctx, out, t, [392, 392], 0.5, 0.16, 'triangle');
      tone(ctx, out, t + 0.45, [294, 294], 0.8, 0.16, 'triangle');
      break;
    case 'clap':
      rush(ctx, out, t, 1500 * vary, 0.03, 0.8);
      rush(ctx, out, t + 0.02, 1100 * vary, 0.13, 1.1);
      break;
    case 'water': rush(ctx, out, t, 2600 * vary, 0.12, 0.04, 0.7); break;
    case 'jet': rush(ctx, out, t, 1300 * vary, 0.35, 0.1, 0.5); break;
    case 'clean':
      for (let k = 0; k < 4; k++) tone(ctx, out, t + k * 0.06, [600 + k * 160, 900 + k * 160], 0.07, 0.08);
      break;
    case 'cloud': tone(ctx, out, t, [95 * vary, 120 * vary, 70 * vary, 55 * vary], 0.45, 0.13, 'sawtooth', 28); break;
    case 'loot': [988, 1319].forEach((pitch, k) => tone(ctx, out, t + k * 0.07, [pitch, pitch], 0.18, 0.07, 'triangle')); break;
    case 'meow': tone(ctx, out, t, [520 * vary, 840 * vary, 760 * vary, 430 * vary], 0.4, 0.06, 'triangle'); break;
    case 'radio':
      rush(ctx, out, t, 1400, 0.5, 0.07, 3);
      for (let k = 0; k < 4; k++) tone(ctx, out, t + k * 0.11, [190 + (k % 2) * 60, 170 + (k % 3) * 40], 0.1, 0.04, 'triangle');
      break;
    case 'overrun': tone(ctx, out, t, [330, 110], 0.5, 0.12, 'triangle'); break;
    case 'snatch':
      for (let k = 0; k < 3; k++) tone(ctx, out, t + k * 0.13, [980 * vary, 760 * vary], 0.12, 0.05, 'triangle');
      break;
    case 'party':
      [523, 659, 784, 1047].forEach((pitch, k) => tone(ctx, out, t + k * 0.11, [pitch, pitch], 0.22, 0.14, 'triangle'));
      break;
    case 'build':
      tone(ctx, out, t, [220, 130], 0.1, 0.35, 'triangle');
      rush(ctx, out, t, 900, 0.05, 0.3);
      break;
    case 'scrub':
      rush(ctx, out, t, 2600, 0.12, 0.35);
      rush(ctx, out, t + 0.13, 3200, 0.14, 0.35);
      break;
    case 'sell':
      tone(ctx, out, t, [1319, 1319], 0.08, 0.1, 'triangle');
      tone(ctx, out, t + 0.07, [988, 988], 0.2, 0.1, 'triangle');
      break;
    case 'turn': rush(ctx, out, t, 1900, 0.04, 0.3, 3); break;
    case 'refuse': tone(ctx, out, t, [165, 140], 0.16, 0.18, 'triangle'); break;
    case 'won': [523, 659, 784, 1047].forEach((pitch, k) => tone(ctx, out, t + k * 0.14, [pitch, pitch], k === 3 ? 0.9 : 0.25, 0.2, 'triangle')); break;
    case 'lost': [392, 349, 311, 262].forEach((pitch, k) => tone(ctx, out, t + k * 0.22, [pitch, pitch * 0.98], k === 3 ? 1 : 0.35, 0.2, 'triangle')); break;
  }
}

/** The loudspeaker of the game. Browsers only allow sound after a click or a key. */
export class Speaker {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private last = new Map<Sound, number>();
  private voice: HTMLAudioElement | null = null;

  constructor(public muted: boolean) {}

  /** Call this on every click and key. */
  wake(): void {
    if (this.muted) return;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.out = this.ctx.createGain();
        this.out.gain.value = 1;
        // Keeps a hundred things at once from crackling.
        this.out.connect(this.ctx.createDynamicsCompressor()).connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      // A computer without sound is still good enough for pigeons.
      this.ctx = null;
    }
  }

  /** Plays a recording. Only one at a time. */
  speak(url: string): void {
    if (this.muted) return;
    this.hush();
    this.voice = new Audio(url);
    void this.voice.play().catch(() => {});
  }

  hush(): void {
    this.voice?.pause();
    this.voice = null;
  }

  play(sound: Sound): void {
    if (this.muted || !this.ctx || !this.out || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - (this.last.get(sound) ?? -Infinity) < (GAP[sound] ?? 0.05)) return;
    this.last.set(sound, now);
    make(this.ctx, this.out, sound, now);
  }
}
