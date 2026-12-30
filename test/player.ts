// A simulated player, to see whether a wall can be climbed and how it goes
import { Game, HANG_MOST, REACH, ROPE, SHORTEST, STONE_SIZE, grazes, longest, passes, slipsPast, spans, touches, type GameEvent } from '../src/game.ts';
import { seeded, type Random } from '../src/random.ts';
import { distance, onRope, startSwing, stepFlight, stepSwing, type Moving } from '../src/swing.ts';
import type { Hold, Wall } from '../src/wall.ts';

export const STEP = 1 / 240;
const SAMPLE = 1 / 60;
const LONGEST_SWING = 8; // seconds, about what an anchor lasts
const HOLDS_OUT = 5.5; // seconds that a crumbling anchor can be planned on, with someone lowered from it
const EASY = 0.1; // seconds. A gap needs a time to let go at least this long to be planned on.

/** When to let go to land on a hold */
export interface Window { to: Hold, rope: number, from: number, until: number }

/** What someone gets a proper grip on, or null if it's nothing or only with one hand */
const lands = (wall: Wall, holds: readonly Hold[], anchor: Hold, body: Moving): Hold | null => {
  const passing = new Set(holds.filter((each) => passes(anchor, body, each)));
  for (let time = 0; time < 2 && body.y > Math.max(0, anchor.y - 7); time += SAMPLE) {
    const before = { x: body.x, y: body.y };
    stepFlight(body, wall.width, SAMPLE);
    passing.forEach((each) => { if (!grazes(body, each)) { passing.delete(each); } });
    const near = holds.filter((each) => !passing.has(each) && grazes(body, each));
    const hold = near.find((each) => touches(body, each));
    if (hold !== undefined || near.some((each) => slipsPast(before, body, each))) {
      return hold ?? null;
    }
  }
  return null;
};

