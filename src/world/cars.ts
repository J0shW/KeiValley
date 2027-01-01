import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, LatheGeometry, SphereGeometry, Vector2, Vector3 } from 'three';
import type { Kit, Place } from './Kit';
import type { Build } from './vehicles';

/**
 * Bodies pressed out of sheet metal. The roof line is drawn as a side view, the sides hang from it with the wheel
 * arches cut out, and then everything on the car, glass and bumpers and all, is bent together: in towards the roof,
 * in under the sills, and round at the nose and tail.
 */
type P = [z: number, y: number];
type Q = [P, P, P, P];
/** How shiny something is, from rubber to glass. */
export const GLOSS = { rubber: 0.02, plastic: 0.22, paint: 0.66, chrome: 0.86, glass: 1 };
export const INK = { glass: '#141d21', black: '#191b1c', trim: '#2c2f30', chrome: '#cfd3d2', gap: '#121314', plate: '#eeeee6', kei: '#e3bf3c', amber: '#e07f22' };

interface Form { half: number; length: number; /** Height of the waist, and how fast it leans in above there, per metre. */ belt: number; lean: number; /** How far the nose and the tail come forward in the middle. */ bow: number; stern: number; wheels: { r: number; at: readonly number[] }; sill: number }

export class Body {
  constructor(private kit: Kit, private f: Form, private paint: string) {}

