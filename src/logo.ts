import { seeded } from './random.ts';

type Spot = readonly [number, number];

/** A letter 80 tall, with y down. snow is where it lies: from, to and how high. */
interface Letter { width: number, outline: readonly Spot[], holes?: readonly (readonly Spot[])[], snow: readonly (readonly [number, number, number])[] }

const LETTERS: Readonly<Record<string, Letter>> = {
  D: {
    width: 60,
    outline: [[1, 3], [22, 1], [40, 0], [55, 14], [60, 38], [56, 63], [39, 80], [18, 78], [0, 80], [3, 52], [0, 30]],
    holes: [[[22, 21], [33, 20], [39, 31], [39, 50], [32, 60], [21, 59]]],
    snow: [[-1, 45, 1]]
  },
  O: {
    width: 61,
    outline: [[17, 1], [44, 0], [57, 13], [61, 40], [57, 65], [44, 80], [17, 79], [3, 66], [0, 38], [4, 15]],
    holes: [[[26, 20], [35, 20], [41, 30], [40, 53], [34, 61], [26, 60], [20, 51], [21, 29]]],
    snow: [[11, 50, 1]]
  },
  U: {
    width: 60,
    outline: [[0, 2], [21, 0], [19, 26], [21, 50], [27, 59], [35, 59], [40, 49], [38, 24], [40, 1], [60, 0], [58, 30], [60, 56], [46, 78], [30, 80], [14, 79], [1, 60], [3, 30]],
    snow: [[-2, 23, 1], [38, 62, 1]]
  },
  B: {
    width: 59,
    outline: [[1, 2], [20, 0], [42, 1], [55, 11], [56, 27], [48, 38], [59, 50], [58, 67], [44, 80], [22, 78], [0, 80], [3, 45], [0, 22]],
    holes: [[[21, 18], [33, 17], [37, 24], [33, 31], [21, 31]], [[21, 47], [34, 46], [39, 54], [35, 62], [21, 62]]],
    snow: [[-1, 46, 1]]
  },
  L: {
    width: 53,
    outline: [[1, 1], [21, 0], [19, 30], [21, 59], [38, 60], [52, 57], [53, 79], [27, 80], [0, 79], [3, 40]],
    snow: [[-1, 23, 1], [24, 54, 58]]
  },
  E: {
    width: 54,
    outline: [[1, 1], [28, 0], [53, 2], [51, 20], [21, 19], [21, 31], [45, 30], [47, 47], [21, 48], [21, 60], [53, 59], [54, 79], [25, 80], [0, 79], [3, 42]],
    snow: [[-1, 55, 1]]
  },
  R: {
    width: 61,
    outline: [[0, 2], [22, 0], [42, 1], [56, 13], [57, 32], [46, 45], [53, 60], [61, 78], [38, 80], [27, 53], [21, 53], [22, 79], [1, 80], [3, 40]],
    holes: [[[21, 19], [33, 18], [37, 26], [33, 34], [21, 35]]],
    snow: [[-1, 46, 1]]
  }
};

const GAP = 7;
const LINE = 98; // from the top of one word to the next
const FACET = 15; // about how big the flat parts of the stone are
const EDGE = '#1d2127';
const ROPE = 'M-12 22C4 26 8 44 30 41S66 34 97 40S140 20 166 27S206 60 231 55S268 26 296 34S336 58 368 54S398 40 402 66S384 100 398 112S418 132 408 150';
/** Where the rope is in front of the letters: from and to, each inside a letter or between two */
const IN_FRONT: readonly Spot[] = [[-14, 31], [64, 98], [132, 165], [200, 231], [264, 312]];

const path = (points: readonly Spot[]): string => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;

/** Snow with a flat top and drips along the bottom, between two points */
function snow (from: number, to: number, y: number, random: () => number): string {
  const drips = Math.max(2, Math.round((to - from) / 11));
  const wide = (to - from) / drips;
  let drawn = `M${from} ${y + 3}Q${from + 1} ${y - 6} ${from + 8} ${y - 6}Q${(from + to) / 2} ${y - 10} ${to - 8} ${y - 6}Q${to - 1} ${y - 6} ${to} ${y + 3}`;
  for (let i = drips; i > 0; i--) {
    const [right, left] = [from + wide * i, from + wide * (i - 1)];
    drawn += `C${right - 1} ${y + 7 + 9 * random()} ${left + 1} ${y + 7 + 9 * random()} ${left} ${y + 3}`;
  }
  return `<path fill="#fff" stroke="${EDGE}" stroke-width="3" paint-order="stroke" d="${drawn}Z"/>`;
}

/** One letter as a block of stone, in flat parts that each catch the light their own way */
function block (name: string, id: string, random: () => number): string {
  const { width, outline, holes = [], snow: lies } = LETTERS[name];
  const chip = (points: readonly Spot[]): Spot[] => points.map(([x, y]) => [x + 2.4 * (random() - 0.5), y + 2.4 * (random() - 0.5)]);
  const whole = [outline, ...holes].map((points) => path(chip(points))).join('');
  const corners = Array.from({ length: 8 }, (_, j) => Array.from({ length: 7 }, (_, i): Spot =>
    [FACET * (i - 0.7 + 0.8 * (random() - 0.5)), FACET * (j - 0.7 + 0.8 * (random() - 0.5))]));
  let facets = '';
  for (let j = 0; j < 7; j++) {
    for (let i = 0; i < 6 && FACET * (i - 1) < width; i++) {
      const [a, b, c, d] = [corners[j][i], corners[j][i + 1], corners[j + 1][i + 1], corners[j + 1][i]];
      for (const points of [[a, b, d], [b, c, d]]) {
        const light = 232 - 9 * j - 62 * random();
        const color = `rgb(${[light - 8, light, light + 8].map(Math.round).join(' ')})`;
        facets += `<path fill="${color}" stroke="${color}" stroke-width=".6" d="${path(points)}"/>`;
      }
    }
  }
  return `<clipPath id="${id}"><path clip-rule="evenodd" d="${whole}"/></clipPath>
<path fill="${EDGE}" fill-rule="evenodd" stroke="${EDGE}" stroke-width="8" stroke-linejoin="round" d="${whole}"/>
<g clip-path="url(#${id})">${facets}</g>${lies.map(([from, to, y]) => snow(from, to, y, random)).join('')}`;
}

function build (): string {
  const random = seeded(12);
  const words = ['DOUBLE', 'RUBBLE'].map((word, line) => {
    let x = 0;
    return [...word].map((name, i) => {
      const drawn = `<g transform="translate(${x} ${line * LINE})">${block(name, `letter-${line}-${i}`, random)}</g>`;
      x += LETTERS[name].width + GAP;
      return drawn;
    }).join('');
  });
  const rope = `<g fill="none" stroke-linecap="round"><path stroke="${EDGE}" stroke-width="11" d="${ROPE}"/><path stroke="#ffd23f" stroke-width="6" d="${ROPE}"/><path stroke="#c98f1c" stroke-width="6" stroke-linecap="butt" stroke-dasharray="1.6 5" d="${ROPE}"/></g>`;
  const front = IN_FRONT.map(([from, to]) => `M${from} -10H${to}V95H${from}Z`).join('');
  return `<svg viewBox="-20 -14 440 200" aria-hidden="true">${words[1]}${rope}${words[0]}
<clipPath id="rope-front"><path d="${front}"/></clipPath><g clip-path="url(#rope-front)">${rope}</g></svg>`;
}

/** The name of the game in letters of broken stone, with snow on them and the rope through the holes */
export const logo = build();
