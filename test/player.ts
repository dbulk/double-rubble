// A simulated player, to see whether a wall can be climbed and how it goes
import { Game, REACH, ROPE, SHORTEST, distance, longest, onRope, passes, spans, startSwing, stepFlight, stepSwing, stopAtEdge, touches, type GameEvent } from '../src/game.ts';
import { seeded, type Random } from '../src/random.ts';
import type { Hold, Wall } from '../src/wall.ts';

export const STEP = 1 / 240;
const SAMPLE = 1 / 60;
const LONGEST_SWING = 8; // seconds, about what an anchor lasts
const EASY = 0.1; // seconds. A gap needs a time to let go at least this long to be planned on.

/** When to let go to land on a hold */
export interface Window { to: Hold, rope: number, from: number, until: number }

const lands = (wall: Wall, anchor: Hold, body: ReturnType<typeof onRope>): Hold | null => {
  const passing = new Set(wall.holds.filter((each) => passes(anchor, body, each)));
  for (let time = 0; time < 2 && body.y > Math.max(0, anchor.y - 7); time += SAMPLE) {
    stepFlight(body, wall.width, SAMPLE);
    passing.forEach((each) => { if (!touches(body, each)) { passing.delete(each); } });
    const hold = wall.holds.find((each, i) => i > 0 && !passing.has(each) && (each !== anchor || each.kind === 'ledge') &&
      spans(anchor, each) && touches(body, each));
    if (hold !== undefined) {
      return hold;
    }
  }
  return null;
};

/** Every time to let go of a rope of some length that lands on something */
export function windows (wall: Wall, anchor: Hold, rope: number): Window[] {
  const found: Window[] = [];
  const swing = startSwing(rope, anchor.x < wall.width / 2 ? 1 : -1);
  let last: Window | undefined;
  for (let time = 0; time < LONGEST_SWING; time += SAMPLE) {
    const to = lands(wall, anchor, onRope(anchor, rope, swing));
    if (to !== null && last?.to === to && last.until > time - 1.5 * SAMPLE) {
      last.until = time;
    } else if (to !== null) {
      found.push(last = { to, rope, from: time, until: time });
    }
    for (let i = 0; i < 4; i++) {
      stepSwing(swing, rope, SAMPLE / 4);
      stopAtEdge(swing, anchor, rope, wall.width);
    }
  }
  return found;
}

const size = ({ from, until }: Window): number => until - from;

const known = new Map<Hold, Map<Hold, Window>>();
/** The easiest way to throw someone from an anchor to each hold there's a way to */
export function throwsFrom (wall: Wall, anchor: Hold): Map<Hold, Window> {
  const best = known.get(anchor) ?? new Map<Hold, Window>();
  if (!known.has(anchor)) {
    known.set(anchor, best);
    for (let rope = 1.5; rope <= longest(wall, anchor); rope += 0.25) {
      for (const window of windows(wall, anchor, rope)) {
        if (size(window) > (best.has(window.to) ? size(best.get(window.to) as Window) : 0)) {
          best.set(window.to, window);
        }
      }
    }
  }
  return best;
}

/** What to do next: climb to a hold, throw the lower climber to one, or lower them and pull them up, to hang below */
export type Move = { who: 0 | 1, to: Hold, by: 'climb' | 'throw' | 'haul' };

