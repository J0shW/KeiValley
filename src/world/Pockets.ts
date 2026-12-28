import { SphereGeometry, TorusGeometry } from 'three';
import { vendingMachine } from './Buildings';
import type { Kit } from './Kit';
import { bill, upright, wide } from './signs';
import { cat, creeper, GREENS, leafy, moped, postBox, pots, pushbike, stool } from './streetThings';
import { parked } from './vehicles';

/** What fills the gaps between buildings. Plot frame: street at +z. */

const pick = <T,>(list: readonly T[], n: number) => list[((n % list.length) + list.length) % list.length];

/** A pine that someone has been clipping for sixty years. */
export function clippedPine(kit: Kit, x: number, z: number, h: number, n = 0) {
  // A trunk that leans one way and thinks better of it, with a cloud of needles at the end of every branch
  const line = [[0, 0], [0.09, 0.3], [-0.04, 0.58], [0.06, 0.92]].map(([a, y]) => [a * h, y * h]);
  const limb = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number) => { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dx, dy, dz); kit.cyl('timber', '#6b5443', r * 0.72, r, l * 1.04, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, { rz: -Math.asin(dx / l), rx: Math.atan2(dz, dy), seg: 7 }); };
  const cloud = (cx: number, cy: number, cz: number, r: number, k: number) => {
    for (const [dx, dy, dz, q] of [[0, 0, 0, 1], [0.62, -0.08, 0.18, 0.66], [-0.58, -0.06, -0.12, 0.7], [0.05, -0.07, 0.52, 0.62], [-0.08, 0.16, -0.38, 0.6]]) {
      const g = new SphereGeometry(r * q, 8, 6).scale(1, 0.62, 0.92), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * 0.45);
      g.translate(cx + dx * r, cy + dy * r, cz + dz * r); kit.geo('turf', pick(['#3f6b3c', '#4a7842', '#456f3a'], n + k + Math.round(dx * 9)), g);
    }
  };
  kit.at(x, 0, z, n * 1.7, () => {
    for (let i = 1; i < line.length; i++) limb(line[i - 1][0], line[i - 1][1], 0, line[i][0], line[i][1], 0, 0.1 - i * 0.017);
    ([[0.06, 0.95, 0, 0.17, 3], [-0.24, 0.74, 0.05, 0.155, 2], [0.27, 0.58, -0.04, 0.17, 1], [-0.17, 0.44, -0.14, 0.14, 1]] as const).forEach(([a, y, c, r, from], k) => { if (k) limb(line[from][0], line[from][1], 0, a * h, (y - 0.02) * h, c * h, 0.035); cloud(a * h, y * h, c * h, r * h, k); });
  });
}
function wall(kit: Kit, w: number, x: number, z: number, h = 1.3, ry = 0) { kit.at(x, 0, z, ry, () => { kit.box('block', '#b5afa2', w, h, 0.14, 0, h / 2, 0, { solid: true }); kit.box('concrete', '#a7a194', w + 0.06, 0.07, 0.22, 0, h + 0.03, 0); }); }
function slats(kit: Kit, w: number, x: number, z: number, h = 1.5, color = '#6d5340') { for (let i = 0; i * 0.17 < w; i++) kit.box('timber', color, 0.14, h, 0.027, x - w / 2 + 0.08 + i * 0.17, h / 2, z); for (const y of [0.35, h - 0.2]) kit.box('timber', color, w, 0.07, 0.05, x, y, z - 0.04); kit.solid(w, h, 0.1, x, h / 2, z); }
function stoneLantern(kit: Kit, x: number, z: number) { kit.cyl('stone', '#a39f92', 0.26, 0.32, 0.2, x, 0.1, z, { seg: 6 }); kit.cyl('stone', '#a39f92', 0.1, 0.13, 0.75, x, 0.55, z, { seg: 8, thin: true }); kit.cyl('stone', '#a8a497', 0.27, 0.2, 0.14, x, 0.98, z, { seg: 6 }); kit.box('glow', '#ffdf9e', 0.24, 0.24, 0.24, x, 1.17, z); kit.cyl('stone', '#98948a', 0.06, 0.4, 0.22, x, 1.4, z, { seg: 6 }); kit.lamp(x, 1.2, z + 0.3, 0.4); }

