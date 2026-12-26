/** Somewhere to hold on. In meters, from the bottom left of the wall. */
export interface Hold {
  readonly x: number
  readonly y: number
  /** A ledge has room for both climbers */
  readonly ledge?: boolean
}

export interface Wall {
  readonly width: number
  readonly height: number
  /** The climb goes from the first to the last, which are ledges */
  readonly holds: readonly Hold[]
}

export const FIRST_WALL: Wall = {
  width: 12,
  height: 9,
  holds: [
    { x: 6, y: 0.6, ledge: true },
    { x: 4.6, y: 1.5 },
    { x: 7.3, y: 1.7 },
    { x: 5.8, y: 2.3 },
    { x: 3.4, y: 2.6 },
    { x: 8.7, y: 2.7 },
    { x: 4.7, y: 3.5 },
    { x: 7.1, y: 3.4 },
    { x: 2.9, y: 4.2 },
    { x: 8.9, y: 4.3 },
    { x: 6, y: 4.5 },
    { x: 4.2, y: 5.2 },
    { x: 7.8, y: 5.4 },
    { x: 5.5, y: 6 },
    { x: 9.2, y: 6 },
    { x: 3.9, y: 6.8 },
    { x: 7.1, y: 6.8 },
    { x: 5.6, y: 7.5 },
    { x: 6.6, y: 8.2, ledge: true }
  ]
};
