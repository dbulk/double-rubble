import type { Random } from './random.ts';
import { GRAVITY, distance, onRope, startSwing, stepFlight, stepSwing, type Swing } from './swing.ts';
import type { Hold, Point, Wall } from './wall.ts';

// Meters and seconds. These are what to change to see what's fun.
export const REACH = 1.9; // from one hold to the next
export const ROPE = 5.5; // the most there is between two on the wall
export const LONGEST = 4.5; // the most someone is lowered, a little less so that jumping off gets them further
export const SHORTEST = 1;
export const CONTACT = 0.45; // how near a hold someone flying has to come
export const GRAZE = 0.7; // and to get one hand on it, which slips
export const SLIP = 1.6; // how long that lasts
export const LOOSE = 3; // how long a loose hold lasts
export const LIVES = 3;
const HOLD = 0.2; // how long to press before anyone leaves the wall, so a stray click does nothing
const BELOW = 1.5; // nearer to the side than this is below someone
const USEFUL = 2.4; // the shortest rope that gets anyone across a wide gap
const CLEAR = 0.7; // how far off the ground the longest rope stays
const PAY = 3; // how fast the rope goes out
const CLIMB_SPEED = 5;
const HANG_SPEED = 5; // to the end of the rope
const HANG_TURN = 3; // and round to below their partner, in radians
const HAUL_SPEED = 4;
const SLACK = 0.3;
const DEEP = 7; // how far below their partner someone is gone

const REST = 0.15; // grip a second, of 1
const LEDGE_REST = 1;
const CARRY = 0.07; // with someone on the rope, which leaves time for two good moments to let go
const LEDGE_CARRY = 0.06;
const HANG_REST = 0.1; // with someone just hanging there
export const HANG_MOST = 0.8; // and the most they get back like that
const MOVE_COST = 0.12; // grip it takes to climb a meter
const HAUL_COST = 0.05; // and to pull someone up one. With less than that left, it's too late to.
const SPENT = 0.05; // what climbing always leaves them
const FRESH = 0.3; // the least they have after a grab
export const READY = 0.5; // the least they need to lower someone, so there's always time for a swing
const JOLT = 200; // the speed squared that takes all the grip there is
/** The fastest jolt each hold takes */
const STRENGTH = { ledge: Infinity, solid: Infinity, crumbling: 9, loose: 4 };
const CRUMBLE = 6; // how long a crumbling hold takes the weight of two

const STONE_SPEED = 9;
const STONE_HIT = 0.45; // grip lost
const STONE_SLOWS = 0.4; // the speed left to someone in the air
export const STONE_SIZE = 0.45; // how near it has to come
const WARNING = 1.2;
const ROCKFALL = [5, 9]; // the least and most time between them
const ABOVE = 6; // how far over the higher climber they start

export type GameEvent = 'moved' | 'swapped' | 'lowered' | 'swung' | 'flew' | 'grabbed' | 'hauled' | 'dropped' | 'pulled' |
  'turned' | 'snagged' | 'slipping' | 'steadied' | 'fell' | 'caught' | 'died' | 'cracked' | 'broke' | 'rumble' | 'hit' | 'lost' | 'camp' | 'won';

/**
 * What someone off the wall is doing. Only flying is without the rope.
 * Hanging is just below their partner, as a hold has no room for two. From there they climb or swing.
 */
export type Air = 'hanging' | 'lowering' | 'swinging' | 'flying' | 'falling' | 'hauled';

export interface Climber {
  x: number
  y: number
  vx: number
  vy: number
  /** What they're on, or on their way to. Null when they're off the wall. */
  hold: Hold | null
  air: Air | null
  /** From 0 to 1 */
  grip: number
  /** How long until they slip, with only one hand on their hold. Null with a proper grip on it. */
  slips: number | null
}

export interface Stone {
  x: number
  y: number
  vx: number
  vy: number
  /** Time until it falls, while there's only dust */
  wait: number
  /** Whether it has hit someone, and is on its way out */
  spent: boolean
  /** Whether it leaves the holds alone */
  spares?: boolean
}

