import { CHEST, drawFigure, type Look } from './figure.ts';
import { LOOKS } from './looks.ts';
import type { Wall } from './wall.ts';

export type Pair = readonly [Look, Look];

const SIZE = 168; // pixels, enough for a portrait to stay sharp on a big screen
const SHOWS = 0.72; // meters across

/** The two kept from last time, or the first two if that makes no sense */
export function readPair (kept: unknown): Pair {
  const [first, second] = (Array.isArray(kept) ? kept : []).map((id) => LOOKS.find((look) => look.id === id));
  return first === undefined || second === undefined || first === second ? [LOOKS[0], LOOKS[1]] : [first, second];
}

/** With someone new, whoever was picked longest ago makes room. There are always two. */
export const pickLook = (pair: Pair, look: Look): Pair => pair.includes(look) ? pair : [pair[1], look];

function portrait (look: Look): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d') as CanvasRenderingContext2D;
  const scale = SIZE / SHOWS;
  context.setTransform(scale, 0, 0, -scale, SIZE / 2, SIZE / 2 + (CHEST + look.neck - 0.04) * scale);
  const limb = (x: number, y: number): { x: number, y: number, bendX: number, bendY: number } => ({ x, y, bendX: Math.sign(x), bendY: 0 });
  drawFigure(context, { x: 0, y: 0, lean: 0, facing: 1, hands: [limb(-0.25, -0.3), limb(0.25, -0.3)], feet: [limb(-0.15, -0.75), limb(0.15, -0.75)] }, look);
  return canvas;
}

/** A row of portraits to pick two climbers from */
export function climberPicker (pair: Pair, onPick: (pair: Pair) => void): HTMLElement {
  const row = document.createElement('div');
  row.className = 'choices climbers';
  row.role = 'group';
  row.ariaLabel = 'Pick two climbers';
  const buttons = LOOKS.map((look) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', look.label);
    button.append(portrait(look));
    button.addEventListener('click', () => {
      pair = pickLook(pair, look);
      show();
      onPick(pair);
    });
    return button;
  });
  const show = (): void => { buttons.forEach((button, i) => { button.setAttribute('aria-pressed', String(pair.includes(LOOKS[i]))); }); };
  show();
  const title = document.createElement('p');
  title.textContent = 'Pick two climbers';
  row.append(title, ...buttons);
  return row;
}

/** The wall to climb next, with a button to either side for the one before and after. note is for what goes with a name, such as a time. */
export function wallPicker (walls: readonly Wall[], chosen: Wall, note: (wall: Wall) => string, onPick: (wall: Wall) => void): { element: HTMLElement, show: (wall: Wall) => void } {
  const row = document.createElement('div');
  row.className = 'walls';
  row.role = 'group';
  row.ariaLabel = 'Pick a wall';
  const text = document.createElement('p');
  text.setAttribute('aria-live', 'polite');
  const button = (label: string, sign: string, by: number): HTMLButtonElement => {
    const made = document.createElement('button');
    made.type = 'button';
    made.textContent = sign;
    made.setAttribute('aria-label', label);
    made.addEventListener('click', () => {
      const next = walls[(walls.indexOf(chosen) + by + walls.length) % walls.length];
      show(next);
      onPick(next);
    });
    return made;
  };
  const show = (wall: Wall): void => {
    chosen = wall;
    const [name, more] = [document.createElement('b'), document.createElement('small')];
    name.textContent = `${walls.indexOf(wall) + 1}. ${wall.name}`;
    more.textContent = note(wall);
    text.replaceChildren(name, more);
  };
  show(chosen);
  row.append(button('Wall before', '‹', -1), text, button('Next wall', '›', 1));
  return { element: row, show };
}
