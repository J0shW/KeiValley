import { BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, IcosahedronGeometry, SphereGeometry, TubeGeometry, Vector3 } from 'three';
import { seeded } from '../core/math';
import { CardBuilder } from './cards';
import type { Kit } from './Kit';

/** Everything green that's part of a building or a street: pots, hedges, climbers, and pines that get a haircut. */
export const GREENS = ['#5f8a3e', '#76994a', '#48703a', '#86a552'];
const pick = <T,>(list: readonly T[], n: number) => list[((n % list.length) + list.length) % list.length];

/** Leaves are lit from inside out; `Kit` reads that from here. */
function shaded(g: BufferGeometry) { const c = g.attributes.color, n = c.count, s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = c.getX(i); g.setAttribute('shade', new BufferAttribute(s, 1)); g.deleteAttribute('color'); return g; }
const made = new Map<string, BufferGeometry>();
const once = (key: string, make: () => BufferGeometry) => { let g = made.get(key); if (!g) made.set(key, (g = make())); return g.clone(); };

/** A handful of leaves, a metre or so across before it's sized. */
const clump = (n: number) => once(`clump${n & 3}`, () => { const c = new CardBuilder(seeded(301 + (n & 3) * 7)); c.blob(new Vector3(0, 0, 0), 0.82, 0.74, 22, 1.1); return shaded(c.build()); });
const tuft = (n: number) => once(`tuft${n & 3}`, () => { const c = new CardBuilder(seeded(351 + (n & 3) * 5)); c.blob(new Vector3(0, 0, 0), 0.7, 0.7, 6, 1.5); return shaded(c.build()); });
const head = () => once('head', () => { const c = new CardBuilder(seeded(77)); c.blob(new Vector3(0, 0, 0), 0.35, 0.3, 5, 2); return shaded(c.build()); });

export function leafy(kit: Kit, x: number, y: number, z: number, r: number, n: number, color = pick(GREENS, n), mat: 'leaves' | 'needles' = 'leaves') {
  const small = r < 0.17; if (!small) kit.geo('turf', '#34462a', new IcosahedronGeometry(r * 0.66, 0), x, y - r * 0.06, z);
  kit.geo(mat, color, (small ? tuft(n) : clump(n)).scale(r, r * 0.9, r), x, y, z, { ry: n * 1.9 });
}
/** A flower head made of a lot of small flowers. */
export const bloom = (kit: Kit, color: string, r: number, x: number, y: number, z: number) => kit.geo('florets', color, head().scale(r, r, r), x, y, z, { ry: x * 9 + z * 5 });

/** Long leaves from one root, folded down the middle and bending over. */
export function blades(kit: Kit, n: number, size: number) {
  const pos: number[] = [], idx: number[] = [], shade: number[] = [];
  for (let j = 0; j < 8; j++) {
    const a = j * 2.4 + n, c = Math.cos(a), s = Math.sin(a), l = (0.19 + ((j * 3 + n) % 4) * 0.028) * size, up = 0.9 + ((j * 5 + n) % 3) * 0.28, o = pos.length / 3;
    for (let i = 0; i <= 4; i++) { const t = i / 4, r = Math.cos(up) * l * t + t * t * l * 0.5, y = Math.sin(up) * l * t * (1 - t * 0.42), w = 0.03 * size * Math.sin(Math.PI * Math.min(0.97, 0.16 + t * 0.84)); for (const e of [-1, 0, 1]) { pos.push(c * r - s * w * e, y + (e ? w * 0.45 : 0), s * r + c * w * e); shade.push(0.55 + t * 0.45 - (e ? 0 : 0.1)); } }
    for (let i = 0; i < 4; i++) for (const e of [0, 1]) { const q = o + i * 3 + e; idx.push(q, q + 1, q + 3, q + 1, q + 4, q + 3, q, q + 3, q + 1, q + 1, q + 3, q + 4); }
  }
  kit.geo('plain', ['#5b9138', '#4b7f32', '#6c9f42'][((n % 3) + 3) % 3], petal(pos, idx, shade));
}
/** Lit from above whichever side of it you're on. */
function petal(pos: number[], idx: number[], shade: number[]) { const g = new BufferGeometry(), up = new Float32Array(pos.length); for (let i = 1; i < up.length; i += 3) { up[i] = 0.94; up[i - 1] = pos[i - 1] * 1.5; up[i + 1] = pos[i + 1] * 1.5; } g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(up, 3)); g.setAttribute('shade', new BufferAttribute(new Float32Array(shade), 1)); g.setIndex(idx); return g; }
/** One flower with its petals open, tipped over to look at you. */
export function openFlower(kit: Kit, color: string, r: number, x: number, y: number, z: number, tip = 0) {
  const pos: number[] = [], idx: number[] = [], shade: number[] = [], n = 9;
  for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), o = pos.length / 3; for (const [d, w, h, l] of [[0.16, 0, 0, 0.7], [0.62, 0.26, 0.13, 0.9], [0.62, -0.26, 0.13, 0.9], [0.97, 0.13, 0.1, 1.08], [0.97, -0.13, 0.1, 1.08]]) { pos.push((c * d - s * w) * r, h * r, (s * d + c * w) * r); shade.push(l); } for (const f of [[0, 1, 2], [1, 3, 2], [2, 3, 4]]) idx.push(o + f[0], o + f[1], o + f[2], o + f[0], o + f[2], o + f[1]); }
  kit.geo('plain', color, petal(pos, idx, shade), x, y, z, { rz: -tip, ry: x * 40 }); kit.geo('plain', '#e2b43c', new SphereGeometry(r * 0.25, 7, 4).scale(1, 0.6, 1), x + Math.sin(tip) * r * 0.1, y + r * 0.1, z);
}

