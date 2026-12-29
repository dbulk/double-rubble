import { DARK, EDGE, dot, shape, stroke, type Look } from './figure.ts';

type Context = CanvasRenderingContext2D;

const round = (context: Context, skin: string): void => { shape(context, skin, () => { context.arc(0, 0, 0.15, 0, 2 * Math.PI); }); };

function eye (context: Context): void {
  dot(context, { x: 0.075, y: 0 }, 0.03, '#fff');
  dot(context, { x: 0.083, y: 0 }, 0.018, DARK);
}

function smile (context: Context, color = DARK): void {
  context.strokeStyle = color;
  context.lineWidth = 0.022;
  context.beginPath();
  context.moveTo(0.03, -0.075);
  context.quadraticCurveTo(0.075, -0.115, 0.115, -0.065);
  context.stroke();
}

/** Long in the face, with a wide grin, and a striped sun hat with a flap down the neck */
function lankyHead (context: Context): void {
  const [cloth, stripe] = ['#f3ead2', '#c8553d'];
  const flap = (): void => {
    context.moveTo(-0.02, 0.08);
    context.lineTo(-0.13, 0.08);
    context.quadraticCurveTo(-0.17, -0.06, -0.2, -0.15);
    context.lineTo(-0.06, -0.13);
    context.closePath();
  };
  const crown = (): void => {
    context.moveTo(-0.14, 0.05);
    context.quadraticCurveTo(-0.15, 0.24, 0, 0.24);
    context.quadraticCurveTo(0.13, 0.24, 0.13, 0.06);
    context.closePath();
  };
  shape(context, cloth, flap);
  shape(context, '#f0c8a0', () => {
    context.ellipse(0.01, -0.03, 0.105, 0.165, 0, 0, 2 * Math.PI);
    context.moveTo(0.09, 0.02); // the nose
    context.lineTo(0.17, -0.05);
    context.lineTo(0.09, -0.07);
  });
  shape(context, cloth, flap, 0);
  shape(context, '#6b4a2f', () => { // hair that gets out from under it
    context.moveTo(-0.09, 0.07);
    context.lineTo(-0.075, -0.06);
    context.lineTo(-0.045, 0);
    context.lineTo(-0.015, -0.02);
    context.lineTo(0.01, 0.07);
  }, 0);
  shape(context, cloth, crown);
  for (const x of [-0.085, 0, 0.08]) {
    stroke(context, [{ x, y: 0.075 }, { x: x * 0.7, y: 0.21 }], 0.035, stripe);
  }
  stroke(context, [{ x: 0.0, y: 0.06 }, { x: 0.22, y: 0.035 }], 0.075, DARK);
  stroke(context, [{ x: -0.13, y: 0.065 }, { x: 0.21, y: 0.037 }], 0.035, cloth);
  dot(context, { x: 0.065, y: -0.02 }, 0.018, DARK);
  shape(context, '#fff', () => {
    context.moveTo(0.02, -0.095);
    context.quadraticCurveTo(0.07, -0.095, 0.105, -0.08);
    context.quadraticCurveTo(0.075, -0.155, 0.02, -0.095);
  }, 0.018);
}

/** Round, in a wool hat, goggles and a scarf */
function stockyHead (context: Context): void {
  const [wool, band, scarf] = ['#2f7d6b', '#f4e6c1', '#f2b632'];
  const tail = [{ x: -0.08, y: -0.15 }, { x: -0.2, y: -0.17 }, { x: -0.3, y: -0.12 }];
  stroke(context, tail, 0.08 + EDGE, DARK);
  shape(context, '#8a5635', () => { context.arc(0, 0, 0.15, 0, 2 * Math.PI); });
  stroke(context, tail, 0.08, scarf);
  dot(context, { x: 0, y: 0.25 }, 0.055 + EDGE / 2, DARK);
  shape(context, wool, () => {
    context.moveTo(-0.16, 0.05);
    context.quadraticCurveTo(-0.15, 0.23, 0, 0.23);
    context.quadraticCurveTo(0.15, 0.23, 0.16, 0.05);
    context.closePath();
  });
  dot(context, { x: 0, y: 0.25 }, 0.055, band);
  stroke(context, [{ x: -0.13, y: 0.065 }, { x: 0.13, y: 0.065 }], 0.06, band);
  stroke(context, [{ x: -0.14, y: -0.005 }, { x: 0.05, y: -0.005 }], 0.03, DARK);
  stroke(context, [{ x: 0.06, y: -0.005 }, { x: 0.12, y: -0.005 }], 0.1, DARK);
  stroke(context, [{ x: 0.065, y: -0.005 }, { x: 0.115, y: -0.005 }], 0.055, '#8fd3e8');
  stroke(context, [{ x: 0.055, y: -0.085 }, { x: 0.1, y: -0.08 }], 0.02, DARK);
  stroke(context, [{ x: -0.09, y: -0.14 }, { x: 0.08, y: -0.14 }], 0.085, scarf);
}

/** The dome of a helmet, down to a rim above the eyes */
function helmet (context: Context, color: string): void {
  shape(context, color, () => {
    context.moveTo(-0.18, 0.06);
    context.quadraticCurveTo(-0.17, 0.25, 0, 0.25);
    context.quadraticCurveTo(0.17, 0.25, 0.18, 0.06);
    context.closePath();
  });
}

