import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhysicalMaterial, type Object3D,
  MeshStandardMaterial, Path, PlaneGeometry, Quaternion, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type Material,
} from 'three';
import { mergeByMaterial } from '../core/merge';
import { bevelBox } from '../world/Kit';
import { canvasTexture, JP_FONT } from '../world/textures';
import { wear } from './wear';

/**
 * In metres, from a Honda CT110 "Hunter Cub" of 1981: 1.905 long, 0.755 wide, 1.22 between the axles, and 92 kg.
 * A farm bike with a rack, and short enough to go in the back of a kei truck with the tailgate up. The origin is on
 * the ground between the axles and +z is forward, so the rider's right hand is at -x, as in the truck.
 */
export const BIKE = { L: 1.905, W: 0.755, H: 1.06, mass: 92, r: 0.286, axles: [0.61, -0.61] as [number, number], seat: { y: 0.775, z: -0.2 }, grip: new Vector3(0.325, 0.985, 0.1), peg: new Vector3(0.2, 0.3, 0.02), rack: { y: 0.735, z: -0.66 } };
/** How far the fork leans back, and the point it turns about. */
const RAKE = 0.471, HEAD = new Vector3(0, 0.8, 0.282);
type V3 = [number, number, number];
/** A place on the fork's line, `t` metres up from the axle. */
const fork = (x: number, t: number, out = 0): V3 => [x, BIKE.r + t * Math.cos(RAKE) + out * Math.sin(RAKE), BIKE.axles[0] - t * Math.sin(RAKE) + out * Math.cos(RAKE)];

const std = (color: string, o = {}) => new MeshStandardMaterial({ color, roughness: 0.5, ...o });
/** Shared by every one of them. */
function materials() {
  const plate = canvasTexture(256, 128, (c) => {
    c.fillStyle = '#eba7b4'; c.fillRect(0, 0, 256, 128); c.strokeStyle = '#2c3f6e'; c.fillStyle = '#2c3f6e'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 26px ${JP_FONT}`; c.fillText('潮見町', 128, 24); c.font = `700 30px ${JP_FONT}`; c.fillText('は', 34, 82); c.font = `700 68px ${JP_FONT}`; c.fillText('1 10', 146, 84);
  });
  const dial = canvasTexture(128, 128, (c) => {
    c.fillStyle = '#17191a'; c.fillRect(0, 0, 128, 128); c.translate(64, 66); c.strokeStyle = '#e9e6da'; c.fillStyle = '#e9e6da'; c.font = `700 13px ${JP_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * 4.2 - 2.1 - Math.PI / 2, x = Math.cos(a), y = Math.sin(a); c.lineWidth = i % 2 ? 2 : 4; c.beginPath(); c.moveTo(x * 46, y * 46); c.lineTo(x * 56, y * 56); c.stroke(); if (!(i % 2)) c.fillText(`${i * 10}`, x * 34, y * 34); }
    c.strokeStyle = '#d8432c'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(2.64) * 44, Math.sin(2.64) * 44); c.stroke(); c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill();
  });
  return {
    paint: wear(new MeshPhysicalMaterial({ color: '#b5301f', roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.28, vertexColors: true, side: DoubleSide }), { rust: 0.12, scratches: 1, dust: 0.45 }),
    silver: wear(new MeshStandardMaterial({ color: '#c4c6c2', roughness: 0.42, metalness: 0.45, vertexColors: true, side: DoubleSide }), { rust: 0.17, scratches: 0.7, dust: 0.4 }),
    chrome: wear(new MeshStandardMaterial({ color: '#d5d8d8', roughness: 0.22, metalness: 0.85, vertexColors: true, side: DoubleSide }), { rust: 0.13, scratches: 0.3, dust: 0.25 }),
    alloy: wear(new MeshStandardMaterial({ color: '#a4a7a3', roughness: 0.55, metalness: 0.5, vertexColors: true }), { rust: -1, scratches: 0.6, dust: 0.75 }),
    iron: std('#37393a', { roughness: 0.7, metalness: 0.3 }), black: std('#1f2021', { roughness: 0.6 }), rubber: new MeshLambertMaterial({ color: '#272625' }), vinyl: std('#232222', { roughness: 0.5, side: DoubleSide }), piping: std('#d8d2c2', { roughness: 0.7 }),
    lens: std('#eef3f2', { roughness: 0.05, metalness: 0, transparent: true, opacity: 0.32 }), amber: std('#e08a1e', { roughness: 0.25, emissive: '#c25a08', emissiveIntensity: 0.18 }), red: std('#a81f19', { roughness: 0.25, emissive: '#ff2a18', emissiveIntensity: 0.12 }),
    glass: std('#c6d0d4', { roughness: 0.08, metalness: 0.9, side: DoubleSide }), plate: std('#ffffff', { map: plate, roughness: 0.6 }), dial: std('#ffffff', { map: dial, roughness: 0.35 }),
  };
}
let shared: ReturnType<typeof materials> | null = null;
type Mat = keyof ReturnType<typeof materials>;
const WORN: Mat[] = ['paint', 'silver', 'chrome', 'alloy'];