/** In town: 4.8 wide. */
export function pocket(kit: Kit, n: number) {
  const w = 4.7;
  kit.box('concrete', pick(['#a5a197', '#b0aba0', '#9c988e'], n), w + 0.3, 0.3, 11.6, 0, -0.12, 0.25);
  if (n % 6 !== 1) wall(kit, w, 0, -4.2, 1.8);
  switch (n % 6) {
    case 0: // one parking space, hourly
      parked(kit, pick(['kvan', 'hatch', 'ktruck'] as const, n), n, 0.4, 0.6, n % 4 ? 0 : Math.PI); for (const s of [-1.05, 1.5]) kit.box('plain', '#e9e6da', 0.1, 0.012, 4.6, s + 0.2, 0.042, 0.4);
      kit.cyl('metal', '#c3c8c4', 0.05, 0.05, 2.8, -1.9, 1.4, 4.2, { seg: 7, thin: true }); kit.box('plain', '#2a5fa8', 0.6, 2.1, 0.1, -1.9, 2.4, 4.2); for (const s of [-1, 1]) upright(kit, 21, 0.52, 1.95, -1.9, 2.4, 4.2 + s * 0.055, { ry: s < 0 ? Math.PI : 0, lit: true }); kit.box('plain', '#d9b53a', 0.4, 1.1, 0.3, -1.9, 0.6, 3.4); break;
    case 1: { // the fox's own corner, red gate and all
      const red = '#b9402f'; for (const s of [-0.95, 0.95]) kit.cyl('plain', red, 0.09, 0.11, 2.6, s, 1.3, 3.6, { seg: 9, thin: true }); kit.box('plain', red, 2.9, 0.15, 0.2, 0, 2.6, 3.6); kit.box('plain', '#33302c', 3.1, 0.09, 0.27, 0, 2.73, 3.6); kit.box('plain', red, 2.1, 0.12, 0.12, 0, 2.15, 3.6);
      kit.box('stone', '#a8a497', 1.1, 0.05, 6, 0, 0.05, 1.4); kit.box('stone', '#9d998c', 1.7, 0.6, 1.3, 0, 0.3, -2.4, { solid: true }); kit.box('planks', '#7a5a41', 1, 0.9, 0.8, 0, 1.05, -2.4); for (const s of [-1, 1]) kit.box('tiles', '#5b6570', 1.6, 0.1, 0.9, 0, 1.75, -2.4 + s * 0.36, { rx: s * 0.6 });
      stoneLantern(kit, -1.5, 1.8); stoneLantern(kit, 1.5, 1.8); clippedPine(kit, 1.6, -0.6, 3, n); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { kit.cyl('plain', '#ddd6c4', 0.015, 0.015, 1.8, s * 1.9, 0.9, 3.4 - i * 1.1, { seg: 5 }); kit.box('plain', '#c8412d', 0.34, 1.05, 0.02, s * 1.9 - s * 0.19, 1.25, 3.4 - i * 1.1); }
      cat(kit, 0.75, 0.04, 2.5, -0.5, n); break;
    }
    case 2: // machines, a bench and nobody in a hurry
      ['#c8372d', '#eef0ee', '#2f5f9a'].forEach((c, i) => vendingMachine(kit, -1.55 + i * 1.12, -3.5, c)); kit.box('timber', '#8f6c4b', 1.7, 0.08, 0.42, 0.9, 0.46, 0.6, { ry: Math.PI / 2, solid: true }); kit.seat(0.9, 0.5, 0.6, Math.PI / 2, 1.7); for (const z of [0, 1.2]) kit.box('plain', TRIMMED, 0.36, 0.42, 0.08, 0.9, 0.22, z);
      for (let i = 0; i < 2; i++) { kit.cyl('plain', ['#4f7d8c', '#c8b13c'][i], 0.21, 0.19, 0.75, 2 - i * 0.5, 0.4, -3.4, { seg: 12 }); } clippedPine(kit, -1.6, 2.2, 2.4, n); pots(kit, 0.3, 4.3, 4, n); cat(kit, 0.9, 0.5, 1.1, 1.2, n + 1, true); break;
    case 3: // bicycles, more than the rack was made for
      kit.box('corrugated', '#7f9aa3', w - 0.4, 0.06, 2.6, 0, 2.3, -2.4, { rx: 0.1 }); for (const x of [-2, 0, 2]) kit.box('metal', '#8f9693', 0.07, 2.3, 0.07, x, 1.15, -1.4, { thin: true });
      for (let i = 0; i < 7; i++) pushbike(kit, -1.9 + i * 0.62, -2.6 + (i % 2) * 0.15, Math.PI / 2 + ((i * 7) % 5 - 2) * 0.03, pick(['#3e6f7e', '#8c3b34', '#b8b4a2', '#4d6a4a', '#33383c'], i + n)); moped(kit, 1.2, 2.2, 1.45, '#c9d4cf'); moped(kit, 1.95, 2.3, 1.62, '#a93a2e'); pots(kit, -2, 4.2, 5, n); break;
    case 4: { // notices, a post box, wisteria
      kit.box('timber', '#5d4431', 2.6, 1.5, 0.12, -0.6, 1.5, 2.6); for (let i = 0; i < 4; i++) bill(kit, i * 3 + n, 0.5, 0.62, -1.55 + i * 0.63, 1.6 + (i % 2) * 0.1, 2.67); for (const s of [-1.8, 0.6]) kit.box('timber', '#5d4431', 0.12, 2.5, 0.12, s, 1.25, 2.6, { thin: true }); for (const s of [-1, 1]) kit.box('tiles', '#5b6570', 3, 0.07, 0.4, -0.6, 2.5, 2.6 + s * 0.16, { rx: s * 0.4 }); wide(kit, 30, 2.4, 0.42, -0.6, 2.13, 2.68);
      postBox(kit, 1.5, 3.6); creeper(kit, 1.9, -4, 1.7, 3); creeper(kit, 1.2, -4, 1.6, 1); clippedPine(kit, -1.3, -1.2, 3.3, n); stool(kit, 0.6, 1.4); stool(kit, 1.2, 1.1, '#a8382a'); kit.fine(() => { kit.cyl('timber', '#8a6a4c', 0.3, 0.3, 0.05, 0.9, 0.5, 0.6, { seg: 12 }); kit.cyl('timber', '#6d5340', 0.05, 0.08, 0.5, 0.9, 0.25, 0.6); }); break;
    }
    default: // a garden behind a fence
      slats(kit, 3, -0.8, 3.9, 1.45, '#54402f'); clippedPine(kit, -0.9, 2.2, 3.6, n); leafy(kit, 0.6, 0.4, 2.6, 0.55, n); leafy(kit, -1.9, 0.35, 0.4, 0.5, n + 1); stoneLantern(kit, 0.8, 0.8); for (let i = 0; i < 5; i++) kit.cyl('stone', '#a39f92', 0.27, 0.27, 0.06, 1.6 + Math.sin(i * 2) * 0.12, 0.05, 4.2 - i * 0.85, { seg: 9 }); pots(kit, -2.1, 4.35, 4, n);
  }
}
const TRIMMED = '#4a4d4c';