/** Every time to let go of a rope of some length that lands on something */
export function windows (wall: Wall, anchor: Hold, rope: number): Window[] {
  const found: Window[] = [];
  const swing = startSwing(rope, anchor.x < wall.width / 2 ? 1 : -1);
  const holds = wall.holds.filter((each, i) => i > 0 && (each !== anchor || each.kind === 'ledge') && spans(anchor, each));
  const enough = anchor.kind === 'crumbling' ? HOLDS_OUT - rope / 3 : LONGEST_SWING;
  let last: Window | undefined;
  for (let time = 0; time < enough; time += SAMPLE) {
    const to = lands(wall, holds, anchor, onRope(anchor, rope, swing));
    if (to !== null && last?.to === to && last.until > time - 1.5 * SAMPLE) {
      last.until = time;
    } else if (to !== null) {
      found.push(last = { to, rope, from: time, until: time });
    }
    for (let i = 0; i < 4; i++) {
      stepSwing(swing, anchor, rope, wall, SAMPLE / 4);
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

/** What to do next: climb to a hold, throw the lower climber to one, or pull them up to hang below */
export type Move = { who: 0 | 1, to: Hold, by: 'climb' | 'throw' | 'haul' };
const RISK = { climb: 1, throw: 4, haul: 2 };
const TIGHT = 0.3; // seconds. With less time than this to let go, a throw is for when there's nothing else.

/** Where both are, and what has broken off. One may hang below the other, who then has the hold they both have here. */
export interface Place { readonly pair: readonly [Hold, Hold], readonly hangs: 0 | 1 | null, readonly gone: ReadonlySet<Hold> }

export const keyOf = ({ holds }: Wall, { pair, hangs, gone }: Place): string =>
  [...pair.map((hold) => holds.indexOf(hold)), hangs, ...[...gone].map((hold) => holds.indexOf(hold)).sort((a, b) => a - b)].join();

const isBad = ({ kind }: Hold): boolean => kind === 'loose' || kind === 'crumbling';

/**
 * Everything that can be done from a place, and where that leads. A bad hold is gone once it's left, and takes those below with it. Nobody waits on a
 * loose one, so whoever is on it goes next. least is how long there has to be to let go for a throw to count.
 */
export function movesFrom (wall: Wall, place: Place, least = EASY): { move: Move, next: Place, risk: number }[] {
  const { pair, hangs, gone } = place;
  const found: { move: Move, next: Place, risk: number }[] = [];
  const hurries = ([0, 1] as const).find((i) => pair[i].kind === 'loose' && hangs !== i);
  for (const who of [0, 1] as const) {
    if (hangs === 1 - who || (hurries !== undefined && hurries !== who)) {
      continue; // they have someone to hold, or someone else can't wait
    }
    const [mine, theirs] = [pair[who], pair[1 - who]];
    const at = hangs === who ? { x: mine.x, y: mine.y - SHORTEST } : mine;
    const add = (to: Hold, by: Move['by'], risk = RISK[by]): void => {
      const leaves = isBad(mine) && hangs !== who && mine !== theirs;
      // It takes the bad ones under it too, unless it lands on someone first
      const under = (hold: Hold): boolean => isBad(hold) && hold !== theirs && hold.y < mine.y && Math.abs(hold.x - mine.x) < STONE_SIZE;
      found.push({
        move: { who, to, by },
        risk,
        next: { pair: who === 0 ? [to, theirs] : [theirs, to], hangs: by === 'haul' ? who : null, gone: leaves ? new Set([...gone, mine, ...wall.holds.filter(under)]) : gone }
      });
    };
    for (const hold of wall.holds) {
      if ((hold !== mine || hangs === who) && (hold !== theirs || hold.kind === 'ledge') && !gone.has(hold) &&
        distance(hold, at) <= REACH && distance(hold, theirs) <= Math.max(ROPE, distance(at, theirs))) {
        add(hold, 'climb');
      }
    }
    if (at.y <= theirs.y && theirs !== wall.holds[0] && theirs.kind !== 'loose') {
      for (const [hold, window] of throwsFrom(wall, theirs)) {
        if (size(window) >= least && !gone.has(hold) && (hold !== mine || hangs === who)) {
          add(hold, 'throw', RISK.throw * (size(window) < TIGHT ? 3 : 1));
        }
      }
      if (at.y < theirs.y - SHORTEST / 2) {
        add(theirs, 'haul');
      }
    }
  }
  return found;
}

/** The way with the least effort and risk to get both climbers to a hold they can share. hanging is who hangs below the other to begin with, and least is as for movesFrom. */
export function route (wall: Wall, from: readonly [Hold, Hold], to: Hold, { gone = new Set<Hold>() as ReadonlySet<Hold>, throwing = true, hanging = null as 0 | 1 | null, least = EASY } = {}): Move[] | null {
  interface Step { place: Place, last: Step | null, move: Move | null }
  const waiting: Step[][] = [[{ place: { pair: from, hangs: hanging, gone }, last: null, move: null }]]; // by what they cost to get to
  const seen = new Set<string>();
  for (let cost = 0; cost < waiting.length; cost++) {
    for (const step of waiting[cost] ?? []) {
      const { place } = step;
      const key = keyOf(wall, place);
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      if (place.pair[0] === to && place.pair[1] === to && place.hangs === null) {
        const moves: Move[] = [];
        for (let each: Step | null = step; each?.move != null; each = each.last) {
          moves.unshift(each.move);
        }
        return moves;
      }
      for (const { move, next, risk } of movesFrom(wall, place, least)) {
        if (throwing || move.by !== 'throw') {
          (waiting[cost + risk] ??= []).push({ place: next, last: step, move });
        }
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
  /** Between moves, and before they notice they're slipping */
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
    if (game.slipping) {
      wait -= STEP;
      if (wait <= 0) {
        game.steady();
        wait = pause;
      }
      continue;
    }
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
      const hangs = game.climbers[who].air === 'hanging';
      const puller = by === 'haul' && !hangs ? 1 - who : who;
      if (game.active !== puller) {
        game.swap();
      }
      if (by === 'climb') {
        if (game.climber.grip > 0.25) {
          game.climb(to);
        }
      } else if (by === 'haul') {
        game.bringUp();
      } else if (game.partner.grip > (hangs ? HANG_MOST : 1) - 0.05) {
        plan = throwsFrom(wall, game.partner.hold).get(to) ?? null;
        rope = plan === null ? 1.5 : Math.min(plan.rope + error(off), longest(wall, game.partner) - 0.01);
        game.lower();
      }
    }
  }
  return { game, events };
}