/** Puts parts together in the bike's own frame. */
class Shop {
  readonly group = new Group();
  /** `far` leaves out whatever can't be seen from across a field. */
  constructor(private m: ReturnType<typeof materials>, readonly far = false) {}
  private n(k: number, least: number) { return this.far ? Math.max(least, Math.round(k * 0.4)) : k; }
  put(g: BufferGeometry, mat: Mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (this.far) { g.computeBoundingSphere(); if (g.boundingSphere!.radius < 0.04) return; }
    if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z);
    // Where each point sits on the bike, for the wear
    if (WORN.includes(mat)) g.setAttribute('color', new BufferAttribute(new Float32Array(g.attributes.position.array), 3));
    this.group.add(new Mesh(g, this.m[mat] as Material));
  }
  /** A pipe through some points, bent smoothly. */
  pipe(pts: V3[], r: number, mat: Mat, n = pts.length * 4, round = r < 0.005 ? 5 : 7) { this.put(new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), false, 'catmullrom', 0.5), this.n(n, 4), r, this.n(round, 3)), mat); }
  /** A round bar between two points, `r` thick at one end and `q` at the other. */
  bar(a: V3, b: V3, r: number, mat: Mat, q = r, seg = r < 0.01 ? 7 : 11) { const A = new Vector3(...a), d = new Vector3(...b).sub(A), l = d.length(), g = new CylinderGeometry(q, r, l, this.n(seg, 3)); g.applyMatrix4(new Matrix4().compose(A.addScaledVector(d, 0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()), new Vector3(1, 1, 1))); this.put(g, mat); }
  /** A bolt, or anything else round with its axle across the bike. */
  disc(x: number, y: number, z: number, r: number, w: number, mat: Mat, seg = 18, q = r) { this.put(new CylinderGeometry(q, r, w, seg).rotateZ(-Math.PI / 2), mat, x, y, z); }
  block(w: number, h: number, d: number, mat: Mat, x: number, y: number, z: number, r = 0.01, rx = 0, ry = 0, rz = 0) { const small = Math.min(w, h, d), b = Math.min(r, small / 2.2); this.put(Math.max(w, h, d) < 0.03 || small < 0.005 ? new BoxGeometry(w, h, d) : bevelBox(w, h, d, b), mat, x, y, z, rx, ry, rz); }
  /** Pressed metal: rounded sections, each [y, z, half width, half depth, how square], skinned over. */
  skin(rows: [number, number, number, number, number?][], mat: Mat, steps = 4, round = 18) {
    if (this.far) { steps = 2; round = 8; }
    const at = (k: number) => new CatmullRomCurve3(rows.map((r) => new Vector3(r[k] ?? 2, 0, 0)), false, 'catmullrom', 0.5), c = [0, 1, 2, 3, 4].map(at), n = (rows.length - 1) * steps, pos: number[] = [], idx: number[] = [], v = new Vector3(), w = new Vector3();
    const q = (k: number, t: number) => c[k].getPoint(t, v).x;
    for (let j = 0; j <= n; j++) {
      const t = j / n, y = q(0, t), z = q(1, t), a = q(2, t), b = q(3, t), e = 2 / q(4, t), s = Math.min(1, t + 0.01), p = Math.max(0, t - 0.01); w.set(0, q(0, s) - q(0, p), q(1, s) - q(1, p)).normalize();
      for (let i = 0; i <= round; i++) { const o = (i / round) * Math.PI * 2, C = Math.cos(o), S = Math.sin(o), x = a * Math.sign(C) * Math.abs(C) ** e, d = b * Math.sign(S) * Math.abs(S) ** e; pos.push(x, y + w.z * d, z - w.y * d); if (i < round && j < n) { const k = j * (round + 1) + i; idx.push(k, k + 1, k + round + 1, k + 1, k + round + 2, k + round + 1); } }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); this.put(g, mat);
  }
  /** A mudguard: a curved strip following a wheel, from one angle to another (0 is straight up, more is further forward). */
  guard(y: number, z: number, r: number, half: number, from: number, to: number, mat: Mat) {
    const pos: number[] = [], idx: number[] = [], n = this.far ? 9 : 22, m = this.far ? 4 : 8;
    for (let j = 0; j <= n; j++) { const a = from + ((to - from) * j) / n; for (let i = 0; i <= m; i++) { const u = (i / m) * 2 - 1, drop = 0.034 * Math.abs(u) ** 2.6 - (Math.abs(u) > 0.97 ? 0.004 : 0), R = r - drop; pos.push(u * half, y + Math.cos(a) * R, z + Math.sin(a) * R); if (i < m && j < n) { const k = j * (m + 1) + i; idx.push(k, k + m + 1, k + 1, k + 1, k + m + 1, k + m + 2); } } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); this.put(g, mat);
  }
}

/** A wheel about its own axle: knobbly tyre, chrome rim, 36 spokes laced across one another, and a drum brake. */
function wheel(s: Shop, back: boolean) {
  const R = BIKE.r, T = back ? 0.04 : 0.036, rim = 0.216;
  s.put(new LatheGeometry([[rim - 0.004, -0.024], [rim + 0.014, -T * 0.86], [R - 0.03, -T], [R - 0.013, -T * 0.74], [R - 0.008, 0], [R - 0.013, T * 0.74], [R - 0.03, T], [rim + 0.014, T * 0.86], [rim - 0.004, 0.024]].map(([a, b]) => new Vector2(a, b)), s.far ? 18 : 40).rotateZ(Math.PI / 2), 'rubber');
  if (!s.far) for (let i = 0; i < 44; i++) { // blocks across the tread, every other row split
    const a = (i / 44) * Math.PI * 2, one = (x: number, w: number, r: number, tip: number) => s.put(new BoxGeometry(w, 0.016, 0.023).rotateZ(tip).translate(x, r, 0).rotateX(a), 'rubber');
    if (i % 2) { one(0, 0.03, R - 0.007, 0); } else for (const k of [1, -1]) { one(k * 0.014, 0.018, R - 0.008, 0); }
    for (const k of [1, -1]) one(k * T * 0.84, 0.02, R - 0.018, -k * 0.75);
  }
  s.put(new LatheGeometry([[rim - 0.012, -0.018], [rim + 0.004, -0.027], [rim + 0.006, -0.024], [rim - 0.008, -0.012], [rim - 0.014, 0], [rim - 0.008, 0.012], [rim + 0.006, 0.024], [rim + 0.004, 0.027], [rim - 0.012, 0.018], [rim - 0.018, 0], [rim - 0.012, -0.018]].map(([a, b]) => new Vector2(a, b)), s.far ? 18 : 40).rotateZ(Math.PI / 2), 'chrome');
  s.put(new LatheGeometry([[0.02, -0.05], [0.064, -0.05], [0.07, -0.046], [0.07, -0.038], [0.056, -0.03], [0.05, 0], [0.056, 0.03], [0.07, 0.036], [0.072, 0.05], [0.062, 0.056], [0.02, 0.058]].map(([a, b]) => new Vector2(a, b)), s.far ? 10 : 24).rotateZ(Math.PI / 2), 'alloy');
  for (let i = 0; i < 36; i += s.far ? 3 : 1) { const a = (i / 36) * Math.PI * 2, k = i % 2 ? 1 : -1, off = (i % 4 < 2 ? 1 : -1) * 0.62, b = a + off; s.bar([k * 0.038, Math.cos(b) * 0.066, Math.sin(b) * 0.066], [k * 0.005, Math.cos(a) * (rim - 0.014), Math.sin(a) * (rim - 0.014)], 0.0019, 'chrome', 0.0019, 3); }
  s.bar([0, rim - 0.01, 0.03], [0, rim - 0.045, 0.027], 0.004, 'black');
  if (back) { // sprocket, on the left
    const shape = new Shape(), n = 45; for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, r = i % 2 ? 0.101 : 0.107; i ? shape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : shape.moveTo(r, 0); }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, h = new Path(); h.absarc(Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0.017, 0, Math.PI * 2, true); shape.holes.push(h); }
    s.put(new ExtrudeGeometry(shape, { depth: 0.005, bevelEnabled: false, curveSegments: 5 }).rotateY(Math.PI / 2), 'silver', 0.066);
  }
}