/** A hedge that gets trimmed: dark inside, and leaves all over the top and sides. */
export function hedge(kit: Kit, w: number, h: number, d: number, x: number, y: number, z: number, color = '#5f7f3c', ry = 0) {
  const c = new CardBuilder(seeded(400 + Math.round(w * 10))), r = seeded(41), at = new Vector3(), face = new Vector3(), nor = new Vector3(), size = 0.37;
  const side = (area: number, place: () => void) => { const n = Math.round(area * 36); for (let i = 0; i < n; i++) { place(); nor.copy(face).setY(face.y * 0.8 + 0.4).normalize(); face.x += (r() - 0.5) * 0.9; face.y += (r() - 0.5) * 0.9; face.z += (r() - 0.5) * 0.9; c.card(at, size * (0.8 + r() * 0.5), face, nor, 0.42 + 0.58 * Math.min(1, Math.max(0, at.y / h + 0.5)) ** 1.3); } };
  const u = (l: number) => (r() - 0.5) * (l - 0.06);
  side(w * d, () => { at.set(u(w), h / 2 - 0.06 + r() * 0.05, u(d)); face.set(0, 1, 0); });
  for (const s of [-1, 1]) { side(w * h, () => { at.set(u(w), u(h), s * (d / 2 - 0.05 + r() * 0.04)); face.set(0, 0, s); }); side(d * h, () => { at.set(s * (w / 2 - 0.05 + r() * 0.04), u(h), u(d)); face.set(s, 0, 0); }); }
  kit.box('turf', '#3a4d28', w - 0.2, h - 0.16, d - 0.2, x, y - 0.05, z, { ry }); kit.geo('leaves', color, shaded(c.build()), x, y, z, { ry });
}

/** Two metres of clipped tea along z: shaved to a low dome on top, with new shoots standing out of it, and straggling down the sides. `every` above one is for further off. */
export function teaLeaves(n: number, every = 1, count = 124, size = 0.36) {
  const c = new CardBuilder(seeded(700 + n)), r = seeded(710 + n), at = new Vector3(), face = new Vector3(), nor = new Vector3(), lump = (z: number) => 1 + Math.sin(z * 3.4 + n * 2) * 0.05 + Math.sin(z * 7.7 + n) * 0.03;
  for (let i = 0; i < count; i++) {
    const t = (i * 0.6180339) % 1, a = (t - 0.5) * 2.9, z = (((i * 0.7548777) % 1) - 0.5) * 2.06, k = lump(z), side = Math.abs(a) > 0.86; // round from one foot, over the top, to the other
    const x = Math.sin(a) * (side ? 0.6 : 0.66) * k, y = side ? Math.max(-0.1, 0.5 - (Math.abs(a) - 0.86) * 0.95) : 0.3 + Math.cos(a) * 0.32 * k;
    at.set(x, y, z); face.set(Math.sin(a), side ? 0.35 : 1, 0); nor.copy(face).setY(face.y * 0.8 + 0.35).normalize(); face.x += (r() - 0.5) * 0.8; face.y += (r() - 0.5) * 0.5; face.z += (r() - 0.5) * 0.9;
    c.card(at, size * (0.8 + r() * 0.5), face, nor, side ? 0.5 + y * 0.5 : 0.82 + r() * 0.26);
  }
  return c.build(every);
}
/** What the leaves grow on: a dark, lumpy body just inside them. */
export function teaBody(long = 2) {
  const g = new CapsuleGeometry(0.5, long - 0.92, 2, 8, 4).rotateX(Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + Math.sin(z * 3.4) * 0.05; p.setXYZ(i, x * 0.98 * k, y > 0 ? 0.3 + y * 0.42 * k : 0.3 + y * 0.9, z * 0.97); }
  g.computeVertexNormals(); return g;
}
/** A length of it, as part of something the kit is building. Runs along z. */
export function tea(kit: Kit, long: number, x: number, z: number, n: number, ry = 0) {
  const k = Math.max(1, Math.round(long / 2)), each = long / k;
  kit.at(x, 0, z, ry, () => { for (let i = 0; i < k; i++) { const Z = -long / 2 + (i + 0.5) * each, m = n * 3 + i; kit.geo('turf', '#557034', teaBody().scale(1, 1, (each + 0.1) / 2), 0, 0, Z); kit.geo('leaves', ['#7f9f45', '#8aaa4c', '#749640'][m % 3], shaded(teaLeaves(m % 4, 1, 64, 0.48)).scale(1, 1, each / 2), 0, 0, Z); } });
}

