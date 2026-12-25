import { clamp } from '../core/math';

/**
 * Soft modelling for people: shapes are distance fields (negative inside), blended like clay and
 * then turned into a smooth mesh. Everything here is plain numbers, with no idea what it's making.
 */
export type Form = (x: number, y: number, z: number) => number;
export type V3 = readonly [number, number, number];

export const ball = (c: V3, r: V3 | number): Form => {
  const [cx, cy, cz] = c, [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
  return (x, y, z) => {
    const a = (x - cx) / rx, b = (y - cy) / ry, d = (z - cz) / rz, k0 = Math.sqrt(a * a + b * b + d * d);
    const e = a / rx, f = b / ry, g = d / rz, k1 = Math.sqrt(e * e + f * f + g * g);
    return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
  };
};
/** A limb: thicker at one end than the other. */
export const limb = (a: V3, b: V3, ra: number, rb = ra): Form => {
  const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az, l = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az, t = clamp((px * dx + py * dy + pz * dz) / l, 0, 1);
    return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t);
  };
};
/** Clay-like union: `k` is how generously the join is filled. */
export const blend = (k: number, ...forms: Form[]): Form => (x, y, z) => {
  let d = forms[0](x, y, z);
  for (let i = 1; i < forms.length; i++) {
    const e = forms[i](x, y, z), h = Math.max(k - Math.abs(d - e), 0) / k;
    d = Math.min(d, e) - h * h * k * 0.25;
  }
  return d;
};
export const both = (k: number, a: Form, b: Form): Form => (x, y, z) => {
  const d = a(x, y, z), e = b(x, y, z), h = Math.max(k - Math.abs(d - e), 0) / k;
  return Math.max(d, e) + h * h * k * 0.25;
};
export const cut = (k: number, a: Form, b: Form): Form => both(k, a, (x, y, z) => -b(x, y, z));
export const grow = (a: Form, by: number): Form => (x, y, z) => a(x, y, z) - by;
/** The same on both sides. */
export const pair = (f: Form): Form => (x, y, z) => f(Math.abs(x), y, z);

export interface Sculpted { pos: number[]; nor: number[]; idx: number[] }

/** Surface nets: one vertex per crossed cell, pulled exactly onto the surface. */
export function sculpt(f: Form, min: V3, max: V3, cell: number): Sculpted {
  const B = 4, n = [0, 1, 2].map((a) => Math.ceil((max[a] - min[a]) / cell / B) * B), [nx, ny, nz] = n, sx = nx + 1, sxy = sx * (ny + 1);
  const field = new Float32Array(sxy * (nz + 1)).fill(1), at = new Int32Array(sxy * (nz + 1)).fill(-1), live: number[] = [];
  const X = (i: number) => min[0] + i * cell, Y = (i: number) => min[1] + i * cell, Z = (i: number) => min[2] + i * cell;
  // Only blocks near the surface are looked at closely
  const near = B * cell * 0.87 * 1.7, done = new Uint8Array(field.length);
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    if (Math.abs(f(X(i + B / 2), Y(j + B / 2), Z(k + B / 2))) > near) continue;
    live.push(i, j, k);
    for (let c = k; c <= k + B; c++) for (let b = j; b <= j + B; b++) for (let a = i; a <= i + B; a++) { const q = a + b * sx + c * sxy; if (!done[q]) { done[q] = 1; field[q] = f(X(a), Y(b), Z(c)); } }
  }
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], e = cell * 0.35;
  const corners = [0, 1, sx, sx + 1, sxy, sxy + 1, sxy + sx, sxy + sx + 1];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let l = 0; l < live.length; l += 3) for (let c = live[l + 2]; c < live[l + 2] + B; c++) for (let b = live[l + 1]; b < live[l + 1] + B; b++) for (let a = live[l]; a < live[l] + B; a++) {
    const q = a + b * sx + c * sxy;
    let px = 0, py = 0, pz = 0, m = 0;
    for (const [u, v] of edges) {
      const du = field[q + corners[u]], dv = field[q + corners[v]];
      if (du < 0 === dv < 0) continue;
      const t = du / (du - dv);
      px += (u & 1) + ((v & 1) - (u & 1)) * t; py += ((u >> 1) & 1) + (((v >> 1) & 1) - ((u >> 1) & 1)) * t; pz += (u >> 2) + ((v >> 2) - (u >> 2)) * t; m++;
    }
    if (!m) continue;
    let x = X(a + px / m), y = Y(b + py / m), z = Z(c + pz / m), gx = 0, gy = 0, gz = 0;
    for (let pass = 0; pass < 2; pass++) {
      gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e);
      const g = Math.hypot(gx, gy, gz) || 1; gx /= g; gy /= g; gz /= g;
      if (!pass) { const d = clamp(f(x, y, z), -cell * 0.5, cell * 0.5); x -= gx * d; y -= gy * d; z -= gz * d; }
    }
    at[q] = pos.length / 3;
    pos.push(x, y, z); nor.push(gx, gy, gz);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  for (let l = 0; l < live.length; l += 3) for (let c = live[l + 2]; c < live[l + 2] + B; c++) for (let b = live[l + 1]; b < live[l + 1] + B; b++) for (let a = live[l]; a < live[l] + B; a++) {
    const q = a + b * sx + c * sxy, v = field[q] < 0;
    if (b && c && v !== field[q + 1] < 0) quad(at[q - sx - sxy], at[q - sxy], at[q], at[q - sx], !v);
    if (a && c && v !== field[q + sx] < 0) quad(at[q - 1 - sxy], at[q - 1], at[q], at[q - sxy], !v);
    if (a && b && v !== field[q + sxy] < 0) quad(at[q - 1 - sx], at[q - sx], at[q], at[q - 1], !v);
  }
  return { pos, nor, idx };
}
