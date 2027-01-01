import { CylinderGeometry } from 'three';
import { TILE, vendingMachine } from './Buildings';
import type { Kit } from './Kit';
import type { BuildMaterial } from './materials';
import { upright, UPRIGHT, wide } from './signs';
import { leafy } from './greenery';
import * as things from './streetThings';
import { bars, blade, chochin, cooler, creeper, curtain, easel, gutterRun, pipe, pots } from './streetThings';
import { FRAME, roof, ROOFS, WALLS } from './TownBuildings';
import { pane } from './backs';

/**
 * Buildings that stand shoulder to shoulder right on the street: shops with rooms above, narrow
 * blocks with a business on every floor, and the old dark timber houses of the mountain towns.
 * Plot frame as ever: ground at y = 0, front facing +z. The front wall is FRONT out from the middle.
 */

const FRONT = 4.3, STEEL = '#7f8683', pick = <T,>(list: readonly T[], n: number) => list[((n % list.length) + list.length) % list.length];
/** Signs that say what a kind of shop is: over the door, and out over the street. */
const SHOPS: { over: number; side: number; front: Front }[] = [
  { over: 1, side: 27, front: 'greens' }, { over: 0, side: 3, front: 'timber' }, { over: 2, side: 15, front: 'glass' }, { over: 4, side: 2, front: 'eatery' }, { over: 6, side: 26, front: 'shut' }, { over: 12, side: 11, front: 'bottles' },
  { over: 7, side: 3, front: 'cafe' }, { over: 26, side: 13, front: 'barber' }, { over: 13, side: 25, front: 'fish' }, { over: 17, side: 1, front: 'eatery' }, { over: 9, side: 31, front: 'glass' }, { over: 19, side: 30, front: 'timber' },
];
type Front = 'greens' | 'timber' | 'glass' | 'eatery' | 'shut' | 'bottles' | 'cafe' | 'barber' | 'fish' | 'lobby';

/** Paving from the back of the plot out to the edge of the road, with a covered gutter. */
function apron(kit: Kit, w: number, seed: number, wood = false) {
  kit.lay('concrete', pick(['#a9a59b', '#b1aca1', '#a19e96'], seed), w + 0.42, 11.6, 0, 0.25);
  gutterRun(kit, w + 0.35, FRONT + 1.45, wood, seed);
}

/** A blank side wall, for when there's no neighbour: a window, a tap, last summer's posters. */
function flank(kit: Kit, w: number, z: number, h: number, n: number) {
  for (const s of [-1, 1]) kit.at(s * (w / 2 + 0.005), 0, z, (s * Math.PI) / 2, () => {
    pane(kit, 1.1, 0.8, -1.8 * s, 1.8, 0, { frame: STEEL }); if (h > 5) pane(kit, 1.5, 1, 0.6 * s, 4.6, 0, { frame: STEEL });
    pipe(kit, 2.6 * s, 0.05, h - 0.4, '#8c9190'); kit.fine(() => { for (let i = 0; i < 3; i++) things.poster(kit, n + i * 3, 0.46, 0.58, 0.2 * s + i * 0.52 * s, 1.5 + (i % 2) * 0.08, 0.02); kit.box('plain', '#c9c6ba', 0.32, 0.46, 0.16, -0.5 * s, 1.5, 0.08); }); if (n % 2) cooler(kit, -2.6 * s, 0.05, 0);
    if (n % 3 === 0) things.creeper(kit, 1.6 * s, 0.15, Math.min(4, h - 0.5), n);
  });
}
/** What keeps a tall plastered wall from being a blank sheet: a line at every floor, joints, a dark foot, and windows with hoods up the ends. */
function storeys(kit: Kit, w: number, d: number, z: number, h: number, base: number, fl: number) {
  const line = '#a39c8d';
  for (const s of [-1, 1]) {
    for (let y = base; y < h - 0.5; y += fl) kit.box('concrete', line, 0.09, 0.14, d + 0.1, s * (w / 2 + 0.02), y, z); kit.box('concrete', '#8f897c', 0.08, 0.55, d + 0.06, s * (w / 2 + 0.02), 0.3, z);
    for (const u of [-0.17, 0.17]) kit.box('plain', line, 0.02, h - 0.4, 0.05, s * (w / 2 + 0.003), h / 2 + 0.2, z + u * d);
    for (let y = base + 1.4; y < h - 0.6; y += fl) kit.at(s * (w / 2 + 0.005), 0, z, (s * Math.PI) / 2, () => { pane(kit, 1.15, 1, s * d * 0.32, y, 0, { frame: STEEL }); kit.box('metal', '#8b918e', 1.4, 0.04, 0.3, s * d * 0.32, y + 0.62, 0.14, { rx: 0.18 }); kit.box('concrete', line, 1.4, 0.07, 0.14, s * d * 0.32, y - 0.57, 0.05); kit.fine(() => { kit.box('metal', '#b9beba', 0.26, 0.26, 0.16, -s * d * 0.05, y + 0.3, 0.08); cooler(kit, -s * d * 0.34, y - 0.7, 0); }); });
  }
  const r = z - d / 2; for (let y = base; y < h - 0.5; y += fl) kit.box('concrete', line, w + 0.1, 0.14, 0.09, 0, y, r - 0.02); kit.box('concrete', '#8f897c', w + 0.06, 0.55, 0.08, 0, 0.3, r - 0.02); for (const u of [-0.25, 0, 0.25]) kit.box('plain', line, 0.05, h - 0.4, 0.02, u * w, h / 2 + 0.2, r - 0.003);
}

