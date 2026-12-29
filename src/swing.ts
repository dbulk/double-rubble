import { SIDE, type Point, type Wall } from './wall.ts';

// Meters and seconds
export const GRAVITY = 9.8;
const RUN = 5; // how hard someone swinging runs
const WHIP = 9; // and round a spike, which throws them higher than any plain swing
const PUSH_OFF = 2;
const WIDEST = 1.35; // radians, as far as running gets them
const HIGHEST = 1.8; // and round a spike
const EDGE = SIDE - 0.3; // how far past the sides of the wall anyone gets
const BOUNCE = 0.5; // the speed left when they do
const LEAST = 0.8; // of the rope past a spike, or it doesn't catch

/** Angles are from straight down, in radians */
export interface Swing {
  angle: number
  /** Radians a second */
  speed: number
  /** What the rope has caught on */
  spike: Point | null
  /** Which way they were going then, left (-1) or right (1) */
  side: number
}

export interface Moving { x: number, y: number, vx: number, vy: number }

export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

const angleTo = (from: Point, to: Point): number => Math.atan2(to.x - from.x, from.y - to.y);

export const startSwing = (rope: number, direction: number): Swing => ({ angle: 0, speed: direction * PUSH_OFF / rope, spike: null, side: 1 });

/** What they go round, and how much rope there is from there */
export const pivot = (anchor: Point, rope: number, { spike }: Swing): { at: Point, length: number } =>
  spike === null ? { at: anchor, length: rope } : { at: spike, length: rope - distance(anchor, spike) };

/** Where a swing has got to, and how fast that is */
export function onRope (anchor: Point, rope: number, swing: Swing): Moving {
  const { at, length } = pivot(anchor, rope, swing);
  const { angle, speed } = swing;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  return { x: at.x + length * sin, y: at.y - length * cos, vx: length * speed * cos, vy: length * speed * sin };
}

/**
 * Someone running to and fro on the end of a rope. They only add speed until the swing is as wide as it gets.
 * Returns whether the rope has just caught on a spike.
 */
export function stepSwing (swing: Swing, anchor: Point, rope: number, { width, spikes }: Pick<Wall, 'width' | 'spikes'>, dt: number): boolean {
  const { at, length } = pivot(anchor, rope, swing);
  const before = swing.angle;
  const cos = Math.cos(before) - swing.speed ** 2 * length / (2 * GRAVITY);
  const [widest, hard] = swing.spike === null ? [WIDEST, RUN] : [HIGHEST, WHIP];
  const run = cos > Math.cos(widest) ? Math.sign(swing.speed) * hard : 0;
  swing.speed += (run - GRAVITY * Math.sin(before)) / length * dt;
  swing.angle += swing.speed * dt;
  if (Math.abs(swing.angle) > HIGHEST) {
    swing.angle = Math.sign(swing.angle) * HIGHEST;
    swing.speed = 0;
  }
  // From far out to a side they come off the edge of the wall, the same as in flight
  const x = at.x + length * Math.sin(swing.angle);
  const out = x < -EDGE ? -1 : x > width + EDGE ? 1 : 0;
  if (out !== 0 && swing.speed * Math.cos(swing.angle) * out > 0) {
    swing.speed *= -BOUNCE;
  }
  // They keep their pace when the rope gets shorter or longer, and so turn faster or slower
  if (swing.spike !== null) {
    if (swing.side * (swing.angle - angleTo(anchor, swing.spike)) < 0) {
      swing.speed *= length / rope;
      swing.spike = null;
    }
    return false;
  }
  const spike = spikes.find((each) => {
    const angle = angleTo(anchor, each);
    return each.y < anchor.y && rope - distance(anchor, each) >= LEAST && (before - angle) * (swing.angle - angle) <= 0;
  });
  if (spike === undefined) {
    return false;
  }
  swing.spike = spike;
  swing.side = Math.sign(swing.speed);
  swing.speed *= rope / pivot(anchor, rope, swing).length;
  return true;
}

export function stepFlight (body: Moving, width: number, dt: number): void {
  body.vy -= GRAVITY * dt;
  body.x += body.vx * dt;
  body.y += body.vy * dt;
  if (body.x < -EDGE || body.x > width + EDGE) {
    body.x = Math.min(width + EDGE, Math.max(-EDGE, body.x));
    body.vx *= -BOUNCE;
  }
}
