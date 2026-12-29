import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Game, LIVES, LONGEST, READY, REACH, ROPE, SHORTEST, type GameEvent } from '../src/game.ts';
import { pick, pressed } from '../src/input.ts';
import { SOUTHERN_DAY } from '../src/scenery.ts';
import { distance } from '../src/swing.ts';
import type { Hold, Kind, Point, Wall } from '../src/wall.ts';
import { FIRST_WALL, WALLS } from '../src/walls.ts';
import { STEP, climbWall, route } from './player.ts';

const hold = (x: number, y: number, kind: Kind = 'solid'): Hold => ({ x, y, kind });
const bottom: Hold = { x: 5, y: 0, kind: 'ledge', half: 0.9 };
const wall = (...holds: Hold[]): Wall => ({ id: 'test', name: 'Test', width: 10, height: 30, holds, spikes: [], scenery: SOUTHERN_DAY });
/** The random numbers of these don't matter, as they are over before the first rockfall */
const start = (...holds: Hold[]): Game => new Game(wall(...holds), () => 0.5);

function run (game: Game, seconds: number): GameEvent[] {
  const events: GameEvent[] = [];
  for (let left = seconds; left > 0; left -= STEP) {
    events.push(...game.step(STEP));
  }
  return events;
}

/** Puts the climbers on holds, the one climbing first */
function put (game: Game, climber: Hold, partner: Hold): void {
  Object.assign(game.climber, { x: climber.x, y: climber.y, hold: climber });
  Object.assign(game.partner, { x: partner.x, y: partner.y, hold: partner });
}

test('a climber only gets to holds within reach', () => {
  const [near, far] = [hold(5, 1.5), hold(5, 3)];
  const game = start(bottom, near, far);
  assert.equal(game.climb(far), false);
  assert.equal(game.climb(near), true);
  assert.deepEqual(run(game, 0.5), ['moved']);
  assert.equal(game.climber.hold, near);
  assert.equal(game.climber.y, near.y);
  assert.equal(game.partner.hold, bottom);
});

test('the rope holds a climber back, but not from coming closer', () => {
  const holds = [1.6, 3.2, 4.8, 6.4].map((y) => hold(5, y));
  const game = start(bottom, ...holds);
  put(game, holds[2], bottom);
  assert.ok(distance(holds[3], bottom) > ROPE);
  assert.equal(game.canReach(holds[3]), false);
  assert.equal(game.canReach(holds[1]), true);
});

test('only the one climbing goes to a hold, until they swap', () => {
  const [one, two] = [hold(5, 1.5), hold(5, 3)];
  const game = start(bottom, one, two);
  put(game, bottom, one);
  assert.equal(game.canReach(two), false);
  assert.equal(game.climb(two), false);
  game.swap();
  assert.equal(game.climb(two), true);
  run(game, 0.5);
  assert.equal(game.climber.hold, two);
});

test('only a ledge has room for both, and both have to be on the last to win', () => {
  const [middle, top] = [hold(5, 1.5), hold(5, 3, 'ledge')];
  const game = start(bottom, middle, top);
  put(game, middle, top);
  assert.equal(game.climb(top), true);
  assert.ok(run(game, 0.5).includes('won'));
  assert.equal(game.swap(), false);
});

test('a loose hold goes a moment after it is grabbed, and a crumbling one when it is left', () => {
  const [loose, crumbling] = [hold(4, 1, 'loose'), hold(6, 1, 'crumbling')];
  const game = start(bottom, loose, crumbling);
  game.climb(crumbling);
  run(game, 3);
  assert.equal(game.climber.hold, crumbling);
  game.climb(bottom);
  assert.ok(run(game, 0.5).includes('broke'));
  game.climb(loose);
  assert.ok(run(game, 4).includes('fell'));
  assert.ok(game.gone.has(loose));
});

const [low, high] = [hold(5, 18.5), hold(5, 20)];
/** Someone lowered for a time, and swinging */
function swinging (seconds: number, ...holds: Hold[]): Game {
  const game = start(bottom, low, high, ...holds);
  put(game, low, high);
  game.lower(1);
  run(game, 0.2 + seconds);
  game.setRope();
  return game;
}

