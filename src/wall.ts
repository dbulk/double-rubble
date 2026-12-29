import { SOUTHERN_DAY, type Scenery } from './scenery.ts';

/** In meters, from the bottom left of the wall */
export interface Point {
  readonly x: number
  readonly y: number
}

/**
 * A ledge has room for both climbers, and is a camp once both have been on it.
 * A loose hold goes a moment after it's grabbed, and a crumbling one when it's left.
 */
export type Kind = 'ledge' | 'solid' | 'loose' | 'crumbling';

/** Somewhere to hold on */
export interface Hold extends Point {
  readonly kind: Kind
  /** How far a ledge goes to each side */
  readonly half?: number
}

/** Everything about a level */
export interface Wall {
  /** What saved games and best times know it by, so it stays the same */
  readonly id: string
  readonly name: string
  readonly width: number
  readonly height: number
  /** The climb goes from the first to the last, which are ledges. A saved game has their places in this list. */
  readonly holds: readonly Hold[]
  /** Points of rock that catch the rope of someone swinging, who goes on round them */
  readonly spikes: readonly Point[]
  readonly scenery: Scenery
}

/** Meters of bare rock on either side of a wall, for the longest swings */
export const SIDE = 1.3;

const ledge = (x: number, y: number, half = 0.9): Hold => ({ x, y, kind: 'ledge', half });
const solid = (x: number, y: number): Hold => ({ x, y, kind: 'solid' });
const loose = (x: number, y: number): Hold => ({ x, y, kind: 'loose' });
const crumbling = (x: number, y: number): Hold => ({ x, y, kind: 'crumbling' });

/**
 * Groups of holds on either side, too far apart to climb between. The way on is to swing from the top of one group and
 * let go, to land near the bottom of the next. From the camp that takes the spike, as the hold is nearly level with it.
 * After that there's also a short cut up the middle, on bad holds, and one round the other spike. There has to be a way
 * up without the bad holds, as they may all have broken off.
 * The ones far out to the sides aren't on the way. They're too far from anything to climb to, but catch a wild jump.
 */
export const FIRST_WALL: Wall = {
  id: 'first',
  name: 'First wall',
  width: 12,
  height: 22.5,
  holds: [
    ledge(6, 0.6, 6),
    solid(5, 2), solid(4, 3.5), solid(3.6, 5.2),
    solid(7.6, 3.9), solid(8.4, 5.4), solid(8, 7), solid(8.3, 8.5),
    solid(4.2, 7.2), solid(3.5, 8.8), solid(4.1, 10.2),
    ledge(4, 11.7, 0.8),
    solid(8.2, 11.3), solid(8.6, 12.4), solid(8.2, 13.5), solid(8.4, 15),
    solid(4.3, 13.7), solid(3.6, 15.3), solid(4.2, 16.8), solid(4.1, 18.3),
    crumbling(6.1, 14.6), loose(6.2, 16.4), solid(6.2, 18),
    solid(8.2, 17), solid(8.4, 18), solid(7.6, 19.7),
    solid(1.2, 3.1), solid(1.7, 6.3), crumbling(0.6, 8.4), solid(1.4, 10.5), solid(0.5, 12.9), loose(1.5, 14.9), solid(0.9, 17.2), solid(1.9, 19.2),
    solid(10.9, 2.6), solid(11.4, 5.9), solid(10.5, 8), loose(11.2, 10.9), solid(10.8, 13), solid(11.6, 15.6), crumbling(10.4, 17.3), solid(10.9, 19.6),
    ledge(6.4, 21)
  ],
  spikes: [{ x: 4.9, y: 10.7 }, { x: 5.1, y: 17.3 }],
  scenery: SOUTHERN_DAY
};

/** Every level, in order */
export const WALLS: readonly Wall[] = [FIRST_WALL];
