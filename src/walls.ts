import { SOUTHERN_DAY } from './scenery.ts';
import type { Hold, Wall } from './wall.ts';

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

/**
 * Every level, in order. After the first they have wrong turns: towers with nothing at the top, which take climbing back
 * down, and ways that break behind them, which only Camp gets them out of. Rockfall spares the bad holds of
 * a wall that can't be climbed without them. test/each-wall.ts checks that each can be climbed, and leads astray where
 * it's meant to.
 */
export const WALLS: readonly Wall[] = [
  FIRST_WALL,
  // The taller tower off the camp has nothing at the top.
  {
    id: 'two-ways',
    name: 'Two Ways Up',
    width: 12,
    height: 18.2,
    holds: [
      ledge(5.6, 0.6, 6.4),
      solid(4.6, 2.1), solid(3.8, 3.6), solid(3.2, 5.1), solid(3.6, 6.7), solid(7.8, 5.5), solid(8.1, 6.9), ledge(7.7, 8.7, 0.8),
      solid(8.3, 10.2), solid(9.3, 11.7), solid(9.6, 13.3), solid(9, 14.9), solid(9.6, 16.6), solid(6.7, 10.2), solid(6.3, 11.7),
      solid(2.4, 10.5), solid(2.5, 12.1), solid(3.1, 13.7), solid(2.7, 15.3),
      // Out of the way
      solid(10.7, 7.4), solid(7, 2.6), loose(10.2, 2.6), crumbling(1.3, 6.9), crumbling(0.9, 3.1), loose(0.6, 15), solid(5.7, 6),
      ledge(3.2, 16.7, 0.8)
    ],
    spikes: [],
    scenery: { ...SOUTHERN_DAY, seed: 31, grass: 11 }
  },
  // The bridge breaks off behind the first across, who then pulls up the other.
  {
    id: 'bridge',
    name: 'Rotten Bridge',
    width: 12,
    height: 21.1,
    holds: [
      ledge(9.2, 0.6, 9.2),
      solid(9.7, 2.2), solid(9.1, 3.7), ledge(9.4, 5.3, 0.8),
      crumbling(8, 6.3), crumbling(6.3, 6.3), crumbling(4.9, 6.6), solid(4.5, 7.5), solid(3.6, 7.9), solid(3.1, 9.3), solid(3.4, 10.9),
      solid(3, 12.4), ledge(7, 11.2, 0.8),
      solid(7.3, 12.8), solid(6.7, 14.4), solid(7.1, 16.1), solid(2.7, 14.9), solid(2.4, 16.4), solid(2.9, 18),
      // Out of the way
      solid(2.1, 3.6), solid(1.5, 6.6), solid(9.9, 9.8), solid(4.7, 3.1), solid(10.2, 16.4), solid(0.5, 13.6), crumbling(0.9, 10.4),
      solid(5, 16.8),
      ledge(2.6, 19.6, 0.8)
    ],
    spikes: [],
    spares: true,
    scenery: { ...SOUTHERN_DAY, seed: 48, grass: 12 }
  },
  // Every throw after the camp goes round a spike.
  {
    id: 'spikes',
    name: 'Round the Spike',
    width: 12,
    height: 19.9,
    holds: [
      ledge(6.2, 0.6, 6.2),
      solid(5.3, 2.1), solid(4.4, 3.6), solid(3.9, 5.1), solid(4.2, 6.7), solid(8, 6), solid(8.4, 7.7), ledge(8.1, 9.4, 0.8),
      solid(8, 11), solid(8.1, 12.6), solid(4.1, 12.5), solid(3.7, 14), solid(3.9, 15.4), solid(8.1, 15.5), solid(8.5, 16.8),
      solid(8.2, 18.4),
      // Out of the way
      loose(1.3, 9.1), solid(10.4, 11.6), solid(11, 15.9), solid(1.7, 4.4), crumbling(10.7, 8), crumbling(10.2, 4.9), solid(1.4, 12.6),
      solid(5.9, 9.3),
      ledge(3.9, 18.1, 0.8)
    ],
    spikes: [{ x: 5.3, y: 5.6 }, { x: 7.1, y: 11.6 }, { x: 5, y: 14.5 }, { x: 7.1, y: 17.3 }],
    scenery: { ...SOUTHERN_DAY, seed: 65, grass: 11 }
  },
  // The way on is near the bottom of the tower, and it goes on up for a long way after that.
  {
    id: 'false-summit',
    name: 'False Summit',
    width: 12,
    height: 16.9,
    holds: [
      ledge(8.1, 0.6, 8.1),
      solid(8.6, 2.2), solid(7.9, 3.7), ledge(8.2, 5.1, 0.8),
      solid(7.5, 6.8), solid(7.1, 8.2), solid(8.1, 9.6), solid(8.8, 11), solid(9.8, 12.3), solid(9.9, 14.1), loose(9.3, 15.4),
      solid(2.9, 7.1), solid(2.5, 8.7), solid(2.9, 10.1), solid(2.4, 11.9),
      // Out of the way
      crumbling(11, 5.3), crumbling(5.5, 11.5), solid(0.8, 4.4), solid(11.2, 8.6), solid(3.8, 4.1), solid(5.8, 2.6), solid(5, 7.2),
      ledge(2.9, 13.3, 0.8)
    ],
    spikes: [],
    scenery: { ...SOUTHERN_DAY, seed: 82, grass: 9 }
  },
  // What they land on gives way.
  {
    id: 'footing',
    name: 'Loose Footing',
    width: 12,
    height: 21.6,
    holds: [
      ledge(5.8, 0.6, 6.2),
      solid(4.9, 2.1), solid(4, 3.5), solid(3.6, 5), solid(4, 6.7), solid(7.9, 5.6), solid(8.4, 7), ledge(8, 8.6, 0.8),
      solid(8.3, 10.2), solid(7.6, 11.7), solid(8, 13.4), loose(3.6, 12), solid(3.2, 13.6), solid(3.7, 15.2), solid(3.3, 16.6),
      loose(7.7, 15.3), solid(8, 17), solid(7.5, 18.6),
      // Out of the way
      loose(1.3, 3.7), loose(10.8, 3.3), crumbling(5.5, 9.2), crumbling(1.6, 7.8), solid(10.2, 17.3), solid(11.4, 13.9), solid(10.3, 10.7),
      loose(10.9, 7.3), solid(0.8, 15),
      ledge(8, 20.1, 0.8)
    ],
    spikes: [],
    spares: true,
    scenery: { ...SOUTHERN_DAY, seed: 99, grass: 11 }
  },
  // Up, over and down the other side, and only from there across.
  {
    id: 'over',
    name: 'Up and Over',
    width: 15,
    height: 17.1,
    holds: [
      ledge(4, 0.6, 11),
      solid(4.8, 2.1), solid(5.8, 3.7), solid(6.5, 5.1), solid(6, 6.5), solid(2.2, 6.1), solid(1.7, 7.6), ledge(2.1, 9.2, 0.8),
      solid(2.9, 10.6), solid(4, 12.2), solid(5.5, 12.9), solid(6.9, 12.2), solid(7.7, 10.7), solid(8.1, 9.1), solid(7.4, 7.7),
      solid(12.9, 8), solid(13.4, 9.5), solid(12.9, 11), solid(13.3, 12.6), solid(12.8, 14.2),
      // Out of the way
      solid(0.6, 11.6), solid(8.6, 4.5), solid(11.1, 5.9), solid(0.8, 2.5), solid(9.6, 13.6), solid(14.4, 5.2), solid(10.7, 10.5),
      ledge(12.9, 15.6, 0.8)
    ],
    spikes: [{ x: 4.9, y: 5.6 }],
    scenery: { ...SOUTHERN_DAY, seed: 116, grass: 9 }
  },
  // Two ladders that break behind them, and one leads nowhere.
  {
    id: 'ladders',
    name: 'Rotten Ladders',
    width: 15,
    height: 26.9,
    holds: [
      ledge(9.2, 0.6, 9.2),
      solid(8.7, 2.2), solid(9.4, 3.7), ledge(8.9, 5.2, 0.8),
      crumbling(10.1, 6.6), crumbling(11.7, 7.5), solid(12.5, 9.1), solid(13.3, 9.5), solid(13.1, 11.2), solid(13.5, 12.6), crumbling(7.6, 6.5),
      crumbling(7, 8.2), solid(6.9, 9.7), solid(6, 10.2), solid(1.8, 9.1), solid(2.2, 10.5), solid(1.7, 12.1), ledge(2.4, 13.6, 0.8),
      solid(2, 15.3), solid(2.8, 16.7), solid(2.5, 18.5), solid(6.9, 17.3), solid(7.3, 18.9), solid(6.6, 20.3), solid(6.9, 22),
      solid(2.4, 20.8), solid(1.9, 22.3), solid(2.6, 24),
      // Out of the way
      solid(4.9, 6.6), crumbling(9.2, 15.9), loose(13.2, 20.6), solid(9.7, 11.8), solid(12.9, 24), solid(2.6, 5.7), solid(1.7, 2.4),
      crumbling(14.2, 3.6), solid(12.2, 17), solid(5, 3), solid(9.2, 23.2),
      ledge(2.3, 25.4, 0.8)
    ],
    spikes: [],
    spares: true,
    scenery: { ...SOUTHERN_DAY, seed: 133, grass: 13 }
  },
  // Sideways from one island to the next, and then a fork.
  {
    id: 'islands',
    name: 'Island Hopping',
    width: 15,
    height: 27.1,
    holds: [
      ledge(4.6, 0.6, 10.4),
      solid(5.5, 2.1), solid(6.5, 3.5), solid(6.9, 5), solid(6.5, 6.7), solid(2.3, 5.6), solid(1.9, 7), ledge(2.3, 8.6, 0.8),
      solid(2.4, 10.2), solid(2.5, 11.6), solid(6.8, 11.6), solid(7.1, 13.2), solid(11.2, 13.1), solid(11.7, 14.4), solid(11.3, 16.1),
      ledge(11.5, 17.6, 0.8),
      solid(12.3, 19.2), solid(13.1, 20.8), solid(13.2, 22.2), solid(13, 24), solid(13.5, 25.5), solid(10.6, 19), solid(10.1, 20.6),
      solid(6, 19.5), solid(6.2, 21.1), solid(6.6, 22.8), solid(6.4, 24.2),
      // Out of the way
      solid(3.2, 18.4), solid(12, 2.7), crumbling(9.2, 10), solid(1, 18.7), solid(4.7, 12.9), solid(3.9, 22.6), solid(1, 14.2),
      solid(12.9, 10.8), solid(0.6, 22), solid(9.2, 5.5), solid(14, 6.3),
      ledge(6.9, 25.6, 0.8)
    ],
    spikes: [{ x: 3.6, y: 10.7 }, { x: 8.2, y: 12.1 }],
    scenery: { ...SOUTHERN_DAY, seed: 150, grass: 12 }
  },
  // The launch breaks under them, with a tower to either side. Only one goes on.
  {
    id: 'no-way-back',
    name: 'No Way Back',
    width: 13.5,
    height: 23.5,
    holds: [
      ledge(6.8, 0.6, 6.8),
      solid(7.4, 2.1), solid(6.6, 3.8), ledge(7, 5.1, 0.8),
      crumbling(7.1, 6.8), crumbling(6.8, 8.2), solid(11.3, 6.7), solid(11.8, 8.3), solid(11.4, 9.8), crumbling(12, 11.2), solid(11.6, 12.8),
      solid(2.6, 7), solid(2.1, 8.5), solid(2.2, 10), solid(1.8, 11.4), ledge(2.3, 13, 0.8),
      solid(1.9, 14.6), solid(2.4, 16.3), solid(2.4, 17.8), solid(7.2, 16.7), solid(7.8, 18.1), solid(7.5, 19.9), solid(2.5, 18.8),
      loose(1.9, 20.5), solid(2.2, 22),
      // Out of the way
      solid(8.4, 10.5), solid(6.1, 11.9), loose(11.5, 19.6), solid(4.3, 3.4), crumbling(9.3, 13.9), solid(4.5, 15.9), solid(9.1, 5.2),
      loose(11.3, 2.7), loose(12.8, 16.8),
      ledge(7.2, 21, 0.8)
    ],
    spikes: [],
    spares: true,
    scenery: { ...SOUTHERN_DAY, seed: 167, grass: 10 }
  },
  // The hut is a camp at the top of a dead end. It brings back lives, but they have to come down again.
  {
    id: 'hut',
    name: 'The Hut',
    width: 17.5,
    height: 28.9,
    holds: [
      ledge(13.2, 0.6, 13.2),
      solid(14.3, 1.9), solid(15.5, 3.3), solid(16.1, 5.1), crumbling(15.6, 6.5), solid(16.1, 8.1), solid(12, 1.9), solid(11.1, 3.6),
      solid(11.4, 5.1), solid(11.1, 6.6), solid(6.8, 5.4), solid(6.3, 7.1), ledge(7, 8.5, 0.8),
      solid(6.6, 10.2), solid(6.8, 11.7), solid(7.8, 13.2), solid(8.6, 14.7), ledge(9, 16.3, 0.7), solid(2.3, 10.5), solid(1.9, 12.1),
      solid(2.4, 13.8), solid(1.9, 15.3), solid(2.4, 16.8), ledge(2.2, 18.4, 0.8),
      solid(2.4, 20), solid(2.2, 21.6), solid(6.3, 21.5), solid(6.7, 23.1), solid(6.4, 24.5), solid(2.2, 24.4), solid(2, 25.8),
      solid(2, 27.4),
      // Out of the way
      solid(14.5, 12.4), solid(10.7, 22.7), loose(16, 22), solid(2.1, 5.6), solid(3, 2.7), solid(14.1, 25.4), solid(7.5, 2.4),
      solid(12.4, 10.1), solid(5.2, 16.5), loose(12.2, 18.6), solid(10.7, 12.4), loose(9, 10.1),
      ledge(6.5, 27.1, 0.8)
    ],
    spikes: [{ x: 3.2, y: 20.6 }, { x: 5.4, y: 23.5 }, { x: 3.2, y: 26.3 }],
    spares: true,
    scenery: { ...SOUTHERN_DAY, seed: 184, grass: 12 }
  },
  // The nearest tower takes a throw to get into and another to get out of.
  {
    id: 'wrong-tower',
    name: 'Wrong Tower',
    width: 17.5,
    height: 25.3,
    holds: [
      ledge(13, 0.6, 13),
      solid(14.3, 2), solid(15.2, 3.4), solid(16, 5.1), solid(15.6, 6.6), solid(15.9, 8.3), solid(11.7, 1.9), solid(11.1, 3.5),
      solid(11.4, 5.3), solid(11, 6.5), solid(6.6, 5.5), solid(6.1, 7.1), ledge(6.7, 8.5, 0.8),
      solid(6.9, 10.1), solid(6.8, 11.8), solid(2.2, 10.5), solid(1.6, 12.1), solid(2.1, 13.6), solid(1.5, 15.2), solid(2.1, 16.8),
      solid(7.7, 13.3), crumbling(12.3, 11.9), solid(12.8, 13.6), solid(12.3, 15.2), ledge(12.5, 16.7, 0.8),
      crumbling(11, 17.7), crumbling(9.5, 17.6), crumbling(7.8, 18), solid(7.3, 18.9), solid(6.3, 19.3), solid(6, 20.8), solid(6.2, 22.2),
      solid(5.9, 23.8),
      // Out of the way
      solid(16.9, 18.6), crumbling(2.8, 6.2), solid(14.5, 20.1), solid(16.4, 14.8), solid(13.8, 8.8), loose(6.3, 2.4), loose(9.5, 9),
      solid(10.1, 12.8), loose(1.8, 20.9), solid(8.6, 2.4),
      ledge(10.2, 22.6, 0.8)
    ],
    spikes: [],
    spares: true,
    scenery: { ...SOUTHERN_DAY, seed: 201, grass: 10 }
  },
  // The second camp has no way up. The way on is down the side of it.
  {
    id: 'down-first',
    name: 'Down First',
    width: 17.5,
    height: 30.8,
    holds: [
      ledge(2.2, 0.6, 15.3),
      solid(2.7, 2.2), solid(2, 3.6), ledge(2.4, 5.3, 0.8),
      solid(2, 7), solid(2.7, 8.4), solid(2.5, 10), solid(6.8, 8.8), solid(7.2, 10.4), solid(6.6, 11.9), ledge(7, 13.6, 0.8),
      solid(8.6, 12.5), solid(9.6, 11.3), solid(10, 9.7), crumbling(10.5, 8.1), solid(15, 8.4), solid(15.4, 10), solid(14.9, 11.7),
      solid(15.3, 13.3), solid(15, 14.9), loose(15.3, 16.6), ledge(15.1, 17.9, 0.8),
      solid(15.3, 19.5), solid(14.9, 21.2), solid(15.2, 22.7), loose(10.8, 21.5), solid(10.3, 23), solid(10.8, 24.4), solid(10.4, 26),
      loose(14.8, 24.8), solid(15.1, 26.1), solid(14.8, 27.7),
      // Out of the way
      crumbling(6.2, 20.8), solid(6, 27.4), solid(16.2, 3.1), solid(2.1, 20.8), solid(4.6, 24.8), solid(7, 4.5), solid(0.8, 15.4),
      loose(2.1, 23.9), solid(6.8, 17.3), solid(9.6, 3.2), solid(4.6, 5.5), solid(12.7, 14.3),
      ledge(15.3, 29.3, 0.8)
    ],
    spikes: [],
    spares: true,
    scenery: { ...SOUTHERN_DAY, seed: 218, grass: 12 }
  },
  // The wrong way goes on and on, by way of a second tower. The right one needs the spike low down.
  {
    id: 'folly',
    name: 'The Folly',
    width: 19,
    height: 27.1,
    holds: [
      ledge(13.8, 0.6, 13.8),
      solid(14.9, 1.9), solid(16.1, 3.4), solid(16.7, 4.9), solid(16.4, 6.6), solid(16.8, 8.3), solid(12.6, 1.9), solid(11.9, 3.5),
      solid(12.1, 5.1), solid(11.7, 6.7), solid(7.2, 5.4), crumbling(6.9, 6.9), ledge(7.3, 8.6, 0.8),
      crumbling(7.5, 10.2), solid(7.9, 11.7), solid(6.9, 13), solid(6.3, 14.5), solid(6.3, 16), crumbling(1.8, 14.9), solid(1.4, 16.6),
      solid(1.8, 18), solid(12.2, 11.7), solid(12.6, 13.1), solid(12.3, 14.8), crumbling(12.6, 16.1), ledge(12, 17.7, 0.8),
      crumbling(11.9, 19.3), crumbling(12.2, 20.9), solid(7.6, 19.4), solid(7, 21), crumbling(7.5, 22.3), solid(7, 23.9), solid(7.4, 25.4),
      crumbling(16.6, 19.6), solid(17, 21.1), solid(16.9, 22.6), crumbling(17.2, 24.2),
      // Out of the way
      solid(16.3, 13.1), crumbling(3.7, 20.9), loose(14.6, 22), solid(3.8, 4.8), crumbling(2.8, 11.5), solid(0.7, 21.7), crumbling(1.4, 5.8),
      solid(18.4, 17.5), solid(13.7, 9.3), solid(5.1, 10), solid(3.8, 16.4),
      ledge(16.8, 25.6, 0.8)
    ],
    spikes: [{ x: 8.8, y: 10.7 }],
    spares: true,
    scenery: { ...SOUTHERN_DAY, seed: 235, grass: 10 }
  },
  // Launches that only hold for one good moment, and then two ladders.
  {
    id: 'brittle',
    name: 'Brittle',
    width: 15,
    height: 30.5,
    holds: [
      ledge(4.3, 0.6, 10.7),
      solid(3.5, 2.1), solid(2.6, 3.6), solid(2.1, 5.1), solid(2.5, 6.5), solid(6.1, 6.1), solid(6.6, 7.6), ledge(6.2, 9.3, 0.8),
      solid(6.6, 10.9), solid(6, 12.4), crumbling(6.2, 14), solid(1.8, 12.7), solid(1.4, 14.3), solid(1.8, 15.8), crumbling(1.4, 17.4),
      solid(6, 16.1), solid(6.5, 17.7), solid(6, 19.2), ledge(6.1, 20.8, 0.8),
      crumbling(4.9, 22.2), crumbling(3.3, 23.1), solid(2.3, 24.7), loose(1.5, 25), solid(1.8, 26.7), solid(1.4, 28.3), crumbling(7.2, 22.2),
      crumbling(8, 23.7), solid(8, 25.4), crumbling(9.1, 25.9), solid(13.3, 24.6), solid(13.1, 26), crumbling(13.4, 27.6),
      // Out of the way
      solid(12.3, 13.2), loose(8.4, 3.3), crumbling(14.1, 9.9), solid(11.8, 5.1), solid(4.9, 27.6), solid(14, 5.5), solid(10.6, 10.7),
      loose(10.4, 19.9), solid(14, 20.6), solid(9.2, 13.2), crumbling(8.9, 17), solid(3.9, 9.6),
      ledge(12.8, 29, 0.8)
    ],
    spikes: [{ x: 3.4, y: 5.6 }],
    spares: true,
    scenery: { ...SOUTHERN_DAY, seed: 252, grass: 10 }
  },
  // Thrown further and further down, to the foot of the only tower up.
  {
    id: 'stairs',
    name: 'Stairs Down',
    width: 15.5,
    height: 35.1,
    holds: [
      ledge(4.5, 0.6, 11),
      solid(5.4, 2.2), solid(6.5, 3.6), solid(6.7, 5), solid(6.4, 6.6), solid(2.3, 5.5), solid(2, 7.1), ledge(2.3, 8.6, 0.8),
      solid(1.9, 10.2), solid(2.6, 11.8), solid(2.3, 13.3), solid(6.7, 12.3), solid(7.2, 13.7), solid(6.6, 15.3), solid(6.9, 17),
      solid(2.3, 15.8), solid(2, 17.5), solid(2.5, 18.9), ledge(2.2, 20.3, 0.8),
      solid(3.6, 19.2), solid(3.9, 17.7), solid(8.3, 18), solid(8.7, 16.3), solid(8.2, 14.7), solid(13.5, 15.2), solid(13.7, 16.7),
      solid(13.3, 18.3), solid(13.7, 19.9), crumbling(13.3, 21.4), solid(13.7, 23.1), ledge(13.3, 24.7, 0.8),
      solid(13.2, 26.2), solid(13.4, 27.9), loose(9, 27.8), crumbling(8.6, 29.2), solid(8.9, 30.7), solid(13.2, 30.7), solid(13.5, 32.2),
      solid(13.4, 33.6),
      // Out of the way
      solid(11.6, 7.2), solid(8.4, 24.1), solid(2.6, 29), loose(5.3, 29.7), solid(8.7, 8.5), solid(2.9, 25.7), crumbling(12.4, 11.4),
      solid(6.8, 27), solid(10.3, 21.1), solid(11.2, 3.9), solid(8.8, 3.6), loose(10.8, 25.3), solid(10, 11.6), solid(0.8, 26.3),
      ledge(8.7, 33.4, 0.8)
    ],
    spikes: [{ x: 12.3, y: 26.9 }, { x: 10, y: 29.8 }, { x: 12.3, y: 32.6 }],
    spares: true,
    scenery: { ...SOUTHERN_DAY, seed: 269, grass: 11 }
  },
  // Launches and landings that all give way, and then a choice with no way back.
  {
    id: 'good-moment',
    name: 'One Good Moment',
    width: 13.5,
    height: 41.5,
    holds: [
      ledge(4.7, 0.6, 8.8),
      solid(3.9, 2.1), solid(2.8, 3.5), crumbling(2.5, 5), solid(2.7, 6.6), solid(6.5, 6), solid(7, 7.6), ledge(6.5, 9.3, 0.8),
      solid(7, 10.9), crumbling(6.3, 12.3), crumbling(6.5, 14), solid(2, 12.6), solid(1.6, 14.3), solid(2, 15.9), crumbling(1.7, 17.4),
      solid(6.2, 16.1), solid(6.7, 17.7), solid(6.4, 19.3), ledge(6.5, 20.7, 0.8),
      solid(6.1, 22.2), solid(6.7, 23.8), crumbling(6.5, 25.5), loose(11, 24.1), solid(11.5, 25.7), solid(11, 27.1), solid(11.4, 28.8),
      loose(6.8, 27.6), solid(6.4, 28.9), solid(6.9, 30.6), ledge(6.5, 32.2, 0.8),
      crumbling(6.5, 33.7), crumbling(6.6, 35.4), solid(2.1, 33.9), solid(1.5, 35.3), solid(1.9, 37), solid(1.4, 38.5), solid(1.8, 39.8),
      crumbling(11, 34.2), solid(11.6, 35.6), solid(11.2, 37.1), crumbling(11.7, 38.7),
      // Out of the way
      solid(11.5, 4.7), solid(2.1, 21.4), crumbling(10.1, 19.6), solid(1, 25.7), solid(9.7, 11.7), solid(11.8, 8), solid(4, 28.4),
      solid(8.6, 2.4), crumbling(4.6, 37.1), solid(3.2, 25.2), solid(12.2, 14), solid(8.8, 35.7), solid(0.6, 8.7), solid(9.8, 16.5),
      solid(4.2, 13.5), solid(1.2, 29.6), crumbling(12.7, 19.5),
      ledge(11.3, 40, 0.8)
    ],
    spikes: [{ x: 3.8, y: 5.6 }],
    spares: true,
    scenery: { ...SOUTHERN_DAY, seed: 286, grass: 12 }
  },
  // Over the top and down, along the islands, and down once more.
  {
    id: 'edge',
    name: 'Over the Edge',
    width: 15.5,
    height: 30,
    holds: [
      ledge(4.3, 0.6, 11.2),
      solid(5.1, 2.1), solid(6.2, 3.6), solid(6.7, 5), solid(6.1, 6.7), solid(2.2, 5.5), solid(1.8, 7), ledge(2.1, 8.7, 0.8),
      solid(2.9, 10.3), solid(4.1, 11.6), solid(5.7, 12.4), solid(7.1, 11.8), solid(8, 10.2), solid(8.4, 8.8), solid(7.8, 7.1),
      loose(13.5, 7.5), solid(13.7, 8.9), solid(13.3, 10.4), crumbling(13.7, 12.2), solid(13.3, 13.6), ledge(13.4, 15.1, 0.8),
      crumbling(13.2, 16.8), solid(13.1, 18.2), solid(8.9, 18.1), solid(8.3, 19.5), solid(4.1, 19.6), solid(3.5, 21), loose(4, 22.6),
      ledge(3.6, 24.1, 0.8),
      solid(5.1, 23), solid(6.2, 21.7), loose(6.7, 20.2), solid(7.1, 18.6), solid(11.8, 18.9), solid(12.1, 20.4), crumbling(11.8, 22.2),
      solid(12.1, 23.6), solid(11.7, 25.2), solid(12.1, 26.9),
      // Out of the way
      solid(10.3, 14.6), solid(6.7, 25.9), solid(11, 7.6), solid(8.6, 24), solid(0.7, 12.3), solid(11.2, 3.7), solid(8.8, 3.4),
      solid(1.6, 17.5), solid(0.8, 22.4), loose(1.3, 25.8), solid(2.7, 14.3), solid(14.9, 22.4),
      ledge(11.8, 28.5, 0.8)
    ],
    spikes: [{ x: 12.1, y: 17.2 }, { x: 7.3, y: 18.6 }],
    spares: true,
    scenery: { ...SOUTHERN_DAY, seed: 303, grass: 8 }
  },
  // Ladders, a bridge and launches that all break behind them.
  {
    id: 'nothing-holds',
    name: 'Nothing Holds',
    width: 18,
    height: 43.9,
    holds: [
      ledge(12.7, 0.6, 12.7),
      crumbling(14, 2.1), solid(15, 3.4), solid(15.7, 5), solid(15.3, 6.7), solid(15.7, 8.3), solid(11.6, 2), solid(10.6, 3.5),
      solid(11, 5.1), solid(10.7, 6.6), solid(6, 5.5), crumbling(5.8, 6.9), ledge(6.2, 8.5, 0.8),
      crumbling(4.8, 9.7), crumbling(3.3, 10.8), solid(2.4, 12.3), solid(1.5, 12.8), solid(1.9, 14.4), crumbling(1.3, 15.8), crumbling(7.5, 9.8),
      crumbling(8, 11.5), solid(8.2, 13), solid(9.1, 13.5), solid(13.6, 12.3), solid(13.2, 13.8), solid(13.5, 15.4), ledge(13, 16.7, 0.8),
      crumbling(11.6, 17.8), crumbling(10, 17.6), crumbling(8.2, 18), crumbling(7.7, 19.1), solid(6.7, 19.2), solid(6.3, 20.8), solid(6.8, 22.2),
      solid(6.2, 23.9), ledge(10.9, 22.8, 0.8),
      solid(11.2, 24.4), solid(10.7, 25.8), crumbling(10.8, 27.5), crumbling(6.3, 26.3), solid(5.9, 27.9), solid(6.4, 29.5), crumbling(6, 31),
      solid(10.7, 29.6), solid(11.3, 31.1), solid(10.8, 32.8), ledge(10.9, 34.4, 0.8),
      crumbling(11, 35.9), crumbling(10.9, 37.4), solid(6.4, 36), solid(6, 37.6), solid(6.3, 39.2), solid(5.7, 40.5), crumbling(6.1, 42.1),
      solid(15.6, 36.3), solid(16, 37.7), solid(15.7, 39.4), solid(16.3, 40.8),
      // Out of the way
      solid(17.5, 34.5), solid(1.6, 22.5), solid(3.3, 30.1), solid(16.4, 18), solid(13.4, 31), crumbling(1.2, 4.9), crumbling(8.8, 40.2),
      solid(1.8, 39.1), loose(16.8, 25.1), solid(8.3, 34.1), solid(3.7, 33.8), solid(16.6, 30.2), solid(8.2, 4.6), solid(15.5, 21.4),
      solid(1.6, 32.4), solid(2.7, 18.3), solid(13, 7.7), crumbling(3.3, 25.1),
      ledge(15.9, 42.4, 0.8)
    ],
    spikes: [],
    spares: true,
    scenery: { ...SOUTHERN_DAY, seed: 320, grass: 11 }
  },
  // A bit of everything: the hut, the choice, the arch, a false summit and spikes.
  {
    id: 'whole-mountain',
    name: 'The Whole Mountain',
    width: 19,
    height: 51.9,
    holds: [
      ledge(10.8, 0.6, 10.8),
      solid(12, 1.9), solid(13.1, 3.4), solid(13.6, 5.1), solid(13.2, 6.5), solid(13.6, 8.3), solid(9.7, 2), solid(8.7, 3.5),
      loose(9.1, 5.3), solid(8.7, 6.7), solid(4.2, 5.4), solid(3.7, 7.1), ledge(4.2, 8.5, 0.8),
      solid(4.4, 10.2), solid(4.4, 11.7), solid(3.4, 13.2), solid(2.7, 14.8), ledge(2.3, 16.3, 0.7), solid(9, 10.4), solid(9.3, 12.1),
      solid(8.9, 13.6), solid(9.4, 15.2), solid(9, 16.9), ledge(9.3, 18.6, 0.8),
      crumbling(9.3, 20.2), crumbling(9.2, 21.8), solid(13.9, 20.2), solid(14.5, 21.9), solid(14, 23.3), crumbling(14.4, 24.9), solid(13.9, 26.3),
      solid(4.8, 20.5), solid(4, 21.9), solid(4.4, 23.4), solid(4.1, 25), ledge(4.3, 26.6, 0.8),
      crumbling(5.3, 28.2), solid(6.1, 29.5), solid(7.9, 30.2), solid(9.4, 29.6), solid(10.2, 28.2), crumbling(10.7, 26.7), solid(10.1, 24.9),
      solid(15.7, 25.3), solid(16.2, 26.7), solid(15.6, 28.5), solid(16, 30), solid(15.5, 31.6), ledge(15.8, 33.1, 0.8),
      solid(15, 34.6), solid(14.8, 36.2), solid(15.5, 37.5), solid(16.5, 38.9), solid(17.3, 40.4), solid(17.5, 41.9), loose(16.9, 43.5),
      solid(10.1, 35), solid(9.7, 36.7), solid(10.2, 38.2), solid(9.8, 39.9), ledge(10.3, 41.4, 0.8),
      loose(10.1, 42.9), solid(10.3, 44.5), solid(5.9, 44.4), solid(5.5, 46), solid(5.9, 47.5), solid(10.3, 47.3), solid(10.5, 48.9),
      solid(10.3, 50.4),
      // Out of the way
      solid(6.8, 23.9), solid(13.1, 30.6), solid(5.6, 15.8), crumbling(12.2, 17.4), solid(15.5, 16), solid(2.7, 32.2), loose(3.5, 43.7),
      solid(0.5, 41.4), crumbling(17.5, 17.6), solid(0.6, 46.4), loose(12.4, 11), crumbling(17.3, 21.8), crumbling(0.7, 4.6), solid(13, 43.6),
      loose(0.9, 37.8), solid(4.4, 37.5), solid(16.8, 4.3), loose(6.6, 40.9), solid(17.4, 9), solid(1.1, 28), solid(0.6, 32.9),
      ledge(5.7, 50.2, 0.8)
    ],
    spikes: [{ x: 9.3, y: 43.6 }, { x: 6.9, y: 46.5 }, { x: 9.3, y: 49.3 }],
    spares: true,
    scenery: { ...SOUTHERN_DAY, seed: 337, grass: 12 }
  }
];
