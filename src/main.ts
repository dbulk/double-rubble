import { Shell, type Content } from '@dbulk/game-shell/shell';
import { Game } from './game.ts';
import { keyDirection, pick, pressed, ropeButton, type Target } from './input.ts';
import { Loop } from './loop.ts';
import { climberPicker, readPair } from './picker.ts';
import { seeded } from './random.ts';
import { Renderer } from './renderer.ts';
import { Sound } from './sound.ts';
import styles from './styles.ts';
import { FIRST_WALL, type Hold } from './wall.ts';

const HELP = `Get both climbers to the top ledge. Click a lit hold to climb to it, and the other climber to change to them.

The gaps are too wide to climb. Hold the Rope button, and the lower climber is let down from the higher one. Release to set the length of the rope, and they run to and fro. Click the wall to let go, and they fly on the way they were going. Touch a hold to grab it, or fall and lose a life. Faded holds are too far away for the rope.

The one holding on gets tired, as their ring shows. Pull up calls off the swing, and the other hangs just below, ready to go again. It takes some strength: once the ring is down to the white mark and turns red, it's too late. When the ring runs out, they drop the other.

Round holds are solid. Wedges go soon after you grab them, and the ones in pieces when you leave. If the rope is red, a slip takes both back to the last ledge they shared.

Keys: arrows pick a hold, Space climbs to it. Hold R to lower, then press Space to let go or R to pull up. X changes climber, C goes back to camp`;

const newClimb = (): Game => new Game(FIRST_WALL, seeded(Math.floor(Math.random() * 2 ** 32)));

class GameElement extends Shell {
  protected readonly sound = new Sound(this.volume);
  private game = newClimb();
  private chosen = readPair(this.store.load('climbers')); // for the next game
  protected readonly choices = climberPicker(this.chosen, (pair) => {
    this.chosen = pair;
    this.store.save('climbers', pair.map(({ id }) => id));
  });
  private readonly renderer = new Renderer(this.chosen);
  private picked: Hold | undefined;
  private mouse: { x: number, y: number } | undefined; // on the page, while it's over the wall and in use
  private readonly rope = this.button('Rope', () => { }, 'rope'); // it's held, so a click is not enough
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
      this.press(event);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'touch') { // a finger covers what it's on
        this.mouse = { x: event.clientX, y: event.clientY };
        this.picked = undefined;
      }
    });
    canvas.addEventListener('pointerleave', () => { this.mouse = undefined; });
    this.rope.tabIndex = -1; // it has a key, and Space would press it instead of playing
    this.rope.addEventListener('mousedown', (event) => { event.preventDefault(); }); // which would focus it
    this.rope.addEventListener('contextmenu', (event) => { event.preventDefault(); }); // from a long press
    this.rope.addEventListener('pointerdown', (event) => {
      if (event.button === 0) {
        this.sound.unlock();
        this.rope.setPointerCapture(event.pointerId);
        this.useRope();
      }
    });
    for (const type of ['pointerup', 'pointercancel']) {
      this.rope.addEventListener(type, () => { this.game.setRope(); });
    }
    this.page.querySelector('header')?.append(this.button('Camp', () => { this.giveUp(); }));
    this.page.append(canvas, this.rope);
    this.draw();
  }

  protected newGame (): void {
    this.game = newClimb();
    this.picked = undefined;
    this.renderer.looks = this.chosen;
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
    return ['Made by Dave Bulkin\nCode under the MIT license\n\nInspired by Edmund Hillary and Tenzing Norgay, the first to reach the top of Everest, in 1953'];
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
      this.mouse = undefined;
    } else if (event.code === 'Space') {
      event.preventDefault();
      if (event.repeat) {
        return;
      }
      if (!this.game.letGo() && this.picked !== undefined) {
        this.game.climb(this.picked);
      }
      this.picked = undefined;
    } else if (event.code === 'KeyR') {
      if (!event.repeat) {
        this.useRope();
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
      if (code === 'KeyR') {
        this.game.setRope();
      }
    }, { signal });
    window.addEventListener('blur', () => { this.game.setRope(); }, { signal });
    signal.addEventListener('abort', () => { resizing.disconnect(); });
  }

  private press (event: PointerEvent): void {
    const { game } = this;
    const point = this.renderer.toWall(game, event.clientX, event.clientY);
    this.picked = undefined;
    if (game.letGo()) {
      return;
    }
    const target = pressed(game, point);
    if (target === 'swap') {
      game.swap();
    } else if (target !== null) {
      game.climb(target);
    }
  }

  /** Pulls up whoever is out on the rope, and otherwise lowers someone for as long as it's held */
  private useRope (): void {
    if (this.game.out) {
      this.game.pullUp();
    } else {
      this.game.lower();
    }
  }

  /** What a click or Space would go for now */
  private target (): Target | undefined {
    const { game, mouse, picked } = this;
    return picked ?? (mouse === undefined ? undefined : pressed(game, this.renderer.toWall(game, mouse.x, mouse.y)) ?? undefined);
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
    const target = this.state === 'playing' ? this.target() : undefined;
    renderer.draw(game, elapsed, target);
    renderer.canvas.style.cursor = target === undefined ? '' : 'pointer';
    const { label: ropeLabel, works } = ropeButton(game);
    if (this.rope.textContent !== ropeLabel) {
      this.rope.textContent = ropeLabel;
    }
    this.rope.setAttribute('aria-disabled', String(!works));
    const [first, second] = game.climbers.map(({ y }) => Math.round(y));
    const label = `Two climbers on a rope, ${first} and ${second} meters up a wall. The ${game.active === 0 ? 'first' : 'second'} is ${game.climber.air ?? 'climbing'}.`;
    if (renderer.canvas.ariaLabel !== label) {
      renderer.canvas.ariaLabel = label;
    }
  }
}

customElements.define('double-rubble', GameElement);
