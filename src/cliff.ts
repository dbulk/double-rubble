import { seeded } from './random.ts';
import { drawRock } from './rocks.ts';
import { LEDGE_TOP } from './motion.ts';
import type { Color } from './scenery.ts';
import { SIDE, type Hold, type Point, type Wall } from './wall.ts';

type Context = CanvasRenderingContext2D;

const BEYOND = 2.3; // meters of rock past where anyone can swing or fly to, for a wide view
const DEEP = 3; // and below the snow at the foot
const BARE = 1.5; // of nothing on either side of a picture, for an edge that sticks out
const CELL = 0.36; // meters, about the size of the smallest flat parts
const SHARPEST = 140; // pixels in a meter that it's drawn at, at most
const SECTION = 2; // meters of the face in one picture, few enough to paint one between frames
const OVERLAP = 0.1; // that each goes on under the one above, so no gap shows between them
const ROOM = 1.15; // meters of rock over any hold
const ROOM_ON_LEDGE = 0.45; // over one with someone on it, whose feet are lower

// How many there are in a square meter
const CRACKS = 0.21;
const STAINS = 0.08;
const TUFTS = 0.24;
const LIGHT: Point & { z: number } = { x: -0.52, y: 0.56, z: 0.64 }; // from the top left

const [DARK, MIDDLE, BRIGHT]: Color[] = [[38, 43, 51], [80, 88, 97], [122, 130, 138]];
const RUST: Color = [120, 92, 72];
const SNOW: Color = [226, 235, 244];

const mix = (a: Color, b: Color, part: number): Color => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * part) as unknown as Color;
const css = ([r, g, b]: Color, alpha = 1): string => `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)} / ${alpha})`;
const within = (value: number): number => Math.max(0, Math.min(1, value));

/** From 0 to 1 for a whole number of each */
function dice (x: number, y: number): number {
  const mixed = Math.imul(x * 374761393 + y * 668265263 ^ 0x5bd1e995, 1274126177);
  return ((mixed ^ mixed >>> 15) >>> 0) / 4294967296;
}

/** Goes smoothly between 0 and 1, up and down about once for each 2 of x or y */
function noise (x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j].map((part) => part * part * (3 - 2 * part));
  const low = dice(i, j) + (dice(i + 1, j) - dice(i, j)) * u;
  const high = dice(i, j + 1) + (dice(i + 1, j + 1) - dice(i, j + 1)) * u;
  return low + (high - low) * v;
}

/** How far the rock sticks out: gullies from top to bottom, tilted layers that each overhang the one below, and roughness */
function relief (x: number, y: number): number {
  const layer = (y + 0.32 * x + 1.5 * noise(x * 0.4, y * 0.3)) / 1.9;
  const step = layer - Math.floor(layer);
  const shelf = step < 0.18 ? step / 0.18 : 1 - (step - 0.18) / 0.82;
  return 2 * noise(x * 0.42 + 0.12 * y, y * 0.1 + 7) + 0.62 * shelf * (0.4 + noise(x * 0.5 + 20, y * 0.5)) +
    0.5 * Math.abs(noise(x * 0.9 + 40, y * 0.6) - 0.5) + 0.15 * noise(x * 2.3, y * 2 + 60);
}

const trace = (path: Context | Path2D, points: readonly Point[]): void => {
  points.forEach(({ x, y }, i) => { if (i === 0) { path.moveTo(x, y); } else { path.lineTo(x, y); } });
};

const peakOf = ({ height, holds }: Wall): Point => ({ x: holds[holds.length - 1].x + 0.4, y: height - 0.15 });

/** How high the rock goes at x, with smaller teeth on either side of the peak, and always over every hold */
export function skyline (wall: Wall, x: number): number {
  const peak = peakOf(wall);
  const far = Math.abs(x - peak.x);
  const teeth = 0.9 * noise(x * 1.1, 3) + 0.35 * noise(x * 3.1, 9);
  let top = peak.y - 0.36 * far - Math.min(1, far) * teeth;
  for (const { x: at, y, kind, half = 0 } of wall.holds) {
    const aside = Math.max(0, Math.abs(x - at) - half - 0.3);
    top = Math.max(top, y + (kind === 'ledge' ? ROOM_ON_LEDGE : ROOM) - 0.45 * aside - Math.min(1, aside) * 0.4 * teeth);
  }
  return Math.min(top, peak.y);
}

/** From the left of the picture to the right */
const spanOf = ({ width }: Wall): [number, number] => [-SIDE - BEYOND, width + SIDE + BEYOND];

/** The pixels in a picture of a part of a wall, however tall that is */
export function sectionSize (wall: Wall, sharp: number): { width: number, height: number } {
  const [left, right] = spanOf(wall);
  return { width: Math.ceil((right - left + 2 * BARE) * sharp), height: Math.ceil((SECTION + OVERLAP) * sharp) };
}