  private bend(g: BufferGeometry) {
    const { half, length, belt, lean, bow, stern } = this.f, p = g.attributes.position as BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), u = x / half, t = z / (length / 2), end = Math.abs(t) ** 7, up = Math.max(0, y - belt), low = Math.max(0, belt * 0.62 - y);
      p.setX(i, x * (1 - lean * up - 0.16 * low * low - 0.045 * end)); p.setZ(i, z - Math.sign(t) * (t > 0 ? bow : stern) * u * u * end);
    }
    g.computeVertexNormals(); return g;
  }
  /** Put a shape on, bent to the body. */
  put(color: string, gloss: number, g: BufferGeometry, mat: 'auto' | Build['head'] = 'auto', p: Place = {}) {
    this.bend(g); this.kit.geo(mat === 'plain' ? 'auto' : mat, color, shine(g, gloss), 0, 0, 0, p);
  }
  box(color: string, gloss: number, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, mat?: Build['head']) {
    const g = new BoxGeometry(w, h, d, w > 0.5 ? 8 : 1, 1, d > 0.8 ? 6 : 1).toNonIndexed(); if (rx) g.rotateX(rx); this.put(color, gloss, g.translate(x, y, z), mat);
  }
  /** The same on both sides. */
  pair(color: string, gloss: number, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, mat?: Build['head']) { for (const s of [-1, 1]) this.box(color, gloss, w, h, d, s * x, y, z, rx, mat); }

  /** The shell itself. `levels` are heights where the sides need an edge. */
  shell(line: P[], levels: number[] = [], tone?: Place['tone'], corner = 0.07) {
    const { half, belt, wheels, sill } = this.f, R = wheels.r * 1.24, round: P[] = [];
    line.forEach((p, i) => {
      if (!i || Math.abs(p[1] - (line[i - 1]?.[1] ?? 9)) < 0.1 && Math.abs(p[0] - line[i - 1][0]) < 0.01 || Math.abs(p[1] - (line[i + 1]?.[1] ?? 9)) < 0.1 && Math.abs(p[0] - line[i + 1][0]) < 0.01 || i === line.length - 1) { round.push(p); return; }
      const to = (q: P): P => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(0.055, l * 0.4) / l; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; }, a = to(line[i - 1]), b = to(line[i + 1]);
      round.push(a, [(a[0] + b[0]) / 4 + p[0] / 2, (a[1] + b[1]) / 4 + p[1] / 2], b);
    });
    const top = (z: number) => { let i = 1; while (i < round.length - 1 && round[i][0] < z) i++; const [a, b] = [round[i - 1], round[i]]; return a[1] + ((b[1] - a[1]) * (z - a[0])) / (b[0] - a[0] || 1); };
    const extra: number[] = [], z0 = round[0][0], z1 = round[round.length - 1][0];
    for (const c of wheels.at) for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; extra.push(c - Math.cos(a) * R); }
    for (let z = Math.ceil(z0 / 0.3) * 0.3; z < z1; z += 0.3) extra.push(z);
    const rows = [...round, ...extra.filter((z) => z > z0 + 0.01 && z < z1 - 0.01 && !round.some((q) => Math.abs(q[0] - z) < 0.008)).map((z): P => [z, top(z)])].sort((a, b) => a[0] - b[0]);
    const foot = (z: number) => { for (const c of wheels.at) { const d = Math.abs(z - c); if (d < R) return Math.max(sill, wheels.r + Math.sqrt(R * R - d * d)); } return sill; };
    const rings = rows.map(([z, y], i) => {
      const p = rows[Math.max(0, i - 1)], q = rows[Math.min(rows.length - 1, i + 1)], dome = crown(p, q);
      const b = Math.min(foot(z), y - 0.01), side = Math.max(b, y - corner * (0.2 + 40 * dome)), hs = [b, ...[...levels, belt * 0.8, belt, belt + 0.25].sort((p, q) => p - q).map((h) => Math.min(side, Math.max(b, h))), side], out: number[] = [];
      const c = y - side, one: [number, number][] = hs.map((h) => [half, h]);
      for (const a of [0.4, 0.8, 1.2, Math.PI / 2]) one.push([half - c * (1 - Math.cos(a)), side + c * Math.sin(a)]);
      for (const k of [0.66, 0.33]) one.push([(half - c) * k, y + dome * (1 - k * k)]);
      const all = [...one, [0, y + dome], ...one.slice().reverse().map(([x, h]) => [-x, h])]; for (const [x, h] of all) out.push(x, h, z); return out;
    });
    const n = rings[0].length / 3, idx: number[] = [];
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k, b = a + 1, c = a + n, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(rings.flat()), 3)); g.setIndex(idx); this.put(this.paint, GLOSS.paint, g, 'auto', { tone });
    // What you see through the wheel arches, and underneath
    for (const c of wheels.at) {
      if (c - R < z0 - 0.2 || c + R > z1 + 0.2) continue;
      for (const s of [-1, 1]) { const w = new CylinderGeometry(R, R, 0.3, 12, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(s * (half - 0.152), wheels.r, c); flip(w); this.put(INK.gap, GLOSS.rubber, w); }
      this.put(INK.gap, GLOSS.rubber, new CylinderGeometry(R, R, half * 2 - 0.6, 14, 1, false).rotateZ(Math.PI / 2).translate(0, wheels.r, c));
    }
    this.box(INK.gap, GLOSS.rubber, half * 1.84, 0.12, z1 - z0 - 0.12, 0, sill + 0.06, (z0 + z1) / 2);
  }
  /** A four-sided panel lying on the side of the body, `out` proud of it. Corners go round from the lower front. */
  panel(color: string, gloss: number, [a, b, c, d]: Q, out = 0.004, side: 0 | 1 | -1 = 0) {
    const nu = Math.max(1, Math.round(Math.abs(a[0] - b[0]) / 0.25)), nv = 3;
    for (const s of side ? [side] : [-1, 1]) this.put(color, gloss, grid(nu, nv, (u, v) => { const z = (a[0] + (b[0] - a[0]) * u) * (1 - v) + (d[0] + (c[0] - d[0]) * u) * v, y = (a[1] + (b[1] - a[1]) * u) * (1 - v) + (d[1] + (c[1] - d[1]) * u) * v; return [s * (this.f.half + out), y, z]; }, s < 0));
  }
  /** A window in its rubber. */
  pane(q: Q, side: 0 | 1 | -1 = 0) {
    const mid = q.reduce((m, p) => [m[0] + p[0] / 4, m[1] + p[1] / 4], [0, 0]), grow = q.map(([z, y]): P => [z + Math.sign(z - mid[0]) * 0.022, y + Math.sign(y - mid[1]) * 0.022]) as Q;
    this.panel(INK.trim, GLOSS.plastic, grow, 0.003, side); this.panel(INK.glass, GLOSS.glass, q, 0.008, side);
  }
  /** A gap between panels, along a line on the side. */
  seam(line: P[], color = INK.gap, wide = 0.011, out = 0.003) {
    for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: P = [((b[1] - a[1]) / l) * wide / 2, (-(b[0] - a[0]) / l) * wide / 2], q: Q = [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]]; this.panel(color, GLOSS.rubber, turned(q), out); }
  }
  /** Something lying across the body from side to side, between two points of the side view: windscreens, grilles, shut lines. */
  across(color: string, gloss: number, lo: P, hi: P, wlo: number, whi = wlo, out = 0.01, domed = true) {
    const dome = crown(lo, hi);
    const dz = hi[0] - lo[0], dy = hi[1] - lo[1], l = Math.hypot(dz, dy) || 1, s = lo[0] >= 0 ? 1 : -1, n: P = [Math.abs(dy / l) * s, Math.abs(dz / l)], flat = Math.abs(dy) < Math.abs(dz) * 0.3;
    this.put(color, gloss, grid(8, 4, (u, v) => { const w = wlo + (whi - wlo) * v, x = (u - 0.5) * w, k = domed ? dome * (1 - ((2 * x) / (this.f.half * 2)) ** 2) : 0; return [x, lo[1] + dy * v + n[1] * (out + k) + (flat ? 0 : 0), lo[0] + dz * v + n[0] * out]; }, s < 0));
  }
  screen(lo: P, hi: P, wlo: number, whi: number) {
    const dz = hi[0] - lo[0], dy = hi[1] - lo[1], l = Math.hypot(dz, dy), g = 0.025; this.across(INK.trim, GLOSS.plastic, [lo[0] - (dz / l) * g, lo[1] - (dy / l) * g], [hi[0] + (dz / l) * g, hi[1] + (dy / l) * g], wlo + g * 2, whi + g * 2, 0.012);
    this.across(INK.glass, GLOSS.glass, lo, hi, wlo, whi, 0.019);
  }
  /** Two wipers, parked. */
  wipers(lo: P, hi: P) { const dz = hi[0] - lo[0], dy = hi[1] - lo[1], rx = Math.atan2(dz, dy); for (const x of [-0.3, 0.16]) this.box(INK.black, GLOSS.plastic, 0.42, 0.014, 0.014, x, lo[1] + dy * 0.07 + 0.034, lo[0] + dz * 0.07 + 0.024, rx); }
  handles(at: P[], color = INK.trim) { for (const [z, y] of at) for (const s of [-1, 1]) { this.box(INK.gap, GLOSS.rubber, 0.006, 0.05, 0.13, s * (this.f.half + 0.002), y, z); this.box(color, GLOSS.chrome, 0.018, 0.024, 0.12, s * (this.f.half + 0.014), y + 0.008, z); } }
  mirrors(y: number, z: number, color = INK.black) {
    for (const s of [-1, 1]) { const x = this.f.half; this.box(INK.black, GLOSS.plastic, 0.1, 0.03, 0.04, s * (x + 0.03), y - 0.03, z); this.put(color, GLOSS.plastic, new SphereGeometry(0.5, 10, 8).scale(0.17, 0.13, 0.09).translate(s * (x + 0.12), y, z)); this.box('#8b979b', GLOSS.glass, 0.13, 0.085, 0.006, s * (x + 0.12), y, z - 0.043); }
  }
  /** Lamp, lens and bezel. */
  lamp(mat: Build['head'], color: string, x: number, y: number, z: number, w: number, h: number, rx = 0) {
    const s = Math.sign(z); if (mat === 'plain' && z > 0) color = '#d5dbd9'; for (const k of [-1, 1]) { this.box('#5d6463', GLOSS.chrome, w + 0.03, h + 0.03, 0.05, k * x, y, z, rx); this.box(color, GLOSS.chrome, w, h, 0.02, k * x, y, z + s * 0.022, rx, mat); }
  }
  plates(kei: boolean, front: P, back: P) { const c = kei ? INK.kei : INK.plate; for (const [z, y] of [front, back]) { this.box(c, GLOSS.plastic, 0.33, 0.165, 0.012, 0, y, z); for (let i = 0; i < 4; i++) this.box('#2c3a33', GLOSS.rubber, 0.03, 0.062, 0.004, -0.06 + i * 0.05 + (i > 1 ? 0.02 : 0), y - 0.022, z + Math.sign(z) * 0.007); } }
  bumper(color: string, gloss: number, y: number, z: number, h = 0.15, w = this.f.half * 2 + 0.02) {
    const s = Math.sign(z), g = new BoxGeometry(w, h, 0.09, 10, 3, 1).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i)) > h * 0.4) p.setZ(i, p.getZ(i) * (p.getZ(i) * s > 0 ? 0.3 : 1)); this.put(color, gloss, g.translate(0, y, z));
    this.pair(color, gloss, 0.05, h * 0.9, 0.34, this.f.half + 0.002, y, z - s * 0.17);
  }
  grille(y: number, z: number, w: number, h: number, bars: number, color = INK.chrome) { this.box(INK.gap, GLOSS.rubber, w, h, 0.02, 0, y, z); for (let i = 0; i < bars; i++) this.box(color, GLOSS.chrome, w, h / bars / 3, 0.016, 0, y - h / 2 + ((i + 0.5) * h) / bars, z + 0.012); }
}

