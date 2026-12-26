import { Shell, type Content } from '@dbulk/game-shell/shell';
import { Game, distance, type GameEvent } from './game.ts';
import { holdAt, keyDirection, pick } from './input.ts';
import { Renderer } from './renderer.ts';
import { Sound } from './sound.ts';
import styles from './styles.ts';
import { FIRST_WALL, type Hold } from './wall.ts';

const HELP = `Get both climbers to the top ledge. One climbs while the other holds on, and the rope only goes so far.

Drag from the climber to a hold, or tap the hold. Tap the other climber to swap.

Arrow keys or WASD to pick a hold, Space to climb to it, X to swap`;

class GameElement extends Shell {
  protected readonly sound = new Sound(this.volume);
  private game = new Game(FIRST_WALL);
  private readonly renderer = new Renderer();
  private picked: Hold | undefined;
  private drag: Hold | undefined;

  constructor () {
    super({ name: 'Double Rubble', prefix: 'double-rubble:', styles });
    const { canvas } = this.renderer;
    canvas.role = 'img';
    canvas.addEventListener('pointerdown', (event) => {
      this.sound.unlock();
      canvas.setPointerCapture(event.pointerId);
      this.dragTo(event);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (this.drag !== undefined) {
        this.dragTo(event);
      }
    });
    canvas.addEventListener('pointerup', (event) => {
      if (this.drag !== undefined) {
        this.drag = undefined;
        this.choose(this.renderer.toWall(this.game, event.clientX, event.clientY));
      }
    });
    canvas.addEventListener('pointercancel', () => {
      this.drag = undefined;
      this.draw();
    });
    this.page.append(canvas);
    this.draw();
  }

  protected newGame (): void {
    this.game = new Game(FIRST_WALL);
    this.picked = undefined;
    this.draw();
  }

  protected setPlaying (): void {
    this.drag = undefined; // nothing moves by itself yet, so there's no loop to start or stop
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
      this.draw();
    } else if (event.code === 'Space') {
      event.preventDefault();
      if (this.picked !== undefined) {
        this.respond(this.game.climb(this.picked));
      }
    } else if (event.code === 'KeyX') {
      this.respond(this.game.swap());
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
    signal.addEventListener('abort', () => { resizing.disconnect(); });
  }

  private dragTo ({ clientX, clientY }: PointerEvent): void {
    this.drag = this.renderer.toWall(this.game, clientX, clientY);
    this.draw();
  }

  /** Where a tap or a drag ended: on a hold to climb to, or on the other climber */
  private choose (point: Hold): void {
    const { game } = this;
    const hold = holdAt(game.wall.holds, point);
    if (hold !== undefined && game.canReach(hold)) {
      this.respond(game.climb(hold));
    } else if (hold !== undefined && distance(hold, game.partner) === 0) {
      this.respond(game.swap());
    } else {
      this.draw();
    }
  }

  private respond (event: GameEvent | null): void {
    if (event !== null) {
      this.picked = undefined;
      this.sound.play(event);
    }
    this.draw();
    if (event === 'won') {
      this.finish('You made it to the top');
    }
  }

  private draw (): void {
    const { game, renderer } = this;
    renderer.draw(game, this.picked, this.drag);
    const [first, second] = game.climbers.map(({ y }) => Math.round(y));
    renderer.canvas.ariaLabel = `Two climbers on a rope, ${first} and ${second} meters up a wall. The ${game.active === 0 ? 'first' : 'second'} is climbing.`;
  }
}

customElements.define('double-rubble', GameElement);