/** The fewest moves to get both climbers to a hold they can share. One of them may hang below the other, who then has the hold they both have here. */
export function route (wall: Wall, from: readonly [Hold, Hold], to: Hold, { gone = new Set<Hold>() as ReadonlySet<Hold>, throwing = true, hanging = null as 0 | 1 | null } = {}): Move[] | null {
  const { holds } = wall;
  type Pair = readonly [Hold, Hold];
  const key = ([a, b]: Pair, hangs: 0 | 1 | null): string => [holds.indexOf(a), holds.indexOf(b), hangs].join();
  const waiting: { pair: Pair, hangs: 0 | 1 | null, last: number, move: Move | null }[] = [{ pair: from, hangs: hanging, last: -1, move: null }];
  const seen = new Set([key(from, hanging)]);
  for (let i = 0; i < waiting.length; i++) {
    const { pair, hangs } = waiting[i];
    if (pair[0] === to && pair[1] === to && hangs === null) {
      const moves: Move[] = [];
      for (let step = waiting[i]; step.move !== null; step = waiting[step.last]) {
        moves.unshift(step.move);
      }
      return moves;
    }
    for (const who of [0, 1] as const) {
      if (hangs === 1 - who) {
        continue; // they have someone to hold
      }
      const [mine, theirs] = [pair[who], pair[1 - who]];
      const at = hangs === who ? { x: mine.x, y: mine.y - SHORTEST } : mine;
      const add = (hold: Hold, by: Move['by']): void => {
        const next: Pair = who === 0 ? [hold, theirs] : [theirs, hold];
        const below = by === 'haul' ? who : null;
        if (!seen.has(key(next, below))) {
          seen.add(key(next, below));
          waiting.push({ pair: next, hangs: below, last: i, move: { who, to: hold, by } });
        }
      };
      for (const hold of holds) {
        if ((hold !== mine || hangs === who) && (hold !== theirs || hold.kind === 'ledge') && !gone.has(hold) &&
          distance(hold, at) <= REACH && distance(hold, theirs) <= Math.max(ROPE, distance(at, theirs))) {
          add(hold, 'climb');
        }
      }
      if (at.y <= theirs.y && theirs !== holds[0] && theirs.kind !== 'loose') {
        if (throwing) {
          for (const [hold, window] of throwsFrom(wall, theirs)) {
            if (size(window) >= EASY && !gone.has(hold)) {
              add(hold, 'throw');
            }
          }
        }
        add(theirs, 'haul');
      }
    }
  }
  return null;
}

export interface Skill {
  /** How far off the time they let go is at most, in seconds */
  late: number
  /** How far off the length of the rope is at most */
  off: number
  /** Between moves */
  pause: number
}

/** Plays a wall, letting go at any time at all if it's given no skill for that. Stops after a time limit in seconds. Calls watch after every step. */
export function climbWall (wall: Wall, seed: number, { late = 0.06, off = 0.2, pause = 0.8 }: Partial<Skill> = {}, limit = 400, watch?: (game: Game) => void): { game: Game, events: Map<GameEvent, number> } {
  const game = new Game(wall, seeded(seed));
  const random: Random = seeded(seed + 1000);
  const error = (most: number): number => (random() + random() - 1) * most;
  const events = new Map<GameEvent, number>();
  const top = wall.holds[wall.holds.length - 1];
  let wait = pause;
  let plan: Window | null = null;
  let rope = 0;
  let letGo = Infinity;
  while (!game.won && game.time < limit) {
    for (const event of game.step(STEP)) {
      events.set(event, (events.get(event) ?? 0) + 1);
      if (event === 'swung') {
        // They see how long the rope came out, and pick the best time for that
        const anchor = game.partner.hold as Hold;
        const best = plan === null ? undefined : windows(wall, anchor, game.rope).filter(({ to }) => to === plan?.to).sort((a, b) => size(b) - size(a))[0];
        letGo = plan === null || best === undefined ? Infinity : game.time + (late === Infinity ? random() * LONGEST_SWING : (best.from + best.until) / 2 + error(late));
      }
    }
    watch?.(game);
    if (game.climber.air !== null && game.climber.air !== 'hanging') {
      wait = pause;
      if (game.climber.air === 'lowering' && game.rope >= rope) {
        game.setRope();
      } else if (game.climber.air === 'swinging' && letGo === Infinity) {
        game.pullUp();
      } else if (game.climber.air === 'swinging' && game.time >= letGo) {
        game.letGo();
      }
      continue;
    }
    wait -= STEP;
    if (wait > 0 || game.partner.hold === null) {
      continue;
    }
    wait = pause;
    const goal = wall.holds.find(({ kind, y }) => kind === 'ledge' && y > game.camp.y) ?? top;
    const moves = route(wall, [game.climbers[0].hold ?? game.partner.hold, game.climbers[1].hold ?? game.partner.hold], goal,
      { gone: game.gone, hanging: game.climber.air === 'hanging' ? game.active : null });
    if (moves === null) {
      game.backToCamp(); // there's no way on
    } else if (moves.length > 0) {
      const { who, to, by } = moves[0];
      if (game.active !== who) {
        game.swap();
      }
      if (by === 'climb') {
        game.climb(to);
      } else if (game.partner.grip > 0.9) {
        plan = by === 'throw' ? throwsFrom(wall, game.partner.hold).get(to) ?? null : null;
        rope = plan === null ? 1.5 : Math.min(plan.rope + error(off), longest(wall, game.partner) - 0.01);
        game.lower();
      }
    }
  }
  return { game, events };
}
