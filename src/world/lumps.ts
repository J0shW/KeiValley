import { BufferAttribute, BufferGeometry, CatmullRomCurve3, IcosahedronGeometry, LatheGeometry, PlaneGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type InterleavedBufferAttribute } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from '../core/math';
import type { Kit } from './Kit';

/** Things with no straight edges: boulders, heaped nets, and rope. */

/** Texture from the side it faces most, in metres, so nothing is stretched at the top. */
function wrap(g: BufferGeometry, size = 1) { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); uv.set((b > a && b > c ? [p.getX(i), p.getZ(i)] : a > c ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)]).map((v) => v * size), i * 2); } g.setAttribute('uv', new BufferAttribute(uv, 2)); return g; }

/** A rock that has been knocked about: flat where it has split, worn round between. `w`, `h`, `d` are across, not half. */
export function boulder(kit: Kit, color: string, w: number, h: number, d: number, x: number, y: number, z: number, seed: number, ry = 0, rz = 0, detail = 3) {
  const r = seeded(900 + seed), raw = new IcosahedronGeometry(1, detail); raw.deleteAttribute('uv'); raw.deleteAttribute('normal');
  const g = mergeVertices(raw, 1e-4), p = g.attributes.position, v = new Vector3(), splits = [...Array(9)].map(() => ({ n: new Vector3(r() - 0.5, (r() - 0.5) * 0.9, r() - 0.5).normalize(), at: 0.66 + r() * 0.24 })), a = r() * 6, b = r() * 6;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); for (const s of splits) { const over = v.dot(s.n) - s.at; if (over > 0) v.addScaledVector(s.n, -over * 0.93); }
    v.multiplyScalar(1 + Math.sin(v.x * 4.3 + a) * Math.cos(v.y * 5.1 + b) * 0.06 + Math.sin(v.z * 8.7 + v.y * 6.3 + a) * 0.03 + Math.sin(v.y * 13 + v.x * 9 + b) * 0.018); p.setXYZ(i, (v.x * w) / 1.75, (v.y * h) / 1.75, (v.z * d) / 1.75);
  }
  g.computeVertexNormals(); const shade = new Float32Array(p.count); for (let i = 0; i < p.count; i++) shade[i] = 0.72 + 0.28 * Math.min(1, Math.max(0, p.getY(i) / h + 0.55)); g.setAttribute('shade', new BufferAttribute(shade, 1));
  wrap(g, 0.45); const form = g.clone().rotateZ(rz).rotateY(ry).translate(x, y, z).attributes.position; kit.geo('rock', color, g, x, y, z, { ry, rz });
  return form;
}
/** A rope tied round a boulder, lying against whatever shape it is. */
export function tie(kit: Kit, form: BufferAttribute | InterleavedBufferAttribute, x: number, y: number, z: number, r: number) {
  const n = 22, far = new Array<number>(n).fill(0); for (let i = 0; i < form.count; i++) { if (Math.abs(form.getY(i) - y) > 0.24) continue; const dx = form.getX(i) - x, dz = form.getZ(i) - z, k = ((Math.round((Math.atan2(dz, dx) / (Math.PI * 2)) * n) % n) + n) % n; far[k] = Math.max(far[k], Math.hypot(dx, dz)); }
  for (let pass = 0; pass < 2; pass++) for (let k = 0; k < n; k++) if (!far[k]) far[k] = Math.max(far[(k + 1) % n], far[(k + n - 1) % n]);
  const pts = far.map((_, k) => { const d = Math.max(far[k], (far[(k + 1) % n] + far[(k + n - 1) % n]) / 2) + r * 0.45, a = (k / n) * Math.PI * 2; return new Vector3(x + Math.cos(a) * d, y + Math.sin(a * 2) * 0.03, z + Math.sin(a) * d); });
  twist(kit, new CatmullRomCurve3(pts, true), pts.reduce((l, p, i) => l + p.distanceTo(pts[(i + 1) % n]), 0), r, () => 1, '#d3bd84');
}

