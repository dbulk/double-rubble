import { seeded, type Random } from './random.ts';
import { drawRock } from './rocks.ts';
import { LEDGE_TOP } from './motion.ts';
import { SIDE, type Hold, type Point, type Wall } from './wall.ts';

type Context = CanvasRenderingContext2D;
type Color = readonly [number, number, number];

const BEYOND = 2.3; // meters of rock past where anyone can swing or fly to, for a wide view
const DEEP = 3; // and below the snow at the foot
const CELL = 0.36; // meters, about the size of the smallest flat parts
const SHARPEST = 140; // pixels in a meter that it's drawn at, at most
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

/**
 * The rock face. It has far too much in it to draw every frame, so it's kept as a picture at the size it's shown at.
 * It's calm and dark around the holds, and only they have a dark line round them, so they stand out.
 */
export class Cliff {
  /** The edge of it */
  readonly face = new Path2D();
  private readonly wall: Wall;
  private readonly canvas = document.createElement('canvas');
  private readonly left: number;
  private readonly right: number;
  private readonly peak: Point;
  private scale = 0;
  private asked = 0; // the scale of the last draw

  constructor (wall: Wall) {
    this.wall = wall;
    const { width, height, holds } = wall;
    this.left = -SIDE - BEYOND;
    this.right = width + SIDE + BEYOND;
    this.peak = { x: holds[holds.length - 1].x + 0.4, y: height - 0.15 };
    const random = seeded(23);
    const edge = (x: number, out: number, top: number): Point[] => {
      const points: Point[] = [];
      for (let y = -DEEP; y < top - 0.4; y += 0.4 + 0.6 * random()) {
        points.push({ x: x + out * (0.9 * noise(y * 0.35, x) + 0.35 * random() - 0.7 * y / height), y });
      }
      return points;
    };
    const skyline: Point[] = [];
    for (let x = this.left + 0.8; x < this.right - 0.6; x += 0.25 + 0.4 * random()) {
      skyline.push({ x, y: this.top(x) });
    }
    trace(this.face, [
      ...edge(this.left, -1, this.top(this.left)), ...skyline, ...edge(this.right, 1, this.top(this.right)).reverse()
    ]);
    this.face.closePath();
  }

  /** How high the rock goes, with smaller teeth on either side of the peak */
  private top (x: number): number {
    const far = Math.abs(x - this.peak.x);
    return this.peak.y - 0.36 * far - Math.min(1, far) * (0.9 * noise(x * 1.1, 3) + 0.35 * noise(x * 3.1, 9));
  }

  /** Draws it in meters. scale is the pixels in one. */
  draw (context: Context, scale: number): void {
    const sharp = Math.min(SHARPEST, Math.ceil(scale));
    const [wide, tall] = [this.right - this.left + 3, this.wall.height + 1];
    // While the box is being resized the old picture is stretched, as a new one takes a moment
    const settled = this.scale === 0 || sharp === this.asked;
    this.asked = sharp;
    if (sharp !== this.scale && settled) {
      this.scale = sharp;
      this.canvas.width = Math.ceil(wide * sharp);
      this.canvas.height = Math.ceil(tall * sharp);
      const own = this.canvas.getContext('2d') as Context;
      own.setTransform(sharp, 0, 0, -sharp, (1.5 - this.left) * sharp, this.wall.height * sharp);
      this.paint(own);
    }
    context.save();
    context.scale(1, -1);
    context.drawImage(this.canvas, this.left - 1.5, -this.wall.height, this.canvas.width / this.scale, this.canvas.height / this.scale);
    context.restore();
  }

  private paint (context: Context): void {
    const random = seeded(31);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.save();
    context.clip(this.face);
    context.fillStyle = css(MIDDLE);
    context.fill(this.face);
    this.facets(context, random);
    this.stains(context);
    this.cracks(context, random);
    this.tufts(context, random);
    this.sockets(context);
    context.restore();
    context.strokeStyle = '#23282f';
    context.lineWidth = 0.07;
    context.stroke(this.face);
    this.outOfReach(context);
  }

  /** How near a point is to a hold, from 0 to 1 when it's on one */
  private nearHold ({ x, y }: Point, reach: number): number {
    let near = 0;
    for (const hold of this.wall.holds.slice(1)) {
      const far = Math.hypot(Math.max(0, Math.abs(x - hold.x) - (hold.half ?? 0)), y - hold.y + (hold.kind === 'ledge' ? LEDGE_TOP : 0));
      near = Math.max(near, 1 - far / reach);
    }
    return near;
  }

