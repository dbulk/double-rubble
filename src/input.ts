import { distance, type Game } from './game.ts';
import type { Hold } from './wall.ts';

const NEAR = 0.7; // meters a finger can be off by

const KEYS: Partial<Record<string, readonly [number, number]>> = {
  ArrowUp: [0, 1], KeyW: [0, 1],
  ArrowDown: [0, -1], KeyS: [0, -1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0]
};

/** Takes a key's code, which is the same place on every keyboard */
export const keyDirection = (code: string): readonly [number, number] | undefined => KEYS[code];

/** The hold at a point on the wall, or the nearest one to it */
export function holdAt (holds: readonly Hold[], point: Hold): Hold | undefined {
  const near = holds.filter((hold) => distance(hold, point) <= NEAR);
  return near.sort((a, b) => distance(a, point) - distance(b, point))[0];
}

/** The next hold within reach that way from the one picked, or from the climber if none is */
export function pick (game: Game, from: Hold | undefined, [dx, dy]: readonly [number, number]): Hold | undefined {
  const start = from ?? game.climber;
  const cost = (hold: Hold): number => {
    const along = (hold.x - start.x) * dx + (hold.y - start.y) * dy;
    const aside = Math.abs((hold.x - start.x) * dy) + Math.abs((hold.y - start.y) * dx);
    return along > 0 ? along + 2 * aside : Infinity;
  };
  const best = game.wall.holds
    .filter((hold) => game.canReach(hold) && cost(hold) < Infinity)
    .sort((a, b) => cost(a) - cost(b))[0] as Hold | undefined;
  return best ?? from;
}
