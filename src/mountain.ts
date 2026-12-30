import { Cliff } from './cliff.ts';
import { seeded } from './random.ts';
import type { Color, Light } from './scenery.ts';
import { SIDE, type Point, type Wall } from './wall.ts';

type Context = CanvasRenderingContext2D;
const SNOW: Color = [240, 245, 250];

const mix = (a: Color, b: Color, part: number): Color => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * part) as unknown as Color;
const css = ([r, g, b]: Color, alpha = 1): string => `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)} / ${alpha})`;

/** What the light is like, from 0 to 1 over a day. After that it's night, until morning comes again at 2. */
function lightAt (lights: readonly Light[], day: number): Light {
  const next = lights.findIndex(({ at }) => at >= day);
  const [from, to] = next === -1 ? [lights[lights.length - 1], { ...lights[0], at: 2 }] : [lights[Math.max(1, next) - 1], lights[Math.max(1, next)]];
  const part = (day - from.at) / (to.at - from.at);
  return { at: day, high: mix(from.high, to.high, part), low: mix(from.low, to.low, part), haze: mix(from.haze, to.haze, part), tint: mix(from.tint, to.tint, part) };
}

/** Peaks behind each other. Sizes are parts of the height of the view. */
interface Range { peaks: { x: number, tall: number, wide: number }[], color: Color, hazy: number, snow: number, base: number, sinks: number }

const SPREAD = 4; // how wide the ranges are, for the widest view

function range (seed: number, tall: number, gap: number, rest: Omit<Range, 'peaks'>): Range {
  const random = seeded(seed);
  const peaks = [];
  for (let x = -SPREAD / 2; x < SPREAD / 2; x += gap * (0.6 + 0.8 * random())) {
    const size = tall * (0.55 + 0.45 * random());
    peaks.push({ x, tall: size, wide: size * (0.8 + 0.4 * random()) });
  }
  return { peaks, ...rest };
}

const RANGES: readonly Range[] = [
  range(3, 0.42, 0.24, { color: [104, 126, 160], hazy: 0.45, snow: 0.5, base: 0.7, sinks: 0.12 }),
  range(8, 0.3, 0.2, { color: [78, 98, 128], hazy: 0.25, snow: 0.3, base: 0.8, sinks: 0.25 }),
  range(5, 0.2, 0.16, { color: [52, 78, 84], hazy: 0.1, snow: 0, base: 0.92, sinks: 0.45 })
];

const polygon = (path: Context | Path2D, points: readonly Point[]): void => {
  points.forEach(({ x, y }, i) => { if (i === 0) { path.moveTo(x, y); } else { path.lineTo(x, y); } });
  path.closePath();
};

/** The mountains far away, the sky, and the rock face the climbers are on */
export class Mountain {
  private readonly cliff: Cliff;
  private readonly wall: Wall;

  constructor (wall: Wall) {
    this.wall = wall;
    this.cliff = new Cliff(wall);
  }