test('the rope is as long as it was let out for, but never too long', () => {
  const [short, long, longer] = [0.4, 0.8, 9].map((seconds) => swinging(seconds).rope);
  assert.ok(short < long && long < longer);
  assert.equal(longer, LONGEST);
  const game = swinging(0.5);
  const { rope } = game;
  run(game, 2);
  assert.ok(Math.abs(distance(game.climber, high) - rope) < 0.01);
});

test('the rope stops short of the ground', () => {
  const anchor = hold(5, 3);
  const game = start(bottom, anchor);
  put(game, bottom, anchor);
  game.lower(1);
  run(game, 3);
  assert.ok(game.climber.y > bottom.y + 0.5);
});

test('a swing gets wider until they let go, and then they fly on as they were going', () => {
  const game = swinging(0.8);
  const first = Math.max(...Array.from({ length: 200 }, () => { game.step(STEP); return Math.abs(game.climber.x - high.x); }));
  const later = Math.max(...Array.from({ length: 800 }, () => { game.step(STEP); return Math.abs(game.climber.x - high.x); }));
  assert.ok(later > 1.1 * first, `${first} m, then ${later} m`);
  for (let steps = 0; (game.climber.vy < 3 || game.climber.vx < 0) && steps < 3000; steps++) {
    game.step(STEP);
  }
  const { x, y, vx } = game.climber;
  assert.equal(game.letGo(), true);
  run(game, 0.2);
  assert.ok(game.climber.y > y);
  assert.ok(Math.abs(game.climber.x - x - 0.2 * vx) < 0.05);
  assert.equal(game.climber.vx, vx);
});

test('missing costs a life, and they come back to hang below their partner', () => {
  const game = swinging(0.8);
  run(game, 0.5);
  game.letGo();
  assert.ok(run(game, 3).includes('died'));
  assert.equal(game.lives, LIVES - 1);
  assert.equal(game.climber.air, 'hanging');
  assert.equal(game.partner.hold, high);
});

test('dying or calling off a swing leaves them hanging below a ledge, which they still have to climb onto', () => {
  for (const dies of [true, false]) {
    const [below, top] = [hold(5, 18.5), hold(5, 20, 'ledge')];
    const game = start(bottom, below, top);
    put(game, below, top);
    game.lower(1);
    run(game, 1);
    game.setRope();
    run(game, 1);
    assert.equal(dies ? game.letGo() : game.pullUp(), true);
    assert.equal(run(game, 3).includes('died'), dies);
    assert.equal(game.won, false);
    assert.equal(game.climber.air, 'hanging');
    assert.equal(game.climb(top), true);
    assert.ok(run(game, 1).includes('won'));
  }
});

test('the last life lost takes both back to the camp', () => {
  const game = swinging(0.8);
  game.lives = 1;
  run(game, 0.5);
  game.letGo();
  assert.ok(run(game, 3).includes('lost'));
  assert.equal(game.climber.hold, bottom);
  assert.equal(game.lives, LIVES);
});

test('someone flying grabs the hold they touch', () => {
  const target = hold(6.5, 17);
  const game = swinging(0.9, target);
  for (let steps = 0; !(game.climber.vx > 0 && game.climber.x > 5.8) && steps < 3000; steps++) {
    game.step(STEP);
  }
  Object.assign(game.climber, { x: target.x - 0.6, y: target.y });
  game.letGo();
  Object.assign(game.climber, { vx: 3, vy: 0 });
  assert.ok(run(game, 0.5).includes('grabbed'));
  assert.equal(game.climber.hold, target);
});

test('someone flying grabs nothing that the rope is too short for', () => {
  for (const [apart, grabs] of [[ROPE - 0.1, true], [ROPE + 0.1, false]] as const) {
    const target = hold(high.x + apart, high.y);
    const game = new Game({ ...wall(bottom, low, high, target), width: 20 }, () => 0.5);
    put(game, low, high);
    Object.assign(game.climber, { x: target.x, y: target.y + 0.3, hold: null, air: 'flying' });
    run(game, 0.1);
    assert.equal(game.climber.hold, grabs ? target : null);
  }
});

