import { ROPE, spans, type Climber, type Game } from './game.ts';
import { distance } from './swing.ts';
import { ARM, CHEST, upward, type Figure, type Limb } from './figure.ts';
import { Rope } from './rope.ts';
import type { Hold, Point } from './wall.ts';

/** From a ledge down to its top, where feet go */
export const LEDGE_TOP = 0.55;

const STEP = 1 / 240;
const HANGS = 0.34; // meters below a hold
const BESIDE = 0.26; // and to the side of it, so their head isn't in front
const DROOPS = 0.07; // further, with no grip left
const STANDS = 0.2; // above the middle of a ledge
const DANGLES = 0.3; // below where the rules have someone hanging, clear of their partner's feet
const APART = 0.4; // to the side, for each of two on one ledge
const STRETCH = ARM + CHEST - 0.03; // as far from a hold as a hand on it allows
const NEAR = 0.6; // from a hold to be on it, and not on the way
const MEETS = 14; // how fast the body gets to where the rules have it, once off the wall
const TUG = 0.09; // meters the one holding on gives, for each g on the rope
const MOST_TUG = 0.22;
const JERK = 2.5; // meters a second, when the rope stops a fall
const HEAVE = 0.2; // meters, pulling someone up
const HEAVES = 11; // radians a second
const TIRES = 0.55; // the grip they start to shake at
const SHAKE = 0.035;
const SEES = 1.9; // how far off someone flying reaches for a hold
const GRAVITY = 9.8;

/** How a body is pulled to where it's going: how fast it swings, and how soon that dies away, where 1 is with no swing at all */
type Spring = readonly [number, number];
const CLIMBS: Spring = [13, 0.5];
const HAULED: Spring = [12, 0.7];
const LOWERED: Spring = [30, 0.9];
const HANGING: Spring = [9, 0.35];

const clamp = (value: number, most: number): number => Math.max(-most, Math.min(most, value));
const ease = (rate: number, elapsed: number): number => 1 - Math.exp(-rate * elapsed);

/** Someone as they're drawn. This goes after where the rules have them, with some weight. */
export class Body implements Figure {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  lean = 0;
  readonly hands: [Limb, Limb];
  readonly feet: [Limb, Limb];
  facing = 1;
  /** The hand on the hold */
  lead: 0 | 1 = 1;
  stride = 0;
  /** Where the rules had them last */
  last: Point = { x: 0, y: 0 };

  constructor () {
    const limb = (): Limb => ({ x: 0, y: 0, bendX: 0, bendY: 0 });
    this.hands = [limb(), limb()];
    this.feet = [limb(), limb()];
  }

  put ({ x, y }: Point, rules: Point): void {
    Object.assign(this, { x, y, vx: 0, vy: 0, lean: 0, last: { x: rules.x, y: rules.y } });
    for (const limb of [...this.hands, ...this.feet]) {
      Object.assign(limb, { x, y });
    }
  }

  /** Goes after a point that has moved on since the last time */
  chase (rules: Point, offset: Point, [speed, damping]: Spring, tied: Point | null, elapsed: number): void {
    const steps = Math.ceil(elapsed / STEP);
    const dt = elapsed / steps;
    for (let i = 1; i <= steps; i++) {
      const x = this.last.x + (rules.x - this.last.x) * i / steps + offset.x;
      const y = this.last.y + (rules.y - this.last.y) * i / steps + offset.y;
      this.vx += (speed ** 2 * (x - this.x) - 2 * damping * speed * this.vx) * dt;
      this.vy += (speed ** 2 * (y - this.y) - 2 * damping * speed * this.vy) * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (tied !== null) {
        this.keepWithin(tied);
      }
    }
  }

  /** Is where the rules have them, but for what's left of being elsewhere before */
  match ({ x, y, vx, vy }: Climber, elapsed: number): void {
    const left = 1 - ease(MEETS, elapsed);
    this.x = x + (this.x - this.last.x) * left;
    this.y = y + (this.y - this.last.y) * left;
    this.vx = vx;
    this.vy = vy;
  }