/** Everything at street level, between two party walls. */
function shopFront(kit: Kit, front: Front, w: number, n: number, f = FRONT) {
  const steel = '#8b8f8c', wood = pick(['#6b4a33', '#4f3a2c', '#7a5a41'], n);
  if (front === 'shut') {
    kit.box('corrugated', pick(['#a9b0aa', '#8fa3a6', '#b0a891'], n), w - 1.9, 2.4, 0.05, -0.55, 1.35, f + 0.03); kit.box('metal', STEEL, w - 1.7, 0.26, 0.26, -0.55, 2.68, f + 0.08);
    pane(kit, 0.95, 2.1, w / 2 - 0.85, 1.2, f, { n: 1, frame: steel });
    vendingMachine(kit, -w / 2 + 1.1, f + 0.45, pick(['#c8372d', '#eef0ee', '#2f5f9a'], n)); things.moped(kit, 0.9, f + 0.85, 0.12, pick(['#3f6f5f', '#a93a2e', '#e4e0d2'], n));
    return;
  }
  if (front === 'timber' || front === 'eatery') {
    // Sliding lattice doors, a curtain over them, and a wainscot
    pane(kit, 1.9, 2.05, w / 4 - 0.1, 1.18, f, { n: 2, frame: wood, paper: true }); bars(kit, 1.8, 1.9, w / 4 - 0.1, 1.2, f + 0.09, 0.2, wood);
    pane(kit, w / 2 - 0.7, 1.15, -w / 4 + 0.05, 1.68, f, { n: 3, frame: wood, paper: true }); bars(kit, w / 2 - 0.7, 1.15, -w / 4 + 0.05, 1.68, f + 0.09, 0.13, wood);
    kit.box('planks', wood, w / 2 - 0.4, 0.98, 0.1, -w / 4 + 0.05, 0.6, f + 0.03);
    curtain(kit, front === 'timber' ? 6 : pick([4, 0, 5], n), 1.75, w / 4 - 0.1, 2.08, f + 0.3);
    if (front === 'eatery') { chochin(kit, w / 2 - 0.35, 1.75, f + 0.42, 0.24); chochin(kit, -0.22, 2.05, f + 0.36, 0.17); easel(kit, n, -0.35, f + 0.75, 0.25); things.stool(kit, -w / 2 + 0.7, f + 0.6); things.stool(kit, -w / 2 + 1.25, f + 0.7, '#a8382a'); things.crateStack(kit, -w / 2 + 1.95, f + 0.4, 3); }
    else { pots(kit, -w / 2 + 0.5, f + 0.38, 5, n); easel(kit, n + 1, 0.1, f + 0.7, -0.2); }
    kit.lamp(0, 2, f + 0.9, 0.7);
    return;
  }
  const cols = front === 'cafe' ? wood : steel;
  if (front === 'cafe') kit.box('planks', wood, w - 0.2, 2.7, 0.08, 0, 1.5, f + 0.02);
  if (front === 'greens' || front === 'fish') {
    // Open to the street, goods spilling out
    kit.box('glass', '#5d7f8c', w - 0.7, 2.3, 0.04, 0, 1.4, f - 0.06); for (const x of [-w / 2 + 0.35, 0, w / 2 - 0.35]) kit.box('timber', wood, 0.12, 2.5, 0.12, x, 1.35, f + 0.02);
    things.display(kit, w * 0.48, -w / 5, f + 0.5, n, front === 'fish'); things.crateStack(kit, w / 2 - 0.7, f + 0.45, 4, front === 'fish' ? '#e4e8e6' : '#5f8a4c'); things.crateStack(kit, w / 2 - 1.25, f + 0.55, 2, '#c9a45e');
    things.banner(kit, front === 'fish' ? 25 : 26, w / 2 - 0.2, f + 1.05, 0.2);
    for (const x of [-1.6, 0.3]) { kit.cyl('plain', '#26292b', 0.012, 0.012, 0.4, x, 2.55, f + 0.55, { seg: 4 }); kit.cyl('glow', '#ffe9bd', 0.05, 0.14, 0.14, x, 2.32, f + 0.55, { seg: 8 }); }
  } else {
    pane(kit, w - 2.9, front === 'cafe' ? 1.4 : 1.95, -0.95, front === 'cafe' ? 1.65 : 1.35, f + 0.04, { n: front === 'cafe' ? 2 : 3, frame: cols }); pane(kit, 1.25, 2.15, w / 2 - 1.05, 1.25, f + 0.04, { n: 1, frame: cols });
  }
  if (front === 'glass') { easel(kit, n, w / 2 - 0.35, f + 0.8, -0.3); things.pushbike(kit, -1, f + 0.55, 0.06, pick(['#7d8c94', '#8c3b34', '#3e6f7e'], n)); }
  if (front === 'bottles') { for (let i = 0; i < 3; i++) things.crateStack(kit, -w / 2 + 0.75 + i * 0.5, f + 0.42, 4 - i, pick(['#d8b23c', '#b8432f', '#3f6f5a'], i + n)); things.sugidama(kit, w / 4, 2.1, f + 0.75); vendingMachine(kit, w / 2 - 2.6, f + 0.42, '#c8372d'); }
  if (front === 'cafe') { pots(kit, -w / 2 + 0.45, f + 0.4, 6, n + 2); easel(kit, 4, w / 2 - 0.25, f + 0.75, -0.25); creeper(kit, -w / 2 + 0.2, f + 0.14, 3.6, n + 1); }
  if (front === 'barber') { things.barber(kit, w / 2 - 0.22, 1.7, f + 0.24); pots(kit, -w / 2 + 0.6, f + 0.35, 4, n); things.pushbike(kit, -0.2, f + 0.6, -0.05, '#a93a2e'); }
  if (front === 'lobby') { blade(kit, n + 5, -w / 2 + 0.25, 1.5, f - 0.05, 1.5, 0.38); pots(kit, 0.2, f + 0.3, 3, n); things.pushbike(kit, -1.4, f + 0.55, 0.1, '#4d6a78'); }
  kit.lamp(0, 2, f + 0.95, 0.75);
}