/** Something on the rock that was set out once, and is painted wherever a section has some of it */
interface Mark { bottom: number, top: number, paint: (context: Context) => void }

/** A picture of a few meters of the face, with the pixels in a meter it was painted at */
interface Section { canvas: HTMLCanvasElement, sharp: number }

/**
 * The rock face. It has far too much in it to draw every frame, so it's kept as pictures at the size it's shown at, each
 * a few meters tall. Only those in view are kept, and the next on either side, so a wall can be as tall as it likes.
 * It's calm and dark around the holds, and only they have a dark line round them, so they stand out.
 */
export class Cliff {
  /** The edge of it */
  readonly face = new Path2D();
  private readonly wall: Wall;
  private readonly seed: number;
  private readonly left: number;
  private readonly right: number;
  private readonly marks: Mark[];
  private readonly sections = new Map<number, Section>();
  private asked = 0; // the scale of the last draw

  constructor (wall: Wall) {
    this.wall = wall;
    this.seed = wall.scenery.seed;
    [this.left, this.right] = spanOf(wall);
    const { height } = wall;
    const random = seeded(this.seed);
    const edge = (x: number, out: number, top: number): Point[] => {
      const points: Point[] = [];
      for (let y = -DEEP; y < top - 0.4; y += 0.4 + 0.6 * random()) {
        points.push({ x: x + out * (0.9 * noise(y * 0.35, x) + 0.35 * random() - 0.7 * y / height), y });
      }
      return points;
    };
    const along: Point[] = [];
    for (let x = this.left + 0.8; x < this.right - 0.6; x += 0.25 + 0.4 * random()) {
      along.push({ x, y: skyline(wall, x) });
    }
    trace(this.face, [
      ...edge(this.left, -1, skyline(wall, this.left)), ...along, ...edge(this.right, 1, skyline(wall, this.right)).reverse()
    ]);
    this.face.closePath();
    this.marks = [...this.stains(), ...this.cracks(), ...this.tufts(), ...this.sockets()];
  }

  /** Draws what there is of it from bottom to top, in meters. scale is the pixels in one. */
  draw (context: Context, scale: number, bottom: number, top: number): void {
    const sharp = Math.min(SHARPEST, Math.ceil(scale));
    const { height } = this.wall;
    const highest = Math.ceil(height / SECTION) - 1;
    const within = (i: number): number => Math.max(-1, Math.min(highest, i));
    const [first, last] = [within(Math.floor(bottom / SECTION)), within(Math.floor(top / SECTION))];
    for (const i of this.sections.keys()) {
      if (i < first - 1 || i > last + 1) {
        this.sections.delete(i);
      }
    }
    // While the box is being resized the old pictures are stretched, as new ones take a moment
    const settled = sharp === this.asked;
    this.asked = sharp;
    let painted = false;
    for (let i = first; i <= last; i++) {
      if (!this.sections.has(i)) {
        this.sections.set(i, this.paint(i, sharp));
        painted = true;
      }
    }
    // One a frame of those that can wait: any at the wrong size, and then the next one up or down
    if (!painted && settled) {
      const inView = Array.from({ length: last - first + 1 }, (_, i) => first + i);
      const next = [...inView, within(last + 1), within(first - 1)].find((i) => this.sections.get(i)?.sharp !== sharp);
      if (next !== undefined) {
        this.sections.set(next, this.paint(next, sharp));
      }
    }
    context.save();
    context.scale(1, -1);
    for (let i = first; i <= last; i++) {
      const { canvas, sharp: own } = this.sections.get(i) as Section;
      context.drawImage(canvas, this.left - BARE, -SECTION * (i + 1), canvas.width / own, canvas.height / own);
    }
    context.restore();
  }

  private paint (i: number, sharp: number): Section {
    const canvas = document.createElement('canvas');
    Object.assign(canvas, sectionSize(this.wall, sharp));
    const context = canvas.getContext('2d') as Context;
    const [bottom, top] = [SECTION * i - OVERLAP, SECTION * (i + 1)];
    context.setTransform(sharp, 0, 0, -sharp, (BARE - this.left) * sharp, top * sharp);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.save();
    context.clip(this.face);
    context.fillStyle = css(MIDDLE);
    context.fill(this.face);
    this.facets(context, bottom, top);
    for (const mark of this.marks) {
      if (mark.top > bottom && mark.bottom < top) {
        mark.paint(context);
      }
    }
    context.restore();
    context.strokeStyle = '#23282f';
    context.lineWidth = 0.07;
    context.stroke(this.face);
    this.outOfReach(context, bottom, top);
    return { canvas, sharp };
  }