  /** An arm's length from a hold, they swing round it instead of on */
  private keepWithin (hold: Point): void {
    const far = distance(this, hold);
    if (far > STRETCH) {
      const [dx, dy] = [(this.x - hold.x) / far, (this.y - hold.y) / far];
      const out = Math.max(0, this.vx * dx + this.vy * dy);
      this.x = hold.x + dx * STRETCH;
      this.y = hold.y + dy * STRETCH;
      this.vx -= dx * out;
      this.vy -= dy * out;
    }
  }
}

/** Where the hands and feet go. What's on the rock stays there, and the rest goes along with the body. */
interface Pose {
  lean: number
  hands: [Point, Point]
  feet: [Point, Point]
  /** Which are on the rock */
  held?: [boolean, boolean]
  planted?: boolean
  /** Which way both knees point. Outwards if there's none. */
  knees?: Point
  /** How fast the limbs get there */
  quick?: number
}

/** What the climbers and the rope are drawn doing. It follows the rules and never changes them. */
export class Motion {
  readonly bodies: [Body, Body] = [new Body(), new Body()];
  readonly rope = new Rope();
  private length = 0; // of the rope
  private far = 1; // whoever is on the end of it that can come loose
  private time = 0;
  private started = false;
  private resets = 0; // how often the rules have put someone elsewhere
  private airs: [Climber['air'], Climber['air']] = [null, null];

  /** Starts from where the climbers are with the next update */
  reset (): void {
    this.started = false;
  }

  /** calm is for those who asked for less motion */
  update (game: Game, elapsed: number, calm: boolean): void {
    const { climbers, counts } = game;
    const resets = counts.deaths + counts.lost;
    if (!this.started || resets !== this.resets) {
      this.start(game, calm);
      this.resets = resets;
    }
    if (elapsed === 0) {
      return;
    }
    this.time += elapsed;
    for (const i of [0, 1] as const) {
      this.moveBody(game, i, elapsed, calm);
    }
    for (const i of [0, 1] as const) {
      const body = this.bodies[i];
      body.stride += elapsed * (climbers[i].air === 'swinging' ? Math.hypot(body.vx, body.vy) / 0.4 : body.vx / 0.28);
      this.moveLimbs(body, this.pose(game, i, calm), elapsed);
      body.last = { x: climbers[i].x, y: climbers[i].y };
      this.airs[i] = climbers[i].air;
    }
    this.moveRope(game, elapsed, calm);
  }

  private start (game: Game, calm: boolean): void {
    const { climbers } = game;
    this.started = true;
    for (const i of [0, 1] as const) {
      const offset = this.offset(game, i, true);
      this.bodies[i].put({ x: climbers[i].x + offset.x, y: climbers[i].y + offset.y }, climbers[i]);
      this.airs[i] = climbers[i].air;
    }
    for (const i of [0, 1] as const) {
      this.moveLimbs(this.bodies[i], this.pose(game, i, calm), 1);
    }
    const [from, to] = this.bodies;
    this.length = this.slack(distance(from, to));
    this.far = 1;
    this.rope.lay(from, to);
    this.rope.update(from, to, this.length, true, 1, true); // it has had time to sag
  }

  private slack (apart: number): number {
    return Math.max(apart, Math.min(ROPE, apart * 1.06 + 0.25));
  }

  private moveBody (game: Game, i: 0 | 1, elapsed: number, calm: boolean): void {
    const climber = game.climbers[i];
    const partner = game.climbers[1 - i];
    const body = this.bodies[i];
    if (this.airs[i] === 'falling' && climber.air === 'hauled') { // the rope has just stopped them
      const other = this.bodies[1 - i];
      const far = Math.max(0.1, distance(body, other));
      other.vx += (body.x - other.x) / far * JERK * (calm ? 0.3 : 1);
      other.vy += (body.y - other.y) / far * JERK * (calm ? 0.3 : 1);
    }
    if (climber.air === 'swinging' || climber.air === 'flying' || climber.air === 'falling') {
      body.match(climber, elapsed);
      return;
    }
    const { hold } = climber;
    const onHold = hold !== null && hold.kind !== 'ledge' && distance(body, hold) <= STRETCH;
    const spring = hold !== null ? CLIMBS : climber.air === 'hauled' ? HAULED : climber.air === 'lowering' ? LOWERED : HANGING;
    const offset = this.offset(game, i, calm);
    if (partner.air === 'swinging' || partner.air === 'hauled' || partner.air === 'lowering' || partner.air === 'hanging') {
      const pull = this.pull(climber, partner, game.snag ?? partner);
      offset.x += pull.x * (calm ? 0.3 : 1);
      offset.y += pull.y * (calm ? 0.3 : 1);
    }
    body.chase(climber, offset, calm ? [spring[0], 1] : spring, onHold ? hold : null, elapsed);
  }

