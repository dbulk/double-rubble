import { el, link } from '@dbulk/game-shell';
import { Shell, type Content } from '@dbulk/game-shell/shell';
import { makeClimb } from './backdrop.ts';
import { makeCoil } from './coil.ts';
import { Game } from './game.ts';
import { keyDirection, pick, pressed, ropeButton, type Target } from './input.ts';
import { logo } from './logo.ts';
import { Loop } from './loop.ts';
import { climberPicker, readPair, wallPicker } from './picker.ts';
import { seeded } from './random.ts';
import { Renderer } from './renderer.ts';
import { Sound } from './sound.ts';
import styles from './styles.ts';
import type { Hold, Wall } from './wall.ts';
import { WALLS } from './walls.ts';

const HELP = 'Get both climbers to the flag. Hold the rope button to swing, press the wall to let go. Tap it to pull up. No way on? Climb back down, or go back to camp.';
const KEYS = 'Arrows: pick a hold\nSpace: climb, or let go\nR: hold to lower, tap to pull up\nX: change climber\nC: camp';

const SURE = 3000; // ms to press Camp again in
const SHARPENS = 16; // frames, more than there are parts of the rock in view
const FINGER = 22; // pixels a press can be off by, where the wall is small

const newClimb = (wall: Wall): Game => new Game(wall, seeded(Math.floor(Math.random() * 2 ** 32)));

const clock = (time: number): string => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;

const REPO = 'https://github.com/dbulk/double-rubble';

const credits = (): Content => [
  el('p', {}, 'Made by ', link('Dave Bulkin', 'https://dave.bulkin.net'),
    '\nCode on ', link('GitHub', REPO), ', under the ', link('MIT license', `${REPO}/blob/main/LICENSE`)),
  'Inspired by Edmund Hillary and Tenzing Norgay, the first to reach the top of Everest, in 1953'
];

class GameElement extends Shell {
  protected readonly sound = new Sound(this.volume);
  protected readonly logo = logo;
  protected readonly backdrop = makeClimb();
  /** The best time on each wall that has been climbed. Kept here too, so walls still open when storage is blocked. */
  private readonly bests = (this.store.load('best') ?? {}) as Partial<Record<string, number>>;
  private wall = this.open.find(({ id }) => id === this.store.load('wall')) ?? WALLS[0]; // for the next game
  private game = newClimb(this.wall);
  private climbed = false; // whether the wall there is was just climbed, and the next one comes after the message
  private begun = false; // whether there's a climb to come back to
  private asked = -Infinity; // when Camp was pressed, as it takes a second press
  private chosen = readPair(this.store.load('climbers')); // for the next game
  private readonly walls = wallPicker(() => this.open, this.wall, (wall) => {
    const best = this.bests[wall.id];
    return best !== undefined ? `Climbed in ${clock(best)}` : wall === WALLS[WALLS.length - 1] ? '' : 'Climb it to open the next';
  }, (wall) => { this.pickWall(wall); });
  protected readonly choices = document.createElement('div');
  private readonly renderer = new Renderer(this.chosen);
  private picked: Hold | undefined;
  private mouse: { x: number, y: number } | undefined; // on the page, while it's over the wall and in use
  private readonly rope = makeCoil();
  private readonly camp = this.button('Camp', () => { this.giveUp(); });
  private readonly loop = new Loop(
    (dt) => { this.step(dt); },
    (elapsed) => { this.draw(elapsed); }
  );

