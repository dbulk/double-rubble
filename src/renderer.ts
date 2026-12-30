import { reducedMotion } from '@dbulk/game-shell';
import { drawFigure, type Look } from './figure.ts';
import { LIVES, SLIP, spans, type Climber, type Game, type Stone } from './game.ts';
import { hint, type Target, type Using } from './input.ts';
import { LEDGE_TOP, Motion, type Body } from './motion.ts';
import { Mountain } from './mountain.ts';
import { drawHold, drawSpike, drawStone } from './rocks.ts';
import { SIDE, type Hold, type Point, type Wall } from './wall.ts';

const PICKED = '#ffe98a';
const RING = 0.5; // meters, round the active climber
const VIEW = 9; // meters of wall that always show, from bottom to top
const ACROSS = 10; // and from side to side, which is enough for a swing. A narrow box follows the climbers sideways too.
const MARGIN = 0.8; // between a climber and the side of the view
const BELOW = 3.7; // meters from the middle of the view to the lower climber, at most
const ABOVE = 1; // and to the higher one, which leaves room for the longest swing
const BASE = 1.4; // meters of snow that show below the wall, with room for the hint
const FOLLOW = 4; // how fast the view catches up with the climbers
const LIGHT = 0.8; // and the light, which is slower
const ROPE_SAFE = '#ffd23f';
const ROPE_UNSAFE = '#ff4d4d';

