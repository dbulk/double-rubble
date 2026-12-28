import { Shell, type Content } from '@dbulk/game-shell/shell';
import { Game } from './game.ts';
import { keyDirection, pick, pressed } from './input.ts';
import { Loop } from './loop.ts';
import { seeded } from './random.ts';
import { Renderer } from './renderer.ts';
import { Sound } from './sound.ts';
import styles from './styles.ts';
import { FIRST_WALL, type Hold } from './wall.ts';

const HELP = `Get both climbers to the top ledge. Click a lit hold to climb to it, and the other climber to change to them.

The gaps are too wide to climb. Hold the mouse on empty wall, or a finger, and the lower climber is let down from the higher one. Release to set the length of the rope, and they run to and fro. Click to let go, and they fly on the way they were going. Touch a hold to grab it, or fall and lose a life. Faded holds are too far away for the rope.

The one holding on gets tired, as their ring shows. When they've had enough, they pull the other back up to hang just below, ready to swing again.

Round holds are solid. Wedges go soon after you grab them, and the ones in pieces when you leave. If the rope is red, a slip takes both back to the last ledge they shared.

Keys: arrows pick a hold, Space climbs to it. With none picked, hold Space to lower, and press it again to let go. X changes climber, C goes back to camp`;

const newClimb = (): Game => new Game(FIRST_WALL, seeded(Math.floor(Math.random() * 2 ** 32)));

class GameElement extends Shell {
  protected readonly sound = new Sound(this.volume);
  private game = newClimb();
  private readonly renderer = new Renderer();
  private picked: Hold | undefined;
  private readonly loop = new Loop(
    (dt) => { this.step(dt); },
    (elapsed) => { this.draw(elapsed); }
  );

  constructor () {
    super({ name: 'Double Rubble', prefix: 'double-rubble:', styles, countIn: true });
    const { canvas } = this.renderer;
    canvas.role = 'img';
    canvas.addEventListener('pointerdown', (event) => {
      this.sound.unlock();
      canvas.setPointerCapture(event.pointerId);
      this.press(event);
    });
    canvas.addEventListener('pointerup', () => { this.game.setRope(); });
    canvas.addEventListener('pointercancel', () => { this.game.setRope(); });
    this.page.querySelector('header')?.append(this.button('Camp', () => { this.giveUp(); }));
    this.page.append(canvas);
    this.draw();
  }

  protected newGame (): void {
    this.game = newClimb();
    this.picked = undefined;
    this.renderer.jump();
    this.draw();
  }

  protected setPlaying (playing: boolean): void {
    this.game.setRope(); // the release would be missed
    if (playing) {
      this.loop.start();
    } else {
      this.loop.stop();
    }
    this.draw();
  }

  protected helpContent (): Content {
    return [HELP];
  }

  protected creditsContent (): Content {
    return ['Made by Dave Bulkin\nCode under the MIT license'];
  }

  protected pauseContent (): Content {
    return this.helpContent();
  }

  protected keyDown (event: KeyboardEvent): void {
    if (this.state !== 'playing') {
      return;
    }
    this.sound.unlock();
    const direction = keyDirection(event.code);
    if (direction !== undefined) {
      event.preventDefault(); // no scrolling
      this.picked = pick(this.game, this.picked, direction);
    } else if (event.code === 'Space') {
      event.preventDefault();
      if (event.repeat) {
        return;
      }
      if (this.picked === undefined) {
        this.act();
      } else {
        this.game.climb(this.picked);
        this.picked = undefined;
      }
    } else if (event.code === 'KeyX') {
      this.game.swap();
      this.picked = undefined;
    } else if (event.code === 'KeyC') {
      this.giveUp();
    } else if (event.code === 'KeyP') {
      this.pause();
    }
  }

  protected listen (signal: AbortSignal): void {
    const resizing = new ResizeObserver(() => {
      this.renderer.resize();
      this.draw();
    });
    resizing.observe(this.renderer.canvas);
    window.addEventListener('keyup', ({ code }) => {
      if (code === 'Space') {
        this.game.setRope();
      }
    }, { signal });
    window.addEventListener('blur', () => { this.game.setRope(); }, { signal });
    signal.addEventListener('abort', () => { resizing.disconnect(); });
  }

  private press (event: PointerEvent): void {
    const { game } = this;
    const point = this.renderer.toWall(game, event.clientX, event.clientY);
    const target = pressed(game, point);
    this.picked = undefined;
    if (target === null) {
      this.act(point.x);
    } else if (target === 'swap') {
      game.swap();
    } else {
      game.climb(target);
    }
  }

  /** The one button: lets go if someone's swinging, and otherwise lowers someone, to run off towards x */
  private act (x?: number): void {
    const { game } = this;
    if (!game.letGo()) {
      const anchor = Math.max(...game.climbers.map(({ y }) => y));
      const from = game.climbers.find(({ y }) => y === anchor)?.x ?? 0;
      game.lower(x === undefined ? 0 : x - from);
    }
  }

  /** For when there's no way on, as what they needed has broken off */
  private giveUp (): void {
    if (this.state === 'playing') {
      this.picked = undefined;
      this.game.backToCamp();
    }
  }

  private step (dt: number): void {
    const { game } = this;
    for (const event of game.step(dt)) {
      this.sound.play(event);
      if (event === 'fell' || event === 'lost' || event === 'lowered') {
        this.picked = undefined;
      } else if (event === 'won') {
        const { throws, grabs, deaths, lost } = game.counts;
        const seconds = Math.floor(game.time);
        this.finish('You made it to the top', {
          note: `Time: ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}\nJumps: ${throws}\nCaught a hold: ${grabs}\nLives lost: ${deaths}\nBack to camp: ${lost}`
        });
      }
    }
  }

  private draw (elapsed = 0): void {
    const { game, renderer } = this;
    renderer.draw(game, elapsed, this.picked);
    const [first, second] = game.climbers.map(({ y }) => Math.round(y));
    const label = `Two climbers on a rope, ${first} and ${second} meters up a wall. The ${game.active === 0 ? 'first' : 'second'} is ${game.climber.air ?? 'climbing'}.`;
    if (renderer.canvas.ariaLabel !== label) {
      renderer.canvas.ariaLabel = label;
    }
  }
}

customElements.define('double-rubble', GameElement);