  /** How far from where the rules have someone they're drawn, once they've settled */
  private offset ({ climbers }: Game, i: 0 | 1, calm: boolean): { x: number, y: number } {
    const { hold, air, grip, slips } = climbers[i];
    const partner = climbers[1 - i];
    const heave = calm ? 0 : HEAVE * Math.sin(this.time * HEAVES);
    if (hold !== null) {
      const lift = partner.air === 'hauled' ? heave / 2 : 0;
      if (hold.kind === 'ledge') {
        const shared = distance(climbers[0], climbers[1]) < 0.1;
        return { x: shared ? i === 0 ? -APART : APART : 0, y: STANDS + lift };
      }
      return { x: this.bodies[i].lead === 1 ? -BESIDE : BESIDE, y: lift - HANGS - DROOPS * (slips === null ? this.tired(grip) : 2) };
    }
    if (air === 'hauled') {
      const far = Math.max(0.1, distance(climbers[i], partner));
      return { x: (partner.x - climbers[i].x) / far * heave, y: (partner.y - climbers[i].y) / far * heave };
    }
    return { x: 0, y: air === 'hanging' ? -DANGLES : 0 };
  }

  private tired (grip: number): number {
    return Math.min(1, Math.max(0, 1 - grip / TIRES));
  }

  /** How far the one holding on is pulled towards someone on the rope, more the faster they swing */
  private pull (climber: Climber, partner: Climber, to: Point): Point {
    const far = Math.max(0.5, distance(climber, to));
    const speed = partner.air === 'swinging' ? Math.hypot(partner.vx, partner.vy) : 0;
    const much = Math.min(MOST_TUG, TUG * (Math.max(0, climber.y - to.y) / far + speed ** 2 / far / GRAVITY));
    return { x: (to.x - climber.x) / far * much, y: (to.y - climber.y) / far * much };
  }

  private moveLimbs (body: Body, pose: Pose, elapsed: number): void {
    body.lean += (pose.lean - body.lean) * ease(12, elapsed);
    const settle = ease(pose.quick ?? 16, elapsed);
    const turn = ease(12, elapsed);
    const go = (limb: Limb, to: Point, bendX: number, bendY: number): void => {
      limb.x += (body.x + to.x - limb.x) * settle;
      limb.y += (body.y + to.y - limb.y) * settle;
      limb.bendX += (bendX - limb.bendX) * turn;
      limb.bendY += (bendY - limb.bendY) * turn;
    };
    for (const i of [0, 1] as const) {
      const side = i === 0 ? -1 : 1;
      go(body.hands[i], pose.hands[i], side, -0.6);
      go(body.feet[i], pose.feet[i], pose.knees?.x ?? side, pose.knees?.y ?? 0.4);
    }
    // Limbs that aren't on the rock go along with the body, and don't trail behind it
    for (const i of [0, 1] as const) {
      if (pose.held?.[i] !== true) {
        this.carry(body, body.hands[i], elapsed, settle);
      }
      if (pose.planted !== true) {
        this.carry(body, body.feet[i], elapsed, settle);
      }
    }
  }

  private carry (body: Body, limb: Limb, elapsed: number, settle: number): void {
    limb.x += body.vx * elapsed * (1 - settle);
    limb.y += body.vy * elapsed * (1 - settle);
  }

