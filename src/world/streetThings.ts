import { CylinderGeometry, IcosahedronGeometry, SphereGeometry, TorusGeometry } from 'three';
import type { Kit } from './Kit';
import { bill, cloth, upright } from './signs';

/** The small things that gather outside a front door. Local frame: wall behind at -z, street at +z. */

const pick = <T,>(list: readonly T[], n: number) => list[((n % list.length) + list.length) % list.length];
export const GREENS = ['#5f8a3e', '#76994a', '#48703a', '#86a552'], BLOOMS = ['#e9efd2', '#7f95cf', '#c86f94', '#f0e7d6', '#a084c4', '#e8b445'];

/** Marks something as not worth drawing from down the street. */
const small = <A extends unknown[]>(fn: (kit: Kit, ...a: A) => void) => (kit: Kit, ...a: A) => kit.fine(() => fn(kit, ...a));

/** Leaves by the clump. */
export function leafy(kit: Kit, x: number, y: number, z: number, r: number, n: number, color = pick(GREENS, n)) {
  const g = new IcosahedronGeometry(r, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i) / r, b = p.getY(i) / r, c = p.getZ(i) / r, k = 1 + Math.sin(a * 7 + n) * Math.cos(c * 8 + n * 2) * 0.16 + Math.sin(b * 9 + n * 3) * 0.12; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.86, p.getZ(i) * k); }
  kit.geo('turf', color, g, x, y, z);
}
const dot = (kit: Kit, c: string, r: number, x: number, y: number, z: number) => kit.geo('plain', c, new SphereGeometry(r, 5, 4), x, y, z);

/** Pots in a line, no two alike: hydrangeas, ferns, something tall that has got away. */
export const pots = small((kit: Kit, x: number, z: number, n: number, seed: number = 0) => {
  for (let i = 0; i < n; i++) {
    const s = seed * 7 + i * 5, px = x + i * 0.46, pz = z + (s % 3) * 0.09, h = 0.24 + (s % 4) * 0.05, r = 0.13 + (s % 3) * 0.02, big = s % 3 === 0;
    kit.cyl('plain', pick(['#a85d3e', '#8f8b7d', '#5a6f78', '#b4714f', '#3f4a4c'], s), r + 0.03, r * 0.78, h, px, h / 2, pz, { seg: 9 });
    leafy(kit, px, h + (big ? 0.24 : 0.13), pz, big ? 0.27 : 0.19, s);
    if (s % 4 !== 1) for (let k = 0; k < 5; k++) { const a = k * 1.26 + s, R = big ? 0.2 : 0.14; dot(kit, pick(BLOOMS, s >> 1), big ? 0.085 : 0.05, px + Math.cos(a) * R, h + (big ? 0.34 : 0.2) + (k % 2) * 0.07, pz + Math.sin(a) * R); }
  }
});
/** Something climbing the wall, or a post. */
export const creeper = small((kit: Kit, x: number, z: number, h: number, seed: number = 0) => {
  // Spreads as it climbs, in overlapping handfuls flat against the wall
  for (let i = 0, y = 0.1; y < h; i++, y += 0.13) { const w = 0.2 + (y / h) * 0.3; leafy(kit, x + Math.sin(i * 2.4 + seed) * w, y, z - 0.09 + Math.cos(i * 1.3 + seed) * 0.03, 0.16 - (y / h) * 0.03, seed + i, pick(['#6f9a45', '#86ad52', '#5d8a3f'], i)); }
  if (seed % 2) for (let i = 0; i < 6; i++) dot(kit, '#7a6cc8', 0.055, x + Math.sin(i * 2.4) * 0.22, 0.5 + (i / 6) * (h - 0.6), z + 0.2);
});