  /**
   * Fills the view with everything far away. up is how far up the climb the view is, from 0 to 1.
   * The day goes by with that, unless it's given a time of its own, which is night from 1 to 2.
   */
  drawFar (context: Context, width: number, height: number, up: number, time: number, day = up): void {
    const light = lightAt(this.wall.scenery.lights, day);
    const sky = context.createLinearGradient(0, 0, 0, height * 0.85);
    sky.addColorStop(0, css(light.high));
    sky.addColorStop(1, css(light.low));
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);
    this.sun(context, width, height, day);
    this.clouds(context, width, height, up, time);
    for (const each of RANGES) {
      this.range(context, each, light, width, height, up);
    }
  }

  /** Over from one side to the other in a day, and below what's in view at night */
  private sun (context: Context, width: number, height: number, day: number): void {
    const night = Math.max(0, day - 1);
    const sunk = 1.6 * Math.min(night, 1 - night) * (night > 0 ? 1 : 0);
    const over = night > 0 ? Math.round(1 - night) : day;
    const [x, y] = [width * (0.08 + 0.84 * over), height * (0.5 + sunk - 0.38 * Math.sin(Math.PI * (0.1 + 0.8 * over)))];
    for (const [size, alpha] of [[0.11, 0.15], [0.075, 0.25], [0.045, 1]]) {
      context.fillStyle = css([255, 240, 205], alpha);
      context.beginPath();
      context.arc(x, y, size * height, 0, 2 * Math.PI);
      context.fill();
    }
  }

  private clouds (context: Context, width: number, height: number, up: number, time: number): void {
    context.fillStyle = css([255, 255, 255], 0.45);
    [[0.1, 0.2, 1], [0.55, 0.12, 0.7], [0.85, 0.3, 1.2]].forEach(([at, down, size]) => {
      const wide = 0.16 * size * height;
      const x = (at * width + time * 0.004 * height * size) % (width + 4 * wide) - 2 * wide;
      const y = (down + 0.15 * up) * height;
      context.beginPath();
      context.roundRect(x - wide, y, 2 * wide, 0.035 * height * size, 0.0175 * height * size);
      context.roundRect(x - wide * 0.5, y - 0.025 * height * size, 1.1 * wide, 0.04 * height * size, 0.02 * height * size);
      context.fill();
    });
  }

  private range (context: Context, { peaks, color, hazy, snow, base, sinks }: Range, light: Light, width: number, height: number, up: number): void {
    const floor = (base + sinks * up) * height;
    const [lit, dark] = [mix(color, light.haze, hazy), mix(mix(color, [20, 26, 48], 0.25), light.haze, hazy)];
    const [white, gray] = [mix(SNOW, light.low, 0.25), mix(mix(SNOW, color, 0.35), light.haze, hazy)];
    const fill = (points: Point[], fillStyle: Color): void => {
      context.fillStyle = css(fillStyle);
      context.beginPath();
      polygon(context, points);
      context.fill();
    };
    for (const { x, tall, wide } of peaks) {
      const [middle, top, half] = [width / 2 + x * height, floor - tall * height, wide * height];
      if (middle + half < 0 || middle - half > width) {
        continue;
      }
      const at = (across: number, down: number): Point => ({ x: middle + across * half, y: top + down * tall * height });
      fill([at(0, 0), at(-1, 1), at(0.15, 1)], lit);
      fill([at(0, 0), at(0.15, 1), at(1, 1)], dark);
      if (snow > 0) {
        fill([at(0, 0), at(-snow, snow), at(-snow * 0.55, snow * 0.8), at(-snow * 0.3, snow * 1.1), at(0.06, snow * 0.75)], white);
        fill([at(0, 0), at(0.06, snow * 0.75), at(snow * 0.4, snow), at(snow * 0.6, snow * 0.75), at(snow * 0.9, snow * 0.9)], gray);
      }
    }
    context.fillStyle = css(lit);
    context.fillRect(0, floor - 1, width, height);
  }

  /**
   * The face, in meters, with scale pixels in one. day is as for drawFar. The rest are the edges of the view, which the
   * snow at the bottom reaches to the sides.
   */
  drawFace (context: Context, scale: number, day: number, left: number, right: number, bottom: number, top: number): void {
    const { tint } = lightAt(this.wall.scenery.lights, day);
    this.cliff.draw(context, scale, bottom, top);
    context.fillStyle = css(tint, 0.13);
    context.fill(this.cliff.face);
    // Drifts at the foot of it, which the climbers start on
    for (const [y, color] of [[0.2, mix([176, 192, 212], tint, 0.25)], [0.05, mix(SNOW, tint, 0.2)]] as const) {
      context.fillStyle = css(color);
      context.beginPath();
      context.moveTo(left, -20);
      context.lineTo(left, y + 0.5);
      context.quadraticCurveTo(-SIDE, y, 0.5, y);
      context.lineTo(this.wall.width - 0.5, y);
      context.quadraticCurveTo(this.wall.width + SIDE, y, right, y + 0.5);
      context.lineTo(right, -20);
      context.fill();
    }
  }
}
