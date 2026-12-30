import assert from 'node:assert/strict';
import { test } from 'node:test';
import { look, press, settle, wait } from './browser.ts';
import type { Game } from '../src/game.ts';
import { hint, ropeButton } from '../src/input.ts';
import { LOOKS } from '../src/looks.ts';
import { WALLS } from '../src/walls.ts';
import { pickLook, readPair } from '../src/picker.ts';

await import('../src/main.ts'); // once there's a browser for it

type DoubleRubble = HTMLElement & { game: Game, state: string };

async function play (): Promise<DoubleRubble> {
  document.body.replaceChildren(); // which saves the last one's climb
  localStorage.clear();
  const element = document.createElement('double-rubble') as DoubleRubble;
  document.body.replaceChildren(element);
  await settle(); // it looks for a saved climb first
  wait(1);
  look(element).click('Play');
  wait(5); // the count-in
  return element;
}

test('keys pick a hold, climb to it and swap', async () => {
  const { game } = await play();
  const [start] = game.wall.holds;
  press('ArrowUp');
  wait(0.5);
  assert.equal(game.climber.hold, start);
  press(' ', 'Space');
  wait(0.5);
  assert.ok(game.climber.y > start.y);
  press('x', 'KeyX');
  assert.equal(game.active, 1);
  assert.equal(game.climber.hold, start);
});

test('hints name the keys once they are used', async () => {
  const { game } = await play();
  assert.ok(hint(game, 'mouse').startsWith('Click a hold'));
  const element = document.querySelector('double-rubble') as DoubleRubble & { renderer: { using: string } };
  assert.equal(element.renderer.using, 'mouse');
  press('ArrowUp');
  assert.equal(element.renderer.using, 'keys');
  assert.ok(hint(game, 'keys').includes('Space climbs'));
  const [low, high] = [game.wall.holds[2], game.wall.holds[4]];
  Object.assign(game.climber, { x: low.x, y: low.y, hold: low });
  Object.assign(game.partner, { x: high.x, y: high.y, hold: high });
  assert.equal(hint(game, 'keys'), 'Hold R to lower a climber');
});

test('the rope button shows a tap can pull up a partner', async () => {
  const { game } = await play();
  const [low, high] = [game.wall.holds[2], game.wall.holds[4]];
  Object.assign(game.climber, { x: high.x, y: high.y, hold: high });
  Object.assign(game.partner, { x: low.x, y: low.y, hold: low });
  assert.equal(ropeButton(game).pulls, game.canBringUp);
  assert.equal(ropeButton(game).lowers, true);
  game.climber.grip = 0.3; // too tired to lower anyone
  assert.equal(ropeButton(game).label, game.canBringUp ? 'Pull up' : 'Lower');
});

test('nothing moves while it is paused', async () => {
  const element = await play();
  press('Escape');
  assert.equal(element.state, 'paused');
  const { time } = element.game;
  press('x', 'KeyX');
  wait(1);
  assert.equal(element.game.active, 0);
  assert.equal(element.game.time, time);
});

/** A press or release of the mouse. jsdom has no pointer capture. */
const pointer = (type: string, target: Element): void => {
  Object.assign(target, { setPointerCapture () {} });
  target.dispatchEvent(new MouseEvent(type, { button: 0, bubbles: true }));
};

test('only the rope button lowers someone, and then it pulls them up', async () => {
  const element = await play();
  const { game } = element;
  const [canvas, rope] = ['.page canvas', '.rope'].map((name) => element.shadowRoot?.querySelector(name) as HTMLElement);
  const [low, high] = [game.wall.holds[2], game.wall.holds[3]];
  Object.assign(game.climber, { x: low.x, y: low.y, hold: low });
  Object.assign(game.partner, { x: high.x, y: high.y, hold: high });
  pointer('pointerdown', canvas);
  wait(0.5);
  assert.equal(game.climber.air, null);
  pointer('pointerup', canvas);
  assert.equal(rope.ariaLabel, 'Lower');
  pointer('pointerdown', rope);
  wait(0.8);
  assert.equal(game.climber.air, 'lowering');
  pointer('pointerup', rope);
  wait(1);
  assert.equal(game.climber.air, 'swinging');
  assert.equal(rope.ariaLabel, 'Pull up');
  pointer('pointerdown', rope);
  pointer('pointerup', rope);
  wait(2);
  assert.equal(game.climber.air, 'hanging');
});

test('there are always two different climbers, and the last two picked are kept', () => {
  const [a, b, c] = LOOKS;
  assert.deepEqual(pickLook([a, b], c), [b, c]);
  assert.deepEqual(pickLook([a, b], a), [a, b]);
  for (const kept of [null, 'shades', ['shades'], ['shades', 'shades'], ['shades', 'gone']]) {
    assert.deepEqual(readPair(kept), [a, b]);
  }
  const element = document.createElement('double-rubble');
  document.body.replaceChildren(element);
  (element.shadowRoot?.querySelector('[aria-label="Headband and sunglasses"]') as HTMLElement).click();
  const again = document.createElement('double-rubble') as HTMLElement & { chosen: typeof LOOKS };
  assert.deepEqual(again.chosen.map(({ id }) => id), ['sunhat', 'shades']);
});