/** Everything that turns with the handlebars, apart from the wheel. */
function front(s: Shop) {
  const { r, axles: [Z] } = BIKE;
  for (const k of [1, -1]) {
    const x = k * 0.071; s.bar(fork(x, -0.012), fork(x, 0.2), 0.0185, 'alloy', 0.017, 16); s.bar(fork(x, 0.1), fork(x, 0.46), 0.0135, 'chrome', 0.0135, 14);
    // Concertina rubbers up to the painted covers
    s.put(new LatheGeometry(Array.from({ length: 23 }, (_, i) => new Vector2((i % 2 ? 0.0285 : 0.0225) + (i < 2 || i > 20 ? -0.002 : 0), i * 0.0085)), 12).rotateX(-RAKE), 'rubber', ...fork(x, 0.195)); s.bar(fork(x, 0.375), fork(x, 0.53), 0.0265, 'paint', 0.0255, 18);
    s.block(0.03, 0.05, 0.036, 'alloy', x, r, Z, 0.008); s.disc(k * 0.096, r, Z, 0.013, 0.018, 'chrome', 6);
    // Stays for the mudguard
    s.pipe([[k * 0.082, r + 0.06, Z - 0.03], [k * 0.078, r + 0.19, Z - 0.13], [k * 0.05, r + 0.288, Z - 0.115]], 0.0045, 'chrome'); s.pipe([[k * 0.082, r + 0.05, Z + 0.02], [k * 0.079, r + 0.15, Z + 0.17], [k * 0.05, r + 0.235, Z + 0.215]], 0.0045, 'chrome');
  }
  s.block(0.185, 0.03, 0.062, 'paint', ...fork(0, 0.5, -0.025), 0.012, -RAKE); s.block(0.2, 0.022, 0.07, 'silver', ...fork(0, 0.635, -0.03), 0.01, -RAKE); for (const k of [1, -1]) { s.bar(fork(k * 0.071, 0.52), fork(k * 0.071, 0.635), 0.017, 'silver'); s.bar(fork(k * 0.071, 0.64), fork(k * 0.071, 0.652), 0.014, 'chrome', 0.014, 6); }
  s.guard(r, Z, 0.333, 0.055, -1.5, 0.95, 'silver'); s.put(new PlaneGeometry(0.1, 0.1, 1, 4), 'rubber', 0, r - 0.01, Z - 0.337, 0.14);
  // Headlamp, with the clock let into the top
  const y = 0.85, z = 0.405; s.put(new LatheGeometry([[0.001, -0.095], [0.04, -0.088], [0.066, -0.06], [0.076, -0.02], [0.078, 0.02]].map(([a, b]) => new Vector2(a, b)), 24).rotateX(Math.PI / 2), 'paint', 0, y, z); s.put(new TorusGeometry(0.078, 0.007, 10, 36), 'chrome', 0, y, z + 0.022); s.put(new SphereGeometry(0.155, 28, 10, 0, Math.PI * 2, 0, 0.51).rotateX(Math.PI / 2), 'lens', 0, y, z - 0.114);
  s.put(new SphereGeometry(0.07, 22, 8, 0, Math.PI * 2, 1.75, 1.3).rotateX(Math.PI / 2), 'glass', 0, y, z + 0.006); s.put(new SphereGeometry(0.013, 10, 8), 'piping', 0, y, z + 0.012); s.block(0.1, 0.003, 0.003, 'chrome', 0, y, z + 0.031);
  for (const k of [1, -1]) s.bar([k * 0.077, y, z - 0.01], [k * 0.077, y - 0.012, z - 0.055], 0.008, 'silver'); s.put(new CylinderGeometry(0.041, 0.036, 0.045, 26), 'black', 0, 0.932, 0.322, 0.42); s.put(new TorusGeometry(0.041, 0.004, 8, 28).rotateX(Math.PI / 2), 'chrome', 0, 0.953, 0.3315, 0.42);
  { const g = new BufferGeometry(), p = [0, 0, 0], u = [0.5, 0.5], ix: number[] = []; for (let i = 0; i <= 26; i++) { const a = (i / 26) * Math.PI * 2; p.push(Math.sin(a) * 0.039, 0, Math.cos(a) * 0.039); u.push(0.5 - Math.sin(a) * 0.5, 0.5 - Math.cos(a) * 0.5); if (i) ix.push(0, i, i + 1); } g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(u), 2)); g.setIndex(ix); g.computeVertexNormals(); s.put(g, 'dial', 0, 0.9555, 0.333, 0.42); }
  // Handlebars: up, out and back
  const side = (k: number): V3[] => [[k * 0.03, 0.862, 0.255], [k * 0.07, 0.885, 0.25], [k * 0.115, 0.965, 0.225], [k * 0.17, 0.995, 0.19], [k * 0.27, 0.99, 0.125], [k * 0.375, 0.98, 0.075]];
  s.bar([-0.035, 0.862, 0.255], [0.035, 0.862, 0.255], 0.0112, 'chrome'); for (const k of [1, -1]) s.block(0.024, 0.05, 0.036, 'silver', k * 0.028, 0.856, 0.256, 0.007, -RAKE); s.bar([-0.118, 0.966, 0.224], [0.118, 0.966, 0.224], 0.007, 'chrome');
  for (const k of [1, -1]) {
    s.pipe(side(k), 0.0112, 'chrome', 22, 9); const g0: V3 = [k * 0.262, 0.9905, 0.13], g1: V3 = [k * 0.377, 0.98, 0.074]; s.bar(g0, g1, 0.0165, 'rubber', 0.0165, 16);
    for (let i = 0; i < 9; i++) { const t = 0.08 + i * 0.1, d = new Vector3(g1[0] - g0[0], g1[1] - g0[1], g1[2] - g0[2]).normalize(), o = new TorusGeometry(0.0165, 0.0016, 3, 12); o.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), d)); s.put(o, 'rubber', g0[0] + (g1[0] - g0[0]) * t, g0[1] + (g1[1] - g0[1]) * t, g0[2] + (g1[2] - g0[2]) * t); }
    s.block(0.032, 0.038, 0.038, 'black', k * 0.24, 0.99, 0.143, 0.01, 0, k * 0.5); s.put(new CylinderGeometry(0.02, 0.02, 0.012, 16).rotateZ(Math.PI / 2), 'rubber', k * 0.379, 0.98, 0.073, 0, k * 0.5);
    // Mirrors on tall stalks
    s.pipe([[k * 0.215, 1.0, 0.16], [k * 0.225, 1.07, 0.165], [k * 0.27, 1.13, 0.15], [k * 0.305, 1.155, 0.135]], 0.0045, 'chrome'); s.put(new SphereGeometry(0.052, 22, 12).scale(1.05, 1, 0.34), 'black', k * 0.325, 1.175, 0.13, 0.05, -k * 0.12); s.put(new CylinderGeometry(0.046, 0.046, 0.003, 26).rotateX(Math.PI / 2).scale(1.05, 1, 1), 'glass', k * 0.325, 1.175, 0.1125, 0.05, -k * 0.12);
    // Indicators either side of the lamp
    s.bar([k * 0.07, 0.8, 0.385], [k * 0.15, 0.8, 0.385], 0.006, 'chrome'); s.put(new SphereGeometry(0.029, 18, 12).scale(0.9, 1, 1), 'black', k * 0.168, 0.8, 0.38); s.put(new SphereGeometry(0.0275, 18, 12, 0, Math.PI * 2, 0, 1.5).rotateX(Math.PI / 2), 'amber', k * 0.168, 0.8, 0.387);
  }
  // Brake lever for the right hand; the left has nothing to do, as there's no clutch
  s.pipe([[-0.235, 0.985, 0.165], [-0.275, 0.98, 0.17], [-0.33, 0.967, 0.145], [-0.385, 0.955, 0.108]], 0.0052, 'alloy'); s.put(new SphereGeometry(0.008, 10, 8), 'alloy', -0.386, 0.955, 0.107);
  // Brake and clock cables
  s.pipe([[-0.235, 0.985, 0.175], [-0.19, 0.99, 0.33], [-0.1, 0.84, 0.46], [-0.085, 0.6, 0.5], [-0.083, 0.42, 0.55], [-0.075, 0.35, 0.585]], 0.0036, 'black', 40, 6); s.pipe([[0, 0.92, 0.35], [0.05, 0.84, 0.43], [0.088, 0.66, 0.465], [0.088, 0.44, 0.545], [0.078, 0.33, 0.6]], 0.0034, 'black', 36, 6);
  s.bar([-0.066, 0.345, 0.575], [-0.066, 0.29, 0.605], 0.006, 'alloy');
}