const other = (i: 0 | 1): 0 | 1 => i === 0 ? 1 : 0;

/** A game as it's kept, in JSON. Holds and spikes are their places in the wall's lists, or -1 for none. */
export interface Saved {
  version: 1
  wall: string
  /** Tells whether the wall has changed since */
  layout: number
  climbers: (Omit<Climber, 'hold'> & { hold: number })[]
  active: 0 | 1
  gone: number[]
  strain: [number, number][]
  stones: Stone[]
  camp: number
  rope: number
  lives: number
  time: number
  counts: Game['counts']
  swing: Omit<Swing, 'spike'> & { spike: number }
  direction: number
  passing: number[]
  slack: number
  left: number
  untilRockfall: number
}

/** A number that changes with where anything on a wall is */
const layoutOf = ({ holds, spikes }: Wall): number =>
  [...JSON.stringify([holds, spikes])].reduce((sum, letter) => (Math.imul(sum, 31) + letter.charCodeAt(0)) | 0, 7);

/** How far a point is from a hold, or from the nearest part of a ledge */
export function away (point: Point, { x, y, half = 0 }: Hold): number {
  return Math.hypot(Math.max(0, Math.abs(point.x - x) - half), point.y - y);
}

/** Whether someone in the air touches a hold. A ledge is touched anywhere along it. */
export const touches = (body: Point, hold: Hold): boolean => away(body, hold) < CONTACT;

/** Whether the rope is long enough for one to be on a hold with the other where they are */
export const spans = (partner: Point, hold: Hold): boolean => distance(partner, hold) <= ROPE;

/** Whether someone in the air could get one hand on a hold */
export const grazes = (body: Point, hold: Hold): boolean => away(body, hold) < GRAZE;

/** Whether they can now, as it's the nearest they come to it */
export const slipsPast = (before: Point, body: Point, hold: Hold): boolean => grazes(body, hold) && away(body, hold) >= away(before, hold);

/** Whether someone letting go flies past a hold they're at, as it's below their partner and not somewhere to be thrown */
export const passes = (anchor: Point, body: Point, hold: Hold): boolean => Math.abs(hold.x - anchor.x) < BELOW && grazes(body, hold);

/** The longest rope to lower someone on, which keeps them off the ground */
export const longest = (wall: Wall, anchor: Point): number => Math.max(SHORTEST, Math.min(LONGEST, anchor.y - wall.holds[0].y - CLEAR));

/** The rules: two climbers on one rope. One holds on while the other climbs, or swings from them and lets go. */
export class Game {
  readonly wall: Wall;
  readonly climbers: [Climber, Climber];
  /** Which of them is climbing, or off the wall */
  active: 0 | 1 = 0;
  /** The holds that have broken off */
  readonly gone = new Set<Hold>();
  /** How long each loose hold has been held, or a crumbling one has held two */
  readonly strain = new Map<Hold, number>();
  stones: Stone[] = [];
  camp: Hold;
  /** What the one climbing goes for as soon as both have stopped moving */
  aim: Hold | null = null;
  /** The length of the rope to someone lowered or swinging */
  rope = SHORTEST;
  lives = LIVES;
  won = false;
  time = 0;
  readonly counts = { throws: 0, grabs: 0, deaths: 0, lost: 0 };

  private readonly random: Random;
  private swing: Swing = startSwing(SHORTEST, 0);
  private direction = 1; // that they run off in
  private pressed: number | null = null; // for how long, until it lowers someone
  private paying = false;
  private readonly passing = new Set<Hold>(); // what they were already touching when they let go
  private slack = 0; // how far someone falls from their partner before the rope catches them
  private left: Hold | null = null; // what someone fell from, which they can't grab again
  private untilRockfall: number;
  private events: GameEvent[] = [];

  constructor (wall: Wall, random: Random) {
    this.wall = wall;
    this.random = random;
    this.camp = wall.holds[0];
    const start = (): Climber => ({ x: this.camp.x, y: this.camp.y, vx: 0, vy: 0, hold: this.camp, air: null, grip: 1, slips: null });
    this.climbers = [start(), start()];
    this.untilRockfall = this.nextRockfall();
  }