/** How much higher the middle of a panel is than its edges: roofs and bonnets, not noses. */
const crown = (a: P, b: P) => 0.02 * Math.max(0, 1 - Math.abs(b[1] - a[1]) / (Math.abs(b[0] - a[0]) + 1e-6) / 2);
const turned = (q: Q): Q => { const area = q.reduce((a, p, i) => { const n = q[(i + 1) % 4]; return a + p[0] * n[1] - n[0] * p[1]; }, 0); return area > 0 ? ([q[3], q[2], q[1], q[0]] as Q) : q; };
function grid(nu: number, nv: number, at: (u: number, v: number) => number[], over: boolean) {
  const pos: number[] = [], idx: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (over) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); return g;
}
function flip(g: BufferGeometry) { const f = g.index!; for (let i = 0; i < f.count; i += 3) { const a = f.getX(i); f.setX(i, f.getX(i + 1)); f.setX(i + 1, a); } }
/** Gloss is carried where the texture coordinates would be. */
export function shine(g: BufferGeometry, gloss: number) { const n = g.attributes.position.count, uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) uv[i * 2] = gloss; g.setAttribute('uv', new BufferAttribute(uv, 2)); return g; }

/** A steel wheel with its hub cap. `s` is which side of the car it's on. */
export function carWheel(kit: Kit, r: number, w: number, x: number, s: number, cap = INK.chrome) {
  const h = w / 2, turn = (pts: [number, number][], seg: number) => { const g = new LatheGeometry(pts.map(([a, b]) => new Vector2(a, b)), seg).rotateZ(-Math.PI / 2); if (s < 0) g.rotateY(Math.PI); return g.translate(x, 0, 0); };
  kit.geo('auto', INK.black, shine(turn([[r * 0.6, -h], [r * 0.9, -h], [r * 0.985, -h * 0.72], [r, 0], [r * 0.985, h * 0.72], [r * 0.9, h], [r * 0.66, h * 0.94]], 20), GLOSS.rubber + 0.05));
  kit.geo('auto', '#c9ccca', shine(turn([[r * 0.67, h * 0.96], [r * 0.64, h * 0.98], [r * 0.6, h * 0.62], [r * 0.4, h * 0.4], [r * 0.3, h * 0.66], [r * 0.26, h * 0.68]], 20), GLOSS.chrome * 0.8));
  kit.geo('auto', cap, shine(turn([[r * 0.27, h * 0.66], [r * 0.24, h * 0.86], [r * 0.12, h * 0.95], [0.001, h * 0.96]], 14), GLOSS.chrome));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; kit.geo('auto', INK.gap, shine(new CylinderGeometry(r * 0.055, r * 0.055, 0.01, 7).rotateZ(Math.PI / 2).translate(x + s * (h * 0.52 + 0.004), Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5), 0)); }
}

