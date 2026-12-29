import type { Random } from './random.ts';
import { SIDE, type Hold, type Point, type Wall } from './wall.ts';

// Meters and seconds. These are what to change to see what's fun.
export const REACH = 1.9; // from one hold to the next
export const ROPE = 5.5; // the most there is between two on the wall
export const LONGEST = 4.5; // the most someone is lowered, a little less so that jumping off gets them further
export const SHORTEST = 1;
export const CONTACT = 0.45; // how near a hold someone flying has to come
export const LOOSE = 3; // how long a loose hold lasts
export const LIVES = 3;
const HOLD = 0.2; // how long to press before anyone leaves the wall, so a stray click does nothing
const BELOW = 1.5; // nearer to the side than this is below someone
const USEFUL = 2.4; // the shortest rope that gets anyone across a wide gap
const CLEAR = 0.7; // how far off the ground the longest rope stays
const PAY = 3; // how fast the rope goes out
const RUN = 2.5; // how hard someone swinging runs
const PUSH_OFF = 1.5;
const WIDEST = 1.35; // radians, as far as running gets them
const CLIMB_SPEED = 5;
const HANG_SPEED = 5; // to the end of the rope
const HANG_TURN = 3; // and round to below their partner, in radians
const HAUL_SPEED = 4;
const GRAVITY = 9.8;
const EDGE = SIDE - 0.3; // how far past the sides of the wall anyone gets
const BOUNCE = 0.5; // the speed left when they do
const SLACK = 0.3;
const DEEP = 7; // how far below their partner someone is gone

const REST = 0.25; // grip a second, of 1
const LEDGE_REST = 1;
const CARRY = 0.07; // with someone on the rope, which leaves time for two good moments to let go
const HAUL_COST = 0.05; // grip it takes to pull someone up a meter. With less than that left, it's too late to.
const LEDGE_CARRY = 0.06;
const FRESH = 0.3; // the least they have after a grab
const READY = 0.65; // the least they have to start with, so there's always time for a swing
const JOLT = 300; // the speed squared that takes all the grip there is
/** The fastest jolt each hold takes */
const STRENGTH = { ledge: Infinity, solid: Infinity, crumbling: 9, loose: 4 };
const CRUMBLE = 6; // how long a crumbling hold takes the weight of two

const STONE_SPEED = 9;
const STONE_HIT = 0.3; // grip lost
const STONE_SLOWS = 0.4; // the speed left to someone in the air
const STONE_SIZE = 0.45; // how near it has to come
const WARNING = 1.2;
const ROCKFALL = [6, 11]; // the least and most time between them
const ABOVE = 6; // how far over the higher climber they start

export type GameEvent = 'moved' | 'swapped' | 'lowered' | 'swung' | 'flew' | 'grabbed' | 'hauled' | 'dropped' | 'pulled' |
  'fell' | 'caught' | 'died' | 'cracked' | 'broke' | 'rumble' | 'hit' | 'lost' | 'camp' | 'won';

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
}

/** Angles are from straight down, in radians */
export interface Swing {
  angle: number
  /** Radians a second */
  speed: number
}

export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

const other = (i: 0 | 1): 0 | 1 => i === 0 ? 1 : 0;

export const startSwing = (length: number, direction: number): Swing => ({ angle: 0, speed: direction * PUSH_OFF / length });

/** Someone running to and fro on the end of a rope. They only add speed until the swing is as wide as it gets. */
export function stepSwing (swing: Swing, length: number, dt: number): void {
  const cos = Math.cos(swing.angle) - swing.speed ** 2 * length / (2 * GRAVITY);
  const run = cos > Math.cos(WIDEST) ? Math.sign(swing.speed) * RUN : 0;
  swing.speed += (run - GRAVITY * Math.sin(swing.angle)) / length * dt;
  swing.angle += swing.speed * dt;
}

/** Someone swinging from far out to a side comes off the edge of the wall, the same as in flight */
export function stopAtEdge (swing: Swing, anchor: Point, length: number, width: number): void {
  const x = anchor.x + length * Math.sin(swing.angle);
  const out = x < -EDGE ? -1 : x > width + EDGE ? 1 : 0;
  if (out !== 0 && swing.speed * Math.cos(swing.angle) * out > 0) {
    swing.speed *= -BOUNCE;
  }
}

/** Where a swing has got to, and how fast that is */
export function onRope (anchor: Point, length: number, { angle, speed }: Swing): { x: number, y: number, vx: number, vy: number } {
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  return { x: anchor.x + length * sin, y: anchor.y - length * cos, vx: length * speed * cos, vy: length * speed * sin };
}

export function stepFlight (body: { x: number, y: number, vx: number, vy: number }, width: number, dt: number): void {
  body.vy -= GRAVITY * dt;
  body.x += body.vx * dt;
  body.y += body.vy * dt;
  if (body.x < -EDGE || body.x > width + EDGE) {
    body.x = Math.min(width + EDGE, Math.max(-EDGE, body.x));
    body.vx *= -BOUNCE;
  }
}