test('a swing can be called off without losing a life', () => {
  const game = swinging(0.8);
  assert.equal(game.pullUp(), true);
  assert.ok(run(game, 2).includes('pulled'));
  assert.equal(game.climber.hold, null);
  assert.ok(Math.abs(distance(game.climber, high) - SHORTEST) < 0.001);
  assert.equal(game.lives, LIVES);
});

test('whoever holds on drops the other when their grip runs out, and it is too late to pull them up just before', () => {
  const game = swinging(0.8);
  game.partner.grip = game.haulCost - 0.01;
  assert.equal(game.pullUp(), false);
  const events = run(game, 5);
  assert.ok(events.includes('dropped') && events.includes('died'));
  assert.ok(!events.includes('fell'));
  assert.equal(game.partner.hold, high);
  assert.equal(game.lives, LIVES - 1);
});

test('it takes more to pull someone up a longer rope', () => {
  assert.ok(swinging(0.4).haulCost < swinging(0.8).haulCost);
});

test('nobody is pulled up while the rope is still going out', () => {
  const game = start(bottom, low, high);
  put(game, low, high);
  assert.equal(game.pullUp(), false);
  game.lower(1);
  run(game, 0.5);
  assert.equal(game.climber.air, 'lowering');
  assert.equal(game.pullUp(), false);
});

test('after being pulled up they can swing again at once, or climb', () => {
  const swings = swinging(0.8);
  swings.pullUp();
  run(swings, 2);
  swings.lower(1);
  assert.ok(run(swings, 0.25).includes('lowered'));
  const climbs = swinging(0.8);
  climbs.pullUp();
  run(climbs, 2);
  assert.equal(climbs.climb(low), true);
  run(climbs, 0.5);
  assert.equal(climbs.climber.hold, low);
  assert.equal(climbs.climber.air, null);
});

test('two never share a hold that is not a ledge, and holding always starts a swing', () => {
  for (const kind of ['solid', 'crumbling'] as const) {
    const anchor = hold(5, 20, kind);
    const game = start(bottom, low, anchor);
    put(game, low, anchor);
    game.partner.grip = READY;
    game.lower(1);
    assert.ok(run(game, 0.25).includes('lowered'), kind);
    game.setRope();
    run(game, 1);
    assert.equal(game.pullUp(), true);
    run(game, 2);
    assert.equal(game.climber.air, 'hanging');
    assert.notEqual(game.climber.hold, anchor);
  }
  const camp = hold(5, 20, 'ledge');
  const game = start(bottom, low, camp);
  put(game, low, camp);
  game.lower(1);
  run(game, 0.5);
  game.setRope();
  run(game, 1);
  game.pullUp();
  run(game, 2);
  assert.equal(game.climber.air, 'hanging');
});

test('someone tired has to rest before they lower anyone, and being pulled up is no rest for them', () => {
  const game = swinging(0.8);
  run(game, 3);
  const { grip } = game.partner;
  game.pullUp();
  run(game, 1);
  assert.equal(game.climber.air, 'hanging');
  assert.ok(game.partner.grip < grip);
  game.partner.grip = READY - 0.2;
  game.lower(1);
  assert.ok(!run(game, 1).includes('lowered'));
  assert.ok(run(game, 3).includes('lowered'));
});

test('climbing takes grip, and holding on gives it back', () => {
  const game = start(bottom, low, high);
  put(game, low, hold(5, 17));
  game.climb(high);
  run(game, 0.05);
  const { grip } = game.climber;
  assert.ok(grip < 0.9);
  run(game, 1);
  assert.ok(game.climber.grip > grip);
});

test('a tap on the rope has the one climbing pull up their partner, but never themselves', () => {
  const tap = (game: Game): GameEvent[] => {
    game.lower(1);
    const events = run(game, 0.1);
    game.releaseRope();
    return [...events, ...run(game, 2)];
  };
  const game = start(bottom, low, high);
  put(game, high, low);
  const { climber, partner } = game;
  assert.ok(tap(game).includes('pulled'));
  assert.equal(partner.air, 'hanging');
  assert.equal(game.climber, partner);
  assert.ok(climber.grip < 1);
  put(game, low, high);
  Object.assign(game.climber, { air: null });
  assert.deepEqual(tap(game), []);
});