  /** What it takes to carry on later, but for a press that's still down */
  save (): Saved {
    const { wall, swing, active, stones, rope, lives, time, counts, direction, slack, untilRockfall } = this;
    const at = (hold: Hold | null): number => hold === null ? -1 : wall.holds.indexOf(hold);
    return {
      version: 1,
      wall: wall.id,
      layout: layoutOf(wall),
      climbers: this.climbers.map((climber) => ({ ...climber, hold: at(climber.hold) })),
      gone: [...this.gone].map(at),
      strain: [...this.strain].map(([hold, time]) => [at(hold), time]),
      camp: at(this.camp),
      swing: { ...swing, spike: swing.spike === null ? -1 : wall.spikes.indexOf(swing.spike) },
      passing: [...this.passing].map(at),
      left: at(this.left),
      active, stones, rope, lives, time, counts, direction, slack, untilRockfall
    };
  }

  /** The game that was saved, or null if it isn't one, such as from a wall that has changed since */
  static load (walls: readonly Wall[], saved: unknown, random: Random): Game | null {
    const { version, wall: id, layout, ...from } = (saved ?? {}) as Saved;
    const wall = walls.find((each) => each.id === id);
    if (version !== 1 || wall === undefined || layout !== layoutOf(wall)) {
      return null;
    }
    const must = <T>(found: T | undefined): T => {
      if (found === undefined) {
        throw new Error('no such place');
      }
      return found;
    };
    const hold = (at: number): Hold | null => at === -1 ? null : must(wall.holds[at]);
    try {
      const game = new Game(wall, random);
      const { active, stones, rope, lives, time, counts, direction, slack, untilRockfall } = from;
      if (![active, rope, lives, time, direction, slack, untilRockfall].every(Number.isFinite)) {
        return null;
      }
      game.climbers.forEach((climber, i) => {
        const kept = from.climbers[i];
        Object.assign(climber, kept, { hold: hold(kept.hold) });
      });
      from.gone.forEach((at) => game.gone.add(must(wall.holds[at])));
      from.strain.forEach(([at, held]) => game.strain.set(must(wall.holds[at]), held));
      from.passing.forEach((at) => game.passing.add(must(wall.holds[at])));
      Object.assign(game, {
        active, rope, lives, time, direction, slack, untilRockfall, stones: [...stones], camp: must(wall.holds[from.camp]), left: hold(from.left),
        swing: { ...from.swing, spike: from.swing.spike === -1 ? null : must(wall.spikes[from.swing.spike]) }
      });
      Object.assign(game.counts, counts);
      return game;
    } catch {
      return null;
    }
  }

  get climber (): Climber {
    return this.climbers[this.active];
  }

  get partner (): Climber {
    return this.climbers[other(this.active)];
  }

  /** Whether each would catch the other, if they came off the wall */
  get safe (): boolean {
    return ([0, 1] as const).every((i) => this.climbers[i].hold === null || this.wouldCatch(i));
  }

  /** Whether the higher climber is too near the ground for a rope that throws anyone far */
  get tooLow (): boolean {
    return longest(this.wall, this.climbers[this.order()[1]]) < USEFUL;
  }

  /** Whether someone can be lowered now */
  get ready (): boolean {
    const [low, high] = this.order();
    return !this.won && this.arrived(this.climbers[high]) && this.climbers[high].hold !== this.wall.holds[0] &&
      this.climbers.every(({ slips }) => slips === null) &&
      (this.arrived(this.climbers[low]) || this.climbers[low].air === 'hanging' || this.climbers[low].air === 'hauled');
  }

  /** Whether the one who would hold on needs a rest first */
  get tired (): boolean {
    return this.climbers[this.order()[1]].grip < READY;
  }

  /** The spike the rope is round */
  get snag (): Point | null {
    return this.climber.air === 'swinging' ? this.swing.spike : null;
  }

