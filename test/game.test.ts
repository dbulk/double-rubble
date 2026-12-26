import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Game, distance, ROPE } from '../src/game.ts';
import { pick } from '../src/input.ts';
import { FIRST_WALL, type Hold, type Wall } from '../src/wall.ts';

const wall = (...holds: Hold[]): Wall => ({ width: 10, height: 10, holds });
const bottom = { x: 5, y: 0, ledge: true };

test('a climber only gets to holds within reach', () => {
  const near = { x: 5, y: 1.5 };
  const far = { x: 5, y: 3 };
  const game = new Game(wall(bottom, near, far));
  assert.equal(game.climb(far), null);
  assert.equal(game.climb(near), 'moved');
  assert.equal(game.climber, near);
  assert.equal(game.partner, bottom);
});

test('the rope holds a climber back until the other follows', () => {
  const holds = [1.5, 3, 4.5].map((y) => ({ x: 5, y }));
  const game = new Game(wall(bottom, ...holds));
  game.climb(holds[0]);
  game.climb(holds[1]);
  assert.ok(distance(holds[2], bottom) > ROPE);
  assert.equal(game.climb(holds[2]), null);
  game.swap();
  assert.equal(game.climb(holds[0]), 'moved');
  game.swap();
  assert.equal(game.climb(holds[2]), 'moved');
});

test('only a ledge has room for both, and both have to be on the last to win', () => {
  const hold = { x: 5, y: 1.5 };
  const top = { x: 5, y: 3, ledge: true };
  const game = new Game(wall(bottom, hold, top));
  game.climb(hold);
  game.swap();
  assert.equal(game.climb(hold), null);
  game.swap();
  assert.equal(game.climb(top), 'moved');
  game.swap();
  assert.equal(game.climb(hold), 'moved');
  assert.equal(game.climb(top), 'won');
  assert.equal(game.swap(), null);
});

test('keys pick holds within reach', () => {
  const left = { x: 4, y: 1 };
  const right = { x: 6, y: 1 };
  const game = new Game(wall(bottom, left, right, { x: 9, y: 1 }));
  assert.equal(pick(game, undefined, [-1, 0]), left);
  assert.equal(pick(game, left, [1, 0]), right);
  assert.equal(pick(game, right, [1, 0]), right);
});

test('the first wall can be climbed', () => {
  // Every pair of holds the climbers can get to
  const { holds } = FIRST_WALL;
  const seen = new Set<string>();
  const waiting: [Hold, Hold][] = [[holds[0], holds[0]]];
  let won = false;
  for (let pair = waiting.pop(); pair !== undefined; pair = waiting.pop()) {
    const key = pair.map((hold) => holds.indexOf(hold)).join();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    for (const active of [0, 1] as const) {
      for (const hold of holds) {
        const game = new Game(FIRST_WALL);
        game.climbers.splice(0, 2, ...pair);
        game.active = active;
        const event = game.climb(hold);
        won ||= event === 'won';
        if (event === 'moved') {
          waiting.push([...game.climbers]);
        }
      }
    }
  }
  assert.ok(won);
});
