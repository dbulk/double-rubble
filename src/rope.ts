import { distance } from './swing.ts';
import type { Point } from './wall.ts';

const PIECES = 18;
const GRAVITY = 9.8;
const STEP = 1 / 240;
const TIGHTEN = 30; // passes a step, enough for a taut rope to look taut
const DRAG = 1.2; // speed lost a second, as a share
const CALM_DRAG = 9;
const TIE = 0.12; // seconds for a loose end to get back to someone

interface Bead { x: number, y: number, oldX: number, oldY: number }

const bead = (x: number, y: number): Bead => ({ x, y, oldX: x, oldY: y });

/** A rope between two points, only for show: the rules know just how long it is */
export class Rope {
  readonly beads: Bead[] = [];
  private tied = 1; // from 0, when the far end has come loose, to 1

  /** Straight from one point to the other, and still */
  lay (from: Point, to: Point): void {
    this.tied = 1;
    this.beads.length = 0;
    for (let i = 0; i <= PIECES; i++) {
      const part = i / PIECES;
      this.beads.push(bead(from.x + (to.x - from.x) * part, from.y + (to.y - from.y) * part));
    }
  }

  /** Straight to a point it's caught on, and straight on from there */
  layRound (from: Point, over: Point, to: Point): void {
    const [near, far] = [distance(from, over), distance(over, to)];
    const turn = Math.max(1, Math.min(PIECES - 1, Math.round(PIECES * near / (near + far)))); // the bead on the spike
    this.lay(from, to);
    this.beads.forEach((each, i) => {
      const [a, b, part] = i <= turn ? [from, over, i / turn] : [over, to, (i - turn) / (PIECES - turn)];
      Object.assign(each, bead(a.x + (b.x - a.x) * part, a.y + (b.y - a.y) * part));
    });
  }

  /** Swaps the ends, as only the far one can come loose */
  turn (): void {
    this.beads.reverse();
    this.tied = 1;
  }

  /** Moves the ends to where they are now, and the rest after them. The far end only if it's held. */
  update (from: Point, to: Point, length: number, held: boolean, elapsed: number, calm: boolean): void {
    if (elapsed === 0) {
      return;
    }
    const steps = Math.ceil(elapsed / STEP);
    const dt = elapsed / steps;
    const first = this.beads[0];
    const last = this.beads[PIECES];
    const keep = Math.exp(-(calm ? CALM_DRAG : DRAG) * dt);
    this.tied = held ? Math.min(1, this.tied + elapsed / TIE) : 0;
    for (let left = steps; left > 0; left--) {
      for (const each of this.beads) {
        const [x, y] = [each.x, each.y];
        each.x += (x - each.oldX) * keep;
        each.y += (y - each.oldY) * keep - GRAVITY * dt * dt;
        each.oldX = x;
        each.oldY = y;
      }
      // An equal part of the way each step, so the ends don't jerk
      first.x = first.oldX + (from.x - first.oldX) / left;
      first.y = first.oldY + (from.y - first.oldY) / left;
      if (held) {
        const part = this.tied / left;
        last.x = last.oldX + (to.x - last.oldX) * part;
        last.y = last.oldY + (to.y - last.oldY) * part;
      }
      this.tighten(length / PIECES, held);
    }
  }

  /** Pulls together what's too far apart. A rope can't push. */
  private tighten (most: number, held: boolean): void {
    for (let pass = 0; pass < TIGHTEN; pass++) {
      for (let i = 0; i < PIECES; i++) {
        const [a, b] = [this.beads[i], this.beads[i + 1]];
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const apart = Math.hypot(dx, dy);
        if (apart <= most) {
          continue;
        }
        const [aFixed, bFixed] = [i === 0, held && i + 1 === PIECES];
        const over = (apart - most) / apart * (aFixed || bFixed ? 1 : 0.5);
        if (!aFixed) {
          a.x += dx * over;
          a.y += dy * over;
        }
        if (!bFixed) {
          b.x -= dx * over;
          b.y -= dy * over;
        }
      }
    }
  }
}