  /** Whether someone has only one hand on a hold, and needs a click to get a proper grip */
  get slipping (): boolean {
    return this.climber.slips !== null;
  }

  /** Whether the one climbing can go to a hold from the one they're on */
  canReach (hold: Hold): boolean {
    const { climber } = this;
    const theirs = this.partner.hold;
    const mine = climber.hold ?? (climber.air === 'hanging' ? climber : null);
    return !this.won && !this.slipping && !this.gone.has(hold) && mine !== null && theirs !== null &&
      hold !== mine && (hold !== theirs || hold.kind === 'ledge') &&
      distance(hold, mine) <= REACH && distance(hold, theirs) <= Math.max(ROPE, distance(mine, theirs));
  }

  /** Goes to a hold, once both have stopped moving. Returns whether they can. */
  climb (hold: Hold): boolean {
    if (!this.canReach(hold)) {
      return false;
    }
    this.aim = hold;
    return true;
  }

  /** Changes who's climbing */
  swap (): boolean {
    if (this.won || this.climbers.some(({ hold, slips }) => hold === null || slips !== null)) {
      return false;
    }
    this.active = other(this.active);
    this.aim = null;
    this.events.push('swapped');
    return true;
  }

  /**
   * Lets the lower climber down from the higher one while it's held, to run off to the left (-1) or right (1), or
   * towards the middle of the wall. Waits until they're ready.
   */
  lower (direction = 0): void {
    this.pressed = 0;
    this.direction = Math.sign(direction);
  }

  /** Gets the other hand on a hold, before the first one slips. Returns whether there was a need to. */
  steady (): boolean {
    if (!this.slipping) {
      return false;
    }
    this.climber.slips = null;
    this.events.push('steadied');
    return true;
  }

  /** The end of a press on the rope. A long one was to lower someone, and a tap has the one climbing pull up their partner. */
  releaseRope (): void {
    const tapped = this.pressed !== null && this.pressed < HOLD;
    this.setRope();
    if (tapped) {
      this.bringUp();
    }
  }

  /** Whether the one climbing can pull up their partner from a hold further down, to hang below them */
  get canBringUp (): boolean {
    const { climber, partner } = this;
    return this.ready && this.arrived(partner) && partner.y < climber.y - SHORTEST / 2 && climber.grip > this.haulCost;
  }

  /** There's no need for both to jump: once one is across, the other can come up on the rope */
  bringUp (): boolean {
    if (!this.canBringUp) {
      return false;
    }
    const { climber, partner } = this;
    const from = partner.hold;
    climber.grip -= this.haulCost;
    Object.assign(partner, { hold: null, air: 'hauled' });
    this.active = other(this.active);
    this.aim = null;
    this.events.push('hauled');
    this.leave(from);
    return true;
  }

  /** Ends that, which sets the length of the rope where it is and starts the swing */
  setRope (): void {
    this.pressed = null;
    this.paying = false;
  }

  /** The one swinging comes off the rope, and flies on as they were going */
  letGo (): boolean {
    if (this.climber.air !== 'swinging') {
      return false;
    }
    this.release();
    this.counts.throws++;
    this.events.push('flew');
    return true;
  }

  /** Whether someone is out on a rope that has been set, to let go of or be pulled back up */
  get out (): boolean {
    const { air } = this.climber;
    return air === 'swinging' || (air === 'lowering' && !this.paying);
  }

  /** The grip it would take to pull up whoever is on the rope */
  get haulCost (): number {
    return HAUL_COST * distance(this.climber, this.partner);
  }

  get canPullUp (): boolean {
    return this.out && this.partner.grip > this.haulCost;
  }

  /** Calls off a swing: the one on the rope is pulled back up, if their partner has the grip left for it */
  pullUp (): boolean {
    if (!this.canPullUp) {
      return false;
    }
    this.partner.grip -= this.haulCost;
    this.climber.air = 'hauled';
    this.events.push('hauled');
    return true;
  }