/** The frame, the engine, the seat, the rack, and everything hung on them. */
function body(s: Shop) {
  const { r, axles: [, Z] } = BIKE;
  s.bar([0, 0.69, 0.338], [0, 0.866, 0.248], 0.029, 'paint', 0.027, 20);
  // One big pressing, from the steering head down over the engine and up under the seat
  s.skin([[0.79, 0.262, 0.027, 0.046, 2.2], [0.735, 0.235, 0.031, 0.049, 2.4], [0.63, 0.172, 0.036, 0.047, 2.6], [0.545, 0.085, 0.04, 0.045, 2.7], [0.505, -0.02, 0.046, 0.049, 2.8], [0.52, -0.125, 0.056, 0.063, 2.8], [0.575, -0.225, 0.064, 0.076, 2.8], [0.627, -0.33, 0.062, 0.062, 2.8], [0.652, -0.44, 0.055, 0.045, 2.8], [0.66, -0.54, 0.046, 0.03, 2.8]], 'paint', 4, 20);
  s.skin([[0.47, -0.1, 0.045, 0.05, 3], [0.4, -0.145, 0.05, 0.045, 3], [0.315, -0.165, 0.05, 0.034, 3]], 'paint', 5);
  // The sides come up from it to hold the tank
  s.skin([[0.5, -0.19, 0.045, 0.08, 3], [0.56, -0.205, 0.066, 0.115, 3.2], [0.62, -0.215, 0.08, 0.145, 3.4], [0.665, -0.22, 0.093, 0.165, 3.6]], 'paint', 3, 22); s.skin([[0.645, -0.34, 0.066, 0.05, 3], [0.668, -0.42, 0.064, 0.036, 3], [0.672, -0.52, 0.056, 0.026, 3], [0.668, -0.62, 0.045, 0.018, 3]], 'paint', 3);
  for (const k of [1, -1]) { // badge and seam down the side of the pressing
    s.pipe([[k * 0.034, 0.72, 0.232], [k * 0.0385, 0.63, 0.172], [k * 0.0425, 0.545, 0.085], [k * 0.0485, 0.505, -0.02], [k * 0.0585, 0.52, -0.125]], 0.0022, 'paint', 26, 5); s.block(0.004, 0.022, 0.085, 'chrome', k * 0.041, 0.585, 0.13, 0.002, 0.78);
  }
  // Tank, and the saddle on top of it
  s.skin([[0.675, -0.035, 0.03, 0.035, 2.6], [0.678, -0.06, 0.088, 0.046, 3], [0.682, -0.16, 0.112, 0.054, 3.2], [0.684, -0.28, 0.108, 0.054, 3.2], [0.684, -0.36, 0.085, 0.045, 3], [0.682, -0.385, 0.03, 0.03, 2.6]], 'paint', 4, 20); s.put(new CylinderGeometry(0.03, 0.032, 0.024, 22), 'chrome', 0.045, 0.742, -0.09); for (let i = 0; i < 12; i++) s.block(0.005, 0.02, 0.006, 'chrome', 0.045 + Math.cos(i * 0.5236) * 0.0315, 0.742, -0.09 + Math.sin(i * 0.5236) * 0.0315, 0.002, 0, -i * 0.5236);
  {
    const pos: number[] = [], idx: number[] = [], n = s.far ? 8 : 18, m = s.far ? 8 : 18, wide = (t: number) => 0.066 + 0.078 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) ** 1.5, end = (t: number) => Math.sqrt(Math.max(0, 1 - Math.abs(t * 2 - 1) ** 6));
    for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const t = j / n, a = (i / m) * Math.PI, w = wide(t) * end(t), c = Math.cos(a), q = Math.sin(a) ** 0.55; pos.push(-Math.sign(c) * Math.abs(c) ** 0.72 * w, 0.738 + (0.045 + 0.016 * t ** 2 + 0.008 * (1 - t) ** 2) * q * (0.35 + 0.65 * end(t)) - 0.006 * Math.cos(c * 2) * q, -0.03 - t * 0.35); if (j < n && i < m) { const k = j * (m + 1) + i; idx.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1); } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); s.put(g, 'vinyl');
    const rim: V3[] = []; for (let i = 0; i <= 40; i++) { const u = (i / 40) * 2, k = u < 1 ? 1 : -1, t = u < 1 ? u : 2 - u; rim.push([k * wide(t) * end(t), 0.739, -0.03 - t * 0.35]); } s.pipe(rim, 0.0042, 'piping', 50, 5);
    for (const k of [1, -1]) for (const z of [-0.3, -0.34]) s.put(new TorusGeometry(0.016, 0.004, 6, 14).rotateX(Math.PI / 2), 'chrome', k * 0.07, 0.728 + (z + 0.34) * 0.2, z);
  }
  engine(s); exhaust(s);
  // Boxes either side: the battery on the left, the air cleaner on the right, and its tall snorkel out of the wet
  s.block(0.055, 0.125, 0.155, 'paint', 0.096, 0.52, -0.26, 0.022, 0.1); s.disc(0.125, 0.545, -0.255, 0.014, 0.008, 'chrome', 18); s.block(0.05, 0.11, 0.13, 'black', -0.085, 0.54, -0.285, 0.02, 0.1);
  s.pipe([[0.06, 0.58, -0.3], [0.1, 0.62, -0.385], [0.112, 0.7, -0.425], [0.112, 0.79, -0.43]], 0.0215, 'black', 24, 14); s.put(new LatheGeometry([[0.021, 0], [0.034, 0.008], [0.036, 0.03], [0.028, 0.044], [0.001, 0.05]].map(([a, b]) => new Vector2(a, b)), 22), 'black', 0.112, 0.78, -0.43);
  s.pipe([[0, 0.48, 0.1], [-0.01, 0.53, 0.03], [-0.03, 0.55, -0.06], [-0.065, 0.55, -0.2]], 0.014, 'black', 20, 10);
  // Swinging arm, springs, chain and its guard
  for (const k of [1, -1]) {
    s.bar([k * 0.078, 0.335, -0.17], [k * 0.088, r, Z], 0.0165, 'paint', 0.013, 14); s.block(0.02, 0.036, 0.075, 'silver', k * 0.092, r, Z - 0.006, 0.006); s.disc(k * 0.108, r, Z, 0.013, 0.014, 'chrome', 6);
    const top = new Vector3(k * 0.105, 0.665, -0.47), foot = new Vector3(k * 0.108, 0.335, -0.585), up = top.clone().sub(foot).normalize(), turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), up), P = (t: number): V3 => foot.clone().lerp(top, t).toArray() as V3;
    s.bar(P(0), P(0.45), 0.0125, 'iron'); s.bar(P(0.3), P(0.95), 0.008, 'chrome'); s.bar(P(0.52), P(0.97), 0.0285, 'chrome', 0.0265, 20);
    { const coil: Vector3[] = [], l = top.distanceTo(foot); for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2 * 8; coil.push(new Vector3(Math.cos(a) * 0.0225, l * (0.12 + 0.46 * (i / 96)), Math.sin(a) * 0.0225).applyQuaternion(turn).add(foot)); } s.put(new TubeGeometry(new CatmullRomCurve3(coil), s.far ? 8 : 84, 0.0038, 4), 'silver'); }
    for (const q of [top, foot]) { s.disc(q.x, q.y, q.z, 0.017, 0.026, 'rubber', 16); s.disc(q.x + k * 0.017, q.y, q.z, 0.011, 0.01, 'chrome', 6); }
    // Rails under the rack, from the seat back to the lamp
    s.pipe([[k * 0.052, 0.66, -0.4], [k * 0.088, 0.672, -0.48], [k * 0.088, 0.69, -0.72], [k * 0.07, 0.68, -0.9]], 0.0085, 'iron');
  }
  if (!s.far) { // chain: two runs and a tooth of detail, with the guard above
    const x = 0.07, [fy, fz, fr] = [0.335, -0.105, 0.034], rr = 0.106, run = (k: number) => { const a: V3 = [x, fy + k * fr, fz], b: V3 = [x, r + k * rr, Z]; const n = 40; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, sag = k < 0 ? Math.sin(t * Math.PI) * 0.014 : 0; s.block(i % 2 ? 0.009 : 0.0065, 0.0095, 0.0145, 'iron', x, a[1] + (b[1] - a[1]) * t - sag, a[2] + (b[2] - a[2]) * t, 0.003, Math.atan2(b[1] - a[1], -(b[2] - a[2]))); } }; run(1); run(-1);
    for (let i = 0; i < 22; i++) { const a = Math.PI / 2 + (i / 21) * Math.PI; s.block(0.008, 0.0095, 0.015, 'iron', x, r + Math.sin(a) * rr, Z + Math.cos(a) * rr, 0.003, -a + Math.PI / 2); }
    s.pipe([[x + 0.004, 0.4, -0.17], [x + 0.004, 0.418, -0.36], [x + 0.004, 0.424, -0.56], [x + 0.004, 0.395, -0.69]], 0.0175, 'silver', 28, 10);
  }
  s.guard(r, Z, 0.345, 0.062, 0.85, -1.62, 'paint');
  // Lamp, plate and indicators on the tail
  s.block(0.085, 0.06, 0.05, 'black', 0, 0.565, -0.872, 0.012, 0.35); s.block(0.08, 0.056, 0.034, 'red', 0, 0.562, -0.9, 0.014, 0.35); s.block(0.15, 0.006, 0.05, 'iron', 0, 0.52, -0.895, 0.002, 0.2); s.block(0.2, 0.1, 0.004, 'silver', 0, 0.455, -0.932, 0.002, 0.16); s.put(new PlaneGeometry(0.196, 0.096).rotateY(Math.PI), 'plate', 0, 0.455, -0.9355, 0.16);
  for (const k of [1, -1]) { s.bar([0, 0.605, -0.86], [k * 0.13, 0.605, -0.86], 0.006, 'chrome'); s.put(new SphereGeometry(0.029, 18, 12).scale(0.9, 1, 1), 'black', k * 0.148, 0.605, -0.858); s.put(new SphereGeometry(0.0275, 18, 12, 0, Math.PI * 2, 0, 1.5).rotateX(-Math.PI / 2), 'amber', k * 0.148, 0.605, -0.865); }
  rack(s);
  // Pegs, pedals and the stand
  s.bar([-0.19, 0.255, 0.02], [0.19, 0.255, 0.02], 0.0095, 'iron'); for (const k of [1, -1]) { s.bar([k * 0.145, 0.266, 0.02], [k * 0.245, 0.27, 0.02], 0.0155, 'rubber', 0.0155, 14); for (let i = 0; i < 5; i++) s.disc(k * (0.157 + i * 0.019), 0.268, 0.02, 0.0185, 0.007, 'rubber', 12); s.bar([k * 0.07, 0.3, -0.03], [k * 0.07, 0.255, 0.02], 0.01, 'iron'); }
  s.pipe([[-0.1, 0.25, -0.05], [-0.128, 0.245, 0.03], [-0.132, 0.262, 0.12], [-0.155, 0.285, 0.15]], 0.0062, 'chrome'); s.block(0.042, 0.01, 0.034, 'rubber', -0.165, 0.292, 0.152, 0.004);
  s.pipe([[0.118, 0.3, 0.14], [0.135, 0.298, 0.1], [0.135, 0.292, 0.02], [0.132, 0.298, -0.075]], 0.0062, 'chrome'); for (const z of [0.142, -0.08]) s.bar([0.118, 0.302, z], [0.162, 0.304, z], 0.0095, 'rubber');
  // Cables back from the bars, and a loom along the frame
  s.pipe([[-0.06, 0.9, 0.3], [-0.07, 0.8, 0.32], [-0.055, 0.68, 0.24], [-0.05, 0.56, 0.12], [-0.03, 0.47, 0.06]], 0.0036, 'black', 30, 6); s.pipe([[0.05, 0.87, 0.3], [0.056, 0.76, 0.29], [0.043, 0.64, 0.2], [0.05, 0.53, 0.07], [0.056, 0.47, -0.05]], 0.0052, 'black', 30, 6);
}

