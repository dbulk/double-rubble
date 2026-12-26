import assert from 'node:assert/strict';
import { test } from 'node:test';
import { look, press, wait } from './browser.ts';
import type { Game } from '../src/game.ts';

await import('../src/main.ts'); // once there's a browser for it

type DoubleRubble = HTMLElement & { game: Game, state: string };

function play (): DoubleRubble {
  const element = document.createElement('double-rubble') as DoubleRubble;
  document.body.replaceChildren(element);
  wait(1);
  look(element).click('Play');
  return element;
}

test('keys pick a hold, climb to it and swap', () => {
  const { game } = play();
  const [start] = game.wall.holds;
  press('ArrowUp');
  assert.equal(game.climber, start);
  press(' ', 'Space');
  assert.ok(game.climber.y > start.y);
  press('x', 'KeyX');
  assert.equal(game.active, 1);
  assert.equal(game.climber, start);
});

test('nothing moves while it is paused', () => {
  const element = play();
  press('Escape');
  assert.equal(element.state, 'paused');
  press('x', 'KeyX');
  assert.equal(element.game.active, 0);
});
