import { CHEST, drawFigure, type Look } from './figure.ts';
import { LOOKS } from './looks.ts';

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
