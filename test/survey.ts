// What there is to find on a wall: whether it can be climbed, and where it leads the wrong way
import type { Hold, Wall } from '../src/wall.ts';
import { keyOf, movesFrom, type Place } from './player.ts';

const FAINT = 0.03; // seconds. A throw that's almost impossible still counts as a way out, so a dead end is really one.

export interface Survey {
  /** Whether there's a way up at all, and with throws that can be planned on */
  solvable: boolean
  /** How far down the higher climber has to go on the way, whichever way they take, in meters */
  descent: number
  /** How far down a wrong turn has them go before they can go on, at most */
  detour: number
  /** The most they can climb, from where they started, to somewhere that only Camp gets them out of. 0 if there's nowhere. */
  trap: number
}

/** There can be too many for Math.max */
const most = (all: readonly number[]): number => all.reduce((a, b) => Math.max(a, b), 0);

const highest = ({ pair: [a, b] }: Place): number => Math.max(a.y, b.y);

/** Whether both are on a ledge, or on one further up */
const isThere = ({ pair: [a, b], hangs }: Place, to: Hold): boolean => a === b && hangs === null && a.kind === 'ledge' && a.y >= to.y;

/** Looks at every place both can get to between one ledge and another */
export function survey (wall: Wall, from: Hold, to: Hold): Survey {
  const places: Place[] = [{ pair: [from, from], hangs: null, gone: new Set() }];
  const at = new Map([[keyOf(wall, places[0]), 0]]);
  const back: number[][] = [[]];
  const goals: number[] = [];
  for (let i = 0; i < places.length; i++) {
    const place = places[i];
    if (isThere(place, to)) {
      goals.push(i);
      continue;
    }
    for (const { next } of movesFrom(wall, place, FAINT)) {
      const key = keyOf(wall, next);
      const known = at.get(key) ?? places.length;
      if (known === places.length) {
        at.set(key, known);
        places.push(next);
        back.push([]);
      }
      back[known].push(i);
    }
  }
  // The highest they can stay from each place to the top, worked out from the top down
  const stays = places.map(() => -Infinity);
  const order = new Map<number, number[]>();
  const wait = (i: number, low: number): void => {
    if (low > stays[i]) {
      stays[i] = low;
      order.set(low, [...order.get(low) ?? [], i]);
    }
  };
  goals.forEach((i) => { wait(i, highest(places[i])); });
  while (order.size > 0) {
    const low = Math.max(...order.keys());
    const next = order.get(low) as number[];
    order.delete(low);
    for (const i of next) {
      if (stays[i] === low) {
        back[i].forEach((before) => { wait(before, Math.min(low, highest(places[before]))); });
      }
    }
  }
  const down = places.map((place, i) => highest(place) - stays[i]); // Infinity where there's no way on
  const detours = down.filter(Number.isFinite);
  const traps = places.filter((_, i) => stays[i] === -Infinity).map((place) => highest(place) - from.y);
  return { solvable: goals.length > 0, descent: descent(wall, from, to), detour: most(detours), trap: most(traps) };
}

/** The least that they can get away with going down from the highest they have been, to the nearest half meter */
function descent (wall: Wall, from: Hold, to: Hold): number {
  for (let limit = 0; limit < 20; limit += 0.5) {
    const start: Place = { pair: [from, from], hangs: null, gone: new Set() };
    const waiting = [{ place: start, peak: from.y }];
    const seen = new Set<string>();
    for (const { place, peak } of waiting) {
      if (isThere(place, to)) {
        return limit;
      }
      for (const { next } of movesFrom(wall, place)) {
        const higher = Math.max(peak, highest(next));
        const key = `${keyOf(wall, next)}/${higher}`;
        if (higher - highest(next) <= limit && !seen.has(key)) {
          seen.add(key);
          waiting.push({ place: next, peak: higher });
        }
      }
    }
  }
  return Infinity;
}