  /** Lets time pass, and returns what happened since the last step */
  step (dt: number): GameEvent[] {
    if (!this.won) {
      this.time += dt;
      this.goForAim();
      if (this.pressed !== null) {
        this.pressed += dt;
        if (this.pressed >= HOLD && this.ready && !this.tired) {
          this.startLowering();
        }
      }
      for (const i of [0, 1] as const) {
        if (this.climbers[i].hold === null) {
          this.move(i, dt);
        } else {
          this.holdOn(i, dt);
        }
      }
      this.dropStones(dt);
      this.checkBoth();
    }
    const { events } = this;
    this.events = [];
    return events;
  }

  /** The wall is as it was, so there's always a way up from a camp. Going back by choice doesn't bring back any lives. */
  backToCamp (lives = this.lives): void {
    const { camp: hold } = this;
    for (const climber of this.climbers) {
      Object.assign(climber, { x: hold.x, y: hold.y, vx: 0, vy: 0, hold, air: null, grip: 1, slips: null });
    }
    this.gone.clear();
    this.strain.clear();
    this.stones = [];
    this.aim = null;
    this.paying = false;
    this.pressed = null;
    this.lives = lives;
    this.untilRockfall = this.nextRockfall();
    this.counts.lost++;
    this.events.push('lost');
  }

  /** The lower climber and the higher. Side by side, it's the active one who is lowered. */
  private order (): [0 | 1, 0 | 1] {
    const low = this.climber.y <= this.partner.y ? this.active : other(this.active);
    return [low, other(low)];
  }

  private startLowering (): void {
    const [low, high] = this.order();
    const climber = this.climbers[low];
    const from = climber.hold;
    const anchor = this.climbers[high];
    this.active = low;
    this.aim = null;
    this.rope = from === null ? Math.max(SHORTEST, distance(climber, anchor)) : SHORTEST;
    Object.assign(climber, { hold: null, air: 'lowering' });
    this.pressed = null;
    this.paying = true;
    this.direction ||= anchor.x < this.wall.width / 2 ? 1 : -1;
    this.events.push('lowered');
    this.leave(from);
  }

  /** The one climbing comes off the rope */
  private release (): void {
    this.climber.air = 'flying';
    this.left = null;
    this.passing.clear();
    this.wall.holds.filter((hold) => passes(this.partner, this.climber, hold)).forEach((hold) => this.passing.add(hold));
  }

  /** Someone with no grip left loses their partner if they have them on the rope, and otherwise their hold */
  private giveOut (i: 0 | 1): void {
    const { air } = this.climbers[other(i)];
    if (air === 'lowering' || air === 'swinging' || air === 'hauled') {
      this.climbers[i].grip = 0;
      this.paying = false;
      this.release();
      this.events.push('dropped');
    } else {
      this.comeOff(i);
    }
  }

  private arrived ({ x, y, hold }: Climber): boolean {
    return hold !== null && x === hold.x && y === hold.y;
  }

  private goForAim (): void {
    const { aim, climber, partner } = this;
    if (aim === null) {
      return;
    }
    if (!this.canReach(aim)) {
      this.aim = null; // something has gone since
    } else if ((this.arrived(climber) || climber.air === 'hanging') && this.arrived(partner)) {
      const from = climber.hold;
      climber.grip = Math.max(Math.min(climber.grip, SPENT), climber.grip - MOVE_COST * distance(aim, from ?? climber));
      Object.assign(climber, { hold: aim, air: null });
      this.aim = null;
      this.events.push('moved');
      this.leave(from);
    }
  }

  /** What's crumbling goes when nobody is on it any more */
  private leave (hold: Hold | null): void {
    if (hold?.kind === 'crumbling' && this.climbers.every((climber) => climber.hold !== hold)) {
      this.break(hold);
    }
  }

  /** Moves someone straight to a point, and returns whether they're there */
  private approach (climber: Climber, to: Point, step: number): boolean {
    const left = distance(climber, to);
    const part = left <= step ? 1 : step / left;
    climber.x = part === 1 ? to.x : climber.x + (to.x - climber.x) * part;
    climber.y = part === 1 ? to.y : climber.y + (to.y - climber.y) * part;
    return part === 1;
  }