/** A little single lying on its back, with its head towards the front wheel. */
function engine(s: Shop) {
  s.block(0.15, 0.17, 0.25, 'alloy', 0, 0.33, -0.03, 0.04); s.block(0.12, 0.05, 0.2, 'alloy', 0, 0.243, -0.03, 0.02);
  // Left: generator and the little gearbox behind it. Right: clutch cover
  s.put(new LatheGeometry([[0.001, 0.05], [0.05, 0.048], [0.073, 0.036], [0.08, 0.012], [0.081, 0]].map(([a, b]) => new Vector2(a, b)), 34).rotateZ(-Math.PI / 2), 'alloy', 0.073, 0.335, 0.03); s.block(0.05, 0.11, 0.11, 'alloy', 0.085, 0.325, -0.1, 0.02); s.disc(0.124, 0.335, 0.03, 0.022, 0.006, 'chrome', 20);
  s.put(new LatheGeometry([[0.001, 0.052], [0.055, 0.05], [0.082, 0.038], [0.09, 0.012], [0.091, 0]].map(([a, b]) => new Vector2(a, b)), 34).rotateZ(Math.PI / 2), 'alloy', -0.073, 0.325, -0.015); s.block(0.045, 0.12, 0.13, 'alloy', -0.085, 0.315, -0.08, 0.025); s.disc(-0.122, 0.37, -0.085, 0.015, 0.016, 'black', 16);
  for (let i = 0; i < 8; i++) { const a = i * 0.785; s.disc(0.08, 0.335 + Math.cos(a) * 0.088, 0.03 + Math.sin(a) * 0.088, 0.0055, 0.012, 'chrome', 6); s.disc(-0.08, 0.325 + Math.cos(a) * 0.097, -0.015 + Math.sin(a) * 0.097, 0.0055, 0.012, 'chrome', 6); }
  // Barrel and head, finned
  const tip = 0.07; s.put(new CylinderGeometry(0.041, 0.045, 0.1, 20).rotateX(Math.PI / 2), 'iron', 0, 0.37, 0.135, -tip);
  for (let i = 0; i < 8; i++) s.block(0.122, 0.118, 0.0042, 'iron', 0, 0.368 + i * 0.0009, 0.105 + i * 0.0108, 0.002, -tip);
  s.block(0.1, 0.1, 0.085, 'alloy', 0, 0.377, 0.226, 0.018, -tip); for (let i = 0; i < 5; i++) s.block(0.126, 0.122, 0.004, 'alloy', 0, 0.3755 + i * 0.001, 0.197 + i * 0.0125, 0.002, -tip);
  s.put(new CylinderGeometry(0.036, 0.042, 0.018, 24).rotateZ(-Math.PI / 2), 'alloy', 0.066, 0.378, 0.228); for (let i = 0; i < 3; i++) s.bar([0.076, 0.378 + Math.cos(i * 2.1) * 0.026, 0.228 + Math.sin(i * 2.1) * 0.026], [0.081, 0.378 + Math.cos(i * 2.1) * 0.026, 0.228 + Math.sin(i * 2.1) * 0.026], 0.005, 'chrome', 0.005, 6);
  for (const k of [1, -1]) s.put(new CylinderGeometry(0.024, 0.024, 0.016, 18), 'alloy', 0, 0.378 + k * 0.058, 0.232); s.block(0.05, 0.036, 0.012, 'alloy', 0, 0.38, 0.274, 0.005, -tip);
  s.bar([-0.05, 0.39, 0.235], [-0.085, 0.405, 0.245], 0.009, 'black'); s.pipe([[-0.085, 0.405, 0.245], [-0.1, 0.45, 0.22], [-0.06, 0.53, 0.13], [-0.03, 0.55, 0.08]], 0.0036, 'black', 22, 6);
  // Carburettor on top
  s.pipe([[0, 0.432, 0.232], [0, 0.462, 0.215], [0, 0.474, 0.175]], 0.014, 'alloy', 14, 10); s.put(new CylinderGeometry(0.0215, 0.0215, 0.075, 18), 'alloy', 0, 0.478, 0.145); s.put(new CylinderGeometry(0.023, 0.023, 0.014, 18), 'black', 0, 0.52, 0.145); s.put(new SphereGeometry(0.023, 16, 8, 0, 6.29, 1.57, 1.57), 'alloy', 0, 0.44, 0.145);
  // Kick start
  s.bar([-0.12, 0.3, -0.1], [-0.142, 0.3, -0.1], 0.011, 'chrome'); s.pipe([[-0.14, 0.3, -0.1], [-0.15, 0.36, -0.14], [-0.155, 0.44, -0.17]], 0.0078, 'chrome'); s.bar([-0.155, 0.445, -0.172], [-0.205, 0.447, -0.172], 0.011, 'rubber');
  // Bash plate and the hoops in front of it
  s.put(new PlaneGeometry(0.13, 0.25, 1, 1).rotateX(-Math.PI / 2), 'silver', 0, 0.207, -0.01); s.put(new PlaneGeometry(0.13, 0.12, 1, 1).rotateX(-Math.PI / 2), 'silver', 0, 0.248, 0.157, -0.75);
  for (const k of [1, -1]) s.pipe([[k * 0.032, 0.66, 0.235], [k * 0.07, 0.56, 0.275], [k * 0.08, 0.4, 0.292], [k * 0.076, 0.28, 0.225], [k * 0.07, 0.205, 0.09], [k * 0.068, 0.203, -0.12], [k * 0.06, 0.3, -0.17]], 0.0105, 'silver', 26, 8); s.bar([-0.08, 0.38, 0.29], [0.08, 0.38, 0.29], 0.0085, 'silver');
}

