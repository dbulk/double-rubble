export type Color = readonly [number, number, number];

/** What the light is like some way up, from 0 at the bottom to 1 at the top */
export interface Light { at: number, high: Color, low: Color, haze: Color, tint: Color }

/** What a wall looks like, apart from what can be climbed */
export interface Scenery {
  /** For the shapes and cracks of the rock */
  readonly seed: number
  readonly lights: readonly Light[]
  /** How high up grass still grows, in meters */
  readonly grass: number
}

/** From dawn at the bottom to dusk at the top */
export const SOUTHERN_DAY: Scenery = {
  seed: 23,
  grass: 13,
  lights: [
    { at: 0, high: [74, 92, 150], low: [250, 190, 150], haze: [206, 160, 168], tint: [232, 150, 130] },
    { at: 0.35, high: [70, 144, 205], low: [208, 231, 243], haze: [160, 194, 218], tint: [170, 205, 235] },
    { at: 0.7, high: [84, 142, 196], low: [250, 226, 180], haze: [196, 190, 186], tint: [250, 215, 150] },
    { at: 1, high: [48, 46, 104], low: [246, 134, 98], haze: [150, 98, 128], tint: [230, 110, 100] }
  ]
};
