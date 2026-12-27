import { ExtrudeGeometry, Shape, SphereGeometry, TorusGeometry } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Kit } from './Kit';
import type { BuildMaterial } from './materials';

/**
 * Other people's vehicles, parked or driving. Nose towards +z, wheels on y = 0. Lamps are made of
 * the `head` and `tail` materials given, so that parked ones can be left dark.
 */
export type VehicleKind = 'hatch' | 'kvan' | 'sedan' | 'taxi' | 'ktruck' | 'lorry' | 'bus' | 'motorbike' | 'scooter';
export interface Build { color: string; head: BuildMaterial; tail: BuildMaterial; wheels: boolean; seed?: number }
type P = [z: number, y: number];
interface Plan { L: number; W: number; H: number; r: number; axles: [front: number, rear: number]; colors: string[] }

export const PLANS: Record<VehicleKind, Plan> = {
  hatch: { L: 3.4, W: 1.48, H: 1.62, r: 0.27, axles: [1.13, -1.17], colors: ['#e9e7df', '#a9c3c9', '#d98f7a', '#4f6d7a', '#d8c98f', '#8f9d86'] },
  kvan: { L: 3.4, W: 1.48, H: 1.9, r: 0.27, axles: [1.2, -1.15], colors: ['#eeece5', '#e4e2da', '#b9bfc0', '#7f97a0'] },
  sedan: { L: 4.45, W: 1.68, H: 1.44, r: 0.31, axles: [1.36, -1.3], colors: ['#2f3a45', '#c9ccca', '#6d2f2c', '#e9e7df', '#58656b'] },
  taxi: { L: 4.55, W: 1.68, H: 1.5, r: 0.31, axles: [1.38, -1.32], colors: ['#d9a92f', '#23482f', '#1f2a3a'] },
  ktruck: { L: 3.4, W: 1.48, H: 1.78, r: 0.27, axles: [1.17, -1.03], colors: ['#eeece5', '#dfe4e2', '#5f7f8f'] },
  lorry: { L: 5.4, W: 1.9, H: 2.5, r: 0.36, axles: [1.85, -1.45], colors: ['#e9e7df', '#3f6f8f', '#b85a3c'] },
  bus: { L: 8.6, W: 2.26, H: 2.95, r: 0.44, axles: [2.55, -2.35], colors: ['#efe7d0'] },
  motorbike: { L: 2.05, W: 0.75, H: 1.5, r: 0.31, axles: [0.7, -0.68], colors: ['#8c2f27', '#26303a', '#d8d4c6'] },
  scooter: { L: 1.7, W: 0.66, H: 1.5, r: 0.21, axles: [0.62, -0.56], colors: ['#c9d4cf', '#3f6f5f', '#a93a2e', '#e4d9b8'] },
};
const GLASS = '#26343a', BLACK = '#1f2122', TRIM = '#3a3d3e', CHROME = '#c4c8c6';

/** A side view, pulled out to a width. */
function slab(kit: Kit, mat: BuildMaterial, color: string, pts: P[], w: number, bevel = 0.05, x = 0) {
  const s = new Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  let g = new ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel * 0.7, bevelThickness: bevel, bevelOffset: -bevel * 0.7, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -(w / 2 - bevel)).rotateY(-Math.PI / 2) as ExtrudeGeometry;
  g = toCreasedNormals(g, 0.7) as ExtrudeGeometry;
  kit.geo(mat, color, g, x, 0, 0);
}
/** A pane between two points of the side view. */
function screen(kit: Kit, a: P, b: P, w: number, color = GLASS, out = 0.012) {
  const dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy), s = Math.sign((a[0] + b[0]) / 2) || 1;
  kit.box('plain', color, w, l, 0.02, 0, (a[1] + b[1]) / 2 + (Math.abs(dz) / l) * out, (a[0] + b[0]) / 2 + s * (dy / l) * out, { rx: Math.atan2(dz, dy) });
}
/** One wheel, axle along x. */
export function wheel(kit: Kit, r: number, w: number, x = 0, y = 0, z = 0) {
  kit.cyl('plain', BLACK, r, r, w, x, y, z, { rz: Math.PI / 2, seg: 16 });
  for (const s of [-1, 1]) { kit.cyl('plain', CHROME, r * 0.62, r * 0.55, 0.02, x + s * w * 0.5, y, z, { rz: Math.PI / 2, seg: 12 }); for (let i = 0; i < 4; i++) kit.box('plain', TRIM, 0.012, r * 0.3, 0.05, x + s * (w * 0.5 + 0.012), y + Math.cos(i * 1.57) * r * 0.36, z + Math.sin(i * 1.57) * r * 0.36, { rx: i * 1.57 }); }
}
/** Both wheels of one axle, centred on it. */
export function axle(kit: Kit, kind: VehicleKind) {
  const { W, r } = PLANS[kind], two = kind === 'motorbike' || kind === 'scooter';
  if (!two) { for (const s of [-1, 1]) wheel(kit, r, r * 0.62, s * (W / 2 - r * 0.33)); return; }
  kit.geo('plain', BLACK, new TorusGeometry(r - 0.05, 0.055, 7, 18).rotateY(Math.PI / 2)); kit.cyl('plain', '#8f9492', r * 0.35, r * 0.35, 0.05, 0, 0, 0, { rz: Math.PI / 2, seg: 10 });
  for (let i = 0; i < 5; i++) kit.box('plain', '#8f9492', 0.025, r * 1.5, 0.03, 0, 0, 0, { rx: i * 0.628 });
}