  /** Swings someone in to the end of the rope, below their partner, and returns whether they're there */
  private hang (climber: Climber, partner: Climber, dt: number): boolean {
    const length = distance(climber, partner);
    const angle = length === 0 ? 0 : Math.atan2(climber.x - partner.x, partner.y - climber.y);
    const towards = (from: number, to: number, step: number): number => from + Math.max(-step, Math.min(step, to - from));
    const nextAngle = towards(angle, 0, HANG_TURN * dt);
    const nextLength = towards(length, this.rope, HANG_SPEED * dt);
    climber.x = partner.x + nextLength * Math.sin(nextAngle);
    climber.y = partner.y - nextLength * Math.cos(nextAngle);
    return nextAngle === 0 && nextLength === this.rope;
  }

  private holdOn (i: 0 | 1, dt: number): void {
    const climber = this.climbers[i];
    const hold = climber.hold as Hold;
    if (!this.arrived(climber)) {
      this.approach(climber, hold, CLIMB_SPEED * dt);
      return;
    }
    if (climber.slips !== null) {
      climber.slips -= dt;
      if (climber.slips <= 0) {
        this.comeOff(i);
      }
      return;
    }
    const { air } = this.climbers[other(i)];
    const carrying = air === 'lowering' || air === 'swinging';
    if (hold.kind === 'ledge') {
      climber.grip = Math.min(1, climber.grip + (carrying ? -LEDGE_CARRY : LEDGE_REST) * dt);
    } else if (carrying) {
      climber.grip -= CARRY * dt;
    } else if (air === 'hanging') {
      climber.grip = Math.max(climber.grip, Math.min(HANG_MOST, climber.grip + HANG_REST * dt));
    } else if (air !== 'hauled') {
      climber.grip = Math.min(1, climber.grip + REST * dt);
    }
    if (hold.kind === 'loose' || (hold.kind === 'crumbling' && carrying)) {
      const strain = this.strain.get(hold) ?? 0;
      if (strain === 0) {
        this.events.push('cracked');
      }
      this.strain.set(hold, strain + dt);
      if (strain + dt >= (hold.kind === 'loose' ? LOOSE : CRUMBLE)) {
        this.break(hold);
      }
    }
    if (climber.grip <= 0 && climber.hold !== null) {
      this.giveOut(i);
    }
  }

  private comeOff (i: 0 | 1): void {
    this.pressed = null;
    const climber = this.climbers[i];
    const partner = this.climbers[other(i)];
    this.left = climber.hold;
    Object.assign(climber, { hold: null, air: 'falling', vx: 0, vy: 0, slips: null });
    this.aim = null;
    if (partner.hold !== null) {
      this.slack = distance(climber, partner) + SLACK;
      this.active = i;
    } else if (partner.air !== 'flying') { // there's nobody on the wall to hold the rope
      partner.air = 'falling';
      this.paying = false;
    }
    this.events.push('fell');
  }

  private move (i: 0 | 1, dt: number): void {
    const climber = this.climbers[i];
    const partner = this.climbers[other(i)];
    if (climber.air === 'flying' || climber.air === 'falling') {
      this.fly(i, dt);
    } else if (climber.air === 'hauled') {
      if (this.approach(climber, { x: partner.x, y: partner.y - (this.grounded(partner) ? 0 : SHORTEST) }, HAUL_SPEED * dt)) {
        this.join(climber, partner);
        climber.grip = Math.max(FRESH, climber.grip);
        this.events.push('pulled');
      }
    } else if (climber.air === 'hanging') {
      Object.assign(climber, { x: partner.x, y: partner.y - SHORTEST, grip: Math.min(1, climber.grip + REST * dt) });
    } else if (climber.air === 'lowering') {
      if (this.paying) {
        this.rope = Math.min(longest(this.wall, partner), this.rope + PAY * dt);
      }
      const there = this.hang(climber, partner, dt);
      if (there && !this.paying) {
        climber.air = 'swinging';
        this.swing = startSwing(this.rope, this.direction);
        this.events.push('swung');
      }
    } else {
      const { speed } = this.swing;
      if (stepSwing(this.swing, partner, this.rope, this.wall, dt)) {
        this.events.push('snagged');
      } else if (speed * this.swing.speed < 0) {
        this.events.push('turned');
      }
      Object.assign(climber, onRope(partner, this.rope, this.swing));
    }
  }