/** Up out of the way of rocks and rivers, along the right-hand side, behind a slotted shield. */
function exhaust(s: Shop) {
  s.pipe([[0, 0.318, 0.235], [-0.035, 0.283, 0.225], [-0.105, 0.29, 0.19], [-0.137, 0.37, 0.135], [-0.148, 0.452, 0.06], [-0.152, 0.487, -0.06], [-0.152, 0.5, -0.18]], 0.0135, 'chrome', 30, 10);
  const a = new Vector3(-0.153, 0.5, -0.17), b = new Vector3(-0.158, 0.575, -0.77), d = b.clone().sub(a).normalize(), q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d), l = a.distanceTo(b);
  const along = (g: BufferGeometry, mat: Mat) => s.put(g.applyQuaternion(q), mat, a.x, a.y, a.z);
  along(new LatheGeometry([[0.0135, 0], [0.018, 0.02], [0.037, 0.1], [0.04, 0.14], [0.04, l - 0.05], [0.036, l - 0.025], [0.014, l - 0.012], [0.0135, l + 0.04], [0.0105, l + 0.04], [0.0105, l - 0.01]].map(([x, y]) => new Vector2(x, y)), 26), 'iron');
  // The shield: a curved sheet standing off it, with rows of slots
  const L = l - 0.11, R = 0.053, half = 0.95, seg = s.far ? 4 : 12; along(new CylinderGeometry(R, R, L, seg, s.far ? 1 : 8, true, -Math.PI / 2 - half, half * 2).translate(0, L / 2 + 0.07, 0), 'chrome');
  for (const e of [0, L]) along(new TorusGeometry(R, 0.0022, 4, 14, half * 2).rotateX(-Math.PI / 2).rotateY(Math.PI - half).translate(0, e + 0.07, 0), 'chrome');
  if (!s.far) for (let i = 0; i < 10; i++) for (const o of [-0.52, 0, 0.52]) along(new CylinderGeometry(R + 0.0007, R + 0.0007, 0.0095, 4, 1, true, -Math.PI / 2 + o - 0.17, 0.34).translate(0, 0.125 + (i * (L - 0.11)) / 9, 0), 'black');
  for (const t of [0.12, 0.45]) { const p = a.clone().addScaledVector(d, t); s.bar([p.x + 0.035, p.y, p.z], [-0.085, p.y + 0.03, p.z], 0.007, 'iron'); }
}

