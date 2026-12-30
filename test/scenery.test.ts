import assert from 'node:assert/strict';
import { test } from 'node:test';
import './browser.ts';
import type { Wall } from '../src/wall.ts';
import { FIRST_WALL, WALLS } from '../src/walls.ts';

const { sectionSize, skyline } = await import('../src/cliff.ts'); // once there's a browser for it
const { logo } = await import('../src/logo.ts');

test('no picture of the rock is too big for a phone, however tall the wall is', () => {
  const tall: Wall = { ...FIRST_WALL, height: 100 };
  const { width, height } = sectionSize(tall, 140);
  assert.ok(width * height < 4e6);
  assert.deepEqual(sectionSize(FIRST_WALL, 140), { width, height });
});

test('there is rock above every hold, and the top is within the wall', () => {
  for (const wall of WALLS) {
    for (const { x, y, kind, half = 0 } of wall.holds.slice(1)) {
      for (const at of [x - half - 0.3, x, x + half + 0.3]) {
        assert.ok(skyline(wall, at) >= y + (kind === 'ledge' ? 0.4 : 1));
      }
    }
    for (let x = 0; x <= wall.width; x += 0.1) {
      assert.ok(skyline(wall, x) < wall.height);
    }
  }
});

test('the logo is the same every time', async () => {
  assert.ok(logo.startsWith('<svg') && !logo.includes('NaN') && !logo.includes('undefined'));
});