test('a spike catches the rope, and throws them higher than any plain swing', () => {
  const highest = (spikes: Point[]): number => {
    let best = -Infinity;
    for (let after = 0.5; after < 8; after += 0.1) {
      const game = new Game({ ...wall(bottom, low, high), spikes }, () => 0.5);
      put(game, low, high);
      game.lower(1);
      run(game, 2);
      game.setRope();
      const events = run(game, after);
      assert.equal(events.includes('snagged') && spikes.length === 0, false);
      if (game.letGo()) {
        for (let steps = 0; steps < 240; steps++) {
          game.step(STEP);
          best = Math.max(best, game.climber.air === 'flying' ? game.climber.y : -Infinity);
        }
      }
    }
    return best;
  };
  assert.ok(highest([{ x: 5.9, y: 19 }]) > highest([]) + 0.3);
});

/** Someone who only just gets a hand on a hold, with their partner at a height */
function slipping (y: number): Game {
  const [target, anchor] = [hold(7, 18), hold(5, y)];
  const game = start(bottom, anchor, target);
  put(game, bottom, anchor);
  Object.assign(game.climber, { x: 7 - 0.55, y: 18.5, vy: -1, hold: null, air: 'flying' });
  assert.ok(run(game, 0.6).includes('slipping'));
  return game;
}

test('one hand on a hold slips, and their partner may catch them', () => {
  const game = slipping(20);
  assert.equal(game.swap(), false);
  assert.ok(run(game, 3).includes('caught'));
  assert.equal(game.lives, LIVES);
});

test('a click in time gets a proper grip', () => {
  const game = slipping(20);
  assert.equal(game.steady(), true);
  assert.equal(game.steady(), false);
  assert.ok(!run(game, 3).includes('fell'));
});

test('going back to camp by choice brings back no lives', () => {
  const game = swinging(0.8);
  game.lives = 1;
  game.backToCamp();
  assert.equal(game.lives, 1);
  assert.equal(game.climber.hold, bottom);
});

test('a saved game carries on just the same from any moment', () => {
  const at = [2, 9, 16, 23, 30, 37, 44];
  climbWall(FIRST_WALL, 3, {}, 45, (game) => {
    if (game.time < at[0]) {
      return;
    }
    at.shift();
    const saved = JSON.stringify(game.save());
    const [one, two] = [0, 0].map(() => Game.load(WALLS, JSON.parse(saved), () => 0.5) as Game);
    assert.equal(JSON.stringify(one.save()), saved);
    assert.deepEqual(run(one, 2), run(two, 2));
    assert.equal(JSON.stringify(one.save()), JSON.stringify(two.save()));
  });
  assert.equal(at.length, 0);
});

test('what is not a saved game, or is from another wall, is turned down', () => {
  const saved = new Game(FIRST_WALL, () => 0.5).save();
  const load = (from: unknown): Game | null => Game.load(WALLS, from, () => 0.5);
  assert.notEqual(load(saved), null);
  for (const bad of [null, 'climb', {}, { ...saved, wall: 'gone' }, { ...saved, layout: 1 }, { ...saved, camp: 999 }, { ...saved, climbers: [] }, { ...saved, time: null }]) {
    assert.equal(load(bad), null);
  }
});

test('a quick press with nobody to pull up comes to nothing', () => {
  const game = start(bottom, low, high);
  put(game, low, high);
  game.lower(1);
  run(game, 0.1);
  game.releaseRope();
  assert.deepEqual(run(game, 1), []);
  assert.equal(game.climber.hold, low);
});

test('a press while someone is still climbing waits for them', () => {
  const next = hold(5, 19.2);
  const game = start(bottom, low, next, hold(5, 21));
  put(game, low, next);
  game.partner.x += 1; // on their way
  game.lower(1);
  assert.ok(run(game, 1).includes('lowered'));
});

