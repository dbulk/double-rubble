import { away, type Game } from './game.ts';
import { distance } from './swing.ts';
import type { Hold, Point } from './wall.ts';

const NEAR = 0.6; // meters a finger can be off by
const TAP = 0.5; // and off the other climber

const KEYS: Partial<Record<string, readonly [number, number]>> = {
  ArrowUp: [0, 1], KeyW: [0, 1],
  ArrowDown: [0, -1], KeyS: [0, -1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0]
};

/** Takes a key's code, which is the same place on every keyboard */
export const keyDirection = (code: string): readonly [number, number] | undefined => KEYS[code];

/** The hold at a point that a climber can go to, or the nearest one to it */
export function holdAt (game: Game, point: Point, off = NEAR): Hold | undefined {
  const near = game.wall.holds.filter((hold) => game.canReach(hold) && away(point, hold) <= off);
  return near.sort((a, b) => away(point, a) - away(point, b))[0];
}

/** A hold to climb to, or a change to the other climber */
export type Target = Hold | 'swap';

/**
 * What a press on the wall is for, or null for nothing. During a swing, a press anywhere lets go instead.
 * off is how many meters a press can be from a hold, which is more where the wall is small.
 */
export function pressed (game: Game, point: Point, off = NEAR): Target | null {
  const { climber, partner, active } = game;
  // Where they share a ledge they're drawn side by side, the first on the left
  const isPartner = climber.hold !== null && partner.hold !== null && distance(point, partner) <= 2 * TAP &&
    (distance(climber, partner) > 0 ? distance(point, partner) <= TAP : (point.x < climber.x ? 0 : 1) !== active);
  // Someone on a ledge above is there to be joined
  const joins = partner.hold !== null && game.canReach(partner.hold) && partner.y > climber.y;
  return isPartner && !joins ? 'swap' : holdAt(game, point, Math.max(NEAR, off)) ?? null;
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

/** What the rope button does now, and whether it can. With both, a tap pulls up and holding it lowers. */
export function ropeButton (game: Game): { label: string, lowers: boolean, pulls: boolean, works: boolean } {
  if (game.out) {
    return { label: 'Pull up', lowers: false, pulls: true, works: game.canPullUp };
  }
  const { climbers, climber: { air }, wall } = game;
  const high = climbers.some(({ hold }) => hold !== null && hold !== wall.holds[0]);
  const pulls = game.canBringUp;
  const lowers = !pulls || (!game.tooLow && !game.tired);
  return {
    label: !pulls ? 'Lower' : lowers ? 'Lower / Pull up' : 'Pull up',
    lowers,
    pulls,
    works: high && air !== 'flying' && air !== 'falling' && !game.won
  };
}

/** What the player last used */
export type Using = 'mouse' | 'touch' | 'keys';

/** What to do now, in a few words */
export function hint (game: Game, using: Using): string {
  const { climbers, wall, climber } = game;
  const keys = using === 'keys';
  const press = keys ? 'press Space' : using === 'touch' ? 'tap' : 'click';
  const Press = press[0].toUpperCase() + press.slice(1);
  const letGo = keys ? 'press Space to let go' : `${press} the wall to let go`;
  const toLit = keys ? 'pick a lit hold' : `${press} a lit hold`;
  const rope = keys ? 'R' : 'the rope button';
  if (game.slipping) {
    return `Slipping! ${Press} to get a proper grip`;
  }
  switch (climber.air) {
    case 'lowering': return game.out ? '' : 'Release to set the rope';
    case 'swinging': return game.canPullUp ? letGo[0].toUpperCase() + letGo.slice(1) : `Too tired to pull them up: ${letGo}`;
    case 'hanging': return game.tooLow ? `Too low to swing far: ${toLit}` : game.tired ? 'They need a rest before another swing' : `Hold ${rope} to swing again, or ${toLit}`;
    case 'hauled': return 'Pulling them up';
    case null: break;
    default: return '';
  }
  if (climbers.every(({ hold }) => hold === wall.holds[0])) {
    return keys ? 'Arrows pick a hold, Space climbs to it, X changes climber' : `${Press} a hold to climb to it`;
  }
  if (game.ready) {
    const bring = game.canBringUp ? `Tap ${rope} to pull up your partner` : '';
    const swing = game.tooLow ? '' : game.tired ? 'Rest before lowering anyone' : `Hold ${rope} to lower a climber`;
    const both = game.tired ? `${swing}, or tap ${rope} to pull up your partner` : `${swing}, or tap it to pull up your partner`;
    return bring !== '' && swing !== '' ? both : bring + swing || 'Climb higher: the rope is too short to swing far from here';
  }
  return '';
}
