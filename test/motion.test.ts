import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ROPE } from '../src/game.ts';
import { ARM, bend } from '../src/figure.ts';
import { Motion } from '../src/motion.ts';
import { Rope } from '../src/rope.ts';
import { distance } from '../src/swing.ts';
import type { Point } from '../src/wall.ts';
import { FIRST_WALL } from '../src/walls.ts';
import { STEP, climbWall } from './player.ts';

const FRAME = 1 / 60;
const lengthOf = (rope: Rope): number => rope.beads.slice(1).reduce((sum, each, i) => sum + distance(each, rope.beads[i]), 0);

for (const calm of [false, true]) {
  test(`climbers are drawn where players time them by, all the way up${calm ? ', with less motion' : ''}`, () => {
    const motion = new Motion();
    let steps = 0;
    const since = [0, 0]; // how long each has been doing the same
    const doing: unknown[] = [null, null];
    let longest = 0;
    climbWall(FIRST_WALL, 1, {}, 400, (game) => {
      if (++steps % Math.round(FRAME / STEP) !== 0) {
        return;
      }
      motion.update(game, FRAME, calm);
      longest = Math.max(longest, lengthOf(motion.rope));
      game.climbers.forEach((climber, i) => {
        const now = climber.air ?? climber.hold;
        since[i] = now === doing[i] ? since[i] + FRAME : 0;
        doing[i] = now;
        const body = motion.bodies[i];
        const off = distance(body, climber);
        for (const { x, y } of [body, ...body.hands, ...body.feet, ...motion.rope.beads]) {
          assert.ok(Number.isFinite(x) && Number.isFinite(y));
        }
        if (climber.air === 'flying') {
          assert.ok(off < 0.08, `${off} m off in flight`);
        } else if (climber.air === 'swinging' && since[i] > 0.4) {
          assert.ok(off < 0.01, `${off} m off in a swing`);
        } else if (game.climbers.every(({ hold }) => hold !== null) && Math.min(...since) > 0.8) { // they can be clicked
          assert.ok(off < 0.5, `${off} m from where a click goes`);
        }
      });
    });
    assert.ok(longest < ROPE + 0.35, `a rope of ${longest} m`);
  });
}

test('a slack rope sags, and a tight one is straight', () => {
  const rope = new Rope();
  const [from, to]: Point[] = [{ x: 0, y: 0 }, { x: 3, y: 0 }];
  const lowest = (): number => Math.min(...rope.beads.map(({ y }) => y));
  rope.lay(from, to);
  rope.update(from, to, 4, true, 2, false);
  assert.ok(lowest() < -0.8);
  assert.ok(Math.abs(lengthOf(rope) - 4) < 0.15);
  rope.update(from, to, 3, true, 1, false);
  assert.ok(lowest() > -0.15);
});

test('a loose end falls to hang below the other', () => {
  const rope = new Rope();
  const from = { x: 0, y: 0 };
  rope.lay(from, { x: 3, y: 0 });
  rope.update(from, from, 3, false, 8, true);
  const end = rope.beads[rope.beads.length - 1];
  assert.ok(Math.abs(end.x) < 0.3 && Math.abs(end.y + 3) < 0.2);
});

test('an arm bends to reach what is near, and stretches no further than it is long', () => {
  const shoulder = { x: 0, y: 0 };
  const [elbow, hand] = bend(shoulder, { x: 0.3, y: 0, bendX: 0, bendY: -1 }, ARM);
  assert.ok(elbow.y < -0.1);
  assert.ok(Math.abs(hand.x - 0.3) < 0.001);
  const [, far] = bend(shoulder, { x: 5, y: 0, bendX: 0, bendY: -1 }, ARM);
  assert.ok(Math.abs(far.x - ARM) < 0.001);
});