  /** How near a point is to a hold, from 0 to 1 when it's on one */
  private nearHold ({ x, y }: Point, reach: number, holds: readonly Hold[] = this.wall.holds): number {
    let near = 0;
    for (const hold of holds) {
      if (hold === this.wall.holds[0] || Math.abs(y - hold.y) > reach + LEDGE_TOP) {
        continue;
      }
      const far = Math.hypot(Math.max(0, Math.abs(x - hold.x) - (hold.half ?? 0)), y - hold.y + (hold.kind === 'ledge' ? LEDGE_TOP : 0));
      near = Math.max(near, 1 - far / reach);
    }
    return near;
  }

  /** The flat parts of the rock. A row has the same ones whichever section it's painted for, so they meet where two do. */
  private facets (context: Context, bottom: number, top: number): void {
    const across = Math.ceil((this.right - this.left + 2 * BARE) / CELL);
    const holds = this.wall.holds.filter(({ y }) => y > bottom - 3 && y < top + 3);
    const corners = (j: number): (Point & { z: number })[] => {
      const random = seeded(this.seed * 7919 + j);
      return Array.from({ length: across + 1 }, (_, i) => {
        const x = this.left - BARE + CELL * (i + 0.8 * (random() - 0.5));
        const y = CELL * (j + 0.8 * (random() - 0.5));
        return { x, y, z: relief(x, y) };
      });
    };
    const last = Math.ceil(top / CELL) + 1;
    let above = corners(Math.floor(bottom / CELL) - 1);
    for (let j = Math.floor(bottom / CELL) - 1; j < last; j++) {
      const below = above;
      above = corners(j + 1);
      for (let i = 0; i < across; i++) {
        const [a, b, c, d] = [below[i], below[i + 1], above[i + 1], above[i]];
        for (const [p, q, r] of dice(i + this.seed, j) < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
          // Which way it faces says how much light it gets
          const [ux, uy, uz, vx, vy, vz] = [q.x - p.x, q.y - p.y, q.z - p.z, r.x - p.x, r.y - p.y, r.z - p.z];
          const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
          const size = Math.hypot(nx, ny, nz);
          const middle = { x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 };
          const near = within(1.5 * this.nearHold(middle, 1.1, holds));
          context.fillStyle = context.strokeStyle = css(this.shade(middle, (nx * LIGHT.x + ny * LIGHT.y + nz * LIGHT.z) / size, ny / size, near));
          context.lineWidth = 0.015; // over the seam to the next
          context.beginPath();
          trace(context, [p, q, r]);
          context.closePath();
          context.fill();
          context.stroke();
        }
      }
    }
  }

  private shade ({ x, y }: Point, lit: number, upwards: number, near: number): Color {
    const light = within(0.5 + (lit - 0.62) * 1.0) * (1 - near) + 0.33 * near;
    let color = light < 0.5 ? mix(DARK, MIDDLE, light * 2) : mix(MIDDLE, BRIGHT, light * 2 - 1);
    color = mix(color, RUST, 0.5 * within(3 * noise(x * 0.35 + 90, y * 0.22) - 1.7));
    // It lies thick under the skyline, and thinly on what faces up, more so higher up
    const high = within(y / this.wall.height * 1.6 - 0.5);
    const drift = upwards > 0.38 && noise(x * 0.8 + 11, y * 0.8) > 0.5 && near < 0.1 ? 0.4 * high : 0;
    return mix(color, SNOW, Math.max(this.cap({ x, y }) * (0.75 + 0.25 * light), drift));
  }

  /** How much of the thick snow under the skyline there is, from 0 to 1 */
  private cap ({ x, y }: Point): number {
    return within((y - skyline(this.wall, x) + 0.55 + 0.7 * noise(x * 1.3, 30)) * 6);
  }

  /** How many of something there are, for how many a square meter has */
  private count (each: number, tall = this.wall.height): number {
    return Math.round(each * (this.right - this.left) * Math.max(0, tall));
  }

  /** Where water runs down from the shelves */
  private stains (): Mark[] {
    const random = seeded(this.seed + 24);
    return Array.from({ length: this.count(STAINS) }, () => {
      const [x, y] = [this.left + random() * (this.right - this.left), random() * (this.wall.height - 2)];
      const [wide, long] = [0.08 + 0.22 * random(), 1 + 2.2 * random()];
      return {
        bottom: y - long,
        top: y + 0.1,
        paint: (context) => {
          const wet = context.createLinearGradient(0, y, 0, y - long);
          wet.addColorStop(0, 'rgb(22 26 34 / .32)');
          wet.addColorStop(1, 'rgb(22 26 34 / 0)');
          context.fillStyle = wet;
          context.beginPath();
          trace(context, [{ x: x - wide, y }, { x: x + wide, y: y + 0.1 }, { x: x + wide * 0.5, y: y - long * 0.8 }, { x: x + wide * 0.1, y: y - long }, { x: x - wide * 0.7, y: y - long * 0.6 }]);
          context.fill();
        }
      };
    });
  }