  private pose (game: Game, i: 0 | 1, calm: boolean): Pose {
    const climber = game.climbers[i];
    const body = this.bodies[i];
    const { hold } = climber;
    if (hold !== null) {
      const partner = game.climbers[1 - i];
      const belays = partner.air === 'lowering' || partner.air === 'swinging' || partner.air === 'hauled' || partner.air === 'hanging';
      const rope = belays ? this.towards(body, game.snag ?? this.bodies[1 - i], 0.32) : null;
      if (hold.kind === 'ledge' && Math.abs(body.x - hold.x) <= (hold.half ?? 0) + 0.2 && body.y > hold.y - 0.25) {
        return this.standing(body, hold, rope);
      }
      return distance(body, hold) > NEAR ? this.climbing(body, hold) : this.gripping(body, hold, climber.slips === null ? climber.grip : 0, rope, calm);
    }
    switch (climber.air) {
      case 'swinging': return this.running(body, game.snag ?? this.bodies[1 - i]);
      case 'flying': return this.flying(game, i, calm);
      case 'falling': return this.flailing(body, calm);
      default: return this.roped(body, this.bodies[1 - i], climber.air, calm);
    }
  }

  /** A point some way from the middle of a body, towards another */
  private towards (body: Point, to: Point, length: number): Point {
    const far = Math.max(0.01, distance(body, to));
    return { x: (to.x - body.x) / far * length, y: (to.y - body.y) / far * length };
  }

  private standing (body: Body, hold: Hold, rope: Point | null): Pose {
    const floor = hold.y - LEDGE_TOP - body.y + 0.06;
    const walks = Math.min(1, Math.abs(body.vx) / 2);
    if (walks > 0.2) {
      body.facing = Math.sign(body.vx);
    }
    const foot = (side: number): Point => {
      const phase = body.stride + (side > 0 ? Math.PI : 0);
      return { x: side * 0.14 * (1 - walks) + 0.28 * walks * Math.sin(phase), y: floor + 0.16 * walks * Math.max(0, Math.cos(phase)) };
    };
    return {
      lean: clamp(body.vx * 0.06, 0.3) - (rope === null ? 0 : clamp(rope.x, 0.2)),
      hands: rope === null ? [{ x: -0.24, y: -0.3 }, { x: 0.24, y: -0.3 }] : [{ x: rope.x - 0.05, y: rope.y + 0.06 }, { x: rope.x * 0.5 + 0.05, y: rope.y * 0.5 }],
      feet: [foot(-1), foot(1)],
      planted: walks < 0.2,
      quick: 25
    };
  }

  /** On the way to a hold: a hand goes ahead, and a leg pushes off behind */
  private climbing (body: Body, hold: Hold): Pose {
    const { x, y } = this.towards(body, hold, 1);
    body.lead = Math.abs(x) < 0.15 ? body.lead : x > 0 ? 1 : 0;
    const reach = { x: hold.x - body.x, y: hold.y - body.y };
    body.facing = body.lead === 1 ? 1 : -1;
    const push = { x: -x * 0.3 + (body.lead === 1 ? -0.22 : 0.22), y: -y * 0.35 };
    const step = { x: x * 0.2 + (body.lead === 1 ? 0.2 : -0.2), y: -0.3 };
    const drive = { x: -x * 0.35, y: -CHEST - 0.55 * Math.max(0.6, Math.abs(y)) };
    return {
      lean: clamp(x * 0.7, 0.6),
      hands: body.lead === 1 ? [push, reach] : [reach, push],
      feet: body.lead === 1 ? [drive, step] : [step, drive],
      held: [body.lead === 0, body.lead === 1],
      quick: 24
    };
  }