function lights(kit: Kit, b: Build, W: number, front: P, back: P, big = 1) {
  for (const s of [-1, 1]) {
    kit.box('plain', CHROME, 0.3 * big, 0.17 * big, 0.04, s * (W / 2 - 0.24 * big), front[1], front[0]); kit.box(b.head, '#fff1cf', 0.25 * big, 0.13 * big, 0.03, s * (W / 2 - 0.24 * big), front[1], front[0] + 0.025);
    kit.box(b.tail, '#d8241a', 0.13 * big, 0.24 * big, 0.03, s * (W / 2 - 0.12 * big), back[1], back[0] - 0.015); kit.box('plain', '#e8902c', 0.13 * big, 0.08 * big, 0.03, s * (W / 2 - 0.12 * big), back[1] - 0.17 * big, back[0] - 0.015);
  }
}
function plates(kit: Kit, kei: boolean, front: P, back: P) { const c = kei ? '#e3bf3c' : '#eeeee6'; kit.box('plain', c, 0.33, 0.165, 0.02, 0, front[1], front[0]); kit.box('plain', c, 0.33, 0.165, 0.02, 0, back[1], back[0]); }
function arches(kit: Kit, kind: VehicleKind, b: Build) {
  const { W, r, axles } = PLANS[kind];
  for (const z of axles) { for (const s of [-1, 1]) kit.cyl('plain', '#17191a', r * 1.2, r * 1.2, 0.03, s * (W / 2 - 0.012), r + 0.02, z, { rz: Math.PI / 2, seg: 16 }); if (b.wheels) kit.at(0, r, z, 0, () => axle(kit, kind)); }
}
const mirrors = (kit: Kit, W: number, y: number, z: number, c: string) => { for (const s of [-1, 1]) kit.box('plain', c, 0.16, 0.13, 0.09, s * (W / 2 + 0.08), y, z); };
/** A head and shoulders behind the wheel, on the right as everyone's is here. */
function driver(kit: Kit, x: number, y: number, z: number, n: number) {
  kit.geo('plain', ['#51606b', '#a8644a', '#e0d9c6', '#4a5d46'][n % 4], new SphereGeometry(0.2, 9, 6).scale(1, 1.2, 0.65), x, y - 0.3, z); kit.geo('plain', '#c99a78', new SphereGeometry(0.11, 9, 7).scale(0.9, 1.12, 1), x, y, z); kit.geo('plain', '#26211f', new SphereGeometry(0.12, 9, 5, 0, 6.3, 0, 1.5), x, y + 0.03, z - 0.01);
}

