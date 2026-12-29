import { reducedMotion } from '@dbulk/game-shell';
import { drawFigure, type Look } from './figure.ts';
import { LIVES, LOOSE, spans, type Climber, type Game, type Stone } from './game.ts';
import { hint, type Target } from './input.ts';
import { LEDGE_TOP, Motion, type Body } from './motion.ts';
import { SIDE, type Hold, type Point, type Wall } from './wall.ts';

const PICKED = '#ffe98a';
const RING = 0.5; // meters, round the active climber
const VIEW = 9; // meters of wall that always show, from bottom to top
const BELOW = 3.7; // meters from the middle of the view to the lower climber, at most
const ABOVE = 1; // and to the higher one, which leaves room for the longest swing
const BEYOND = 0.35; // how solid the holds the rope is too short for look during a swing
const FOLLOW = 4; // how fast the view catches up with the climbers
const ROPE_SAFE = '#ffd23f';
const ROPE_UNSAFE = '#ff4d4d';

/** Draws the part of the wall the climbers are on. The canvas is kept at the size it's shown at. */
export class Renderer {
  readonly canvas = document.createElement('canvas');
  looks: readonly [Look, Look];
  private readonly context = this.canvas.getContext('2d') as CanvasRenderingContext2D;
  private readonly motion = new Motion();
  private wide = 0; // pixels the wall takes up
  private middle: number | undefined; // how far up the wall the view is

  constructor (looks: readonly [Look, Look]) {
    this.looks = looks;
  }

  resize (): void {
    const { clientWidth, clientHeight } = this.canvas;
    this.canvas.width = Math.round(clientWidth * devicePixelRatio);
    this.canvas.height = Math.round(clientHeight * devicePixelRatio);
  }

  /** Goes straight to the climbers with the next draw */
  jump (): void {
    this.middle = undefined;
    this.motion.reset();
  }

  /** Pixels in a meter */
  private scale (wall: Wall, width: number, height: number): number {
    return Math.min(width / (wall.width + 2 * SIDE), height / VIEW);
  }

  /** Where on the wall something on the page is */
  toWall ({ wall }: Game, clientX: number, clientY: number): Point {
    const box = this.canvas.getBoundingClientRect();
    const scale = this.scale(wall, box.width, box.height);
    return {
      x: (clientX - box.left - box.width / 2) / scale + wall.width / 2,
      y: (this.middle ?? 0) - (clientY - box.top - box.height / 2) / scale
    };
  }

  /** target is what a click or key would go for */
  draw (game: Game, elapsed: number, target?: Target): void {
    const { canvas: { width, height }, context } = this;
    const { wall, climbers, active } = game;
    if (width === 0 || height === 0) {
      return;
    }
    const scale = this.scale(wall, width, height);
    const tall = height / scale;
    this.wide = (wall.width + 2 * SIDE) * scale;
    this.follow(game, tall, elapsed);
    const middle = this.middle as number;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, width, height);
    context.setTransform(scale, 0, 0, -scale, width / 2 - wall.width / 2 * scale, height / 2 + middle * scale);
    context.fillStyle = '#4b5157';
    context.fillRect(-SIDE, 0, wall.width + 2 * SIDE, wall.height);

    for (const hold of wall.holds) {
      if (!game.gone.has(hold)) {
        this.hold(game, hold);
      }
      if (hold === target || hold === game.aim) {
        this.outline(hold);
      }
    }

