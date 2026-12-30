import type { Volume } from '@dbulk/game-shell';
import type { GameEvent } from './game.ts';

/** Noise with only what's near a pitch left in it, which slides to end: cloth, rope, stone and breath */
interface Rush { pitch: number, end?: number, seconds: number, loud: number, after?: number, only?: 'lowpass' | 'bandpass' | 'highpass', sharp?: number }
/** A note that slides to end. A voice is rough, with the highest of it taken off. */
interface Note { note: number, end?: number, seconds: number, loud: number, after?: number, shape?: OscillatorType, voice?: true }

const grunt = (note: number, end: number, seconds = 0.14, loud = 0.09): Note => ({ note, end, seconds, loud, voice: true });
const slap: Rush = { pitch: 900, end: 400, seconds: 0.07, loud: 0.35, only: 'lowpass' };
const creak = (loud: number): Note[] => [
  { note: 96, end: 132, seconds: 0.16, loud, shape: 'sawtooth', voice: true },
  { note: 128, end: 104, seconds: 0.12, loud: loud * 0.7, after: 0.13, shape: 'sawtooth', voice: true }
];
const chord = (notes: number[], apart: number, seconds: number): Note[] =>
  notes.map((note, i) => ({ note, seconds, loud: 0.08, after: i * apart, shape: 'triangle' }));

const sounds: Record<GameEvent, readonly (Rush | Note)[]> = {
  moved: [{ pitch: 1500, end: 700, seconds: 0.13, loud: 0.12 }, slap],
  swapped: [{ pitch: 2200, seconds: 0.05, loud: 0.12 }],
  lowered: [{ pitch: 1300, end: 2100, seconds: 0.45, loud: 0.12, sharp: 3 }],
  swung: creak(0.05),
  turned: creak(0.03),
  snagged: [{ note: 330, end: 150, seconds: 0.22, loud: 0.16, shape: 'triangle' }, { pitch: 2600, seconds: 0.05, loud: 0.3 }],
  flew: [{ pitch: 350, end: 1300, seconds: 0.4, loud: 0.2 }],
  grabbed: [slap, grunt(190, 120)],
  slipping: [{ pitch: 2400, end: 1200, seconds: 0.3, loud: 0.2 }, grunt(230, 290, 0.2)],
  steadied: [slap, grunt(170, 110)],
  hauled: [...creak(0.05), grunt(130, 165, 0.22)],
  pulled: [grunt(150, 95, 0.2)],
  dropped: [{ note: 420, end: 170, seconds: 0.5, loud: 0.08, voice: true }],
  fell: [{ pitch: 1800, end: 500, seconds: 0.3, loud: 0.25 }, { note: 380, end: 210, seconds: 0.3, loud: 0.08, voice: true }],
  caught: [{ note: 95, end: 45, seconds: 0.25, loud: 0.35, shape: 'triangle' }, { pitch: 1700, seconds: 0.06, loud: 0.35 }, ...creak(0.05)],
  died: [{ pitch: 260, end: 90, seconds: 0.6, loud: 0.5, only: 'lowpass' }],
  cracked: [{ pitch: 2600, seconds: 0.04, loud: 0.35 }, { pitch: 1900, seconds: 0.05, loud: 0.3, after: 0.09 }],
  broke: [{ pitch: 1200, end: 300, seconds: 0.35, loud: 0.5, only: 'lowpass' }, { pitch: 2200, seconds: 0.05, loud: 0.3 }],
  rumble: [{ pitch: 150, end: 90, seconds: 1.1, loud: 0.8, only: 'lowpass' }],
  hit: [{ pitch: 700, end: 200, seconds: 0.16, loud: 0.6, only: 'lowpass' }, grunt(210, 120, 0.18)],
  lost: chord([196, 147], 0.22, 0.4),
  camp: chord([294, 370, 440], 0.12, 0.5),
  won: chord([294, 370, 440, 587], 0.14, 0.7)
};

const WIND = 0.05;
const GUSTS = 0.09; // a second

export class Sound {
  private readonly volume: Volume;
  private context: AudioContext | undefined;
  private noise: AudioBuffer | undefined;
  private wind: GainNode | undefined;
  private blowing = 0; // how loud the wind was last set