/** Draws the part of the wall the climbers are on. The canvas is kept at the size it's shown at. */
export class Renderer {
  readonly canvas = document.createElement('canvas');
  looks: readonly [Look, Look];
  private readonly context = this.canvas.getContext('2d') as CanvasRenderingContext2D;
  private readonly motion = new Motion();
  private climbed: number | undefined; // how high the higher climber is, which sets the time of day
  private mountain: Mountain | undefined;
  private scenery: Wall | undefined; // what that was made for
  /** Pixels at the bottom that the rope button takes. A tall box has the snow go up that far, to keep the button off the holds. */
  covered = 0;
  private middle: number | undefined; // how far up the wall the view is
  private center = 0; // and across
  /** Has the hints fit how they play */
  using: Using = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';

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
    this.climbed = undefined;
    this.motion.reset();
  }

  /** Pixels in a meter */
  private scale (wall: Wall, width: number, height: number): number {
    return Math.min(width / Math.min(ACROSS, wall.width + 2 * SIDE), height / VIEW);
  }

  /** How many meters a number of pixels on the page is */
  meters ({ wall }: Game, pixels: number): number {
    const { clientWidth, clientHeight } = this.canvas;
    return clientWidth === 0 || clientHeight === 0 ? 0 : pixels / this.scale(wall, clientWidth, clientHeight);
  }

  /** Where on the wall something on the page is */
  toWall ({ wall }: Game, clientX: number, clientY: number): Point {
    const box = this.canvas.getBoundingClientRect();
    const scale = this.scale(wall, box.width, box.height);
    return {
      x: (clientX - box.left - box.width / 2) / scale + this.center,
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
    this.follow(game, tall, width / scale, elapsed);
    const middle = this.middle as number;
    const { center } = this;
    context.setTransform(1, 0, 0, 1, 0, 0);
    if (this.mountain === undefined || this.scenery !== wall) {
      this.mountain = new Mountain(wall);
      this.scenery = wall;
    }
    const up = Math.max(0, Math.min(1, (this.climbed as number) / wall.holds[wall.holds.length - 1].y));
    this.mountain.drawFar(context, width, height, up, reducedMotion() ? 0 : game.time);
    context.setTransform(scale, 0, 0, -scale, width / 2 - center * scale, height / 2 + middle * scale);
    const half = width / 2 / scale;
    this.mountain.drawFace(context, scale, up, center - half, center + half, middle - tall / 2, middle + tall / 2);
    wall.spikes.forEach((spike) => { drawSpike(context, spike); });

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
    const text = hint(game, this.using);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.font = `${size}px system-ui, sans-serif`;
    context.textAlign = 'center';
    // Smaller if a narrow box has no room for it
    const fits = Math.min(1, (width - 2 * size) / Math.max(1, context.measureText(text).width));
    context.font = `${size * fits}px system-ui, sans-serif`;
    if (text !== '') {
      const wide = context.measureText(text).width + size;
      context.fillStyle = '#000000a0';
      context.fillRect(width / 2 - wide / 2, height - 2.2 * size, wide, 1.7 * size);
      context.fillStyle = '#fff';
      context.fillText(text, width / 2, height - size);
    }
    // On the right, as the header is on the left in a wide box
    for (let i = 0; i < LIVES; i++) {
      context.fillStyle = i < game.lives ? '#ffd23f' : '#00000060';
      context.beginPath();
      context.arc(width - size * (1 + 1.2 * (LIVES - 1 - i)), size, size * 0.45, 0, 2 * Math.PI);
      context.fill();
      context.strokeStyle = '#23282d';
      context.lineWidth = size * 0.12;
      context.stroke();
    }
  }

  /** The view stays with the higher climber, who doesn't move for a swing, unless that would lose sight of the other on the wall */
  private focus (climbers: readonly [Climber, Climber]): number {
    const [low, high] = [...climbers].sort((a, b) => a.y - b.y);
    return high.hold !== null && low.hold === null ? high.y - ABOVE : Math.min(high.y - ABOVE, low.y + BELOW);
  }

  /** How far across the view is, with the higher climber in the middle and as much as there's room for of the other */
  private across ({ climbers, wall }: Game, wide: number): number {
    const [low, high] = [...climbers].sort((a, b) => a.y - b.y);
    const room = wide / 2 - MARGIN;
    const middle = low.hold === null ? high.x : Math.min(low.x + room, Math.max(low.x - room, high.x));
    const most = wall.width / 2 + SIDE - wide / 2; // from the middle of the wall
    return wall.width / 2 + Math.max(-Math.max(0, most), Math.min(Math.max(0, most), middle - wall.width / 2));
  }

  private follow (game: Game, tall: number, wide: number, elapsed: number): void {
    const { climbers, wall } = game;
    const aim = this.focus(climbers);
    const base = Math.max(BASE, Math.min(tall - VIEW, this.meters(game, this.covered)));
    const goal = tall >= wall.height + base ? (wall.height - base) / 2 : Math.min(wall.height - tall / 2, Math.max(tall / 2 - base, aim));
    const highest = Math.max(...climbers.map(({ y }) => y));
    this.climbed = this.climbed === undefined ? highest : highest + (this.climbed - highest) * Math.exp(-LIGHT * elapsed);
    const aside = this.across(game, wide);
    this.center = this.middle === undefined ? aside : aside + (this.center - aside) * Math.exp(-FOLLOW * elapsed);
    this.middle = this.middle === undefined ? goal : goal + (this.middle - goal) * Math.exp(-FOLLOW * elapsed);
  }

  private hold (game: Game, hold: Hold): void {
    const { context } = this;
    const { climber: { air }, partner } = game;
    const swings = air === 'lowering' || air === 'swinging' || air === 'flying';
    drawHold(context, game, hold, swings && partner.hold !== null && !spans(partner, hold));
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
    const { grip, slips } = climber;
    const carrying = game.out && climber === game.partner;
    const end = (part: number): number => Math.PI / 2 - 2 * Math.PI * Math.max(0, part);
    const { context } = this;
    if (slips !== null && climber.hold !== null) { // it closes in on the hand that's slipping
      this.ring(climber.hold, 0.3 + 0.7 * slips / SLIP, '#ff4d4d', 0.09);
      return;
    }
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
  private stone (stone: Stone, top: number, time: number): void {
    const { context } = this;
    if (stone.wait <= 0) {
      drawStone(context, stone, time);
      return;
    }
    context.fillStyle = '#ffd9b0';
    context.beginPath();
    for (let i = 0; i < 5; i++) {
      const fallen = (time * 1.5 + i * 0.37) % 1;
      context.rect(stone.x + (i - 2) * 0.13, top - fallen, 0.09, 0.09);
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