const awningOf = ['#b5503c', '#2f6a58', '#33557f', '#b98a3c', '#7a3a34', '#35616b'];

/** A shop with a family over it. Two or three floors, tiled roof or flat. */
export function machiya(kit: Kit, n: number) {
  const w = 7.3, d = 9, z = FRONT - d / 2, h = 2.95, tall = n % 3 === 2, up = tall ? 5.3 : 2.75, shop = SHOPS[n % 12], wall = pick(WALLS, n * 3), upper = pick(['#d8bd8c', '#8fa9a6', '#e6d9b8', '#b98a68', '#c9c0a8', '#7f9c93'], n * 5), clad: BuildMaterial = pick(['plaster', 'corrugated', 'block', 'planks'] as const, n);
  apron(kit, w, n);
  kit.box('plaster', wall, w, h, d, 0, 0.1 + h / 2, z, { solid: true });
  kit.box(clad, clad === 'planks' ? '#5e4533' : upper, w - 0.06, up, d - 0.5, 0, h + 0.1 + up / 2, z - 0.2, { solid: true });
  for (const s of [-1, 1]) kit.box('concrete', '#a49f93', 0.2, h + up, 0.24, s * (w / 2 - 0.05), (h + up) / 2 + 0.1, FRONT - 0.02);
  shopFront(kit, shop.front, w, n);
  // Over the door
  const f = FRONT - 0.45, sy = h + 0.42;
  kit.box('plain', '#3b3d3c', w - 0.5, 0.86, 0.16, 0, sy, FRONT + 0.02); wide(kit, shop.over, w - 0.7, 0.72, 0, sy, FRONT + 0.11, { lit: n % 2 === 0 });
  for (const x of [-1.9, 0, 1.9]) { kit.box('metal', '#33383a', 0.03, 0.03, 0.45, x, sy + 0.62, FRONT + 0.3); kit.cyl('glow', '#ffe3ae', 0.04, 0.09, 0.1, x, sy + 0.56, FRONT + 0.52, { seg: 7 }); }
  if (shop.front !== 'timber') things.awning(kit, w - 0.5, 0, h - 0.06, FRONT + 0.04, 0.95, pick(awningOf, n), n % 2 === 1);
  else { kit.box('tiles', pick(ROOFS, n), w + 0.1, 0.1, 1.15, 0, h - 0.1, FRONT + 0.42, { rx: 0.34 }); kit.box('timber', FRAME, w, 0.06, 0.06, 0, h - 0.36, FRONT + 0.9); }
  blade(kit, shop.side, -w / 2 + 0.32, h + 1.75, f, 2.1);
  for (let k = 0; k < (tall ? 2 : 1); k++) {
    const y = h + 1.85 + k * 2.6;
    for (const x of [-1.35, 1.75]) { pane(kit, 2.15, 1.2, x, y, f, { n: 2, frame: '#7f8481' }); kit.box('metal', '#6d7370', 2.3, 0.04, 0.05, x, y - 0.25, f + 0.42); for (let i = 0; i <= 6; i++) kit.box('metal', '#6d7370', 0.025, 0.4, 0.025, x - 1.13 + i * 0.377, y - 0.46, f + 0.42); kit.box('concrete', '#a49f93', 2.4, 0.07, 0.5, x, y - 0.68, f + 0.22); }
    if ((n + k) % 2) for (let i = 0; i < 4; i++) kit.box('plain', pick(['#f2efe6', '#8fb0c8', '#d79a88', '#e8cf86'], i + n), 0.42, 0.62, 0.02, 0.98 + i * 0.5, y + 0.28, f + 0.5); else pots(kit, -2.2, 0, 0, n);
    cooler(kit, 0.22, y - 0.62, f, 0);
  }
  things.bamboo(kit, 1.2, n % 4 === 1 ? 0.9 : 0, w / 2 - 1.05, h - 0.4, FRONT + 0.5);
  pipe(kit, w / 2 - 0.12, FRONT + 0.16, h + up, pick(['#7a6a58', '#8c9190', '#5d6a68'], n)); kit.box('plain', '#c9c6ba', 0.3, 0.42, 0.14, w / 2 - 0.42, h + 0.95, f + 0.1);
  back(kit, w, d, z, h + up, n, tall ? 3 : 2); flank(kit, w, z, h + up, n);
  const top = h + up + 0.1;
  if (tall || n % 4 === 1) { kit.box('concrete', '#a7a194', w + 0.1, 0.5, d - 0.4, 0, top + 0.15, z - 0.2); rooftop(kit, w, z, top + 0.4, n); } else kit.at(0, 0, z - 0.2, 0, () => roof(kit, w - 0.1, d - 0.5, top, 1.6, pick(ROOFS, n), upper, { over: 0.32, ends: clad }));
}

