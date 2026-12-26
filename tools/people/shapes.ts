/** More shapes for sculpting people, on top of the game's own soft modelling. Only used when baking. */
import { Color, Euler, Matrix4, Vector3 } from 'three';
import { clamp, lerp, smoothstep } from '../../src/core/math';
import { ball, blend, limb, type Form, type V3 } from '../../src/player/sculpt';
export { ball, blend, both, cut, grow, limb, pair, type Form, type V3 } from '../../src/player/sculpt';
export { clamp, lerp, smoothstep };

export type Paint = string | ((x: number, y: number, z: number) => Color);

// ---- noise ------------------------------------------------------------------
const hash = (x: number, y: number, z: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const noise = (x: number, y: number, z: number) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = x - i, b = y - j, c = z - k;
  a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
  const l = (p: number, q: number, t: number) => p + (q - p) * t;
  return l(l(l(hash(i, j, k), hash(i + 1, j, k), a), l(hash(i, j + 1, k), hash(i + 1, j + 1, k), a), b), l(l(hash(i, j, k + 1), hash(i + 1, j, k + 1), a), l(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), a), b), c) * 2 - 1;
};
export const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---- more shapes --------------------------------------------------------------
/** Move and turn a shape modelled at the origin. `flip` mirrors it left to right first. */
export const place = (f: Form, at: V3, turn: V3 = [0, 0, 0], flip = false): Form => {
  const e = new Matrix4().makeRotationFromEuler(new Euler(...turn)).setPosition(...at).invert().elements, s = flip ? -1 : 1;
  return (x, y, z) => f((e[0] * x + e[4] * y + e[8] * z + e[12]) * s, e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
};
/** The same, given where the shape's -y (down its length) and +z should point. */
export const aim = (f: Form, at: V3, down: V3, front: V3, flip = false): Form => {
  const y = new Vector3(...down).normalize().negate(), z = new Vector3(...front); z.addScaledVector(y, -z.dot(y)).normalize();
  const x = new Vector3().crossVectors(y, z), e = new Matrix4().makeBasis(x, y, z).setPosition(...at).invert().elements, s = flip ? -1 : 1;
  return (a, b, c) => f((e[0] * a + e[4] * b + e[8] * c + e[12]) * s, e[1] * a + e[5] * b + e[9] * c + e[13], e[2] * a + e[6] * b + e[10] * c + e[14]);
};
export const box = (c: V3, h: V3, r: number): Form => (x, y, z) => {
  const a = Math.abs(x - c[0]) - h[0] + r, b = Math.abs(y - c[1]) - h[1] + r, d = Math.abs(z - c[2]) - h[2] + r;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - r;
};
/** A ring lying flat round the y axis. */
export const ring = (c: V3, rx: number, rz: number, r: number): Form => (x, y, z) => {
  const a = x - c[0], d = z - c[2], n = Math.hypot(a / rx, d / rz) || 1e-6, R = Math.hypot(a, d);
  return Math.hypot(R - R / n, y - c[1]) - r;
};
/** Several shapes far apart from each other: only looks closely at the ones nearby. */
export const many = (k: number, items: { f: Form; c: V3; r: number }[]): Form => (x, y, z) => {
  let d = 1e3;
  for (const i of items) {
    const far = Math.hypot(x - i.c[0], y - i.c[1], z - i.c[2]) - i.r;
    if (far > d + k) continue;
    const e = i.f(x, y, z), h = Math.max(k - Math.abs(d - e), 0) / k;
    d = Math.min(d, e) - h * h * k * 0.25;
  }
  return d;
};
/** A tapering tube through some points. */
export const tube = (pts: V3[], r: number | number[], k = 0.004): { f: Form; c: V3; r: number } => {
  const R = (i: number) => (typeof r === 'number' ? r : r[Math.min(i, r.length - 1)]), segs = pts.slice(1).map((p, i) => limb(pts[i], p, R(i), R(i + 1)));
  const c = [0, 1, 2].map((a) => (Math.min(...pts.map((p) => p[a])) + Math.max(...pts.map((p) => p[a]))) / 2) as unknown as V3;
  return { f: segs.length > 1 ? blend(k, ...segs) : segs[0], c, r: Math.max(...pts.map((p, i) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) + R(i))) };
};
/** A smooth curve through some points, as more points. */
export const curve = (p: V3[], n: number): V3[] => Array.from({ length: n + 1 }, (_, q) => {
  const t = (q / n) * (p.length - 1), i = Math.min(p.length - 2, Math.floor(t)), u = t - i, g = (j: number) => p[clamp(j, 0, p.length - 1)];
  return [0, 1, 2].map((a) => { const [A, B, C, D] = [g(i - 1)[a], g(i)[a], g(i + 1)[a], g(i + 2)[a]]; return 0.5 * (2 * B + (C - A) * u + (2 * A - 5 * B + 4 * C - D) * u * u + (3 * B - A - 3 * C + D) * u ** 3); }) as unknown as V3;
});
/** Slide points onto a surface, so lines drawn by eye land exactly on it. */
export const onto = (f: Form, pts: V3[], lift = 0): V3[] => pts.map((p) => {
  let [x, y, z] = p; const e = 0.0008;
  for (let i = 0; i < 6; i++) { const d = f(x, y, z) - lift, a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; x -= (a / l) * d; y -= (b / l) * d; z -= (c / l) * d; }
  return [x, y, z];
});
/** Press creases into a surface (or raise ridges, with a negative depth) along some lines. */
export const crease = (f: Form, lines: { pts: V3[]; w: number; d: number; both?: boolean }[]): Form => {
  const all = lines.map((l) => ({ ...l, t: tube(onto(f, l.pts), 0, 0.0001) }));
  return (x, y, z) => {
    let d = f(x, y, z);
    if (d > 0.02 || d < -0.02) return d;
    for (const l of all) {
      const X = l.both ? Math.abs(x) : x;
      if (Math.hypot(X - l.t.c[0], y - l.t.c[1], z - l.t.c[2]) - l.t.r > l.w * 3) continue;
      const q = l.t.f(X, y, z) / l.w; d += l.d * Math.exp(-q * q);
    }
    return d;
  };
};
/** Slack cloth: soft creases, stretched along `dir`. */
export const rumple = (f: Form, amp: number, sx: number, sy: number, sz: number, seed = 0): Form => (x, y, z) => {
  const d = f(x, y, z); if (Math.abs(d) > 0.05) return d;
  const w = noise(x * 5 + seed, y * 5, z * 5) * 0.6, n = noise(x * sx + w + seed, y * sy + w, z * sz + seed), m = 1 - Math.abs(n) * 2;
  return d - amp * (m * 0.7 + noise(x * sx * 2.1 + seed, y * sy * 2.1, z * sz * 2.1) * 0.35);
};
export const above = (y0: number): Form => (_x, y) => y0 - y;
export const below = (y0: number): Form => (_x, y) => y - y0;