type Model = (kit: Kit, b: Build) => void;
export const CARS: Record<'hatch' | 'kvan' | 'sedan' | 'taxi' | 'ktruck' | 'lorry' | 'bus', Model> = {
  /** The two-box kei car half the country learnt to drive in. */
  hatch(kit, b) {
    const c = new Body(kit, { half: 0.73, length: 3.4, belt: 0.93, lean: 0.2, bow: 0.1, stern: 0.05, wheels: { r: 0.27, at: [1.13, -1.17] }, sill: 0.25 }, b.color);
    c.shell([[-1.66, 0.3], [-1.655, 0.8], [-1.63, 0.97], [-1.47, 1.5], [-1.34, 1.585], [-0.4, 1.61], [0.3, 1.58], [0.47, 1.52], [1.0, 0.975], [1.46, 0.89], [1.6, 0.8], [1.645, 0.62], [1.65, 0.3]], [0.5, 0.56]);
    c.pane([[0.86, 1.0], [0.0, 1.0], [0.0, 1.47], [0.43, 1.47]]); c.pane([[-0.1, 1.0], [-0.86, 1.0], [-0.86, 1.46], [-0.1, 1.47]]); c.pane([[-0.94, 1.0], [-1.45, 1.0], [-1.34, 1.42], [-0.94, 1.45]]);
    c.screen([0.97, 1.005], [0.51, 1.48], 1.26, 1.2); c.wipers([0.97, 1.005], [0.51, 1.48]); c.screen([-1.625, 1.01], [-1.495, 1.42], 1.2, 1.1);
    c.seam([[0.92, 0.96], [0.79, 0.74], [0.73, 0.33], [-0.05, 0.33], [-0.05, 1.53]]); c.seam([[-0.05, 0.33], [-0.72, 0.33], [-0.8, 0.62], [-0.9, 0.98], [-0.9, 1.5]]); c.seam([[1.46, 0.845], [0.96, 0.92]]);
    c.seam([[1.3, 0.55], [-1.6, 0.55]], INK.trim, 0.045, 0.006); c.handles([[0.12, 0.86], [-0.73, 0.86]]);
    c.across(INK.gap, 0, [1.475, 0.893], [1.465, 0.896], 1.3, 1.3, 0.004);
    c.grille(0.7, 1.64, 0.62, 0.11, 3, INK.trim); c.lamp(b.head, '#fff1cf', 0.5, 0.7, 1.625, 0.27, 0.15); c.pair(INK.amber, GLOSS.chrome, 0.06, 0.15, 0.06, 0.68, 0.7, 1.61);
    c.lamp(b.tail, '#c8241a', 0.6, 0.83, -1.64, 0.13, 0.22); c.pair(INK.amber, GLOSS.chrome, 0.13, 0.06, 0.03, 0.6, 0.69, -1.65);
    c.bumper(INK.trim, GLOSS.plastic, 0.42, 1.68, 0.17); c.bumper(INK.trim, GLOSS.plastic, 0.42, -1.67, 0.17); c.plates(true, [1.735, 0.45], [-1.668, 0.66]); c.mirrors(1.06, 0.76); c.box(INK.trim, GLOSS.plastic, 0.3, 0.025, 0.03, 0, 0.78, -1.665);
    c.box(INK.trim, GLOSS.plastic, 0.01, 0.34, 0.01, 0.56, 1.72, 0.3, -0.5); exhaust(kit, -0.45, -1.66); wheels(kit, b, 0.27, [1.13, -1.17], 1.46);
  },
  /** Delivers, carries, and on Sundays takes everybody to the beach. */
  kvan(kit, b) {
    const c = new Body(kit, { half: 0.73, length: 3.4, belt: 1.04, lean: 0.1, bow: 0.12, stern: 0.03, wheels: { r: 0.27, at: [1.2, -1.15] }, sill: 0.25 }, b.color);
    c.shell([[-1.67, 0.3], [-1.665, 1.0], [-1.63, 1.74], [-1.53, 1.85], [0.85, 1.875], [1.02, 1.8], [1.46, 1.06], [1.58, 0.94], [1.645, 0.76], [1.65, 0.3]], [0.56]);
    c.pane([[1.28, 1.1], [0.52, 1.1], [0.52, 1.67], [0.95, 1.67]]); c.pane([[0.42, 1.1], [-0.5, 1.1], [-0.5, 1.67], [0.42, 1.67]]); c.pane([[-0.6, 1.1], [-1.5, 1.1], [-1.47, 1.65], [-0.6, 1.67]]);
    c.screen([1.425, 1.12], [1.06, 1.735], 1.3, 1.24); c.wipers([1.425, 1.12], [1.06, 1.735]); c.screen([-1.655, 1.16], [-1.635, 1.68], 1.22, 1.16);
    c.seam([[1.4, 1.04], [1.52, 0.86], [1.52, 0.62]]); c.seam([[0.84, 0.33], [0.47, 0.33], [0.47, 1.77], [0.9, 1.77]]); c.seam([[0.47, 0.33], [-0.55, 0.33], [-0.55, 1.77], [0.47, 1.77]]);
    c.seam([[-0.55, 0.97], [-1.58, 0.97]], INK.gap, 0.03); c.seam([[1.5, 0.62], [-1.62, 0.62]], INK.gap, 0.008); c.handles([[0.6, 0.94], [0.36, 0.94]]); for (const z of [-0.2, -0.35, -0.5, -0.65]) c.seam([[z - 0.7, 0.78], [z - 0.8, 0.78]], INK.gap, 0.018);
    c.across(INK.gap, 0, [1.617, 0.84], [1.622, 0.825], 1.2, 1.2, 0.014); c.across(INK.trim, GLOSS.plastic, [1.647, 0.66], [1.648, 0.58], 0.62, 0.62, 0.016);
    c.lamp(b.head, '#fff1cf', 0.52, 0.71, 1.62, 0.24, 0.17); c.pair(INK.amber, GLOSS.chrome, 0.06, 0.17, 0.05, 0.685, 0.71, 1.6); c.lamp(b.tail, '#c8241a', 0.63, 0.76, -1.655, 0.1, 0.26); c.pair(INK.amber, GLOSS.chrome, 0.1, 0.07, 0.03, 0.63, 0.59, -1.665);
    c.bumper(INK.trim, GLOSS.plastic, 0.4, 1.68, 0.2); c.bumper(INK.trim, GLOSS.plastic, 0.4, -1.68, 0.18); c.plates(true, [1.735, 0.42], [-1.682, 0.66]); c.box(INK.trim, GLOSS.plastic, 0.3, 0.03, 0.03, 0, 0.99, -1.675); c.mirrors(1.2, 1.2);
    for (const x of [-0.5, 0.5]) for (const z of [0.5, -0.5, -1.35]) c.box(INK.trim, GLOSS.plastic, 0.03, 0.06, 0.05, x, 1.9, z); if ((b.color.charCodeAt(2) & 1) === 0) for (const z of [0.5, -0.5, -1.35]) c.box(INK.chrome, GLOSS.chrome, 1.14, 0.025, 0.03, 0, 1.94, z);
    exhaust(kit, -0.45, -1.68); wheels(kit, b, 0.27, [1.2, -1.15], 1.46);
  },
  sedan(kit, b) { saloon(kit, b); },
  /** White above, and a lamp on top that says whether he's free. */
  taxi(kit, b) {
    saloon(kit, b, (_x, y, z) => (y > 0.935 && z < 1.05 && z > -1.45 ? '#efece0' : undefined));
    kit.geo('auto', INK.black, shine(new BoxGeometry(0.5, 0.02, 0.2).toNonIndexed(), GLOSS.plastic), 0, 1.45, -0.2);
    const g = new CylinderGeometry(0.075, 0.1, 0.4, 14).rotateZ(Math.PI / 2).scale(1, 0.95, 1); kit.geo(b.head === 'plain' ? 'auto' : b.head, '#fff0c4', shine(g, GLOSS.chrome), 0, 1.53, -0.2);
  },
  ktruck(kit, b) {
    const c = new Body(kit, { half: 0.72, length: 3.4, belt: 1.0, lean: 0.11, bow: 0.1, stern: 0, wheels: { r: 0.27, at: [1.17, -1.03] }, sill: 0.25 }, b.color), deck = 0.66, box = (color: string, gloss: number, w: number, h: number, d: number, x: number, y: number, z: number) => kit.geo('auto', color, shine(new BoxGeometry(w, h, d).toNonIndexed(), gloss), x, y, z);
    c.shell([[0.42, 0.34], [0.425, 1.66], [0.5, 1.735], [1.0, 1.75], [1.14, 1.68], [1.53, 1.03], [1.61, 0.9], [1.645, 0.74], [1.65, 0.3]], [0.58]);
    kit.geo('auto', b.color, shine(new BoxGeometry(1.3, 1.24, 0.03).toNonIndexed(), GLOSS.paint), 0, 1.0, 0.425); box(INK.glass, GLOSS.glass, 1.02, 0.36, 0.01, 0, 1.4, 0.404);
    c.pane([[1.34, 1.04], [0.58, 1.04], [0.58, 1.58], [1.02, 1.58]]); c.screen([1.5, 1.08], [1.18, 1.615], 1.28, 1.2); c.wipers([1.5, 1.08], [1.18, 1.615]);
    c.seam([[0.84, 0.33], [0.5, 0.33], [0.5, 1.66], [1.06, 1.66]]); c.seam([[1.42, 1.0], [1.5, 0.84], [1.5, 0.6]]); c.handles([[0.64, 0.9]]); c.seam([[1.6, 0.58], [0.44, 0.58]], INK.gap, 0.008);
    c.across(INK.trim, GLOSS.plastic, [1.63, 0.8], [1.62, 0.845], 0.7, 0.7, 0.014); c.lamp(b.head, '#fff1cf', 0.54, 0.7, 1.62, 0.22, 0.16); c.pair(INK.amber, GLOSS.chrome, 0.05, 0.16, 0.05, 0.68, 0.7, 1.6);
    c.bumper(INK.trim, GLOSS.plastic, 0.4, 1.68, 0.18); c.plates(true, [1.735, 0.42], [-1.665, 0.42]); c.mirrors(1.22, 1.16);
    // The bed: a floor on rails, and three gates that drop
    for (const s of [-1, 1]) { box(INK.trim, GLOSS.plastic, 0.07, 0.13, 2.9, s * 0.36, 0.47, -0.25); box(INK.black, GLOSS.rubber, 0.2, 0.26, 0.012, s * 0.6, 0.3, -1.4); }
    box(b.color, GLOSS.paint, 1.42, 0.05, 2.08, 0, deck - 0.03, -0.66); box('#8f9491', GLOSS.plastic, 1.34, 0.012, 2.02, 0, deck, -0.66);
    for (const s of [-1, 1]) { box(b.color, GLOSS.paint, 0.03, 0.27, 2.04, s * 0.7, deck + 0.12, -0.66); box(b.color, GLOSS.paint, 0.045, 0.03, 2.06, s * 0.7, deck + 0.26, -0.66); for (let i = 0; i < 7; i++) box(b.color, GLOSS.paint, 0.016, 0.2, 0.05, s * 0.72, deck + 0.115, 0.22 - i * 0.29); for (const z of [0.1, -0.66, -1.42]) box(INK.chrome, GLOSS.plastic, 0.02, 0.05, 0.08, s * 0.724, deck - 0.02, z); box(INK.chrome, GLOSS.chrome, 0.018, 0.08, 0.03, s * 0.724, deck + 0.2, -1.64); }
    box(b.color, GLOSS.paint, 1.4, 0.27, 0.03, 0, deck + 0.12, -1.69); box(b.color, GLOSS.paint, 1.42, 0.03, 0.045, 0, deck + 0.26, -1.69); for (let i = 0; i < 5; i++) box(b.color, GLOSS.paint, 0.05, 0.2, 0.016, -0.52 + i * 0.26, deck + 0.115, -1.71);
    for (const x of [-0.66, 0.66]) box(b.color, GLOSS.paint, 0.05, 0.5, 0.04, x, deck + 0.24, 0.37); for (const y of [0.3, 0.55, 0.8]) box(b.color, GLOSS.paint, 1.3, 0.03, 0.03, 0, deck + y, 0.37);
    for (const s of [-1, 1]) { box(INK.trim, GLOSS.plastic, 0.28, 0.11, 0.05, s * 0.54, 0.53, -1.69); kit.geo(b.tail === 'plain' ? 'auto' : b.tail, '#c8241a', shine(new BoxGeometry(0.12, 0.08, 0.02).toNonIndexed(), GLOSS.chrome), s * 0.6, 0.53, -1.715); box(INK.amber, GLOSS.chrome, 0.07, 0.08, 0.02, s * 0.49, 0.53, -1.715); }
    load(kit, b.seed ?? 0, deck); exhaust(kit, 0.4, -1.5); wheels(kit, b, 0.27, [1.17, -1.03], 1.44);
  },
  /** Two tonnes, and a reversing beeper. */
  lorry(kit, b) {
    const c = new Body(kit, { half: 0.9, length: 5.4, belt: 1.24, lean: 0.07, bow: 0.13, stern: 0, wheels: { r: 0.36, at: [1.85, -1.45] }, sill: 0.44 }, '#e6e3d9'), part = (color: string, gloss: number, w: number, h: number, d: number, x: number, y: number, z: number, mat: Build['head'] = 'auto') => kit.geo(mat, color, shine(new BoxGeometry(w, h, d).toNonIndexed(), gloss), x, y, z);
    c.shell([[1.16, 0.6], [1.165, 1.96], [1.27, 2.05], [2.08, 2.07], [2.24, 1.99], [2.55, 1.26], [2.61, 1.1], [2.63, 0.48]], [0.9]); part('#dcd9cf', GLOSS.paint, 1.66, 1.35, 0.04, 0, 1.28, 1.17);
    c.pane([[2.36, 1.3], [1.36, 1.3], [1.36, 1.89], [2.1, 1.89]]); c.screen([2.535, 1.32], [2.285, 1.9], 1.62, 1.56); c.wipers([2.535, 1.32], [2.285, 1.9]);
    c.seam([[1.38, 0.72], [1.24, 0.9], [1.24, 1.97], [2.14, 1.97], [2.45, 1.24], [2.45, 0.66]]); c.handles([[1.4, 1.14]]); c.seam([[2.58, 0.96], [1.2, 0.96]], INK.gap, 0.008); c.pair(INK.trim, GLOSS.plastic, 0.1, 0.05, 0.34, 0.87, 0.52, 1.3);
    c.across(INK.trim, GLOSS.plastic, [2.615, 1.02], [2.6, 1.14], 1.2, 1.2, 0.004); c.lamp(b.head, '#fff1cf', 0.64, 0.84, 2.6, 0.28, 0.2); c.pair(INK.amber, GLOSS.chrome, 0.07, 0.2, 0.06, 0.84, 0.84, 2.57); c.bumper('#d9d6cc', GLOSS.paint, 0.54, 2.67, 0.24);
    c.plates(false, [2.73, 0.55], [-2.69, 0.62]); for (const s of [-1, 1]) { c.box(INK.black, GLOSS.plastic, 0.03, 0.03, 0.36, s * 0.98, 1.84, 2.42); c.box(INK.black, GLOSS.plastic, 0.03, 0.46, 0.03, s * 1.02, 1.62, 2.58); c.box(INK.black, GLOSS.plastic, 0.19, 0.34, 0.07, s * 1.03, 1.58, 2.6); c.box('#8b979b', GLOSS.glass, 0.15, 0.29, 0.006, s * 1.03, 1.58, 2.56); }
    // A dry van body, aluminium at the edges
    const Z = -0.79, D = 3.74, Y = 1.64, H = 1.66, W = 1.86, alu = '#b9bdbb'; part(b.color, GLOSS.paint * 0.8, W - 0.03, H - 0.02, D - 0.03, 0, Y, Z);
    for (const s of [-1, 1]) {
      for (const y of [Y - H / 2 + 0.05, Y + H / 2 - 0.03]) part(alu, GLOSS.plastic * 1.8, 0.05, y < Y ? 0.1 : 0.06, D, s * (W / 2 - 0.015), y, Z); for (const z of [Z - D / 2 + 0.03, Z + D / 2 - 0.03]) { part(alu, GLOSS.plastic * 1.8, 0.06, H, 0.06, s * (W / 2 - 0.02), Y, z); part(alu, GLOSS.plastic * 1.8, W, 0.06, 0.06, 0, s > 0 ? Y + H / 2 - 0.03 : Y - H / 2 + 0.05, z); }
      for (let i = 1; i < 9; i++) part(b.color, GLOSS.paint * 0.8, 0.012, H - 0.2, 0.03, s * (W / 2 - 0.012), Y, Z + D / 2 - (i * D) / 9);
      part('#efe9da', GLOSS.paint, 0.014, 0.13, D - 0.12, s * (W / 2 - 0.003), Y + 0.2, Z); part('#efe9da', GLOSS.paint, 0.014, 0.04, D - 0.12, s * (W / 2 - 0.003), Y + 0.06, Z); for (let i = 0; i < 4; i++) part(INK.amber, GLOSS.chrome, 0.02, 0.05, 0.1, s * (W / 2 + 0.01), Y - H / 2 + 0.05, Z + 1.5 - i * 1.0);
      for (const y of [0.5, 0.66]) part(alu, GLOSS.plastic * 1.8, 0.03, 0.06, 1.5, s * 0.84, y, 0.15); for (const z of [-0.5, 0.15, 0.8]) part(INK.trim, GLOSS.plastic, 0.03, 0.34, 0.05, s * 0.82, 0.64, z);
      kit.geo('auto', INK.trim, shine(new CylinderGeometry(0.46, 0.46, 0.36, 12, 1, true, -1.5, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), GLOSS.plastic), s * 0.74, 0.36, -1.45); part(INK.black, GLOSS.rubber, 0.34, 0.34, 0.015, s * 0.72, 0.36, -1.98);
      // Back doors: hinges, rods and a handle each
      part(alu, GLOSS.plastic * 1.8, 0.025, H - 0.14, 0.03, s * 0.16, Y, Z - D / 2 - 0.01); part(INK.chrome, GLOSS.chrome, 0.16, 0.03, 0.03, s * 0.22, Y - 0.35, Z - D / 2 - 0.03); for (const y of [-0.6, 0, 0.6]) part(INK.chrome, GLOSS.chrome, 0.12, 0.05, 0.02, s * 0.83, Y + y, Z - D / 2 - 0.01);
      part(INK.trim, GLOSS.plastic, 0.4, 0.15, 0.06, s * 0.66, 0.62, -2.65); part('#c8241a', GLOSS.chrome, 0.16, 0.11, 0.02, s * 0.73, 0.62, -2.685, b.tail === 'plain' ? 'auto' : b.tail); part(INK.amber, GLOSS.chrome, 0.1, 0.11, 0.02, s * 0.58, 0.62, -2.685);
      part(INK.trim, GLOSS.plastic, 0.09, 0.18, 4.6, s * 0.4, 0.7, -0.3);
    }
    part(INK.gap, GLOSS.rubber, 0.014, H - 0.14, 0.012, 0, Y, Z - D / 2 + 0.008); part(alu, GLOSS.plastic * 1.8, 1.7, 0.1, 0.06, 0, 0.47, -2.62); kit.geo('auto', '#8c9290', shine(new CylinderGeometry(0.2, 0.2, 0.7, 14).rotateX(Math.PI / 2), GLOSS.plastic * 1.8), -0.6, 0.6, 0.15);
    exhaust(kit, -0.3, -2.4); wheels(kit, b, 0.36, [1.85, -1.45], 1.8);
  },
  /** Cream with a green skirt, forty years old and polished every Sunday. */
  bus(kit, b) {
    const c = new Body(kit, { half: 1.12, length: 8.6, belt: 1.36, lean: 0.045, bow: 0.14, stern: 0.1, wheels: { r: 0.44, at: [2.55, -2.35] }, sill: 0.36 }, b.color), green = b.skirt ?? '#3f6b56', band = b.band ?? '#c65a35';
    c.shell([[-4.25, 0.42], [-4.2465, 1.118], [-4.2464, 1.122], [-4.2462, 1.16], [-4.246, 1.164], [-4.2455, 1.26], [-4.2454, 1.264], [-4.24, 2.42], [-4.16, 2.7], [-3.98, 2.84], [-3.6, 2.89], [3.5, 2.91], [3.94, 2.85], [4.1, 2.7], [4.17, 2.45], [4.24, 1.264], [4.2402, 1.26], [4.2425, 1.164], [4.2426, 1.16], [4.2435, 1.122], [4.2436, 1.118], [4.25, 0.42]], [1.118, 1.122, 1.16, 1.164, 1.26, 1.264], (_x, y) => (y < 1.12 ? green : y > 1.162 && y < 1.262 ? band : undefined), 0.16);
    for (let i = 0; i < 7; i++) { const z = 3.14 - i * 1.13; if (i !== 1) c.pane([[z + 0.46, 1.5], [z - 0.46, 1.5], [z - 0.46, 2.34], [z + 0.46, 2.34]]); else { c.pane([[z + 0.46, 1.5], [z - 0.46, 1.5], [z - 0.46, 2.34], [z + 0.46, 2.34]], -1); } if (i !== 1) c.seam([[z + 0.44, 1.97], [z - 0.44, 1.97]], INK.trim, 0.026, 0.011); }
    // Folding doors on the left, as you face forward
    c.panel(INK.trim, GLOSS.plastic, [[2.5, 0.5], [1.52, 0.5], [1.52, 2.42], [2.5, 2.42]], 0.004, 1); for (const z of [2.26, 1.76]) { c.panel(INK.glass, GLOSS.glass, [[z + 0.18, 1.3], [z - 0.18, 1.3], [z - 0.18, 2.34], [z + 0.18, 2.34]], 0.01, 1); c.panel(INK.glass, GLOSS.glass, [[z + 0.18, 0.62], [z - 0.18, 0.62], [z - 0.18, 1.2], [z + 0.18, 1.2]], 0.01, 1); }
    for (const z of [2.01, 2.5, 1.52]) c.box(INK.chrome, GLOSS.chrome, 0.02, 1.9, 0.025, 1.13, 1.45, z);
    c.screen([4.231, 1.42], [4.176, 2.34], 2.0, 1.94); c.wipers([4.231, 1.42], [4.176, 2.34]); c.across(INK.trim, GLOSS.plastic, [4.231, 1.42], [4.176, 2.34], 0.05, 0.05, 0.024); c.screen([-4.244, 1.62], [-4.2405, 2.32], 1.7, 1.66);
    c.box(INK.trim, GLOSS.plastic, 1.5, 0.3, 0.05, 0, 2.62, 4.09, -0.35); c.box('#fff3d4', GLOSS.chrome, 1.36, 0.22, 0.05, 0, 2.62, 4.105, -0.35, b.head); for (let i = 0; i < 5; i++) c.box('#26302d', GLOSS.rubber, 0.1, 0.12, 0.01, -0.34 + i * 0.17, 2.625, 4.134, -0.35);
    c.grille(0.86, 4.25, 0.9, 0.16, 4); for (const s of [-1, 1]) for (const x of [0.66, 0.9]) { c.put(INK.chrome, GLOSS.chrome, new CylinderGeometry(0.115, 0.115, 0.05, 18).rotateX(Math.PI / 2).translate(s * x, 0.86, 4.25)); c.put('#fff1cf', GLOSS.chrome, new CylinderGeometry(0.094, 0.094, 0.03, 18).rotateX(Math.PI / 2).translate(s * x, 0.86, 4.27), b.head); }
    c.pair(INK.amber, GLOSS.chrome, 0.16, 0.07, 0.03, 0.9, 1.06, 4.235); c.lamp(b.tail, '#c8241a', 0.95, 0.9, -4.235, 0.15, 0.24); c.pair(INK.amber, GLOSS.chrome, 0.15, 0.1, 0.03, 0.95, 1.1, -4.235); for (let i = 0; i < 7; i++) c.box(INK.gap, GLOSS.rubber, 1.3, 0.025, 0.012, 0, 0.74 + i * 0.06, -4.238);
    c.bumper(INK.chrome, GLOSS.chrome, 0.5, 4.28, 0.2); c.bumper(INK.chrome, GLOSS.chrome, 0.5, -4.27, 0.2); c.plates(false, [4.34, 0.62], [-4.245, 1.36]); c.seam([[4.1, 1.38], [-4.16, 1.38]], INK.chrome, 0.018, 0.006); c.seam([[4.1, 2.44], [-4.1, 2.44]], INK.chrome, 0.014, 0.006);
    for (const s of [-1, 1]) { c.box(INK.black, GLOSS.plastic, 0.035, 0.035, 0.42, s * 1.06, 2.42, 4.3); c.box(INK.black, GLOSS.plastic, 0.2, 0.38, 0.07, s * 1.1, 2.18, 4.5); c.box('#8b979b', GLOSS.glass, 0.165, 0.33, 0.006, s * 1.1, 2.18, 4.462); }
    const hump = new BoxGeometry(1.4, 0.17, 1.8, 1, 1, 1); c.put('#d5cfba', GLOSS.paint, hump.toNonIndexed().translate(0, 2.97, -1.4)); for (let i = 0; i < 6; i++) c.box(INK.gap, GLOSS.rubber, 1.1, 0.01, 0.06, 0, 3.06, -0.8 - i * 0.24); for (const z of [0.8, 2.4]) c.box('#d5cfba', GLOSS.paint, 0.7, 0.07, 0.6, 0, 2.95, z);
    exhaust(kit, -0.7, -4.2); wheels(kit, b, 0.44, [2.55, -2.35], 2.24);
  },
};