function back(kit: Kit, w: number, d: number, z: number, h: number, n: number, floors: number) {
  const r = z - d / 2 + 0.02;
  pane(kit, 1, 2, -w / 4, 1.2, r, { ry: Math.PI, n: 1, frame: STEEL }); cooler(kit, w / 4, 0.1, r, Math.PI); pipe(kit, w / 2 - 0.3, r - 0.08, h);
  for (let k = 1; k < floors; k++) for (const x of [-w / 4, w / 4]) { pane(kit, 1.4, 0.9, x, 1.9 + k * 2.65, r + 0.02, { ry: Math.PI, frame: STEEL }); if ((k + n) % 2) cooler(kit, x + (x > 0 ? -1.4 : 1.4), 0.9 + k * 2.65, r, Math.PI); }
}
function rooftop(kit: Kit, w: number, z: number, y: number, n: number) {
  if (n % 2) kit.cyl('metal', '#c2c7c3', 0.7, 0.7, 1.2, w / 4, y + 0.9, z - 1.4, { seg: 12 }); else { kit.box('concrete', '#b1ab9d', 2, 1.9, 2, -w / 4, y + 0.9, z - 1.6); }
  kit.cyl('metal', '#9aa0a2', 0.025, 0.025, 2.6, -w / 3, y + 1.3, z + 1, { seg: 5 }); for (let i = 0; i < 5; i++) kit.box('metal', '#9aa0a2', 0.8 - i * 0.08, 0.02, 0.02, -w / 3, y + 2.4, z + 0.6 + i * 0.2);
  for (const s of [-1, 1]) kit.box('metal', '#8f9693', 0.03, 0.9, 7, s * (w / 2 - 0.2), y + 0.4, z, {});
  if (n % 3 === 0) for (let i = 0; i < 4; i++) kit.box('plain', pick(['#f2efe6', '#8fb0c8', '#d79a88'], i), 0.5, 0.75, 0.02, -1.4 + i * 0.7, y + 1.1, z + 2.4);
}

