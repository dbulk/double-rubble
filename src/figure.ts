import type { Point } from './wall.ts';

// Meters. A figure's place is the middle of its back, where the rope is tied.
export const CHEST = 0.17; // up from there, and the hips as far down
export const ARM = 0.54;
export const LEG = 0.6;
const NECK = 0.25;
const HEAD = 0.14;
const SHOULDER = 0.09; // to each side
const HIP = 0.06;
const LIMB = 0.12; // how thick
const EDGE = 0.07; // the dark line around it all, which shows it up against the rock

const DARK = '#1f2326';
const LEGS = '#cfc7b4';
const SKIN = '#f0c8a0';

/** Where a hand or foot is, and which way its elbow or knee points */
export interface Limb { x: number, y: number, bendX: number, bendY: number }

/** Left before right */
export interface Figure extends Point {
  /** Radians the body is turned clockwise from upright */
  lean: number
  hands: [Limb, Limb]
  feet: [Limb, Limb]
}

/** Up along a body, for how far it leans */
export const upward = (lean: number): Point => ({ x: Math.sin(lean), y: Math.cos(lean) });

/** Where an elbow or knee is, and the end of the limb, which goes no further than it's long */
export function bend (from: Point, { x, y, bendX, bendY }: Limb, length: number): [Point, Point] {
  const far = Math.hypot(x - from.x, y - from.y);
  const [dx, dy] = far < 0.001 ? [0, -1] : [(x - from.x) / far, (y - from.y) / far];
  const straight = Math.min(length, far);
  const out = Math.sqrt(length ** 2 - straight ** 2) / 2 * Math.max(-1, Math.min(1, 2 * (dx * bendY - dy * bendX)));
  return [
    { x: from.x + dx * straight / 2 - dy * out, y: from.y + dy * straight / 2 + dx * out },
    { x: from.x + dx * straight, y: from.y + dy * straight }
  ];
}

function stroke (context: CanvasRenderingContext2D, points: Point[], width: number, color: string): void {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.beginPath();
  points.forEach(({ x, y }) => { context.lineTo(x, y); });
  context.stroke();
}

function dot (context: CanvasRenderingContext2D, { x, y }: Point, radius: number, color: string): void {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
  context.fill();
}

/** Draws someone, in meters */
export function drawFigure (context: CanvasRenderingContext2D, figure: Figure, jacket: string): void {
  const up = upward(figure.lean);
  const at = (along: number, aside: number): Point => ({ x: figure.x + up.x * along + up.y * aside, y: figure.y + up.y * along - up.x * aside });
  const limbs = (ends: [Limb, Limb], along: number, aside: number, length: number): Point[][] => ends.map((end, i) => {
    const from = at(along, i === 0 ? -aside : aside);
    return [from, ...bend(from, end, length)];
  });
  const legs = limbs(figure.feet, -CHEST, HIP, LEG);
  const arms = limbs(figure.hands, CHEST, SHOULDER, ARM);
  const back = [at(-CHEST, 0), at(CHEST, 0)];
  const head = at(CHEST + NECK, 0);

  context.lineCap = 'round';
  context.lineJoin = 'round';
  [...legs, ...arms].forEach((limb) => { stroke(context, limb, LIMB + EDGE, DARK); });
  stroke(context, back, 0.28 + EDGE, DARK);
  legs.forEach((leg) => { stroke(context, leg, LIMB, LEGS); });
  stroke(context, back, 0.28, jacket);
  arms.forEach((arm) => {
    stroke(context, arm, LIMB, jacket);
    dot(context, arm[2], LIMB / 2, SKIN);
  });
  dot(context, head, HEAD + EDGE / 2, DARK);
  dot(context, head, HEAD, jacket);
}