/** Something climbing a wall, thick at the foot and feeling its way at the top. Leaves lie flat against it. */
export function climber(kit: Kit, x: number, z: number, h: number, n: number, color: string) {
  const c = new CardBuilder(seeded(600 + n)), r = seeded(620 + n), at = new Vector3(), face = new Vector3(), nor = new Vector3(0, 0.45, 0.9).normalize();
  for (let y = 0.08, i = 0; y < h; i++, y += 0.075) { const t = y / h, w = 0.5 * Math.sqrt(1 - t * 0.75) * (0.8 + 0.35 * Math.sin(y * 4.1 + n)), lean = Math.sin(y * 1.7 + n) * 0.16; for (let k = 0; k < 2; k++) { at.set(lean + (r() - 0.5) * 2 * w, y + r() * 0.07, 0.03 + r() * 0.1); face.set((r() - 0.5) * 0.8, r() * 0.7, 1); c.card(at, 0.34 + r() * 0.16, face, nor, 0.5 + r() * 0.5); } }
  kit.geo('leaves', color, shaded(c.build()), x, 0, z);
  for (const s of [-0.05, 0.06]) kit.cyl('timber', '#6b5443', 0.008, 0.02, h * 0.8, x + s, h * 0.4, z + 0.02, { seg: 5, rz: s });
}

/** Pads of needles: flat underneath, domed on top. */
const pad = (n: number) => once(`pad${n & 1}`, () => {
  const c = new CardBuilder(seeded(511 + (n & 1) * 3)), r = seeded(61 + n), at = new Vector3(), up = new Vector3(), face = new Vector3();
  for (let i = 0; i < 34; i++) { const q = Math.sqrt((i + 0.5) / 34), a = i * 2.39996, lump = 1 + Math.sin(a * 3 + n) * 0.12; at.set(Math.cos(a) * q * lump, (1 - q * q) * 0.46 + r() * 0.06, Math.sin(a) * q * lump * 0.9); up.set(at.x * 0.55, 0.8, at.z * 0.55).normalize(); face.set(at.x + (r() - 0.5) * 1.2, 0.7, at.z + (r() - 0.5) * 1.2); c.card(at, 0.62 + r() * 0.22, face, up, 0.5 + 0.5 * Math.min(1, at.y * 2.1)); }
  return shaded(c.build());
});
/** A pine that someone has been clipping for sixty years. */
export function clippedPine(kit: Kit, x: number, z: number, h: number, n = 0) {
  const branch = (pts: number[][], r0: number, r1: number, seg: number, sides: number) => {
    const curve = new CatmullRomCurve3(pts.map(([a, b, c]) => new Vector3(a * h, b * h, c * h))), g = new TubeGeometry(curve, seg, r0, sides), p = g.attributes.position, mid = new Vector3(), v = new Vector3();
    for (let i = 0; i <= seg; i++) { curve.getPointAt(i / seg, mid); const k = 1 + (r1 / r0 - 1) * (i / seg) + (i === 0 && r0 > 0.06 ? 0.35 : 0); for (let j = 0; j <= sides; j++) { const o = i * (sides + 1) + j; v.fromBufferAttribute(p, o).sub(mid).multiplyScalar(k * (1 + Math.sin(i * 2.7 + j * 2.1) * 0.09)).add(mid); p.setXYZ(o, v.x, v.y, v.z); } }
    g.computeVertexNormals(); kit.geo('timber', '#5d4a3b', g);
  };
  const cloud = (cx: number, cy: number, cz: number, r: number, k: number) => {
    const core = new SphereGeometry(r * 0.82, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 0.9); kit.geo('turf', '#1f2c1a', core, cx, cy, cz);
    kit.geo('needles', pick(['#4f7a3f', '#5d8848', '#567f41'], n + k), pad(n + k).scale(r, r, r), cx, cy, cz, { ry: k * 2.1 + n });
  };
  // It leans one way, thinks better of it, and has a cloud of needles at the end of every branch
  const trunk = [[0, -0.03, 0], [0.1, 0.17, 0.02], [0.07, 0.36, -0.02], [-0.08, 0.55, 0.01], [-0.03, 0.74, 0.03], [0.07, 0.91, 0]];
  kit.at(x, 0, z, n * 1.7, () => {
    branch(trunk, 0.045 * h, 0.014 * h, 12, 7);
    ([[0.07, 0.9, 0, 0.19, 5], [-0.3, 0.72, 0.04, 0.17, 3], [0.25, 0.66, 0.06, 0.16, 4], [0.33, 0.43, -0.05, 0.19, 2], [-0.27, 0.4, -0.13, 0.16, 2], [0.02, 0.57, 0.27, 0.15, 3]] as const).forEach(([a, y, c, r, from], k) => {
      const [tx, ty, tz] = trunk[from]; if (k) branch([[tx, ty, tz], [(tx + a) / 2, (ty + y) / 2 - 0.035, (tz + c) / 2], [a, y, c]], 0.016 * h, 0.007 * h, 5, 5); cloud(a * h, y * h, c * h, r * h, k);
    });
  });
}