  constructor (volume: Volume) {
    this.volume = volume;
  }

  /** Browsers only allow sound after a click or key press, so call this from one */
  unlock (): void {
    this.context ??= new AudioContext();
    this.context.resume().catch(() => { }); // closed while the browser was still holding sound back
  }

  /** Lets go of the browser's audio when the game leaves the page. The next unlock() starts it again. */
  close (): void {
    void this.context?.close();
    this.context = undefined;
    this.noise = undefined;
    this.wind = undefined;
    this.blowing = 0;
  }

  play (event: GameEvent): void {
    const volume = this.volume.of('effects');
    if (volume === 0 || this.context === undefined) {
      return;
    }
    for (const part of sounds[event]) {
      if ('pitch' in part) {
        this.rush(this.context, part, volume);
      } else {
        this.note(this.context, part, volume);
      }
    }
  }

  /** The wind, stronger further up, from 0 to 1. Null is for none, while nothing moves. Call it whenever that may have changed. */
  blow (up: number | null): void {
    const loud = up === null ? 0 : Math.round(WIND * (0.4 + 0.6 * up) * this.volume.of('effects') * 500) / 500;
    if (this.context === undefined || loud === this.blowing) {
      return;
    }
    this.wind ??= this.makeWind(this.context);
    this.wind.gain.setTargetAtTime(loud, this.context.currentTime, 0.4);
    this.blowing = loud;
  }

  private makeWind (context: AudioContext): GainNode {
    const noise = new AudioBufferSourceNode(context, { buffer: this.hiss(context), loop: true });
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: 420, Q: 0.8 });
    const gusts = new OscillatorNode(context, { frequency: GUSTS });
    const range = new GainNode(context, { gain: 220 });
    const gain = new GainNode(context, { gain: 0 });
    gusts.connect(range).connect(filter.frequency);
    noise.connect(filter).connect(gain).connect(context.destination);
    noise.start();
    gusts.start();
    return gain;
  }

  /** Two seconds of noise, which all of them are cut from */
  private hiss (context: AudioContext): AudioBuffer {
    if (this.noise === undefined) {
      const { sampleRate } = context;
      this.noise = new AudioBuffer({ length: 2 * sampleRate, sampleRate });
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        samples[i] = Math.random() * 2 - 1;
      }
    }
    return this.noise;
  }

  /** Dies away from a volume over some time, without a click at either end */
  private fade (context: AudioContext, loud: number, from: number, seconds: number): GainNode {
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, from);
    gain.gain.linearRampToValueAtTime(loud, from + Math.min(0.02, seconds / 4));
    gain.gain.linearRampToValueAtTime(0, from + seconds);
    gain.connect(context.destination);
    return gain;
  }

  private rush (context: AudioContext, { pitch, end = pitch, seconds, loud, after = 0, only = 'bandpass', sharp = 1 }: Rush, volume: number): void {
    const from = context.currentTime + after;
    const noise = new AudioBufferSourceNode(context, { buffer: this.hiss(context), loop: true });
    const filter = new BiquadFilterNode(context, { type: only, frequency: pitch, Q: sharp });
    filter.frequency.setValueAtTime(pitch, from);
    filter.frequency.linearRampToValueAtTime(end, from + seconds);
    noise.connect(filter).connect(this.fade(context, loud * volume, from, seconds));
    noise.start(from, Math.random());
    noise.stop(from + seconds);
  }

  private note (context: AudioContext, { note, end = note, seconds, loud, after = 0, shape = 'sawtooth', voice }: Note, volume: number): void {
    const from = context.currentTime + after;
    const oscillator = new OscillatorNode(context, { type: shape, frequency: note });
    oscillator.frequency.setValueAtTime(note, from);
    oscillator.frequency.linearRampToValueAtTime(end, from + seconds);
    const out = this.fade(context, loud * volume, from, seconds);
    if (voice === true) {
      oscillator.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: 750, Q: 2 })).connect(out);
    } else {
      oscillator.connect(out);
    }
    oscillator.start(from);
    oscillator.stop(from + seconds);
  }
}