/** Net, dragged up off the boat in folds, with its floats along one edge. */
export function netPile(kit: Kit, x: number, z: number, r: number, color = '#3f7d74') {
  const flat = new PlaneGeometry(r * 2.5, r * 2.3, 34, 32).rotateX(-Math.PI / 2), p = flat.attributes.position, seed = x * 1.7 + z * 0.6;
  const high = (a: number, b: number) => { const q = Math.hypot(a / 1.1, b / 0.95) * (1 + Math.sin(Math.atan2(b, a) * 3 + seed) * 0.1) / r, k = Math.max(0, 1 - q * q); return k ** 0.65 * r * 0.46 * (1 + Math.sin(a * 2.4 / r + seed) * 0.18) + Math.min(1, k * 4) * (Math.sin(a * 9 + Math.sin(b * 4 + seed) * 2.1) * 0.035 + Math.sin(b * 12 + Math.sin(a * 5) * 2.6 + seed) * 0.03 + 0.03); };
  const shade = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getZ(i), y = high(a, b); p.setY(i, y - 0.03); const near = (high(a + 0.06, b) + high(a - 0.06, b) + high(a, b + 0.06) + high(a, b - 0.06)) / 4; shade[i] = Math.min(1.25, Math.max(0.45, 0.9 + (y - near) * 26)); }
  flat.computeVertexNormals(); flat.setAttribute('shade', new BufferAttribute(shade, 1)); kit.geo('netting', color, wrap(flat, 1.9), x, 0, z);
  const line = [...Array(15)].map((_, i) => { const t = i / 14, a = -2.6 + t * 4.4, k = (0.84 - 0.34 * Math.sin(t * 5.2)) * r, px = Math.cos(a) * k, pz = Math.sin(a) * k * 0.88; return new Vector3(px, high(px, pz) + 0.05, pz); }), curve = new CatmullRomCurve3(line);
  kit.geo('plain', '#d9cba0', new TubeGeometry(curve, 60, 0.014, 5), x, 0, z);
  kit.fine(() => { for (let i = 0; i < 15; i++) { const c = curve.getPointAt((i + 0.5) / 15), t = curve.getTangentAt((i + 0.5) / 15), g = new SphereGeometry(0.058, 9, 7).scale(1, 1, 1.55); g.lookAt(t); kit.geo('plain', i % 5 === 4 ? '#efe9d8' : '#dd7438', g, x + c.x, c.y + 0.03, z + c.z); } });
}

/** Straw rope, three strands twisted together. */
export function strawRope(kit: Kit, from: Vector3, to: Vector3, sag: number, r: number, color = '#d3bd84') {
  const pts = [...Array(9)].map((_, i) => { const t = i / 8; return new Vector3().lerpVectors(from, to, t).add(new Vector3(0, -Math.sin(t * Math.PI) * sag, 0)); }), curve = new CatmullRomCurve3(pts);
  twist(kit, curve, from.distanceTo(to), r, (t) => 0.72 + 0.4 * Math.sin(t * Math.PI), color); return curve;
}
function twist(kit: Kit, curve: CatmullRomCurve3, long: number, r: number, girth: (t: number) => number, color: string) {
  const seg = Math.round(long * 26), sides = 12, g = new TubeGeometry(curve, seg, r, sides, curve.closed), p = g.attributes.position, mid = new Vector3(), v = new Vector3(), shade = new Float32Array(p.count);
  for (let i = 0; i <= seg; i++) { curve.getPointAt(i / seg, mid); const fat = girth(i / seg); for (let j = 0; j <= sides; j++) { const o = i * (sides + 1) + j, strand = Math.abs(Math.cos(((j / sides) * Math.PI * 2 * 3) / 2 + (i / seg) * long * 7)); v.fromBufferAttribute(p, o).sub(mid).multiplyScalar(fat * (0.74 + 0.32 * strand ** 0.6)).add(mid); p.setXYZ(o, v.x, v.y, v.z); shade[o] = 0.55 + 0.45 * strand; } }
  g.computeVertexNormals(); g.setAttribute('shade', new BufferAttribute(shade, 1)); kit.geo('plain', color, g);
}
/** Paper, folded in a zigzag. */
export function paperStreamer(kit: Kit, x: number, y: number, z: number, ry = 0, k = 1) { kit.at(x, y, z, ry, () => { for (let i = 0; i < 4; i++) kit.box('plain', '#f7f4ea', 0.1 * k, 0.13 * k, 0.006, (i % 2 ? 0.045 : -0.02) * k, (-0.06 - i * 0.1) * k, i * 0.006, { rz: i % 2 ? 0.28 : -0.28 }); }); }

