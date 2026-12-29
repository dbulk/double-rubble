import type { Point } from './wall.ts';

// Meters. A figure's place is the middle of its back, where the rope is tied.
export const CHEST = 0.17; // up from there, and the hips as far down
export const ARM = 0.54;
export const LEG = 0.6;
const SHOULDER = 0.09; // to each side
const HIP = 0.06;
const BOOT = 0.09; // from heel to toe, before its round ends
export const EDGE = 0.07; // the dark line around it all, which shows it up against the rock

export const DARK = '#1f2326';

/** What someone wears, and how they're built. Everyone's arms and legs are as long, as the holds are set out for that. */
export interface Look {
  /** What it's kept as in the browser */
  id: string
  /** For who can't see it, by what they wear */
  label: string
  jacket: string
  /** The belt and seams */
  trim: string
  trousers: string
  boots: string
  mitts: string
  pack: string
  /** How thick the body and limbs are */
  body: number
  limb: number
  /** From the chest up to the middle of the head */
  neck: number
  /** Draws the head around 0, 0, looking towards x */
  head: (context: CanvasRenderingContext2D) => void
}

/** Where a hand or foot is, and which way its elbow or knee points */
export interface Limb { x: number, y: number, bendX: number, bendY: number }

/** Left before right */
export interface Figure extends Point {
  /** Radians the body is turned clockwise from upright */
  lean: number
  hands: [Limb, Limb]
  feet: [Limb, Limb]
  /** Which way they look, left (-1) or right (1) */
  facing: number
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

export function stroke (context: CanvasRenderingContext2D, points: Point[], width: number, color: string): void {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.beginPath();
  points.forEach(({ x, y }) => { context.lineTo(x, y); });
  context.stroke();
}

export function dot (context: CanvasRenderingContext2D, { x, y }: Point, radius: number, color: string): void {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
  context.fill();
}

/** A filled shape with the dark line around it, or with none of that for a part of something bigger */
export function shape (context: CanvasRenderingContext2D, color: string, draw: () => void, edge = EDGE): void {
  context.beginPath();
  draw();
  if (edge > 0) {
    context.strokeStyle = DARK;
    context.lineWidth = edge;
    context.stroke();
  }
  context.fillStyle = color;
  context.fill();
}

/** Draws someone, in meters */
export function drawFigure (context: CanvasRenderingContext2D, figure: Figure, look: Look): void {
  const { facing } = figure;
  const { body, limb, jacket, trim, trousers, boots, mitts } = look;
  const up = upward(figure.lean);
  const at = (along: number, aside: number): Point => ({ x: figure.x + up.x * along + up.y * aside, y: figure.y + up.y * along - up.x * aside });
  const limbs = (ends: [Limb, Limb], along: number, aside: number, length: number): Point[][] => ends.map((end, i) => {
    const from = at(along, i === 0 ? -aside : aside);
    return [from, ...bend(from, end, length)];
  });
  const legs = limbs(figure.feet, -CHEST, HIP, LEG);
  const arms = limbs(figure.hands, CHEST, SHOULDER, ARM);
  const feet = legs.map(([, , { x, y }]) => [{ x, y }, { x: x + up.y * facing * BOOT, y: y - up.x * facing * BOOT }]);
  const back = [at(-CHEST, 0), at(CHEST, 0)];
  /** Draws with x the way they look and y up along the body, from a point on it */
  const along = (from: number, draw: () => void): void => {
    const { x, y } = at(from, 0);
    context.save();
    context.transform(up.y * facing, -up.x * facing, up.x, up.y, x, y);
    draw();
    context.restore();
  };

  context.lineCap = 'round';
  context.lineJoin = 'round';
  along(0, () => { drawPack(context, look); });
  [...legs, ...arms].forEach((each) => { stroke(context, each, limb + EDGE, DARK); });
  feet.forEach((foot) => { stroke(context, foot, limb + 0.02 + EDGE, DARK); });
  stroke(context, back, body + EDGE, DARK);
  legs.forEach((leg) => { stroke(context, leg, limb, trousers); });
  feet.forEach((foot) => { stroke(context, foot, limb + 0.02, boots); });
  stroke(context, back, body, jacket);
  along(0, () => {
    const half = body / 2 - 0.02;
    stroke(context, [{ x: -half, y: -CHEST + 0.03 }, { x: half, y: -CHEST + 0.03 }], 0.04, trim);
    stroke(context, [{ x: -half * 0.5, y: CHEST + 0.06 }, { x: -half * 0.8, y: -0.04 }], 0.04, look.pack); // a strap
  });
  along(CHEST + look.neck, () => { look.head(context); });
  arms.forEach((arm) => {
    stroke(context, arm, limb + 0.03, trim); // shows an arm in front of the body
    stroke(context, arm, limb, jacket);
    dot(context, arm[2], limb / 2 + 0.015, mitts);
  });
}

/** On their back, with a bedroll on top */
function drawPack (context: CanvasRenderingContext2D, { body, pack }: Look): void {
  const [near, far] = [-body / 2 + 0.06, -body / 2 - 0.14];
  shape(context, pack, () => { context.rect(far, -0.17, near - far, 0.36); });
  stroke(context, [{ x: far + 0.03, y: 0.03 }, { x: near, y: 0.03 }], 0.03, DARK);
  dot(context, { x: far + 0.09, y: 0.23 }, 0.075 + EDGE / 2, DARK);
  dot(context, { x: far + 0.09, y: 0.23 }, 0.075, '#8c6f9c');
}