  private gripping (body: Body, hold: Hold, grip: number, rope: Point | null, calm: boolean): Pose {
    const tired = this.tired(grip);
    const shake = (at: number): number => calm ? 0 : SHAKE * tired * Math.sin(this.time * 55 + at * 2);
    const grabs = { x: hold.x - body.x, y: hold.y - body.y };
    const side = body.lead === 1 ? 1 : -1;
    body.facing = side;
    const free = rope ?? { x: -side * 0.36, y: 0.16 };
    const other = { x: free.x + shake(1), y: free.y + shake(2) };
    // Feet are on the rock below the hold, and come off it when the body swings away
    const foot = (which: number): Point => ({
      x: (grabs.x - side * BESIDE) * 0.6 + which * 0.25 + shake(3 + which), y: grabs.y - HANGS - CHEST - 0.36 - 0.1 * tired + (which === side ? 0.12 : 0) + shake(5 + which)
    });
    return {
      lean: clamp(Math.atan2(grabs.x - side * BESIDE, Math.max(0.3, grabs.y + 0.1)) - side * 0.12, 0.9) + shake(0) * 2,
      hands: body.lead === 1 ? [other, grabs] : [grabs, other],
      feet: [foot(-1), foot(1)],
      held: [body.lead === 0, body.lead === 1],
      planted: true,
      quick: 28
    };
  }

  /** To and fro along the rock, upright along the rope */
  private running (body: Body, from: Point): Pose {
    const rope = this.towards(body, from, 1);
    const across = { x: rope.y, y: -rope.x };
    const speed = body.vx * across.x + body.vy * across.y;
    const effort = Math.min(1, Math.abs(speed) / 3.5);
    if (Math.abs(speed) > 0.4) {
      body.facing = Math.sign(speed);
    }
    const ahead = body.facing;
    const at = (along: number, up: number): Point => ({ x: across.x * along + rope.x * up, y: across.y * along + rope.y * up });
    const foot = (phase: number): Point => at(
      ahead * (0.08 + (0.12 + 0.28 * effort) * Math.sin(phase)), -CHEST - 0.52 + 0.3 * effort * Math.max(0, Math.cos(phase))
    );
    const swings = at(-ahead * 0.34 * Math.sin(body.stride) * effort - ahead * 0.1, -0.08);
    const holds = at(0, 0.5);
    return {
      lean: Math.atan2(rope.x, rope.y) + ahead * 0.35 * effort,
      hands: ahead > 0 ? [swings, holds] : [holds, swings],
      feet: [foot(body.stride), foot(body.stride + Math.PI)],
      knees: { x: across.x * ahead, y: across.y * ahead + 0.2 },
      quick: 40
    };
  }

  /** Tucked up, until there's a hold to reach for or none to hope for */
  private flying (game: Game, i: 0 | 1, calm: boolean): Pose {
    const body = this.bodies[i];
    const hold = this.ahead(game, i);
    if (hold !== null) {
      const half = hold.half ?? 0;
      const to = { x: clamp(body.x - hold.x, half) + hold.x - body.x, y: hold.y - body.y };
      const far = Math.max(0.1, Math.hypot(to.x, to.y));
      const [x, y] = [to.x / far, to.y / far];
      const reach = Math.min(far, ARM + CHEST);
      body.lead = x > 0 ? 1 : 0;
      body.facing = x > 0 ? 1 : -1;
      return {
        lean: clamp(Math.atan2(x, Math.max(0.2, y + 0.4)), 1),
        hands: [{ x: x * reach - 0.06, y: y * reach + 0.04 }, { x: x * reach + 0.06, y: y * reach - 0.04 }],
        feet: [{ x: -x * 0.45 - 0.1, y: -CHEST - 0.4 }, { x: -x * 0.25 + 0.1, y: -CHEST - 0.5 }],
        quick: 20
      };
    }
    if (body.vy < -4) {
      return this.flailing(body, calm);
    }
    const ahead = body.vx < 0 ? -1 : 1;
    body.facing = ahead;
    return {
      lean: ahead * 0.45,
      hands: [{ x: ahead * 0.3 - 0.06, y: -0.1 }, { x: ahead * 0.3 + 0.06, y: -0.06 }],
      feet: [{ x: ahead * 0.02 - 0.05, y: -0.42 }, { x: ahead * 0.12 + 0.05, y: -0.36 }],
      knees: { x: ahead, y: 0.7 }
    };
  }

