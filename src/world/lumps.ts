import { BufferAttribute, BufferGeometry, CatmullRomCurve3, IcosahedronGeometry, PlaneGeometry, SphereGeometry, TubeGeometry, Vector3, type InterleavedBufferAttribute } from 'three';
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
