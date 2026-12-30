import { LOOSE, type Game, type Stone } from './game.ts';
import { LEDGE_TOP } from './motion.ts';
import { seeded } from './random.ts';
import type { Hold, Point } from './wall.ts';

type Context = CanvasRenderingContext2D;

const EDGE = '#23282d';
const SNOW = '#f4f8fc';

/** Bright is for a hold that can be reached, and dim for one that's out of the question */
type Shown = 'bright' | 'dull' | 'dim';

/** The body of a rock and the side of it that's lit */
const COLORS = {
  solid: { bright: ['#d3dae0', '#ffffff'], dull: ['#96a0aa', '#b7c0c8'], dim: ['#4f565e', '#5e666f'] },
  loose: { bright: ['#f08c45', '#ffc08a'], dull: ['#ab6a3d', '#c98a58'], dim: ['#5f4636', '#6e5341'] },
  crumbling: { bright: ['#e0cb7c', '#fbf0bd'], dull: ['#a39560', '#c0b27e'], dim: ['#565240', '#66614c'] }
} as const;
/** The front of a tent, its side and the way in */
const TENT = { lit: ['#ffd884', '#f2a93b', '#a8622a'], dark: ['#b98a45', '#8f6a38', '#4d3c28'], dim: ['#5c4c36', '#4b3f30', '#2f2a24'] } as const;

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

/** A hold as it is now. dimmed is for one the rope is too short for. */
export function drawHold (context: Context, game: Game, hold: Hold, dimmed: boolean): void {
  const shown = dimmed ? 'dim' : game.canReach(hold) ? 'bright' : 'dull';
  if (hold.kind === 'ledge') {
    drawLedge(context, game, hold, shown);
  } else {
    // What's loose shakes more the sooner it goes
    rock(context, hold, shown, 0.07 * (game.strain.get(hold) ?? 0) / LOOSE * Math.sin(game.time * 70));
  }
}

/** A hold with nobody to use it */
export function drawRock (context: Context, hold: Hold, reachable: boolean): void {
  rock(context, hold, reachable ? 'bright' : 'dull');
}

/** Each kind has a shape of its own, not only a color. aside is how far a loose one has moved. */
function rock (context: Context, hold: Hold, shown: Shown, aside = 0): void {
  const { x, y, kind } = hold;
  if (kind === 'ledge') {
    return;
  }
  const [body, light] = COLORS[kind][shown];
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

function drawLedge (context: Context, game: Game, hold: Hold, shown: Shown): void {
  const { x, y, half = 0 } = hold;
  const { holds } = game.wall;
  const top = y - LEDGE_TOP;
  const last = hold === holds[holds.length - 1];
  const tent = shown === 'dim' ? 'dim' : hold === game.camp ? 'lit' : 'dark';
  if (hold === holds[0]) { // it's the snow at the bottom
    drawTent(context, x - half * 0.68, top, tent);
    return;
  }
  if (last) {
    drawFlag(context, x + half - 0.15, top, shown === 'dim');
  } else {
    drawTent(context, x, top, tent);
  }
  const [body, light] = COLORS.solid[shown];
  fill(context, [
    { x: x - half, y: top }, { x: x + half, y: top }, { x: x + half * 0.85, y: top - 0.2 }, { x: x + half * 0.3, y: top - 0.27 },
    { x: x - half * 0.1, y: top - 0.4 }, { x: x - half * 0.6, y: top - 0.24 }
  ], body, 0.09);
  fill(context, [{ x: x - half, y: top }, { x: x + half * 0.1, y: top }, { x: x - half * 0.15, y: top - 0.32 }, { x: x - half * 0.6, y: top - 0.2 }], light);
  context.strokeStyle = { bright: SNOW, dull: '#c6d0db', dim: '#727b86' }[shown];
  context.lineWidth = 0.1;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(x - half, top - 0.02);
  context.lineTo(x + half, top - 0.02);
  context.stroke();
}

/** Lit from inside at the camp they go back to */
function drawTent (context: Context, x: number, y: number, tent: keyof typeof TENT): void {
  const [front, side, door] = TENT[tent];
  fill(context, [{ x: x - 0.62, y }, { x: x - 0.12, y: y + 0.72 }, { x: x + 0.42, y: y + 0.66 }, { x: x + 0.72, y }], side, 0.08);
  fill(context, [{ x: x - 0.6, y }, { x: x - 0.12, y: y + 0.68 }, { x: x + 0.3, y }], front);
  fill(context, [{ x: x - 0.28, y }, { x: x - 0.12, y: y + 0.5 }, { x: x + 0.04, y }], door);
}

function drawFlag (context: Context, x: number, y: number, dimmed: boolean): void {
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
  line(dimmed ? '#5f5341' : '#c9a46a', 0.05);
  fill(context, [{ x, y: y + 1.25 }, { x: x + 0.6, y: y + 1.08 }, { x, y: y + 0.88 }], dimmed ? '#6b3a44' : '#e0475b', 0.07);
}

/** A claw of rock for a rope to catch on, not a hand. The rope goes round it at the point, where others have left a sling. */
export function drawSpike (context: Context, { x, y }: Point): void {
  const at = (points: readonly (readonly [number, number])[]): Point[] => points.map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
  const line = (color: string, width: number, draw: () => void): void => {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineCap = 'round';
    context.beginPath();
    draw();
    context.stroke();
  };
  context.fillStyle = 'rgb(16 19 26 / .3)';
  context.beginPath();
  context.ellipse(x - 0.02, y - 0.2, 0.46, 0.34, 0, 0, 2 * Math.PI);
  context.fill();
  const sling = (): void => {
    context.moveTo(x - 0.1, y);
    context.quadraticCurveTo(x - 0.12, y - 0.4, x + 0.02, y - 0.58);
    context.quadraticCurveTo(x + 0.16, y - 0.4, x + 0.1, y);
  };
  fill(context, at([[-0.4, -0.12], [-0.3, 0.12], [-0.1, 0.3], [0.2, 0.42], [0.52, 0.42], [0.3, 0.26], [0.17, 0.06], [0.2, -0.14], [0.08, -0.32], [-0.22, -0.34]]), '#566079', 0.09);
  fill(context, at([[-0.35, -0.1], [-0.26, 0.1], [-0.08, 0.26], [0.2, 0.38], [0.44, 0.39], [0.18, 0.24], [0, 0.04], [-0.06, -0.14], [-0.2, -0.2]]), '#9fadc9');
  line(EDGE, 0.1, sling);
  line('#e2603f', 0.045, sling);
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