test('letting go beside a hold flies on past it', () => {
  const beside = hold(5.3, 17.4);
  const game = swinging(0.6, beside);
  for (let steps = 0; !(distance(game.climber, beside) < 0.4 && Math.abs(game.climber.vx) > 3) && steps < 3000; steps++) {
    game.step(STEP);
  }
  assert.equal(game.letGo(), true);
  assert.ok(!run(game, 0.1).includes('grabbed'));
});

test('a short press lowers someone wherever they are, such as left behind across the wall', () => {
  // One was thrown across, and then the other got past them to the camp
  const game = new Game(FIRST_WALL, () => 0.5);
  const find = (x: number, y: number): Hold => FIRST_WALL.holds.find((each) => each.x === x && each.y === y) as Hold;
  put(game, find(4.1, 10.2), find(8, 7));
  Object.assign(game.climber, { hold: null, air: 'flying', x: 8.3, y: 8.8 });
  assert.ok(run(game, 0.2).includes('grabbed'));
  const behind = game.climber;
  put(game, find(8.3, 8.5), find(4, 11.7));
  game.lower(1);
  assert.ok(run(game, 0.25).includes('lowered'));
  assert.equal(behind.hold, null);
});

test('there is a way up from the ground and the camp with every bad hold gone', () => {
  const [first, camp, top] = FIRST_WALL.holds.filter(({ kind }) => kind === 'ledge');
  const gone = new Set(FIRST_WALL.holds.filter(({ kind }) => kind === 'loose' || kind === 'crumbling'));
  assert.notEqual(route(FIRST_WALL, [first, first], camp, { gone }), null);
  assert.notEqual(route(FIRST_WALL, [camp, camp], top, { gone }), null);
});

test('the holds out to the sides are too far from anything to climb to, and a swing from them stays on the wall', () => {
  const aside = FIRST_WALL.holds.filter(({ x }) => x < 2.5 || x > 9.5);
  assert.ok(aside.length > 10);
  for (const far of aside) {
    for (const each of FIRST_WALL.holds) {
      assert.ok(each === far || distance(each, far) > REACH || each === FIRST_WALL.holds[0], `${far.x}, ${far.y}`);
    }
    const game = new Game(FIRST_WALL, () => 0.99);
    const below = { ...far, y: far.y - 1 };
    put(game, below, far);
    game.lower(far.x < 6 ? -1 : 1);
    run(game, 1.6);
    game.setRope();
    for (let steps = 0; steps < 1400; steps++) {
      game.step(STEP);
      assert.ok(game.climber.x > -1.1 && game.climber.x < FIRST_WALL.width + 1.1);
    }
  }
});

test('after a double slip, control goes to the one still off the wall', () => {
  const [below, above, ledge] = [hold(5, 20, 'loose'), hold(5, 23), hold(5, 18, 'ledge')];
  const game = start(bottom, below, above, { ...ledge, half: 1 });
  put(game, above, below);
  game.climber.grip = -1;
  for (let steps = 0; steps < 3000; steps++) {
    game.step(STEP);
    assert.ok(game.climber.air !== null || game.partner.air === null);
  }
});

test('a partner catches a slip, unless they are tired or on a bad hold', () => {
  for (const [kind, grip, caught] of [['solid', 1, true], ['solid', 0.1, false], ['loose', 1, false]] as const) {
    const [below, above] = [hold(5, 20, kind), hold(5, 23)];
    const game = start(bottom, below, above);
    put(game, above, below);
    game.partner.grip = grip;
    assert.equal(game.safe, caught);
    game.climber.grip = -1;
    const events = run(game, 4);
    assert.equal(events.includes('caught'), caught, kind);
    assert.equal(events.includes('lost'), !caught, kind);
  }
});

test('what comes loose lands on whoever is below', () => {
  const [below, crumbling, side] = [hold(5, 10), hold(5, 12, 'crumbling'), hold(6.2, 12.5)];
  const game = start(bottom, below, crumbling, side);
  put(game, crumbling, below);
  game.climb(side);
  assert.ok(run(game, 1).includes('hit'));
  assert.ok(game.partner.grip < 1);
});