/** A squid, opened flat and hung by the tail to dry. */
export function driedSquid(kit: Kit, x: number, y: number, z: number, n: number) {
  const at: number[] = [], idx: number[] = [], edge: [number, number][] = [[0, 0], [0.05, -0.035], [0.115, -0.075], [0.07, -0.115], [0.068, -0.22], [0.056, -0.3], [0.05, -0.325]];
  for (const [w, h] of edge) for (const s of [-1, 0, 1]) at.push(w * s, h, (s ? 0.012 : 0) + Math.sin(h * 14 + n) * 0.01);
  for (let i = 0; i < edge.length - 1; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  for (let k = 0; k < 6; k++) { const o = at.length / 3, a = -0.045 + k * 0.018, long = 0.1 + ((k * 7 + n) % 4) * 0.025, off = (k - 2.5) * 0.012; at.push(a - 0.008, -0.315, 0.004, a + 0.008, -0.315, 0.004, a + off, -0.32 - long, 0.012); idx.push(o, o + 2, o + 1, o, o + 1, o + 2); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setIndex(idx); g.computeVertexNormals(); for (let i = 0, m = g.attributes.normal; i < m.count; i++) m.setXYZ(i, 0, 0.3, 0.95);
  kit.geo('plain', ['#e9c9a0', '#efd6b2', '#dfb98e'][n % 3], g, x, y, z, { rz: ((n * 37) % 5) * 0.03 - 0.06 });
}

/** Old work clothes stuffed with straw, on two poles, in a hat that has seen some weather. */
export function scarecrow(kit: Kit, n = 0) {
  const cloth = ['#54769c', '#8a5a4c', '#5f7a5a'][n % 3], sleeve = (s: number) => cloak([[s * 0.1, 1.44, 0.1, 0.13], [s * 0.34, 1.44, 0.095, 0.12], [s * 0.56, 1.41, 0.105, 0.13], [s * 0.7, 1.38, 0.13, 0.16]], n + s, true);
  kit.cyl('timber', '#8a6a48', 0.035, 0.045, 2.1, 0, 1, 0, { seg: 8, thin: true }); kit.cyl('timber', '#8a6a48', 0.026, 0.03, 1.85, 0, 1.43, 0, { rz: Math.PI / 2 + 0.03, seg: 7 });
  kit.geo('plain', cloth, cloak([[0, 0.72, 0.27, 0.18], [0, 0.86, 0.25, 0.17], [0, 1.05, 0.2, 0.145], [0, 1.25, 0.22, 0.15], [0, 1.44, 0.2, 0.125], [0, 1.54, 0.07, 0.065]], n, false)); for (const s of [-1, 1]) kit.geo('plain', cloth, sleeve(s));
  const knot = new TorusGeometry(0.19, 0.016, 5, 20).rotateX(Math.PI / 2).scale(1.08, 1, 0.8); kit.geo('plain', '#c9b27a', knot, 0, 1.06, 0);
  // Sacking for a head, tied at the neck, with a face somebody drew in a hurry
  const head = new SphereGeometry(0.155, 16, 12), p = head.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.155, k = y < -0.5 ? 1 - (-0.5 - y) * 0.9 : 1; p.setXYZ(i, p.getX(i) * k * (1 + Math.sin(y * 9 + n) * 0.02), p.getY(i) * 1.12, p.getZ(i) * k); } head.computeVertexNormals(); kit.geo('plain', '#e4d8b8', head, 0, 1.73, 0.01);
  kit.fine(() => {
    for (const s of [-1, 1]) { kit.geo('plain', '#2c2824', new SphereGeometry(0.017, 7, 5).scale(1, 1, 0.5), s * 0.05, 1.76, 0.157); kit.box('plain', '#2c2824', 0.055, 0.009, 0.008, s * 0.055, 1.806, 0.148, { rz: -s * 0.2 }); }
    for (let i = 0; i < 5; i++) kit.box('plain', '#2c2824', 0.02, 0.008, 0.008, -0.036 + i * 0.018, 1.676 - Math.sin((i / 4) * Math.PI) * 0.012, 0.15 + Math.sin((i / 4) * Math.PI) * 0.008);
    const r = seeded(70 + n), tuft = (x: number, y: number, z: number, out: [number, number, number], k: number) => { for (let i = 0; i < k; i++) kit.cyl('plain', ['#d9bd78', '#c9a95e', '#e6d196'][i % 3], 0.003, 0.005, 0.2, x + out[0] * 0.07 + (r() - 0.5) * 0.09, y + out[1] * 0.07 + (r() - 0.5) * 0.07, z + (r() - 0.5) * 0.1, { rz: -Math.atan2(out[0], out[1]) + (r() - 0.5) * 0.9, rx: (r() - 0.5) * 0.9, seg: 3 }); };
    for (const s of [-1, 1]) tuft(s * 0.7, 1.37, 0, [s, -0.4, 0], 12); tuft(0, 0.72, 0, [0.01, -1, 0], 16); tuft(0, 1.57, 0.05, [0.3, -0.4, 0], 7);
  });
  const hat = new LatheGeometry([[0.4, -0.05], [0.31, -0.005], [0.19, 0.03], [0.15, 0.06], [0.1, 0.16], [0.02, 0.2], [0.001, 0.2]].map(([a, b]) => new Vector2(a, b)), 26), q = hat.attributes.position, shade = new Float32Array(q.count); for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), d = Math.hypot(q.getX(i), q.getZ(i)); q.setY(i, q.getY(i) + Math.sin(a * 3 + n) * d * d * 0.16); shade[i] = 0.8 + 0.2 * Math.cos(d * 90); } hat.computeVertexNormals(); hat.setAttribute('shade', new BufferAttribute(shade, 1)); kit.geo('plain', '#a08a50', inside(hat), 0, 1.826, 0.01, { rx: 0.12, rz: 0.08 }); kit.geo('plain', '#d6b768', hat, 0, 1.83, 0.01, { rx: 0.12, rz: 0.08 });
  kit.geo('plain', '#a8453a', new TorusGeometry(0.15, 0.013, 5, 22).rotateX(Math.PI / 2), 0, 1.885, 0.015, { rx: 0.12, rz: 0.08 });
}
/** The same surface, seen from the other side. */
function inside(top: BufferGeometry) { const g = top.clone(), f = g.index!, m = g.attributes.normal; for (let i = 0; i < f.count; i += 3) { const a = f.getX(i); f.setX(i, f.getX(i + 1)); f.setX(i + 1, a); } for (let i = 0; i < m.count; i++) m.setXYZ(i, -m.getX(i), -m.getY(i), -m.getZ(i)); return g; }
/** Cloth round a line of ovals, hanging in folds. Each is [x, y, half across, half through]; `along` runs it sideways, for a sleeve. */
function cloak(rows: [number, number, number, number][], n: number, along: boolean) {
  const sides = 18, pos: number[] = [], idx: number[] = [], W = sides + 1;
  rows.forEach(([x, y, a, b], j) => { for (let i = 0; i <= sides; i++) { const t = (i / sides) * Math.PI * 2, loose = along ? j / rows.length : 1 - j / rows.length, k = 1 + Math.sin(t * 5 + n * 2) * 0.09 * loose + Math.sin(t * 9 + n + j) * 0.03; if (along) pos.push(x, y + Math.cos(t) * b * k - loose * 0.03 * (1 - Math.cos(t)), Math.sin(t) * a * k); else pos.push(x + Math.cos(t) * a * k, y + Math.sin(t * 3 + n) * 0.02 * loose, Math.sin(t) * b * k); } });
  const flip = along && rows[1][0] > rows[0][0]; for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < sides; i++) { const q = j * W + i, f = [q, q + W, q + 1, q + 1, q + W, q + W + 1]; if (flip) f.reverse(); idx.push(...f); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