  private facets (context: Context, random: Random): void {
    const across = Math.ceil((this.right - this.left + 3) / CELL);
    const up = Math.ceil((this.wall.height + 2) / CELL);
    const corners = Array.from({ length: up + 1 }, (_, j) => Array.from({ length: across + 1 }, (_, i) => {
      const x = this.left - 1.5 + CELL * (i + 0.8 * (random() - 0.5));
      const y = -1 + CELL * (j + 0.8 * (random() - 0.5));
      return { x, y, z: relief(x, y) };
    }));
    for (let j = 0; j < up; j++) {
      for (let i = 0; i < across; i++) {
        const [a, b, c, d] = [corners[j][i], corners[j][i + 1], corners[j + 1][i + 1], corners[j + 1][i]];
        for (const [p, q, r] of random() < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
          // Which way it faces says how much light it gets
          const [ux, uy, uz, vx, vy, vz] = [q.x - p.x, q.y - p.y, q.z - p.z, r.x - p.x, r.y - p.y, r.z - p.z];
          const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
          const size = Math.hypot(nx, ny, nz);
          const middle = { x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 };
          context.fillStyle = context.strokeStyle = css(this.shade(middle, (nx * LIGHT.x + ny * LIGHT.y + nz * LIGHT.z) / size, ny / size));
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

  private shade (at: Point, lit: number, upwards: number): Color {
    const { x, y } = at;
    const near = within(1.5 * this.nearHold(at, 1.1));
    const light = within(0.5 + (lit - 0.62) * 1.0) * (1 - near) + 0.33 * near;
    let color = light < 0.5 ? mix(DARK, MIDDLE, light * 2) : mix(MIDDLE, BRIGHT, light * 2 - 1);
    color = mix(color, RUST, 0.5 * within(3 * noise(x * 0.35 + 90, y * 0.22) - 1.7));
    // It lies thick under the skyline, and thinly on what faces up, more so higher up
    const cap = within((y - this.top(x) + 0.55 + 0.7 * noise(x * 1.3, 30)) * 6);
    const high = within(y / this.wall.height * 1.6 - 0.5);
    const drift = upwards > 0.38 && noise(x * 0.8 + 11, y * 0.8) > 0.5 && near < 0.1 ? 0.4 * high : 0;
    return mix(color, SNOW, Math.max(cap * (0.75 + 0.25 * light), drift));
  }

  /** Where water runs down from the shelves */
  private stains (context: Context): void {
    const random = seeded(47);
    for (let i = 0; i < 34; i++) {
      const [x, y] = [this.left + random() * (this.right - this.left), random() * (this.wall.height - 2)];
      const [wide, long] = [0.08 + 0.22 * random(), 1 + 2.2 * random()];
      const wet = context.createLinearGradient(0, y, 0, y - long);
      wet.addColorStop(0, 'rgb(22 26 34 / .32)');
      wet.addColorStop(1, 'rgb(22 26 34 / 0)');
      context.fillStyle = wet;
      context.beginPath();
      trace(context, [{ x: x - wide, y }, { x: x + wide, y: y + 0.1 }, { x: x + wide * 0.5, y: y - long * 0.8 }, { x: x + wide * 0.1, y: y - long }, { x: x - wide * 0.7, y: y - long * 0.6 }]);
      context.fill();
    }
  }

  /** Dark, with a lit edge along one side. Some follow the layers, and some go straight down and fork. */
  private cracks (context: Context, random: Random): void {
    const crack = (from: Point, angle: number, parts: number, width: number): void => {
      const points = [from];
      for (let i = 0; i < parts; i++) {
        const { x, y } = points[points.length - 1];
        const turn = angle + (random() - 0.5) * 1.3;
        const long = 0.14 + 0.3 * random();
        points.push({ x: x + long * Math.cos(turn), y: y + long * Math.sin(turn) });
      }
      if (points.some((point) => this.nearHold(point, 0.5) > 0)) {
        return;
      }
      for (const [color, wide, off] of [['rgb(170 180 190 / .35)', width * 0.7, 0.03], ['#1f242b', width, 0]] as const) {
        context.strokeStyle = color;
        context.lineWidth = wide;
        context.beginPath();
        trace(context, points.map(({ x, y }) => ({ x: x + off, y: y - off })));
        context.stroke();
      }
      if (parts > 4) {
        crack(points[2 + Math.floor(random() * (parts - 3))], angle + (random() < 0.5 ? -0.8 : 0.8), 3, width * 0.6);
      }
    };
    for (let i = 0; i < 90; i++) {
      const from = { x: this.left + random() * (this.right - this.left), y: random() * this.wall.height };
      crack(from, random() < 0.55 ? -0.3 : -Math.PI / 2, 3 + Math.floor(random() * 6), 0.025 + 0.035 * random());
    }
  }

  /** Grass that gets a hold in the rock, lower down */
  private tufts (context: Context, random: Random): void {
    for (let i = 0; i < 60; i++) {
      const at = { x: this.left + random() * (this.right - this.left), y: 0.2 + 13 * random() ** 1.6 };
      if (this.nearHold(at, 0.8) > 0) {
        continue;
      }
      for (let blade = 0; blade < 7; blade++) {
        const lean = (blade - 3) * 0.045 + 0.02 * random();
        context.strokeStyle = ['#59613c', '#727a48', '#474f35'][blade % 3];
        context.lineWidth = 0.025;
        context.beginPath();
        context.moveTo(at.x + lean * 0.3, at.y);
        context.quadraticCurveTo(at.x + lean, at.y + 0.12, at.x + lean * 2.2, at.y + 0.13 + 0.06 * random());
        context.stroke();
      }
    }
  }

  /** A shadow that each hold throws on the rock */
  private sockets (context: Context): void {
    for (const { x, y, half = 0, kind } of this.wall.holds.slice(1)) {
      const below = kind === 'ledge' ? LEDGE_TOP + 0.35 : 0.12;
      context.fillStyle = 'rgb(16 19 26 / .1)';
      for (const size of [0.5, 0.45, 0.4, 0.35, 0.3]) {
        context.beginPath();
        context.ellipse(x + 0.08, y - below, half + size, size, 0, 0, 2 * Math.PI);
        context.fill();
      }
    }
  }

  /** More rocks where nobody can get to, so what can be climbed isn't all there is */
  private outOfReach (context: Context): void {
    const { width } = this.wall;
    const far: Hold[] = [[-2.3, 4.4], [-1.9, 9.6], [-2.4, 13.9], [width + 2.1, 3.4], [width + 2.4, 8.2], [width + 2, 12.4], [width + 2.2, 16.1]]
      .map(([x, y]) => ({ x, y, kind: 'solid' }));
    far.forEach((hold) => { drawRock(context, hold, false); });
  }
}
