import { el } from '@dbulk/game-shell';

const EDGE = '#23282d';
const RINGS = [41, 32, 23]; // radius of each turn of the rope, from outside in

const ring = (r: number): string => `<g fill="none"><circle r="${r}" stroke="${EDGE}" stroke-width="13"/>
<circle r="${r}" stroke="#ffd23f" stroke-width="8"/><circle r="${r}" stroke="#c98f1c" stroke-width="8" stroke-dasharray="2 5"/></g>`;
const arrow = (name: string, turn: number): string =>
  `<path class="${name}" transform="rotate(${turn})" d="M-4-11h8v10h7L0 12-11-1h7z" fill="#fff" stroke="${EDGE}" stroke-width="4" stroke-linejoin="round" paint-order="stroke"/>`;

/** The rope button: a coil of rope, with an arrow for each thing it does now, a word for it and its key */
export function makeCoil (): HTMLButtonElement {
  const button = el('button', { type: 'button', className: 'rope' });
  button.innerHTML = `<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="46" fill="${EDGE}"/>
<g class="turns">${RINGS.map(ring).join('')}</g><circle r="19" fill="${EDGE}"/>${arrow('down', 0)}${arrow('up', 180)}</svg><kbd>R</kbd><span></span>`;
  return button;
}