const MAKE: Record<VehicleKind, (kit: Kit, b: Build) => void> = {
  hatch(kit, b) {
    slab(kit, 'plain', b.color, [[-1.68, 0.24], [-1.7, 0.82], [-1.62, 0.96], [0.98, 0.96], [1.5, 0.87], [1.67, 0.72], [1.7, 0.24]], 1.46, 0.07);
    slab(kit, 'plain', b.color, [[-1.65, 0.9], [-1.52, 1.5], [-1.4, 1.62], [0.3, 1.63], [0.48, 1.56], [1.08, 0.9]], 1.34, 0.07);
    slab(kit, 'plain', GLASS, [[-1.5, 1.0], [-1.39, 1.46], [-0.58, 1.48], [-0.58, 1.0]], 1.35, 0); slab(kit, 'plain', GLASS, [[-0.5, 1.0], [-0.5, 1.48], [0.32, 1.48], [0.8, 1.0]], 1.35, 0);
    screen(kit, [0.52, 1.52], [1.0, 1.0], 1.2); screen(kit, [-1.55, 1.45], [-1.65, 1.02], 1.16);
    kit.box('plain', TRIM, 1.4, 0.14, 0.06, 0, 0.36, 1.71); kit.box('plain', TRIM, 1.4, 0.16, 0.06, 0, 0.36, -1.7); kit.box('plain', BLACK, 0.72, 0.09, 0.03, 0, 0.6, 1.7);
    lights(kit, b, 1.42, [1.65, 0.74], [-1.7, 0.86]); plates(kit, true, [1.735, 0.42], [-1.72, 0.62]); mirrors(kit, 1.42, 1.04, 0.86, b.color); arches(kit, 'hatch', b);
  },
  kvan(kit, b) {
    slab(kit, 'plain', b.color, [[-1.69, 0.24], [-1.7, 1.02], [1.5, 1.02], [1.69, 0.88], [1.7, 0.24]], 1.46, 0.06);
    slab(kit, 'plain', b.color, [[-1.69, 0.98], [-1.62, 1.78], [-1.5, 1.88], [0.92, 1.89], [1.06, 1.82], [1.56, 0.98]], 1.38, 0.06);
    slab(kit, 'plain', GLASS, [[-1.52, 1.1], [-1.48, 1.66], [-0.52, 1.68], [-0.52, 1.1]], 1.39, 0); slab(kit, 'plain', GLASS, [[-0.44, 1.1], [-0.44, 1.68], [0.4, 1.68], [0.4, 1.1]], 1.39, 0); slab(kit, 'plain', GLASS, [[0.5, 1.1], [0.5, 1.68], [0.94, 1.68], [1.3, 1.1]], 1.39, 0);
    screen(kit, [1.1, 1.76], [1.5, 1.08], 1.24); screen(kit, [-1.64, 1.68], [-1.69, 1.14], 1.18); for (const s of [-1, 1]) kit.box('plain', TRIM, 0.02, 0.025, 1.7, s * 0.735, 0.93, -0.75);
    kit.box('plain', TRIM, 1.4, 0.15, 0.06, 0, 0.35, 1.71); kit.box('plain', TRIM, 1.4, 0.15, 0.06, 0, 0.35, -1.71); lights(kit, b, 1.42, [1.7, 0.74], [-1.71, 0.8]); plates(kit, true, [1.745, 0.4], [-1.73, 0.6]); mirrors(kit, 1.42, 1.18, 1.22, b.color); arches(kit, 'kvan', b);
  },
  sedan(kit, b) {
    slab(kit, 'plain', b.color, [[-2.2, 0.26], [-2.22, 0.78], [-2.12, 0.9], [-1.3, 0.93], [0.95, 0.93], [1.95, 0.83], [2.18, 0.7], [2.22, 0.26]], 1.66, 0.08);
    slab(kit, 'plain', b.color, [[-1.72, 0.88], [-1.1, 1.38], [-0.9, 1.43], [0.1, 1.43], [0.28, 1.37], [1.0, 0.88]], 1.46, 0.08);
    slab(kit, 'plain', GLASS, [[-1.42, 0.97], [-1.03, 1.31], [-0.38, 1.33], [-0.38, 0.97]], 1.47, 0); slab(kit, 'plain', GLASS, [[-0.3, 0.97], [-0.3, 1.33], [0.13, 1.32], [0.72, 0.97]], 1.47, 0);
    screen(kit, [0.33, 1.35], [0.93, 0.95], 1.28); screen(kit, [-1.17, 1.34], [-1.65, 0.95], 1.26); kit.box('plain', CHROME, 0.9, 0.15, 0.03, 0, 0.62, 2.215); kit.box('plain', TRIM, 1.6, 0.12, 0.07, 0, 0.36, 2.21); kit.box('plain', TRIM, 1.6, 0.12, 0.07, 0, 0.36, -2.2);
    lights(kit, b, 1.62, [2.18, 0.66], [-2.21, 0.7]); plates(kit, false, [2.25, 0.42], [-2.225, 0.58]); mirrors(kit, 1.6, 1.0, 0.72, b.color); arches(kit, 'sedan', b);
  },
  taxi(kit, b) { MAKE.sedan(kit, b); kit.box('plain', '#efece0', 1.48, 0.1, 1.7, 0, 0.96, -0.4); kit.box(b.head, '#fff0c4', 0.42, 0.14, 0.16, 0, 1.52, -0.25); for (const s of [-1, 1]) kit.box('plain', '#f0ede2', 0.012, 0.09, 3.6, s * 0.835, 0.66, 0); },
  ktruck(kit, b) {
    slab(kit, 'plain', b.color, [[0.42, 0.3], [0.42, 1.68], [0.52, 1.76], [1.02, 1.77], [1.16, 1.7], [1.62, 0.98], [1.7, 0.86], [1.7, 0.26]], 1.44, 0.06);
    slab(kit, 'plain', GLASS, [[0.56, 1.02], [0.56, 1.6], [0.98, 1.6], [1.36, 1.02]], 1.45, 0); screen(kit, [1.2, 1.64], [1.6, 1.02], 1.26); kit.box('plain', GLASS, 1.1, 0.42, 0.02, 0, 1.4, 0.41);
    kit.box('plain', TRIM, 1, 0.2, 2.9, 0, 0.42, -0.2); kit.box('plain', b.color, 1.44, 0.08, 2.08, 0, 0.64, -0.66); for (const s of [-1, 1]) kit.box('plain', b.color, 0.035, 0.3, 2.08, s * 0.71, 0.82, -0.66); kit.box('plain', b.color, 1.44, 0.3, 0.035, 0, 0.82, -1.69);
    const n = b.seed ?? 0; if (n % 3 === 0) for (let i = 0; i < 6; i++) kit.box('plain', i % 4 ? '#d8b23c' : '#5f8a4c', 0.42, 0.28, 0.6, -0.46 + (i % 3) * 0.46, 0.83, -0.25 - Math.floor(i / 3) * 0.7); else if (n % 3 === 1) { kit.box('plain', '#4f7d8c', 1.38, 0.5, 1.9, 0, 0.95, -0.65); } else for (let i = 0; i < 5; i++) kit.cyl('timber', '#a5835c', 0.09, 0.09, 2.3, -0.5 + i * 0.22, 0.8 + (i % 2) * 0.13, -0.75, { rx: Math.PI / 2, seg: 7 });
    lights(kit, b, 1.42, [1.7, 0.7], [-1.71, 0.56], 0.85); plates(kit, true, [1.735, 0.42], [-1.72, 0.5]); mirrors(kit, 1.42, 1.2, 1.24, TRIM); arches(kit, 'ktruck', b);
  },
  lorry(kit, b) {
    slab(kit, 'plain', '#ebe8de', [[1.2, 0.42], [1.2, 1.98], [1.32, 2.08], [2.2, 2.08], [2.36, 1.98], [2.68, 1.15], [2.7, 0.42]], 1.8, 0.07); slab(kit, 'plain', GLASS, [[1.42, 1.28], [1.42, 1.86], [2.14, 1.86], [2.4, 1.28]], 1.81, 0); screen(kit, [2.4, 1.9], [2.65, 1.26], 1.6);
    kit.box('plain', TRIM, 1.1, 0.28, 5, 0, 0.62, -0.1); kit.box('plain', b.color, 1.9, 1.68, 3.75, 0, 1.63, -0.78); for (const s of [-1, 1]) { kit.box('plain', '#efe9da', 0.012, 0.42, 3.2, s * 0.956, 1.85, -0.78); kit.box('plain', TRIM, 0.05, 0.2, 1.6, s * 0.85, 0.55, 0.1); } kit.box('plain', CHROME, 0.03, 1.5, 0.03, 0, 1.6, -2.67);
    lights(kit, b, 1.76, [2.7, 0.78], [-2.62, 0.7]); plates(kit, false, [2.72, 0.55], [-2.64, 0.6]); mirrors(kit, 1.86, 1.55, 2.5, TRIM); arches(kit, 'lorry', b);
  },
  bus(kit, b) {
    // Cream with a green skirt, forty years old and polished every Sunday
    slab(kit, 'plain', b.color, [[-4.25, 1.0], [-4.27, 2.55], [-4.05, 2.86], [3.95, 2.88], [4.2, 2.6], [4.29, 1.0]], 2.24, 0.12); slab(kit, 'plain', '#3f6b56', [[-4.27, 0.4], [-4.28, 1.12], [4.3, 1.12], [4.3, 0.4]], 2.26, 0.06); kit.box('plain', '#c65a35', 2.275, 0.1, 8.5, 0, 1.2, 0);
    for (let i = 0; i < 7; i++) if (i !== 1) for (const s of [-1, 1]) kit.box('plain', GLASS, 0.02, 0.82, 0.98, s * 1.115, 1.95, 3.1 - i * 1.13);
    kit.box('plain', GLASS, 0.02, 1.95, 0.86, 1.12, 1.45, 1.95); for (const z of [1.72, 2.16]) kit.box('plain', CHROME, 0.03, 1.9, 0.03, 1.13, 1.45, z); // doors on the left, as you face forward
    screen(kit, [4.22, 2.42], [4.31, 1.4], 2.0); screen(kit, [-4.27, 2.45], [-4.28, 1.55], 1.7); kit.box(b.head, '#fff3d4', 1.3, 0.26, 0.05, 0, 2.62, 4.17); kit.box('plain', '#2b2f30', 0.8, 0.13, 0.02, 0, 2.62, 4.2);
    kit.box('plain', CHROME, 2.2, 0.2, 0.1, 0, 0.52, 4.3); kit.box('plain', CHROME, 2.2, 0.2, 0.1, 0, 0.52, -4.28); kit.box('plain', '#d5cfba', 1.4, 0.16, 1.8, 0, 2.94, -1.4);
    lights(kit, b, 2.2, [4.3, 0.86], [-4.29, 0.9], 1.15); plates(kit, false, [4.36, 0.62], [-4.34, 0.66]); for (const s of [-1, 1]) { kit.box('plain', TRIM, 0.05, 0.05, 0.4, s * 1.08, 2.3, 4.4); kit.box('plain', TRIM, 0.2, 0.36, 0.06, s * 1.1, 2.1, 4.58); }
    driver(kit, -0.62, 1.92, 4.05, 2); arches(kit, 'bus', b);
  },
  motorbike(kit, b) {
    const c = b.color;
    kit.geo('plain', c, new SphereGeometry(0.2, 11, 8).scale(0.72, 0.68, 1.35), 0, 0.86, 0.14); kit.box('plain', '#2a2422', 0.25, 0.09, 0.72, 0, 0.82, -0.42); kit.box('plain', '#6f7472', 0.3, 0.32, 0.42, 0, 0.47, 0.03); kit.box('plain', TRIM, 0.07, 0.07, 0.75, 0, 0.62, -0.3); kit.cyl('plain', CHROME, 0.045, 0.055, 0.95, 0.16, 0.34, -0.42, { rx: Math.PI / 2, seg: 8 });
    for (const s of [-1, 1]) { kit.cyl('plain', CHROME, 0.022, 0.022, 0.72, s * 0.09, 0.62, 0.6, { rx: -0.42, seg: 6 }); kit.box('plain', TRIM, 0.02, 0.05, 0.02, s * 0.33, 1.14, 0.42); kit.cyl('plain', '#30353a', 0.06, 0.06, 0.015, s * 0.33, 1.2, 0.42, { rx: Math.PI / 2, seg: 9 }); }
    kit.box('plain', TRIM, 0.68, 0.03, 0.03, 0, 1.04, 0.4); kit.box('plain', c, 0.14, 0.03, 0.5, 0, 0.66, -0.7); kit.box('plain', c, 0.12, 0.03, 0.42, 0, 0.64, 0.72); kit.cyl(b.head, '#fff1cf', 0.09, 0.09, 0.05, 0, 0.9, 0.6, { rx: Math.PI / 2, seg: 12 }); kit.box(b.tail, '#d8241a', 0.16, 0.08, 0.03, 0, 0.77, -0.84); kit.box('plain', '#eeeee6', 0.2, 0.14, 0.02, 0, 0.6, -0.86);
    if (b.seed !== undefined) rider(kit, 0.86, b.seed, -0.3); if (b.wheels) for (const z of [0.7, -0.68]) kit.at(0, 0.31, z, 0, () => axle(kit, 'motorbike'));
  },
  scooter(kit, b) {
    const c = b.color;
    kit.box('plain', c, 0.3, 0.32, 0.72, 0, 0.55, -0.38); kit.box('plain', '#2a2422', 0.28, 0.09, 0.6, 0, 0.75, -0.32); kit.box('plain', TRIM, 0.32, 0.07, 0.5, 0, 0.3, 0.12); kit.box('plain', c, 0.38, 0.62, 0.09, 0, 0.62, 0.42, { rx: -0.24 }); kit.box('plain', c, 0.17, 0.06, 0.36, 0, 0.48, 0.62); kit.box('plain', TRIM, 0.6, 0.04, 0.04, 0, 1.03, 0.3);
    kit.box('plain', '#a9a294', 0.36, 0.3, 0.32, 0, 0.98, -0.72); kit.box(b.head, '#fff1cf', 0.15, 0.11, 0.04, 0, 0.88, 0.47); kit.box(b.tail, '#d8241a', 0.18, 0.08, 0.03, 0, 0.62, -0.75); kit.box('plain', '#eeeee6', 0.19, 0.12, 0.02, 0, 0.46, -0.76);
    if (b.seed !== undefined) rider(kit, 0.8, b.seed, -0.26); if (b.wheels) for (const z of [0.62, -0.56]) kit.at(0, 0.21, z, 0, () => axle(kit, 'scooter'));
  },
};
/** Someone sitting up straight in a helmet. */
function rider(kit: Kit, seat: number, n: number, z: number) {
  const coat = ['#39505f', '#8a4a35', '#c9bb96', '#4b5a44', '#3a3c40'][n % 5], legs = ['#2f343a', '#5a5246', '#3c4a5a'][n % 3], lid = ['#eeece4', '#b8402f', '#2d3a44', '#e0b23c'][n % 4];
  kit.geo('plain', coat, new SphereGeometry(0.2, 11, 9).scale(0.98, 1.55, 0.7), 0, seat + 0.3, z + 0.03, { rx: 0.14 });
  const limb = (c: string, r: number, a: [number, number, number], b: [number, number, number]) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); kit.cyl('plain', c, r * 0.85, r, l + r, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, { rx: Math.atan2(d[2], Math.hypot(d[0], d[1])) * 1, rz: -Math.atan2(d[0], d[1]), seg: 7 }); };
  for (const s of [-1, 1]) { limb(coat, 0.055, [s * 0.2, seat + 0.45, z + 0.06], [s * 0.25, seat + 0.24, z + 0.32]); limb(coat, 0.048, [s * 0.25, seat + 0.24, z + 0.32], [s * 0.28, seat + 0.24, z + 0.6]); limb(legs, 0.08, [s * 0.1, seat + 0.04, z], [s * 0.17, seat, z + 0.4]); limb(legs, 0.06, [s * 0.17, seat, z + 0.4], [s * 0.16, seat - 0.42, z + 0.38]); kit.box('plain', '#2b2623', 0.1, 0.09, 0.24, s * 0.16, seat - 0.47, z + 0.42); }
  kit.geo('plain', '#c99a78', new SphereGeometry(0.1, 9, 7), 0, seat + 0.69, z + 0.1); kit.geo('plain', lid, new SphereGeometry(0.145, 12, 9, 0, 6.3, 0, 1.9).scale(1, 1.05, 1.1), 0, seat + 0.73, z + 0.07); kit.box('plain', '#2b3236', 0.2, 0.07, 0.02, 0, seat + 0.71, z + 0.2);
}

export function vehicle(kit: Kit, kind: VehicleKind, b: Build) { MAKE[kind](kit, b); }
/** Left for the day, handbrake on. */
export function parked(kit: Kit, kind: VehicleKind, n: number, x: number, z: number, ry: number) {
  const { colors, W, L, H } = PLANS[kind];
  kit.at(x, 0.02, z, ry, () => { vehicle(kit, kind, { color: colors[n % colors.length], head: 'plain', tail: 'plain', wheels: true, seed: kind === 'ktruck' ? n : undefined }); kit.solid(W, H * 0.8, L, 0, H * 0.45, 0); });
}