  constructor () {
    super({ name: 'Double Rubble', prefix: 'double-rubble:', styles, countIn: true });
    this.choices.className = 'choices';
    this.choices.append(this.walls.element, climberPicker(this.chosen, (pair) => {
      this.chosen = pair;
      this.store.save('climbers', pair.map(({ id }) => id));
    }));
    const { canvas } = this.renderer;
    canvas.role = 'img';
    canvas.addEventListener('pointerdown', (event) => {
      this.sound.unlock();
      this.usedBy(event);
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
        this.usedBy(event);
        this.rope.setPointerCapture(event.pointerId);
        this.useRope();
      }
    });
    this.rope.addEventListener('pointerup', () => { this.game.releaseRope(); });
    this.rope.addEventListener('pointercancel', () => { this.game.setRope(); });
    this.page.querySelector('header')?.append(this.camp);
    this.page.append(canvas, this.rope);
    this.draw();
  }

  /** The walls that can be played: each one climbed from the first on, and the one after them */
  private get open (): readonly Wall[] {
    const next = WALLS.findIndex(({ id }) => this.bests[id] === undefined);
    return next === -1 ? WALLS : WALLS.slice(0, next + 1);
  }

  private pickWall (wall: Wall): void {
    this.wall = wall;
    this.store.save('wall', wall.id);
  }

  protected newGame (): void {
    this.game = newClimb(this.wall);
    this.climbed = false;
    this.begun = true;
    this.picked = undefined;
    this.renderer.looks = this.chosen;
    this.renderer.jump();
    this.draw();
  }

  protected startCount (): void {
    if (this.climbed) {
      this.newGame();
    }
  }

  protected setPlaying (playing: boolean): void {
    this.camp.disabled = !playing;
    this.game.setRope(); // the release would be missed
    if (playing) {
      this.loop.start();
    } else {
      this.loop.stop();
      this.sound.blow(null);
      this.keep();
    }
    this.draw();
  }

  /** Carries on with the climb from last time, by the same two */
  protected findSaved (): Promise<boolean> {
    const { game, climbers } = (this.store.load('climb') ?? {}) as { game?: unknown, climbers?: unknown };
    const saved = Game.load(this.open, game, seeded(Math.floor(Math.random() * 2 ** 32)));
    this.begun = saved !== null;
    this.climbed = false;
    if (saved !== null) {
      this.game = saved;
      this.picked = undefined;
      this.renderer.looks = readPair(climbers);
      this.renderer.jump();
    }
    return Promise.resolve(this.begun);
  }

  /** Saves the climb, if there is one and it isn't over */
  private keep (): void {
    if (this.begun) {
      this.store.save('climb', this.game.won ? null : { game: this.game.save(), climbers: this.renderer.looks.map(({ id }) => id) });
      this.begun = !this.game.won;
    }
  }

  protected helpContent (): Content {
    return matchMedia('(any-hover: hover)').matches ? [HELP, KEYS] : [HELP]; // a phone has no keys
  }

  protected creditsContent (): Content {
    return credits();
  }

  protected pauseContent (): Content {
    return [`${WALLS.indexOf(this.game.wall) + 1}. ${this.game.wall.name}`, ...this.helpContent()];
  }

  protected keyDown (event: KeyboardEvent): void {
    if (this.state !== 'playing') {
      return;
    }
    this.sound.unlock();
    const direction = keyDirection(event.code);
    if (direction !== undefined || ['Space', 'KeyR', 'KeyX'].includes(event.code)) {
      this.renderer.using = 'keys';
    }
    if (direction !== undefined) {
      event.preventDefault(); // no scrolling
      this.picked = pick(this.game, this.picked, direction);
      this.mouse = undefined;
    } else if (event.code === 'Space') {
      event.preventDefault();
      if (event.repeat) {
        return;
      }
      if (!this.game.steady() && !this.game.letGo() && this.picked !== undefined) {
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
      this.renderer.covered = this.renderer.canvas.getBoundingClientRect().bottom - this.rope.getBoundingClientRect().top;
      this.draw();
      this.sharpen(SHARPENS);
    });
    resizing.observe(this.renderer.canvas);
    window.addEventListener('keyup', ({ code }) => {
      if (code === 'KeyR') {
        this.game.releaseRope();
      }
    }, { signal });
    window.addEventListener('blur', () => { this.game.setRope(); }, { signal });
    signal.addEventListener('abort', () => { resizing.disconnect(); });
  }

  /** The rock is painted a part at a time, over the frames after a new size, which there are none of while it's paused */
  private sharpen (frames: number): void {
    if (frames > 0 && !this.loop.running) {
      requestAnimationFrame(() => {
        this.draw();
        this.sharpen(frames - 1);
      });
    }
  }

  private press (event: PointerEvent): void {
    const { game } = this;
    const point = this.renderer.toWall(game, event.clientX, event.clientY);
    this.picked = undefined;
    if (game.steady() || game.letGo()) {
      return;
    }
    const target = pressed(game, point, this.renderer.meters(game, FINGER));
    if (target === 'swap') {
      game.swap();
    } else if (target !== null) {
      game.climb(target);
    }
  }

  /** Has the hints fit how they play */
  private usedBy ({ pointerType }: PointerEvent): void {
    this.renderer.using = pointerType === 'touch' ? 'touch' : 'mouse';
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
    return picked ?? (mouse === undefined ? undefined : pressed(game, this.renderer.toWall(game, mouse.x, mouse.y), this.renderer.meters(game, FINGER)) ?? undefined);
  }

  /** For when there's no way on, as what they needed has broken off. It takes two presses, as it loses the climb since the camp. */
  private giveUp (): void {
    if (this.state !== 'playing') {
      return;
    }
    if (!this.sure) {
      this.asked = performance.now();
    } else {
      this.asked = -Infinity;
      this.picked = undefined;
      this.game.backToCamp();
    }
  }

  private get sure (): boolean {
    return performance.now() - this.asked < SURE;
  }

  private step (dt: number): void {
    const { game } = this;
    for (const event of game.step(dt)) {
      this.sound.play(event);
      if (event === 'fell' || event === 'lost' || event === 'lowered') {
        this.picked = undefined;
      } else if (event === 'camp') {
        this.keep();
      } else if (event === 'won') {
        this.win();
      }
    }
  }

  /** On to the next wall, unless this was the last */
  private win (): void {
    const { time, wall, counts: { throws, grabs, deaths, lost } } = this.game;
    const { bests } = this;
    const before = bests[wall.id];
    const isBest = before === undefined || time < before;
    if (isBest) {
      bests[wall.id] = time;
      this.store.save('best', bests);
    }
    const title = 'You made it to the top';
    const note = `Time: ${clock(time)}\n${isBest ? 'Your best yet!' : `Your best: ${clock(before)}`}\n\nJumps: ${throws}\nCaught a hold: ${grabs}\nLives lost: ${deaths}\nBack to camp: ${lost}`;
    const next = WALLS[WALLS.indexOf(wall) + 1] as Wall | undefined;
    this.pickWall(next ?? wall);
    this.walls.show(this.wall);
    if (next === undefined) {
      this.finish(title, { note });
    } else {
      this.interrupt(title, [note, `Next: ${next.name}`], 'Next Wall');
      this.climbed = true;
    }
  }

  private draw (elapsed = 0): void {
    const { game, renderer } = this;
    const target = this.state === 'playing' ? this.target() : undefined;
    renderer.draw(game, elapsed, target);
    renderer.canvas.style.cursor = target === undefined ? '' : 'pointer';
    this.showRope();
    const campLabel = this.sure ? 'Sure?' : 'Camp';
    if (this.camp.textContent !== campLabel) {
      this.camp.textContent = campLabel;
    }
    if (this.state === 'playing') {
      this.sound.blow(Math.min(1, Math.max(...game.climbers.map(({ y }) => y)) / game.wall.height));
    }
    const [first, second] = game.climbers.map(({ y }) => Math.round(y));
    const label = `Two climbers on a rope, ${first} and ${second} meters up a wall. The ${game.active === 0 ? 'first' : 'second'} is ${game.climber.air ?? 'climbing'}.`;
    if (renderer.canvas.ariaLabel !== label) {
      renderer.canvas.ariaLabel = label;
    }
  }

  private showRope (): void {
    const { game, rope } = this;
    const { label, lowers, pulls, works } = ropeButton(game);
    if (rope.ariaLabel !== label) {
      rope.ariaLabel = label;
      (rope.querySelector('span') as HTMLElement).textContent = label;
    }
    rope.setAttribute('aria-disabled', String(!works));
    rope.classList.toggle('lowers', lowers);
    rope.classList.toggle('pulls', pulls);
    rope.classList.toggle('paying', this.state === 'playing' && game.climber.air === 'lowering' && !game.out);
  }
}

customElements.define('double-rubble', GameElement);