/** A narrow block, one room wide: something to eat downstairs, and a sign for every floor. */
export function zakkyo(kit: Kit, n: number) {
  const w = 6.7, d = 8.6, z = FRONT - d / 2, floors = 3 + (n % 3), fl = 2.85, h = 3 + (floors - 1) * fl, face: BuildMaterial = pick(['block', 'plaster', 'plaster'] as const, n), color = pick(['#d9c3a0', '#a86f55', '#e2dccb', '#9fb0a4', '#c98f6c', '#7f96a3', '#e6cf9c', '#8f5f50'], n * 3), shop = SHOPS[(n * 5 + 3) % 12];
  apron(kit, w, n + 2);
  kit.box('plaster', pick(WALLS, n), w, 3, d, 0, 1.55, z, { solid: true });
  kit.box(face, color, w, h - 3, d, 0, 3.05 + (h - 3) / 2, z, { solid: true });
  shopFront(kit, n % 3 === 1 ? 'lobby' : shop.front === 'barber' ? 'eatery' : shop.front, w, n);
  // Where it can be read from the road: on the front of the balcony if there is one, or out as far as the awning under it
  const hung = n % 3 === 2, out = hung ? 1.02 : n % 2 ? 0.74 : 0.16, sy = hung ? 3.78 : 3.3; kit.box('plain', '#33383a', w - 0.3, 0.8, hung ? 0.14 : out, 0, sy, FRONT + (hung ? out - 0.07 : out / 2)); wide(kit, n * 7 + 3, w - 0.5, 0.66, 0, sy, FRONT + out + 0.02, { lit: true });
  if (n % 2) things.awning(kit, w - 0.4, 0, 2.85, FRONT + 0.05, 0.85, pick(awningOf, n + 1), n % 4 === 1);
  for (let k = 1; k < floors; k++) {
    const y = 3.05 + (k - 0.5) * fl + 0.15;
    if (n % 3 === 2) { // balconies with washing
      kit.box('concrete', '#a49f93', w - 0.3, 0.12, 1, 0, y - 1.35, FRONT + 0.45); kit.box(k % 2 ? 'corrugated' : 'concrete', '#b9b4a6', w - 0.3, 0.95, 0.06, 0, y - 0.85, FRONT + 0.92);
      for (const x of [-1.6, 1.6]) pane(kit, 2.3, 1.9, x, y - 0.25, FRONT, { n: 2, frame: '#8b8f8c' }); cooler(kit, 0.02, y - 1.28, FRONT + 0.1);
      for (let i = 0; i < 5; i++) if ((i + k + n) % 3) kit.box('plain', pick(['#f2efe6', '#8fb0c8', '#d79a88', '#e8cf86', '#7e9b7c'], i + k), 0.42, 0.64, 0.02, -2.4 + i * 0.6, y + 0.15, FRONT + 0.8);
    } else {
      pane(kit, w - 2.1, 1.45, 0.55, y, FRONT, { n: 4, frame: n % 2 ? '#6d7370' : '#a9aeab' }); kit.box('concrete', '#a49f93', w, 0.12, 0.16, 0, y - 0.95, FRONT + 0.03);
      if ((k + n) % 2) cooler(kit, 1.9, y - 1.42, FRONT + 0.02);
      if ((k + n) % 3 === 0) wide(kit, n * 3 + k * 5, 2.2, 0.41, 0.6, y - 0.38, FRONT + 0.13);
    }
    // One board per floor, stacked up the corner
    const s = (n * 5 + k * 9 + 1) % 32, [text] = UPRIGHT[s];
    blade(kit, s, -w / 2 + 0.2, y - 0.05, FRONT - 0.04, Math.min(2.5, 0.55 * [...text].length + 0.4), 0.62);
  }
  if (n % 2 === 0) blade(kit, n * 3 + 8, w / 2 - 0.2, 4.6, FRONT - 0.04, 2.7, 0.7);
  pipe(kit, w / 2 - 0.1, FRONT + 0.14, h, '#8c9190'); pipe(kit, w / 2 - 0.28, FRONT + 0.12, h - 1, '#6d6358');
  back(kit, w, d, z, h, n, floors); flank(kit, w, z, 3.2, n);
  for (const s of [-1, 1]) for (let k = 1; k < floors; k++) pane(kit, 0.9, 0.9, s * (w / 2 + 0.02), 1.9 + k * fl, z - 1.5, { ry: (s * Math.PI) / 2, n: 1, frame: STEEL });
  kit.box('concrete', '#9d988c', w + 0.14, 0.7, d + 0.14, 0, h + 0.3, z); rooftop(kit, w, z, h + 0.6, n);
  if (n % 4 === 0) { kit.box('metal', '#6d7370', w - 0.6, 0.06, 0.06, 0, h + 1, FRONT - 0.6); for (const x of [-2, 2]) kit.box('metal', '#6d7370', 0.08, 2.6, 0.08, x, h + 1.7, FRONT - 0.75); kit.box('plain', '#2e3335', w - 0.5, 1.6, 0.1, 0, h + 2.1, FRONT - 0.6); wide(kit, n * 11 + 2, w - 0.6, 1.15, 0, h + 2.1, FRONT - 0.53, { lit: true }); }
}

