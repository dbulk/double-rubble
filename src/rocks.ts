import { LOOSE, type Game, type Stone } from './game.ts';
import { LEDGE_TOP } from './motion.ts';
import { seeded } from './random.ts';
import type { Hold, Point } from './wall.ts';

type Context = CanvasRenderingContext2D;

const EDGE = '#23282d';
const SNOW = '#f4f8fc';

/** The body of a rock and the side of it that's lit. Bright is for a hold that can be reached. */
const COLORS = {
  solid: { bright: ['#d3dae0', '#ffffff'], dull: ['#96a0aa', '#b7c0c8'] },
  loose: { bright: ['#f08c45', '#ffc08a'], dull: ['#ab6a3d', '#c98a58'] },
  crumbling: { bright: ['#e0cb7c', '#fbf0bd'], dull: ['#a39560', '#c0b27e'] }
} as const;

function fill (context: Context, points: readonly Point[], color: string, edge = 0): void {
  context.beginPath();
  points.forEach(({ x, y }) => { context.lineTo(x, y); });
  context.closePath();
  if (edge > 0) {
    context.strokeStyle = EDGE;
    context.lineWidth = edge;
    context.lineJoin = 'round';
    context.stroke();
  }
  context.fillStyle = color;
  context.fill();
}

/** Corners round a point, the same every time for a seed */
function lump (x: number, y: number, size: number, seed: number, corners = 7): Point[] {
  const random = seeded(seed);
  return Array.from({ length: corners }, (_, i) => {
    const angle = 2 * Math.PI * (i + 0.5 * random()) / corners;
    const far = size * (0.82 + 0.3 * random());
    return { x: x + far * Math.cos(angle), y: y + far * Math.sin(angle) };
  });
}

/** The same corners nearer to the top left, where the light comes from */
const lit = (points: readonly Point[], { x, y }: Point, size: number): Point[] =>
  points.map((each) => ({ x: x + (each.x - x) * 0.6 - size * 0.18, y: y + (each.y - y) * 0.6 + size * 0.2 }));

const seedOf = ({ x, y }: Hold): number => Math.round(x * 100 + y * 7000);

/** A hold as it is now */
export function drawHold (context: Context, game: Game, hold: Hold): void {
  const reachable = game.canReach(hold);
  if (hold.kind === 'ledge') {
    drawLedge(context, game, hold, reachable);
  } else {
    // What's loose shakes more the sooner it goes
    drawRock(context, hold, reachable, 0.07 * (game.strain.get(hold) ?? 0) / LOOSE * Math.sin(game.time * 70));
  }
}

/** Each kind has a shape of its own, not only a color. aside is how far a loose one has moved. */
export function drawRock (context: Context, hold: Hold, reachable: boolean, aside = 0): void {
  const { x, y, kind } = hold;
  if (kind === 'ledge') {
    return;
  }
  const [body, light] = COLORS[kind][reachable ? 'bright' : 'dull'];
  if (kind === 'solid') {
    const size = 0.19 + 0.08 * seeded(seedOf(hold) + 9)();
    const points = lump(x, y, size, seedOf(hold));
    fill(context, points, body, 0.09);
    fill(context, lit(points, hold, size), light);
  } else if (kind === 'loose') {
    // A wedge that only just sits there
    const at = x + aside;
    fill(context, [{ x: at - 0.27, y: y + 0.14 }, { x: at - 0.1, y: y + 0.22 }, { x: at + 0.27, y: y + 0.17 }, { x: at + 0.03, y: y - 0.28 }], body, 0.09);
    fill(context, [{ x: at - 0.25, y: y + 0.13 }, { x: at - 0.1, y: y + 0.2 }, { x: at + 0.05, y: y + 0.12 }, { x: at + 0.02, y: y - 0.22 }], light);
  } else {
    // In pieces already
    for (const [i, [dx, dy, size]] of [[-0.13, 0.1, 0.13], [0.13, 0.12, 0.12], [-0.1, -0.13, 0.12], [0.14, -0.11, 0.13]].entries()) {
      const middle = { x: x + dx, y: y + dy };
      const points = lump(middle.x, middle.y, size, seedOf(hold) + i, 5);
      fill(context, points, body, 0.07);
      fill(context, lit(points, middle, size), light);
    }
  }
}

function drawLedge (context: Context, game: Game, hold: Hold, reachable: boolean): void {
  const { x, y, half = 0 } = hold;
  const { holds } = game.wall;
  const top = y - LEDGE_TOP;
  const last = hold === holds[holds.length - 1];
  if (hold === holds[0]) { // it's the snow at the bottom
    drawTent(context, x - half * 0.68, top, hold === game.camp);
    return;
  }
  if (last) {
    drawFlag(context, x + half - 0.15, top);
  } else {
    drawTent(context, x, top, hold === game.camp);
  }
  const [body, light] = COLORS.solid[reachable ? 'bright' : 'dull'];
  fill(context, [
    { x: x - half, y: top }, { x: x + half, y: top }, { x: x + half * 0.85, y: top - 0.2 }, { x: x + half * 0.3, y: top - 0.27 },
    { x: x - half * 0.1, y: top - 0.4 }, { x: x - half * 0.6, y: top - 0.24 }
  ], body, 0.09);
  fill(context, [{ x: x - half, y: top }, { x: x + half * 0.1, y: top }, { x: x - half * 0.15, y: top - 0.32 }, { x: x - half * 0.6, y: top - 0.2 }], light);
  context.strokeStyle = reachable ? SNOW : '#c6d0db';
  context.lineWidth = 0.1;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(x - half, top - 0.02);
  context.lineTo(x + half, top - 0.02);
  context.stroke();
}

/** Lit from inside at the camp they go back to */
function drawTent (context: Context, x: number, y: number, isCamp: boolean): void {
  const [front, side] = isCamp ? ['#ffd884', '#f2a93b'] : ['#b98a45', '#8f6a38'];
  fill(context, [{ x: x - 0.62, y }, { x: x - 0.12, y: y + 0.72 }, { x: x + 0.42, y: y + 0.66 }, { x: x + 0.72, y }], side, 0.08);
  fill(context, [{ x: x - 0.6, y }, { x: x - 0.12, y: y + 0.68 }, { x: x + 0.3, y }], front);
  fill(context, [{ x: x - 0.28, y }, { x: x - 0.12, y: y + 0.5 }, { x: x + 0.04, y }], isCamp ? '#a8622a' : '#4d3c28');
}

function drawFlag (context: Context, x: number, y: number): void {
  const line = (color: string, width: number): void => {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x, y + 1.25);
    context.stroke();
  };
  line(EDGE, 0.12);
  line('#c9a46a', 0.05);
  fill(context, [{ x, y: y + 1.25 }, { x: x + 0.6, y: y + 1.08 }, { x, y: y + 0.88 }], '#e0475b', 0.07);
}

/** A stone on its way down, turning as it falls */
export function drawStone (context: Context, { x, y }: Stone, time: number): void {
  context.save();
  context.translate(x, y);
  context.rotate(time * 5);
  const points = lump(0, 0, 0.23, 4, 6);
  context.beginPath();
  points.forEach((each) => { context.lineTo(each.x, each.y); });
  context.closePath();
  context.strokeStyle = '#f0e2cf'; // a light edge, to stand out from the rock
  context.lineWidth = 0.1;
  context.lineJoin = 'round';
  context.stroke();
  context.fillStyle = '#3a302a';
  context.fill();
  context.restore();
}