  /** Thin, with a lit edge along one side. Some follow the layers, and some go straight down and fork. None are near a hold, or in the snow at the top. */
  private cracks (): Mark[] {
    const random = seeded(this.seed + 8);
    const found: Mark[] = [];
    const crack = (from: Point, angle: number, parts: number, width: number): void => {
      const points = [from];
      for (let i = 0; i < parts; i++) {
        const { x, y } = points[points.length - 1];
        const turn = angle + (random() - 0.5) * 1.3;
        const long = 0.14 + 0.3 * random();
        points.push({ x: x + long * Math.cos(turn), y: y + long * Math.sin(turn) });
      }
      if (points.some((point) => this.nearHold(point, 0.5) > 0 || point.y > skyline(this.wall, point.x) - 1.6)) {
        return;
      }
      const heights = points.map(({ y }) => y);
      found.push({
        bottom: Math.min(...heights) - 0.1,
        top: Math.max(...heights) + 0.1,
        paint: (context) => {
          for (const [color, wide, off] of [['rgb(170 180 190 / .16)', width * 0.8, 0.02], ['rgb(31 36 43 / .6)', width, 0]] as const) {
            context.strokeStyle = color;
            context.lineWidth = wide;
            context.beginPath();
            trace(context, points.map(({ x, y }) => ({ x: x + off, y: y - off })));
            context.stroke();
          }
        }
      });
      if (parts > 4) {
        crack(points[2 + Math.floor(random() * (parts - 3))], angle + (random() < 0.5 ? -0.8 : 0.8), 3, width * 0.6);
      }
    };
    for (let i = this.count(CRACKS); i > 0; i--) {
      const from = { x: this.left + random() * (this.right - this.left), y: random() * this.wall.height };
      crack(from, random() < 0.55 ? -0.3 : -Math.PI / 2, 3 + Math.floor(random() * 6), 0.014 + 0.02 * random());
    }
    return found;
  }

  /** Grass that gets a hold in the rock, lower down */
  private tufts (): Mark[] {
    const random = seeded(this.seed + 5);
    const { grass } = this.wall.scenery;
    const found: Mark[] = [];
    for (let i = this.count(TUFTS, grass); i > 0; i--) {
      const at = { x: this.left + random() * (this.right - this.left), y: 0.2 + grass * random() ** 1.6 };
      const blades = Array.from({ length: 7 }, (_, blade) => ({ lean: (blade - 3) * 0.045 + 0.02 * random(), tall: 0.13 + 0.06 * random() }));
      if (this.nearHold(at, 0.8) > 0 || at.y > skyline(this.wall, at.x) - 1.6) {
        continue;
      }
      found.push({
        bottom: at.y - 0.05,
        top: at.y + 0.25,
        paint: (context) => {
          blades.forEach(({ lean, tall }, blade) => {
            context.strokeStyle = ['#59613c', '#727a48', '#474f35'][blade % 3];
            context.lineWidth = 0.025;
            context.beginPath();
            context.moveTo(at.x + lean * 0.3, at.y);
            context.quadraticCurveTo(at.x + lean, at.y + 0.12, at.x + lean * 2.2, at.y + tall);
            context.stroke();
          });
        }
      });
    }
    return found;
  }

  /** A shadow that each hold throws on the rock, but not on the snow at the top */
  private sockets (): Mark[] {
    return this.wall.holds.slice(1).map(({ x, y, half = 0, kind }) => {
      const middle = y - (kind === 'ledge' ? LEDGE_TOP + 0.35 : 0.12);
      return {
        bottom: middle - 0.5,
        top: middle + 0.5,
        paint: (context) => {
          context.fillStyle = `rgb(16 19 26 / ${0.1 * (1 - this.cap({ x, y: y + 0.3 }))})`;
          for (const size of [0.5, 0.45, 0.4, 0.35, 0.3]) {
            context.beginPath();
            context.ellipse(x + 0.08, middle, half + size, size, 0, 0, 2 * Math.PI);
            context.fill();
          }
        }
      };
    });
  }

  /** More rocks where nobody can get to, so what can be climbed isn't all there is */
  private outOfReach (context: Context, bottom: number, top: number): void {
    const random = seeded(this.seed + 3);
    for (const [from, out] of [[0, -1], [this.wall.width, 1]]) {
      for (let y = 3 + 1.5 * random(); y < this.wall.height - 6; y += 3.8 + 1.4 * random()) {
        const hold: Hold = { x: from + out * (1.9 + 0.5 * random()), y, kind: 'solid' };
        if (y > bottom - 0.5 && y < top + 0.5) {
          drawRock(context, hold, false);
        }
      }
    }
  }
}
