import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WALLS } from '../src/walls.ts';
import { testWalls } from './each-wall.ts';

test('there are twenty walls, each with an id and a name of its own', () => {
  assert.equal(WALLS.length, 20);
  for (const key of ['id', 'name'] as const) {
    assert.equal(new Set(WALLS.map((wall) => wall[key])).size, WALLS.length);
  }
});

testWalls(0, 4);