/** Low and long: a supermarket, a hardware shop, somewhere with everything outside in tubs. */
export function store(kit: Kit, n: number) {
  const w = 10.9, d = 8.4, h = 3.7, z = FRONT - 0.3 - d / 2, f = FRONT - 0.3, band = ['#3f7d5c', '#c05a35', '#38658c', '#b8942f'][n % 4], tile = pick(['#e2d3b2', '#b98a6c', '#d3d6cc'], n);
  apron(kit, w, n); kit.box('plaster', tile, w, h, d, 0, 0.1 + h / 2, z, { solid: true });
  pane(kit, w - 3.6, 2.2, -1.2, 1.3, f, { n: 5, frame: '#9aa09c' }); pane(kit, 2, 2.4, w / 2 - 1.5, 1.36, f, { frame: '#9aa09c' });
  kit.box('plain', band, w + 0.1, 1, 0.3, 0, 3.55, f + 0.1); wide(kit, n * 5 + 1, 5.4, 0.86, -1.6, 3.55, f + 0.26, { lit: true }); wide(kit, n * 3 + 9, 3.4, 0.6, 3.2, 3.55, f + 0.26); things.awning(kit, w - 0.4, 0, 3.02, f + 0.05, 1.05, band, true);
  things.display(kit, 3.4, -3, f + 0.55, n); things.display(kit, 1.9, 0.5, f + 0.5, n + 2); things.crateStack(kit, 2, f + 0.5, 4); things.crateStack(kit, -4.9, f + 0.5, 3, '#5f8a4c'); things.banner(kit, 26, 2.4, f + 1.2, 0.1); things.banner(kit, 27, -5.1, f + 1.25, -0.1); vendingMachine(kit, w / 2 - 0.6, f + 0.5, ['#c8372d', '#eef0ee', '#2f5f9a'][n % 3]);
  easel(kit, n, 3.5, f + 1, 0.3); things.pushbike(kit, 0.6, f + 1.55, 0.04, '#8c3b34'); blade(kit, n * 3 + 26, -w / 2 + 0.3, 5.3, f, 2.4);
  kit.lamp(-2, 2.2, f + 1.2, 0.9); kit.lamp(3, 2.2, f + 1.2, 0.9);
  kit.box('concrete', '#aaa497', w + 0.1, 0.3, d + 0.1, 0, h + 0.3, z); kit.box('metal', '#b4bab6', 1.5, 0.9, 1.1, 2.4, h + 0.9, z - 1); back(kit, w, d, z, h, n, 1); flank(kit, w, z, h, n); storeys(kit, w, d, z, h, 2.9, 9);
}

/** Flats over a pair of shops, washing on every balcony. */
export function flats(kit: Kit, n: number) {
  const w = 12.3, d = 8, fl = 2.7, floors = 4 + (n % 2), z = FRONT - 0.5 - d / 2, f = FRONT - 0.5, base = 3.2, h = base + (floors - 1) * fl, wall = pick(['#d9bf95', '#c9d0c6', '#c8937a', '#e3dac4'], n), rail = pick(['#b98f6c', '#8fa7a4', '#e6dcc2'], n);
  apron(kit, w, n + 1); kit.box('plaster', wall, w, h, d, 0, 0.05 + h / 2, z, { solid: true });
  for (const s of [-1, 1]) kit.at(s * w * 0.27, 0, 0, 0, () => { const shop = SHOPS[(n * 3 + (s > 0 ? 5 : 0)) % 12]; shopFront(kit, shop.front, 5.1, n + (s > 0 ? 1 : 0), f); wide(kit, shop.over, 4.9, 0.62, 0, 3.05, f + 0.14, { lit: true }); kit.box('plain', '#33383a', 5.1, 0.74, 0.12, 0, 3.05, f + 0.06); if (shop.front !== 'timber') things.awning(kit, 4.9, 0, 2.66, f + 0.05, 0.85, pick(awningOf, n + s), s > 0); });
  kit.box('lit', '#d9c79a', 1.2, 2.3, 0.04, 0, 1.3, f + 0.01); for (let i = 0; i < 6; i++) kit.box('metal', '#a9aeab', 0.17, 0.2, 0.06, -0.42 + (i % 3) * 0.2, 1.3 + Math.floor(i / 3) * 0.24, f + 0.05);
  for (let k = 0; k < floors - 1; k++) {
    const y = base + 0.2 + k * fl;
    kit.box('concrete', '#b7b1a4', w - 0.1, 0.14, 1.05, 0, y, f + 0.5); kit.box('plaster', rail, w - 0.1, 0.85, 0.08, 0, y + 0.48, f + 0.98); kit.box('metal', '#8f9693', w - 0.1, 0.05, 0.05, 0, y + 1.02, f + 0.98);
    for (const s of [-1, 0, 1]) if (s) kit.box('plaster', wall, 0.09, 2.4, 1, s * 2.05, y + 1.3, f + 0.5);
    for (const x of [-4.1, 0, 4.1]) {
      const m = Math.abs(Math.round(k * 3 + x + n * 5)); pane(kit, 2.6, 1.95, x, y + 1.15, f + 0.02, { n: 2, frame: '#8b8f8c' }); if (m % 4 !== 1) cooler(kit, x + 1.35, y + 0.08, f + 0.05);
      if (m % 3) kit.fine(() => { for (let i = 0; i < 4; i++) kit.box('plain', pick(['#f2efe6', '#8fb0c8', '#d79a88', '#e8cf86', '#5d7f9a'], i + m), 0.46, 0.66, 0.02, x - 1.1 + i * 0.55, y + 1.55, f + 0.85); }); if (m % 5 === 0) kit.box('plain', pick(['#c9dbe6', '#e6c9c0'], m), 1.5, 0.95, 0.07, x - 0.3, y + 0.62, f + 1.05); if (m % 4 === 2) leafy(kit, x - 1.2, y + 1.05, f + 0.85, 0.24, m);
    }
  }
  kit.box('concrete', '#a7a194', w + 0.2, 0.6, d + 0.2, 0, h + 0.3, z); back(kit, w, d, z, h, n, floors); flank(kit, w, z, 3.4, n); storeys(kit, w, d, z, h, base, fl); pipe(kit, w / 2 - 0.15, f + 0.1, h); rooftop(kit, w, z, h + 0.5, n); blade(kit, n * 5 + 4, -w / 2 + 0.2, 5.2, f + 1, 2.6);
}