/** As big as the saddle and twice as useful. */
function rack(s: Shop) {
  const y = BIKE.rack.y, z0 = -0.425, z1 = -0.94, w = 0.155, loop: V3[] = [];
  const corner = (x: number, z: number, a: number) => { for (let i = 0; i <= 4; i++) { const o = a + (i / 4) * (Math.PI / 2); loop.push([x + Math.cos(o) * 0.035, y, z + Math.sin(o) * 0.035]); } };
  corner(w - 0.035, z0 - 0.035, 0); corner(-w + 0.035, z0 - 0.035, Math.PI / 2); corner(-w + 0.035, z1 + 0.035, Math.PI); corner(w - 0.035, z1 + 0.035, Math.PI * 1.5);
  s.put(new TubeGeometry(new CatmullRomCurve3(loop.map((p) => new Vector3(...p)), true, 'catmullrom', 0.1), s.far ? 20 : 44, 0.0088, s.far ? 4 : 7, true), 'silver');
  for (let i = 0; i < 7; i++) { const z = z0 - 0.055 - i * 0.0675; s.block(w * 2 - 0.008, 0.005, 0.027, 'silver', 0, y + 0.004, z, 0.002); for (const k of [1, -1]) s.put(new CylinderGeometry(0.004, 0.004, 0.003, 6), 'chrome', k * 0.088, y + 0.008, z); }
  for (const k of [1, -1]) {
    s.bar([k * 0.088, y, z0 - 0.02], [k * 0.088, y, z1 + 0.02], 0.007, 'silver'); s.bar([k * 0.088, y, -0.5], [k * 0.088, 0.68, -0.5], 0.0075, 'silver'); s.bar([k * 0.088, y, -0.86], [k * 0.078, 0.683, -0.87], 0.0075, 'silver');
    // Side rails, to tie things to
    s.pipe([[k * w, y, -0.5], [k * (w + 0.018), 0.69, -0.52], [k * (w + 0.018), 0.675, -0.66], [k * (w + 0.018), 0.69, -0.82], [k * w, y, -0.85]], 0.0062, 'silver', 30, 8);
  }
  // A spare can of petrol, on the side away from the exhaust
  s.block(0.06, 0.15, 0.2, 'paint', 0.152, 0.6, -0.7, 0.022); s.put(new CylinderGeometry(0.016, 0.016, 0.02, 16), 'chrome', 0.152, 0.682, -0.64); s.block(0.008, 0.16, 0.018, 'iron', 0.184, 0.6, -0.65, 0.003); s.block(0.008, 0.16, 0.018, 'iron', 0.184, 0.6, -0.75, 0.003); s.bar([0.088, 0.66, -0.7], [0.13, 0.64, -0.7], 0.007, 'iron');
}