/** A helmet with a headlamp, and a short red beard */
function lampHead (context: Context): void {
  round(context, '#f3c9a5');
  shape(context, '#b5532a', () => {
    context.moveTo(-0.1, 0.03);
    context.lineTo(-0.05, -0.05);
    context.quadraticCurveTo(0.03, -0.06, 0.135, -0.045);
    context.quadraticCurveTo(0.13, -0.18, 0.01, -0.18);
    context.quadraticCurveTo(-0.12, -0.16, -0.1, 0.03);
  }, 0.03);
  smile(context, '#fff');
  eye(context);
  helmet(context, '#f08a24');
  stroke(context, [{ x: -0.16, y: 0.11 }, { x: 0.16, y: 0.11 }], 0.03, DARK);
  dot(context, { x: 0.16, y: 0.12 }, 0.055, DARK);
  dot(context, { x: 0.165, y: 0.12 }, 0.033, '#fff6c2');
}

/** A hat with flaps over the ears, and hair in the eyes */
function flapsHead (context: Context): void {
  const [hat, fleece] = ['#7b4b32', '#efe3cb'];
  round(context, '#e0b088');
  shape(context, '#33241d', () => {
    context.moveTo(-0.06, 0.07);
    context.lineTo(0.02, 0.015);
    context.lineTo(0.05, 0.045);
    context.lineTo(0.12, 0.03);
    context.lineTo(0.13, 0.08);
  }, 0);
  smile(context);
  eye(context);
  shape(context, hat, () => {
    context.moveTo(-0.17, 0.06);
    context.quadraticCurveTo(-0.16, 0.23, 0, 0.23);
    context.quadraticCurveTo(0.15, 0.23, 0.16, 0.06);
    context.closePath();
  });
  shape(context, hat, () => { context.ellipse(-0.09, -0.03, 0.055, 0.11, 0, 0, 2 * Math.PI); }, 0.04);
  stroke(context, [{ x: -0.13, y: 0.09 }, { x: 0.14, y: 0.09 }], 0.075, fleece);
}

/** A ponytail out of the back of a helmet */
function ponytailHead (context: Context): void {
  const hair = '#3a2a22';
  const tail = [{ x: -0.14, y: 0.02 }, { x: -0.25, y: -0.02 }, { x: -0.29, y: -0.16 }];
  stroke(context, tail, 0.09 + EDGE, DARK);
  stroke(context, tail, 0.09, hair);
  round(context, '#7a4a2c');
  stroke(context, [{ x: -0.1, y: 0.03 }, { x: -0.1, y: -0.02 }], 0.07, hair);
  smile(context, '#fff');
  eye(context);
  helmet(context, '#fbfbf8');
  stroke(context, [{ x: -0.09, y: 0.14 }, { x: 0.07, y: 0.15 }], 0.035, '#2a8f8f');
}

/** Cropped silver hair, a headband and sunglasses */
function shadesHead (context: Context): void {
  const [hair, band] = ['#c9ccd1', '#e0475b'];
  round(context, '#c98e62');
  shape(context, hair, () => {
    context.moveTo(0.14, 0.07);
    context.lineTo(0.13, 0.15);
    context.lineTo(0.06, 0.16);
    context.lineTo(0.02, 0.21);
    context.lineTo(-0.05, 0.18);
    context.lineTo(-0.12, 0.17);
    context.lineTo(-0.14, 0.1);
    context.lineTo(-0.18, 0.05);
    context.lineTo(-0.14, -0.07);
    context.lineTo(-0.09, -0.03);
    context.lineTo(-0.08, 0.07);
    context.closePath();
  }, 0.04);
  stroke(context, [{ x: -0.14, y: 0.07 }, { x: 0.13, y: 0.09 }], 0.055, band);
  stroke(context, [{ x: -0.09, y: 0.01 }, { x: 0.1, y: 0 }], 0.022, DARK);
  dot(context, { x: 0.085, y: -0.005 }, 0.052, DARK);
  dot(context, { x: 0.095, y: 0.01 }, 0.014, '#fff');
  smile(context);
}

/** Who there is to choose from. Their jackets are far apart in color, to tell any two apart at a glance. */
export const LOOKS: readonly Look[] = [
  {
    id: 'bobble', label: 'Bobble hat and goggles', head: stockyHead,
    jacket: '#e8542f', trim: '#a5331a', trousers: '#8a5a3a', boots: '#5a3a28', mitts: '#f2b632', pack: '#7d8f3c',
    body: 0.33, limb: 0.135, neck: 0.25
  },
  {
    id: 'sunhat', label: 'Striped sun hat', head: lankyHead,
    jacket: '#2f9be8', trim: '#1b629a', trousers: '#4a76a8', boots: '#efe6d0', mitts: '#e9dcc0', pack: '#c29a5b',
    body: 0.25, limb: 0.105, neck: 0.31
  },
  {
    id: 'lamp', label: 'Orange helmet with a headlamp', head: lampHead,
    jacket: '#9a66e0', trim: '#653aa3', trousers: '#3d4470', boots: '#5b4632', mitts: '#f08a24', pack: '#3fa7a0',
    body: 0.32, limb: 0.125, neck: 0.27
  },
  {
    id: 'flaps', label: 'Hat with ear flaps', head: flapsHead,
    jacket: '#4fa651', trim: '#2c6e35', trousers: '#6d6250', boots: '#3f3029', mitts: '#c8553d', pack: '#b5793f',
    body: 0.26, limb: 0.11, neck: 0.27
  },
  {
    id: 'helmet', label: 'White helmet', head: ponytailHead,
    jacket: '#ec6aa8', trim: '#a83671', trousers: '#2b4a7f', boots: '#dfe6ee', mitts: '#fbfbf8', pack: '#f2b632',
    body: 0.28, limb: 0.115, neck: 0.27
  },
  {
    id: 'shades', label: 'Headband and sunglasses', head: shadesHead,
    jacket: '#f2ead8', trim: '#2a8f8f', trousers: '#2a8f8f', boots: '#e0475b', mitts: '#e0475b', pack: '#5d6fb0',
    body: 0.25, limb: 0.115, neck: 0.26
  }
];