test('random rockfall takes bad holds, but not on a wall that spares them', () => {
  for (const spares of [false, true]) {
    const [on, under] = [hold(5, 12), hold(5, 11, 'crumbling')];
    const game = new Game({ ...wall(bottom, on, hold(5, 10), under), spares }, () => 0.5);
    put(game, hold(6, 12), hold(6, 10)); // out of its way
    game.stones.push({ x: 5, y: 13, vx: 0, vy: 0, wait: 0, spent: false, ...spares && { spares } });
    run(game, 1);
    assert.equal(game.gone.has(under), !spares);
    run(game, 9);
    assert.ok(game.stones.every((stone) => (stone.spares === true) === spares));
  }
});

test('a press on a ledge above joins whoever is on it, anywhere along it', () => {
  const [below, ledge] = [hold(5, 10), { ...hold(5.5, 11.5, 'ledge'), half: 0.8 }];
  const game = start(bottom, below, ledge);
  put(game, below, ledge);
  for (const point of [ledge, { x: 4.8, y: 11.5 }, { x: 6.2, y: 11.5 }, { x: 5.5, y: 11.1 }, { x: 5.5, y: 11.8 }]) {
    assert.equal(pressed(game, point), ledge);
  }
  game.climb(ledge);
  run(game, 0.5);
  // Side by side, each is chosen by their own side
  assert.equal(game.climber.hold, game.partner.hold);
  const side = game.active === 0 ? 0.4 : -0.4;
  assert.equal(pressed(game, { x: ledge.x + side, y: ledge.y }), 'swap');
  assert.equal(pressed(game, { x: ledge.x - side, y: ledge.y }), null);
});

test('a press on the other climber changes to them, on a hold or a ledge below', () => {
  const [one, two] = [hold(5, 1.5), hold(5, 3)];
  const game = start(bottom, one, two);
  put(game, one, bottom);
  assert.equal(pressed(game, bottom), 'swap');
  put(game, one, two);
  assert.equal(pressed(game, two), 'swap');
  assert.equal(pressed(game, { x: 8, y: 5 }), null);
});

test('keys pick holds within reach', () => {
  const [left, right] = [hold(4, 1), hold(6, 1)];
  const game = start(bottom, left, right, hold(9, 1));
  assert.equal(pick(game, undefined, [-1, 0]), left);
  assert.equal(pick(game, left, [1, 0]), right);
  assert.equal(pick(game, right, [1, 0]), right);
});

test('the first wall needs its lower spike to get off the camp', () => {
  const [, camp, top] = FIRST_WALL.holds.filter(({ kind }) => kind === 'ledge');
  const plain = { ...FIRST_WALL, holds: FIRST_WALL.holds.map((each) => ({ ...each })), spikes: [] };
  const [from, to] = [camp, top].map((each) => plain.holds[FIRST_WALL.holds.indexOf(each)]);
  assert.equal(route(plain, [from, from], to), null);
});

test('the first wall needs throws, and each on the way has long enough to let go', () => {
  const [first, camp, top] = FIRST_WALL.holds.filter(({ kind }) => kind === 'ledge');
  for (const [from, to] of [[first, camp], [camp, top]]) {
    assert.equal(route(FIRST_WALL, [from, from], to, { throwing: false }), null);
    assert.notEqual(route(FIRST_WALL, [from, from], to), null);
  }
});

test('a simulated player gets up the first wall by good timing, and loses life after life by luck', () => {
  let unlucky = 0;
  for (const seed of [1, 2, 3]) {
    const { game } = climbWall(FIRST_WALL, seed);
    assert.ok(game.won);
    assert.ok(game.counts.deaths <= 1);
    assert.equal(climbWall(FIRST_WALL, seed).game.time, game.time);
    unlucky += climbWall(FIRST_WALL, seed, { late: Infinity }, 200).game.counts.deaths;
  }
  assert.ok(unlucky >= 12, `${unlucky} lives lost by luck`);
});