  private fly (i: 0 | 1, dt: number): void {
    const climber = this.climbers[i];
    const partner = this.climbers[other(i)];
    const before = { x: climber.x, y: climber.y };
    stepFlight(climber, this.wall.width, dt);
    for (const hold of this.passing) {
      if (climber.air !== 'flying' || !grazes(climber, hold)) {
        this.passing.delete(hold);
      }
    }
    // The ground is no help from up here
    const near = this.wall.holds.filter((each, at) => at > 0 && each !== this.left && !this.passing.has(each) && !this.gone.has(each) &&
      (each !== partner.hold || each.kind === 'ledge') && (partner.hold === null || spans(partner, each)) && grazes(climber, each));
    const touched = near.find((each) => touches(climber, each));
    // With nobody to catch them, they make sure of it
    const hold = touched ?? (climber.air === 'flying' && partner.hold !== null ? near.find((each) => slipsPast(before, climber, each)) : undefined);
    if (hold !== undefined) {
      const slips = touched === undefined ? SLIP : null;
      Object.assign(climber, { hold, air: null, vx: 0, vy: 0, grip: Math.max(FRESH, climber.grip), slips });
      if (partner.hold === null) { // they're the one who needs help now
        this.active = other(i);
        this.slack = distance(climber, partner) + SLACK;
      }
      this.counts.grabs++;
      this.events.push(slips === null ? 'grabbed' : 'slipping');
    } else if (climber.air === 'falling' && partner.hold !== null && distance(climber, partner) > this.slack) {
      this.catch(i);
    } else if (climber.y < Math.max(0, partner.hold === null ? 0 : partner.y - DEEP)) {
      this.die(i);
    }
  }

  /** The rope stops someone who fell by accident, if their partner can hold it */
  private catch (i: 0 | 1): void {
    const partner = this.climbers[other(i)];
    const climber = this.climbers[i];
    const speed = Math.max(0, climber.vy * (climber.y - partner.y) / distance(climber, partner));
    if (this.holds(partner, speed)) {
      if (partner.hold?.kind !== 'ledge') {
        partner.grip -= speed ** 2 / JOLT;
      }
      climber.air = 'hauled';
      this.events.push('caught');
    } else {
      this.comeOff(other(i));
    }
  }

  private die (i: 0 | 1): void {
    const partner = this.climbers[other(i)];
    this.counts.deaths++;
    this.lives--;
    this.events.push('died');
    if (this.lives === 0 || partner.hold === null) {
      this.backToCamp(LIVES);
      return;
    }
    this.climbers[i].grip = 1;
    partner.grip = 1; // everyone has a moment
    this.join(this.climbers[i], partner);
  }

  private grounded ({ hold }: Climber): boolean {
    return hold === this.wall.holds[0];
  }

  /** Ends up hanging below a partner. That goes for a ledge too, which they have to climb onto. Only on the ground is there no room below. */
  private join (climber: Climber, partner: Climber): void {
    const ground = this.grounded(partner);
    Object.assign(climber, {
      x: partner.x, y: partner.y - (ground ? 0 : SHORTEST), vx: 0, vy: 0, hold: ground ? partner.hold : null, air: ground ? null : 'hanging', slips: null
    });
  }

  /** Whether someone stays on their hold when the rope pulls at a speed */
  private holds ({ hold, grip }: Climber, speed: number): boolean {
    return hold !== null && (hold.kind === 'ledge' || (speed <= STRENGTH[hold.kind] && speed ** 2 / JOLT < grip));
  }