const DROOPS = ['#c56a2b', '#d47a34', '#b85c24'];
/** In the villages: what goes on between one house and the next. 6 wide. */
export function yard(kit: Kit, n: number) {
  const w = 6;
  switch (n % 8) {
    case 0: // beans, aubergines and a scarecrow in someone's old school jersey
      for (let r = 0; r < 4; r++) { kit.box('turf', '#6f5238', 0.7, 0.22, 5.4, -2.1 + r * 1.3, 0.05, -0.6); kit.fine(() => { for (let i = 0; i < 6; i++) { const z = -3 + i * 0.95, x = -2.1 + r * 1.3; if (r < 2) { for (const s of [-1, 1]) kit.cyl('timber', '#a58d55', 0.012, 0.012, 1.9, x + s * 0.16, 0.95, z, { rz: s * 0.15, seg: 4 }); leafy(kit, x, 0.75, z, 0.3, i + r); leafy(kit, x, 1.25, z, 0.23, i); kit.geo('plain', r ? '#d8452f' : '#5a3a6e', new SphereGeometry(0.06, 6, 5), x + 0.24, 0.8, z + 0.1); } else leafy(kit, x, 0.27, z, 0.23, i + r * 3, '#6f9a45'); } }); }
      kit.at(1.4, 0, 2.9, 0.3, () => { kit.cyl('timber', '#7d5f42', 0.04, 0.04, 1.9, 0, 0.95, 0, { seg: 6, thin: true }); kit.cyl('timber', '#7d5f42', 0.03, 0.03, 1.5, 0, 1.35, 0, { rz: Math.PI / 2, seg: 6 }); kit.box('plain', '#3f6a8c', 0.6, 0.6, 0.2, 0, 1.15, 0); kit.box('plain', '#3f6a8c', 1.3, 0.17, 0.15, 0, 1.36, 0); kit.geo('plain', '#e8dcc0', new SphereGeometry(0.17, 10, 8), 0, 1.72, 0); kit.cyl('thatch', '#c9a85e', 0.04, 0.38, 0.2, 0, 1.9, 0, { seg: 14 }); for (const s of [-1, 1]) kit.box('plain', '#2a2523', 0.03, 0.04, 0.01, s * 0.06, 1.74, 0.168); }); break;
    case 1: // squid on the line, floats in the net
      for (const z of [-1.5, 1.5]) { for (const s of [-1, 1]) kit.cyl('timber', '#8a7458', 0.05, 0.05, 2, s * 2.4, 1, z, { seg: 6, thin: true }); kit.cyl('timber', '#a58d6a', 0.025, 0.025, 4.9, 0, 1.92, z, { rz: Math.PI / 2, seg: 5 }); kit.fine(() => { for (let i = 0; i < 11; i++) { kit.box('plain', pick(['#e9d9c4', '#dcc4a8', '#f0e4d2'], i), 0.24, 0.42, 0.02, -2.2 + i * 0.44, 1.66, z, { rz: 0.05 * ((i % 3) - 1) }); for (const s of [-1, 1]) kit.box('plain', '#d9bfa2', 0.03, 0.24, 0.015, -2.2 + i * 0.44 + s * 0.06, 1.34, z); } }); }
      for (let i = 0; i < 7; i++) kit.geo('plain', pick(['#4f8f86', '#3f7f96', '#d97a35'], i), new SphereGeometry(0.17 + (i % 3) * 0.03, 10, 8), -2.2 + (i % 4) * 0.36, 0.18 + Math.floor(i / 4) * 0.28, 3.1 + (i % 2) * 0.2); leafy(kit, -0.7, 0.16, 3.1, 0.55, 4, '#4a6f7c'); cat(kit, 1.2, 0, 0.2, 2.6, n); cat(kit, 1.9, 0, 0.6, 2.9, n + 2); break;
    case 2: // persimmons drying, wood in, water up
      kit.box('timber', '#5d4836', 4.4, 0.12, 0.12, 0, 2.35, -1); for (const s of [-1, 1]) kit.box('timber', '#5d4836', 0.12, 2.4, 0.12, s * 2.1, 1.2, -1, { thin: true }); kit.box('corrugated', '#7d6a58', 4.8, 0.05, 1.9, 0, 2.5, -1.4, { rx: 0.12 });
      kit.fine(() => { for (let i = 0; i < 12; i++) { const x = -1.9 + i * 0.34; kit.box('plain', '#cbb98c', 0.012, 1.15, 0.012, x, 1.75, -0.98); for (let k = 0; k < 5; k++) kit.geo('plain', pick(DROOPS, i + k), new SphereGeometry(0.075, 7, 5).scale(1, 1.15, 1), x, 2.1 - k * 0.22, -0.98); } });
      kit.fine(() => { for (let r = 0; r < 5; r++) for (let i = 0; i < 14; i++) kit.cyl('timber', pick(['#a5835c', '#947250', '#b59468'], i + r), 0.085, 0.085, 0.42, -1.9 + i * 0.185 + (r % 2) * 0.09, 0.1 + r * 0.155, -1.9, { rx: Math.PI / 2, seg: 6 }); }); kit.solid(2.8, 0.9, 0.5, -0.6, 0.45, -1.9);
      kit.cyl('stone', '#9d998c', 0.5, 0.55, 0.7, 1.7, 0.35, 2, { seg: 14, solid: true }); kit.cyl('metal', '#5f7f6d', 0.07, 0.08, 0.9, 1.7, 1.1, 2, { seg: 9 }); kit.box('metal', '#5f7f6d', 0.05, 0.05, 0.8, 1.7, 1.6, 2.3, { rx: 0.4 }); pots(kit, -2.4, 3.2, 5, n); break;
    case 3: // a boat that has been nearly mended since spring
      kit.at(0, 0.75, -0.3, 0.15, () => { kit.geo('plain', '#7f9ba0', new SphereGeometry(1, 16, 8, 0, 6.29, 0, 1.57).scale(1, 0.72, 2.5)); kit.box('timber', '#6d5340', 0.1, 0.12, 4.4, 0, 0.7, 0); kit.solid(1.8, 0.9, 4.4, 0, 0.1, 0); }); for (const z of [-1.5, 1]) { kit.box('timber', '#8a6a4c', 2.4, 0.12, 0.12, 0, 0.7, z); for (const s of [-1, 1]) kit.box('timber', '#8a6a4c', 0.1, 0.72, 0.1, s * 1, 0.36, z); }
      cat(kit, 0.1, 1.45, -0.2, 1, n, true); kit.fine(() => { kit.cyl('metal', '#c0c4c0', 0.13, 0.12, 0.2, 1.6, 0.1, 1.2, { seg: 10 }); kit.cyl('plain', '#7f9ba0', 0.11, 0.11, 0.02, 1.6, 0.2, 1.2, { seg: 10 }); }); stool(kit, 1.9, 0.6, '#b8a13c'); break;
    case 4: // washing day
      for (const s of [-1, 1]) { kit.cyl('metal', '#a9aeab', 0.035, 0.035, 2, s * 2.3, 1, 0.2, { seg: 6, thin: true }); kit.box('metal', '#a9aeab', 0.03, 0.03, 0.9, s * 2.3, 1.95, 0.2); } for (const z of [-0.2, 0.6]) kit.cyl('plain', '#7fb0b8', 0.018, 0.018, 4.8, 0, 1.97, z, { rz: Math.PI / 2, seg: 5 });
      kit.fine(() => { for (let i = 0; i < 6; i++) { const c = pick(['#f2efe6', '#8fb0c8', '#d79a88', '#e8cf86', '#33557f', '#f2efe6'], i + n); if (i % 3 === 0) kit.box('plain', c, 0.95, 1.2, 0.02, -1.9 + i * 0.72, 1.36, -0.2, { rx: 0.06 }); else { kit.box('plain', c, 0.46, 0.6, 0.02, -1.9 + i * 0.72, 1.62, 0.6, { rx: -0.05 }); kit.box('plain', c, 0.78, 0.18, 0.02, -1.9 + i * 0.72, 1.82, 0.6); } } }); pots(kit, -2.4, 3.3, 7, n); kit.box('plain', '#d98f7a', 0.6, 0.28, 0.42, 1.6, 0.14, 1.4); break;
    case 5: // the ones who look after travellers
      kit.box('stone', '#a29d90', 3.4, 0.34, 1.3, -0.4, 0.12, 1, { solid: true }); for (let i = 0; i < 6; i++) { const x = -1.8 + i * 0.56, k = 0.9 + (i % 3) * 0.12; kit.cyl('stone', '#b3afa4', 0.12 * k, 0.18 * k, 0.5 * k, x, 0.29 + 0.25 * k, 1, { seg: 9 }); kit.geo('stone', '#b9b5aa', new SphereGeometry(0.13 * k, 9, 7), x, 0.29 + 0.6 * k, 1); kit.cyl('plain', '#cf4434', 0.14 * k, 0.21 * k, 0.17, x, 0.29 + 0.42 * k, 1.01, { seg: 9 }); if (i % 2) kit.cyl('thatch', '#c9a85e', 0.03, 0.24, 0.12, x, 0.29 + 0.74 * k, 1, { seg: 10 }); }
      for (const s of [-2.3, 1.5]) kit.box('timber', '#6b5443', 0.11, 2, 0.11, s, 1, 0.3, { thin: true }); kit.box('planks', '#6b5443', 4.4, 0.07, 1.9, -0.4, 2.05, 0.9, { rx: 0.14 }); stoneLantern(kit, 2.3, 1.8); clippedPine(kit, 2.1, -1.6, 3.2, n); pots(kit, -2.5, 2.4, 6, n + 3); break;
    case 6: { // a tanuki, a bench and a view of the traffic
      const x = -1.9, z = 2.6; kit.geo('plain', '#7b5a3f', new SphereGeometry(0.3, 12, 9).scale(1, 1.1, 0.9), x, 0.42, z); kit.geo('plain', '#e6d7b8', new SphereGeometry(0.25, 11, 8).scale(1, 1.05, 0.7), x, 0.4, z + 0.12); kit.geo('plain', '#7b5a3f', new SphereGeometry(0.21, 11, 8), x, 0.86, z); kit.cyl('thatch', '#b99a55', 0.04, 0.36, 0.16, x, 1.07, z - 0.02, { seg: 14 }); for (const s of [-1, 1]) { kit.geo('plain', '#2b2320', new SphereGeometry(0.06, 7, 5).scale(1, 1, 0.5), x + s * 0.08, 0.89, z + 0.18); kit.geo('plain', '#f4efe2', new SphereGeometry(0.02, 5, 4), x + s * 0.075, 0.9, z + 0.215); kit.geo('plain', '#6b4c34', new SphereGeometry(0.1, 7, 5), x + s * 0.17, 0.1, z + 0.12); } kit.geo('plain', '#26201d', new SphereGeometry(0.035, 6, 5), x, 0.83, z + 0.22); kit.cyl('plain', '#5d6f7f', 0.06, 0.09, 0.22, x + 0.32, 0.4, z + 0.12, { seg: 8 }); kit.solid(0.6, 1.2, 0.6, x, 0.6, z);
      kit.box('timber', '#8f6c4b', 1.9, 0.08, 0.45, 0.5, 0.46, 2.6, { solid: true }); kit.seat(0.5, 0.5, 2.6, 0, 1.9); for (const s of [-0.75, 0.75]) kit.box('timber', '#6d5340', 0.08, 0.45, 0.4, 0.5 + s, 0.22, 2.6); clippedPine(kit, 2.1, 1.2, 3.6, n); slats(kit, 5.4, 0, -2.6, 1.6); for (let i = 0; i < 4; i++) leafy(kit, -2 + i * 1.2, 0.36, -1.9, 0.5, i + n, pick(GREENS, i)); creeper(kit, 1.2, -2.4, 1.8, 1); break;
    }
    default: // lane-side wall and a truck that belongs to somebody
      for (let i = 0; i < 5; i++) { const x = -2.4 + i * 1.2; kit.box('plaster', '#d9cfb9', 1.18, 1.2, 0.2, x, 0.6, -3.2, { solid: i % 1 === 0 }); } for (const s of [-1, 1]) kit.box('tiles', '#5b6570', w, 0.08, 0.35, 0, 1.3, -3.2 + s * 0.12, { rx: s * 0.5 }); parked(kit, pick(['ktruck', 'hatch', 'kvan'] as const, n >> 1), n, 0.3, 0.7, 0); kit.fine(() => { kit.geo('plain', '#26282a', new TorusGeometry(0.26, 0.09, 7, 14).rotateX(Math.PI / 2), 2.2, 0.09, -1.8); kit.geo('plain', '#2b2d2f', new TorusGeometry(0.26, 0.09, 7, 14).rotateX(Math.PI / 2), 2.15, 0.27, -1.75); }); pots(kit, -2.5, 3.2, 3, n);
  }
}