/** Cloth awning, striped or plain, with a valance. */
export function awning(kit: Kit, w: number, x: number, y: number, z: number, depth: number, color: string, stripe = false) {
  const a = 0.42, len = depth / Math.cos(a), n = stripe ? Math.round(w / 0.55) : 1;
  for (let i = 0; i < n; i++) { const c = stripe && i % 2 ? '#efe9da' : color, sw = w / n, sx = x - w / 2 + (i + 0.5) * sw; kit.box('plain', c, sw, 0.03, len, sx, y - Math.tan(a) * depth / 2, z + depth / 2, { rx: a }); kit.box('plain', c, sw, 0.2, 0.02, sx, y - Math.tan(a) * depth - 0.1, z + depth); }
}
/** Lettered board standing out from the wall, readable from both ways along the street. */
export function blade(kit: Kit, n: number, x: number, y: number, z: number, h: number, w = h * 0.25, lit = true) {
  kit.box('plain', '#3a3d3e', 0.17, h + 0.08, w + 0.08, x, y, z + w / 2 + 0.16);
  for (const s of [-1, 1]) { upright(kit, n, w, h, x + s * 0.09, y, z + w / 2 + 0.16, { ry: (s * Math.PI) / 2, lit }); kit.box('metal', '#6d7370', 0.05, 0.05, 0.24, x, y + s * h * 0.36, z + 0.06); }
}
/** Air conditioner outside unit, on brackets, with its pipe. */
export const cooler = small((kit: Kit, x: number, y: number, z: number, ry: number = 0) => {
  kit.at(x, y, z, ry, () => {
    kit.box('plain', '#dcdad0', 0.78, 0.56, 0.28, 0, 0.28, 0.2);
    kit.geo('plain', '#5e6262', new CylinderGeometry(0.21, 0.21, 0.02, 14).rotateX(Math.PI / 2), -0.1, 0.28, 0.345);
    for (let i = 0; i < 3; i++) kit.box('plain', '#c4c2b8', 0.42, 0.018, 0.02, -0.1, 0.16 + i * 0.12, 0.36);
    kit.box('plain', '#e3ded0', 0.06, 1.1, 0.05, 0.34, 0.95, 0.04);
    if (y > 0.5) kit.box('metal', '#7f8683', 0.7, 0.04, 0.34, 0, -0.02, 0.2);
  });
});
export const pipe = (kit: Kit, x: number, z: number, h: number, color = '#8c9190') => { kit.cyl('plain', color, 0.05, 0.05, h, x, h / 2, z, { seg: 7 }); for (let y = 0.8; y < h; y += 1.7) kit.box('metal', '#6d7370', 0.15, 0.04, 0.1, x, y, z - 0.02); };
/** Upright bars over a window or along a front. */
export function bars(kit: Kit, w: number, h: number, x: number, y: number, z: number, gap: number, color: string) {
  const n = Math.max(2, Math.round(w / gap));
  for (let i = 0; i <= n; i++) kit.box('timber', color, 0.045, h, 0.027, x - w / 2 + (w * i) / n, y, z);
  for (const s of [-1, 0, 1]) kit.box('timber', color, w + 0.06, 0.05, 0.027, x, y + (s * h) / 2, z + 0.012);
}
/** Paper lantern. Red ones mean something is cooking. */
export function chochin(kit: Kit, x: number, y: number, z: number, r = 0.19, color = '#e2502f', power = 0.35) {
  kit.geo('glow', color, new SphereGeometry(r, 10, 7).scale(1, 1.35, 1), x, y, z);
  for (const s of [-1, 1]) kit.cyl('plain', '#26211e', r * 0.55, r * 0.55, 0.05, x, y + s * r * 1.32, z, { seg: 9 });
  if (power) kit.lamp(x, y, z + 0.1, power);
}
/** A cedar ball, hung out when the new sake is ready. */
export const sugidama = small((kit: Kit, x: number, y: number, z: number) => { leafy(kit, x, y, z, 0.42, 5, '#6b4a30'); kit.box('timber', '#4a3628', 0.03, 0.5, 0.02, x, y + 0.55, z); kit.box('plain', '#e8e2d0', 0.5, 0.05, 0.02, x, y + 0.4, z + 0.2); });
/** Door curtain. */
export const curtain = small((kit: Kit, n: number, w: number, x: number, y: number, z: number) => { cloth(kit, n, w, w * 0.36, x, y, z); cloth(kit, n, w, w * 0.36, x, y, z - 0.012, Math.PI); kit.cyl('timber', '#7d5f42', 0.018, 0.018, w + 0.2, x, y + w * 0.18, z, { rz: Math.PI / 2, seg: 5 }); });
/** Folding board on the pavement. */
export const easel = small((kit: Kit, n: number, x: number, z: number, ry: number = 0) => { kit.at(x, 0, z, ry, () => { for (const s of [-1, 1]) { kit.box('timber', '#5d4431', 0.62, 0.98, 0.027, 0, 0.48, s * 0.16, { rx: -s * 0.24 }); } bill(kit, n, 0.54, 0.68, 0, 0.55, 0.185); }); });
/** Banner on a pole in a concrete foot. */
export function banner(kit: Kit, n: number, x: number, z: number, ry = 0) { kit.at(x, 0, z, ry, () => { kit.cyl('concrete', '#a9a498', 0.16, 0.18, 0.1, 0, 0.05, 0, { seg: 9 }); kit.cyl('plain', '#ddd9cc', 0.014, 0.014, 2.3, 0, 1.15, 0, { seg: 5 }); kit.box('plain', '#ddd9cc', 0.5, 0.02, 0.02, 0.24, 2.28, 0); upright(kit, n, 0.46, 1.6, 0.25, 1.46, 0.012); upright(kit, n, 0.46, 1.6, 0.25, 1.46, -0.012, { ry: Math.PI }); }); }