  /** Whether someone would catch their partner, falling from where they are */
  private wouldCatch (i: 0 | 1): boolean {
    const [climber, partner] = [this.climbers[i], this.climbers[other(i)]];
    if (partner.hold === null) {
      return true;
    }
    const length = distance(climber, partner) + SLACK;
    const below = Math.sqrt(Math.max(0, length ** 2 - (climber.x - partner.x) ** 2));
    const drop = Math.max(0, partner.y - climber.y + below);
    return this.holds(climber, Math.sqrt(2 * GRAVITY * drop) * below / length);
  }

  /** A hold comes off the wall, with whoever is on it, and falls as a stone */
  private break (hold: Hold): void {
    this.gone.add(hold);
    this.stones.push({ x: hold.x, y: hold.y - STONE_SIZE, vx: 0, vy: 0, wait: 0, spent: false });
    this.events.push('broke');
    for (const i of [0, 1] as const) {
      if (this.climbers[i].hold === hold) {
        this.comeOff(i);
      }
    }
  }

  private nextRockfall (): number {
    return ROCKFALL[0] + this.random() * (ROCKFALL[1] - ROCKFALL[0]);
  }

  private dropStones (dt: number): void {
    const { climbers, wall } = this;
    this.untilRockfall -= dt;
    if (this.untilRockfall <= 0) {
      this.untilRockfall = this.nextRockfall();
      if (climbers.some(({ hold }) => hold?.kind !== 'ledge')) { // it's quiet at a camp
        const near = climbers[this.random() < 0.5 ? 0 : 1];
        const x = Math.min(wall.width - 0.5, Math.max(0.5, near.x + (this.random() - 0.5) * 1.6));
        this.stones.push({ x, y: Math.max(climbers[0].y, climbers[1].y) + ABOVE, vx: 0, vy: 0, wait: WARNING, spent: false, ...wall.spares === true && { spares: true } });
        this.events.push('rumble');
      }
    }
    for (const stone of [...this.stones]) {
      if (stone.wait > 0) {
        stone.wait -= dt;
        continue;
      }
      stone.vy = Math.max(-STONE_SPEED, stone.vy - GRAVITY * dt);
      stone.x += stone.vx * dt;
      stone.y += stone.vy * dt;
      if (!stone.spent) {
        this.strike(stone);
      }
    }
    this.stones = this.stones.filter(({ y }) => y > -1);
  }

  private strike (stone: Stone): void {
    const i = this.climbers.findIndex((climber) => climber.air !== 'falling' && distance(climber, stone) < STONE_SIZE) as -1 | 0 | 1;
    if (i !== -1) {
      const climber = this.climbers[i];
      stone.spent = true;
      stone.vx = (stone.x < climber.x ? -1 : 1) * (1 + this.random());
      stone.vy = 2;
      this.events.push('hit');
      if (climber.hold === null) {
        this.swing.speed *= STONE_SLOWS;
        climber.vx *= STONE_SLOWS;
        climber.vy *= STONE_SLOWS;
      } else if (climber.hold.kind !== 'ledge') {
        climber.grip -= STONE_HIT;
        if (climber.grip <= 0) {
          this.giveOut(i);
        }
      }
      return;
    }
    if (stone.spares === true) {
      return;
    }
    // It takes anything that isn't solid with it
    const hold = this.wall.holds.find((hold) => (hold.kind === 'loose' || hold.kind === 'crumbling') &&
      !this.gone.has(hold) && distance(hold, stone) < STONE_SIZE);
    if (hold !== undefined) {
      this.break(hold);
    }
  }

  private checkBoth (): void {
    const { climbers: [first, second], wall } = this;
    const { hold } = first;
    if (hold?.kind !== 'ledge' || second.hold !== hold || !this.arrived(first) || !this.arrived(second)) {
      return;
    }
    if (hold === wall.holds[wall.holds.length - 1]) {
      this.won = true;
      this.events.push('won');
    } else if (hold.y > this.camp.y) {
      this.camp = hold;
      this.lives = LIVES;
      this.events.push('camp');
    }
  }
}
