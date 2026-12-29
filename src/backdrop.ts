import { Scene } from '@dbulk/game-shell';
import { CHEST, drawFigure, type Figure, type Limb } from './figure.ts';
import { LOOKS } from './looks.ts';
import { Mountain } from './mountain.ts';
import { drawRock } from './rocks.ts';
import { SOUTHERN_DAY } from './scenery.ts';
import type { Hold, Point, Wall } from './wall.ts';

const STILL = 17; // seconds in, in full daylight and with the swing out to one side
const DAY = 45; // seconds, and as many for the night
const ROPE = 2.3; // meters
const WIDEST = 0.68; // radians
const SPEED = 1.9; // radians of the swing's own turn a second
const LOW = 0.35; // of a view, how far down the mountains it is

const solid = (x: number, y: number): Hold => ({ x, y, kind: 'solid' });
const HELD = solid(12, 9.5);
/** A ridge that rises to the right, to leave the sky for the name of the game */
const WALL: Wall = {
  id: 'start',
  name: 'Start',
  width: 16,
  height: 12.4,
  holds: [
    { x: 8, y: -20, kind: 'ledge', half: 1 }, HELD,
    solid(3, 3.6), solid(4.6, 5.4), solid(6.3, 3.1), solid(8.2, 6.2), solid(9.3, 8.2), solid(14.6, 7.7), solid(14.2, 5.2), solid(10.6, 4.1), solid(12.7, 2.7), solid(1.5, 5.6),
    { x: 13.4, y: 10.6, kind: 'crumbling' }
  ],
  spikes: [],
  scenery: { ...SOUTHERN_DAY, seed: 61 }
};

/** On one hand and both feet, with the rope in the other */
function holding ({ x, y }: Point): Figure {
  const limb = (dx: number, dy: number, bendX: number): Limb => ({ x: x + dx, y: y + dy, bendX, bendY: bendX === 0 ? 0 : -0.4 });
  return {
    x: x + 0.26, y: y - 0.36, lean: -0.1, facing: -1,
    hands: [limb(0, 0, -1), limb(0.2, -0.72, 1)],
    feet: [limb(-0.02, -0.92, -1), limb(0.5, -0.98, 1)]
  };
}

/** Running along the rock on the end of a rope, at an angle from straight down */
function running (anchor: Point, angle: number, speed: number): Figure {
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const [x, y] = [anchor.x + ROPE * sin, anchor.y - ROPE * cos];
  const ahead = speed < 0 ? -1 : 1;
  const effort = Math.abs(speed);
  const stride = angle * ROPE / 0.3;
  // Along the rock, and up the rope
  const at = (along: number, up: number, bendX: number, bendY: number): Limb =>
    ({ x: x + cos * along - sin * up, y: y + sin * along + cos * up, bendX, bendY });
  const foot = (phase: number): Limb =>
    at(ahead * (0.08 + (0.12 + 0.28 * effort) * Math.sin(phase)), -CHEST - 0.52 + 0.3 * effort * Math.max(0, Math.cos(phase)), ahead * cos, 0.2);
  const swings = at(-ahead * 0.34 * Math.sin(stride) * effort - ahead * 0.1, -0.08, -ahead, -0.6);
  const holds = at(0, 0.5, ahead, -0.6);
  return {
    x, y, lean: -angle + ahead * 0.3 * effort, facing: ahead,
    hands: ahead > 0 ? [swings, holds] : [holds, swings],
    feet: [foot(stride), foot(stride + Math.PI)]
  };
}

function rope (context: CanvasRenderingContext2D, from: Point, to: Point): void {
  context.strokeStyle = '#ffd23f';
  context.lineWidth = 0.07;
  context.beginPath();
  context.moveTo(from.x, from.y);
  context.lineTo(to.x, to.y);
  context.stroke();
}

/** A pair of climbers behind the start screen, as the day goes round. They're out of the way of what's to be read. */
export function makeClimb (): Scene {
  const mountain = new Mountain(WALL);
  return new Scene(STILL, (context, width, height, time) => {
    const day = time / DAY % 2;
    mountain.drawFar(context, width, height, LOW, time, day);
    // Beside the buttons in a wide box, and under them in a narrow one
    const wide = width > height * 1.1;
    const scale = wide ? height / 7.5 : Math.min(width / 7, height / 17.5);
    const [across, down] = wide ? [Math.min(0.78 * width, width / 2 + 0.75 * height), 0.4 * height] : [0.5 * width, 0.735 * height];
    const left = HELD.x - across / scale;
    const top = HELD.y + down / scale;

    const toMeters = (): void => { context.transform(scale, 0, 0, -scale, across - HELD.x * scale, down + HELD.y * scale); };

    context.save();
    toMeters();
    mountain.drawFace(context, scale * window.devicePixelRatio, day, left, left + width / scale, top - height / scale, top);
    for (const hold of WALL.holds.slice(1)) {
      drawRock(context, hold, hold === HELD);
    }
    context.restore();

    // Darker towards the bottom, so the text stands out
    const veil = context.createLinearGradient(0, 0, 0, height);
    veil.addColorStop(0, 'rgb(14 18 30 / 0)');
    veil.addColorStop(0.3, 'rgb(14 18 30 / .15)');
    veil.addColorStop(0.55, 'rgb(14 18 30 / .45)');
    veil.addColorStop(1, 'rgb(14 18 30 / .55)');
    context.fillStyle = veil;
    context.fillRect(0, 0, width, height);

    toMeters(); // which Scene puts back
    const turn = time * SPEED;
    const partner = holding(HELD);
    const climber = running(partner, WIDEST * Math.sin(turn), Math.cos(turn));
    rope(context, partner, climber);
    drawFigure(context, partner, LOOKS[1]);
    drawFigure(context, climber, LOOKS[0]);
  });
}