/** A square-cut saloon from about 1984. */
function saloon(kit: Kit, b: Build, tone?: Place['tone']) {
  const c = new Body(kit, { half: 0.83, length: 4.45, belt: 0.92, lean: 0.27, bow: 0.1, stern: 0.07, wheels: { r: 0.31, at: [1.36, -1.3] }, sill: 0.25 }, b.color);
  c.shell([[-2.16, 0.32], [-2.155, 0.74], [-2.1, 0.905], [-1.48, 0.95], [-1.04, 1.345], [-0.88, 1.405], [0.1, 1.415], [0.26, 1.37], [0.93, 0.95], [1.9, 0.86], [2.09, 0.79], [2.15, 0.6], [2.16, 0.32]], [0.52, 0.58, 0.932, 0.936], tone);
  c.pane([[0.74, 0.985], [-0.16, 0.985], [-0.16, 1.315], [0.22, 1.315]]); c.pane([[-0.26, 0.985], [-1.02, 0.985], [-0.9, 1.315], [-0.26, 1.315]]); c.screen([0.89, 0.985], [0.31, 1.345], 1.38, 1.24); c.wipers([0.89, 0.985], [0.31, 1.345]); c.screen([-1.435, 0.99], [-1.08, 1.31], 1.34, 1.2);
  c.seam([[0.8, 0.93], [0.88, 0.7], [0.86, 0.33], [-0.21, 0.33], [-0.21, 1.38]]); c.seam([[-0.21, 0.33], [-0.84, 0.33], [-0.95, 0.68], [-1.1, 0.95], [-1.0, 1.26]]); c.seam([[2.06, 0.79], [0.9, 0.895]]); c.seam([[-2.08, 0.87], [-1.5, 0.9]]); c.across(INK.gap, 0, [2.095, 0.785], [2.088, 0.793], 1.5, 1.5, 0.004);
  c.seam([[1.95, 0.55], [1.76, 0.55]], INK.trim, 0.06, 0.008); c.seam([[0.97, 0.55], [-0.9, 0.55]], INK.trim, 0.06, 0.008); c.seam([[-1.72, 0.55], [-2.05, 0.55]], INK.trim, 0.06, 0.008); c.seam([[0.9, 0.955], [-1.4, 0.955]], INK.chrome, 0.014, 0.006); c.handles([[0.0, 0.84], [-0.84, 0.84]], INK.chrome);
  c.grille(0.68, 2.155, 0.66, 0.17, 5); c.lamp(b.head, '#fff1cf', 0.54, 0.68, 2.135, 0.36, 0.15); c.pair(INK.amber, GLOSS.chrome, 0.06, 0.15, 0.06, 0.765, 0.68, 2.11); c.lamp(b.tail, '#c8241a', 0.56, 0.73, -2.145, 0.36, 0.15); c.pair(INK.amber, GLOSS.chrome, 0.07, 0.15, 0.05, 0.77, 0.73, -2.13);
  c.bumper(INK.trim, GLOSS.plastic, 0.42, 2.18, 0.17); c.bumper(INK.trim, GLOSS.plastic, 0.42, -2.18, 0.17); c.box(INK.chrome, GLOSS.chrome, 1.6, 0.025, 0.02, 0, 0.5, 2.22); c.box(INK.chrome, GLOSS.chrome, 1.6, 0.025, 0.02, 0, 0.5, -2.22); c.plates(false, [2.235, 0.4], [-2.165, 0.7]); c.mirrors(1.02, 0.66, INK.black); c.box(INK.trim, GLOSS.plastic, 0.008, 0.5, 0.008, -0.66, 1.2, -1.7);
  exhaust(kit, -0.5, -2.2); wheels(kit, b, 0.31, [1.36, -1.3], 1.66);
}
function wheels(kit: Kit, b: Build, r: number, at: readonly number[], W: number) { if (b.wheels) for (const z of at) kit.at(0, r, z, 0, () => carAxle(kit, r, W)); }
export function carAxle(kit: Kit, r: number, W: number) { for (const s of [-1, 1]) carWheel(kit, r, r * 0.6, s * (W / 2 - r * 0.33), s); }
const exhaust = (kit: Kit, x: number, z: number) => kit.geo('auto', '#7c807e', shine(new CylinderGeometry(0.024, 0.024, 0.3, 9).rotateX(Math.PI / 2 - 0.08), GLOSS.plastic), x, 0.25, z + 0.06);