    this.motion.update(game, elapsed, reducedMotion());
    const { bodies, rope } = this.motion;
    climbers.forEach((each, i) => { this.rings(game, each, bodies[i], i === active); });
    if (target === 'swap') {
      this.ring(bodies[1 - active], RING, PICKED, 0.09);
    }
    this.line(rope.beads, game.safe ? ROPE_SAFE : ROPE_UNSAFE);
    bodies.forEach((body, i) => { drawFigure(context, body, this.looks[i]); });
    for (const stone of game.stones) {
      this.stone(stone, Math.min(middle + tall / 2, wall.height) - 0.3, game.time);
    }
    this.words(game);
  }

  /** The lives left, and what to do now */
  private words (game: Game): void {
    const { canvas: { width, height }, context } = this;
    const size = Math.round(Math.max(14 * devicePixelRatio, height / 40));
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.font = `${size}px system-ui, sans-serif`;
    context.textAlign = 'center';
    const text = hint(game);
    if (text !== '') {
      const wide = context.measureText(text).width + size;
      context.fillStyle = '#000000a0';
      context.fillRect(width / 2 - wide / 2, height - 2.2 * size, wide, 1.7 * size);
      context.fillStyle = '#fff';
      context.fillText(text, width / 2, height - size);
    }
    const left = width / 2 - this.wide / 2;
    for (let i = 0; i < LIVES; i++) {
      context.fillStyle = i < game.lives ? '#ffd23f' : '#00000060';
      context.beginPath();
      context.arc(left + size * (1 + 1.2 * i), size, size * 0.45, 0, 2 * Math.PI);
      context.fill();
    }
  }

  /** The view stays with the higher climber, who doesn't move for a swing, unless that would lose sight of the other on the wall */
  private focus (climbers: readonly [Climber, Climber]): number {
    const [low, high] = [...climbers].sort((a, b) => a.y - b.y);
    return high.hold !== null && low.hold === null ? high.y - ABOVE : Math.min(high.y - ABOVE, low.y + BELOW);
  }

  private follow ({ climbers, wall }: Game, tall: number, elapsed: number): void {
    const aim = this.focus(climbers);
    const goal = tall >= wall.height ? wall.height / 2 : Math.min(wall.height - tall / 2, Math.max(tall / 2, aim));
    this.middle = this.middle === undefined ? goal : goal + (this.middle - goal) * Math.exp(-FOLLOW * elapsed);
  }

  private hold (game: Game, hold: Hold): void {
    const { context } = this;
    const { x, y, kind, half = 0 } = hold;
    const reachable = game.canReach(hold);
    const { climber: { air }, partner } = game;
    const swings = air === 'lowering' || air === 'swinging' || air === 'flying';
    context.globalAlpha = swings && partner.hold !== null && !spans(partner, hold) ? BEYOND : 1;
    context.beginPath();
    if (kind === 'ledge') {
      context.fillStyle = reachable ? '#e3e6e8' : '#8b9299';
      context.rect(x - half, y - LEDGE_TOP - 0.2, 2 * half, 0.2);
    } else if (kind === 'solid') {
      context.fillStyle = reachable ? '#e3e6e8' : '#8b9299';
      context.arc(x, y, 0.18, 0, 2 * Math.PI);
    } else if (kind === 'loose') {
      // A wedge, that shakes more the sooner it goes
      const shake = 0.07 * (game.strain.get(hold) ?? 0) / LOOSE;
      const dx = x + shake * Math.sin(game.time * 70);
      context.fillStyle = reachable ? '#ffab6b' : '#a3704a';
      context.moveTo(dx - 0.24, y + 0.18);
      context.lineTo(dx + 0.24, y + 0.18);
      context.lineTo(dx, y - 0.24);
    } else {
      // In pieces already
      context.fillStyle = reachable ? '#e6d9a8' : '#968c68';
      for (const [dx, dy] of [[-0.12, 0.1], [0.12, 0.1], [-0.12, -0.12], [0.12, -0.12]]) {
        context.rect(x + dx - 0.09, y + dy - 0.09, 0.18, 0.18);
      }
    }
    context.fill();
    context.globalAlpha = 1;
  }

  /** Round a hold, or all along a ledge */
  private outline (hold: Hold): void {
    const { context } = this;
    const { x, y, half = 0 } = hold;
    if (hold.kind === 'ledge') {
      context.strokeStyle = PICKED;
      context.lineWidth = 0.09;
      context.strokeRect(x - half - 0.1, y - LEDGE_TOP - 0.3, 2 * half + 0.2, 0.4);
    } else {
      this.ring(hold, 0.36, PICKED, 0.09);
    }
  }

  /** Shows who's active, and the grip they have left. With someone on their rope, a mark shows what pulling them up takes. */
  private rings (game: Game, climber: Climber, body: Body, active: boolean): void {
    const { grip } = climber;
    const carrying = game.out && climber === game.partner;
    const end = (part: number): number => Math.PI / 2 - 2 * Math.PI * Math.max(0, part);
    const { context } = this;
    if (active) {
      this.ring(body, RING);
    }
    if (grip < 1) {
      context.strokeStyle = (carrying ? !game.canPullUp : grip < 0.4) ? '#ff4d4d' : '#7ddc7d';
      context.lineWidth = 0.1;
      context.beginPath();
      context.arc(body.x, body.y, RING + 0.12, Math.PI / 2, end(grip), true);
      context.stroke();
    }
    if (carrying) {
      const [cos, sin] = [Math.cos(end(game.haulCost)), Math.sin(end(game.haulCost))];
      context.strokeStyle = '#fff';
      context.lineWidth = 0.06;
      context.beginPath();
      context.moveTo(body.x + (RING + 0.02) * cos, body.y + (RING + 0.02) * sin);
      context.lineTo(body.x + (RING + 0.24) * cos, body.y + (RING + 0.24) * sin);
      context.stroke();
    }
  }

  /** Dust at the top of the view shows where one is about to fall */
  private stone ({ x, y, wait }: Stone, top: number, time: number): void {
    const { context } = this;
    context.beginPath();
    if (wait > 0) {
      context.fillStyle = '#ffd9b0';
      for (let i = 0; i < 5; i++) {
        const fallen = (time * 1.5 + i * 0.37) % 1;
        context.rect(x + (i - 2) * 0.13, top - fallen, 0.09, 0.09);
      }
    } else {
      context.fillStyle = '#1f2326';
      context.strokeStyle = '#d0c4b4';
      context.lineWidth = 0.05;
      context.arc(x, y, 0.2, 0, 2 * Math.PI);
      context.stroke();
    }
    context.fill();
  }

  /** A smooth line through the middle of each piece */
  private line (points: readonly Point[], color: string): void {
    const { context } = this;
    context.strokeStyle = color;
    context.lineWidth = 0.07;
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i++) {
      const [{ x, y }, next] = [points[i], points[i + 1]];
      context.quadraticCurveTo(x, y, (x + next.x) / 2, (y + next.y) / 2);
    }
    const { x, y } = points[points.length - 1];
    context.lineTo(x, y);
    context.stroke();
  }

  private ring ({ x, y }: Point, radius: number, color = '#fff', width = 0.05): void {
    const { context } = this;
    context.strokeStyle = color;
    context.lineWidth = width;
    context.beginPath();
    context.arc(x, y, radius, 0, 2 * Math.PI);
    context.stroke();
  }
}