/** How far a point is from a hold, or from the nearest part of a ledge */
export function away (point: Point, { x, y, half = 0 }: Hold): number {
  return Math.hypot(Math.max(0, Math.abs(point.x - x) - half), point.y - y);
}

/** Whether someone in the air touches a hold. A ledge is touched anywhere along it. */
export const touches = (body: Point, hold: Hold): boolean => away(body, hold) < CONTACT;

/** Whether the rope is long enough for one to be on a hold with the other where they are */
export const spans = (partner: Point, hold: Hold): boolean => distance(partner, hold) <= ROPE;

/** Whether someone letting go flies past a hold they touch, as it's below their partner and not somewhere to be thrown */
export const passes = (anchor: Point, body: Point, hold: Hold): boolean => Math.abs(hold.x - anchor.x) < BELOW && touches(body, hold);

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
  private swing: Swing = { angle: 0, speed: 0 };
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
    const start = (): Climber => ({ x: this.camp.x, y: this.camp.y, vx: 0, vy: 0, hold: this.camp, air: null, grip: 1 });
    this.climbers = [start(), start()];
    this.untilRockfall = this.nextRockfall();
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
      (this.arrived(this.climbers[low]) || this.climbers[low].air === 'hanging' || this.climbers[low].air === 'hauled');
  }

  /** Whether the one climbing can go to a hold from the one they're on */
  canReach (hold: Hold): boolean {
    const { climber } = this;
    const theirs = this.partner.hold;
    const mine = climber.hold ?? (climber.air === 'hanging' ? climber : null);
    return !this.won && !this.gone.has(hold) && mine !== null && theirs !== null &&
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
    if (this.won || this.climbers.some(({ hold }) => hold === null)) {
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
        if (this.pressed >= HOLD && this.ready) {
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

  /** The wall is as it was, so there's always a way up from a camp */
  backToCamp (): void {
    const { camp: hold } = this;
    for (const climber of this.climbers) {
      Object.assign(climber, { x: hold.x, y: hold.y, vx: 0, vy: 0, hold, air: null, grip: 1 });
    }
    this.gone.clear();
    this.strain.clear();
    this.stones = [];
    this.aim = null;
    this.paying = false;
    this.pressed = null;
    this.lives = LIVES;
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
    anchor.grip = Math.max(READY, anchor.grip);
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
    const partner = this.climbers[other(i)];
    const carrying = partner.air === 'lowering' || partner.air === 'swinging';
    const ledge = hold.kind === 'ledge';
    const change = carrying ? ledge ? -LEDGE_CARRY : -CARRY : ledge ? LEDGE_REST : REST;
    climber.grip = Math.min(1, climber.grip + change * dt);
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
    Object.assign(climber, { hold: null, air: 'falling', vx: 0, vy: 0 });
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
        this.events.push('pulled');
      }
    } else if (climber.air === 'hanging') {
      Object.assign(climber, { x: partner.x, y: partner.y - SHORTEST });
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
      stepSwing(this.swing, this.rope, dt);
      stopAtEdge(this.swing, partner, this.rope, this.wall.width);
      Object.assign(climber, onRope(partner, this.rope, this.swing));
    }
  }

  private fly (i: 0 | 1, dt: number): void {
    const climber = this.climbers[i];
    const partner = this.climbers[other(i)];
    stepFlight(climber, this.wall.width, dt);
    for (const hold of this.passing) {
      if (climber.air !== 'flying' || !touches(climber, hold)) {
        this.passing.delete(hold);
      }
    }
    // The ground is no help from up here
    const hold = this.wall.holds.find((each, at) => at > 0 && each !== this.left && !this.passing.has(each) && !this.gone.has(each) &&
      (each !== partner.hold || each.kind === 'ledge') && (partner.hold === null || spans(partner, each)) && touches(climber, each));
    if (hold !== undefined) {
      Object.assign(climber, { hold, air: null, vx: 0, vy: 0, grip: Math.max(FRESH, climber.grip) });
      if (partner.hold === null) { // they're the one who needs help now
        this.active = other(i);
        this.slack = distance(climber, partner) + SLACK;
      }
      this.counts.grabs++;
      this.events.push('grabbed');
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
      this.backToCamp();
      return;
    }
    this.climbers[i].grip = 1;
    this.join(this.climbers[i], partner);
  }

  private grounded ({ hold }: Climber): boolean {
    return hold === this.wall.holds[0];
  }

  /** Ends up hanging below a partner, who has a rest. That goes for a ledge too, which they have to climb onto. Only on the ground is there no room below. */
  private join (climber: Climber, partner: Climber): void {
    const ground = this.grounded(partner);
    Object.assign(climber, {
      x: partner.x, y: partner.y - (ground ? 0 : SHORTEST), vx: 0, vy: 0, hold: ground ? partner.hold : null, air: ground ? null : 'hanging'
    });
    partner.grip = 1;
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
        this.stones.push({ x, y: Math.max(climbers[0].y, climbers[1].y) + ABOVE, vx: 0, vy: 0, wait: WARNING, spent: false });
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
