import { CatmullRomCurve3, ExtrudeGeometry, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { bench, sash, vendingMachine } from './Buildings';
import { COUNTERS, office, type Counter } from './counters';
import { bicycle, downpipe, gasBottles } from './Details';
import type { Kit } from './Kit';
import { board } from './MainlandBuildings';
import { banner } from './streetThings';

/** Places you drive into: the ground outside them, and the two that are mostly forecourt. */

const STEEL = '#8f9693', pick = <T,>(list: readonly T[], n: number) => list[n % list.length];

export interface Lot {
  w: number; d: number; x?: number; z: number;
  /** Tarmac, or old concrete. */
  of?: 'tarmac' | 'concrete'; color?: string;
  /** Places to park: how many, where the row's middle is, and how long they are. */
  bays?: { n: number; x: number; z: number; long?: number; stops?: boolean };
  /** Kerbs down the sides and back, where nobody drives across. */
  kerb?: ('left' | 'right' | 'back')[];
}
/** A forecourt. It lies on the land as it finds it and runs down to meet the road, so you can turn in anywhere along the front. */
export function lot(kit: Kit, o: Lot) {
  const x = o.x ?? 0, { w, d, z } = o, front = z + d / 2;
  kit.lay(o.of ?? 'tarmac', o.color ?? (o.of === 'concrete' ? '#a9a69c' : '#c9c9c6'), w, d, x, z, { reach: 7 });
  kit.lie(() => {
    for (const k of o.kerb ?? []) {
      if (k === 'back') kit.box('concrete', '#bdb8ac', w + 0.16, 0.3, 0.14, x, 0.02, z - d / 2 - 0.02);
      else kit.box('concrete', '#bdb8ac', 0.14, 0.3, d - 0.8, x + (k === 'left' ? -1 : 1) * (w / 2 + 0.02), 0.02, z - 0.4);
    }
    // Rain goes this way
    kit.box('metal', '#4d5352', w - 0.3, 0.02, 0.22, x, 0.034, front - 0.35);
    kit.fine(() => { const n = Math.floor((w - 0.3) / 0.16); for (let i = 0; i < n; i++) kit.box('metal', '#8b918e', 0.07, 0.014, 0.2, x - (w - 0.3) / 2 + 0.08 + i * 0.16, 0.046, front - 0.35); });
    const b = o.bays; if (!b) return;
    const long = b.long ?? 4.6; for (let i = 0; i <= b.n; i++) kit.box('plain', '#dedcd0', 0.11, 0.012, long, b.x + (i - b.n / 2) * 2.7, 0.04, b.z);
  });
  const b = o.bays; if (b && b.stops !== false) for (let i = 0; i < b.n; i++) for (const s of [-0.55, 0.55]) wheelStop(kit, b.x + (i + 0.5 - b.n / 2) * 2.7 + s, b.z - (b.long ?? 4.6) / 2 + 0.75);
}
/** What you feel for with the back wheels. */
function wheelStop(kit: Kit, x: number, z: number) {
  kit.stand(x, z, 0, () => kit.fine(() => {
    const s = new Shape(); s.moveTo(-0.09, 0); s.lineTo(0.09, 0); s.lineTo(0.06, 0.11); s.lineTo(-0.06, 0.11); s.closePath();
    kit.geo('concrete', '#c4bfb2', new ExtrudeGeometry(s, { depth: 0.56, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-0.28, 0.03, 0)); for (const e of [-0.27, 0.27]) kit.box('plain', '#d9b23a', 0.05, 0.02, 0.1, e, 0.143, 0);
  }));
}

/** A wall clad in panels, with the joints showing, a dark foot and a metal cap. Face at z = 0, looking along +z. */
function cladding(kit: Kit, w: number, h: number, x: number, z: number, ry: number, color: string, foot: string, each = 1.25) {
  kit.at(x, 0, z, ry, () => {
    const n = Math.max(1, Math.round(w / each)), p = w / n;
    kit.box('plain', '#6f726c', w, h - 0.35, 0.02, 0, 0.35 + (h - 0.35) / 2, 0.012);
    for (let i = 0; i < n; i++) for (const [y0, y1] of [[0.4, h * 0.52], [h * 0.52, h]]) kit.box('plaster', color, p - 0.03, y1 - y0 - 0.03, 0.05, (i + 0.5 - n / 2) * p, (y0 + y1) / 2, 0.03);
    kit.box('concrete', foot, w + 0.06, 0.9, 0.09, 0, -0.05, 0.03);
  });
}
/** A flat roof: parapet, cap, and the things that hum. */
function flatRoof(kit: Kit, w: number, d: number, y: number, z: number, color: string, cap: string) {
  kit.box('concrete', '#8f8d85', w - 0.2, 0.08, d - 0.2, 0, y - 0.02, z);
  for (const s of [-1, 1]) { kit.box('plaster', color, w + 0.06, 0.42, 0.16, 0, y + 0.17, z + s * (d / 2 - 0.05)); kit.box('metal', cap, w + 0.16, 0.05, 0.26, 0, y + 0.4, z + s * (d / 2 - 0.05)); kit.box('plaster', color, 0.16, 0.42, d, s * (w / 2 - 0.05), y + 0.17, z); kit.box('metal', cap, 0.26, 0.05, d + 0.16, s * (w / 2 - 0.05), y + 0.4, z); }
}
function condenser(kit: Kit, x: number, y: number, z: number, ry = 0) {
  kit.at(x, y, z, ry, () => {
    for (const s of [-1, 1]) kit.box('metal', '#6d7370', 0.1, 0.12, 0.6, s * 0.45, 0.06, 0);
    kit.box('plain', '#d3d5cf', 1.2, 0.9, 0.5, 0, 0.57, 0); kit.cyl('plain', '#4a4f4e', 0.33, 0.33, 0.03, -0.18, 0.58, 0.252, { rx: Math.PI / 2, seg: 22 });
    kit.fine(() => { for (let i = 1; i < 5; i++) kit.geo('metal', '#c6cac6', new TorusGeometry(i * 0.078, 0.007, 4, 22), -0.18, 0.58, 0.275); for (let i = 0; i < 3; i++) kit.box('metal', '#c6cac6', 0.64, 0.012, 0.012, -0.18, 0.58, 0.278, { rz: (i * Math.PI) / 3 }); for (let i = 0; i < 6; i++) kit.box('plain', '#aeb1ab', 0.28, 0.02, 0.02, 0.4, 0.3 + i * 0.1, 0.255); });
  });
}
const GOODS = ['#c8452f', '#e0b04a', '#3f7fa0', '#5d8f3c', '#efe9da', '#d98b80', '#7a5a8c', '#e2812f', '#4f9a8c'];
/** A shop window with a shop behind it: shelves, a lit ceiling and everything on them. Opening from `x0` to `x1`, face at z. */
function shopWindow(kit: Kit, x0: number, x1: number, z: number, deep: number, high: number, frame: string, door?: number) {
  const w = x1 - x0, mid = (x0 + x1) / 2, sill = 0.32;
  kit.box('plaster', '#f0ecdf', w, high, 0.04, mid, high / 2, z - deep + 0.03); kit.box('plaster', '#cfc9ba', w, 0.06, deep, mid, 0.07, z - deep / 2); kit.box('plaster', '#f0ecdf', w, 0.04, deep, mid, high - 0.02, z - deep / 2);
  for (let i = 0; i < Math.round(w / 1.6); i++) kit.box('glow', '#fffaf0', 1.2, 0.03, 0.14, x0 + 0.8 + i * 1.6, high - 0.06, z - deep * 0.45);
  // The back wall is all fridges; the racks in front are as high as your chest
  const nb = Math.round(w / 0.85), b = w / nb;
  for (let i = 0; i < nb; i++) { const x = x0 + (i + 0.5) * b; kit.box('glow', '#eef3f2', b - 0.07, high - 0.75, 0.03, x, 0.3 + (high - 0.75) / 2, z - deep + 0.07); kit.box('metal', '#9fa5a2', 0.05, high - 0.6, 0.07, x - b / 2, 0.3 + (high - 0.75) / 2, z - deep + 0.1); }
  kit.fine(() => {
    for (let i = 0; i < nb; i++) for (let r = 0; r < 4; r++) { const x = x0 + (i + 0.5) * b, y = 0.42 + r * 0.4; kit.box('metal', '#b9beba', b - 0.1, 0.02, 0.1, x, y - 0.01, z - deep + 0.14); for (let k = 0; k < 5; k++) kit.cyl('plain', pick(GOODS, i * 3 + r * 5 + (k >> 1)), 0.05, 0.055, 0.2 + ((i + r) % 2) * 0.05, x + (k - 2) * (b - 0.2) / 5, y + 0.11, z - deep + 0.15, { seg: 7 }); }
    const nr = Math.floor((w - 0.6) / 1.25);
    for (let i = 0; i < nr; i++) { const x = x0 + 0.8 + i * ((w - 0.6) / nr); if (door !== undefined && Math.abs(x - door) < 1.1) continue; kit.box('plain', '#dcd9cf', 1, 1.15, 0.05, x, 0.68, z - 0.62); for (let r = 0; r < 3; r++) { kit.box('plain', '#dcd9cf', 1, 0.025, 0.3, x, 0.36 + r * 0.34, z - 0.47); for (let k = 0; k < 6; k++) kit.box('plain', pick(GOODS, i * 7 + r * 4 + k), 0.13, 0.17 + ((k + i) % 3) * 0.03, 0.16, x - 0.41 + k * 0.164, 0.47 + r * 0.34, z - 0.45); } }
  });
  // Glass in a frame, set back from the wall
  const at = z - 0.14, panes = Math.round(w / 1.45), p = w / panes;
  for (let i = 0; i < panes; i++) { const x = x0 + (i + 0.5) * p, open = door !== undefined && Math.abs(x - door) < p / 2; kit.box('clear', '#a9c3c6', p - 0.05, high - (open ? 0.12 : sill) - 0.1, 0.02, x, (high + (open ? 0.12 : sill)) / 2, at); }
  for (let i = 0; i <= panes; i++) kit.box('metal', frame, 0.06, high - 0.1, 0.11, x0 + i * p, high / 2 + 0.05, at);
  kit.box('metal', frame, w, 0.1, 0.13, mid, high - 0.05, at); kit.box('metal', frame, w, 0.06, 0.1, mid, 2.2, at);
  for (const [a, c] of door === undefined ? [[x0, x1]] : [[x0, door - p / 2], [door + p / 2, x1]]) if (c - a > 0.1) { kit.box('concrete', '#8e8b82', c - a, sill, 0.2, (a + c) / 2, sill / 2, at); kit.box('metal', frame, c - a, 0.05, 0.24, (a + c) / 2, sill + 0.01, at + 0.01); }
  if (door !== undefined) { kit.box('metal', frame, 0.05, 2.1, 0.07, door, 1.14, at + 0.03); for (const s of [-1, 1]) kit.cyl('metal', '#dfe2de', 0.014, 0.014, 0.5, door + s * 0.1, 1.15, at + 0.08, { seg: 7 }); kit.box('plain', '#34383a', 0.34, 0.1, 0.1, door, 2.3, at + 0.08); }
  kit.solid(w, high, 0.2, mid, high / 2, at);
}
/** The walls round the back and sides, with the serving window's office let into the front. Its front wall is the caller's. */
function shell(kit: Kit, c: Counter, at: number, b: { w: number; h: number; d: number }, wall: string, foot: string, trim: string) {
  const deep = 1.9, high = 2.5, x = c.x - at;
  kit.box('plaster', wall, b.w - 0.06, b.h, b.d - deep, 0, b.h / 2, -deep / 2, { solid: true });
  cladding(kit, b.w, b.h, 0, -b.d / 2, Math.PI, wall, foot); for (const s of [-1, 1]) { cladding(kit, b.d, b.h, s * b.w / 2, 0, (s * Math.PI) / 2, wall, foot); kit.box('plaster', wall, 0.12, b.h, deep, s * (b.w / 2 - 0.06), b.h / 2, (b.d - deep) / 2, { solid: true }); }
  kit.at(x, 0, b.d / 2, 0, () => office(kit, c, deep, high, wall, trim, 'plaster'));
  kit.box('plaster', wall, b.w - 0.1, b.h - high, deep, 0, (b.h + high) / 2, (b.d - deep) / 2);
  return { deep, high, x };
}
const bollard = (kit: Kit, x: number, z: number) => kit.stand(x, z, 0, () => { kit.cyl('metal', '#d9b23a', 0.055, 0.055, 1.1, 0, 0.42, 0, { seg: 12, solid: true, thin: true }); kit.geo('metal', '#d9b23a', new SphereGeometry(0.055, 12, 6), 0, 0.97, 0); for (const y of [0.5, 0.75]) kit.cyl('plain', '#26282a', 0.058, 0.058, 0.1, 0, y, 0, { seg: 12 }); });

/** Open all hours. The brightest thing on the coast after dark. */
export function konbini(kit: Kit) {
  const w = 13, d = 7.6, h = 3.3, WALL = '#e6e1d3', GREEN = '#2f7d5c', c = COUNTERS.konbini!;
  lot(kit, { w: 19.5, d: 8.9, z: 3.9, bays: { n: 6, x: 0, z: 5.1, long: 4.5 }, kerb: ['left', 'right'] });
  kit.at(0, 0, -4, 0, () => {
    const f = d / 2, { deep, high, x } = shell(kit, c, 0, { w, h, d }, WALL, '#77756d', GREEN), l = x - c.w / 2;
    shopWindow(kit, -w / 2 + 0.12, l, f, deep, high, '#b9bfbb', -1.1);
    kit.box('plaster', WALL, w / 2 - 0.12 - x - c.w / 2, high, 0.16, (w / 2 - 0.12 + x + c.w / 2) / 2, high / 2, f - 0.08, { solid: true });
    // A step up along the front, under a deep canopy
    kit.box('concrete', '#b7b2a5', w + 0.5, 0.6, 1.25, 0, -0.19, f + 0.6); kit.solid(w + 0.5, 0.11, 1.25, 0, 0.055, f + 0.6); for (let i = 0; i < 9; i++) kit.box('plain', '#a39e92', 0.012, 0.012, 1.2, -w / 2 + i * 1.6, 0.106, f + 0.6);
    kit.fine(() => { kit.box('plain', '#3c4a44', 1.5, 0.02, 0.8, -1.1, 0.12, f + 0.5); for (let i = 0; i < 7; i++) kit.box('plain', '#55685f', 1.4, 0.008, 0.03, -1.1, 0.134, f + 0.2 + i * 0.1); });
    kit.box('plain', '#dcdad0', w + 0.5, 0.06, 1.3, 0, 2.62, f + 0.6); for (let i = 0; i < 8; i++) kit.cyl('glow', '#fff8e8', 0.11, 0.11, 0.02, -5.6 + i * 1.6, 2.583, f + 0.7, { seg: 16 });
    // The lit band everyone steers by, turned round the corners
    const band = (y: number, tall: number, out: number, color: string, mat: 'glow' | 'plain' = 'plain') => { const r = 0.24, W = w / 2 + 0.3 + out, D = 0.66 + out, s = new Shape(); s.moveTo(-W, -0.7); s.lineTo(-W, D - r); s.quadraticCurveTo(-W, D, -W + r, D); s.lineTo(W - r, D); s.quadraticCurveTo(W, D, W, D - r); s.lineTo(W, -0.7); s.closePath(); kit.geo(mat, color, new ExtrudeGeometry(s, { depth: tall, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2).scale(1, 1, -1).translate(0, y, f + 0.6)); };
    flip(kit, () => { band(2.66, 1.02, 0, '#f6f3e8', 'glow'); band(2.64, 0.07, 0.025, '#9da39f'); band(3.66, 0.07, 0.025, '#9da39f'); band(3.4, 0.16, 0.012, GREEN); band(2.8, 0.1, 0.012, '#d9782f'); });
    board(kit, 'konbini', 'マルハマ', -3, 3.15, f + 1.3, 3, '#f4f1e6', GREEN, 0.38); kit.cyl('plain', GREEN, 0.26, 0.26, 0.05, -5.1, 3.15, f + 1.29, { rx: Math.PI / 2, seg: 28 }); kit.cyl('plain', '#f6f3e8', 0.19, 0.19, 0.055, -5.1, 3.15, f + 1.292, { rx: Math.PI / 2, seg: 28 }); kit.cyl('plain', '#d9782f', 0.1, 0.1, 0.06, -5.1, 3.15, f + 1.294, { rx: Math.PI / 2, seg: 24 });
    for (const q of [-4, 0, 4]) kit.lamp(q, 2, f + 1.6, 1.1);
    flatRoof(kit, w, d - 0.3, h + 0.08, -0.15, WALL, STEEL); condenser(kit, 2.6, h + 0.1, -1.6, 0.05); condenser(kit, 4.2, h + 0.1, -1.6); condenser(kit, -3.4, h + 0.1, -2.1, Math.PI / 2);
    kit.cyl('metal', '#aeb3af', 0.16, 0.16, 0.7, 0.4, h + 0.4, -2, { seg: 12 }); kit.cyl('metal', '#aeb3af', 0.26, 0.2, 0.14, 0.4, h + 0.8, -2, { seg: 12 });
    downpipe(kit, -w / 2 - 0.1, h, f - 0.2, 0.1); kit.at(3.4, 0, -d / 2 - 0.35, Math.PI, () => gasBottles(kit, 0));
    // Out the front: capsules, bins, an ashtray
    kit.at(0, 0.11, 0, 0, () => { capsules(kit, l - 0.5, f + 0.3); bins(kit, -5.3, f + 0.36); kit.fine(() => { kit.cyl('metal', '#8f9693', 0.12, 0.12, 0.72, -2.9, 0.36, f + 0.4, { seg: 14 }); kit.cyl('metal', '#3a3d3e', 0.1, 0.1, 0.02, -2.9, 0.73, f + 0.4, { seg: 14 }); }); });
  });
  // The sign by the road
  kit.stand(-9, 7.4, 0.25, () => {
    kit.cyl('concrete', '#a9a498', 0.3, 0.36, 0.5, 0, 0, 0, { seg: 18 }); kit.cyl('metal', '#c9cdc9', 0.1, 0.13, 5.4, 0, 2.7, 0, { seg: 14, solid: true }); kit.geo('metal', '#c9cdc9', new SphereGeometry(0.11, 12, 8), 0, 5.4, 0);
    for (const r of [0, Math.PI]) kit.at(0, 0, 0, r, () => { board(kit, 'konbiniTall', 'マルハマ', 0, 4.6, 0.17, 1.9, '#f4f1e6', GREEN, 0.9); board(kit, 'konbiniP', 'P 24時間', 0, 3.6, 0.17, 1.9, GREEN, '#fff', 0.5); });
    for (const y of [4.02, 5.18]) kit.box('plain', '#d9782f', 2.14, 0.09, 0.44, 0, y, 0);
  });
  for (const q of [-4.9, -1.9]) banner(kit, q > -2 ? 5 : 2, q - 2.5, 8, 0.2);
  rack(kit, -8.3, -2.2); bicycle(kit, -8.3, -2.2, 1.45, '#b8b4a2'); bench(kit, 7.9, -1.4, 0);
}
/** Shapes drawn from above and stood up come out inside out; turn them back. */
function flip(kit: Kit, fn: () => void) {
  const geo = kit.geo; kit.geo = (m, c, g, ...rest) => { g = g.index ? g.toNonIndexed() : g; const a = g.attributes; for (const k of Object.keys(a)) { const s = a[k].itemSize, v = a[k].array; for (let i = 0; i < v.length; i += s * 3) for (let j = 0; j < s; j++) { const t = v[i + s + j]; v[i + s + j] = v[i + 2 * s + j]; v[i + 2 * s + j] = t; } } g.computeVertexNormals(); geo.call(kit, m, c, g, ...rest); };
  try { fn(); } finally { delete (kit as Partial<Kit>).geo; }
}
function rack(kit: Kit, x: number, z: number) { kit.stand(x, z, 0, () => kit.fine(() => { for (let i = 0; i < 3; i++) { kit.geo('metal', '#9da39f', new TorusGeometry(0.3, 0.02, 6, 14, Math.PI), 0, 0.3, -0.6 + i * 0.6, { ry: Math.PI / 2 }); for (const s of [-1, 1]) kit.cyl('metal', '#9da39f', 0.02, 0.02, 0.34, 0, 0.14, -0.6 + i * 0.6 + s * 0.3, { seg: 6 }); } })); }
/** One for cans, one for paper, one for everything else. */
function bins(kit: Kit, x: number, z: number) {
  for (let i = 0; i < 3; i++) kit.at(x + i * 0.62, 0, z, 0, () => {
    kit.box('metal', '#b9beba', 0.56, 1, 0.5, 0, 0.53, 0); kit.box('plain', ['#3f7fa0', '#c8574a', '#5d8f3c'][i], 0.565, 0.22, 0.505, 0, 0.9, 0); kit.solid(0.56, 1, 0.5, 0, 0.5, 0); kit.box('metal', '#8b918e', 0.58, 0.04, 0.52, 0, 1.04, 0);
    if (i) kit.box('plain', '#1f2224', 0.34, 0.1, 0.02, 0, 0.9, 0.256); else for (const s of [-1, 1]) kit.cyl('plain', '#1f2224', 0.07, 0.07, 0.02, s * 0.12, 0.9, 0.256, { rx: Math.PI / 2, seg: 16 });
    kit.box('plain', '#efece2', 0.3, 0.14, 0.01, 0, 0.62, 0.256); kit.box('metal', '#8b918e', 0.5, 0.02, 0.01, 0, 0.3, 0.254);
  });
}
/** Two of them, one on top of the other, full of little plastic eggs. */
function capsules(kit: Kit, x: number, z: number) {
  kit.at(x, 0, z, 0, () => {
    kit.solid(0.62, 1.45, 0.5, 0, 0.75, 0);
    for (const [k, color] of [[0, '#d5402f'], [1, '#e0a63c']] as const) kit.at(0, 0.06 + k * 0.7, 0, 0, () => {
      kit.box('plain', color, 0.58, 0.3, 0.46, 0, 0.15, 0); kit.box('plain', color, 0.58, 0.05, 0.46, 0, 0.67, 0); kit.box('plain', color, 0.56, 0.36, 0.03, 0, 0.47, -0.21);
      for (const s of [-1, 1]) for (const t of [-1, 1]) kit.box('plain', color, 0.03, 0.4, 0.03, s * 0.275, 0.47, t * 0.215);
      kit.fine(() => { for (let i = 0; i < 24; i++) kit.geo('plain', ['#f3efe4', '#3c78b8', '#d5402f', '#4c9a5c', '#e9b53a', '#d98b80'][(i * 5 + k) % 6], new SphereGeometry(0.052, 8, 6), -0.21 + (i % 5) * 0.105, 0.355 + Math.floor(i / 10) * 0.085, i % 10 < 5 ? 0.12 : 0.01); });
      kit.cyl('metal', '#d6d9d4', 0.075, 0.075, 0.03, 0.02, 0.17, 0.24, { rx: Math.PI / 2, seg: 18 }); kit.box('metal', '#b9bdb8', 0.12, 0.025, 0.03, 0.02, 0.17, 0.265); kit.box('plain', '#2c2d30', 0.13, 0.1, 0.02, -0.19, 0.1, 0.232); kit.box('plain', '#f6f1e2', 0.12, 0.13, 0.012, 0.2, 0.16, 0.232);
    });
    kit.lamp(0, 1.2, 0.8, 0.35);
  });
}

const RED = '#c9482b', CREAM = '#eeeade', BLUE = '#2f6b8c';
/** Somebody will come out and wave you in, and wave you back into the road afterwards. */
export function petrol(kit: Kit) {
  const c = COUNTERS.petrol!;
  lot(kit, { w: 20, d: 15, x: -0.4, z: 0.6, of: 'concrete', color: '#b0ada3', kerb: ['left', 'back'] });
  kit.at(0, 0, -5.4, 0, () => {
    const w = 8.4, h = 3.1, d = 4, f = d / 2, { high, x } = shell(kit, c, 0, { w, h, d }, CREAM, '#6f7674', BLUE), l = x - c.w / 2;
    // Workshop shutter, door, and a window with the tins stacked in it
    kit.box('plaster', CREAM, l + w / 2 - 0.12, high, 0.14, (l - w / 2 + 0.12) / 2, high / 2, f - 0.11, { solid: true }); kit.box('plaster', CREAM, w / 2 - 0.12 - x - c.w / 2, high, 0.16, (w / 2 - 0.12 + x + c.w / 2) / 2, high / 2, f - 0.08, { solid: true });
    sash(kit, 2.3, 1.4, -2.75, 1.55, f - 0.02, { panes: 2, frame: STEEL }); kit.box('metal', STEEL, 2.5, 0.06, 0.2, -2.75, 0.82, f + 0.05); sash(kit, 1.05, 2.1, -0.55, 1.13, f - 0.02, { panes: 1, frame: STEEL }); kit.box('concrete', '#b7b2a5', 1.5, 0.5, 0.7, -0.55, -0.13, f + 0.35);
    kit.fine(() => { for (let i = 0; i < 10; i++) kit.cyl('plain', pick(['#c8452f', '#e0b04a', '#2f6b8c'], i), 0.1, 0.1, 0.24, -3.6 + (i % 5) * 0.42, 1.02 + Math.floor(i / 5) * 0.27, f - 0.25, { seg: 12 }); });
    // Low roof with a deep edge, blue over cream
    kit.box('plain', BLUE, w + 0.9, 0.3, d + 1, 0, h + 0.12, 0.12); kit.box('metal', '#d5d8d2', w + 0.96, 0.05, d + 1.06, 0, h + 0.28, 0.12); kit.box('metal', '#d5d8d2', w + 0.94, 0.04, d + 1.04, 0, h - 0.04, 0.12); kit.box('plain', '#dcdad0', w + 0.7, 0.03, d + 0.8, 0, h - 0.06, 0.12);
    condenser(kit, 2.6, h + 0.3, -0.8); kit.cyl('metal', '#aeb3af', 0.07, 0.07, 0.9, -2.4, h + 0.7, -1, { seg: 10 }); kit.cyl('metal', '#aeb3af', 0.13, 0.1, 0.08, -2.4, h + 1.16, -1, { seg: 10 });
    downpipe(kit, w / 2 + 0.08, h, f - 0.25, 0.1); kit.lamp(0, 2, 3, 0.8);
  });
  canopy(kit, 13, 7, 0, 2, 4.5);
  for (const x of [-2.9, 2.9]) island(kit, x, 2);
  // Trench round the filling area, and where to stop
  kit.lie(() => { for (const z of [-2.1, 6.2]) kit.box('metal', '#565c5b', 13.4, 0.016, 0.18, 0, 0.038, z); for (const x of [-6.7, 6.7]) kit.box('metal', '#565c5b', 0.18, 0.016, 8.4, x, 0.038, 2.05); for (const x of [-4.6, -1.2, 1.2, 4.6]) kit.box('plain', '#e2c04a', 0.1, 0.012, 3.6, x, 0.04, 2); });
  tyres(kit, 7.4, -4.6); airPost(kit, 8, -1.2);
  kit.stand(6.3, -3.2, 0.2, () => { for (const [x, col] of [[0, '#2f5f86'], [0.66, '#a8432e']] as const) { kit.cyl('metal', col, 0.29, 0.29, 0.86, x, 0.45, 0, { seg: 22, solid: true }); for (const y of [0.05, 0.32, 0.6, 0.87]) kit.geo('metal', col, new TorusGeometry(0.292, 0.014, 5, 24).rotateX(Math.PI / 2), x, y, 0); } });
  vendingMachine(kit, -5.3, -4.1, '#c8372d', 0); bollard(kit, -6, -3.1); bollard(kit, 9.2, 2.6);
  // The tall one by the road
  kit.stand(-9.3, 6.6, Math.PI / 2, () => {
    kit.cyl('concrete', '#a9a498', 0.34, 0.4, 0.5, 0, 0, 0, { seg: 18 }); for (const s of [-1, 1]) kit.cyl('metal', '#c9ccc6', 0.08, 0.1, 6.8, s * 0.55, 3.4, 0, { seg: 12 }); kit.solid(1.3, 6, 0.3, 0, 3, 0);
    for (const r of [0, Math.PI]) kit.at(0, 0, 0, r, () => { board(kit, 'petrolTall', '給油', 0, 6, 0.16, 2, RED, '#fff', 1.2); board(kit, 'petrolPrice1', 'レギュラー 168', 0, 4.9, 0.16, 2, '#22282c', '#ffd27a', 0.42); board(kit, 'petrolPrice2', '軽油 147', 0, 4.35, 0.16, 2, '#22282c', '#9fe0a0', 0.42); board(kit, 'petrolPrice3', '灯油 112', 0, 3.8, 0.16, 2, '#22282c', '#f3efe4', 0.42); });
    kit.box('plain', BLUE, 2.34, 0.1, 0.46, 0, 6.74, 0);
  });
}
/** A roof on posts, thin at the edge, lit from underneath. */
function canopy(kit: Kit, w: number, d: number, x: number, z: number, y: number) {
  kit.at(x, 0, z, 0, () => {
    const slab = (W: number, D: number, r: number, tall: number, at: number, color: string, mat: 'plain' | 'metal' = 'plain') => { const s = new Shape(), a = W / 2, b = D / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); kit.geo(mat, color, new ExtrudeGeometry(s, { depth: tall, bevelEnabled: false, curveSegments: 7 }).rotateX(-Math.PI / 2).translate(0, at, 0)); };
    slab(w - 0.5, d - 0.5, 0.5, 0.1, y, '#d8d6cb'); slab(w, d, 0.6, 0.16, y + 0.1, CREAM); slab(w + 0.05, d + 0.05, 0.62, 0.3, y + 0.26, RED); slab(w, d, 0.6, 0.18, y + 0.56, CREAM); slab(w + 0.1, d + 0.1, 0.64, 0.045, y + 0.74, '#b9beba', 'metal');
    for (let i = 1; i < 9; i++) kit.box('plain', '#bcb9ad', 0.03, 0.014, d - 0.7, -w / 2 + (w * i) / 9, y - 0.004, 0);
    for (const u of [-4.2, 0, 4.2]) for (const v of [-1.7, 1.7]) { kit.box('metal', '#aeb3af', 1.7, 0.07, 0.5, u, y - 0.02, v); kit.box('glow', '#fffaf0', 1.56, 0.02, 0.38, u, y - 0.06, v); }
    for (const u of [-3, 3]) kit.lamp(u, y - 0.3, 0, 1.3);
    kit.solid(w, 0.7, d, 0, y + 0.4, 0);
    for (const s of [-1, 1]) {
      const u = s * 4.9; kit.cyl('metal', '#e2e0d6', 0.15, 0.15, y + 0.9, u, (y - 0.9) / 2, 0, { seg: 20, solid: true }); kit.cyl('metal', '#e2e0d6', 0.34, 0.16, 0.34, u, y - 0.15, 0, { seg: 20 });
      kit.stand(u, 0, 0, () => { kit.cyl('concrete', '#b7b2a5', 0.3, 0.33, 0.6, 0, -0.02, 0, { seg: 20 }); kit.cyl('plain', '#d9b23a', 0.158, 0.158, 0.7, 0, 0.75, 0, { seg: 20 }); for (const q of [0.55, 0.85]) kit.cyl('plain', '#26282a', 0.16, 0.16, 0.14, 0, q, 0, { seg: 20 }); });
      kit.cyl('metal', '#9da39f', 0.035, 0.035, y, u + 0.2, y / 2 - 0.1, 0.05, { seg: 8 });
    }
    board(kit, 'petrol', 'はまさき石油', -3.2, y + 0.41, d / 2 + 0.06, 4.2, RED, CREAM, 0.44);
  });
}
/** A raised island with a pump on it, and a hose hung each side. */
function island(kit: Kit, x: number, z: number) {
  kit.stand(x, z, 0, () => {
    const s = new Shape(), a = 0.55, b = 1.5; s.moveTo(-a, -b); s.lineTo(-a, b); s.absarc(0, b, a, Math.PI, 0, true); s.lineTo(a, -b); s.absarc(0, -b, a, 0, -Math.PI, true);
    flip(kit, () => kit.geo('concrete', '#c9c4b7', new ExtrudeGeometry(s, { depth: 0.48, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 10 }).rotateX(-Math.PI / 2).scale(1, 1, -1).translate(0, -0.33, 0))); kit.solid(1.1, 0.3, 4, 0, 0.03, 0);
    kit.at(0, 0.18, 0, 0, () => {
      kit.box('metal', '#4a5150', 0.98, 0.1, 0.52, 0, 0.05, 0); kit.box('plain', CREAM, 0.94, 0.95, 0.48, 0, 0.56, 0); kit.box('plain', RED, 0.96, 0.24, 0.5, 0, 0.9, 0);
      kit.box('plain', CREAM, 0.94, 0.52, 0.4, 0, 1.28, 0); kit.box('plain', RED, 1, 0.2, 0.5, 0, 1.65, 0); kit.solid(0.95, 1.75, 0.5, 0, 0.87, 0);
      for (const q of [-1, 1]) { kit.box('plain', '#1f2427', 0.74, 0.36, 0.02, 0, 1.3, q * 0.205); kit.fine(() => { for (let r = 0; r < 3; r++) kit.box('glow', r ? '#ffcf7a' : '#a8e0a0', 0.4 - r * 0.06, 0.05, 0.008, 0.1, 1.41 - r * 0.1, q * 0.217); kit.box('plain', '#efece2', 0.5, 0.3, 0.01, 0, 0.5, q * 0.243); kit.box('metal', '#aeb3af', 0.86, 0.015, 0.01, 0, 0.74, q * 0.243); }); }
      // Hoses: up out of the top, down in a loop, and the nozzle back in its holster
      for (const q of [-1, 1]) {
        const X = q * 0.5; kit.box('metal', '#8b918e', 0.07, 0.34, 0.2, X, 0.98, 0.02);
        kit.geo('plain', '#1f2122', new TubeGeometry(new CatmullRomCurve3([new Vector3(q * 0.42, 1.6, 0.06), new Vector3(q * 0.62, 1.66, 0.1), new Vector3(q * 0.72, 1.1, 0.16), new Vector3(q * 0.68, 0.42, 0.12), new Vector3(q * 0.63, 0.5, -0.04), new Vector3(q * 0.58, 0.86, -0.02)]), 26, 0.022, 7));
        kit.at(X + q * 0.07, 0.98, 0, 0, () => { kit.box('plain', q < 0 ? RED : '#e0b04a', 0.06, 0.2, 0.09, 0, 0, 0, { rx: 0.25 }); kit.cyl('metal', '#c3c8c4', 0.014, 0.014, 0.2, 0, 0.12, 0.08, { rx: 0.9, seg: 8 }); kit.geo('plain', '#26282a', new TorusGeometry(0.05, 0.01, 5, 10, Math.PI), 0, -0.02, 0.05, { ry: Math.PI / 2 }); });
      }
    });
    kit.fine(() => { kit.cyl('plain', '#5a8fa8', 0.13, 0.1, 0.22, 0, 0.29, 1.2, { seg: 14 }); kit.cyl('timber', '#b98d60', 0.012, 0.012, 0.5, 0.04, 0.5, 1.2, { rz: -0.25, seg: 6 }); kit.cyl('plain', '#b8342a', 0.075, 0.075, 0.42, 0, 0.39, -1.3, { seg: 14 }); kit.geo('plain', '#b8342a', new SphereGeometry(0.075, 12, 6), 0, 0.6, -1.3); kit.box('metal', '#26282a', 0.1, 0.04, 0.04, 0.02, 0.7, -1.3); });
  });
  for (const s of [-1, 1]) bollard(kit, x, z + s * 2.35);
}
function tyres(kit: Kit, x: number, z: number) {
  kit.stand(x, z, 0, () => {
    const tyre = (X: number, Y: number, Z: number, flat: boolean) => { const g = new TorusGeometry(0.235, 0.085, 9, 24).scale(1, 1, 1.15); if (flat) g.rotateX(Math.PI / 2); else g.rotateY(Math.PI / 2); kit.geo('plain', '#2a2b2c', g, X, Y, Z); };
    for (let i = 0; i < 3; i++) tyre(-0.9, 0.1 + i * 0.19, 0.5, true); for (let i = 0; i < 2; i++) tyre(-0.26, 0.1 + i * 0.19, 0.62, true);
    for (let r = 0; r < 2; r++) { for (const s of [-0.12, 0.12]) kit.cyl('metal', BLUE, 0.02, 0.02, 2.2, 0, 0.42 + r * 0.78, s - 0.3, { rz: Math.PI / 2, seg: 8 }); for (let i = 0; i < 7; i++) tyre(-0.9 + i * 0.3, 0.7 + r * 0.78, -0.3, false); }
    for (const s of [-1.1, 1.1]) for (const t of [-0.5, -0.1]) kit.cyl('metal', BLUE, 0.025, 0.025, 1.9, s, 0.93, t, { seg: 8 }); kit.solid(2.3, 1.8, 0.6, 0, 0.9, -0.3);
  });
}
function airPost(kit: Kit, x: number, z: number) { kit.stand(x, z, -0.4, () => { kit.box('plain', BLUE, 0.3, 1.15, 0.26, 0, 0.58, 0, { thin: true }); kit.box('plain', CREAM, 0.24, 0.2, 0.02, 0, 0.95, 0.135); kit.cyl('plain', '#f3efe4', 0.09, 0.09, 0.03, 0, 1.24, 0, { rx: Math.PI / 2, seg: 18 }); for (let i = 0; i < 4; i++) kit.geo('plain', '#d9782f', new TorusGeometry(0.15 + (i % 2) * 0.012, 0.014, 5, 20), 0, 0.55, 0.15 + i * 0.022); }); }

/** The walls of a shop with an office let into the front of it, `at` off the plot's middle. */
export function around(kit: Kit, c: Counter, at: number, b: { w: number; h: number; d: number; y: number }, mat: 'concrete' | 'corrugated', wall: string, trim: string) {
  const deep = 1.9, high = 2.5, x = c.x - at, top = b.y + b.h / 2, l = x - c.w / 2 + b.w / 2, r = b.w / 2 - x - c.w / 2, z = (b.d - deep) / 2;
  kit.box(mat, wall, b.w, b.h, b.d - deep, 0, b.y, -deep / 2, { solid: true });
  kit.box(mat, wall, l, b.h, deep, -b.w / 2 + l / 2, b.y, z, { solid: true }); kit.box(mat, wall, r, b.h, deep, b.w / 2 - r / 2, b.y, z, { solid: true });
  kit.box(mat, wall, c.w, top - high, deep, x, (top + high) / 2, z);
  kit.at(x, 0, b.d / 2, 0, () => office(kit, c, deep, high, wall, trim, mat));
}