const DARK = ['#5a4332', '#4a382b', '#664e3b', '#523d2e'], WARM = '#9a5f38';
/** The old street of a mountain town: black timber, deep eaves, lattice windows and water running past the door. */
export function townhouse(kit: Kit, n: number) {
  const w = 7.3, d = 9, z = FRONT - d / 2, wood = pick(DARK, n), h = 2.5, up = 1.95 + (n % 3) * 0.2, f = FRONT, right = n % 2 ? 1 : -1, shop = n % 3 !== 1;
  kit.lay('concrete', '#9f998c', w + 0.42, 11.6, 0, 0.25); kit.box('stone', '#8f8a7e', w, 0.8, d + 0.2, 0, -0.18, z);
  gutterRun(kit, w + 0.35, FRONT + 1.4, true, n);
  kit.box('planks', wood, w, h, d, 0, 0.15 + h / 2, z, { solid: true });
  kit.box(n % 4 === 2 ? 'plaster' : 'planks', n % 4 === 2 ? '#d9cfb9' : wood, w - 0.06, up, d - 0.5, 0, h + 0.15 + up / 2, z - 0.25, { solid: true });
  // Posts and a low lintel
  for (let i = 0; i <= 4; i++) kit.box('timber', wood, 0.17, h, 0.17, -w / 2 + 0.1 + ((w - 0.2) * i) / 4, 0.15 + h / 2, f + 0.02);
  kit.box('timber', wood, w, 0.2, 0.2, 0, 2.28, f + 0.05);
  // Lattice bay one side, the door the other
  const lx = -right * w * 0.21, dx = right * w * 0.27;
  kit.box('glow', '#b39a6c', w * 0.48, 1.35, 0.04, lx, 1.4, f + 0.03); bars(kit, w * 0.48, 1.4, lx, 1.4, f + 0.2, 0.105, n % 3 === 2 ? WARM : wood); kit.box('planks', wood, w * 0.52, 0.6, 0.3, lx, 0.42, f + 0.1); kit.box('timber', wood, w * 0.54, 0.09, 0.34, lx, 0.74, f + 0.12);
  pane(kit, 1.7, 1.95, dx, 1.2, f, { n: 2, frame: wood, paper: true }); bars(kit, 1.6, 1.85, dx, 1.22, f + 0.09, 0.16, wood);
  if (shop) curtain(kit, pick([3, 2, 0, 6], n), 1.7, dx, 1.98, f + 0.26);
  kit.lamp(lx, 1.5, f + 0.8, 0.6);
  // Eaves over the street, rafter ends showing white
  const eave = (y: number, out: number, zz: number, pitch: number, mat: BuildMaterial, color: string) => {
    kit.box(mat, color, w + 0.16, 0.1, out, 0, y, zz + out / 2 - 0.25, { rx: pitch });
    for (let i = 0; i < 13; i++) { const x = -w / 2 + 0.2 + ((w - 0.4) * i) / 12, zf = zz + out - 0.27, yf = y - Math.sin(pitch) * out * 0.48 - 0.1; kit.box('timber', wood, 0.08, 0.1, out * 0.8, x, y - 0.11, zz + out / 2 - 0.25, { rx: pitch }); kit.box('plain', '#d8cfba', 0.07, 0.08, 0.02, x, yf, zf); }
    kit.geo('metal', '#7a4e34', new CylinderGeometry(0.075, 0.075, w + 0.1, 7, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), 0, y - Math.sin(pitch) * out * 0.5 - 0.02, zz + out - 0.2);
  };
  eave(h + 0.2, 1.55, f - 0.1, 0.3, n % 2 ? 'tiles' : 'planks', n % 2 ? '#5b5f62' : '#5a5048');
  const y2 = h + 0.55, f2 = f - 0.3;
  kit.box('glow', '#a68e62', w - 1.1, 0.85, 0.04, 0, y2 + up * 0.5, f2 + 0.02); bars(kit, w - 1.1, 0.9, 0, y2 + up * 0.5, f2 + 0.1, 0.13, n % 3 === 0 ? WARM : wood);
  for (const s of [-1, 1]) kit.box('planks', wood, 0.09, up + 0.5, 0.85, s * (w / 2 - 0.02), y2 + up / 2 - 0.1, f2 + 0.3); // wing walls between neighbours
  const top = h + up + 0.15, tone = pick(['#6f7376', '#5e5a55', '#7b7f80', '#665c52'], n);
  kit.at(0, 0, z - 0.1, 0, () => {
    roof(kit, w - 0.05, d - 0.2, top, 1.55, n % 3 === 1 ? TILE.grey : tone, wood, { over: 0.62, mat: n % 3 === 1 ? 'tiles' : 'corrugated', ends: 'planks' });
    if (n % 3 !== 1) { const a = Math.atan2(1.55, d / 2 - 0.1), L = (d / 2 + 0.5) / Math.cos(a); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) kit.box('timber', '#54493f', w + 0.6, 0.07, 0.07, 0, top + 1.66 - Math.sin(a) * L * (0.2 + i * 0.25), s * Math.cos(a) * L * (0.2 + i * 0.25), { rx: s * a }); }
  });
  // Copper downpipe, elbowed in under the eaves
  const px = -right * (w / 2 - 0.12); pipe(kit, px, f + 0.24, h - 0.1, '#5c6a68'); kit.box('metal', '#7a4e34', 0.13, 0.13, 1.1, px, h - 0.15, f + 0.72, { rx: -0.3 });
  const lampX = right * (w / 2 - 0.55); kit.box('timber', wood, 0.06, 0.06, 0.4, lampX, 2.2, f + 0.3); kit.box('glow', '#ffd58c', 0.2, 0.3, 0.2, lampX, 2, f + 0.48); kit.box('timber', '#2a211b', 0.27, 0.05, 0.27, lampX, 2.18, f + 0.48); kit.lamp(lampX, 1.95, f + 0.6, 0.8);
  if (n % 4 === 0) things.sugidama(kit, dx, h - 0.1, f + 1.15);
  if (shop) { kit.box('timber', '#54402f', 0.62, 1.5, 0.08, lx, h + 1.25, f2 + 0.62); upright(kit, pick([28, 11, 3, 16, 30], n), 0.5, 1.36, lx, h + 1.25, f2 + 0.67); if (n % 2 === 0) { kit.box('timber', wood, 2.9, 0.62, 0.08, dx - right * 0.2, h + 0.95, f + 0.02); wide(kit, pick([22, 23, 19, 20, 21, 0], n), 2.7, 0.5, dx - right * 0.2, h + 0.95, f + 0.07); } }
  // What people put out: hydrangeas, a bench, wood for the bath
  pots(kit, lx - w * 0.22, f + 0.52, 4 + (n % 3), n);
  if (n % 3 === 0) creeper(kit, -right * (w / 2 - 0.35), f + 0.42, 2.5, n);
  if (n % 3 === 2) { kit.box('timber', '#6d5340', 1.5, 0.07, 0.4, lx + 0.4, 0.46, f + 0.95, { solid: true }); kit.seat(lx + 0.4, 0.495, f + 0.95, 0, 1.5); for (const s of [-0.6, 0.6]) kit.box('timber', '#5a4434', 0.08, 0.44, 0.36, lx + 0.4 + s, 0.22, f + 0.95); if (n % 2 === 0) things.cat(kit, lx + 0.1, 0.5, f + 0.95, 0.4, n, true); }
  if (n % 5 === 1) { kit.cyl('timber', '#6b513c', 0.56, 0.56, 0.07, lx, 1.4, f + 0.33, { rx: Math.PI / 2, seg: 18 }); kit.cyl('planks', wood, 0.47, 0.47, 0.075, lx, 1.4, f + 0.335, { rx: Math.PI / 2, seg: 18 }); for (let i = 0; i < 4; i++) kit.box('timber', '#6b513c', 0.05, 1, 0.05, lx, 1.4, f + 0.38, { rz: (i * Math.PI) / 4 }); }
  // Round the back
  const r = z - d / 2; pane(kit, 1, 1.9, -w / 4, 1.2, r, { ry: Math.PI, n: 1, frame: wood }); pane(kit, 1.5, 0.8, w / 4, 1.7, r, { ry: Math.PI, frame: wood }); pane(kit, 1.6, 0.8, 0, h + 1.3, r + 0.26, { ry: Math.PI, frame: wood }); cooler(kit, 0.3, 0.1, r, Math.PI);
}
