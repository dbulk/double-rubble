import type { Volume } from '@dbulk/game-shell';
import type { GameEvent } from './game.ts';

const VOLUME = 0.08;

const tones: Record<GameEvent, { pitch: number, seconds: number }> = {
  moved: { pitch: 459, seconds: 0.06 },
  swapped: { pitch: 320, seconds: 0.06 },
  lowered: { pitch: 280, seconds: 0.1 },
  swung: { pitch: 200, seconds: 0.05 },
  flew: { pitch: 500, seconds: 0.08 },
  grabbed: { pitch: 610, seconds: 0.12 },
  hauled: { pitch: 240, seconds: 0.08 },
  dropped: { pitch: 140, seconds: 0.2 },
  pulled: { pitch: 300, seconds: 0.06 },
  fell: { pitch: 240, seconds: 0.25 },
  caught: { pitch: 110, seconds: 0.18 },
  died: { pitch: 65, seconds: 0.5 },
  cracked: { pitch: 150, seconds: 0.05 },
  broke: { pitch: 70, seconds: 0.2 },
  rumble: { pitch: 50, seconds: 0.6 },
  hit: { pitch: 130, seconds: 0.1 },
  lost: { pitch: 60, seconds: 0.5 },
  camp: { pitch: 610, seconds: 0.2 },
  won: { pitch: 690, seconds: 0.3 }
};

export class Sound {
  private readonly volume: Volume;
  private context: AudioContext | undefined;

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
  }

  play (event: GameEvent): void {
    const volume = this.volume.of('effects');
    if (volume === 0 || this.context === undefined) {
      return;
    }
    const { pitch, seconds } = tones[event];
    const oscillator = new OscillatorNode(this.context, { type: 'square', frequency: pitch });
    const gain = new GainNode(this.context, { gain: VOLUME * volume });
    oscillator.connect(gain).connect(this.context.destination);
    oscillator.start();
    oscillator.stop(this.context.currentTime + seconds);
  }
}