/** A hand hanging from the wrist: fingers down -y, palm facing +z, thumb on the +x side. */
export function hand(size: number, curl: number[] | number, thumb: V3 = [0.6, 0, 0.35], stout = 1): Form {
  const s = size, c = (i: number) => (typeof curl === 'number' ? curl : curl[i]), out: Form[] = [];
  out.push(blend(0.012 * s, ball([0.002 * s, -0.045 * s, 0], [0.038 * s * stout, 0.045 * s, 0.0155 * s * stout]), limb([0, 0.01 * s, 0], [0, -0.035 * s, 0], 0.0225 * s * stout, 0.026 * s), ball([0.021 * s, -0.035 * s, 0.009 * s], [0.017 * s, 0.027 * s, 0.014 * s])));
  const L = [0.9, 1, 0.94, 0.74];
  for (let i = 0; i < 4; i++) {
    let p: V3 = [(0.028 - i * 0.0185) * s, (-0.08 + (i === 3 ? 0.009 : i === 0 ? 0.003 : 0)) * s, 0], a = c(i) * 0.75;
    const spread = (1.5 - i) * 0.045, r = 0.0092 * s * stout * (i === 3 ? 0.86 : 1);
    [0.04, 0.026, 0.02].forEach((l, j) => {
      const len = l * s * L[i], q: V3 = [p[0] + Math.sin(spread) * len, p[1] - Math.cos(a) * len, p[2] + Math.sin(a) * len];
      out.push(limb(p, q, r * (1 - j * 0.07), r * (0.93 - j * 0.07))); p = q; a += c(i) * (j ? 0.75 : 1);
    });
  }
  let p: V3 = [0.027 * s, -0.022 * s, 0.006 * s]; const d = new Vector3(thumb[0], -1, thumb[2]).normalize();
  for (const [l, r] of [[0.036, 0.0118], [0.028, 0.0102]]) { const q: V3 = [p[0] + d.x * l * s, p[1] + d.y * l * s, p[2] + d.z * l * s]; out.push(limb(p, q, r * s * stout, r * 0.9 * s * stout)); p = q; d.x -= 0.35; d.normalize(); }
  return blend(0.0075 * s, ...out);
}
export const bound = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => ({ min: [x0, y0, z0] as V3, max: [x1, y1, z1] as V3 });
const A = new Color(), pool = Array.from({ length: 8 }, () => new Color());
export const hue = (() => { const c = new Map<string, Color>(); return (s: string) => { let v = c.get(s); if (!v) c.set(s, (v = new Color(s))); return v; }; })();
/** Layered colour: start from a base and brush others over it. */
export const layers = (base: string, ...over: [string, (x: number, y: number, z: number) => number][]): Paint => (x, y, z) => { A.copy(hue(base)); for (const [c, f] of over) A.lerp(hue(c), clamp(f(x, y, z), 0, 1)); return pool[0].copy(A); };
export const near = (c: V3, r: number, mirror = true) => (x: number, y: number, z: number) => { const d = Math.hypot((mirror ? Math.abs(x) : x) - c[0], y - c[1], z - c[2]) / r; return d < 1 ? (1 - d * d) ** 2 : 0; };
