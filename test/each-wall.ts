// What every wall has to be. The tests of them are in a few files, so that they run at the same time.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Hold, Wall } from '../src/wall.ts';
import { WALLS } from '../src/walls.ts';
import { climbWall, route } from './player.ts';
import { survey, type Survey } from './survey.ts';

const FAIR = 0.3; // seconds. The least there is to let go in, on the way up.

const camps = ({ holds }: Wall): Hold[] => holds.filter(({ kind }) => kind === 'ledge').sort((a, b) => a.y - b.y);

/** What a wall is about, from any of its camps: how far down the way goes or a wrong turn does, or how high up a dead end goes */
const ABOUT: Partial<Record<string, Partial<Record<Exclude<keyof Survey, 'solvable'>, number>>>> = {
  'two-ways': { detour: 4 },
  'false-summit': { detour: 7 },
  over: { descent: 2 },
  ladders: { trap: 7 },
  'no-way-back': { trap: 7 },
  hut: { detour: 4 },
  'wrong-tower': { detour: 5 },
  'down-first': { descent: 4 },
  folly: { detour: 4, trap: 7 },
  brittle: { trap: 7 },
  stairs: { descent: 4 },
  'good-moment': { trap: 7 },
  edge: { descent: 5 },
  'nothing-holds': { trap: 7 },
  'whole-mountain': { descent: 3, detour: 7, trap: 7 }
};

/** Tests every few walls, from one of them */
export function testWalls (first: number, every: number): void {
  WALLS.filter((_, i) => i % every === first).forEach(testWall);
}

function testWall (wall: Wall): void {
  test(`${wall.name}: each part can be climbed with time enough for every jump, from holds that are all on the wall`, () => {
    const stops = camps(wall);
    assert.deepEqual([stops[0], stops[stops.length - 1]], [wall.holds[0], wall.holds[wall.holds.length - 1]]);
    const bad = new Set(wall.holds.filter(({ kind }) => kind === 'loose' || kind === 'crumbling'));
    stops.slice(1).forEach((to, i) => {
      const from = stops[i];
      assert.notEqual(route(wall, [from, from], to, { least: FAIR }), null, `${from.y} to ${to.y} m`);
      if (wall.spares !== true) {
        assert.notEqual(route(wall, [from, from], to, { gone: bad }), null, `${from.y} to ${to.y} m with every bad hold gone`);
      }
    });
    for (const { x, y } of wall.holds) {
      assert.ok(x > 0 && x < wall.width && y > 0 && y < wall.height);
    }
  });

  test(`${wall.name}: a simulated player who knows the way gets up, and rarely has to go back to a camp`, () => {
    let lost = 0;
    for (const seed of [1, 2, 3]) {
      const { game } = climbWall(wall, seed, { late: 0.1 }, 900);
      assert.ok(game.won);
      lost += game.counts.lost;
    }
    assert.ok(lost <= 1, `${lost} times`);
  });

  const about = ABOUT[wall.id];
  if (about !== undefined) {
    test(`${wall.name}: it leads the wrong way`, () => {
      const stops = camps(wall);
      const found = stops.slice(1).map((to, i) => survey(wall, stops[i], to));
      for (const [what, least] of Object.entries(about) as [keyof typeof about, number][]) {
        assert.ok(found.some((each) => each[what] >= least), `${what}: ${found.map((each) => each[what].toFixed(1)).join(', ')}`);
      }
    });
  }
}