type Set4 = { body: Group; front: Group; wheels: [Group, Group]; stand: Group };
const made: (Set4 | null)[] = [null, null];
function make(far: boolean): Set4 {
  const m = (shared ??= materials()), shop = (fn: (s: Shop) => void) => { const s = new Shop(m, far); fn(s); mergeByMaterial(s.group); s.group.traverse((o) => { o.castShadow = o.receiveShadow = true; }); return s.group; };
  return { body: shop(body), front: shop(front), wheels: [shop((s) => wheel(s, false)), shop((s) => wheel(s, true))] as [Group, Group], stand: shop((s) => { s.bar([0, 0, 0], [0.03, -0.235, 0.02], 0.0085, 'iron'); s.block(0.05, 0.008, 0.04, 'iron', 0.04, -0.238, 0.022, 0.003); }) };
}

/** Beyond this, in metres, the plainer one does. */
const FAR = 26;
/** The farm bike. They all share one set of parts, so another costs next to nothing. */
export class BikeModel {
  readonly group = new Group();
  private bars = new Group(); private inner = new Group(); private front = new Group(); private rear = new Group(); private stand = new Group(); private rolled = 0;
  private sets: Object3D[][] = [[], []]; private plain = -1;
  constructor() {
    const head = new Group(); head.position.copy(HEAD); head.rotation.x = -RAKE;
    // The fork was drawn where it stands, so take the lean back out of it
    this.inner.applyMatrix4(new Matrix4().makeRotationX(RAKE).multiply(new Matrix4().makeTranslation(-HEAD.x, -HEAD.y, -HEAD.z)));
    this.front.position.set(0, BIKE.r, BIKE.axles[0]); this.rear.position.set(0, BIKE.r, BIKE.axles[1]); this.stand.position.set(0.075, 0.25, -0.1);
    this.inner.add(this.front); this.bars.add(this.inner); head.add(this.bars); this.group.add(head, this.rear, this.stand); this.parked(false); this.away(0);
  }
  /** Call with how far off the eye is. */
  away(d: number) {
    const k = d > FAR ? 1 : 0; if (k === this.plain) return; this.plain = k;
    if (!this.sets[k].length) { const p = (made[k] ??= make(!!k)), on = (to: Group, g: Group) => { const c = g.clone(); to.add(c); this.sets[k].push(c); }; on(this.group, p.body); on(this.inner, p.front); on(this.front, p.wheels[0]); on(this.rear, p.wheels[1]); on(this.stand, p.stand); }
    this.sets.forEach((s, i) => s.forEach((o) => (o.visible = i === k)));
  }
  /** Radians, left is positive. */
  steer(a: number) { this.bars.rotation.y = a; }
  /** Metres gone since last time. */
  roll(d: number) { this.rolled = (this.rolled + d / BIKE.r) % (Math.PI * 2); this.front.rotation.x = this.rear.rotation.x = this.rolled; }
  /** Lights on, front and back. */
  lit(on: boolean) { if (on === this.bright || !shared) return; this.bright = on; this.beam ??= (() => { const b = new Mesh(new SphereGeometry(0.155, 20, 6, 0, Math.PI * 2, 0, 0.5).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: '#fff2cf' })); b.position.set(0, 0.85, 0.2925); this.inner.add(b); return b; })(); this.beam.visible = on; }
  private bright = false; private beam: Mesh | null = null;
  /** The stand down, or folded up along the frame. Leaning on it is up to whoever parks it. */
  parked(on: boolean) { this.stand.rotation.set(on ? 0 : 1.45, 0, on ? 0.28 : 0); }
  /** Where a hand goes, 0 for the right and 1 for the left, in the world. Its matrices have to be up to date. */
  grip(i: number, out: Vector3) { return this.inner.localToWorld(out.set((i ? 1 : -1) * BIKE.grip.x, BIKE.grip.y, BIKE.grip.z)); }
}
