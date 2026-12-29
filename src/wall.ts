import type { Scenery } from './scenery.ts';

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
  /** Whether random rockfall leaves the bad holds alone, for a wall with no way up without them. What the climbers break still takes them. */
  readonly spares?: boolean
  readonly scenery: Scenery
}

/** Meters of bare rock on either side of a wall, for the longest swings */
export const SIDE = 1.3;