export const pushbike = small((kit: Kit, x: number, z: number, ry: number, color: string) => {
  kit.at(x, 0, z, ry, () => {
    const rod = (ax: number, ay: number, bx: number, by: number, c = color, r = 0.016, dz = 0) => kit.cyl('plain', c, r, r, Math.hypot(bx - ax, by - ay), (ax + bx) / 2, (ay + by) / 2, dz, { rz: Math.atan2(-(bx - ax), by - ay), seg: 5 });
    for (const s of [-0.5, 0.5]) { kit.geo('plain', '#26282a', new TorusGeometry(0.31, 0.02, 5, 16), s, 0.33, 0); for (const a of [0, 1.05, 2.1]) rod(s - Math.cos(a) * 0.3, 0.33 - Math.sin(a) * 0.3, s + Math.cos(a) * 0.3, 0.33 + Math.sin(a) * 0.3, '#b6bab8', 0.004); }
    rod(-0.5, 0.33, -0.12, 0.3); rod(-0.12, 0.3, -0.2, 0.82); rod(-0.5, 0.33, -0.18, 0.68); rod(-0.12, 0.34, 0.36, 0.72); rod(0.5, 0.33, 0.33, 0.95);
    kit.box('plain', '#2b2320', 0.24, 0.07, 0.15, -0.22, 0.88, 0); kit.box('metal', '#a9aeab', 0.03, 0.03, 0.5, 0.3, 0.98, 0);
    kit.box('plain', '#8f8a7c', 0.26, 0.2, 0.3, 0.54, 0.84, 0); kit.box('plain', '#4a4c4b', 0.22, 0.02, 0.26, 0.54, 0.95, 0);
  });
});
export const moped = small((kit: Kit, x: number, z: number, ry: number, color: string) => {
  kit.at(x, 0, z, ry, () => {
    for (const s of [-0.58, 0.6]) { kit.geo('plain', '#222425', new TorusGeometry(0.19, 0.06, 6, 14), s, 0.25, 0); kit.cyl('metal', '#9a9f9c', 0.1, 0.1, 0.06, s, 0.25, 0, { rx: Math.PI / 2, seg: 9 }); }
    kit.box('plain', color, 0.74, 0.3, 0.3, -0.38, 0.52, 0); kit.box('plain', '#2a2626', 0.66, 0.1, 0.28, -0.34, 0.73, 0); kit.box('plain', '#3b3e3f', 0.5, 0.07, 0.3, 0.14, 0.3, 0);
    kit.box('plain', color, 0.1, 0.62, 0.36, 0.43, 0.6, 0, { rz: 0.28 }); kit.box('plain', color, 0.34, 0.06, 0.16, 0.6, 0.48, 0); kit.cyl('metal', '#9a9f9c', 0.03, 0.03, 0.36, 0.33, 0.96, 0, { rz: 0.28, seg: 6 });
    kit.box('plain', '#26282a', 0.05, 0.05, 0.62, 0.29, 1.06, 0); kit.box('glass', '#dfe6e4', 0.06, 0.12, 0.16, 0.42, 0.93, 0); kit.box('plain', '#c4362c', 0.04, 0.07, 0.14, -0.77, 0.6, 0);
    for (const s of [-1, 1]) kit.cyl('plain', '#30353a', 0.05, 0.05, 0.02, 0.28, 1.25, s * 0.26, { rz: Math.PI / 2, seg: 9 });
    kit.solid(1.4, 0.9, 0.4, 0, 0.45, 0);
  });
});
/** Boxes of vegetables, or fish on ice. */
export const display = small((kit: Kit, w: number, x: number, z: number, seed: number, fish: boolean = false) => {
  const n = Math.round(w / 0.62), tints = fish ? ['#8fa3ae', '#b8c4c8', '#c9775c'] : ['#d8452f', '#5d8f3c', '#5a3a6e', '#e2812f', '#efeee2', '#efc23a'];
  for (let row = 0; row < 2; row++) for (let i = 0; i < n; i++) {
    const px = x - w / 2 + (i + 0.5) * (w / n), y = 0.42 + (1 - row) * 0.2, pz = z + row * 0.44, c = pick(tints, i * 2 + row * 3 + seed);
    kit.box('plain', fish ? '#dfe5e4' : '#b98f5e', w / n - 0.05, 0.13, 0.4, px, y, pz, { rx: 0.22 });
    for (let k = 0; k < 6; k++) kit.geo('plain', c, new SphereGeometry(fish ? 0.06 : 0.075, 6, 4).scale(fish ? 0.7 : 1, 0.8, fish ? 2.2 : 1), px + ((k % 3) - 1) * 0.15, y + 0.09 - (k > 2 ? 0.035 : 0), pz + (k > 2 ? 0.09 : -0.09));
  }
  kit.box('timber', '#6d4f38', w, 0.34, 0.8, x, 0.17, z + 0.2, { solid: true });
});
export const stool = small((kit: Kit, x: number, z: number, c: string = '#3f6f9a') => { kit.seat(x, 0.455, z); kit.cyl('plain', c, 0.17, 0.17, 0.05, x, 0.43, z, { seg: 10 }); kit.cyl('metal', '#9a9f9c', 0.03, 0.12, 0.42, x, 0.21, z, { seg: 7 }); });
export const crateStack = small((kit: Kit, x: number, z: number, n: number, c: string = '#d8b23c') => { for (let i = 0; i < n; i++) { kit.box('plain', pick([c, c, '#b8432f', '#3f6f5a'], i), 0.44, 0.27, 0.34, x, 0.14 + i * 0.285, z, { ry: (i * 37) % 7 * 0.03 }); kit.box('plain', '#2c2a28', 0.36, 0.02, 0.27, x, 0.28 + i * 0.285, z); } });
/** Round red box, still collected twice a day. */
export function postBox(kit: Kit, x: number, z: number) { kit.cyl('plain', '#c2331f', 0.2, 0.2, 1.05, x, 0.72, z, { seg: 16, thin: true }); kit.cyl('plain', '#a52a1a', 0.24, 0.26, 0.2, x, 0.1, z, { seg: 16 }); kit.geo('plain', '#c2331f', new SphereGeometry(0.24, 14, 6, 0, 6.29, 0, 1.57).scale(1, 0.6, 1), x, 1.25, z); kit.box('plain', '#1e1b1a', 0.22, 0.035, 0.03, x, 1.08, z + 0.19); }
export const bamboo = small((kit: Kit, w: number, h: number, x: number, y: number, z: number) => { for (let i = 0; i < Math.round(h / 0.09); i++) kit.box('timber', i % 7 === 3 ? '#7d6a3e' : '#c0a765', w, 0.075, 0.02, x, y - i * 0.09, z + i * 0.035); });
/** Striped pole, always turning somewhere. */
export const barber = small((kit: Kit, x: number, y: number, z: number) => { kit.cyl('glow', '#f3f3ee', 0.1, 0.1, 0.8, x, y, z, { seg: 10 }); for (let i = 0; i < 6; i++) kit.geo('plain', i % 2 ? '#c4362c' : '#2f5fa0', new TorusGeometry(0.1, 0.022, 4, 10).rotateX(Math.PI / 2 + 0.6), x, y - 0.33 + i * 0.13, z); for (const s of [-1, 1]) kit.cyl('metal', '#c3c8c4', 0.13, 0.13, 0.1, x, y + s * 0.45, z, { seg: 10 }); });
const FUR = [['#e8e0d2', '#c98a4c'], ['#33302e', '#33302e'], ['#c98a4c', '#e8e0d2'], ['#8d8a83', '#5c5a55'], ['#efe9dd', '#33302e']];
/** Cats keep their own hours. */
export const cat = small((kit: Kit, x: number, y: number, z: number, ry: number, n: number = 0, asleep: boolean = false) => {
  const [a, b] = pick(FUR, n);
  kit.at(x, y, z, ry, () => {
    if (asleep) { kit.geo('plain', a, new SphereGeometry(0.17, 10, 7).scale(1.25, 0.58, 1), 0, 0.09, 0); kit.geo('plain', b, new SphereGeometry(0.085, 8, 6), 0.13, 0.1, 0.1); kit.geo('plain', b, new TorusGeometry(0.15, 0.028, 5, 10, 2.6).rotateX(Math.PI / 2), 0, 0.05, 0.03); }
    else { kit.geo('plain', a, new SphereGeometry(0.12, 9, 7).scale(0.85, 1.35, 1), 0, 0.15, -0.02); kit.geo('plain', a, new SphereGeometry(0.075, 8, 6), 0, 0.2, 0.05); kit.geo('plain', b, new SphereGeometry(0.085, 9, 7), 0, 0.35, 0.06); for (const s of [-1, 1]) { kit.cyl('plain', a, 0.022, 0.026, 0.2, s * 0.05, 0.1, 0.09, { seg: 6 }); } kit.geo('plain', b, new TorusGeometry(0.11, 0.022, 5, 9, 2.4).rotateX(Math.PI / 2), 0.08, 0.03, -0.1); }
    const hx = asleep ? 0.13 : 0, hy = asleep ? 0.17 : 0.43, hz = asleep ? 0.1 : 0.06;
    for (const s of [-1, 1]) kit.cyl('plain', b, 0.002, 0.03, 0.06, hx + s * 0.045, hy, hz, { seg: 4 });
  });
});
/** Open gutter along the front with a plank or a slab over it wherever someone needs to cross. */
export const gutterRun = small((kit: Kit, w: number, z: number, wood: boolean, seed: number) => {
  kit.box('concrete', '#a7a296', w, 0.16, 0.12, 0, 0.02, z - 0.22); kit.box('concrete', '#a7a296', w, 0.16, 0.12, 0, 0.02, z + 0.22); kit.box('plain', '#24282a', w, 0.027, 0.34, 0, 0.005, z);
  for (let x = -w / 2 + 0.45, i = 0; x < w / 2 - 0.3; x += wood ? 1.15 : 0.62, i++) if ((i + seed) % (wood ? 3 : 7) !== 1) { if (wood) kit.box('planks', pick(['#8f8271', '#7a6c5b', '#a08f79'], i + seed), 0.95, 0.06, 0.62, x, 0.13, z, { ry: ((i * 7 + seed) % 5 - 2) * 0.02 }); else kit.box('concrete', pick(['#b5b0a4', '#a9a498', '#bdb8ab'], i + seed), 0.59, 0.06, 0.42, x, 0.085, z); }
});

export const poster = bill;
