import type { Hold, Wall } from './wall.ts';

export const REACH = 1.9; // meters, from one hold to the next
export const ROPE = 3.2; // meters, between the climbers

export type GameEvent = 'moved' | 'swapped' | 'won';

export const distance = (a: Hold, b: Hold): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The rules: two climbers on one rope, one climbing while the other holds on. */
export class Game {
  readonly wall: Wall;
  /** The hold each climber is on */
  readonly climbers: [Hold, Hold];
  /** Which of them is climbing */
  active: 0 | 1 = 0;

  constructor (wall: Wall) {
    this.wall = wall;
    this.climbers = [wall.holds[0], wall.holds[0]];
  }

  get climber (): Hold {
    return this.climbers[this.active];
  }

  get partner (): Hold {
    return this.climbers[this.active === 0 ? 1 : 0];
  }

  get won (): boolean {
    const top = this.wall.holds[this.wall.holds.length - 1];
    return this.climbers.every((hold) => hold === top);
  }

  canReach (hold: Hold): boolean {
    return hold !== this.climber && (hold !== this.partner || hold.ledge === true) &&
      distance(hold, this.climber) <= REACH && distance(hold, this.partner) <= ROPE;
  }

  climb (hold: Hold): GameEvent | null {
    if (this.won || !this.canReach(hold)) {
      return null;
    }
    this.climbers[this.active] = hold;
    return this.won ? 'won' : 'moved';
  }

  swap (): GameEvent | null {
    if (this.won) {
      return null;
    }
    this.active = this.active === 0 ? 1 : 0;
    return 'swapped';
  }
}