  /** The nearest hold someone flying is on the way to, if the rope would let them have it */
  private ahead ({ wall, climbers, gone }: Game, i: 0 | 1): Hold | null {
    const body = this.bodies[i];
    const partner = climbers[1 - i];
    let best: Hold | null = null;
    let nearest = SEES;
    wall.holds.forEach((hold, at) => {
      const x = clamp(body.x - hold.x, hold.half ?? 0) + hold.x - body.x;
      const y = hold.y - body.y;
      const far = Math.hypot(x, y);
      if (at > 0 && far < nearest && x * body.vx + y * body.vy > 0 && !gone.has(hold) &&
        (hold !== partner.hold || hold.kind === 'ledge') && (partner.hold === null || spans(partner, hold))) {
        best = hold;
        nearest = far;
      }
    });
    return best;
  }

  private flailing (body: Body, calm: boolean): Pose {
    const turn = this.time * (calm ? 4 : 15);
    const arm = (side: number): Point => ({ x: side * (0.3 + 0.12 * Math.cos(turn)), y: CHEST + 0.28 + 0.2 * Math.sin(turn + side) });
    const leg = (side: number): Point => ({ x: side * 0.2 + 0.14 * Math.sin(turn * 0.8 + side * 1.5), y: -CHEST - 0.42 + 0.1 * Math.cos(turn * 0.8 + side) });
    return { lean: clamp(body.vx * 0.08, 0.5), hands: [arm(-1), arm(1)], feet: [leg(-1), leg(1)] };
  }

  /** On the rope: let down, pulled up or just hanging */
  private roped (body: Body, partner: Body, air: Climber['air'], calm: boolean): Pose {
    const rope = this.towards(body, partner, 1);
    const up = upward(clamp(Math.atan2(rope.x, Math.max(0.1, rope.y)), 1));
    const pulls = air === 'hauled' && !calm ? 0.1 * Math.sin(this.time * HEAVES) : 0;
    const hand = (along: number): Point => ({ x: up.x * along, y: up.y * along });
    // Feet walk the rock on the way up, are braced on the way down, and dangle otherwise
    const foot = (side: number): Point => {
      const walk = this.time * HEAVES / 2 + (side > 0 ? Math.PI : 0);
      return air === 'hauled'
        ? { x: side * 0.16, y: -CHEST - 0.38 + (calm ? 0 : 0.14 * Math.sin(walk)) }
        : air === 'lowering'
          ? { x: side * 0.26, y: -CHEST - 0.36 }
          : { x: side * 0.09 + (calm ? 0 : 0.04 * Math.sin(this.time * 2 + side)), y: -CHEST - 0.52 };
    };
    return {
      lean: clamp(Math.atan2(rope.x, Math.max(0.1, rope.y)), 1) * 0.8,
      hands: [hand(0.54 + pulls), hand(0.66 - pulls)],
      feet: [foot(-1), foot(1)]
    };
  }

  private moveRope (game: Game, elapsed: number, calm: boolean): void {
    const { climbers } = game;
    const [first, second] = this.bodies;
    const flies = climbers.findIndex(({ air }) => air === 'flying');
    const apart = distance(first, second);
    const loaded = climbers.some(({ air }) => air !== null && air !== 'flying' && air !== 'falling') && climbers.some(({ hold }) => hold !== null);
    // A loaded rope has just enough to spare to bend as it swings
    const length = loaded ? apart * (calm ? 1.001 : 1.006) : flies === -1 ? this.slack(apart) : Math.min(ROPE, Math.max(this.length, apart + 0.4));
    this.length += (length - this.length) * ease(length < this.length ? 25 : 10, elapsed);
    this.length = Math.max(this.length, Math.min(ROPE, apart));
    // The far end is whoever flies, as it comes off them when they're too far away
    const held = flies === -1 || apart <= ROPE;
    if (flies !== -1 && flies !== this.far) {
      this.far = flies;
      this.rope.turn();
    }
    const [from, to] = this.far === 0 ? [second, first] : [first, second];
    if (game.snag !== null) {
      this.length = distance(from, game.snag) + distance(game.snag, to);
      this.rope.layRound(from, game.snag, to);
      return;
    }
    this.rope.update(from, to, this.length, held, elapsed, calm);
  }
}