test('a climb that was left can be resumed, by the same two, until it is won', async () => {
  const first = await play();
  const [, target] = first.game.wall.holds;
  first.game.climb(target);
  wait(1);
  press('Escape');
  wait(1);
  const again = document.createElement('double-rubble') as DoubleRubble;
  document.body.replaceChildren(again);
  await settle();
  assert.equal(again.game.climber.hold, target);
  assert.equal(again.game.time, first.game.time);
  look(again).click('Resume');
  wait(5);
  const top = again.game.wall.holds[again.game.wall.holds.length - 1];
  again.game.climbers.forEach((climber) => { Object.assign(climber, { x: top.x, y: top.y, hold: top, air: null }); });
  wait(1);
  assert.equal(look(again).title, 'You made it to the top');
  assert.ok(look(again).text.includes('Your best yet!'));
  assert.equal(localStorage.getItem('double-rubble:climb'), 'null');
});

/** Puts both on the last ledge */
function win ({ game }: DoubleRubble): void {
  const top = game.wall.holds[game.wall.holds.length - 1];
  game.climbers.forEach((climber) => { Object.assign(climber, { x: top.x, y: top.y, hold: top, air: null }); });
  wait(1);
}

test('the next wall comes after one is climbed, and it is kept for next time', async () => {
  const element = await play();
  win(element);
  look(element).click('Next Wall');
  wait(5);
  assert.equal(element.state, 'playing');
  assert.equal(element.game.wall, WALLS[1]);
  assert.equal(element.game.climber.hold, WALLS[1].holds[0]);
  win(element);
  look(element).click('Menu');
  await settle();
  look(element).click('Play');
  wait(5);
  assert.equal(element.game.wall, WALLS[2]);
});

/** The start screen's wall picker, for a player with these walls climbed */
async function pickFrom (climbed: typeof WALLS): Promise<{ element: DoubleRubble, picker: HTMLElement, go: (label: string) => void }> {
  document.body.replaceChildren();
  localStorage.clear();
  localStorage.setItem('double-rubble:best', JSON.stringify(Object.fromEntries(climbed.map(({ id }) => [id, 60]))));
  const element = document.createElement('double-rubble') as DoubleRubble;
  document.body.replaceChildren(element);
  await settle();
  wait(1);
  const picker = element.shadowRoot?.querySelector('.walls') as HTMLElement;
  return { element, picker, go: (label) => { (picker.querySelector(`[aria-label="${label}"]`) as HTMLElement).click(); } };
}

test('a wall opens once all those before it are climbed', async () => {
  const { element, picker, go } = await pickFrom([WALLS[0], WALLS[1], WALLS[5]]);
  go('Wall before');
  assert.ok(picker.textContent?.includes(`1. ${WALLS[0].name}`));
  for (let i = 0; i < 5; i++) {
    go('Next wall');
  }
  assert.ok(picker.textContent?.includes(`3. ${WALLS[2].name}`));
  assert.equal(picker.querySelector('[aria-label="Next wall"]')?.getAttribute('aria-disabled'), 'true');
  look(element).click('Play');
  wait(5);
  assert.equal(element.game.wall, WALLS[2]);
  win(element);
  look(element).click('Menu');
  await settle();
  assert.ok(picker.textContent?.includes(`4. ${WALLS[3].name}`));
  go('Next wall');
  assert.ok(picker.textContent?.includes(`4. ${WALLS[3].name}`));
});

test('a locked wall is not played, even if it was picked or saved before', async () => {
  const element = await play();
  element.game = new (element.game.constructor as typeof Game)(WALLS[4], () => 0.5);
  document.body.replaceChildren(); // which saves it
  assert.ok(localStorage.getItem('double-rubble:climb')?.includes(WALLS[4].id));
  localStorage.setItem('double-rubble:wall', JSON.stringify(WALLS[4].id));
  const again = document.createElement('double-rubble') as DoubleRubble;
  document.body.replaceChildren(again);
  await settle();
  wait(1);
  look(again).click('Play');
  wait(5);
  assert.equal(again.game.wall, WALLS[0]);
});

test('the last wall has no next', async () => {
  const { element, picker, go } = await pickFrom(WALLS.slice(0, -1));
  WALLS.forEach(() => { go('Next wall'); });
  assert.ok(picker.textContent?.includes('20. The Whole Mountain'));
  look(element).click('Play');
  wait(5);
  assert.equal(element.game.wall, WALLS[19]);
  win(element);
  assert.ok(look(element).text.includes('Play Again'));
  look(element).click('Menu');
  await settle();
  assert.ok(picker.textContent?.includes('Climbed in 0:0'));
});

test('Camp takes two presses', async () => {
  const element = await play();
  const { game } = element;
  game.climb(game.wall.holds[1]);
  wait(1);
  const camp = (): void => { press('c', 'KeyC'); };
  camp();
  assert.equal(game.counts.lost, 0);
  wait(4);
  camp();
  assert.equal(game.counts.lost, 0);
  wait(0.1);
  camp();
  assert.equal(game.counts.lost, 1);
});