/** Whatever's being taken somewhere. */
function load(kit: Kit, n: number, y: number) {
  const box = (color: string, w: number, h: number, d: number, x: number, up: number, z: number) => kit.geo('auto', color, shine(new BoxGeometry(w, h, d).toNonIndexed(), GLOSS.plastic), x, y + up, z);
  if (n % 3 === 0) for (let i = 0; i < 6; i++) {
    // Slatted crates of something round
    const x = -0.45 + (i % 3) * 0.45, z = -0.2 - Math.floor(i / 3) * 0.66, c = i % 4 ? '#c9a23a' : '#54814a', fruit = ['#cf5a30', '#d9b23e', '#8fa844'][i % 3];
    for (const s of [-1, 1]) for (const h of [0.06, 0.16, 0.26]) { box(c, 0.02, 0.07, 0.58, x + s * 0.2, h, z); box(c, 0.4, 0.07, 0.02, x, h, z + s * 0.28); }
    box('#4a3a22', 0.38, 0.14, 0.55, x, 0.1, z); for (let k = 0; k < 12; k++) kit.geo('auto', fruit, shine(new SphereGeometry(0.062, 7, 5), GLOSS.plastic), x - 0.12 + (k % 3) * 0.12, y + 0.21 + ((k * 7) % 3) * 0.012, z - 0.19 + Math.floor(k / 3) * 0.13);
  } else if (n % 3 === 1) {
    // Something lumpy under a tarpaulin, roped down
    const g = new BoxGeometry(1.34, 0.5, 1.94, 12, 4, 14), p = g.attributes.position, v = new Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (v.y > -0.2) { const e = Math.max(Math.abs(v.x) / 0.67, Math.abs(v.z) / 0.97); p.setY(i, v.y - Math.max(0, e - 0.6) ** 2 * 0.9 + Math.sin(v.x * 5 + 1) * Math.sin(v.z * 4.2) * 0.06 + Math.sin(v.z * 9 + v.x * 3) * 0.018); } }
    g.computeVertexNormals(); kit.geo('auto', '#3f6f80', shine(g, GLOSS.plastic), 0, y + 0.25, -0.66); for (const z of [-0.1, -0.66, -1.22]) { box('#cfc6a8', 1.38, 0.018, 0.018, 0, 0.49, z); for (const s of [-1, 1]) box('#cfc6a8', 0.018, 0.3, 0.018, s * 0.69, 0.36, z); }
  } else for (let i = 0; i < 9; i++) { const up = i > 4 ? 1 : 0; kit.cyl('timber', '#a5835c', 0.085, 0.095, 1.9 + (i % 3) * 0.05, -0.42 + (i - up * 5) * 0.21 + up * 0.105, y + 0.1 + up * 0.17, -0.68, { rx: Math.PI / 2, seg: 10 }); }
}
